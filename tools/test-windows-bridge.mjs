#!/usr/bin/env node
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  buildEnvelope,
  cleanLoopbackAddress,
  resolveSafeHookUrl,
} from '../plugin/bin/petpet-emit.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const EMIT_MJS = path.join(REPO_ROOT, 'plugin', 'bin', 'petpet-emit.mjs');
const WIN_OVERLAY_DIR = path.join(REPO_ROOT, 'packages', 'windows-overlay');
const MAC_OVERLAY_DIR = path.join(REPO_ROOT, 'packages', 'macos-overlay');

function runNodeEmitter(stdinText, envOverrides = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [EMIT_MJS], {
      env: { ...process.env, ...envOverrides },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    const outChunks = [];
    const errChunks = [];
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error('petpet-emit.mjs timed out after 4000ms'));
    }, 4000);

    child.stdout.on('data', (d) => outChunks.push(d));
    child.stderr.on('data', (d) => errChunks.push(d));
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({
        code,
        stdout: Buffer.concat(outChunks).toString('utf8'),
        stderr: Buffer.concat(errChunks).toString('utf8'),
      });
    });

    child.stdin.end(stdinText);
  });
}

function testHooksJsonConfiguration() {
  const hooksPath = path.join(REPO_ROOT, 'plugin', 'hooks.json');
  const hooksJson = JSON.parse(fs.readFileSync(hooksPath, 'utf8'));
  const group = hooksJson['petpet-status'];
  assert.ok(group, 'hooks.json missing petpet-status group');

  for (const eventName of ['SessionStart', 'PreInvocation', 'PostInvocation', 'Stop']) {
    assert.ok(Array.isArray(group[eventName]) && group[eventName].length > 0, `missing hook ${eventName}`);
    assert.equal(group[eventName][0].command, 'node ./bin/petpet-emit.mjs');
  }
  assert.equal(group.PostToolUse[0].hooks[0].command, 'node ./bin/petpet-emit.mjs');
}

function testHelperFunctions() {
  assert.equal(cleanLoopbackAddress('http://127.0.0.1:51234'), '127.0.0.1:51234');
  assert.equal(cleanLoopbackAddress('localhost:49152'), 'localhost:49152');
  assert.equal(cleanLoopbackAddress('https://127.0.0.1:51234'), '');
  assert.equal(cleanLoopbackAddress('192.168.1.5:51234'), '');
  assert.equal(cleanLoopbackAddress('127.0.0.1:99999'), '');

  assert.equal(
    resolveSafeHookUrl('http://127.0.0.1:29999/hook-event'),
    'http://127.0.0.1:29999/hook-event',
  );
  assert.equal(
    resolveSafeHookUrl('https://evil.example.com/hook-event'),
    'http://127.0.0.1:19823/hook-event',
  );

  const envJson = buildEnvelope(
    '{"hookEventName":"PreInvocation","conversationId":"c-10"}',
    {
      ANTIGRAVITY_LS_ADDRESS: '127.0.0.1:60123',
      ANTIGRAVITY_CSRF_TOKEN: 'csrf-xyz',
      ANTIGRAVITY_PROJECT_ID: 'proj-win',
    },
    1700000000000,
  );
  const parsed = JSON.parse(envJson);
  assert.equal(parsed.ts, 1700000000000);
  assert.equal(parsed._agyAddress, '127.0.0.1:60123');
  assert.equal(parsed._agyToken, 'csrf-xyz');
  assert.equal(parsed._agyProjectId, 'proj-win');
}

