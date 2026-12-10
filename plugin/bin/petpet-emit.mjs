#!/usr/bin/env node
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MAX_STDIN_BYTES = 1 << 20; // 1 MiB
const MAX_REPLY_BYTES = 65_536;
const DEFAULT_HOOK_URL = 'http://127.0.0.1:19823/hook-event';
const DEFAULT_TIMEOUT_MS = 800;

export function cleanLoopbackAddress(raw) {
  if (!raw || typeof raw !== 'string') return '';
  let trimmed = raw.trim();
  if (trimmed.toLowerCase().startsWith('http://')) {
    trimmed = trimmed.slice(7);
  }
  if (trimmed.includes('://') || /[/?#@\\]/.test(trimmed)) return '';
  const parts = trimmed.split(':');
  if (parts.length !== 2) return '';
  const [host, portStr] = parts;
  if (host !== 'localhost' && host !== '127.0.0.1') return '';
  if (!/^\d{1,5}$/.test(portStr)) return '';
  const port = Number(portStr);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return '';
  return `${host}:${port}`;
}

export function resolveSafeHookUrl(rawUrl) {
  const candidate = (rawUrl && typeof rawUrl === 'string' && rawUrl.trim()) || DEFAULT_HOOK_URL;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:') return DEFAULT_HOOK_URL;
    if (parsed.hostname !== '127.0.0.1' && parsed.hostname !== 'localhost') {
      return DEFAULT_HOOK_URL;
    }
    return parsed.toString();
  } catch {
    return DEFAULT_HOOK_URL;
  }
}

export function persistEndpointFromEnv(env = process.env, nowMs = Date.now()) {
  const endpointPath =
    (env.PETPET_ENDPOINT_FILE && env.PETPET_ENDPOINT_FILE.trim()) ||
    path.join(os.homedir(), '.petpet', 'agy-endpoint.json');
  const cleanAddr = cleanLoopbackAddress(env.ANTIGRAVITY_LS_ADDRESS || '');
  const csrfToken = env.ANTIGRAVITY_CSRF_TOKEN || '';
  if (!endpointPath || !cleanAddr || !csrfToken) return false;

  const parentDir = path.dirname(endpointPath);
  try {
    fs.mkdirSync(parentDir, { recursive: true, mode: 0o700 });
    if (process.platform !== 'win32') {
      try {
        fs.chmodSync(parentDir, 0o700);
      } catch {
        // Ignore chmod failure on restricted filesystems.
      }
    }
    const payload = {
      address: cleanAddr,
      csrfToken,
      projectId: env.ANTIGRAVITY_PROJECT_ID || '',
      agentApiExe: env.ANTIGRAVITY_AGENTAPI_EXE || '',
      updatedAtMs: nowMs,
    };
    const tmpPath = `${endpointPath}.tmp.${process.pid}.${Math.random().toString(16).slice(2, 8)}`;
    fs.writeFileSync(tmpPath, `${JSON.stringify(payload)}\n`, { encoding: 'utf8', mode: 0o600 });
    if (process.platform !== 'win32') {
      try {
        fs.chmodSync(tmpPath, 0o600);
      } catch {
        // Ignore chmod failure.
      }
    }
    fs.renameSync(tmpPath, endpointPath);
    return true;
  } catch {
    return false;
  }
}

export function buildEnvelope(rawText, env = process.env, nowMs = Date.now()) {
  if (!rawText || typeof rawText !== 'string') return null;
  const trimmed = rawText.trim();
  if (!trimmed) return null;
  let parsed;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;

  const payload = { ...parsed, ts: nowMs };
  const addr = env.ANTIGRAVITY_LS_ADDRESS || '';
  const tok = env.ANTIGRAVITY_CSRF_TOKEN || '';
  if (addr && tok) {
    payload._agyAddress = addr;
    payload._agyToken = tok;
    const proj = env.ANTIGRAVITY_PROJECT_ID || '';
    if (proj) {
      payload._agyProjectId = proj;
    }
  }
  return JSON.stringify(payload);
}

function readAllStdin(limitBytes) {
  return new Promise((resolve) => {
    const chunks = [];
    let total = 0;
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve(Buffer.concat(chunks).toString('utf8'));
    };

    process.stdin.on('data', (chunk) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf8');
      const remain = limitBytes - total;
      if (remain <= 0) {
        finish();
        return;
      }
      const slice = buf.length > remain ? buf.subarray(0, remain) : buf;
      chunks.push(slice);
      total += slice.length;
      if (total >= limitBytes) {
        finish();
      }
    });
    process.stdin.on('end', finish);
    process.stdin.on('error', finish);
    process.stdin.resume();
  });
}

