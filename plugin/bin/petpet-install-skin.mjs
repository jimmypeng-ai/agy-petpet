#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLEANER_BIN = path.join(__dirname, 'petpet-clean-sprite');
const LOCAL_SKINS_ROOT = path.join(os.homedir(), '.petpet', 'local-skins');
const EXPORTS_ROOT = path.join(os.homedir(), '.petpet', 'exports');
const OVERLAY_SOCK = path.join(os.homedir(), '.petpet', 'overlay.sock');

function printUsageAndExit(msg) {
  if (msg) process.stderr.write(`Error: ${msg}\n`);
  process.stderr.write(
    'Usage: petpet-install-skin.mjs --id <slug> --name <displayName> --default <path> ' +
      '[--running <path>] [--waiting <path>] [--done <path>] [--failed <path>] ' +
      '[--render pixel|smooth] [--cutout auto|vision|chroma|none] [--sticker] [--no-reload]\n',
  );
  process.exit(1);
}

function sanitizeId(raw) {
  const clean = String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return clean.length >= 2 ? clean : `custom-${Math.floor(Date.now() / 1000)}`;
}

function parseCli(argv) {
  const opts = {
    id: '',
    name: '',
    render: 'pixel',
    cutout: 'auto',
    sticker: false,
    reload: true,
    slots: {},
  };

  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    if (flag === '--sticker') {
      opts.sticker = true;
      continue;
    }
    if (flag === '--no-reload') {
      opts.reload = false;
      continue;
    }
    const val = argv[i + 1];
    if (val === undefined) printUsageAndExit(`Missing value for ${flag}`);
    switch (flag) {
      case '--id':
        opts.id = val;
        i++;
        break;
      case '--name':
        opts.name = val;
        i++;
        break;
      case '--render':
        opts.render = val === 'smooth' ? 'smooth' : 'pixel';
        i++;
        break;
      case '--cutout':
        if (['auto', 'vision', 'chroma', 'none'].includes(val)) {
          opts.cutout = val;
        }
        i++;
        break;
      case '--default':
      case '--running':
      case '--waiting':
      case '--done':
      case '--failed': {
        const slotName = flag.slice(2);
        opts.slots[slotName] = path.resolve(val);
        i++;
        break;
      }
      default:
        printUsageAndExit(`Unknown flag: ${flag}`);
    }
  }

  if (!opts.slots.default) {
    printUsageAndExit('--default <path> is required');
  }
  opts.id = sanitizeId(opts.id || opts.name || path.basename(opts.slots.default, path.extname(opts.slots.default)));
  opts.name = (opts.name || opts.id).trim();
  return opts;
}

function notifyOverlayReload(skinId) {
  return new Promise((resolve) => {
    try {
      const client = net.createConnection({ path: OVERLAY_SOCK }, () => {
        client.end(JSON.stringify({ control: 'reloadSkin', skinId, ts: Date.now() }) + '\n');
        resolve(true);
      });
      client.setTimeout(300, () => {
        client.destroy();
        resolve(false);
      });
      client.on('error', () => resolve(false));
    } catch {
      resolve(false);
    }
  });
}

async function main() {
  const opts = parseCli(process.argv.slice(2));
  if (!fs.existsSync(CLEANER_BIN)) {
    throw new Error(`Missing cleaner binary at ${CLEANER_BIN}. Run pnpm build:overlay first.`);
  }

  const packDir = path.join(LOCAL_SKINS_ROOT, opts.id);
  fs.mkdirSync(LOCAL_SKINS_ROOT, { recursive: true });
  fs.rmSync(packDir, { recursive: true, force: true });
  fs.mkdirSync(packDir, { recursive: true });

  const states = {};
  const generatedFiles = [];
  for (const slot of ['default', 'running', 'waiting', 'done', 'failed']) {
    const srcPath = opts.slots[slot];
    if (!srcPath) continue;
    if (!fs.existsSync(srcPath)) {
      throw new Error(`Input file not found for --${slot}: ${srcPath}`);
    }
    const outName = `${slot}.png`;
    const outPath = path.join(packDir, outName);
    const args = [srcPath, outPath, '--mode', opts.cutout];
    if (opts.sticker) args.push('--sticker');
    execFileSync(CLEANER_BIN, args, { stdio: 'pipe', timeout: 25000 });
    states[slot] = outName;
    generatedFiles.push(outName);
  }

  const manifest = {
    id: opts.id,
    displayName: opts.name,
    description: 'AI hatched custom desktop pet skin saved locally in ~/.petpet/local-skins.',
    author: 'user',
    license: 'Private',
    format: 'simple',
    renderMode: opts.render,
    intensity: 'bouncy',
    showBadges: true,
    reactions: {
      running: { bubble: '正在干活...' },
      waiting: { bubble: '等你确认中' },
      done: { bubble: '搞定啦 ✨' },
      failed: { bubble: '遇到点问题' },
    },
    states,
  };
  const manifestPath = path.join(packDir, 'pet.json');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  fs.mkdirSync(EXPORTS_ROOT, { recursive: true });
  const shareZipPath = path.join(EXPORTS_ROOT, `${opts.id}-pack.zip`);
  fs.rmSync(shareZipPath, { force: true });
  execFileSync('/usr/bin/zip', ['-jq', shareZipPath, 'pet.json', ...generatedFiles], {
    cwd: packDir,
    stdio: 'pipe',
    timeout: 15000,
  });

  let overlayNotified = false;
  if (opts.reload) {
    overlayNotified = await notifyOverlayReload(opts.id);
  }

  process.stdout.write(
    JSON.stringify(
      {
        skinId: opts.id,
        displayName: opts.name,
        localDir: packDir,
        shareZipPath,
        overlayNotified,
        states,
      },
      null,
      2,
    ) + '\n',
  );
}

main().catch((err) => {
  process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