async function testWindowsHttpHookDeliveryAndReply() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pp-win-http-'));
  const endpointFile = path.join(tmpDir, 'petpet', 'agy-endpoint.json');

  let receivedHeaders = null;
  let receivedPayload = null;
  const injectedReply = '{"injectSteps":[{"userMessage":"Windows capsule follow-up"}]}';

  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      receivedHeaders = req.headers;
      receivedPayload = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(injectedReply);
    });
  });

  try {
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;

    const result = await runNodeEmitter(
      '{"hookEventName":"PostToolUse","conversationId":"win-conv-1","toolCall":{"name":"edit_file"}}',
      {
        PETPET_EMIT_PLATFORM: 'win32',
        PETPET_EMIT_TRANSPORT: 'http',
        PETPET_HOOK_URL: `http://127.0.0.1:${port}/hook-event`,
        PETPET_ENDPOINT_FILE: endpointFile,
        ANTIGRAVITY_LS_ADDRESS: 'http://127.0.0.1:53123',
        ANTIGRAVITY_CSRF_TOKEN: 'win-tok-777',
        ANTIGRAVITY_PROJECT_ID: 'win-proj',
      },
    );

    assert.equal(result.code, 0);
    assert.equal(result.stderr, '');
    assert.equal(result.stdout, injectedReply);
    assert.equal(receivedHeaders['x-petpet-hook'], '1');
    assert.equal(receivedHeaders['x-petpet-studio'], '1');
    assert.equal(receivedPayload.conversationId, 'win-conv-1');
    assert.equal(receivedPayload.hookEventName, 'PostToolUse');
    assert.equal(receivedPayload._agyAddress, 'http://127.0.0.1:53123');
    assert.equal(receivedPayload._agyToken, 'win-tok-777');
    assert.equal(typeof receivedPayload.ts, 'number');

    const persisted = JSON.parse(fs.readFileSync(endpointFile, 'utf8'));
    assert.equal(persisted.address, '127.0.0.1:53123');
    assert.equal(persisted.csrfToken, 'win-tok-777');
    assert.equal(persisted.projectId, 'win-proj');
  } finally {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function testWindowsHttpOfflineAndTimeoutExitSilently() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pp-win-off-'));

  // Grab an unused ephemeral port
  const probe = net.createServer();
  await new Promise((resolve) => probe.listen(0, '127.0.0.1', resolve));
  const closedPort = probe.address().port;
  await new Promise((resolve) => probe.close(resolve));

  // Hang server to test 800ms timeout enforcement
  const hangServer = http.createServer((_req, _res) => {
    // Intentionally never respond
  });
  await new Promise((resolve) => hangServer.listen(0, '127.0.0.1', resolve));
  const hangPort = hangServer.address().port;

  try {
    const startOff = Date.now();
    const offlineRes = await runNodeEmitter('{"hookEventName":"SessionStart","conversationId":"off-1"}', {
      PETPET_EMIT_PLATFORM: 'win32',
      PETPET_EMIT_TRANSPORT: 'http',
      PETPET_HOOK_URL: `http://127.0.0.1:${closedPort}/hook-event`,
      PETPET_ENDPOINT_FILE: path.join(tmpDir, 'ep.json'),
    });
    const offElapsed = Date.now() - startOff;
    assert.equal(offlineRes.code, 0);
    assert.equal(offlineRes.stdout, '{}');
    assert.equal(offlineRes.stderr, '');
    assert.ok(offElapsed < 1200, `offline HTTP fallback took too long: ${offElapsed}ms`);

    const startHang = Date.now();
    const hangRes = await runNodeEmitter('{"hookEventName":"PreInvocation","conversationId":"hang-1"}', {
      PETPET_EMIT_PLATFORM: 'win32',
      PETPET_EMIT_TRANSPORT: 'http',
      PETPET_HOOK_URL: `http://127.0.0.1:${hangPort}/hook-event`,
      PETPET_HOOK_TIMEOUT_MS: '250',
      PETPET_ENDPOINT_FILE: path.join(tmpDir, 'ep2.json'),
    });
    const hangElapsed = Date.now() - startHang;
    assert.equal(hangRes.code, 0);
    assert.equal(hangRes.stdout, '{}');
    assert.ok(hangElapsed < 1500, `hung HTTP server timeout exceeded: ${hangElapsed}ms`);
  } finally {
    hangServer.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function testDarwinBinaryDelegation() {
  const realDarwinBin = path.join(REPO_ROOT, 'plugin', 'bin', 'petpet-emit');
  if (process.platform === 'darwin' && fs.existsSync(realDarwinBin)) {
    const tmpDir = fs.mkdtempSync('/tmp/pp-mjs-darwin-');
    const sockPath = path.join(tmpDir, 'o.sock');
    let sockReceived = '';

    const server = net.createServer((conn) => {
      conn.setEncoding('utf8');
      conn.on('data', (chunk) => {
        sockReceived += chunk;
        if (sockReceived.includes('\n')) {
          conn.end('{"injectSteps":[{"userMessage":"from-darwin-sock"}]}\n');
        }
      });
    });

    try {
      await new Promise((resolve) => server.listen(sockPath, resolve));
      const res = await runNodeEmitter('{"hookEventName":"PreInvocation","conversationId":"mac-1"}', {
        PETPET_OVERLAY_SOCK: sockPath,
        PETPET_ENDPOINT_FILE: path.join(tmpDir, 'ep.json'),
      });
      assert.equal(res.code, 0);
      assert.equal(res.stdout, '{"injectSteps":[{"userMessage":"from-darwin-sock"}]}');
      assert.equal(JSON.parse(sockReceived.trim()).conversationId, 'mac-1');
    } finally {
      server.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
    return;
  }

  // On Windows/Linux CI where Mach-O binary cannot execute, test delegation with a mock executable
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pp-mock-darwin-'));
  try {
    const isWin = process.platform === 'win32';
    const mockBin = path.join(tmpDir, isWin ? 'mock-emit.cmd' : 'mock-emit.sh');
    if (isWin) {
      fs.writeFileSync(mockBin, '@echo off\r\n<nul set /p ={"delegated":true}\r\n', 'ascii');
    } else {
      fs.writeFileSync(mockBin, '#!/bin/sh\nprintf \'{"delegated":true}\'\n', { mode: 0o755 });
    }
    const res = await runNodeEmitter('{"hookEventName":"SessionStart"}', {
      PETPET_EMIT_PLATFORM: 'darwin',
      PETPET_EMIT_DARWIN_BIN: mockBin,
    });
    assert.equal(res.code, 0);
    assert.equal(res.stdout.trim(), '{"delegated":true}');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function testWindowsCommandLineExtractionRegexes() {
  const agyClientCs = fs.readFileSync(
    path.join(WIN_OVERLAY_DIR, 'Services', 'AgyClient.cs'),
    'utf8',
  );
  assert.ok(agyClientCs.includes('language_server_windows'), 'AgyClient.cs must match language_server_windows');
  assert.ok(agyClientCs.includes('--csrf_token'), 'AgyClient.cs must extract --csrf_token');
  assert.ok(agyClientCs.includes('--extension_server_port'), 'AgyClient.cs must extract --extension_server_port');

  // Mirror exact C# regexes from AgyClient.cs
  const csrfRe = /--csrf_token(?:=|\s+)(?:"([^"]+)"|'([^']+)'|([^\s"']+))/i;
  const extPortRe = /--extension_server_port(?:=|\s+)(?:"?(\d{2,5})"?|'?(\d{2,5})'?)/i;
  const fbPortRe = /--(?:server_port|port|grpc_port|http_port)(?:=|\s+)(?:"?(\d{2,5})"?|'?(\d{2,5})'?)/i;

  function extractWinEndpoint(cmdLine) {
    if (!cmdLine) return null;
    if (!/language_server_windows/i.test(cmdLine) && !/--csrf_token/i.test(cmdLine)) {
      return null;
    }
    const tm = csrfRe.exec(cmdLine);
    if (!tm) return null;
    const csrfToken = tm[1] || tm[2] || tm[3] || '';
    if (!csrfToken) return null;
    const pm = extPortRe.exec(cmdLine) || fbPortRe.exec(cmdLine);
    const port = pm ? Number(pm[1] || pm[2]) : 0;
    return {
      csrfToken,
      port,
      address: port > 0 && port <= 65535 ? `127.0.0.1:${port}` : '',
    };
  }

  const case1 = extractWinEndpoint(
    '"C:\\Users\\dev\\AppData\\Local\\Programs\\Antigravity\\resources\\app\\extensions\\agy\\bin\\language_server_windows_x64.exe" --csrf_token 9f8a7b6c-1234 --extension_server_port 58124 --random_port',
  );
  assert.deepEqual(case1, {
    csrfToken: '9f8a7b6c-1234',
    port: 58124,
    address: '127.0.0.1:58124',
  });

  const case2 = extractWinEndpoint(
    'language_server_windows_x64.exe --csrf_token="tok_eq_quoted" --extension_server_port="49200"',
  );
  assert.deepEqual(case2, {
    csrfToken: 'tok_eq_quoted',
    port: 49200,
    address: '127.0.0.1:49200',
  });

  const case3 = extractWinEndpoint(
    "C:\\Antigravity\\language_server_windows_arm64.exe --extension_server_port '61005' --csrf_token 'single_quoted_tok'",
  );
  assert.deepEqual(case3, {
    csrfToken: 'single_quoted_tok',
    port: 61005,
    address: '127.0.0.1:61005',
  });

  assert.equal(extractWinEndpoint('C:\\Windows\\explorer.exe'), null);
  assert.equal(extractWinEndpoint('language_server_windows_x64.exe --extension_server_port 50000'), null);
}

function validateXmlWellFormed(filePath) {
  const xml = fs.readFileSync(filePath, 'utf8');
  // Strip XML declaration and comments
  const body = xml
    .replace(/^\uFEFF/, '')
    .replace(/<\?xml[^?]*\?>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .trim();
  assert.ok(body.length > 0, `Empty XML file: ${filePath}`);

  const stack = [];
  const tagRegex = /<\/?([A-Za-z_][\w.:-]*)(\s+(?:[^>"'/]|\/(?!>)|"[^"]*"|'[^']*')*)?\s*(\/?)>/g;
  let match;
  let rootSeen = false;

  while ((match = tagRegex.exec(body)) !== null) {
    const full = match[0];
    const name = match[1];
    const selfClosing = match[3] === '/';
    const isClosing = full.startsWith('</');

    if (isClosing) {
      assert.ok(stack.length > 0, `Unexpected closing tag </${name}> in ${filePath}`);
      const top = stack.pop();
      assert.equal(top, name, `Mismatched XML tag in ${filePath}: expected </${top}>, found </${name}>`);
    } else if (!selfClosing) {
      rootSeen = true;
      stack.push(name);
    } else {
      rootSeen = true;
    }
  }

  assert.ok(rootSeen, `No root XML element found in ${filePath}`);
  assert.equal(stack.length, 0, `Unclosed XML tags [${stack.join(', ')}] in ${filePath}`);
  return xml;
}

function collectFilesRecursive(dir, predicate = () => true) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'bin' || entry.name === 'obj' || entry.name === 'publish') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectFilesRecursive(full, predicate));
    } else if (predicate(full)) {
      out.push(full);
    }
  }
  return out;
}

function testStudioHttpContractAndWindowsStaticAudit() {
  // 1. Validate XML of .csproj, app.manifest, and all .xaml files
  const xmlFiles = collectFilesRecursive(
    WIN_OVERLAY_DIR,
    (f) => f.endsWith('.csproj') || f.endsWith('.xaml') || f.endsWith('.manifest'),
  );
  assert.ok(xmlFiles.length >= 5, `Expected >= 5 XML/XAML files, found ${xmlFiles.length}`);
  for (const xf of xmlFiles) {
    validateXmlWellFormed(xf);
  }

  // 2. Verify XAML event handlers match .xaml.cs methods
  const xamlFiles = xmlFiles.filter((f) => f.endsWith('.xaml'));
  const eventAttrs = [
    'Loaded',
    'Closing',
    'Click',
    'TextChanged',
    'SelectionChanged',
    'ValueChanged',
    'PreviewKeyDown',
    'MouseLeftButtonDown',
    'MouseLeftButtonUp',
    'MouseRightButtonUp',
    'MouseMove',
    'MouseEnter',
    'MouseLeave',
    'Drop',
  ];
  for (const xamlPath of xamlFiles) {
    const xamlText = fs.readFileSync(xamlPath, 'utf8');
    const csPath = `${xamlPath}.cs`;
    assert.ok(fs.existsSync(csPath), `Missing code-behind ${csPath}`);
    const csText = fs.readFileSync(csPath, 'utf8');

    for (const attr of eventAttrs) {
      const re = new RegExp(`\\b${attr}="([A-Za-z_][A-Za-z0-9_]*)"`, 'g');
      let m;
      while ((m = re.exec(xamlText)) !== null) {
        const handlerName = m[1];
        assert.ok(
          csText.includes(`void ${handlerName}(`),
          `Missing event handler ${handlerName} in ${path.basename(csPath)} for ${path.basename(xamlPath)}`,
        );
      }
    }
  }

  // 3. Audit all C#, XAML, PowerShell, and Workflow files for zero TODO/FIXME/NotImplementedException stubs
  const allOwnedSources = [
    ...collectFilesRecursive(WIN_OVERLAY_DIR, (f) => /\.(cs|xaml|csproj|manifest)$/.test(f)),
    path.join(REPO_ROOT, 'plugin', 'bin', 'petpet-emit.mjs'),
    path.join(REPO_ROOT, 'scripts', 'install-windows.ps1'),
    path.join(REPO_ROOT, 'scripts', 'uninstall-windows.ps1'),
    path.join(REPO_ROOT, 'scripts', 'package-release-windows.ps1'),
    path.join(REPO_ROOT, 'scripts', 'quick-install.ps1'),
    path.join(REPO_ROOT, '.github', 'workflows', 'ci.yml'),
    path.join(REPO_ROOT, '.github', 'workflows', 'release.yml'),
  ];

  for (const srcFile of allOwnedSources) {
    assert.ok(fs.existsSync(srcFile), `Missing expected file: ${srcFile}`);
    const content = fs.readFileSync(srcFile, 'utf8');
    assert.ok(!/\b(TODO|FIXME)\b/.test(content), `Found TODO/FIXME stub marker in ${srcFile}`);
    assert.ok(
      !content.includes('NotImplementedException'),
      `Found NotImplementedException stub in ${srcFile}`,
    );
  }

  // 4. Verify Studio HTTP server contract in LocalStudioServer.cs
  const serverCs = fs.readFileSync(
    path.join(WIN_OVERLAY_DIR, 'Services', 'LocalStudioServer.cs'),
    'utf8',
  );
  for (const route of [
    '/health',
    '/skins',
    '/select-skin',
    '/reload-skins',
    '/hook-event',
    '/studio',
    '/apply-local-skin',
    '/ai-cutout',
    '/ai-hatch',
  ]) {
    assert.ok(serverCs.includes(`"${route}"`), `LocalStudioServer.cs missing endpoint ${route}`);
  }
  assert.ok(serverCs.includes('19823'), 'LocalStudioServer.cs must bind port 19823');
  assert.ok(serverCs.includes('x-petpet-studio'), 'LocalStudioServer.cs must check X-PetPet-Studio');
  assert.ok(serverCs.includes('x-petpet-hook'), 'LocalStudioServer.cs must check X-PetPet-Hook');

  const originRe = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d{1,5})?$/i;
  assert.ok(originRe.test('http://127.0.0.1:19823'));
  assert.ok(originRe.test('http://localhost:5173'));
  assert.ok(!originRe.test('https://attacker.example.com'));
  assert.ok(!originRe.test('http://127.0.0.1.attacker.com'));

  // 5. Verify True-3D 6 pets, 6 species 2.5D locomotion profiles, NearestNeighbor, Win32 hit-test & i18n
  const viewport3dCs = fs.readFileSync(
    path.join(WIN_OVERLAY_DIR, 'Rendering', 'PetViewport3DControl.cs'),
    'utf8',
  );
  const skinLoaderCs = fs.readFileSync(
    path.join(WIN_OVERLAY_DIR, 'Services', 'SkinLoader.cs'),
    'utf8',
  );
  for (const pet3dId of [
    'clay-slime-3d',
    'voxel-shiba-3d',
    'clay-capy-3d',
    'voxel-cat-3d',
    'clay-bunny-3d',
    'voxel-dragon-3d',
  ]) {
    assert.ok(skinLoaderCs.includes(`"${pet3dId}"`), `SkinLoader.cs missing 3D pet ${pet3dId}`);
  }
  assert.ok(viewport3dCs.includes('Viewport3D') && viewport3dCs.includes('PerspectiveCamera'));

  const choreoCs = fs.readFileSync(
    path.join(WIN_OVERLAY_DIR, 'Rendering', 'PetChoreographer.cs'),
    'utf8',
  );
  for (const profile of [
    'LoafCalm',
    'FloatOrbit',
    'JellyBounce',
    'MechKeystroke',
    'AgileTrot',
    'PerchSnap',
  ]) {
    assert.ok(choreoCs.includes(profile), `PetChoreographer.cs missing profile ${profile}`);
  }

  const sprite25dCs = fs.readFileSync(
    path.join(WIN_OVERLAY_DIR, 'Rendering', 'Sprite25DControl.cs'),
    'utf8',
  );
  assert.ok(sprite25dCs.includes('BitmapScalingMode.NearestNeighbor'));

  const win32Cs = fs.readFileSync(
    path.join(WIN_OVERLAY_DIR, 'Services', 'Win32Interop.cs'),
    'utf8',
  );
  for (const api of ['EnumWindows', 'GetWindowRect', 'WM_NCHITTEST', 'HTTRANSPARENT', 'WS_EX_LAYERED']) {
    assert.ok(win32Cs.includes(api), `Win32Interop.cs missing ${api}`);
  }

  const l10nCs = fs.readFileSync(
    path.join(WIN_OVERLAY_DIR, 'Services', 'Localization.cs'),
    'utf8',
  );
  for (const lang of ['system', 'zh-CN', 'en', 'ja']) {
    assert.ok(l10nCs.includes(`"${lang}"`), `Localization.cs missing locale ${lang}`);
  }

  // 6. Verify CI and Release workflows contain windows-native and build-windows-release
  const ciYml = fs.readFileSync(path.join(REPO_ROOT, '.github', 'workflows', 'ci.yml'), 'utf8');
  assert.ok(ciYml.includes('windows-native:'));
  assert.ok(ciYml.includes('runs-on: windows-latest'));
  assert.ok(ciYml.includes('actions/setup-dotnet@v4'));
  assert.ok(ciYml.includes('dotnet build packages/windows-overlay/PetPetOverlay.csproj -c Release'));
  assert.ok(ciYml.includes('node tools/test-windows-bridge.mjs'));

  const relYml = fs.readFileSync(path.join(REPO_ROOT, '.github', 'workflows', 'release.yml'), 'utf8');
  assert.ok(relYml.includes('build-windows-release:'));
  assert.ok(relYml.includes('PetPet-*-windows-x64.zip'));
  assert.ok(relYml.includes('SHA256SUMS-windows.txt'));
}

function testPowerShellInstallersAndXamlNames() {
  // Verify unique x:Name declarations per XAML file
  const xamlFiles = collectFilesRecursive(WIN_OVERLAY_DIR, (f) => f.endsWith('.xaml'));
  for (const xamlPath of xamlFiles) {
    const text = fs.readFileSync(xamlPath, 'utf8');
    const seen = new Set();
    const re = /\bx:Name="([A-Za-z_][A-Za-z0-9_]*)"/g;
    let m;
    while ((m = re.exec(text)) !== null) {
      assert.ok(!seen.has(m[1]), `Duplicate x:Name="${m[1]}" in ${xamlPath}`);
      seen.add(m[1]);
    }
  }

  // Verify PowerShell scripts structure & parameters
  const quickPs1 = fs.readFileSync(path.join(REPO_ROOT, 'scripts', 'quick-install.ps1'), 'utf8');
  for (const token of ['$LocalZip', '$DryRun', 'jimmypeng-ai/agy-petpet', 'PetPet-$Tag-windows-x64.zip', 'releases/latest', '-Method Head', 'Expand-Archive']) {
    assert.ok(quickPs1.includes(token), `scripts/quick-install.ps1 missing ${token}`);
  }

  const pkgPs1 = fs.readFileSync(path.join(REPO_ROOT, 'scripts', 'package-release-windows.ps1'), 'utf8');
  for (const token of [
    'PetPet-$Version-windows-x64.zip',
    'SHA256SUMS-windows.txt',
    'PetPetOverlay',
    'studio.html',
    'install.ps1',
    'install.cmd',
    'Compress-Archive',
  ]) {
    assert.ok(pkgPs1.includes(token), `scripts/package-release-windows.ps1 missing ${token}`);
  }

  const instPs1 = fs.readFileSync(path.join(REPO_ROOT, 'scripts', 'install-windows.ps1'), 'utf8');
  assert.ok(instPs1.includes('PetPetOverlay.csproj') && instPs1.includes('.petpet\\local-skins'));

  const uninstPs1 = fs.readFileSync(path.join(REPO_ROOT, 'scripts', 'uninstall-windows.ps1'), 'utf8');
  assert.ok(uninstPs1.includes('$PurgeSkins') && uninstPs1.includes('PetPetOverlay'));
}

function testMacosAndWindowsSelectSkinParity() {
  const macServerSwift = fs.readFileSync(
    path.join(MAC_OVERLAY_DIR, 'Sources', 'LocalStudioServer.swift'),
    'utf8',
  );
  const macMainSwift = fs.readFileSync(
    path.join(MAC_OVERLAY_DIR, 'Sources', 'main.swift'),
    'utf8',
  );
  const macScene3dSwift = fs.readFileSync(
    path.join(MAC_OVERLAY_DIR, 'Sources', 'PetScene3DView.swift'),
    'utf8',
  );
  const winServerCs = fs.readFileSync(
    path.join(WIN_OVERLAY_DIR, 'Services', 'LocalStudioServer.cs'),
    'utf8',
  );
  const winSkinLoaderCs = fs.readFileSync(
    path.join(WIN_OVERLAY_DIR, 'Services', 'SkinLoader.cs'),
    'utf8',
  );

  // Both platforms must bind 19823 and guard POST routes with Origin allowlist + X-PetPet-Studio
  assert.ok(macServerSwift.includes('19823'), 'LocalStudioServer.swift must bind port 19823');
  assert.ok(macServerSwift.includes('x-petpet-studio'), 'LocalStudioServer.swift must check X-PetPet-Studio');
  assert.ok(macServerSwift.includes('isAllowedOrigin'), 'LocalStudioServer.swift must check Origin allowlist');
  assert.ok(winServerCs.includes('19823'), 'LocalStudioServer.cs must bind port 19823');
  assert.ok(winServerCs.includes('x-petpet-studio'), 'LocalStudioServer.cs must check X-PetPet-Studio');
  assert.ok(winServerCs.includes('IsAllowedOrigin'), 'LocalStudioServer.cs must check Origin allowlist');

  // Both platforms must implement GET /skins and POST /select-skin
  assert.ok(
    /case\s*\(\s*"GET"\s*,\s*"\/skins"\s*\)/.test(macServerSwift),
    'LocalStudioServer.swift must implement GET /skins',
  );
  assert.ok(
    /case\s*\(\s*"POST"\s*,\s*"\/select-skin"\s*\)/.test(macServerSwift),
    'LocalStudioServer.swift must implement POST /select-skin',
  );
  assert.ok(
    /case\s*\(\s*"GET"\s*,\s*"\/skins"\s*\)/.test(winServerCs),
    'LocalStudioServer.cs must implement GET /skins',
  );
  assert.ok(
    /case\s*\(\s*"POST"\s*,\s*"\/select-skin"\s*\)/.test(winServerCs),
    'LocalStudioServer.cs must implement POST /select-skin',
  );

  // Verify shared payload keys and error/success statuses across both HTTP servers
  for (const token of ['onSelectSkin', 'activeSkinId', '"skinId"', '"id"', '400', '404', '200']) {
    assert.ok(macServerSwift.includes(token), `LocalStudioServer.swift missing ${token}`);
  }
  for (const token of ['OnSelectSkin', 'activeSkinId', '"skinId"', '"id"', '400', '404', '200']) {
    assert.ok(winServerCs.includes(token), `LocalStudioServer.cs missing ${token}`);
  }
  for (const field of ['"id"', '"displayName"', '"theme"', '"sourceLabel"', '"is3D"', '"prefersPixelCrisp"']) {
    assert.ok(macServerSwift.includes(field), `LocalStudioServer.swift GET /skins missing field ${field}`);
    assert.ok(winServerCs.includes(field), `LocalStudioServer.cs GET /skins missing field ${field}`);
  }

  // Verify macOS main.swift wires HTTP onSelectSkin, skinsProvider, activeSkinIdProvider, and socket selectSkin
  for (const token of [
    'localStudioServer.onSelectSkin',
    'localStudioServer.skinsProvider',
    'localStudioServer.activeSkinIdProvider',
    'ctrl == "selectSkin"',
    'toast.appliedNewSkin',
    'caseInsensitiveCompare',
  ]) {
    assert.ok(macMainSwift.includes(token), `main.swift missing ${token}`);
  }

  // Verify all 6 True-3D presets exist on both macOS and Windows
  for (const pet3dId of [
    'clay-slime-3d',
    'voxel-shiba-3d',
    'clay-capy-3d',
    'voxel-cat-3d',
    'clay-bunny-3d',
    'voxel-dragon-3d',
  ]) {
    assert.ok(macScene3dSwift.includes(`"${pet3dId}"`), `PetScene3DView.swift missing 3D pet ${pet3dId}`);
    assert.ok(winSkinLoaderCs.includes(`"${pet3dId}"`), `SkinLoader.cs missing 3D pet ${pet3dId}`);
  }
}

testHooksJsonConfiguration();
testHelperFunctions();
await testWindowsHttpHookDeliveryAndReply();
await testWindowsHttpOfflineAndTimeoutExitSilently();
await testDarwinBinaryDelegation();
testWindowsCommandLineExtractionRegexes();
testStudioHttpContractAndWindowsStaticAudit();
testPowerShellInstallersAndXamlNames();
testMacosAndWindowsSelectSkinParity();

console.log('test-windows-bridge: 9/9 test suites passed.');
