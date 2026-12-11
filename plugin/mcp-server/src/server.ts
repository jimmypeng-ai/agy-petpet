import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import bundledSkinRegistry from '../../../skins/registry.json';
import {
  PET_ID_REGEX,
  STARTER_TEMPLATES,
  resolvePetLocale,
  translateSkinName,
  translateSkinTheme,
  unzipPackEntries,
  validateFlatZipEntries,
  validateOpenPetsManifest,
} from '@petpet/engine';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STUDIO_URI = 'ui://petpet/studio-v3.html';
const STUDIO_V2_LEGACY_URI = 'ui://petpet/studio-v2.html';
const LEGACY_STUDIO_URI = 'ui://petpet/studio.html';
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_ZIP_BYTES = 10 * 1024 * 1024;

function resolveSkinsRegistryPath(): string | null {
  const candidates = [
    path.resolve(__dirname, '../../../skins/registry.json'),
    path.resolve(__dirname, '../../skins/registry.json'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

interface BuiltInCompanionEntry {
  id: string;
  displayName: string;
  description: string;
  license: string;
  theme?: string;
  renderMode?: string;
  is3D?: boolean;
  slots: number;
}

interface SkinRegistryEntry {
  id: string;
  displayName: string;
  description: string;
  license?: string;
  theme?: string;
  renderMode?: string;
}

interface SkinRegistryFile {
  skins?: SkinRegistryEntry[];
}

const TRUE_3D_COMPANIONS: readonly BuiltInCompanionEntry[] = [
  {
    id: 'clay-slime-3d',
    displayName: '3D 软陶云朵史莱姆',
    description: 'Mint soft-clay body with cloud puff crown and orbiting gold octahedron star.',
    license: 'MIT',
    theme: '原生真 3D 精选',
    renderMode: '3d-clay',
    is3D: true,
    slots: 0,
  },
  {
    id: 'voxel-shiba-3d',
    displayName: '3D 体素极客柴犬',
    description: 'Articulated voxel Shiba Inu with red scarf, head tracking, wagging tail, and tapping paws.',
    license: 'MIT',
    theme: '原生真 3D 精选',
    renderMode: '3d-voxel',
    is3D: true,
    slots: 0,
  },
  {
    id: 'clay-capy-3d',
    displayName: '3D 软陶佛系水豚',
    description: 'Warm cocoa matte-clay capybara loaf balancing a swaying citrus yuzu on its head.',
    license: 'MIT',
    theme: '原生真 3D 精选',
    renderMode: '3d-clay',
    is3D: true,
    slots: 0,
  },
  {
    id: 'voxel-cat-3d',
    displayName: '3D 体素终端黑猫',
    description: 'Midnight voxel cat with cyan chest terminal display, emerald eyes, and articulated tail.',
    license: 'MIT',
    theme: '原生真 3D 精选',
    renderMode: '3d-voxel',
    is3D: true,
    slots: 0,
  },
  {
    id: 'clay-bunny-3d',
    displayName: '3D 软陶糯米团兔',
    description: 'Ivory soft-clay mochi bunny with articulated floppy ears, cotton tail, and mini carrot.',
    license: 'MIT',
    theme: '原生真 3D 精选',
    renderMode: '3d-clay',
    is3D: true,
    slots: 0,
  },
  {
    id: 'voxel-dragon-3d',
    displayName: '3D 体素翡翠幼龙',
    description: 'Emerald-jade voxel baby dragon with burnished gold horns, spiked tail, and flapping wings.',
    license: 'MIT',
    theme: '原生真 3D 精选',
    renderMode: '3d-voxel',
    is3D: true,
    slots: 0,
  },
];

function loadBuiltInRegistryEntries(): BuiltInCompanionEntry[] {
  const registryById = new Map<string, SkinRegistryEntry>();
  const bundledSkins = Array.isArray(bundledSkinRegistry.skins) ? bundledSkinRegistry.skins : [];
  for (const skin of bundledSkins) {
    registryById.set(skin.id, skin);
  }

  // Keep the bundled catalog complete while allowing a runtime registry to override or add entries.
  const regPath = resolveSkinsRegistryPath();
  if (regPath) {
    try {
      const parsed = JSON.parse(fs.readFileSync(regPath, 'utf8')) as SkinRegistryFile;
      if (Array.isArray(parsed.skins)) {
        for (const runtimeSkin of parsed.skins) {
          const existing = registryById.get(runtimeSkin.id);
          registryById.set(runtimeSkin.id, existing ? { ...existing, ...runtimeSkin } : runtimeSkin);
        }
      }
    } catch {
      // Use the bundled registry when the runtime copy is missing or invalid.
    }
  }

  const mergedSkins = [...registryById.values()];
  const skins2D = mergedSkins.length > 0
    ? mergedSkins.map((s) => ({
        id: s.id,
        displayName: s.displayName,
        description: s.description,
        license: s.license || 'CC0-1.0',
        theme: s.theme,
        renderMode: s.renderMode,
        is3D: false,
        slots: 1,
      }))
    : STARTER_TEMPLATES.map((t) => ({
        id: t.manifest.id,
        displayName: t.manifest.displayName,
        description: t.manifest.description,
        license: t.manifest.license,
        theme: t.manifest.theme,
        renderMode: t.manifest.renderMode,
        is3D: false,
        slots: Object.keys(t.svgs).length,
      }));
  return [...TRUE_3D_COMPANIONS, ...skins2D];
}

function parseDataDir(): string {
  const flag = process.argv.find((a) => a.startsWith('--data-dir='));
  if (flag) {
    const val = flag.slice('--data-dir='.length).trim();
    if (val) return path.resolve(val);
  }
  return path.resolve(process.env.HOME || process.cwd(), '.petpet-data');
}

const DATA_DIR = parseDataDir();
const EXPORTS_DIR = path.join(DATA_DIR, 'exports');

function resolveStudioHtmlPath(): string {
  if (process.env.PETPET_STUDIO_HTML) {
    return path.resolve(process.env.PETPET_STUDIO_HTML);
  }
  const sibling = path.join(__dirname, 'studio.html');
  if (fs.existsSync(sibling)) return sibling;
  return path.resolve(__dirname, '../dist/studio.html');
}

function imageFileToDataUrl(imagePath: string): { dataUrl?: string; warning?: string } {
  const resolved = path.resolve(imagePath);
  if (!fs.existsSync(resolved)) {
    return { warning: `imagePath not found: ${resolved}` };
  }
  const stat = fs.statSync(resolved);
  if (!stat.isFile() || stat.size === 0) {
    return { warning: `imagePath is empty or not a file: ${resolved}` };
  }
  if (stat.size > MAX_IMAGE_BYTES) {
    return { warning: `imagePath exceeds ${MAX_IMAGE_BYTES} bytes limit` };
  }
  const ext = path.extname(resolved).toLowerCase();
  const mimeMap: Record<string, string> = {
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.svg': 'image/svg+xml',
  };
  const mime = mimeMap[ext];
  if (!mime) {
    return { warning: `Unsupported image extension: ${ext}` };
  }
  const b64 = fs.readFileSync(resolved).toString('base64');
  return { dataUrl: `data:${mime};base64,${b64}` };
}

function listExportedPacks(): { id: string; files: string[]; updatedAt: string }[] {
  if (!fs.existsSync(EXPORTS_DIR)) return [];
  const results: { id: string; files: string[]; updatedAt: string }[] = [];
  for (const entry of fs.readdirSync(EXPORTS_DIR, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const dirPath = path.join(EXPORTS_DIR, entry.name);
    const stat = fs.statSync(dirPath);
    results.push({
      id: entry.name,
      files: fs.readdirSync(dirPath),
      updatedAt: stat.mtime.toISOString(),
    });
  }
  return results;
}

const server = new McpServer({
  name: 'petpet-studio',
  version: '0.1.0',
});

const renderStudioResource = async (uri: string) => {
  const htmlPath = resolveStudioHtmlPath();
  if (!fs.existsSync(htmlPath)) {
    throw new Error(`Studio HTML bundle missing at ${htmlPath}`);
  }
  const html = fs.readFileSync(htmlPath, 'utf8');
  return {
    contents: [
      {
        uri,
        mimeType: 'text/html;profile=mcp-app',
        text: html,
        _meta: {
          ui: {
            prefersBorder: false,
          },
        },
      },
    ],
  };
};

server.registerResource(
  'studio-ui',
  STUDIO_URI,
  {
    title: 'PetPet Studio UI',
    description: 'Interactive 1-5 image desktop pet skin workshop & OpenPets ZIP baker.',
    mimeType: 'text/html;profile=mcp-app',
    _meta: {
      ui: {
        prefersBorder: false,
      },
    },
  },
  async () => renderStudioResource(STUDIO_URI),
);

server.registerResource(
  'studio-ui-v2-legacy',
  STUDIO_V2_LEGACY_URI,
  {
    title: 'PetPet Studio UI (v2 Legacy Alias)',
    description: 'v2 URI alias for PetPet Studio.',
    mimeType: 'text/html;profile=mcp-app',
    _meta: {
      ui: {
        prefersBorder: false,
      },
    },
  },
  async () => renderStudioResource(STUDIO_V2_LEGACY_URI),
);

server.registerResource(
  'studio-ui-legacy',
  LEGACY_STUDIO_URI,
  {
    title: 'PetPet Studio UI (Legacy Alias)',
    description: 'Legacy URI alias for PetPet Studio.',
    mimeType: 'text/html;profile=mcp-app',
    _meta: {
      ui: {
        prefersBorder: false,
      },
    },
  },
  async () => renderStudioResource(LEGACY_STUDIO_URI),
);

server.registerTool(
  'open_studio',
  {
    title: 'PetPet Studio',
    description:
      'Open the PetPet Skin Studio to upload custom photos/character images, browse 60 companions (6 Native True-3D + 54 CC0-1.0 2.5D skins), and apply or export packs.',
    inputSchema: {
      templateId: z
        .string()
        .optional()
        .describe('Optional built-in skin ID (60 companions: 6 Native True-3D + 54 CC0-1.0 2.5D skins available)'),
      imagePath: z.string().optional().describe('Optional local image path to preload into slot 1'),
      id: z.string().optional().describe('Optional lowercase kebab-case pet ID'),
      displayName: z.string().optional().describe('Optional display name'),
      lang: z.string().optional().describe('Optional UI locale (zh-CN, en, ja)'),
    },
    _meta: {
      ui: {
        resourceUri: STUDIO_URI,
      },
      'com.google.antigravity/ui': {
        entrypoints: [
          { type: 'aux_pane', title: 'PetPet Studio' },
          { type: 'global', title: 'PetPet Studio' },
        ],
      },
    },
  },
  async (args) => {
    notifyOverlayEndpoint();
    const templateId = args?.templateId ?? 'cloud-slime';
    let preloadedImage: string | undefined;
    let warning: string | undefined;

    if (args?.imagePath) {
      const loaded = imageFileToDataUrl(args.imagePath);
      preloadedImage = loaded.dataUrl;
      warning = loaded.warning;
    }

    const resolvedLang = args?.lang ? resolvePetLocale(args.lang) : undefined;
    const starterIds = loadBuiltInRegistryEntries().map((t) => ({
      id: t.id,
      displayName: resolvedLang ? translateSkinName(t.id, resolvedLang, t.displayName) : t.displayName,
      description: t.description,
    }));

    return {
      content: [
        {
          type: 'text',
          text: warning
            ? `PetPet Studio opened (note: ${warning}). Data directory: ${DATA_DIR}`
            : `PetPet Studio ready (template: ${templateId}). Exports save under: ${EXPORTS_DIR}`,
        },
      ],
      structuredContent: {
        templateId,
        id: args?.id,
        displayName: args?.displayName,
        lang: resolvedLang,
        preloadedImage,
        dataDir: DATA_DIR,
        starterTemplates: starterIds,
      },
    };
  },
);

server.registerTool(
  'list_skins',
  {
    title: 'List PetPet Skins',
    description: 'List built-in starter templates and locally exported pet skin packs.',
    inputSchema: {
      lang: z.string().optional().describe('Optional locale for skin names and themes (zh-CN, en, ja)'),
    },
  },
  async (args) => {
    notifyOverlayEndpoint();
    const resolvedLang = args?.lang ? resolvePetLocale(args.lang) : undefined;
    const starters = loadBuiltInRegistryEntries().map((s) => ({
      ...s,
      displayName: resolvedLang ? translateSkinName(s.id, resolvedLang, s.displayName) : s.displayName,
      theme: resolvedLang && s.theme ? translateSkinTheme(s.theme, resolvedLang) : s.theme,
    }));
    const exports = listExportedPacks();
    return {
      content: [
        {
          type: 'text',
          text: `Starter templates (${starters.length}): ${starters.map((s) => s.id).join(', ')}. Local exports (${exports.length}) in ${EXPORTS_DIR}.`,
        },
      ],
      structuredContent: {
        starters,
        exports,
        exportsDir: EXPORTS_DIR,
      },
    };
  },
);

async function postSelectSkinHttp(
  skinId: string,
): Promise<{ reachable: boolean; ok: boolean; status?: number; activeSkinId?: string; error?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 800);
  try {
    const res = await fetch('http://127.0.0.1:19823/select-skin', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-PetPet-Studio': '1',
      },
      body: JSON.stringify({ skinId }),
      signal: controller.signal,
    });
    const body: unknown = await res.json().catch(() => null);
    const json = typeof body === 'object' && body !== null
      ? body as { ok?: unknown; activeSkinId?: unknown; error?: unknown }
      : null;
    const hasActiveSkinId = json !== null && Object.hasOwn(json, 'activeSkinId');
    const activeSkinId = typeof json?.activeSkinId === 'string' ? json.activeSkinId : undefined;
    const activeSkinMatches = !hasActiveSkinId ||
      (activeSkinId !== undefined && activeSkinId.toLowerCase() === skinId.toLowerCase());
    const ok = res.ok && json?.ok === true && activeSkinMatches;
    return {
      reachable: true,
      ok,
      status: res.status,
      activeSkinId,
      error: typeof json?.error === 'string'
        ? json.error
        : ok
          ? undefined
          : !res.ok
            ? `HTTP ${res.status}`
            : !activeSkinMatches
              ? `Desktop app reported a different active skin${activeSkinId ? ` (${activeSkinId})` : ''}`
              : 'Desktop app did not confirm the skin switch',
    };
  } catch (err) {
    return {
      reachable: false,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  } finally {
    clearTimeout(timer);
  }
}

function findAvailableSkin(skinId: string): {
  id: string;
  source: 'builtin' | 'local-skins' | 'exports';
  displayName: string;
} | null {
  const trimmed = skinId.trim();
  if (!trimmed || trimmed.includes('/') || trimmed.includes('\\') || trimmed.includes('..')) {
    return null;
  }
  const builtIn = loadBuiltInRegistryEntries().find(
    (s) => s.id.toLowerCase() === trimmed.toLowerCase(),
  );
  if (builtIn) {
    return { id: builtIn.id, source: 'builtin', displayName: builtIn.displayName };
  }

  const localDir = path.join(os.homedir(), '.petpet', 'local-skins', trimmed);
  if (fs.existsSync(localDir) && fs.statSync(localDir).isDirectory()) {
    return { id: trimmed, source: 'local-skins', displayName: trimmed };
  }

  const exportDir = path.join(EXPORTS_DIR, trimmed);
  if (fs.existsSync(exportDir) && fs.statSync(exportDir).isDirectory()) {
    return { id: trimmed, source: 'exports', displayName: trimmed };
  }
  return null;
}

server.registerTool(
  'select_skin',
  {
    title: 'Select Desktop Pet Skin',
    description:
      'Switch the active PetPet desktop companion immediately to any of the 60 built-in pets (6 Native True-3D + 54 CC0-1.0 2.5D skins) or a local custom skin.',
    inputSchema: {
      skinId: z.string().min(1).describe('Pet skin ID to activate (e.g. voxel-shiba-3d, clay-slime-3d, ember-sprite)'),
      lang: z.string().optional().describe('Optional locale for status message (zh-CN, en, ja)'),
    },
  },
  async ({ skinId, lang }) => {
    const resolvedLang = resolvePetLocale(lang);
    const match = findAvailableSkin(skinId);
    if (!match) {
      const msg =
        resolvedLang === 'zh-CN'
          ? `未找到皮肤 "${skinId}"。请先调用 list_skins 查看全部 60 款内置宠物或本地导出列表。`
          : resolvedLang === 'ja'
            ? `スキン "${skinId}" が見つかりません。list_skins で全60種類の内蔵ペットやローカルスキンを確認してください。`
            : `Skin "${skinId}" not found in built-in 60 companions, ~/.petpet/local-skins, or ${EXPORTS_DIR}. Call list_skins to see valid IDs.`;
      return {
        isError: true,
        content: [{ type: 'text', text: msg }],
        structuredContent: { ok: false, skinId, error: msg },
      };
    }

    const displayName =
      match.source === 'builtin'
        ? translateSkinName(match.id, resolvedLang, match.displayName)
        : match.displayName;

    notifyOverlayEndpoint();
    // HTTP first (macOS + Windows). Fall back to the macOS Unix socket only when the
    // loopback bridge is unreachable, so a running overlay switches (and toasts) once.
    const httpRes = await postSelectSkinHttp(match.id);
    if (!httpRes.reachable) {
      sendOverlayControl({ control: 'selectSkin', skinId: match.id });
    }

    if (httpRes.ok) {
      const activeId = httpRes.activeSkinId ?? match.id;
      const msg =
        resolvedLang === 'zh-CN'
          ? `已将桌面宠物切换为「${displayName}」(${activeId})。`
          : resolvedLang === 'ja'
            ? `デスクトップペットを「${displayName}」(${activeId}) に切り替えました。`
            : `Switched desktop pet to "${displayName}" (${activeId}).`;
      return {
        content: [{ type: 'text', text: msg }],
        structuredContent: {
          ok: true,
          skinId: match.id,
          activeSkinId: activeId,
          displayName,
          source: match.source,
          overlayConnected: true,
        },
      };
    }

    if (httpRes.reachable) {
      const msg =
        resolvedLang === 'zh-CN'
          ? `桌面端未确认已切换到皮肤 "${match.id}" (${httpRes.error || `HTTP ${httpRes.status}`})。若皮肤刚导出在 ${EXPORTS_DIR}，请先通过 Studio 点击「一键换到桌面宠物」写入本地皮肤库。`
          : resolvedLang === 'ja'
            ? `デスクトップアプリでスキン "${match.id}" への切り替えを確認できませんでした (${httpRes.error || `HTTP ${httpRes.status}`})。${EXPORTS_DIR} にある場合は Studio からデスクトップへ適用してください。`
            : `Desktop app did not confirm activating "${match.id}" (${httpRes.error || `HTTP ${httpRes.status}`}). If exported to ${EXPORTS_DIR}, apply it via PetPet Studio to install into ~/.petpet/local-skins.`;
      return {
        isError: true,
        content: [{ type: 'text', text: msg }],
        structuredContent: {
          ok: false,
          skinId: match.id,
          displayName,
          source: match.source,
          overlayConnected: true,
          error: httpRes.error,
        },
      };
    }

    const offlineInstructions =
      resolvedLang === 'zh-CN'
        ? `未能通过本地 HTTP 桥接确认皮肤「${displayName}」(${match.id}) 的切换。已尝试兼容 socket 通道，但该通道不提供处理确认，切换结果未知。请检查或启动桌面端（macOS: open /Applications/PetPetOverlay.app 或运行 bash <(curl -fsSL https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.sh)；Windows: irm https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.ps1 | iex）后重试。`
        : resolvedLang === 'ja'
          ? `ローカル HTTP ブリッジでスキン「${displayName}」(${match.id}) への切り替えを確認できませんでした。互換 socket への送信は試みましたが、処理確認が返らないため結果は不明です。デスクトップアプリを確認または起動して再試行してください。`
          : `The local HTTP bridge did not confirm switching to "${displayName}" (${match.id}). A compatibility socket fallback was attempted, but it has no acknowledgement, so the result is unknown. Check or launch PetPetOverlay and retry.`;

    return {
      isError: true,
      content: [{ type: 'text', text: offlineInstructions }],
      structuredContent: {
        ok: false,
        skinId: match.id,
        displayName,
        source: match.source,
        overlayConnected: false,
        socketFallbackAttempted: true,
        error: 'The socket fallback has no acknowledgement; the skin switch could not be confirmed.',
        instructions: offlineInstructions,
      },
    };
  },
);

server.registerTool(
  'save_pet_pack',
  {
    title: 'Save Pet Pack',
    description: 'App-only tool to persist baked skin ZIP and unpacked files to plugin data directory.',
    inputSchema: {
      id: z.string().regex(PET_ID_REGEX),
      format: z.enum(['openpets-v1', 'openpets-v2', 'simple']),
      zipBase64: z.string().min(1),
      manifest: z.record(z.unknown()).optional(),
    },
    _meta: {
      ui: {
        visibility: ['app'],
      },
    },
  },
  async ({ id, format, zipBase64 }) => {
    const zipBytes = Uint8Array.from(Buffer.from(zipBase64, 'base64'));
    if (zipBytes.byteLength === 0 || zipBytes.byteLength > MAX_ZIP_BYTES) {
      throw new Error(`Invalid ZIP size (${zipBytes.byteLength} bytes)`);
    }

    const entries = unzipPackEntries(zipBytes);
    const entryNames = Object.keys(entries);
    if (!entries['pet.json']) {
      throw new Error('ZIP missing pet.json');
    }
    const parsedManifest = JSON.parse(Buffer.from(entries['pet.json']).toString('utf8')) as Record<string, unknown>;

    if (format !== 'simple') {
      const mCheck = validateOpenPetsManifest(parsedManifest);
      if (!mCheck.valid) {
        throw new Error(`Manifest validation failed: ${mCheck.errors.join('; ')}`);
      }
      const zCheck = validateFlatZipEntries(entryNames, String(parsedManifest.spritesheetPath));
      if (!zCheck.valid) {
        throw new Error(`ZIP layout validation failed: ${zCheck.errors.join('; ')}`);
      }
    } else {
      for (const name of entryNames) {
        if (name.includes('/') || name.includes('\\') || name.includes('..')) {
          throw new Error(`Unsafe ZIP entry: ${name}`);
        }
      }
    }

    fs.mkdirSync(EXPORTS_DIR, { recursive: true });
    const zipPath = path.join(EXPORTS_DIR, `${id}-${format}.zip`);
    fs.writeFileSync(zipPath, zipBytes);

    const extractDir = path.join(EXPORTS_DIR, id);
    fs.mkdirSync(extractDir, { recursive: true });
    for (const [name, content] of Object.entries(entries)) {
      fs.writeFileSync(path.join(extractDir, name), content);
    }

    notifyOverlayEndpoint();
    notifyOverlayReload(id);

    return {
      content: [
        {
          type: 'text',
          text: `Saved ${id} (${format}) to ${zipPath} and ${extractDir}`,
        },
      ],
      structuredContent: {
        savedZipPath: zipPath,
        extractedDir: extractDir,
      },
    };
  },
);

function decodeImageDataUrl(dataUrl: string): { ext: string; bytes: Buffer } {
  const m = /^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/.exec(dataUrl.trim());
  if (!m) {
    throw new Error('Invalid image data URL');
  }
  const mime = m[1].toLowerCase();
  const extMap: Record<string, string> = {
    'image/png': '.png',
    'image/webp': '.webp',
    'image/jpeg': '.jpg',
    'image/jpg': '.jpg',
    'image/gif': '.gif',
    'image/svg+xml': '.svg',
  };
  const ext = extMap[mime] ?? '.png';
  const bytes = Buffer.from(m[2], 'base64');
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_IMAGE_BYTES) {
    throw new Error(`Invalid image size (${bytes.byteLength} bytes)`);
  }
  return { ext, bytes };
}

function sanitizeLocalSkinId(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned.length >= 2 ? cleaned : `custom-${Date.now()}`;
}

server.registerTool(
  'ai_cutout_image',
  {
    title: 'AI Cutout Subject',
    description: 'App-only tool using macOS Vision foreground instance segmentation to cut out pets/characters from complex backgrounds.',
    inputSchema: {
      imageDataUrl: z.string().min(1),
    },
    _meta: {
      ui: {
        visibility: ['app'],
      },
    },
  },
  async ({ imageDataUrl }) => {
    const cutoutBin = path.resolve(__dirname, '../../bin/petpet-cutout');
    if (!fs.existsSync(cutoutBin)) {
      throw new Error(`Cutout helper binary missing at ${cutoutBin}`);
    }
    const { ext, bytes } = decodeImageDataUrl(imageDataUrl);
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'petpet-cutout-'));
    const inFile = path.join(tmpDir, `in${ext}`);
    const outFile = path.join(tmpDir, 'out.png');
    try {
      fs.writeFileSync(inFile, bytes, { mode: 0o600 });
      execFileSync(cutoutBin, [inFile, outFile], { timeout: 15000 });
      const outBytes = fs.readFileSync(outFile);
      const cutoutDataUrl = `data:image/png;base64,${outBytes.toString('base64')}`;
      return {
        content: [{ type: 'text', text: 'AI foreground cutout succeeded.' }],
        structuredContent: { cutoutDataUrl },
      };
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  },
);

