#!/usr/bin/env node
/**
 * PetPet Website — Multi-Locale SSG, Technical SEO, Asset, i18n Parity, WCAG Contrast & Anti-Slop Hygiene Verifier
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LOCALES } from './src/locales.mjs';
import { REPRESENTATIVE_SHEET_IDS, THEMES, TRUE_3D_PETS } from './src/pets-data.mjs';

const __filename = fileURLToPath(import.meta.url);
const SITE_DIR = path.dirname(__filename);
const DIST_DIR = path.join(SITE_DIR, 'dist');

const SITE_BASE_URL = 'https://jimmypeng-ai.github.io/agy-petpet';
const VALID_HASH_ROUTES = new Set(['#/', '#/creators', '#/install']);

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
  // 1. Core SSG & SEO files exist
  const htmlRoutes = [
    {
      locale: 'en',
      relPath: 'index.html',
      absPath: path.join(DIST_DIR, 'index.html'),
      canonical: `${SITE_BASE_URL}/`,
      mustContain: ['Creators', 'Voxel Geek Shiba', 'Ember Flame Sprite', 'Desktop companions for Antigravity', 'Use in AGY'],
    },
    {
      locale: 'zh-CN',
      relPath: 'zh/index.html',
      absPath: path.join(DIST_DIR, 'zh', 'index.html'),
      canonical: `${SITE_BASE_URL}/zh/`,
      mustContain: ['创作者工坊', '3D 体素极客柴犬', '火焰小精灵', '面向 Antigravity 的桌面宠物目录', '在 AGY 使用'],
    },
    {
      locale: 'ja',
      relPath: 'ja/index.html',
      absPath: path.join(DIST_DIR, 'ja', 'index.html'),
      canonical: `${SITE_BASE_URL}/ja/`,
      mustContain: ['クリエイター', '3D ボクセル柴犬', 'フレイム精霊', 'Antigravity 向けデスクトップペット図鑑', 'AGY で使う'],
    },
  ];

  const cssPath = path.join(DIST_DIR, 'assets', 'styles.css');
  const appJsPath = path.join(DIST_DIR, 'assets', 'app.js');
  const catalogJsPath = path.join(DIST_DIR, 'assets', 'catalog.js');
  const registryPath = path.join(DIST_DIR, 'skins', 'registry.json');
  const sitemapPath = path.join(DIST_DIR, 'sitemap.xml');
  const robotsPath = path.join(DIST_DIR, 'robots.txt');
  const llmsPath = path.join(DIST_DIR, 'llms.txt');

  for (const p of [
    ...htmlRoutes.map((r) => r.absPath),
    cssPath,
    appJsPath,
    catalogJsPath,
    registryPath,
    sitemapPath,
    robotsPath,
    llmsPath,
  ]) {
    assert(fs.existsSync(p) && fs.statSync(p).size > 0, `Missing or empty dist file: ${p}`);
  }
  if (errors.length > 0) {
    console.error('[verify] Fatal missing build artifacts:', errors);
    process.exit(1);
  }

  const css = fs.readFileSync(cssPath, 'utf8');
  const appJs = fs.readFileSync(appJsPath, 'utf8');
  const catalogRaw = fs.readFileSync(catalogJsPath, 'utf8');
  const sitemapXml = fs.readFileSync(sitemapPath, 'utf8');
  const robotsTxt = fs.readFileSync(robotsPath, 'utf8');
  const llmsTxt = fs.readFileSync(llmsPath, 'utf8');

  // 2. Verify trilingual dictionary key parity (en, zh-CN, ja)
  const requiredLocales = ['en', 'zh-CN', 'ja'];
  const localeMaps = {};
  for (const loc of requiredLocales) {
    assert(Boolean(LOCALES[loc]), `Missing locale dictionary: ${loc}`);
    localeMaps[loc] = flattenKeys(LOCALES[loc] || {});
  }

  const baseKeys = [...localeMaps.en.keys()].sort();
  assert(baseKeys.length >= 90, `Unexpectedly small locale dictionary (${baseKeys.length} keys)`);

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

  // 3. Verify all 3 pre-rendered HTML entrypoints, SEO metadata, links, and SSG content
  const emojiRegex = /\p{Extended_Pictographic}/u;
  let totalCheckedLocalRefs = 0;
  let totalCheckedAnchors = 0;
  let totalCheckedExternal = 0;
  let boundKeyCount = 0;

  for (const route of htmlRoutes) {
    const html = fs.readFileSync(route.absPath, 'utf8');
    const htmlDir = path.dirname(route.absPath);

    assert(!/\{\{[A-Z0-9_]+\}\}/.test(html), `Unresolved template placeholder in ${route.relPath}`);
    assert(
      html.includes(`<html lang="${route.locale}" data-theme="light"`),
      `Expected <html lang="${route.locale}" data-theme="light"> in ${route.relPath}`
    );

    // Pre-rendered localized strings & 60 static pet cards
    for (const phrase of route.mustContain) {
      assert(html.includes(phrase), `Missing pre-rendered localized phrase "${phrase}" in ${route.relPath}`);
    }
    if (route.locale !== 'en') {
      const englishLeaks = [
        '>CREATORS &amp; COLLECTIONS<',
        '>IN-BROWSER WORKBENCH<',
        '>SETUP &amp; RUNTIME<',
        '>ANTIGRAVITY + PETPET SETUP<',
        '>ANTIGRAVITY DESKTOP PETS<',
        '>Desktop companions for Antigravity<',
        '>3 Steps to Connect PetPet with Antigravity<',
        '>USE THIS PET IN ANTIGRAVITY<',
        '>Use in AGY<',
        '>Setup Guide<',
        '>R0 Idle<',
        'Use hatch-pet (pixel-game preset):',
        '>Gouache 2.5D<',
      ];
      for (const leak of englishLeaks) {
        assert(!html.includes(leak), `Untranslated English leak "${leak}" found in ${route.relPath}`);
      }
    }
    const cardMatches = html.match(/<article class="petCard"/g) || [];
    assert(cardMatches.length === 60, `Expected 60 pre-rendered pet cards in ${route.relPath}, got ${cardMatches.length}`);

    // Technical SEO: canonical, bidirectional hreflang, og:image, SoftwareApplication JSON-LD
    assert(
      html.includes(`<link rel="canonical" href="${route.canonical}">`),
      `Missing or wrong canonical link in ${route.relPath}`
    );
    for (const [hl, hlUrl] of [
      ['en', `${SITE_BASE_URL}/`],
      ['zh-CN', `${SITE_BASE_URL}/zh/`],
      ['ja', `${SITE_BASE_URL}/ja/`],
      ['x-default', `${SITE_BASE_URL}/`],
    ]) {
      assert(
        html.includes(`<link rel="alternate" hreflang="${hl}" href="${hlUrl}">`),
        `Missing hreflang="${hl}" link in ${route.relPath}`
      );
    }
    assert(
      html.includes(`content="${SITE_BASE_URL}/assets/hero-showcase.png"`),
      `Missing absolute og:image in ${route.relPath}`
    );

    const ldMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    assert(Boolean(ldMatch), `Missing JSON-LD script in ${route.relPath}`);
    if (ldMatch) {
      try {
        const ld = JSON.parse(ldMatch[1]);
        assert(ld['@type'] === 'SoftwareApplication', `Expected SoftwareApplication JSON-LD in ${route.relPath}`);
        assert(ld.inLanguage === route.locale, `Mismatched JSON-LD inLanguage in ${route.relPath}`);
        assert(ld.url === route.canonical, `Mismatched JSON-LD url in ${route.relPath}`);
      } catch (err) {
        assert(false, `Malformed JSON-LD in ${route.relPath}: ${err.message}`);
      }
    }

    // Local relative assets, hash routes, anchors, and external HTTPS URLs
    const idsInHtml = new Set();
    const idRe = /\bid="([^"]+)"/g;
    let m;
    while ((m = idRe.exec(html)) !== null) {
      idsInHtml.add(m[1]);
    }

    const attrUrlRe = /\b(?:src|href|content)="([^"]+)"/g;
    while ((m = attrUrlRe.exec(html)) !== null) {
      const ref = m[1];
      if (ref.startsWith('./') || ref.startsWith('../')) {
        totalCheckedLocalRefs++;
        const cleanRel = ref.split('?')[0].split('#')[0];
        const absTarget = path.resolve(htmlDir, cleanRel);
        const resolvedCheck = fs.existsSync(absTarget) && fs.statSync(absTarget).isDirectory()
          ? path.join(absTarget, 'index.html')
          : absTarget;
        assert(
          fs.existsSync(resolvedCheck) && fs.statSync(resolvedCheck).size > 0,
          `Broken local asset/route reference in ${route.relPath}: ${ref} -> ${resolvedCheck}`
        );
        if (resolvedCheck.endsWith('.png')) {
          assert(verifyPngHeader(resolvedCheck) !== null, `Invalid PNG header for ${ref} in ${route.relPath}`);
        }
      } else if (ref.startsWith('#/')) {
        totalCheckedAnchors++;
        assert(VALID_HASH_ROUTES.has(ref), `Unknown hash route "${ref}" in ${route.relPath}`);
      } else if (ref.startsWith('#')) {
        totalCheckedAnchors++;
        const targetId = ref.slice(1);
        assert(idsInHtml.has(targetId), `Broken in-page anchor href="${ref}" in ${route.relPath}`);
      } else if (ref.startsWith('http://') || ref.startsWith('https://')) {
        totalCheckedExternal++;
        try {
          const parsed = new URL(ref);
          const isLoopback = parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost';
          assert(parsed.protocol === 'https:' || isLoopback, `Non-HTTPS external link in ${route.relPath}: ${ref}`);
        } catch {
          assert(false, `Malformed external URL in ${route.relPath}: ${ref}`);
        }
      }
    }

    // data-i18n bindings check on root HTML
    if (route.locale === 'en') {
      const i18nBindRe = /\bdata-i18n(?:-(?:aria|placeholder|tooltip))?="([^"]+)"/g;
      while ((m = i18nBindRe.exec(html)) !== null) {
        boundKeyCount++;
        const key = m[1];
        for (const loc of requiredLocales) {
          assert(localeMaps[loc].has(key), `HTML binding "${key}" missing in locale ${loc}`);
        }
      }
    }

    // Emoji & decorative SVG aria-hidden checks
    assert(!emojiRegex.test(html), `Found prohibited emoji character in ${route.relPath}`);
    const svgTags = html.match(/<svg\b[^>]*>/g) || [];
    assert(svgTags.length >= 30, `Expected inline vector SVG icons in ${route.relPath}, found ${svgTags.length}`);
    const innerSvgsMissingAria = html.match(/<(?:button|a|span|div|label)[^>]*>\s*<svg(?![^>]*aria-hidden="true")[^>]*>/g);
    assert(!innerSvgsMissingAria, `Found decorative SVG icon missing aria-hidden="true" in ${route.relPath}`);

    // Dual-OS install one-liners present
    assert(
      html.includes('https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.sh'),
      `Missing macOS quick-install.sh command in ${route.relPath}`
    );
    assert(
      html.includes('irm https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.ps1 | iex'),
      `Missing Windows quick-install.ps1 command in ${route.relPath}`
    );
  }

  // 4. Verify sitemap.xml, robots.txt, and llms.txt
  assert(sitemapXml.includes('<urlset') && sitemapXml.includes('xmlns:xhtml="http://www.w3.org/1999/xhtml"'), 'Invalid sitemap.xml header');
  for (const locUrl of [`${SITE_BASE_URL}/`, `${SITE_BASE_URL}/zh/`, `${SITE_BASE_URL}/ja/`]) {
    assert(sitemapXml.includes(`<loc>${locUrl}</loc>`), `sitemap.xml missing <loc>${locUrl}</loc>`);
  }
  assert(robotsTxt.includes(`Sitemap: ${SITE_BASE_URL}/sitemap.xml`), 'robots.txt missing Sitemap directive');
  assert(
    llmsTxt.includes(`${SITE_BASE_URL}/`) &&
      llmsTxt.includes(`${SITE_BASE_URL}/zh/`) &&
      llmsTxt.includes(`${SITE_BASE_URL}/ja/`) &&
      llmsTxt.includes('1536x2288') &&
      llmsTxt.includes('192x208'),
    'llms.txt missing required multi-locale or OpenPets v2 spec entries'
  );

  // 5. Verify 60 pets catalog, 10 themes, previews, and 6 baked 1536x2288 (192x208 cell) sprite sheets
  const jsonPrefix = 'window.PETPET_SITE_DATA = ';
  assert(catalogRaw.startsWith(jsonPrefix), 'catalog.js missing window.PETPET_SITE_DATA prefix');
  const catalogData = JSON.parse(catalogRaw.slice(jsonPrefix.length).replace(/;\s*$/, ''));

  assert(catalogData.themes.length === 10 && THEMES.length === 10, 'Expected exactly 10 themes');
  assert(catalogData.pets.length === 60, `Expected 60 built-in pets, got ${catalogData.pets.length}`);
  assert(
    catalogData.sheetSpec.cellWidth === 192 &&
      catalogData.sheetSpec.cellHeight === 208 &&
      catalogData.sheetSpec.cols === 8 &&
      catalogData.sheetSpec.rows === 11,
    `Expected OpenPets v2 8x11 (192x208) sheetSpec, got ${JSON.stringify(catalogData.sheetSpec)}`
  );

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
      assert(
        typeof pet.desc?.[loc] === 'string' && pet.desc[loc].trim().length > 0,
        `Missing ${loc} desc for pet ${pet.id}`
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
        shHdr && shHdr.width === 1536 && shHdr.height === 2288,
        `Expected 1536x2288 sheet dimensions for ${pet.id}, got ${JSON.stringify(shHdr)}`
      );
    }
  }

  // 6. Verify zero emojis, zero broken ./skins/ CLI snippets & archive pattern strings
  assert(!appJs.includes('--default "./skins/'), 'Found broken relative ./skins/ CLI snippet in site/dist/assets/app.js');
  assert(
    appJs.includes('127.0.0.1:19823/studio?templateId=') && appJs.includes('select_skin'),
    'Missing Local Studio templateId URL or select_skin prompt builder in app.js'
  );
  assert(!emojiRegex.test(css), 'Found prohibited emoji character in site/dist/assets/styles.css');
  assert(!emojiRegex.test(appJs), 'Found prohibited emoji character in site/dist/assets/app.js');
  assert(!emojiRegex.test(catalogRaw), 'Found prohibited emoji character in catalog.js / locales');
  assert(!emojiRegex.test(llmsTxt), 'Found prohibited emoji character in llms.txt');
  assert(
    catalogRaw.includes('PetPet-v*-macos-universal.zip') &&
      catalogRaw.includes('PetPet-v*-windows-x64.zip'),
    'Missing macOS or Windows release archive patterns in locales'
  );

  // 7. Verify WCAG AA (>= 4.5:1) color contrast in both Light and Dark themes + a11y rules
  const lightVars = extractCssThemeTokens(css, 'html[data-theme="light"]');
  const darkVars = extractCssThemeTokens(css, 'html[data-theme="dark"]');

  for (const [themeName, vars] of [
    ['light', lightVars],
    ['dark', darkVars],
  ]) {
    const surfaces = ['--bg-page', '--bg-surface', '--bg-elevated'];
    const textTokens = ['--text-primary', '--text-secondary', '--text-muted', '--accent-text'];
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

  // 8. Global hygiene scan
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
        '\\b(?:\\x56\\x50\\x4e|Cl\\x61sh(?![-\\s]+Display)|Sh\\x61dowrocket|\\x562Ray|\\u7ed5\\u8fc7\\u9650\\u5236|\\u7ffb\\u5899|\\u79d1\\u5b66\\u4e0a\\u7f51)\\b',
        'gi'
      ),
      label: 'network tunnel term',
    },
    {
      re: new RegExp('\\x2f\\x55sers\\x2f[a-zA-Z0-9_-]+', 'g'),
      label: 'hardcoded local machine path',
    },
  ];

  const filesToScan = [
    ['index.html', fs.readFileSync(htmlRoutes[0].absPath, 'utf8')],
    ['zh/index.html', fs.readFileSync(htmlRoutes[1].absPath, 'utf8')],
    ['ja/index.html', fs.readFileSync(htmlRoutes[2].absPath, 'utf8')],
    ['styles.css', css],
    ['app.js', appJs],
    ['catalog.js', catalogRaw],
    ['llms.txt', llmsTxt],
  ];

  for (const [name, content] of filesToScan) {
    for (const pat of bannedAllFiles) {
      pat.re.lastIndex = 0;
      assert(!pat.re.test(content), `Hygiene violation (${pat.label}) found in ${name}`);
    }
    if (name !== 'styles.css') {
      assert(!/100%/.test(content), `Prose 100% absolute claim found in ${name}`);
    }
  }

  if (errors.length > 0) {
    console.error(`[verify] FAILED with ${errors.length} error(s):`);
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log(
    `[verify] PASSED: 3 SSG locales (en, zh-CN, ja), 60 pets (6 True-3D + 54 CC0-1.0 + 6 1536x2288 sheets), ${baseKeys.length} trilingual keys (${boundKeyCount} bindings), ${totalCheckedLocalRefs} local refs, ${totalCheckedAnchors} routes/anchors, ${totalCheckedExternal} HTTPS links, sitemap.xml + robots.txt + llms.txt, WCAG AA >= 4.5:1 in Light & Dark, 0 emojis.`
  );
}

main();
