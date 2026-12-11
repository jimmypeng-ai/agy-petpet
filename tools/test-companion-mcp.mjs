import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { createServer as createNetServer } from 'node:net';
import { createInterface } from 'node:readline';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(repoRoot, 'plugin/mcp-server/package.json'));
const { build } = require('esbuild');
const tempDir = mkdtempSync(path.join(os.tmpdir(), 'petpet-mcp-test-'));
const bundleDir = path.join(tempDir, 'plugin', 'mcp-server', 'dist');
const bundlePath = path.join(bundleDir, 'server.mjs');
const dataDir = path.join(tempDir, 'data');
const socketPath = process.platform === 'win32'
  ? `\\\\.\\pipe\\petpet-mcp-test-${process.pid}-${Date.now()}`
  : path.join(tempDir, '.petpet', 'overlay.sock');
let bridge;
let socketFixture;
let serverProcess;
let dropBridgeResponse = false;
let responseFactory = () => ({ ok: true });
const selectionRequests = [];
const socketMessages = [];

function listenForBridge() {
  bridge = createServer(async (request, response) => {
    if (request.method !== 'POST' || request.url !== '/select-skin') {
      response.writeHead(404).end();
      return;
    }

    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    selectionRequests.push(body);
    if (dropBridgeResponse) {
      request.socket.destroy();
      return;
    }
    response.writeHead(200, { 'Content-Type': 'application/json' });
    response.end(JSON.stringify(responseFactory(body)));
  });

  return new Promise((resolve, reject) => {
    bridge.once('error', reject);
    bridge.listen(0, '127.0.0.1', () => {
      const address = bridge.address();
      assert.ok(address && typeof address === 'object');
      resolve(address.port);
    });
  });
}

function listenForSocket(socketPath) {
  socketFixture = createNetServer((socket) => {
    let buffered = '';
    socket.on('data', (chunk) => {
      buffered += chunk.toString('utf8');
      const lines = buffered.split('\n');
      buffered = lines.pop() || '';
      for (const line of lines) {
        if (!line) continue;
        const message = JSON.parse(line);
        socketMessages.push(message);
        socketFixture.emit('control', message);
      }
    });
  });
  return new Promise((resolve, reject) => {
    socketFixture.once('error', reject);
    socketFixture.listen(socketPath, resolve);
  });
}

function waitForSocketMessage() {
  if (socketMessages.length > 0) return Promise.resolve(socketMessages.at(-1));
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socketFixture.off('control', onControl);
      reject(new Error('Timed out waiting for the isolated socket fallback'));
    }, 3000);
    const onControl = (message) => {
      clearTimeout(timer);
      socketFixture.off('control', onControl);
      resolve(message);
    };
    socketFixture.once('control', onControl);
  });
}