server.registerTool(
  'apply_local_skin',
  {
    title: 'Apply Local Skin',
    description: 'App-only tool to save a custom private skin pack directly into ~/.petpet/local-skins and hot-switch PetPetOverlay.',
    inputSchema: {
      id: z.string().min(1),
      displayName: z.string().min(1),
      renderMode: z.enum(['pixel', 'smooth']),
      slots: z.record(z.string()),
    },
    _meta: {
      ui: {
        visibility: ['app'],
      },
    },
  },
  async ({ id, displayName, renderMode, slots }) => {
    const safeId = sanitizeLocalSkinId(id);
    const allowedSlots = new Set(['default', 'running', 'waiting', 'done', 'failed']);
    if (!slots.default) {
      throw new Error('slots.default is required');
    }

    const localDir = path.join(os.homedir(), '.petpet', 'local-skins');
    const packDir = path.join(localDir, safeId);
    fs.mkdirSync(localDir, { recursive: true });
    fs.rmSync(packDir, { recursive: true, force: true });
    fs.mkdirSync(packDir, { recursive: true });

    const statesMap: Record<string, string> = {};
    for (const [slot, dataUrl] of Object.entries(slots)) {
      if (!allowedSlots.has(slot) || !dataUrl) continue;
      const { bytes } = decodeImageDataUrl(dataUrl);
      const filename = `${slot}.png`;
      fs.writeFileSync(path.join(packDir, filename), bytes);
      statesMap[slot] = filename;
    }

    const manifest = {
      id: safeId,
      displayName: displayName.trim() || safeId,
      description: 'Custom private desktop pet skin saved locally in ~/.petpet/local-skins.',
      author: 'user',
      license: 'Private',
      format: 'simple',
      renderMode,
      intensity: 'normal',
      showBadges: true,
      states: statesMap,
    };
    fs.writeFileSync(path.join(packDir, 'pet.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');

    notifyOverlayEndpoint();
    notifyOverlayReload(safeId);

    return {
      content: [{ type: 'text', text: `Applied local skin ${safeId} at ${packDir}` }],
      structuredContent: {
        skinId: safeId,
        localDir: packDir,
      },
    };
  },
);

const transport = new StdioServerTransport();
await server.connect(transport);
notifyOverlayEndpoint();

function sendOverlayControl(payload: Record<string, unknown>): void {
  try {
    const sockPath = path.join(os.homedir(), '.petpet', 'overlay.sock');
    const client = net.createConnection({ path: sockPath }, () => {
      client.end(JSON.stringify({ ...payload, ts: Date.now() }) + '\n');
    });
    client.setTimeout(30, () => client.destroy());
    client.on('error', () => {
      // Overlay not running; ignore silently.
    });
  } catch {
    // Ignore silently.
  }
}

function notifyOverlayReload(skinId: string): void {
  sendOverlayControl({ control: 'reloadSkin', skinId });
}

function persistEndpointToDisk(address: string, csrfToken: string, projectId: string): void {
  try {
    const cleanAddr = address.replace(/^http:\/\//i, '').trim();
    const m = /^(localhost|127\.0\.0\.1):(\d{1,5})$/.exec(cleanAddr);
    if (!m) return;
    const port = Number(m[2]);
    if (!Number.isInteger(port) || port < 1 || port > 65535) return;

    const petDir = path.join(os.homedir(), '.petpet');
    fs.mkdirSync(petDir, { recursive: true, mode: 0o700 });
    const target = path.join(petDir, 'agy-endpoint.json');
    const tmp = `${target}.tmp.${process.pid}`;
    const payload = {
      address: cleanAddr,
      csrfToken,
      projectId,
      agentApiExe: process.env.ANTIGRAVITY_AGENTAPI_EXE || '',
      updatedAtMs: Date.now(),
    };
    fs.writeFileSync(tmp, JSON.stringify(payload) + '\n', { mode: 0o600 });
    fs.chmodSync(tmp, 0o600);
    fs.renameSync(tmp, target);
  } catch {
    // Ignore disk persistence errors silently.
  }
}

function notifyOverlayEndpoint(): void {
  const address = process.env.ANTIGRAVITY_LS_ADDRESS;
  const csrfToken = process.env.ANTIGRAVITY_CSRF_TOKEN;
  if (!address || !csrfToken) return;
  const projectId = process.env.ANTIGRAVITY_PROJECT_ID || '';
  persistEndpointToDisk(address, csrfToken, projectId);
  sendOverlayControl({
    control: 'agyEndpoint',
    address,
    csrfToken,
    projectId,
  });
}
