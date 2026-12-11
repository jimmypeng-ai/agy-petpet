import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import {
  CELL_HEIGHT,
  CELL_WIDTH,
  STARTER_TEMPLATES,
  analyzePhotoQuality,
  bakeOpenPetsPackage,
  bakeSimpleSourcePackage,
  formatPhotoQualityReason,
  getRowSpecs,
  getSharedUiLabels,
  getSheetDimensions,
  loadImageElement,
  processSourceBitmap,
  resolvePetLocale,
  translateActionRow,
  translateMotionIntensity,
  translateReactionBubble,
  translateSkinName,
  translateSkinTheme,
  unzipPackEntries,
  validateOpenPetsManifest,
  type BakeConfig,
  type ChromaKeyOptions,
  type ExpressionSlotId,
  type MotionIntensity,
  type PetActionRowId,
  type PetLocale,
  type PhotoQualityReasonCode,
  type ProcessedSlotBitmap,
  type SkinStyleEffect,
  type SpriteVersion,
} from '@petpet/engine';
import { GridInspector } from './components/GridInspector';
import { PetStage, type StageBackdrop } from './components/PetStage';
import { UploadSlots } from './components/UploadSlots';
import {
  STUDIO_LANGUAGE_OPTIONS,
  STUDIO_MESSAGES,
  detectInitialStudioLocale,
  formatStudioTemplate,
  getAiInspirationChips,
  getAiStylePresets,
  getConsumerMoodOptions,
  persistStudioLocale,
} from './i18n';
import { StudioBridge } from './mcpBridge';
import { PETPET_LOGO_DATA_URL } from './assets/logoDataUrl';
import { GENERATED_REGISTRY_SKINS } from './generatedRegistry';
import {
  TRUE_3D_RIGS,
  getTrue3DThumbnailDataUrl,
  isTrue3DPetId,
  type True3DPetId,
} from './true3d';

const ALL_THEME_FILTER = '__all__';

const INSTALL_CMD_MAC =
  'bash <(curl -fsSL https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.sh)';
const INSTALL_CMD_WIN =
  'irm https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.ps1 | iex';

const DEFAULT_CUSTOM_PET_NAMES = new Set<string>([
  STUDIO_MESSAGES['zh-CN'].defaultCustomPetName,
  STUDIO_MESSAGES.en.defaultCustomPetName,
  STUDIO_MESSAGES.ja.defaultCustomPetName,
]);

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function downloadBlob(bytes: Uint8Array, filename: string): void {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: 'application/zip' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function hexToRgb(hex: string): [number, number, number] | undefined {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return undefined;
  const val = parseInt(m[1], 16);
  return [(val >> 16) & 255, (val >> 8) & 255, val & 255];
}

function bytesToDataUrl(bytes: Uint8Array, filename: string): string {
  const lower = filename.toLowerCase();
  let mime = 'image/png';
  if (lower.endsWith('.webp')) mime = 'image/webp';
  else if (lower.endsWith('.svg')) mime = 'image/svg+xml';
  else if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) mime = 'image/jpeg';
  else if (lower.endsWith('.gif')) mime = 'image/gif';
  return `data:${mime};base64,${uint8ToBase64(bytes)}`;
}

async function extractCellDataUrl(sheetDataUrl: string, row: number): Promise<string> {
  const img = await loadImageElement(sheetDataUrl);
  const canvas = document.createElement('canvas');
  canvas.width = CELL_WIDTH;
  canvas.height = CELL_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D context unavailable');
  ctx.drawImage(img, 0, row * CELL_HEIGHT, CELL_WIDTH, CELL_HEIGHT, 0, 0, CELL_WIDTH, CELL_HEIGHT);
  return canvas.toDataURL('image/png');
}

function fileToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Failed to read blob'));
    };
    reader.onerror = () => reject(new Error('FileReader error'));
    reader.readAsDataURL(blob);
  });
}

function makeSlugId(name: string): string {
  const clean = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return clean.length >= 2 ? clean : `custom-${Math.floor(Date.now() / 1000)}`;
}

function sanitizeDisplayNameFromFilename(raw: string | undefined, fallbackLabel: string): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return fallbackLabel;
  const looksLikeHash = trimmed.length >= 18 && /^[a-f0-9_-]+$/i.test(trimmed);
  return looksLikeHash ? fallbackLabel : trimmed;
}

interface GallerySkinItem {
  id: string;
  displayName: string;
  description: string;
  author: string;
  license: string;
  theme: string;
  renderMode: 'pixel' | 'smooth';
  displayRenderMode?: 'pixel' | 'smooth' | '3d-clay' | '3d-voxel';
  is3D?: boolean;
  rigStyle?: 'soft-clay' | 'voxel';
  intensity: MotionIntensity;
  showBadges: boolean;
  previewUrl: string;
  slotUrls: Partial<Record<ExpressionSlotId, string>>;
}

interface LowQualityState {
  code?: PhotoQualityReasonCode;
  width?: number;
  height?: number;
  rawReason?: string;
}

const TRUE_3D_GALLERY_ITEMS: GallerySkinItem[] = TRUE_3D_RIGS.map((rig) => ({
  id: rig.id,
  displayName: rig.displayName,
  description: rig.description,
  author: rig.author,
  license: rig.license,
  theme: rig.theme,
  renderMode: 'smooth',
  displayRenderMode: rig.renderMode,
  is3D: true,
  rigStyle: rig.rigStyle,
  intensity: 'normal',
  showBadges: true,
  previewUrl: '',
  slotUrls: {},
}));

const REGISTRY_GALLERY_ITEMS: GallerySkinItem[] = GENERATED_REGISTRY_SKINS.map((skin) => ({
  id: skin.id,
  displayName: skin.displayName,
  description: skin.description,
  author: skin.author,
  license: skin.license,
  theme: skin.theme,
  renderMode: skin.renderMode,
  displayRenderMode: skin.renderMode,
  is3D: false,
  intensity: skin.renderMode === 'pixel' ? 'bouncy' : 'normal',
  showBadges: true,
  previewUrl: skin.previewDataUrl,
  slotUrls: { default: skin.previewDataUrl },
}));

const INITIAL_GALLERY_ITEMS: GallerySkinItem[] = [
  ...TRUE_3D_GALLERY_ITEMS,
  ...REGISTRY_GALLERY_ITEMS,
];

function detectInitialTemplateId(): string {
  if (typeof window !== 'undefined') {
    try {
      const q = new URLSearchParams(window.location.search).get('templateId')?.trim();
      if (q && INITIAL_GALLERY_ITEMS.some((item) => item.id === q)) {
        return q;
      }
    } catch {
      // Ignore URL parsing issues
    }
  }
  return INITIAL_GALLERY_ITEMS.find((item) => item.id === 'ember-sprite')?.id ?? INITIAL_GALLERY_ITEMS[0].id;
}

function getInitialGalleryItem(): GallerySkinItem {
  const initialId = detectInitialTemplateId();
  return INITIAL_GALLERY_ITEMS.find((item) => item.id === initialId) ?? INITIAL_GALLERY_ITEMS[0];
}

function IconGridSvg() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  );
}

function IconSparkSvg() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z" />
    </svg>
  );
}

function IconImageSvg() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="2.5" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <path d="M21 15l-5-5L5 21" />
    </svg>
  );
}

function IconSparkleSendSvg() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14" />
      <path d="M13 6l6 6-6 6" />
    </svg>
  );
}

type LeftTab = 'ai' | 'gallery' | 'custom';
type CutoutMode = 'none' | 'ai' | 'chroma';

