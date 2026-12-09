import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateOpenPetsManifest, validateSimpleManifest } from '../packages/engine/dist/validator.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const skinsDir = path.join(rootDir, 'skins');
const MAX_PACK_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTS = new Set(['.png', '.webp', '.svg', '.jpg', '.jpeg']);
const ALLOWED_3D_EXTS = new Set(['.usdz', '.usdc', '.scn', '.obj', '.dae']);

const entries = fs.readdirSync(skinsDir, { withFileTypes: true });
let checked = 0;
let failures = 0;

for (const entry of entries) {
  if (!entry.isDirectory() || entry.name === 'schema') continue;
  const packDir = path.join(skinsDir, entry.name);
  const manifestPath = path.join(packDir, 'pet.json');
  checked++;

  if (!fs.existsSync(manifestPath)) {
    console.error(`FAIL [${entry.name}]: missing pet.json`);
    failures++;
    continue;
  }

  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  } catch (err) {
    console.error(`FAIL [${entry.name}]: invalid JSON in pet.json (${err.message})`);
    failures++;
    continue;
  }

  if (manifest.id !== entry.name) {
    console.error(`FAIL [${entry.name}]: manifest.id "${manifest.id}" must match folder name "${entry.name}"`);
    failures++;
    continue;
  }

  let totalBytes = 0;
  for (const f of fs.readdirSync(packDir)) {
    const stat = fs.statSync(path.join(packDir, f));
    if (stat.isFile()) totalBytes += stat.size;
  }
  if (totalBytes > MAX_PACK_BYTES) {
    console.error(`FAIL [${entry.name}]: total size ${totalBytes} exceeds ${MAX_PACK_BYTES} bytes`);
    failures++;
    continue;
  }

  if (manifest.format === 'simple') {
    const res = validateSimpleManifest(manifest);
    if (!res.valid) {
      console.error(`FAIL [${entry.name}]: ${res.errors.join('; ')}`);
      failures++;
      continue;
    }
    let missingAsset = false;
    for (const [slot, relPath] of Object.entries(manifest.states)) {
      if (!relPath) continue;
      const abs = path.join(packDir, relPath);
      const ext = path.extname(relPath).toLowerCase();
      if (!ALLOWED_EXTS.has(ext)) {
        console.error(`FAIL [${entry.name}]: unsupported extension for states.${slot}: ${relPath}`);
        missingAsset = true;
      } else if (!fs.existsSync(abs)) {
        console.error(`FAIL [${entry.name}]: missing asset for states.${slot}: ${relPath}`);
        missingAsset = true;
      }
    }
    if (missingAsset) {
      failures++;
      continue;
    }
    console.log(`PASS [${entry.name}] (simple, ${manifest.license}, ${totalBytes} bytes)`);
  } else if (manifest.format === 'model3d') {
    if (!manifest.displayName || !manifest.author || !manifest.license || typeof manifest.model !== 'string') {
      console.error(`FAIL [${entry.name}]: model3d manifest missing required fields (displayName/author/license/model)`);
      failures++;
      continue;
    }
    const modelExt = path.extname(manifest.model).toLowerCase();
    const modelAbs = path.join(packDir, manifest.model);
    if (!ALLOWED_3D_EXTS.has(modelExt) || !fs.existsSync(modelAbs)) {
      console.error(`FAIL [${entry.name}]: invalid or missing 3D model asset: ${manifest.model}`);
      failures++;
      continue;
    }
    if (manifest.previewImage) {
      const prevAbs = path.join(packDir, manifest.previewImage);
      const prevExt = path.extname(manifest.previewImage).toLowerCase();
      if (!ALLOWED_EXTS.has(prevExt) || !fs.existsSync(prevAbs)) {
        console.error(`FAIL [${entry.name}]: invalid or missing previewImage: ${manifest.previewImage}`);
        failures++;
        continue;
      }
    }
    console.log(`PASS [${entry.name}] (model3d ${modelExt}, ${manifest.license}, ${totalBytes} bytes)`);
  } else {
    const res = validateOpenPetsManifest(manifest);
    if (!res.valid) {
      console.error(`FAIL [${entry.name}]: ${res.errors.join('; ')}`);
      failures++;
      continue;
    }
    const sheetAbs = path.join(packDir, manifest.spritesheetPath);
    if (!fs.existsSync(sheetAbs)) {
      console.error(`FAIL [${entry.name}]: missing ${manifest.spritesheetPath}`);
      failures++;
      continue;
    }
    console.log(`PASS [${entry.name}] (openpets v${manifest.spriteVersionNumber ?? 1}, ${totalBytes} bytes)`);
  }
}

console.log(`Validated ${checked} skin pack(s): ${checked - failures} passed, ${failures} failed.`);
if (checked === 0 || failures > 0) {
  process.exit(1);
}
