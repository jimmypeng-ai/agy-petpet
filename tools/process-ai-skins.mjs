#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const CATALOG_PATH = path.join(REPO_ROOT, 'tools', 'skins-catalog-54.json');
const SKINS_ROOT = path.join(REPO_ROOT, 'skins');
const CLEAN_BIN = path.join(REPO_ROOT, 'plugin', 'bin', 'petpet-clean-sprite');
const RESIZE_SWIFT = path.join(REPO_ROOT, 'tools', 'resize-sprite.swift');

const DEFAULT_RAW_DIR =
  process.env.PETPET_RAW_DIR || path.join(os.tmpdir(), 'petpet-raw-skins');

function parseArgs(argv) {
  const opts = {
    rawDir: DEFAULT_RAW_DIR,
    rawMapPath: null,
    only: null,
    pruneMissingDirs: false,
    updateRegistry: true,
    tolerance: 42,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--raw-dir') opts.rawDir = path.resolve(argv[++i]);
    else if (a === '--raw-map') opts.rawMapPath = path.resolve(argv[++i]);
    else if (a === '--only') opts.only = new Set(String(argv[++i]).split(',').map((s) => s.trim()).filter(Boolean));
    else if (a === '--prune-old') opts.pruneMissingDirs = true;
    else if (a === '--tolerance') opts.tolerance = Number(argv[++i]) || 42;
    else if (a === '--no-registry') opts.updateRegistry = false;
  }
  return opts;
}

function findRawFile(rawDir, id) {
  for (const ext of ['.png', '.jpg', '.jpeg', '.webp']) {
    const candidate = path.join(rawDir, `${id}${ext}`);
    if (fs.existsSync(candidate)) return candidate;
  }
  const snake = id.replace(/-/g, '_');
  const entries = fs.readdirSync(rawDir, { withFileTypes: true });
  const matches = [];
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const lower = entry.name.toLowerCase();
    if (
      (lower.startsWith(`${snake}_`) || lower.startsWith(`${id}_`)) &&
      (lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.webp'))
    ) {
      const full = path.join(rawDir, entry.name);
      const st = fs.statSync(full);
      matches.push({ full, mtimeMs: st.mtimeMs });
    }
  }
  matches.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return matches.length > 0 ? matches[0].full : null;
}

function ensureResizeBinary(tmpDir) {
  const binPath = path.join(tmpDir, 'resize-sprite');
  execFileSync('swiftc', ['-O', '-framework', 'AppKit', '-framework', 'CoreGraphics', '-framework', 'ImageIO', RESIZE_SWIFT, '-o', binPath], {
    stdio: 'inherit',
  });
  return binPath;
}

function buildReactions(skin) {
  return {
    running: { bubble: `${skin.displayName} 加速干活中...` },
    waiting: { bubble: `${skin.displayName} 等你确认~` },
    done: { bubble: '搞定啦 ✨' },
    failed: { bubble: '需要看一下报错' },
  };
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!fs.existsSync(CLEAN_BIN)) {
    throw new Error(`Missing ${CLEAN_BIN}. Run pnpm build:overlay first.`);
  }
  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
  const rawMap = opts.rawMapPath && fs.existsSync(opts.rawMapPath)
    ? JSON.parse(fs.readFileSync(opts.rawMapPath, 'utf8'))
    : {};
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'petpet-proc-'));

  try {
    const resizeBin = ensureResizeBinary(tmpDir);
    const missing = [];
    let processed = 0;

    for (const skin of catalog.skins) {
      if (opts.only && !opts.only.has(skin.id)) continue;

      const mapped = typeof rawMap[skin.id] === 'string' && fs.existsSync(rawMap[skin.id]) ? rawMap[skin.id] : null;
      const rawPath = mapped || findRawFile(opts.rawDir, skin.id);
      if (!rawPath) {
        missing.push(skin.id);
        continue;
      }

      const cleanedTmp = path.join(tmpDir, `${skin.id}-clean.png`);
      const cleanArgs = [rawPath, cleanedTmp, '--mode', skin.cutout || 'auto', '--tolerance', String(opts.tolerance)];
      if (skin.sticker !== false) cleanArgs.push('--sticker');
      execFileSync(CLEAN_BIN, cleanArgs, { stdio: 'pipe', timeout: 30000 });

      const destDir = path.join(SKINS_ROOT, skin.id);
      fs.mkdirSync(destDir, { recursive: true });
      for (const existing of fs.readdirSync(destDir)) {
        if (existing.endsWith('.svg')) {
          fs.unlinkSync(path.join(destDir, existing));
        }
      }

      const outPng = path.join(destDir, 'default.png');
      const targetDim = skin.renderMode === 'pixel' ? '256' : '320';
      const resizeArgs = [cleanedTmp, outPng, targetDim];
      if (skin.renderMode === 'pixel') resizeArgs.push('--pixel');
      execFileSync(resizeBin, resizeArgs, { stdio: 'pipe', timeout: 15000 });

      const manifest = {
        id: skin.id,
        displayName: skin.displayName,
        description: skin.description,
        author: 'petpet',
        license: 'CC0-1.0',
        theme: skin.theme,
        format: 'simple',
        renderMode: skin.renderMode,
        intensity: skin.renderMode === 'pixel' ? 'bouncy' : 'normal',
        showBadges: true,
        reactions: buildReactions(skin),
        states: {
          default: 'default.png',
        },
      };
      fs.writeFileSync(path.join(destDir, 'pet.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
      processed++;
    }

    if (missing.length > 0) {
      console.error(`Missing raw images (${missing.length}): ${missing.join(', ')}`);
      process.exitCode = 1;
      return;
    }

    if (opts.pruneMissingDirs) {
      const keepIds = new Set(catalog.skins.map((s) => s.id));
      for (const entry of fs.readdirSync(SKINS_ROOT, { withFileTypes: true })) {
        if (!entry.isDirectory() || entry.name === 'schema') continue;
        if (!keepIds.has(entry.name)) {
          fs.rmSync(path.join(SKINS_ROOT, entry.name), { recursive: true, force: true });
          console.log(`Pruned superseded skin folder: ${entry.name}`);
        }
      }
    }

    if (opts.updateRegistry) {
      const registry = {
        version: 1,
        skins: catalog.skins.map((skin) => ({
          id: skin.id,
          displayName: skin.displayName,
          description: skin.description,
          author: 'petpet',
          license: 'CC0-1.0',
          theme: skin.theme,
          renderMode: skin.renderMode,
          mode: '1-image',
          path: `skins/${skin.id}/pet.json`,
          previewImage: `skins/${skin.id}/default.png`,
        })),
      };
      fs.writeFileSync(path.join(SKINS_ROOT, 'registry.json'), JSON.stringify(registry, null, 2) + '\n', 'utf8');
    }

    console.log(`Processed ${processed} skins into ${SKINS_ROOT}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main();