export function postHookOverHttp(envelopeJson, hookUrl, timeoutMs = DEFAULT_TIMEOUT_MS) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (replyText) => {
      if (done) return;
      done = true;
      resolve(replyText);
    };

    let target;
    try {
      target = new URL(hookUrl);
    } catch {
      finish('{}');
      return;
    }

    const bodyBuf = Buffer.from(envelopeJson, 'utf8');
    const req = http.request(
      {
        protocol: 'http:',
        hostname: target.hostname,
        port: target.port || 19823,
        path: `${target.pathname}${target.search}`,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Length': bodyBuf.length,
          'X-PetPet-Hook': '1',
          'X-PetPet-Studio': '1',
          Connection: 'close',
        },
      },
      (res) => {
        const chunks = [];
        let total = 0;
        res.on('data', (chunk) => {
          if (total >= MAX_REPLY_BYTES) return;
          const remain = MAX_REPLY_BYTES - total;
          const slice = chunk.length > remain ? chunk.subarray(0, remain) : chunk;
          chunks.push(slice);
          total += slice.length;
        });
        res.on('end', () => {
          clearTimeout(timer);
          if (res.statusCode !== 200) {
            finish('{}');
            return;
          }
          const rawReply = Buffer.concat(chunks).toString('utf8').trim();
          if (!rawReply) {
            finish('{}');
            return;
          }
          try {
            JSON.parse(rawReply);
            finish(rawReply);
          } catch {
            finish('{}');
          }
        });
        res.on('error', () => {
          clearTimeout(timer);
          finish('{}');
        });
      },
    );

    const timer = setTimeout(() => {
      req.destroy();
      finish('{}');
    }, Math.max(50, Math.min(5000, timeoutMs)));

    req.on('error', () => {
      clearTimeout(timer);
      finish('{}');
    });

    req.end(bodyBuf);
  });
}

function delegateToDarwinBinary(binPath) {
  return new Promise((resolve) => {
    let settled = false;
    // Node >= 18.20.2 refuses to spawn .cmd/.bat files without a shell on Windows.
    const needsShell = process.platform === 'win32' && /\.(cmd|bat)$/i.test(binPath);
    const child = needsShell
      ? spawn(`"${binPath}"`, process.argv.slice(2), {
          env: process.env,
          stdio: ['inherit', 'inherit', 'inherit'],
          shell: true,
        })
      : spawn(binPath, process.argv.slice(2), {
          env: process.env,
          stdio: ['inherit', 'inherit', 'inherit'],
        });
    child.on('error', () => {
      if (settled) return;
      settled = true;
      resolve(false);
    });
    child.on('close', () => {
      if (settled) return;
      settled = true;
      resolve(true);
    });
  });
}

async function runCli() {
  const effectivePlatform = process.env.PETPET_EMIT_PLATFORM || process.platform;
  const forceHttp = process.env.PETPET_EMIT_TRANSPORT === 'http';
  const darwinBin = process.env.PETPET_EMIT_DARWIN_BIN || path.join(__dirname, 'petpet-emit');

  if (effectivePlatform === 'darwin' && !forceHttp && fs.existsSync(darwinBin)) {
    const delegated = await delegateToDarwinBinary(darwinBin);
    if (delegated) {
      process.exit(0);
    }
  }

  const nowMs = Date.now();
  persistEndpointFromEnv(process.env, nowMs);

  const rawStdin = await readAllStdin(MAX_STDIN_BYTES);
  const envelope = buildEnvelope(rawStdin, process.env, nowMs);
  if (!envelope) {
    process.stdout.write('{}');
    process.exit(0);
  }

  const hookUrl = resolveSafeHookUrl(process.env.PETPET_HOOK_URL);
  const rawTimeout = Number(process.env.PETPET_HOOK_TIMEOUT_MS);
  const timeoutMs = Number.isFinite(rawTimeout) && rawTimeout > 0 ? rawTimeout : DEFAULT_TIMEOUT_MS;
  const reply = await postHookOverHttp(envelope, hookUrl, timeoutMs);
  process.stdout.write(reply);
  process.exit(0);
}

const isDirectMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectMain) {
  runCli().catch(() => {
    try {
      process.stdout.write('{}');
    } catch {
      // Ignore broken stdout pipe.
    }
    process.exit(0);
  });
}
