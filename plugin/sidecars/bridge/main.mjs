import { execFile } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const PET_DIR = path.join(os.homedir(), '.petpet');
const ENDPOINT_FILE = path.join(PET_DIR, 'agy-endpoint.json');
const OVERLAY_SOCK = path.join(PET_DIR, 'overlay.sock');
const SIDECAR_SOCK = path.join(PET_DIR, 'sidecar.sock');

function cleanLoopbackAddress(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const cleaned = raw.replace(/^http:\/\//i, '').trim();
  const match = /^(localhost|127\.0\.0\.1):(\d{1,5})$/.exec(cleaned);
  if (!match) return '';
  const port = Number(match[2]);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return '';
  return cleaned;
}

function persistEndpoint() {
  const cleanAddr = cleanLoopbackAddress(process.env.ANTIGRAVITY_LS_ADDRESS || '');
  const csrfToken = process.env.ANTIGRAVITY_CSRF_TOKEN || '';
  if (!cleanAddr || !csrfToken) return;
  const projectId = process.env.ANTIGRAVITY_PROJECT_ID || '';
  const agentApiExe = process.env.ANTIGRAVITY_AGENTAPI_EXE || '';
  try {
    fs.mkdirSync(PET_DIR, { recursive: true, mode: 0o700 });
    const tmp = `${ENDPOINT_FILE}.tmp.${process.pid}`;
    const data = {
      address: cleanAddr,
      csrfToken,
      projectId,
      agentApiExe,
      sidecarSock: SIDECAR_SOCK,
      updatedAtMs: Date.now(),
    };
    fs.writeFileSync(tmp, JSON.stringify(data) + '\n', { mode: 0o600 });
    fs.chmodSync(tmp, 0o600);
    fs.renameSync(tmp, ENDPOINT_FILE);
  } catch {
    // Ignore disk write failures.
  }
}

function pushEndpointToOverlay() {
  const cleanAddr = cleanLoopbackAddress(process.env.ANTIGRAVITY_LS_ADDRESS || '');
  const csrfToken = process.env.ANTIGRAVITY_CSRF_TOKEN || '';
  if (!cleanAddr || !csrfToken || !fs.existsSync(OVERLAY_SOCK)) return;
  try {
    const client = net.createConnection({ path: OVERLAY_SOCK }, () => {
      client.end(
        JSON.stringify({
          control: 'agyEndpoint',
          address: cleanAddr,
          csrfToken,
          projectId: process.env.ANTIGRAVITY_PROJECT_ID || '',
          ts: Date.now(),
        }) + '\n',
      );
    });
    client.setTimeout(50, () => client.destroy());
    client.on('error', () => {});
  } catch {
    // Ignore overlay offline errors.
  }
}

function handleAction(msg, reply) {
  if (!msg || typeof msg !== 'object') {
    reply({ ok: false, error: 'invalid request' });
    return;
  }
  if (msg.action === 'ping') {
    reply({ ok: true });
    return;
  }
  if (msg.action === 'continueConversation') {
    const conversationId = typeof msg.conversationId === 'string' ? msg.conversationId.trim() : '';
    const message = typeof msg.message === 'string' ? msg.message.trim() : '';
    const model = typeof msg.model === 'string' && msg.model.trim() ? msg.model.trim() : 'flash';
    if (!conversationId || !message) {
      reply({ ok: false, error: 'missing conversationId or message' });
      return;
    }
    const exe = process.env.ANTIGRAVITY_AGENTAPI_EXE || '';
    const file = exe || 'agentapi';
    const args = exe
      ? ['agentapi', 'send-message', '--as-user', '--model', model, conversationId, message]
      : ['send-message', '--as-user', '--model', model, conversationId, message];

    execFile(file, args, { timeout: 10000, env: process.env }, (err, _stdout, stderr) => {
      if (err) {
        reply({ ok: false, error: String(stderr || err.message || 'agentapi failed').slice(0, 200) });
        return;
      }
      reply({ ok: true, conversationId });
    });
    return;
  }
  reply({ ok: false, error: 'unknown action' });
}

function startSidecarSocket() {
  fs.mkdirSync(PET_DIR, { recursive: true, mode: 0o700 });
  try {
    if (fs.existsSync(SIDECAR_SOCK)) fs.unlinkSync(SIDECAR_SOCK);
  } catch {
    // Ignore stale unlink failure.
  }

  const server = net.createServer((conn) => {
    let buffer = '';
    conn.setEncoding('utf8');
    conn.on('data', (chunk) => {
      buffer += chunk;
      const idx = buffer.indexOf('\n');
      if (idx === -1) return;
      const line = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 1);
      let parsed = null;
      try {
        parsed = JSON.parse(line);
      } catch {
        parsed = null;
      }
      handleAction(parsed, (res) => {
        try {
          conn.end(JSON.stringify(res) + '\n');
        } catch {
          // Ignore closed socket.
        }
      });
    });
    conn.on('error', () => {});
  });

  server.listen(SIDECAR_SOCK, () => {
    try {
      fs.chmodSync(SIDECAR_SOCK, 0o600);
    } catch {
      // Ignore chmod failure.
    }
  });

  const cleanup = () => {
    try {
      server.close();
      if (fs.existsSync(SIDECAR_SOCK)) fs.unlinkSync(SIDECAR_SOCK);
    } catch {
      // Ignore cleanup errors.
    }
    process.exit(0);
  };
  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);
}

persistEndpoint();
pushEndpointToOverlay();
startSidecarSocket();
setInterval(() => {
  persistEndpoint();
  pushEndpointToOverlay();
}, 20000).unref();
