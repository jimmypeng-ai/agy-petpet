import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STARTER_TEMPLATES } from '../packages/engine/dist/templates.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const skinsDir = path.resolve(__dirname, '../skins');

const registrySkins = [];

for (const tpl of STARTER_TEMPLATES) {
  const dir = path.join(skinsDir, tpl.manifest.id);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'pet.json'), JSON.stringify(tpl.manifest, null, 2) + '\n', 'utf8');
  for (const [slot, svg] of Object.entries(tpl.svgs)) {
    if (!svg) continue;
    fs.writeFileSync(path.join(dir, `${slot}.svg`), svg + '\n', 'utf8');
  }
  const slotCount = Object.keys(tpl.svgs).length;
  registrySkins.push({
    id: tpl.manifest.id,
    displayName: tpl.manifest.displayName,
    description: tpl.manifest.description,
    author: tpl.manifest.author,
    license: tpl.manifest.license,
    theme: tpl.manifest.theme ?? '其他',
    renderMode: tpl.manifest.renderMode ?? 'smooth',
    mode: slotCount > 1 ? `${slotCount}-expression` : '1-image',
    path: `skins/${tpl.manifest.id}/pet.json`,
  });
}

fs.writeFileSync(
  path.join(skinsDir, 'registry.json'),
  JSON.stringify({ version: 1, skins: registrySkins }, null, 2) + '\n',
  'utf8',
);

console.log(`Synced ${STARTER_TEMPLATES.length} starter skins and registry.json into ${skinsDir}`);
