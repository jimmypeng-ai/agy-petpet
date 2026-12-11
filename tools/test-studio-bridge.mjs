import assert from 'node:assert/strict';
import { beforeEach, afterEach, test } from 'node:test';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Use the existing bundler so this test also works on Node 20 without TypeScript loaders.
const require = createRequire(path.join(repoRoot, 'plugin/mcp-server/package.json'));
const { build } = require('esbuild');
const compiled = await build({
  entryPoints: [path.join(repoRoot, 'packages/studio/src/mcpBridge.ts')],
  bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022',
  plugins: [{
    name: 'isolated-mcp-host',
    setup(plugin) {
      plugin.onResolve({ filter: /^@modelcontextprotocol\/ext-apps$/ }, () => ({ path: 'mcp-host', namespace: 'fixture' }));
      plugin.onLoad({ filter: /.*/, namespace: 'fixture' }, () => ({ contents: `
        export class App {
          async connect() {}
          getHostContext() { return {}; }
          getHostCapabilities() { return { serverTools: true }; }
          async callServerTool(args) { return window.__serverTool(args); }
        }
        export function applyDocumentTheme() {}
        export function applyHostStyleVariables() {}
      ` }));
    },
  }],
});
const { StudioBridge } = await import('data:text/javascript;base64,' + Buffer.from(compiled.outputFiles[0].contents).toString('base64'));
const originalFetch = globalThis.fetch;
const originalWindow = globalThis.window;
const pending = new Set();
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
function mockSelect(reply) {
  const requests = [];
  globalThis.fetch = async (url) => { requests.push(String(url)); return String(url).endsWith('/health') ? json({ ok: true }) : reply(); };
  return requests;
}
beforeEach(() => {
  globalThis.window = {
    self: globalThis, top: globalThis,
    setTimeout(fn, ms) { const timer = setTimeout(fn, ms); pending.add(timer); return timer; },
    clearTimeout(timer) { pending.delete(timer); clearTimeout(timer); },
  };
});
afterEach(() => {
  for (const timer of pending) clearTimeout(timer);
  pending.clear();
  globalThis.fetch = originalFetch;
  if (originalWindow === undefined) delete globalThis.window;
  else globalThis.window = originalWindow;
});

for (const skinId of ['voxel-shiba-3d', 'jade-dragon']) {
  test(`selects ${skinId} after the desktop confirms its active ID`, async () => {
    mockSelect(() => json({ ok: true, activeSkinId: skinId }));
    const result = await new StudioBridge().selectBuiltInSkin(skinId);
    assert.equal(result.ok, true);
    assert.equal(result.activeSkinId, skinId);
    assert.equal(result.via, 'http');
  });
}

test('does not treat HTTP 200 with ok:false as a successful switch', async () => {
  mockSelect(() => json({ ok: false, error: 'The skin could not be loaded' }));
  const result = await new StudioBridge().selectBuiltInSkin('jade-dragon');
  assert.equal(result.ok, false);
  assert.equal(result.error, 'The skin could not be loaded');
});

test('does not confirm a different active skin', async () => {
  mockSelect(() => json({ ok: true, activeSkinId: 'voxel-shiba-3d' }));
  const result = await new StudioBridge().selectBuiltInSkin('jade-dragon');
  assert.equal(result.ok, false);
  assert.ok(result.error);
});

test('does not confirm an unrelated or malformed success response', async () => {
  mockSelect(() => new Response('not a PetPet response', { status: 200 }));
  const result = await new StudioBridge().selectBuiltInSkin('jade-dragon');
  assert.equal(result.ok, false);
  assert.ok(result.error);
});

test('preserves an unknown-skin response without treating the daemon as offline', async () => {
  mockSelect(() => json({ ok: false, error: 'Unknown skin' }, 404));
  const result = await new StudioBridge().selectBuiltInSkin('missing-skin');
  assert.equal(result.ok, false);
  assert.equal(result.notFound, true);
  assert.notEqual(result.offline, true);
});

test('clears the selection timeout when a connection fails', async () => {
  mockSelect(() => { throw new Error('connection reset'); });
  const result = await new StudioBridge().selectBuiltInSkin('jade-dragon');
  assert.equal(result.ok, false);
  assert.equal(result.offline, true);
  assert.equal(pending.size, 0);
});

test('clears the health-check timeout when a connection fails', async () => {
  globalThis.fetch = async () => { throw new Error('offline'); };
  const result = await new StudioBridge().probeLocalDaemon();
  assert.equal(result.overlayConnected, false);
  assert.equal(pending.size, 0);
});

const customSkin = { id: 'my-pet', displayName: 'My Pet', renderMode: 'smooth', slots: { default: 'data:image/png;base64,AAAA' } };

for (const reply of [
  { isError: true, structuredContent: { ok: false, skinId: 'my-pet', error: 'save rejected' } },
  { isError: true, structuredContent: { skinId: 'my-pet' } },
  { structuredContent: { ok: false, skinId: 'my-pet', error: 'save rejected' } },
]) {
  test(`rejects an explicit MCP application failure ${JSON.stringify(reply)}`, async () => {
    const requests = mockSelect(() => json({ skinId: 'unexpected-fallback' }));
    window.self = {};
    window.__serverTool = async () => reply;
    const bridge = new StudioBridge();
    await bridge.init({ onPreload() {}, onThemeChange() {} });
    await assert.rejects(bridge.applyLocalSkin(customSkin));
    assert.equal(requests.some(url => url.endsWith('/apply-local-skin')), false);
  });
}

test('accepts a confirmed custom skin from the MCP host', async () => {
  mockSelect(() => json({}));
  window.self = {};
  window.__serverTool = async () => ({ structuredContent: { skinId: 'my-pet', localDir: '/fixture/my-pet' } });
  const bridge = new StudioBridge();
  await bridge.init({ onPreload() {}, onThemeChange() {} });
  assert.equal((await bridge.applyLocalSkin(customSkin)).skinId, 'my-pet');
});

test('rejects HTTP application failure even when it includes a skin ID', async () => {
  mockSelect(() => json({ ok: false, skinId: 'my-pet', error: 'save rejected' }));
  await assert.rejects(new StudioBridge().applyLocalSkin(customSkin), /save rejected/);
});

test('accepts a confirmed custom skin from the HTTP bridge', async () => {
  mockSelect(() => json({ skinId: 'my-pet', localDir: '/fixture/my-pet' }));
  assert.equal((await new StudioBridge().applyLocalSkin(customSkin)).skinId, 'my-pet');
});