function createRpcClient(child) {
  const pending = new Map();
  let nextId = 0;
  const lines = createInterface({ input: child.stdout });
  lines.on('line', (line) => {
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      return;
    }
    const entry = pending.get(message.id);
    if (!entry) return;
    pending.delete(message.id);
    clearTimeout(entry.timer);
    if (message.error) entry.reject(new Error(message.error.message || 'MCP request failed'));
    else entry.resolve(message.result);
  });

  child.once('exit', (code) => {
    for (const entry of pending.values()) {
      clearTimeout(entry.timer);
      entry.reject(new Error(`MCP server exited with code ${code}`));
    }
    pending.clear();
  });

  return {
    request(method, params = {}) {
      const id = ++nextId;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(new Error(`Timed out waiting for MCP ${method}`));
        }, 10000);
        pending.set(id, { resolve, reject, timer });
        child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
      });
    },
    notify(method, params = {}) {
      child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method, params })}\n`);
    },
  };
}

async function callTool(client, name, args = {}) {
  return client.request('tools/call', { name, arguments: args });
}

async function stopServer() {
  if (!serverProcess || serverProcess.exitCode !== null) return;
  const exited = new Promise((resolve) => serverProcess.once('exit', resolve));
  serverProcess.kill('SIGTERM');
  await Promise.race([exited, new Promise((resolve) => setTimeout(resolve, 2000))]);
}

try {
  mkdirSync(bundleDir, { recursive: true });
  if (process.platform !== 'win32') mkdirSync(path.dirname(socketPath), { recursive: true });
  await build({
    entryPoints: [path.join(repoRoot, 'plugin/mcp-server/src/server.ts')],
    outfile: bundlePath,
    bundle: true,
    platform: 'node',
    format: 'esm',
    banner: {
      js: "import { createRequire as __petpetCreateRequire } from 'module'; const require = __petpetCreateRequire(import.meta.url);",
    },
    logLevel: 'silent',
  });
  const bridgePort = await listenForBridge();
  const bundledSource = readFileSync(bundlePath, 'utf8');
  let fixtureBundle = bundledSource.replace(
    'http://127.0.0.1:19823/select-skin',
    `http://127.0.0.1:${bridgePort}/select-skin`,
  );
  assert.notEqual(fixtureBundle, bundledSource, 'Expected to redirect the temporary bundle to the mock bridge');
  const socketPathExpression = 'path.join(os.homedir(), ".petpet", "overlay.sock")';
  const bundleWithMockHttp = fixtureBundle;
  fixtureBundle = fixtureBundle.replace(socketPathExpression, JSON.stringify(socketPath));
  assert.notEqual(fixtureBundle, bundleWithMockHttp, 'Expected to redirect the temporary bundle to the fixture socket');
  writeFileSync(bundlePath, fixtureBundle);
  await listenForSocket(socketPath);

  const runtimeRegistryPath = path.resolve(bundleDir, '../../../skins/registry.json');
  const alternateRegistryPath = path.resolve(bundleDir, '../../skins/registry.json');
  assert.equal(runtimeRegistryPath, path.join(tempDir, 'skins', 'registry.json'));
  assert.equal(alternateRegistryPath, path.join(tempDir, 'plugin', 'skins', 'registry.json'));
  assert.equal(existsSync(runtimeRegistryPath), false);
  assert.equal(existsSync(alternateRegistryPath), false);

  const childEnv = { ...process.env };
  delete childEnv.ANTIGRAVITY_LS_ADDRESS;
  delete childEnv.ANTIGRAVITY_CSRF_TOKEN;
  delete childEnv.ANTIGRAVITY_PROJECT_ID;
  assert.equal(childEnv.HOME, process.env.HOME);

  serverProcess = spawn(process.execPath, [bundlePath, `--data-dir=${dataDir}`], {
    cwd: tempDir,
    env: childEnv,
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  const client = createRpcClient(serverProcess);
  await client.request('initialize', {
    protocolVersion: '2025-03-26',
    capabilities: {},
    clientInfo: { name: 'petpet-companion-test', version: '1.0.0' },
  });
  client.notify('notifications/initialized');

  const listed = await callTool(client, 'list_skins');
  assert.equal(listed.structuredContent.starters.length, 60);
  assert.equal(listed.structuredContent.starters.filter((skin) => skin.is3D).length, 6);
  assert.equal(listed.structuredContent.starters.filter((skin) => !skin.is3D).length, 54);
  assert.equal(selectionRequests.length, 0);

  const bundledIds = listed.structuredContent.starters.map((skin) => skin.id);
  const bundledEmber = listed.structuredContent.starters.find((skin) => skin.id === 'ember-sprite');
  mkdirSync(path.dirname(runtimeRegistryPath), { recursive: true });
  writeFileSync(runtimeRegistryPath, JSON.stringify({ skins: [{
    id: 'ember-sprite',
    displayName: 'Fixture runtime override',
    description: 'Partial runtime registry fixture',
  }] }));
  const listedWithPartialRegistry = await callTool(client, 'list_skins');
  assert.equal(listedWithPartialRegistry.structuredContent.starters.length, 60);
  assert.equal(listedWithPartialRegistry.structuredContent.starters.filter((skin) => skin.is3D).length, 6);
  assert.equal(listedWithPartialRegistry.structuredContent.starters.filter((skin) => !skin.is3D).length, 54);
  for (const id of bundledIds) {
    assert.ok(listedWithPartialRegistry.structuredContent.starters.some((skin) => skin.id === id), `Missing bundled skin ${id}`);
  }
  const overriddenEmber = listedWithPartialRegistry.structuredContent.starters.find((skin) => skin.id === 'ember-sprite');
  assert.equal(overriddenEmber.displayName, 'Fixture runtime override');
  assert.equal(overriddenEmber.license, bundledEmber.license);

  const partialRegistry = JSON.parse(readFileSync(runtimeRegistryPath, 'utf8'));
  partialRegistry.skins.push({
    id: 'fixture-extra-skin',
    displayName: 'Fixture appended skin',
    description: 'Runtime-only registry entry',
  });
  writeFileSync(runtimeRegistryPath, JSON.stringify(partialRegistry));
  const listedWithAppendedRegistry = await callTool(client, 'list_skins');
  assert.equal(listedWithAppendedRegistry.structuredContent.starters.length, 61);
  assert.ok(listedWithAppendedRegistry.structuredContent.starters.some((skin) => skin.id === 'fixture-extra-skin'));
  for (const id of bundledIds) {
    assert.ok(listedWithAppendedRegistry.structuredContent.starters.some((skin) => skin.id === id), `Missing bundled skin after append ${id}`);
  }

  responseFactory = (body) => ({ ok: true, activeSkinId: body.skinId });
  const selected = await callTool(client, 'select_skin', { skinId: 'ember-sprite' });
  assert.equal(selected.isError, undefined);
  assert.equal(selected.structuredContent.ok, true);
  assert.equal(selectionRequests.at(-1).skinId, 'ember-sprite');

  responseFactory = () => ({ ok: true });
  const selectedWithoutActiveId = await callTool(client, 'select_skin', { skinId: 'ember-sprite' });
  assert.equal(selectedWithoutActiveId.isError, undefined);
  assert.equal(selectedWithoutActiveId.structuredContent.ok, true);

  responseFactory = () => ({ activeSkinId: 'ember-sprite' });
  const unconfirmed = await callTool(client, 'select_skin', { skinId: 'ember-sprite' });
  assert.equal(unconfirmed.isError, true);
  assert.equal(unconfirmed.structuredContent.ok, false);

  responseFactory = () => ({ ok: false, error: 'fixture rejection' });
  const rejected = await callTool(client, 'select_skin', { skinId: 'ember-sprite' });
  assert.equal(rejected.isError, true);
  assert.equal(rejected.structuredContent.ok, false);

  responseFactory = () => ({ ok: true, activeSkinId: 'volt-bun' });
  const mismatched = await callTool(client, 'select_skin', { skinId: 'ember-sprite' });
  assert.equal(mismatched.isError, true);
  assert.equal(mismatched.structuredContent.ok, false);

  dropBridgeResponse = true;
  const offline = await callTool(client, 'select_skin', { skinId: 'ember-sprite' });
  dropBridgeResponse = false;
  const socketMessage = await waitForSocketMessage();
  assert.equal(socketMessage.control, 'selectSkin');
  assert.equal(socketMessage.skinId, 'ember-sprite');
  assert.equal(offline.isError, true);
  assert.equal(offline.structuredContent.ok, false);
  assert.equal(offline.structuredContent.socketFallbackAttempted, true);
  assert.equal(Object.hasOwn(offline.structuredContent, 'socketNotified'), false);

  const missing = await callTool(client, 'select_skin', { skinId: '../missing-fixture-skin' });
  assert.equal(missing.isError, true);

  console.log('MCP companion checks passed: bundled 60 skins, strict confirmations, isolated socket fallback, and normalized failures.');
} finally {
  await stopServer();
  if (bridge?.listening) await new Promise((resolve) => bridge.close(resolve));
  if (socketFixture?.listening) await new Promise((resolve) => socketFixture.close(resolve));
  rmSync(tempDir, { recursive: true, force: true });
}
