#!/usr/bin/env node
/**
 * PetPet Landing Site — Automated Build, Asset, i18n Parity, Accessibility & Hygiene Verifier
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LOCALES } from './src/locales.mjs';
import { REPRESENTATIVE_SHEET_IDS, THEMES, TRUE_3D_PETS } from './src/pets-data.mjs';

const __filename = fileURLToPath(import.meta.url);
const SITE_DIR = path.dirname(__filename);
const DIST_DIR = path.join(SITE_DIR, 'dist');

const errors = [];
function assert(cond, msg) {
  if (!cond) errors.push(msg);
}

function flattenKeys(obj, prefix = '') {
  const out = new Map();
  for (const [k, v] of Object.entries(obj)) {
    const next = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      for (const [ck, cv] of flattenKeys(v, next)) {
        out.set(ck, cv);
      }
    } else {
      out.set(next, v);
    }
  }
  return out;
}

function parseHexToSrgb(hex) {
  const clean = hex.trim().replace('#', '');
  if (clean.length !== 6) return null;
  const n = parseInt(clean, 16);
  if (Number.isNaN(n)) return null;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function relativeLuminance([r, g, b]) {
  const toLin = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
}

function contrastRatio(hexA, hexB) {
  const rgbA = parseHexToSrgb(hexA);
  const rgbB = parseHexToSrgb(hexB);
  if (!rgbA || !rgbB) return 0;
  const l1 = relativeLuminance(rgbA);
  const l2 = relativeLuminance(rgbB);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}

function extractCssThemeTokens(css, selectorMarker) {
  const start = css.indexOf(selectorMarker);
  if (start === -1) return {};
  const openBrace = css.indexOf('{', start);
  const closeBrace = css.indexOf('}', openBrace);
  if (openBrace === -1 || closeBrace === -1) return {};
  const block = css.slice(openBrace + 1, closeBrace);
  const vars = {};
  const re = /(--[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g;
  let m;
  while ((m = re.exec(block)) !== null) {
    vars[m[1]] = m[2];
  }
  return vars;
}

function verifyPngHeader(filePath) {
  const buf = fs.readFileSync(filePath);
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  for (let i = 0; i < 8; i++) {
    if (buf[i] !== sig[i]) return null;
  }
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
    bytes: buf.length,
  };
}

function main() {
  // 1. Core bundle files exist
  const indexHtmlPath = path.join(DIST_DIR, 'index.html');
  const cssPath = path.join(DIST_DIR, 'assets', 'styles.css');
  const appJsPath = path.join(DIST_DIR, 'assets', 'app.js');
  const catalogJsPath = path.join(DIST_DIR, 'assets', 'catalog.js');
  const registryPath = path.join(DIST_DIR, 'skins', 'registry.json');

  for (const p of [indexHtmlPath, cssPath, appJsPath, catalogJsPath, registryPath]) {
    assert(fs.existsSync(p) && fs.statSync(p).size > 0, `Missing or empty dist file: ${p}`);
  }
  if (errors.length > 0) {
    console.error('[verify] Fatal missing build artifacts:', errors);
    process.exit(1);
  }

  const html = fs.readFileSync(indexHtmlPath, 'utf8');
  const css = fs.readFileSync(cssPath, 'utf8');
  const appJs = fs.readFileSync(appJsPath, 'utf8');
  const catalogRaw = fs.readFileSync(catalogJsPath, 'utf8');

  // 2. Verify all local relative links/assets in index.html exist & all #anchors resolve
  const idsInHtml = new Set();
  const idRe = /\bid="([^"]+)"/g;
  let m;
  while ((m = idRe.exec(html)) !== null) {
    idsInHtml.add(m[1]);
  }

  const attrUrlRe = /\b(?:src|href|content)="([^"]+)"/g;
  let checkedLocalRefs = 0;
  let checkedAnchorRefs = 0;
  let checkedExternalLinks = 0;

  while ((m = attrUrlRe.exec(html)) !== null) {
    const ref = m[1];
    if (ref.startsWith('./')) {
      checkedLocalRefs++;
      const cleanRel = ref.split('?')[0].split('#')[0];
      const absTarget = path.resolve(DIST_DIR, cleanRel);
      assert(
        fs.existsSync(absTarget) && fs.statSync(absTarget).size > 0,
        `Broken local asset reference in index.html: ${ref}`
      );
      if (absTarget.endsWith('.png')) {
        assert(verifyPngHeader(absTarget) !== null, `Invalid PNG header for ${ref}`);
      }
    } else if (ref.startsWith('#')) {
      checkedAnchorRefs++;
      const targetId = ref.slice(1);
      assert(idsInHtml.has(targetId), `Broken in-page anchor href="${ref}" in index.html`);
    } else if (ref.startsWith('http://') || ref.startsWith('https://')) {
      checkedExternalLinks++;
      try {
        const parsed = new URL(ref);
        assert(parsed.protocol === 'https:', `Non-HTTPS external link: ${ref}`);
      } catch {
        assert(false, `Malformed external URL: ${ref}`);
      }
    }
  }

  // 3. Verify trilingual dictionary key parity (zh-CN, en, ja) & HTML data-i18n bindings
  const requiredLocales = ['zh-CN', 'en', 'ja'];
  const localeMaps = {};
  for (const loc of requiredLocales) {
    assert(Boolean(LOCALES[loc]), `Missing locale dictionary: ${loc}`);
    localeMaps[loc] = flattenKeys(LOCALES[loc] || {});
  }

  const baseKeys = [...localeMaps['zh-CN'].keys()].sort();
  assert(baseKeys.length >= 80, `Unexpectedly small locale dictionary (${baseKeys.length} keys)`);

  for (const loc of requiredLocales) {
    const keys = [...localeMaps[loc].keys()].sort();
    assert(
      JSON.stringify(keys) === JSON.stringify(baseKeys),
      `Locale key parity mismatch in ${loc}`
    );
    for (const [k, val] of localeMaps[loc]) {
      assert(
        typeof val === 'string' && val.trim().length > 0,
        `Empty translation value for ${loc}:${k}`
      );
    }
  }

  const i18nBindRe = /\bdata-i18n(?:-aria)?="([^"]+)"/g;
  let boundKeyCount = 0;
  while ((m = i18nBindRe.exec(html)) !== null) {
    boundKeyCount++;
    const key = m[1];
    for (const loc of requiredLocales) {
      assert(localeMaps[loc].has(key), `HTML binding data-i18n="${key}" missing in locale ${loc}`);
    }
  }

  // 4. Verify 60 pets catalog, 10 themes, previews, and 6 baked 8x11 sprite sheets
  const jsonPrefix = 'window.PETPET_SITE_DATA = ';
  assert(catalogRaw.startsWith(jsonPrefix), 'catalog.js missing window.PETPET_SITE_DATA prefix');
  const catalogData = JSON.parse(catalogRaw.slice(jsonPrefix.length).replace(/;\s*$/, ''));

  assert(catalogData.themes.length === 10 && THEMES.length === 10, 'Expected exactly 10 themes');
  assert(catalogData.pets.length === 60, `Expected 60 built-in pets, got ${catalogData.pets.length}`);

  const true3dPets = catalogData.pets.filter((p) => p.is3D);
  const sprite2dPets = catalogData.pets.filter((p) => !p.is3D);
  const sheetPets = catalogData.pets.filter((p) => p.hasSheet);

  assert(true3dPets.length === 6 && TRUE_3D_PETS.length === 6, 'Expected 6 True-3D pets');
  assert(sprite2dPets.length === 54, 'Expected 54 CC0-1.0 2.5D pets');
  assert(
    sheetPets.length === 6 && REPRESENTATIVE_SHEET_IDS.length === 6,
    'Expected 6 representative 8x11 sprite-sheet pets'
  );

  for (const pet of catalogData.pets) {
    for (const loc of requiredLocales) {
      assert(
        typeof pet.name?.[loc] === 'string' && pet.name[loc].trim().length > 0,
        `Missing ${loc} name for pet ${pet.id}`
      );
    }
    const prevPath = path.resolve(DIST_DIR, pet.previewUrl);
    assert(fs.existsSync(prevPath), `Missing preview PNG for ${pet.id}: ${pet.previewUrl}`);
    const prevHdr = verifyPngHeader(prevPath);
    assert(prevHdr && prevHdr.width >= 64 && prevHdr.height >= 64, `Invalid preview PNG for ${pet.id}`);

    if (pet.hasSheet) {
      const sheetPath = path.resolve(DIST_DIR, pet.sheetUrl);
      assert(fs.existsSync(sheetPath), `Missing 8x11 sheet.png for ${pet.id}`);
      const shHdr = verifyPngHeader(sheetPath);
      assert(
        shHdr &&
          shHdr.width === catalogData.sheetSpec.cols * catalogData.sheetSpec.cellWidth &&
          shHdr.height === catalogData.sheetSpec.rows * catalogData.sheetSpec.cellHeight,
        `Invalid 8x11 sheet dimensions for ${pet.id}: ${JSON.stringify(shHdr)}`
      );
    }
  }

  // 5. Verify zero emoji characters in HTML, CSS, JS, and locales
  const emojiRegex = /\p{Extended_Pictographic}/u;
  assert(!emojiRegex.test(html), 'Found prohibited emoji character in site/dist/index.html');
  assert(!emojiRegex.test(css), 'Found prohibited emoji character in site/dist/assets/styles.css');
  assert(!emojiRegex.test(appJs), 'Found prohibited emoji character in site/dist/assets/app.js');
  assert(!emojiRegex.test(catalogRaw), 'Found prohibited emoji character in catalog.js / locales');

  // Verify SVG icons have aria-hidden="true"
  const svgTags = html.match(/<svg\b[^>]*>/g) || [];
  assert(svgTags.length >= 20, `Expected inline vector SVG icons, found ${svgTags.length}`);
  const innerSvgsMissingAria = html.match(/<(?:button|a|span|div|h4)[^>]*>\s*<svg(?![^>]*aria-hidden="true")[^>]*>/g);
  assert(!innerSvgsMissingAria, 'Found decorative SVG icon missing aria-hidden="true"');

  // 6. Verify accurate dual-OS install commands & release archive patterns
  assert(
    html.includes('https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.sh'),
    'Missing macOS quick-install.sh command in index.html'
  );
  assert(
    html.includes('irm https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.ps1 | iex'),
    'Missing Windows quick-install.ps1 command in index.html'
  );
  assert(
    catalogRaw.includes('PetPet-v*-macos-universal.zip') &&
      catalogRaw.includes('PetPet-v*-windows-x64.zip'),
    'Missing macOS or Windows release archive patterns in locales'
  );

  // 7. Verify WCAG AA (>= 4.5:1) color contrast in both Dark and Light themes + a11y rules
  const darkVars = extractCssThemeTokens(css, '[data-theme="dark"]');
  const lightVars = extractCssThemeTokens(css, '[data-theme="light"]');

  for (const [themeName, vars] of [
    ['dark', darkVars],
    ['light', lightVars],
  ]) {
    const surfaces = ['--bg-page', '--bg-surface', '--bg-elevated'];
    const textTokens = ['--text-primary', '--text-secondary', '--text-muted', '--accent'];
    for (const bgKey of surfaces) {
      for (const fgKey of textTokens) {
        const ratio = contrastRatio(vars[fgKey] || '', vars[bgKey] || '');
        assert(
          ratio >= 4.5,
          `WCAG AA contrast failure in ${themeName} theme: ${fgKey} (${vars[fgKey]}) on ${bgKey} (${vars[bgKey]}) = ${ratio.toFixed(2)}:1 (< 4.5:1)`
        );
      }
    }
    const ctaRatio = contrastRatio(vars['--on-accent'] || '', vars['--accent-solid'] || '');
    assert(
      ctaRatio >= 4.5,
      `WCAG AA CTA contrast failure in ${themeName} theme: ${ctaRatio.toFixed(2)}:1`
    );
  }

  assert(css.includes(':focus-visible'), 'Missing :focus-visible keyboard focus styles');
  assert(css.includes('prefers-reduced-motion: reduce'), 'Missing prefers-reduced-motion CSS support');

  // 8. Global hygiene scan (encoded patterns keep source diff free of banned literals)
  const bannedAllFiles = [
    {
      re: new RegExp(
        '\\u7edd\\u6740|\\u521a\\u9700|\\u62a4\\u57ce\\u6cb3|\\u9ed1\\u79d1\\u6280|\\u96f6\\u5ef6\\u8fdf|\\u96f6\\u526f\\u4f5c\\u7528',
        'g'
      ),
      label: 'exaggerated marketing claim',
    },
    {
      re: new RegExp(
        '\\b(?:\\x56\\x50\\x4e|Cl\\x61sh|Sh\\x61dowrocket|\\x562Ray|\\u7ed5\\u8fc7\\u9650\\u5236|\\u7ffb\\u5899|\\u79d1\\u5b66\\u4e0a\\u7f51)\\b',
        'gi'
      ),
      label: 'network tunnel term',
    },
    {
      re: new RegExp('\\x2f\\x55sers\\x2f[a-zA-Z0-9_-]+', 'g'),
      label: 'hardcoded local machine path',
    },
  ];

  for (const [name, content] of [
    ['index.html', html],
    ['styles.css', css],
    ['app.js', appJs],
    ['catalog.js', catalogRaw],
  ]) {
    for (const pat of bannedAllFiles) {
      pat.re.lastIndex = 0;
      assert(!pat.re.test(content), `Hygiene violation (${pat.label}) found in ${name}`);
    }
  }
  assert(!/100%/.test(html) && !/100%/.test(catalogRaw), 'Prose 100% absolute claim found in HTML or locales');

  if (errors.length > 0) {
    console.error(`[verify] FAILED with ${errors.length} error(s):`);
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log(
    `[verify] PASSED: 60 pets (6 True-3D + 54 CC0-1.0 + 6 live 8x11 sheets), ${baseKeys.length} trilingual keys (${boundKeyCount} HTML bindings), ${checkedLocalRefs} local assets, ${checkedAnchorRefs} anchors, ${checkedExternalLinks} HTTPS links, WCAG AA >= 4.5:1 in Light & Dark, 0 emojis.`
  );
}

main();