export function App() {
  const bridgeRef = useRef<StudioBridge | null>(null);
  if (!bridgeRef.current) {
    bridgeRef.current = new StudioBridge();
  }

  const [locale, setLocale] = useState<PetLocale>(() => detectInitialStudioLocale());
  const localeRef = useRef<PetLocale>(locale);
  localeRef.current = locale;

  const msg = STUDIO_MESSAGES[locale];
  const sharedUi = getSharedUiLabels(locale);

  const [initialBootItem] = useState<GallerySkinItem>(() => getInitialGalleryItem());

  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [leftTab, setLeftTab] = useState<LeftTab>('gallery');
  const [galleryItems, setGalleryItems] = useState<GallerySkinItem[]>(INITIAL_GALLERY_ITEMS);
  const [selectedThemeFilter, setSelectedThemeFilter] = useState<string>(ALL_THEME_FILTER);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(initialBootItem.id);
  const contentVersionRef = useRef(0);
  const selectionVersionRef = useRef(0);
  const imageReadVersionsRef = useRef<Partial<Record<ExpressionSlotId, number>>>({});
  const selectedTemplateIdRef = useRef<string>(selectedTemplateId);
  selectedTemplateIdRef.current = selectedTemplateId;
  const [builtInModified, setBuiltInModified] = useState<boolean>(false);
  const builtInModifiedRef = useRef<boolean>(builtInModified);
  builtInModifiedRef.current = builtInModified;

  const [uploadMode, setUploadMode] = useState<'1-image' | '5-expression'>('1-image');
  const [slotUrls, setSlotUrls] = useState<Partial<Record<ExpressionSlotId, string>>>(() =>
    initialBootItem.is3D ? {} : { ...initialBootItem.slotUrls },
  );
  const [rawSlotUrls, setRawSlotUrls] = useState<Partial<Record<ExpressionSlotId, string>>>({});
  const [bitmaps, setBitmaps] = useState<Partial<Record<ExpressionSlotId, ProcessedSlotBitmap>>>({});

  const [id, setId] = useState(initialBootItem.id);
  const [displayName, setDisplayName] = useState(() =>
    translateSkinName(initialBootItem.id, locale, initialBootItem.displayName),
  );
  const [description, setDescription] = useState(initialBootItem.description);
  const [author, setAuthor] = useState(initialBootItem.author);
  const [license, setLicense] = useState(initialBootItem.license);
  const [spriteVersion, setSpriteVersion] = useState<SpriteVersion>(2);
  const [renderMode, setRenderMode] = useState<'pixel' | 'smooth'>(initialBootItem.renderMode);
  const [intensity, setIntensity] = useState<MotionIntensity>(initialBootItem.intensity);
  const [showBadges, setShowBadges] = useState(initialBootItem.showBadges);
  const [scale, setScale] = useState(1.0);
  const [offsetY, setOffsetY] = useState(0);

  const [cutoutMode, setCutoutMode] = useState<CutoutMode>('none');
  const [chromaTolerance, setChromaTolerance] = useState(36);
  const [customKeyHex, setCustomKeyHex] = useState<string | null>(null);
  const [styleEffect, setStyleEffect] = useState<SkinStyleEffect>('none');
  const [pixelGrid, setPixelGrid] = useState(44);
  const [autoTrim, setAutoTrim] = useState(true);
  const [enhancePhoto, setEnhancePhoto] = useState(false);
  const [lowQualityState, setLowQualityState] = useState<LowQualityState | null>(null);

  const [aiStylePreset, setAiStylePreset] = useState<string>('pixel-game');
  const [aiPrompt, setAiPrompt] = useState<string>('');
  const [aiSkinName, setAiSkinName] = useState<string>(() => STUDIO_MESSAGES[locale].defaultCustomPetName);
  const [aiFiveStates, setAiFiveStates] = useState<boolean>(false);
  const [aiRefUrl, setAiRefUrl] = useState<string | null>(null);
  const [overlayBridgeReady, setOverlayBridgeReady] = useState<boolean>(false);

  const [heroDragging, setHeroDragging] = useState(false);
  const [activeRow, setActiveRow] = useState<PetActionRowId>('idle');
  const [backdrop, setBackdrop] = useState<StageBackdrop>('checker');
  const [showGrid, setShowGrid] = useState(false);
  const [showGridOverlay, setShowGridOverlay] = useState(true);
  const [exportStatus, setExportStatus] = useState<string>('');
  const [busy, setBusy] = useState(false);

  const heroFileRef = useRef<HTMLInputElement | null>(null);
  const aiRefFileRef = useRef<HTMLInputElement | null>(null);
  const zipInputRef = useRef<HTMLInputElement | null>(null);

  const consumerMoods = useMemo(() => getConsumerMoodOptions(locale), [locale]);
  const aiStylePresets = useMemo(() => getAiStylePresets(locale), [locale]);
  const aiInspirationChips = useMemo(() => getAiInspirationChips(locale), [locale]);

  const handleChangeLocale = (nextLocale: PetLocale) => {
    setLocale(nextLocale);
    persistStudioLocale(nextLocale);
    if (selectedTemplateId !== 'custom') {
      const currentTpl =
        galleryItems.find((t) => t.id === selectedTemplateId) ??
        INITIAL_GALLERY_ITEMS.find((t) => t.id === selectedTemplateId);
      if (currentTpl) {
        setDisplayName(translateSkinName(currentTpl.id, nextLocale, currentTpl.displayName));
      }
    }
    setAiSkinName((prev) =>
      DEFAULT_CUSTOM_PET_NAMES.has(prev) ? STUDIO_MESSAGES[nextLocale].defaultCustomPetName : prev,
    );
  };

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = STUDIO_MESSAGES[locale].pageTitle;
  }, [locale]);

  const themeFilters = useMemo(() => {
    const seen = new Set<string>([ALL_THEME_FILTER]);
    for (const item of galleryItems) {
      if (item.theme) seen.add(item.theme);
    }
    return Array.from(seen);
  }, [galleryItems]);

  const filteredTemplates = useMemo(() => {
    if (selectedThemeFilter === ALL_THEME_FILTER) return galleryItems;
    return galleryItems.filter((t) => t.theme === selectedThemeFilter);
  }, [galleryItems, selectedThemeFilter]);

  const templateThumbMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const tpl of galleryItems) {
      if (tpl.is3D && isTrue3DPetId(tpl.id)) {
        map[tpl.id] = tpl.previewUrl || getTrue3DThumbnailDataUrl(tpl.id);
      } else {
        map[tpl.id] = tpl.previewUrl;
      }
    }
    return map;
  }, [galleryItems]);

  const lowQualityReasonText = useMemo(() => {
    if (!lowQualityState) return null;
    if (lowQualityState.code && lowQualityState.width && lowQualityState.height) {
      return formatPhotoQualityReason(
        lowQualityState.code,
        lowQualityState.width,
        lowQualityState.height,
        locale,
      );
    }
    return lowQualityState.rawReason ?? msg.lowQualityFallbackReason;
  }, [lowQualityState, locale, msg.lowQualityFallbackReason]);

  const applyTemplate = async (tplId: string, targetLocale: PetLocale = localeRef.current) => {
    const found = galleryItems.find((t) => t.id === tplId) ?? INITIAL_GALLERY_ITEMS.find((t) => t.id === tplId);
    if (!found) return;
    selectionVersionRef.current += 1;
    const requestId = ++contentVersionRef.current;
    const is3D = Boolean(found.is3D && isTrue3DPetId(found.id));
    const initialSlots: Partial<Record<ExpressionSlotId, string>> = {};
    if (!is3D) {
      for (const [slot, url] of Object.entries(found.slotUrls) as Array<[ExpressionSlotId, string | undefined]>) {
        if (url) initialSlots[slot] = url.startsWith('data:') ? url : slot === 'default' ? found.previewUrl : url;
      }
    }

    // Commit the selected object immediately. Remote artwork may only improve this selection.
    setSelectedTemplateId(found.id);
    setBuiltInModified(false);
    setSlotUrls(initialSlots);
    setRawSlotUrls({});
    setBitmaps({});
    setUploadMode(Object.keys(initialSlots).length > 1 ? '5-expression' : '1-image');
    setId(found.id);
    setDisplayName(translateSkinName(found.id, targetLocale, found.displayName));
    setDescription(found.description);
    setAuthor(found.author);
    setLicense(found.license);
    setRenderMode(found.renderMode);
    setIntensity(found.intensity);
    setShowBadges(found.showBadges);
    setScale(1.0);
    setOffsetY(0);
    setCutoutMode('none');
    setCustomKeyHex(null);
    setStyleEffect('none');
    setEnhancePhoto(false);
    setLowQualityState(null);
    setShowGrid(false);
    setExportStatus('');
    if (is3D) return;

    const resolvedSlots = { ...initialSlots };
    for (const [slot, url] of Object.entries(found.slotUrls) as Array<[ExpressionSlotId, string | undefined]>) {
      if (!url || url.startsWith('data:')) continue;
      try {
        const resp = await fetch(url);
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        resolvedSlots[slot] = await fileToDataUrl(await resp.blob());
      } catch {
        // The embedded artwork remains available when the overlay disconnects.
      }
    }
    if (contentVersionRef.current === requestId && !builtInModifiedRef.current) {
      setSlotUrls(resolvedSlots);
    }
  };

  useEffect(() => {
    if (!bridgeRef.current?.isEmbedded) {
      document.documentElement.setAttribute('data-theme', theme);
    }
  }, [theme]);

  useEffect(() => {
    const bridge = bridgeRef.current;
    if (!bridge) return;
    void bridge.init({
      onThemeChange: (t) => setTheme(t),
      onDaemonStatus: (st) => {
        setOverlayBridgeReady(st.overlayConnected);
        if (st.overlayConnected) {
          void bridge.fetchRegistrySkins().then((remote) => {
            if (remote.length === 0) return;
            const remoteById = new Map(remote.map((r) => [r.id, r]));
            const upgradedRegistry: GallerySkinItem[] = REGISTRY_GALLERY_ITEMS.map((item) => {
              const r = remoteById.get(item.id);
              if (!r) return item;
              return {
                ...item,
                displayName: r.displayName || item.displayName,
                description: r.description || item.description,
                author: r.author || item.author,
                license: r.license || item.license,
                theme: r.theme || item.theme,
                renderMode: r.renderMode ?? item.renderMode,
                displayRenderMode: r.renderMode ?? item.renderMode,
                slotUrls: { default: r.previewUrl },
              };
            });
            const knownIds = new Set(INITIAL_GALLERY_ITEMS.map((i) => i.id));
            const extras: GallerySkinItem[] = remote
              .filter((r) => !knownIds.has(r.id))
              .map((r) => ({
                id: r.id,
                displayName: r.displayName,
                description: r.description,
                author: r.author || 'petpet',
                license: r.license || 'CC0-1.0',
                theme: r.theme || '其他主题',
                renderMode: r.renderMode ?? 'smooth',
                displayRenderMode: r.renderMode ?? 'smooth',
                is3D: false,
                intensity: (r.renderMode ?? 'smooth') === 'pixel' ? 'bouncy' : 'normal',
                showBadges: true,
                previewUrl: r.previewUrl,
                slotUrls: { default: r.previewUrl },
              }));
            setGalleryItems([...TRUE_3D_GALLERY_ITEMS, ...upgradedRegistry, ...extras]);

            const activeId = selectedTemplateIdRef.current;
            if (activeId !== 'custom' && !builtInModifiedRef.current && !isTrue3DPetId(activeId)) {
              const activeRemote = remoteById.get(activeId);
              if (activeRemote?.previewUrl) {
                void fetch(activeRemote.previewUrl)
                  .then((resp) => (resp.ok ? resp.blob() : Promise.reject(new Error('fetch failed'))))
                  .then((blob) => fileToDataUrl(blob))
                  .then((hdUrl) => {
                    if (selectedTemplateIdRef.current === activeId && !builtInModifiedRef.current) {
                      setSlotUrls((prev) => ({ ...prev, default: hdUrl }));
                    }
                  })
                  .catch(() => {
                    // Keep embedded 96x96 thumbnail fallback
                  });
              }
            }
          });
        }
      },
      onPreload: (payload) => {
        let activeLoc = localeRef.current;
        if (payload.lang) {
          activeLoc = resolvePetLocale(payload.lang);
          setLocale(activeLoc);
          persistStudioLocale(activeLoc);
        }
        if (payload.templateId && !payload.preloadedImage) {
          setLeftTab('gallery');
          void applyTemplate(payload.templateId, activeLoc);
        }
        if (payload.preloadedImage) {
          selectionVersionRef.current += 1;
          contentVersionRef.current += 1;
          setSelectedTemplateId('custom');
          setBuiltInModified(true);
          setLeftTab('custom');
          setUploadMode('1-image');
          setSlotUrls({ default: payload.preloadedImage });
          setRawSlotUrls({ default: payload.preloadedImage });
          setAiRefUrl(payload.preloadedImage);
          setCutoutMode('chroma');
          setStyleEffect('none');
          if (payload.id) setId(payload.id);
          if (payload.displayName) {
            setDisplayName(payload.displayName);
            setAiSkinName(payload.displayName);
          }
        } else {
          if (payload.id) setId(payload.id);
          if (payload.displayName) setDisplayName(payload.displayName);
        }
      },
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    const chroma: ChromaKeyOptions = {
      enabled: cutoutMode === 'chroma',
      tolerance: chromaTolerance,
      feather: 18,
      keyColor: customKeyHex ? hexToRgb(customKeyHex) : undefined,
    };

    async function rebuildBitmaps() {
      const next: Partial<Record<ExpressionSlotId, ProcessedSlotBitmap>> = {};
      for (const slot of ['default', 'running', 'waiting', 'done', 'failed'] as ExpressionSlotId[]) {
        const url = slotUrls[slot];
        if (!url) continue;
        try {
          const img = await loadImageElement(url);
          if (cancelled) return;
          if (slot === 'default' && selectedTemplateId === 'custom') {
            const rawSrcUrl = rawSlotUrls.default ?? url;
            const rawImg = rawSrcUrl === url ? img : await loadImageElement(rawSrcUrl).catch(() => img);
            if (cancelled) return;
            const probe = document.createElement('canvas');
            const pw = Math.min(256, Math.max(1, rawImg.naturalWidth || rawImg.width));
            const ph = Math.min(256, Math.max(1, rawImg.naturalHeight || rawImg.height));
            probe.width = pw;
            probe.height = ph;
            const pctx = probe.getContext('2d');
            if (pctx) {
              pctx.drawImage(rawImg, 0, 0, pw, ph);
              const q = analyzePhotoQuality(pctx.getImageData(0, 0, pw, ph).data, pw, ph, localeRef.current);
              setLowQualityState(
                q.isLowResOrDimPhoto
                  ? { code: q.reasonCode, width: q.width, height: q.height, rawReason: q.reason }
                  : null,
              );
            }
          }
          next[slot] = processSourceBitmap(img, chroma, autoTrim, {
            effect: styleEffect,
            pixelGrid,
            stickerRadius: 7,
            enhancePhoto,
            pixelWhiteRim: true,
          });
        } catch {
          // Ignore invalid individual slot image
        }
      }
      if (!cancelled) {
        setBitmaps(next);
      }
    }

    void rebuildBitmaps();
    return () => {
      cancelled = true;
    };
  }, [slotUrls, rawSlotUrls, selectedTemplateId, cutoutMode, chromaTolerance, customKeyHex, autoTrim, styleEffect, pixelGrid, enhancePhoto]);

  const bakeConfig: BakeConfig = useMemo(
    () => ({
      id,
      displayName,
      description,
      author,
      license,
      spriteVersion,
      renderMode: styleEffect === 'pixelize' ? 'pixel' : renderMode,
      intensity,
      showBadges,
      scale,
      offsetY,
      gazeAnchor: { x: 0.5, y: 0.45 },
    }),
    [id, displayName, description, author, license, spriteVersion, renderMode, intensity, showBadges, scale, offsetY, styleEffect],
  );

  const dims = getSheetDimensions(spriteVersion);
  const manifestCheck = useMemo(
    () =>
      validateOpenPetsManifest(
        {
          id,
          displayName,
          description,
          spritesheetPath: 'spritesheet.webp',
          spriteVersionNumber: spriteVersion,
          gazeAnchor: { x: 0.5, y: 0.45 },
        },
        { width: dims.width, height: dims.height },
      ),
    [id, displayName, description, spriteVersion, dims.width, dims.height],
  );

  const rowSpecs = getRowSpecs(spriteVersion);

  const activeBubble = useMemo(() => {
    const tpl = STARTER_TEMPLATES.find((t) => t.manifest.id === selectedTemplateId);
    const reactions = tpl?.manifest.reactions;
    if (!reactions) return undefined;

    let slotKey: 'running' | 'waiting' | 'done' | 'failed' | null = null;
    if (activeRow === 'running' || activeRow === 'running-right' || activeRow === 'running-left') {
      slotKey = 'running';
    } else if (activeRow === 'waiting') {
      slotKey = 'waiting';
    } else if (activeRow === 'jumping' || activeRow === 'waving') {
      slotKey = 'done';
    } else if (activeRow === 'failed') {
      slotKey = 'failed';
    }
    if (!slotKey) return undefined;

    const rawBubble = reactions[slotKey]?.bubble;
    if (!rawBubble) return undefined;
    const hasCjk = /[\u4e00-\u9fff]/.test(rawBubble);
    if (locale !== 'zh-CN' && hasCjk) {
      return translateReactionBubble(slotKey, locale);
    }
    return rawBubble;
  }, [selectedTemplateId, activeRow, locale]);

  const applyUploadedDataUrl = (slot: ExpressionSlotId, dataUrl: string, suggestedName?: string) => {
    const curMsg = STUDIO_MESSAGES[localeRef.current];
    const wasStarter = selectedTemplateIdRef.current !== 'custom';
    contentVersionRef.current += 1;
    selectedTemplateIdRef.current = 'custom';
    setSelectedTemplateId('custom');
    setBuiltInModified(true);
    setLeftTab('custom');
    if (slot === 'default') {
      setAiRefUrl(dataUrl);
      setEnhancePhoto(true);
    }
    if (wasStarter) {
      setSlotUrls({ [slot]: dataUrl });
      setRawSlotUrls({ [slot]: dataUrl });
      const cleanTitle = sanitizeDisplayNameFromFilename(suggestedName, curMsg.defaultCustomPetName);
      setId(makeSlugId(cleanTitle));
      setDisplayName(cleanTitle);
      setAiSkinName(cleanTitle);
      setDescription(curMsg.customSkinDescription);
      setAuthor('user');
      setLicense('Private');
    } else {
      setSlotUrls((prev) => ({ ...prev, [slot]: dataUrl }));
      setRawSlotUrls((prev) => ({ ...prev, [slot]: dataUrl }));
    }
  };

  const readAndApplyImage = async (slot: ExpressionSlotId, image: Blob, suggestedName?: string) => {
    contentVersionRef.current += 1;
    const selectionVersion = selectionVersionRef.current;
    const readVersion = (imageReadVersionsRef.current[slot] ?? 0) + 1;
    imageReadVersionsRef.current[slot] = readVersion;
    const isCurrent = () => selectionVersionRef.current === selectionVersion && imageReadVersionsRef.current[slot] === readVersion;
    try {
      const url = await fileToDataUrl(image);
      if (!isCurrent()) return false;
      applyUploadedDataUrl(slot, url, suggestedName);
      return true;
    } catch (error) {
      if (isCurrent()) {
        setExportStatus(formatStudioTemplate(STUDIO_MESSAGES[localeRef.current].statusImageLoadFailed, {
          error: error instanceof Error ? error.message : String(error),
        }));
      }
      return false;
    }
  };

  const handleSlotFile = async (slot: ExpressionSlotId, file: File) => {
    if (!file.type.startsWith('image/')) {
      setExportStatus(formatStudioTemplate(msg.statusUnsupportedFile, { file: file.name }));
      return;
    }
    return readAndApplyImage(slot, file, slot === 'default' ? file.name.replace(/\.[^.]+$/, '') : undefined);
  };

  const handleHeroFile = async (file: File) => {
    if (file.name.toLowerCase().endsWith('.zip')) {
      await handleImportZipFile(file);
      return;
    }
    if (await handleSlotFile('default', file)) {
      setUploadMode('1-image');
      setExportStatus(formatStudioTemplate(msg.statusImageLoaded, { file: file.name }));
    }
  };

  const handleHeroDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setHeroDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleHeroFile(file);
  };

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const tag = (document.activeElement as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const items = e.clipboardData?.items;
      if (!items) return;
      const curMsg = STUDIO_MESSAGES[localeRef.current];
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (!blob) continue;
          e.preventDefault();
          void readAndApplyImage('default', blob, curMsg.clipboardPetName).then((applied) => {
            if (!applied) return;
            setUploadMode('1-image');
            setExportStatus(curMsg.statusPastedImage);
          });
          return;
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [selectedTemplateId]);

  const handlePasteButtonClick = async () => {
    const version = ++contentVersionRef.current;
    try {
      if (navigator.clipboard && 'read' in navigator.clipboard) {
        const items = await navigator.clipboard.read();
        if (contentVersionRef.current !== version) return;
        for (const item of items) {
          const imgType = item.types.find((t) => t.startsWith('image/'));
          if (imgType) {
            const blob = await item.getType(imgType);
            if (contentVersionRef.current !== version) return;
            if (!await readAndApplyImage('default', blob, msg.clipboardPetName)) return;
            setUploadMode('1-image');
            setExportStatus(msg.statusClipboardRead);
            return;
          }
        }
        setExportStatus(msg.statusClipboardEmpty);
      } else {
        setExportStatus(msg.statusPressPasteShortcut);
      }
    } catch {
      if (contentVersionRef.current === version) setExportStatus(msg.statusPressPasteShortcut);
    }
  };

  const handleCutoutModeChange = async (mode: CutoutMode) => {
    if (mode === cutoutMode) return;
    const version = ++contentVersionRef.current;
    setBuiltInModified(true);
    if (mode === 'none') {
      setCutoutMode('none');
      if (Object.keys(rawSlotUrls).length > 0) {
        setSlotUrls((prev) => ({ ...prev, ...rawSlotUrls }));
      }
      return;
    }

    if (mode === 'chroma') {
      if (Object.keys(rawSlotUrls).length > 0) {
        setSlotUrls((prev) => ({ ...prev, ...rawSlotUrls }));
      }
      setCutoutMode('chroma');
      return;
    }

    // AI Foreground Cutout mode (supports both MCP tool and loopback PetPetOverlay bridge)
    const sourceUrls = { ...slotUrls, ...rawSlotUrls };
    if (!sourceUrls.default) {
      setCutoutMode('chroma');
      return;
    }

    const probe = await bridgeRef.current?.probeLocalDaemon();
    if (contentVersionRef.current !== version) return;
    if (probe) setOverlayBridgeReady(probe.overlayConnected);
    const canRunAi = Boolean(bridgeRef.current?.canSaveToDisk() || bridgeRef.current?.canUseOverlayBridge());

    if (!canRunAi) {
      setCutoutMode('chroma');
      setExportStatus(msg.statusAiBridgeUnavailable);
      return;
    }

    setBusy(true);
    setCutoutMode('ai');
    setExportStatus(msg.statusAiCuttingOut);
    try {
      const updated: Partial<Record<ExpressionSlotId, string>> = {};
      for (const slot of ['default', 'running', 'waiting', 'done', 'failed'] as ExpressionSlotId[]) {
        const raw = sourceUrls[slot];
        if (!raw) continue;
        const cutout = await bridgeRef.current?.aiCutoutImage(raw);
        if (contentVersionRef.current !== version) return;
        if (cutout) {
          updated[slot] = cutout;
        }
      }
      if (updated.default) {
        setSlotUrls((prev) => ({ ...prev, ...updated }));
        setExportStatus(msg.statusAiCutoutDone);
      } else {
        setCutoutMode('chroma');
        setExportStatus(msg.statusAiNoForeground);
      }
    } catch (err) {
      if (contentVersionRef.current !== version) return;
      setCutoutMode('chroma');
      setExportStatus(
        formatStudioTemplate(msg.statusAiCutoutFallback, {
          error: err instanceof Error ? err.message : String(err),
        }),
      );
    } finally {
      setBusy(false);
    }
  };

  const handleStyleEffectChange = (eff: SkinStyleEffect) => {
    setBuiltInModified(true);
    setStyleEffect(eff);
    if (eff === 'pixelize') {
      setRenderMode('pixel');
    } else if (selectedTemplateId === 'custom') {
      setRenderMode('smooth');
    }
  };

  const handleEyeDropper = async () => {
    const WinAny = window as unknown as { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } };
    if (!WinAny.EyeDropper) return;
    try {
      const picker = new WinAny.EyeDropper();
      const res = await picker.open();
      if (res?.sRGBHex) {
        setCutoutMode('chroma');
        setCustomKeyHex(res.sRGBHex);
      }
    } catch {
      // Canceled
    }
  };

  const handleImportZipFile = async (file: File) => {
    selectionVersionRef.current += 1;
    const version = ++contentVersionRef.current;
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (contentVersionRef.current !== version) return;
      const entries = unzipPackEntries(bytes);
      const manifestKey = Object.keys(entries).find((k) => k === 'pet.json' || k.endsWith('/pet.json'));
      if (!manifestKey) {
        setExportStatus(msg.statusZipMissingManifest);
        return;
      }
      const prefix = manifestKey.slice(0, manifestKey.length - 'pet.json'.length);
      const manifest = JSON.parse(new TextDecoder().decode(entries[manifestKey])) as Record<string, unknown>;

      const applyMetadata = () => {
        if (typeof manifest.id === 'string') setId(manifest.id.toLowerCase());
        if (typeof manifest.displayName === 'string') setDisplayName(manifest.displayName);
        if (typeof manifest.description === 'string') setDescription(manifest.description);
        if (manifest.renderMode === 'pixel' || manifest.renderMode === 'smooth') {
          setRenderMode(manifest.renderMode);
        }
      };

      const states = manifest.states as Record<string, string> | undefined;
      if (states && typeof states.default === 'string') {
        const nextSlots: Partial<Record<ExpressionSlotId, string>> = {};
        for (const slot of ['default', 'running', 'waiting', 'done', 'failed'] as ExpressionSlotId[]) {
          const rel = states[slot];
          if (!rel) continue;
          const fullKey = entries[prefix + rel] ? prefix + rel : rel;
          const raw = entries[fullKey];
          if (raw) nextSlots[slot] = bytesToDataUrl(raw, rel);
        }
        if (contentVersionRef.current !== version) return;
        applyMetadata();
        selectionVersionRef.current += 1;
        contentVersionRef.current += 1;
        setBuiltInModified(true);
        setSelectedTemplateId('custom');
        setLeftTab('custom');
        setUploadMode(Object.keys(nextSlots).length > 1 ? '5-expression' : '1-image');
        setSlotUrls(nextSlots);
        setRawSlotUrls(nextSlots);
        setCutoutMode('none');
        setCustomKeyHex(null);
        setStyleEffect('none');
        setExportStatus(
          formatStudioTemplate(msg.statusZipImportedPack, {
            name: String(manifest.displayName ?? manifest.id ?? file.name),
          }),
        );
        return;
      }

      if (typeof manifest.spritesheetPath === 'string') {
        const sheetName = manifest.spritesheetPath;
        const raw = entries[prefix + sheetName] ?? entries[sheetName];
        if (!raw) {
          setExportStatus(formatStudioTemplate(msg.statusZipMissingSheet, { sheet: sheetName }));
          return;
        }
        const sheetUrl = bytesToDataUrl(raw, sheetName);
        const nextSlots: Partial<Record<ExpressionSlotId, string>> = {
          default: await extractCellDataUrl(sheetUrl, 0),
          running: await extractCellDataUrl(sheetUrl, 7),
          waiting: await extractCellDataUrl(sheetUrl, 6),
          done: await extractCellDataUrl(sheetUrl, 4),
          failed: await extractCellDataUrl(sheetUrl, 5),
        };
        if (contentVersionRef.current !== version) return;
        applyMetadata();
        selectionVersionRef.current += 1;
        contentVersionRef.current += 1;
        setBuiltInModified(true);
        setSelectedTemplateId('custom');
        setLeftTab('custom');
        setUploadMode('5-expression');
        setSlotUrls(nextSlots);
        setRawSlotUrls(nextSlots);
        setCutoutMode('none');
        setCustomKeyHex(null);
        setStyleEffect('none');
        setExportStatus(
          formatStudioTemplate(msg.statusZipImportedOpenPets, {
            name: String(manifest.displayName ?? file.name),
          }),
        );
      }
    } catch (err) {
      if (contentVersionRef.current !== version) return;
      setExportStatus(
        formatStudioTemplate(msg.statusZipImportFailed, {
          error: err instanceof Error ? err.message : String(err),
        }),
      );
    }
  };

  const handleClearSlot = (slot: ExpressionSlotId) => {
    contentVersionRef.current += 1;
    imageReadVersionsRef.current[slot] = (imageReadVersionsRef.current[slot] ?? 0) + 1;
    setBuiltInModified(true);
    setSlotUrls((prev) => {
      const copy = { ...prev };
      delete copy[slot];
      return copy;
    });
    setRawSlotUrls((prev) => {
      const copy = { ...prev };
      delete copy[slot];
      return copy;
    });
  };

  const activeTrue3DId: True3DPetId | null = isTrue3DPetId(selectedTemplateId)
    ? selectedTemplateId
    : null;

  const canSelectExistingSkin = Boolean(activeTrue3DId) || (selectedTemplateId !== 'custom' && !builtInModified);

  const handleCopyAgyPrompt = async () => {
    const prompt = formatStudioTemplate(msg.agySwitchPrompt, { name: displayName, id: selectedTemplateId });
    try {
      await navigator.clipboard.writeText(prompt);
      setExportStatus(msg.statusAgyPromptCopied);
    } catch {
      setExportStatus(formatStudioTemplate(msg.statusCopyPromptFailed, { prompt }));
    }
  };

  const handleCopyInstallCommand = async (osLabel: 'macOS' | 'Windows', cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setExportStatus(formatStudioTemplate(msg.statusInstallCmdCopied, { os: osLabel }));
    } catch {
      setExportStatus(cmd);
    }
  };

  const handleApplyToDesktopPet = async () => {
    if (!canSelectExistingSkin && !bitmaps.default) return;
    setBusy(true);
    const finalName = displayName || msg.fallbackCustomPetName;
    const isUnmodifiedBuiltIn = canSelectExistingSkin;

    try {
      if (isUnmodifiedBuiltIn && bridgeRef.current) {
        setExportStatus(formatStudioTemplate(msg.statusSelectingBuiltIn, { name: finalName }));
        const selRes = await bridgeRef.current.selectBuiltInSkin(selectedTemplateId, locale);
        if (selRes.ok) {
          setOverlayBridgeReady(true);
          setExportStatus(formatStudioTemplate(msg.statusSelectedBuiltIn, { name: finalName }));
          return;
        }
        if (selRes.offline) {
          setOverlayBridgeReady(false);
          setExportStatus(formatStudioTemplate(msg.statusBuiltInOfflinePrompt, { name: finalName }));
          return;
        }
        setExportStatus(selRes.notFound ? msg.statusBuiltInNotAvailable
          : formatStudioTemplate(msg.statusApplyFailed, { error: selRes.error || msg.statusApplyUnconfirmed }));
        return;
      }

      if (!bitmaps.default) return;
      setExportStatus(msg.statusApplyingToDesktop);
      const probe = await bridgeRef.current?.probeLocalDaemon();
      if (probe) setOverlayBridgeReady(probe.overlayConnected);
      const canDirectApply = Boolean(bridgeRef.current?.canSaveToDisk() || bridgeRef.current?.canUseOverlayBridge());

      if (canDirectApply && bridgeRef.current) {
        const slotsPayload: Record<string, string> = {};
        for (const slot of ['default', 'running', 'waiting', 'done', 'failed'] as ExpressionSlotId[]) {
          const bmp = bitmaps[slot];
          if (bmp) {
            slotsPayload[slot] = bmp.canvas.toDataURL('image/png');
          }
        }
        const res = await bridgeRef.current.applyLocalSkin({
          id: id || makeSlugId(finalName),
          displayName: finalName,
          renderMode: bakeConfig.renderMode,
          slots: slotsPayload,
        });
        if (!res?.skinId) throw new Error(msg.statusApplyUnconfirmed);
        setExportStatus(formatStudioTemplate(msg.statusAppliedToDesktop, { name: finalName }));
      } else if (selectedTemplateId !== 'custom') {
        setExportStatus(msg.statusOfflineEdits);
      } else {
        const res = await bakeSimpleSourcePackage(bitmaps, bakeConfig);
        const filename = `${id}-local-skin.zip`;
        downloadBlob(res.zipBytes, filename);
        setExportStatus(formatStudioTemplate(msg.statusOverlayOfflineDownloaded, { file: filename }));
      }
    } catch (err) {
      setExportStatus(
        formatStudioTemplate(msg.statusApplyFailed, {
          error: err instanceof Error ? err.message : String(err),
        }),
      );
    } finally {
      setBusy(false);
    }
  };

  const buildAiHatchPromptText = (): string => {
    const presetMeta = aiStylePresets.find((p) => p.id === aiStylePreset) ?? aiStylePresets[0];
    const targetName = aiSkinName.trim() || msg.defaultCustomPetName;
    const targetId = makeSlugId(targetName);
    const renderFlag = aiStylePreset === 'chibi-sticker' || aiStylePreset === 'geek-buddy' ? 'smooth' : 'pixel';
    const lines = [
      msg.promptHeader,
      formatStudioTemplate(msg.promptNameLine, { name: targetName, id: targetId }),
      formatStudioTemplate(msg.promptStyleLine, { styleTitle: presetMeta.title, styleId: presetMeta.id }),
      aiFiveStates ? msg.promptCountFive : msg.promptCountSingle,
      msg.promptCompositionLine,
    ];
    if (aiRefUrl) {
      lines.push(msg.promptRefPhotoLine);
    }
    if (aiPrompt.trim()) {
      lines.push(formatStudioTemplate(msg.promptExtraReqLine, { prompt: aiPrompt.trim() }));
    }
    lines.push(
      formatStudioTemplate(msg.promptInstallCmdLine, {
        id: targetId,
        name: targetName,
        render: renderFlag,
      }),
    );
    return lines.join('\n');
  };

  const handleTriggerAiHatch = async () => {
    if (!aiPrompt.trim() && !aiRefUrl) {
      setExportStatus(msg.statusAiNeedInput);
      return;
    }
    setBusy(true);
    setExportStatus(msg.statusAiSubmitting);
    try {
      const res = await bridgeRef.current?.triggerAiHatch({
        prompt: aiPrompt.trim(),
        stylePreset: aiStylePreset,
        skinName: aiSkinName.trim() || msg.defaultCustomPetName,
        fiveStates: aiFiveStates,
        referenceImageDataUrl: aiRefUrl ?? undefined,
        lang: locale,
      });
      if (res?.started) {
        setExportStatus(msg.statusAiStarted);
      } else {
        const textToCopy = res?.copiedPrompt || buildAiHatchPromptText();
        await navigator.clipboard?.writeText(textToCopy).catch(() => {});
        setExportStatus(res ? msg.statusAiOfflineCopied : msg.statusAiPromptCopiedShort);
      }
    } catch (err) {
      setExportStatus(
        formatStudioTemplate(msg.statusAiSubmitFailed, {
          error: err instanceof Error ? err.message : String(err),
        }),
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCopyAiPrompt = async () => {
    const txt = buildAiHatchPromptText();
    try {
      await navigator.clipboard.writeText(txt);
      setExportStatus(msg.statusAiPromptCopiedManual);
    } catch {
      setExportStatus(txt);
    }
  };

  const handleExportOpenPets = async () => {
    if (!bitmaps.default || !manifestCheck.valid) return;
    setBusy(true);
    setExportStatus(msg.statusBakingOpenPets);
    try {
      const res = await bakeOpenPetsPackage(bitmaps, bakeConfig);
      const filename = `${id}-openpets-v${spriteVersion}.zip`;
      const format = spriteVersion === 2 ? 'openpets-v2' : 'openpets-v1';

      if (bridgeRef.current?.canSaveToDisk()) {
        const saved = await bridgeRef.current.savePetPack({
          id,
          format,
          zipBase64: uint8ToBase64(res.zipBytes),
          manifest: res.manifest,
        });
        setExportStatus(
          formatStudioTemplate(msg.statusExportedSavedToDisk, {
            width: dims.width,
            height: dims.height,
            sheet: res.manifest.spritesheetPath,
            path: saved?.savedZipPath ?? filename,
          }),
        );
      } else {
        downloadBlob(res.zipBytes, filename);
        setExportStatus(
          formatStudioTemplate(msg.statusDownloadedOpenPets, {
            file: filename,
            width: dims.width,
            height: dims.height,
            kb: (res.zipBytes.byteLength / 1024).toFixed(1),
          }),
        );
      }
    } catch (err) {
      setExportStatus(
        formatStudioTemplate(msg.statusExportFailed, {
          error: err instanceof Error ? err.message : String(err),
        }),
      );
    } finally {
      setBusy(false);
    }
  };

  const handleExportSimple = async () => {
    if (!bitmaps.default || !manifestCheck.valid) return;
    setBusy(true);
    setExportStatus(msg.statusPackingSimple);
    try {
      const res = await bakeSimpleSourcePackage(bitmaps, bakeConfig, {
        running: { bubble: translateReactionBubble('running', locale) },
        waiting: { bubble: translateReactionBubble('waiting', locale) },
        done: { bubble: translateReactionBubble('done', locale) },
        failed: { bubble: translateReactionBubble('failed', locale) },
      });
      const filename = `${id}-simple-source.zip`;
      if (bridgeRef.current?.canSaveToDisk()) {
        const saved = await bridgeRef.current.savePetPack({
          id,
          format: 'simple',
          zipBase64: uint8ToBase64(res.zipBytes),
          manifest: res.manifest,
        });
        setExportStatus(
          formatStudioTemplate(msg.statusSavedSimpleToDisk, {
            path: saved?.savedZipPath ?? filename,
          }),
        );
      } else {
        downloadBlob(res.zipBytes, filename);
        setExportStatus(formatStudioTemplate(msg.statusDownloadedSimple, { file: filename }));
      }
    } catch (err) {
      setExportStatus(
        formatStudioTemplate(msg.statusExportFailed, {
          error: err instanceof Error ? err.message : String(err),
        }),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="studio-shell"
      onDragOver={(e) => {
        e.preventDefault();
        setHeroDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setHeroDragging(false);
      }}
      onDrop={handleHeroDrop}
    >
      {heroDragging && <div className="drop-overlay">{msg.dropOverlay}</div>}

      <input
        ref={heroFileRef}
        type="file"
        accept="image/*,.zip,application/zip"
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleHeroFile(file);
          e.target.value = '';
        }}
      />
      <input
        ref={zipInputRef}
        type="file"
        accept=".zip,application/zip"
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleImportZipFile(file);
          e.target.value = '';
        }}
      />

      <header className="studio-header">
        <div className="brand-wrap">
          <img className="brand-logo" src={PETPET_LOGO_DATA_URL} alt="PetPet Logo" width={36} height={36} />
          <div>
            <div className="brand-title">PetPet Studio</div>
            <div className="brand-sub">
              {formatStudioTemplate(msg.brandSubtitle, { count: galleryItems.length })}
            </div>
          </div>
        </div>
        <div className="header-actions">
          <span className={`conn-pill ${overlayBridgeReady ? 'connected' : ''}`}>
            <span className="conn-dot" />
            {overlayBridgeReady ? msg.connectedOverlay : msg.standaloneMode}
          </span>
          <div className="lang-switch" role="group" aria-label={msg.languageGroupAria}>
            {STUDIO_LANGUAGE_OPTIONS.map((opt) => (
              <button
                key={opt.locale}
                type="button"
                className={`lang-switch-btn ${locale === opt.locale ? 'active' : ''}`}
                aria-label={opt.ariaLabel}
                aria-pressed={locale === opt.locale}
                onClick={() => handleChangeLocale(opt.locale)}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {!bridgeRef.current?.isEmbedded && (
            <button
              type="button"
              className="btn"
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
            >
              {theme === 'light' ? msg.switchToDark : msg.switchToLight}
            </button>
          )}
        </div>
      </header>

      <main className="studio-main">
        {/* Left Column */}
        <section className="panel">
          <div className="tab-bar">
            <button
              type="button"
              className={`tab-btn ${leftTab === 'gallery' ? 'active' : ''}`}
              onClick={() => setLeftTab('gallery')}
            >
              <IconGridSvg />
              {formatStudioTemplate(msg.tabGallery, { count: galleryItems.length })}
            </button>
            <button
              type="button"
              className={`tab-btn ${leftTab === 'ai' ? 'active' : ''}`}
              onClick={() => setLeftTab('ai')}
            >
              <IconSparkSvg />
              {msg.tabAi}
            </button>
            <button
              type="button"
              className={`tab-btn ${leftTab === 'custom' ? 'active' : ''}`}
              onClick={() => setLeftTab('custom')}
            >
              <IconImageSvg />
              {msg.tabCustom}
            </button>
          </div>

          {leftTab === 'ai' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="ref-box">
                <input
                  ref={aiRefFileRef}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      void fileToDataUrl(f).then((u) => {
                        setAiRefUrl(u);
                        const clean = sanitizeDisplayNameFromFilename(
                          f.name.replace(/\.[^.]+$/, ''),
                          msg.defaultCustomPetName,
                        );
                        if (DEFAULT_CUSTOM_PET_NAMES.has(aiSkinName)) setAiSkinName(clean);
                      });
                    }
                    e.target.value = '';
                  }}
                />
                {aiRefUrl ? (
                  <>
                    <img src={aiRefUrl} alt={msg.refAttachedAlt} className="ref-thumb" />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 12, fontWeight: 700 }}>{msg.refAttachedTitle}</div>
                      <div style={{ fontSize: 10.5, color: 'var(--txt-2)' }}>{msg.refAttachedSub}</div>
                    </div>
                    <button type="button" className="chip-btn" onClick={() => setAiRefUrl(null)}>
                      {msg.refClearBtn}
                    </button>
                  </>
                ) : (
                  <>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 12, fontWeight: 700 }}>{msg.refOptionalTitle}</div>
                      <div style={{ fontSize: 10.5, color: 'var(--txt-2)' }}>{msg.refOptionalSub}</div>
                    </div>
                    <button type="button" className="chip-btn" onClick={() => aiRefFileRef.current?.click()}>
                      {msg.refChooseBtn}
                    </button>
                  </>
                )}
              </div>

              <div>
                <h2 className="section-title">{msg.aiStep1Style}</h2>
                <div className="preset-grid">
                  {aiStylePresets.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      className={`preset-card ${aiStylePreset === preset.id ? 'active' : ''}`}
                      onClick={() => setAiStylePreset(preset.id)}
                    >
                      <span className="preset-title">{preset.title}</span>
                      <span className="preset-desc">{preset.desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <label>{msg.aiStep2Name}</label>
                <input
                  className="input"
                  value={aiSkinName}
                  placeholder={msg.aiNamePlaceholder}
                  onChange={(e) => setAiSkinName(e.target.value)}
                />
              </div>

              <div className="field">
                <label>{msg.aiStep3Prompt}</label>
                <textarea
                  className="input"
                  rows={2}
                  value={aiPrompt}
                  placeholder={msg.aiPromptPlaceholder}
                  onChange={(e) => setAiPrompt(e.target.value)}
                />
              </div>

              <div className="inspiration-row">
                {aiInspirationChips.map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    className="chip-btn"
                    style={{ fontSize: 11, padding: '4px 8px' }}
                    onClick={() => {
                      setAiPrompt(idea);
                      setAiSkinName(idea.slice(0, 18));
                    }}
                  >
                    + {idea}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className={`chip-btn ${!aiFiveStates ? 'active' : ''}`}
                  style={{ flex: 1 }}
                  onClick={() => setAiFiveStates(false)}
                >
                  {msg.aiSingleFastBtn}
                </button>
                <button
                  type="button"
                  className={`chip-btn ${aiFiveStates ? 'active' : ''}`}
                  style={{ flex: 1 }}
                  onClick={() => setAiFiveStates(true)}
                >
                  {msg.aiFiveStatesBtn}
                </button>
              </div>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-ai"
                  style={{ flex: 1 }}
                  disabled={busy}
                  onClick={() => void handleTriggerAiHatch()}
                >
                  <IconSparkSvg />
                  {overlayBridgeReady ? msg.aiGenerateAndApplyBtn : msg.aiGenerateBtn}
                </button>
                <button type="button" className="btn" onClick={() => void handleCopyAiPrompt()}>
                  {msg.aiCopyPromptBtn}
                </button>
              </div>
            </div>
          ) : leftTab === 'gallery' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="theme-pills">
                {themeFilters.map((t) => {
                  const label = t === ALL_THEME_FILTER ? sharedUi.allThemes : translateSkinTheme(t, locale);
                  return (
                    <button
                      key={t}
                      type="button"
                      className={`chip-btn ${selectedThemeFilter === t ? 'active' : ''}`}
                      onClick={() => setSelectedThemeFilter(t)}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              <div className="gallery-grid">
                {filteredTemplates.map((tpl) => {
                  const isPixel = tpl.renderMode === 'pixel';
                  const localizedName = translateSkinName(tpl.id, locale, tpl.displayName);
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      data-skin-id={tpl.id}
                      aria-label={localizedName}
                      aria-pressed={selectedTemplateId === tpl.id}
                      className={`skin-card ${selectedTemplateId === tpl.id ? 'active' : ''}`}
                      onClick={() => void applyTemplate(tpl.id, locale)}
                      title={tpl.description}
                    >
                      {tpl.is3D ? (
                        <span className="true3d-tag">{msg.true3dTag}</span>
                      ) : (
                        isPixel && <span className="pixel-tag">{msg.pixelTag}</span>
                      )}
                      <img src={templateThumbMap[tpl.id]} alt={localizedName} crossOrigin="anonymous" />
                      <span className="skin-card-name">{localizedName}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {activeTrue3DId && <div className="status-note">{msg.true3dCustomNotice}</div>}
              <div
                className={`hero-dropzone ${heroDragging ? 'dragging' : ''}`}
                onClick={() => heroFileRef.current?.click()}
              >
                <div className="hero-title">{msg.heroDropTitle}</div>
                <div className="hero-sub">{msg.heroDropSub}</div>
                <div className="hero-actions" onClick={(e) => e.stopPropagation()}>
                  <button type="button" className="chip-btn active" onClick={() => heroFileRef.current?.click()}>
                    {msg.heroChooseImage}
                  </button>
                  <button type="button" className="chip-btn" onClick={() => void handlePasteButtonClick()}>
                    {msg.heroPasteClipboard}
                  </button>
                  <button type="button" className="chip-btn" onClick={() => zipInputRef.current?.click()}>
                    {msg.heroImportZip}
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className={`chip-btn ${uploadMode === '1-image' ? 'active' : ''}`}
                  style={{ flex: 1 }}
                  onClick={() => setUploadMode('1-image')}
                >
                  {msg.mode1Image}
                </button>
                <button
                  type="button"
                  className={`chip-btn ${uploadMode === '5-expression' ? 'active' : ''}`}
                  style={{ flex: 1 }}
                  onClick={() => setUploadMode('5-expression')}
                >
                  {msg.mode5Expression}
                </button>
              </div>

              <UploadSlots
                mode={uploadMode}
                locale={locale}
                slotUrls={slotUrls}
                onUploadSlot={(slot, file) => void handleSlotFile(slot, file)}
                onClearSlot={handleClearSlot}
              />

              {lowQualityReasonText && (
                <div className="rescue-banner">
                  <div>
                    <strong>{msg.rescueTitle}</strong>
                    {formatStudioTemplate(msg.rescueBody, { reason: lowQualityReasonText })}
                  </div>
                  <button
                    type="button"
                    className="btn btn-ai"
                    style={{ padding: '6px 10px', fontSize: 12 }}
                    onClick={() => {
                      if (rawSlotUrls.default ?? slotUrls.default) {
                        setAiRefUrl(rawSlotUrls.default ?? slotUrls.default ?? null);
                      }
                      if (displayName && selectedTemplateId === 'custom') {
                        setAiSkinName(displayName);
                      }
                      if (!aiPrompt.trim()) {
                        setAiPrompt(msg.rescueDefaultPrompt);
                      }
                      setLeftTab('ai');
                    }}
                  >
                    {msg.rescueButton}
                  </button>
                </div>
              )}

              <div>
                <h2 className="section-title">{msg.cutoutSectionTitle}</h2>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    disabled={busy}
                    className={`chip-btn ${cutoutMode === 'ai' ? 'active' : ''}`}
                    style={{ flex: 1 }}
                    onClick={() => void handleCutoutModeChange('ai')}
                  >
                    {msg.cutoutAiBtn}
                  </button>
                  <button
                    type="button"
                    className={`chip-btn ${cutoutMode === 'chroma' ? 'active' : ''}`}
                    style={{ flex: 1 }}
                    onClick={() => void handleCutoutModeChange('chroma')}
                  >
                    {msg.cutoutChromaBtn}
                  </button>
                  <button
                    type="button"
                    className={`chip-btn ${cutoutMode === 'none' ? 'active' : ''}`}
                    style={{ flex: 1 }}
                    onClick={() => void handleCutoutModeChange('none')}
                  >
                    {msg.cutoutNoneBtn}
                  </button>
                </div>
              </div>

              {cutoutMode === 'chroma' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div className="toggle-row">
                    <span>{msg.chromaPickColorLabel}</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <input
                        type="color"
                        value={customKeyHex ?? '#ffffff'}
                        onChange={(e) => setCustomKeyHex(e.target.value)}
                      />
                      {'EyeDropper' in window && (
                        <button type="button" className="chip-btn" onClick={() => void handleEyeDropper()}>
                          {msg.chromaEyedropperBtn}
                        </button>
                      )}
                      {customKeyHex !== null && (
                        <button type="button" className="chip-btn" onClick={() => setCustomKeyHex(null)}>
                          {msg.chromaAutoCornerBtn}
                        </button>
                      )}
                    </div>
                  </div>
                  <label className="toggle-row">
                    <span>{formatStudioTemplate(msg.chromaToleranceLabel, { value: chromaTolerance })}</span>
                    <input
                      type="range"
                      min={10}
                      max={90}
                      value={chromaTolerance}
                      onChange={(e) => setChromaTolerance(Number(e.target.value))}
                    />
                  </label>
                </div>
              )}

              <div>
                <h2 className="section-title">{msg.filterSectionTitle}</h2>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className={`chip-btn ${styleEffect === 'none' ? 'active' : ''}`}
                    style={{ flex: 1 }}
                    onClick={() => handleStyleEffectChange('none')}
                  >
                    {msg.filterOriginalBtn}
                  </button>
                  <button
                    type="button"
                    className={`chip-btn ${styleEffect === 'sticker' ? 'active' : ''}`}
                    style={{ flex: 1 }}
                    onClick={() => handleStyleEffectChange('sticker')}
                  >
                    {msg.filterStickerBtn}
                  </button>
                  <button
                    type="button"
                    className={`chip-btn ${styleEffect === 'pixelize' ? 'active' : ''}`}
                    style={{ flex: 1 }}
                    onClick={() => handleStyleEffectChange('pixelize')}
                  >
                    {msg.filterPixelBtn}
                  </button>
                </div>
              </div>

              {styleEffect === 'pixelize' && (
                <label className="toggle-row">
                  <span>{formatStudioTemplate(msg.pixelGridLabel, { value: pixelGrid })}</span>
                  <input
                    type="range"
                    min={24}
                    max={64}
                    step={4}
                    value={pixelGrid}
                    onChange={(e) => setPixelGrid(Number(e.target.value))}
                  />
                </label>
              )}

              <div className="field">
                <label>{msg.petNameLabel}</label>
                <input
                  className="input"
                  value={displayName}
                  onChange={(e) => {
                    const v = e.target.value;
                    setBuiltInModified(true);
                    setDisplayName(v);
                    if (selectedTemplateId === 'custom') setId(makeSlugId(v));
                  }}
                />
              </div>

              <label className="toggle-row">
                <span>{formatStudioTemplate(msg.scaleLabel, { percent: Math.round(scale * 100) })}</span>
                <input
                  type="range"
                  min={0.55}
                  max={1.15}
                  step={0.05}
                  value={scale}
                  onChange={(e) => {
                    setBuiltInModified(true);
                    setScale(Number(e.target.value));
                  }}
                />
              </label>

              <details className="dev-drawer">
                <summary>
                  <span>{msg.advancedDrawerTitle}</span>
                  <span>▾</span>
                </summary>
                <div className="dev-drawer-body">
                  <div className="field">
                    <label>{msg.slugIdLabel}</label>
                    <input
                      className="input"
                      value={id}
                      onChange={(e) => {
                        setBuiltInModified(true);
                        setId(e.target.value.toLowerCase());
                      }}
                    />
                  </div>
                  <label className="toggle-row">
                    <span>{msg.autoTrimLabel}</span>
                    <input
                      type="checkbox"
                      checked={autoTrim}
                      onChange={(e) => {
                        setBuiltInModified(true);
                        setAutoTrim(e.target.checked);
                      }}
                    />
                  </label>
                  <label className="toggle-row">
                    <span>{msg.enhancePhotoLabel}</span>
                    <input
                      type="checkbox"
                      checked={enhancePhoto}
                      onChange={(e) => {
                        setBuiltInModified(true);
                        setEnhancePhoto(e.target.checked);
                      }}
                    />
                  </label>
                  <label className="toggle-row">
                    <span>{msg.showBadgesLabel}</span>
                    <input
                      type="checkbox"
                      checked={showBadges}
                      onChange={(e) => {
                        setBuiltInModified(true);
                        setShowBadges(e.target.checked);
                      }}
                    />
                  </label>
                  <label className="toggle-row">
                    <span>{formatStudioTemplate(msg.offsetYLabel, { value: offsetY })}</span>
                    <input
                      type="range"
                      min={-24}
                      max={18}
                      step={2}
                      value={offsetY}
                      onChange={(e) => {
                        setBuiltInModified(true);
                        setOffsetY(Number(e.target.value));
                      }}
                    />
                  </label>
                  <div className="field-grid">
                    <div className="field">
                      <label>{msg.motionIntensityLabel}</label>
                      <select
                        className="select"
                        value={intensity}
                        onChange={(e) => {
                          setBuiltInModified(true);
                          setIntensity(e.target.value as MotionIntensity);
                        }}
                      >
                        <option value="subtle">{translateMotionIntensity('subtle', locale)}</option>
                        <option value="normal">{translateMotionIntensity('normal', locale)}</option>
                        <option value="bouncy">{translateMotionIntensity('bouncy', locale)}</option>
                      </select>
                    </div>
                    <div className="field">
                      <label>{msg.renderModeLabel}</label>
                      <select
                        className="select"
                        value={bakeConfig.renderMode}
                        onChange={(e) => {
                          setBuiltInModified(true);
                          setRenderMode(e.target.value as 'pixel' | 'smooth');
                        }}
                      >
                        <option value="smooth">{sharedUi.renderSmooth}</option>
                        <option value="pixel">{sharedUi.renderPixel}</option>
                      </select>
                    </div>
                  </div>
                </div>
              </details>
            </div>
          )}
        </section>

        {/* Right Preview & Apply Column */}
        <section className="panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <h2 className="section-title" style={{ margin: 0, fontSize: 13.5 }}>
              {formatStudioTemplate(msg.previewHeaderTitle, { name: displayName })}
            </h2>
          </div>

          {!showGrid ? (
            <>
              <PetStage
                bitmaps={bitmaps}
                activeRow={activeRow}
                config={bakeConfig}
                locale={locale}
                bubbleText={activeBubble}
                backdrop={backdrop}
                onBackdropChange={setBackdrop}
                true3DId={activeTrue3DId}
              />
              <div>
                <h2 className="section-title">{msg.moodSectionTitle}</h2>
                <div className="action-pills">
                  {consumerMoods.map((m) => (
                    <button
                      key={m.row}
                      type="button"
                      className={`chip-btn ${activeRow === m.row ? 'active' : ''}`}
                      onClick={() => setActiveRow(m.row)}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              <label className="toggle-row">
                <span>
                  {formatStudioTemplate(msg.gridOverlayToggleLabel, {
                    width: CELL_WIDTH,
                    height: CELL_HEIGHT,
                  })}
                </span>
                <input
                  type="checkbox"
                  checked={showGridOverlay}
                  onChange={(e) => setShowGridOverlay(e.target.checked)}
                />
              </label>
              <GridInspector
                bitmaps={bitmaps}
                config={bakeConfig}
                locale={locale}
                showGridOverlay={showGridOverlay}
              />
            </>
          )}

          <div className="cta-row">
            {canSelectExistingSkin && (
              <button type="button" className="btn" onClick={() => void handleCopyAgyPrompt()}>
                {msg.copyAgyPromptBtn}
              </button>
            )}
            <button
              type="button"
              className="btn btn-success primary-apply-btn"
              disabled={busy || (!canSelectExistingSkin && !bitmaps.default)}
              onClick={() => void handleApplyToDesktopPet()}
            >
              <IconSparkleSendSvg />
              {msg.applyToDesktopBtn}
            </button>
            <button
              type="button"
              className="btn"
              disabled={busy || Boolean(activeTrue3DId) || !bitmaps.default || !manifestCheck.valid}
              onClick={() => void handleExportSimple()}
              title={msg.exportShareZipTooltip}
            >
              {msg.exportShareZipBtn}
            </button>
          </div>

          {!manifestCheck.valid && (
            <div style={{ color: 'var(--danger)', fontSize: 12 }}>
              {formatStudioTemplate(msg.validationFailedPrefix, {
                errors: manifestCheck.errors.join('; '),
              })}
            </div>
          )}
          {exportStatus && <div className="status-note">{exportStatus}</div>}

          {!overlayBridgeReady && (
            <div className="offline-helper-banner">
              <strong>{msg.offlineInstallBannerTitle}</strong>
              <span>{msg.offlineInstallBannerBody}</span>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="chip-btn"
                  onClick={() => void handleCopyInstallCommand('macOS', INSTALL_CMD_MAC)}
                >
                  {msg.offlineInstallCopyMac}
                </button>
                <button
                  type="button"
                  className="chip-btn"
                  onClick={() => void handleCopyInstallCommand('Windows', INSTALL_CMD_WIN)}
                >
                  {msg.offlineInstallCopyWin}
                </button>
              </div>
            </div>
          )}

          <details className="dev-drawer">
            <summary>
              <span>
                {formatStudioTemplate(msg.debugExportDrawerTitle, {
                  version: spriteVersion,
                  width: dims.width,
                  height: dims.height,
                })}
              </span>
              <span>▾</span>
            </summary>
            <div className="dev-drawer-body">
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={`chip-btn ${!showGrid ? 'active' : ''}`}
                  onClick={() => setShowGrid(false)}
                >
                  {msg.singleStageViewBtn}
                </button>
                <button
                  type="button"
                  className={`chip-btn ${showGrid ? 'active' : ''}`}
                  onClick={() => setShowGrid(true)}
                >
                  {formatStudioTemplate(msg.gridInspectorViewBtn, {
                    width: dims.width,
                    height: dims.height,
                  })}
                </button>
              </div>

              <div>
                <h2 className="section-title">
                  {formatStudioTemplate(msg.allActionRowsTitle, { maxRow: rowSpecs.length - 1 })}
                </h2>
                <div className="action-pills">
                  {rowSpecs.map((spec) => (
                    <button
                      key={spec.id}
                      type="button"
                      className={`chip-btn ${activeRow === spec.id ? 'active' : ''}`}
                      onClick={() => setActiveRow(spec.id)}
                    >
                      R{spec.row} {translateActionRow(spec.id, locale)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="export-bar" style={{ paddingTop: 4 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>{msg.exportFormatLabel}</label>
                  <select
                    className="select"
                    style={{ width: 'auto' }}
                    value={spriteVersion}
                    onChange={(e) => {
                      const v = Number(e.target.value) as SpriteVersion;
                      setSpriteVersion(v);
                      if (v === 1 && (activeRow === 'look-1' || activeRow === 'look-2')) {
                        setActiveRow('idle');
                      }
                    }}
                  >
                    <option value={2}>OpenPets / Codex v2 (8×11)</option>
                    <option value={1}>OpenPets / Codex v1 (8×9)</option>
                  </select>
                </div>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={busy || !bitmaps.default || !manifestCheck.valid}
                    onClick={() => void handleExportOpenPets()}
                  >
                    {msg.exportOpenPetsBtn}
                  </button>
                </div>
              </div>
            </div>
          </details>
        </section>
      </main>
    </div>
  );
}
