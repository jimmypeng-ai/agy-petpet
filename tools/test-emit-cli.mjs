#!/usr/bin/env node
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const EMIT_BIN = path.join(REPO_ROOT, 'plugin', 'bin', 'petpet-emit');

assert.ok(fs.existsSync(EMIT_BIN), `Missing petpet-emit binary at ${EMIT_BIN}; run pnpm build:overlay first`);

function runEmit(stdinText, envOverrides = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(EMIT_BIN, [], {
      env: { ...process.env, ...envOverrides },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    const outChunks = [];
    const errChunks = [];
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error('petpet-emit timed out after 3000ms'));
    }, 3000);

    child.stdout.on('data', (d) => outChunks.push(d));
    child.stderr.on('data', (d) => errChunks.push(d));
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code !== 0) {
        reject(new Error(`petpet-emit exited with ${code}: ${Buffer.concat(errChunks).toString('utf8')}`));
        return;
      }
      resolve(Buffer.concat(outChunks).toString('utf8'));
    });

    child.stdin.end(stdinText);
  });
}

async function testOfflineReturnsEmptyJSONQuickly() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'petpet-emit-off-'));
  try {
    const env = {
      PETPET_OVERLAY_SOCK: path.join(tmpDir, 'missing.sock'),
      PETPET_ENDPOINT_FILE: path.join(tmpDir, 'agy-endpoint.json'),
    };
    // Warm up dyld/AMFI cache for freshly built binary before timing
    await runEmit('{"hookEventName":"SessionStart","conversationId":"c-warm"}', env);

    const start = Date.now();
    const out = await runEmit('{"hookEventName":"PreInvocation","conversationId":"c-1"}', env);
    const elapsedMs = Date.now() - start;
    assert.equal(out, '{}', `expected {} when offline, got ${out}`);
    assert.ok(elapsedMs < 250, `offline emit too slow: ${elapsedMs}ms`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function testOnlineSendsNDJSONPayload() {
  const tmpDir = fs.mkdtempSync('/tmp/pp-emit-');
  const sockPath = path.join(tmpDir, 'o.sock');
  let receivedLine = '';

  const server = net.createServer((conn) => {
    let buf = '';
    conn.setEncoding('utf8');
    conn.on('data', (chunk) => {
      buf += chunk;
      const nl = buf.indexOf('\n');
      if (nl !== -1) {
        receivedLine = buf.slice(0, nl);
        conn.end('{}\n');
      }
    });
  });

  try {
    await new Promise((resolve) => server.listen(sockPath, resolve));
    const out = await runEmit(
      '{"hookEventName":"PostToolUse","conversationId":"conv-42","toolCall":{"name":"run_command"}}',
      {
        PETPET_OVERLAY_SOCK: sockPath,
        PETPET_ENDPOINT_FILE: path.join(tmpDir, 'agy-endpoint.json'),
        ANTIGRAVITY_LS_ADDRESS: 'localhost:51234',
        ANTIGRAVITY_CSRF_TOKEN: 'tok-abc',
        ANTIGRAVITY_PROJECT_ID: 'proj-1',
      },
    );
    assert.equal(out, '{}');
    const parsed = JSON.parse(receivedLine);
    assert.equal(parsed.conversationId, 'conv-42');
    assert.equal(parsed.hookEventName, 'PostToolUse');
    assert.equal(parsed._agyAddress, 'localhost:51234');
    assert.equal(parsed._agyToken, 'tok-abc');
    assert.equal(parsed._agyProjectId, 'proj-1');
    assert.equal(typeof parsed.ts, 'number');
  } finally {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function testOnlineForwardsInjectedHookReply() {
  const tmpDir = fs.mkdtempSync('/tmp/pp-reply-');
  const sockPath = path.join(tmpDir, 'r.sock');
  const want = '{"injectSteps":[{"userMessage":"继续跟进内容"}]}';

  const server = net.createServer((conn) => {
    conn.on('data', () => {
      conn.end(`${want}\n`);
    });
  });

  try {
    await new Promise((resolve) => server.listen(sockPath, resolve));
    const out = await runEmit('{"hookEventName":"PreInvocation","conversationId":"conv-99"}', {
      PETPET_OVERLAY_SOCK: sockPath,
      PETPET_ENDPOINT_FILE: path.join(tmpDir, 'agy-endpoint.json'),
    });
    assert.equal(out, want);
  } finally {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function testPersistsEndpointFileAtomically() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'petpet-emit-ep-'));
  const epFile = path.join(tmpDir, 'petpet', 'agy-endpoint.json');
  try {
    await runEmit('{"hookEventName":"SessionStart","conversationId":"c-persist"}', {
      PETPET_OVERLAY_SOCK: path.join(tmpDir, 'missing.sock'),
      PETPET_ENDPOINT_FILE: epFile,
      ANTIGRAVITY_LS_ADDRESS: 'http://localhost:51234',
      ANTIGRAVITY_CSRF_TOKEN: 'tok-123',
      ANTIGRAVITY_PROJECT_ID: 'proj-abc',
    });
    const st = fs.statSync(epFile);
    assert.equal(st.mode & 0o777, 0o600, 'endpoint file must have 0600 permissions');
    const parsed = JSON.parse(fs.readFileSync(epFile, 'utf8'));
    assert.equal(parsed.address, 'localhost:51234');
    assert.equal(parsed.csrfToken, 'tok-123');
    assert.equal(parsed.projectId, 'proj-abc');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

await testOfflineReturnsEmptyJSONQuickly();
await testOnlineSendsNDJSONPayload();
await testOnlineForwardsInjectedHookReply();
await testPersistsEndpointFileAtomically();
console.log('petpet-emit (Swift CLI): 4/4 integration tests passed.');
