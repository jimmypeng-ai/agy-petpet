import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import {
  CELL_HEIGHT,
  CELL_WIDTH,
  STARTER_TEMPLATES,
  analyzePhotoQuality,
  bakeOpenPetsPackage,
  bakeSimpleSourcePackage,
  getRowSpecs,
  getSheetDimensions,
  getTemplateDataUrls,
  loadImageElement,
  processSourceBitmap,
  unzipPackEntries,
  validateOpenPetsManifest,
  type BakeConfig,
  type ChromaKeyOptions,
  type ExpressionSlotId,
  type MotionIntensity,
  type PetActionRowId,
  type ProcessedSlotBitmap,
  type SkinStyleEffect,
  type SpriteVersion,
} from '@petpet/engine';
import { GridInspector } from './components/GridInspector';
import { PetStage, type StageBackdrop } from './components/PetStage';
import { UploadSlots } from './components/UploadSlots';
import { StudioBridge } from './mcpBridge';
import { PETPET_LOGO_DATA_URL } from './assets/logoDataUrl';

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

function sanitizeDisplayNameFromFilename(raw?: string): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '我的专属萌宠';
  const looksLikeHash = trimmed.length >= 18 && /^[a-f0-9_-]+$/i.test(trimmed);
  return looksLikeHash ? '我的专属萌宠' : trimmed;
}

const DEFAULT_TEMPLATE = STARTER_TEMPLATES[0]; // ember-sprite

interface GallerySkinItem {
  id: string;
  displayName: string;
  description: string;
  author: string;
  license: string;
  theme: string;
  renderMode: 'pixel' | 'smooth';
  intensity: MotionIntensity;
  showBadges: boolean;
  previewUrl: string;
  slotUrls: Partial<Record<ExpressionSlotId, string>>;
}

const INITIAL_GALLERY_ITEMS: GallerySkinItem[] = STARTER_TEMPLATES.map((tpl) => {
  const urls = getTemplateDataUrls(tpl);
  return {
    id: tpl.manifest.id,
    displayName: tpl.manifest.displayName,
    description: tpl.manifest.description,
    author: tpl.manifest.author,
    license: tpl.manifest.license,
    theme: tpl.manifest.theme ?? '其他主题',
    renderMode: tpl.manifest.renderMode ?? 'smooth',
    intensity: tpl.manifest.intensity ?? 'normal',
    showBadges: tpl.manifest.showBadges ?? true,
    previewUrl: urls.default ?? '',
    slotUrls: urls,
  };
});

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

const CONSUMER_MOODS: Array<{ row: PetActionRowId; label: string }> = [
  { row: 'idle', label: '待机' },
  { row: 'running', label: '干活中' },
  { row: 'review', label: '思考中' },
  { row: 'jumping', label: '开心庆祝' },
  { row: 'failed', label: '报错委屈' },
];

const AI_STYLE_PRESETS = [
  { id: 'pixel-game', title: '👾 16-bit 亮色像素', desc: '二头身大眼高光，最耐看易传播' },
  { id: 'chibi-sticker', title: '🧸 Q版潮玩白边贴纸', desc: '圆润立体厚涂，清晰白边贴纸风' },
  { id: 'tamago-lcd', title: '📟 复古电子宠点阵', desc: '大颗粒掌机像素，极简萌感造型' },
  { id: 'geek-buddy', title: '🎧 极客桌面搭子', desc: '戴耳机/键帽/咖啡杯程序员主题' },
] as const;

const AI_INSPIRATION_CHIPS = [
  '揣手手灰虎斑小猫',
  '戴墨镜喝冰美式的柴犬',
  '抱竹子打瞌睡的小熊猫',
  '披风闪电像素小幼龙',
] as const;

type LeftTab = 'ai' | 'gallery' | 'custom';
type CutoutMode = 'none' | 'ai' | 'chroma';

export function App() {
  const bridgeRef = useRef<StudioBridge | null>(null);
  if (!bridgeRef.current) {
    bridgeRef.current = new StudioBridge();
  }

  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [leftTab, setLeftTab] = useState<LeftTab>('gallery');
  const [galleryItems, setGalleryItems] = useState<GallerySkinItem[]>(INITIAL_GALLERY_ITEMS);
  const [selectedThemeFilter, setSelectedThemeFilter] = useState<string>('全部');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(DEFAULT_TEMPLATE.manifest.id);
  const [uploadMode, setUploadMode] = useState<'1-image' | '5-expression'>('1-image');
  const [slotUrls, setSlotUrls] = useState<Partial<Record<ExpressionSlotId, string>>>(() =>
    getTemplateDataUrls(DEFAULT_TEMPLATE),
  );
  const [rawSlotUrls, setRawSlotUrls] = useState<Partial<Record<ExpressionSlotId, string>>>({});
  const [bitmaps, setBitmaps] = useState<Partial<Record<ExpressionSlotId, ProcessedSlotBitmap>>>({});

  const [id, setId] = useState(DEFAULT_TEMPLATE.manifest.id);
  const [displayName, setDisplayName] = useState(DEFAULT_TEMPLATE.manifest.displayName);
  const [description, setDescription] = useState(DEFAULT_TEMPLATE.manifest.description);
  const [author, setAuthor] = useState('community');
  const [license, setLicense] = useState('CC0-1.0');
  const [spriteVersion, setSpriteVersion] = useState<SpriteVersion>(2);
  const [renderMode, setRenderMode] = useState<'pixel' | 'smooth'>(DEFAULT_TEMPLATE.manifest.renderMode ?? 'pixel');
  const [intensity, setIntensity] = useState<MotionIntensity>(DEFAULT_TEMPLATE.manifest.intensity ?? 'bouncy');
  const [showBadges, setShowBadges] = useState(true);
  const [scale, setScale] = useState(1.0);
  const [offsetY, setOffsetY] = useState(0);

  const [cutoutMode, setCutoutMode] = useState<CutoutMode>('none');
  const [chromaTolerance, setChromaTolerance] = useState(36);
  const [customKeyHex, setCustomKeyHex] = useState<string | null>(null);
  const [styleEffect, setStyleEffect] = useState<SkinStyleEffect>('none');
  const [pixelGrid, setPixelGrid] = useState(44);
  const [autoTrim, setAutoTrim] = useState(true);
  const [enhancePhoto, setEnhancePhoto] = useState(false);
  const [lowQualityReason, setLowQualityReason] = useState<string | null>(null);

  const [aiStylePreset, setAiStylePreset] = useState<string>('pixel-game');
  const [aiPrompt, setAiPrompt] = useState<string>('');
  const [aiSkinName, setAiSkinName] = useState<string>('我的专属萌宠');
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

  const themeFilters = useMemo(() => {
    const seen = new Set<string>(['全部']);
    for (const item of galleryItems) {
      if (item.theme) seen.add(item.theme);
    }
    return Array.from(seen);
  }, [galleryItems]);

  const filteredTemplates = useMemo(() => {
    if (selectedThemeFilter === '全部') return galleryItems;
    return galleryItems.filter((t) => t.theme === selectedThemeFilter);
  }, [galleryItems, selectedThemeFilter]);

  const templateThumbMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const tpl of galleryItems) {
      map[tpl.id] = tpl.previewUrl;
    }
    return map;
  }, [galleryItems]);

  const applyTemplate = async (tplId: string) => {
    const found =
      galleryItems.find((t) => t.id === tplId) ??
      INITIAL_GALLERY_ITEMS.find((t) => t.id === tplId);
    if (!found) return;

    const resolvedSlots: Partial<Record<ExpressionSlotId, string>> = {};
    for (const [slot, url] of Object.entries(found.slotUrls) as Array<[ExpressionSlotId, string | undefined]>) {
      if (!url) continue;
      if (url.startsWith('data:')) {
        resolvedSlots[slot] = url;
      } else {
        try {
          const resp = await fetch(url);
          const blob = await resp.blob();
          resolvedSlots[slot] = await fileToDataUrl(blob);
        } catch {
          resolvedSlots[slot] = url;
        }
      }
    }

    setSelectedTemplateId(found.id);
    setSlotUrls(resolvedSlots);
    setRawSlotUrls({});
    setUploadMode(Object.keys(resolvedSlots).length > 1 ? '5-expression' : '1-image');
    setId(found.id);
    setDisplayName(found.displayName);
    setDescription(found.description);
    setAuthor(found.author);
    setLicense(found.license);
    setRenderMode(found.renderMode);
    setIntensity(found.intensity);
    setShowBadges(found.showBadges);
    setCutoutMode('none');
    setCustomKeyHex(null);
    setStyleEffect('none');
    setEnhancePhoto(false);
    setLowQualityReason(null);
    setExportStatus('');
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
            setGalleryItems(
              remote.map((r) => ({
                id: r.id,
                displayName: r.displayName,
                description: r.description,
                author: r.author || 'petpet',
                license: r.license || 'CC0-1.0',
                theme: r.theme || '精选皮肤',
                renderMode: r.renderMode ?? 'smooth',
                intensity: (r.renderMode ?? 'smooth') === 'pixel' ? 'bouncy' : 'normal',
                showBadges: true,
                previewUrl: r.previewUrl,
                slotUrls: { default: r.previewUrl },
              })),
            );
          });
        }
      },
      onPreload: (payload) => {
        if (payload.templateId && !payload.preloadedImage) {
          void applyTemplate(payload.templateId);
        }
        if (payload.preloadedImage) {
          setSelectedTemplateId('custom');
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
              const q = analyzePhotoQuality(pctx.getImageData(0, 0, pw, ph).data, pw, ph);
              setLowQualityReason(q.isLowResOrDimPhoto ? (q.reason ?? '实拍原图偏暗/像素偏低') : null);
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
    if (activeRow === 'running' || activeRow === 'running-right' || activeRow === 'running-left') {
      return reactions.running?.bubble;
    }
    if (activeRow === 'waiting') return reactions.waiting?.bubble;
    if (activeRow === 'jumping' || activeRow === 'waving') return reactions.done?.bubble;
    if (activeRow === 'failed') return reactions.failed?.bubble;
    return undefined;
  }, [selectedTemplateId, activeRow]);

  const applyUploadedDataUrl = (slot: ExpressionSlotId, dataUrl: string, suggestedName?: string) => {
    const wasStarter = selectedTemplateId !== 'custom';
    setSelectedTemplateId('custom');
    setLeftTab('custom');
    if (slot === 'default') {
      setAiRefUrl(dataUrl);
      setEnhancePhoto(true);
    }
    if (wasStarter) {
      setSlotUrls({ [slot]: dataUrl });
      setRawSlotUrls({ [slot]: dataUrl });
      const cleanTitle = sanitizeDisplayNameFromFilename(suggestedName);
      setId(makeSlugId(cleanTitle));
      setDisplayName(cleanTitle);
      setAiSkinName(cleanTitle);
      setDescription('由用户上传图片定制的私有桌面宠物皮肤');
      setAuthor('user');
      setLicense('Private');
    } else {
      setSlotUrls((prev) => ({ ...prev, [slot]: dataUrl }));
      setRawSlotUrls((prev) => ({ ...prev, [slot]: dataUrl }));
    }
  };

  const handleHeroFile = async (file: File) => {
    if (file.name.toLowerCase().endsWith('.zip')) {
      await handleImportZipFile(file);
      return;
    }
    if (!file.type.startsWith('image/')) {
      setExportStatus(`不支持的文件类型：${file.name}`);
      return;
    }
    const url = await fileToDataUrl(file);
    const baseName = file.name.replace(/\.[^.]+$/, '');
    applyUploadedDataUrl('default', url, baseName);
    setUploadMode('1-image');
    setExportStatus(`已载入「${file.name}」，可选择 AI 抠主体 / 纯色去底 / 贴纸 / 像素化后一键换装`);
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
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (!blob) continue;
          e.preventDefault();
          void fileToDataUrl(blob).then((url) => {
            applyUploadedDataUrl('default', url, '剪贴板宠物');
            setUploadMode('1-image');
            setExportStatus('已从剪贴板粘贴图片，可选择 AI 抠图或贴纸效果');
          });
          return;
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [selectedTemplateId]);

  const handlePasteButtonClick = async () => {
    try {
      if (navigator.clipboard && 'read' in navigator.clipboard) {
        const items = await navigator.clipboard.read();
        for (const item of items) {
          const imgType = item.types.find((t) => t.startsWith('image/'));
          if (imgType) {
            const blob = await item.getType(imgType);
            const url = await fileToDataUrl(blob);
            applyUploadedDataUrl('default', url, '剪贴板宠物');
            setUploadMode('1-image');
            setExportStatus('已读取剪贴板图片到定制工作台');
            return;
          }
        }
        setExportStatus('剪贴板里没有图片，也可直接按 ⌘V 粘贴');
      } else {
        setExportStatus('请直接按 ⌘V 粘贴剪贴板图片');
      }
    } catch {
      setExportStatus('请直接按 ⌘V 粘贴剪贴板图片');
    }
  };

  const handleCutoutModeChange = async (mode: CutoutMode) => {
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
    if (probe) setOverlayBridgeReady(probe.overlayConnected);
    const canRunAi = Boolean(bridgeRef.current?.canSaveToDisk() || bridgeRef.current?.canUseOverlayBridge());

    if (!canRunAi) {
      setCutoutMode('chroma');
      setExportStatus('未检测到本地 PetPet 桌面助手或 MCP 通道，已切换纯色去底；启动桌宠后即可在浏览器直连系统 Vision AI 抠图');
      return;
    }

    setBusy(true);
    setCutoutMode('ai');
    setExportStatus('正在用本地 Vision AI 自动抠取角色/宠物主体…');
    try {
      const updated: Partial<Record<ExpressionSlotId, string>> = {};
      for (const slot of ['default', 'running', 'waiting', 'done', 'failed'] as ExpressionSlotId[]) {
        const raw = sourceUrls[slot];
        if (!raw) continue;
        const cutout = await bridgeRef.current?.aiCutoutImage(raw);
        if (cutout) {
          updated[slot] = cutout;
        }
      }
      if (updated.default) {
        setSlotUrls((prev) => ({ ...prev, ...updated }));
        setExportStatus('AI 抠主体完成！可搭配「Q版白边贴纸」或「一键转像素宠」后直接换到桌面');
      } else {
        setCutoutMode('chroma');
        setExportStatus('未识别到明确前景主体，已切换纯色去底');
      }
    } catch (err) {
      setCutoutMode('chroma');
      setExportStatus(`AI 抠图回退纯色去底: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleStyleEffectChange = (eff: SkinStyleEffect) => {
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
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const entries = unzipPackEntries(bytes);
      const manifestKey = Object.keys(entries).find((k) => k === 'pet.json' || k.endsWith('/pet.json'));
      if (!manifestKey) {
        setExportStatus('导入失败：ZIP 包内缺少 pet.json');
        return;
      }
      const prefix = manifestKey.slice(0, manifestKey.length - 'pet.json'.length);
      const manifest = JSON.parse(new TextDecoder().decode(entries[manifestKey])) as Record<string, unknown>;

      if (typeof manifest.id === 'string') setId(manifest.id.toLowerCase());
      if (typeof manifest.displayName === 'string') setDisplayName(manifest.displayName);
      if (typeof manifest.description === 'string') setDescription(manifest.description);
      if (manifest.renderMode === 'pixel' || manifest.renderMode === 'smooth') {
        setRenderMode(manifest.renderMode);
      }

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
        setSelectedTemplateId('custom');
        setLeftTab('custom');
        setUploadMode(Object.keys(nextSlots).length > 1 ? '5-expression' : '1-image');
        setSlotUrls(nextSlots);
        setRawSlotUrls(nextSlots);
        setCutoutMode('none');
        setCustomKeyHex(null);
        setStyleEffect('none');
        setExportStatus(`已导入皮肤包 ${String(manifest.displayName ?? manifest.id ?? file.name)}`);
        return;
      }

      if (typeof manifest.spritesheetPath === 'string') {
        const sheetName = manifest.spritesheetPath;
        const raw = entries[prefix + sheetName] ?? entries[sheetName];
        if (!raw) {
          setExportStatus(`导入失败：未找到精灵图 ${sheetName}`);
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
        setSelectedTemplateId('custom');
        setLeftTab('custom');
        setUploadMode('5-expression');
        setSlotUrls(nextSlots);
        setRawSlotUrls(nextSlots);
        setCutoutMode('none');
        setCustomKeyHex(null);
        setStyleEffect('none');
        setExportStatus(`已从 OpenPets 精灵图导入：${String(manifest.displayName ?? file.name)}`);
      }
    } catch (err) {
      setExportStatus(`导入 ZIP 失败: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleClearSlot = (slot: ExpressionSlotId) => {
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

  const handleApplyToDesktopPet = async () => {
    if (!bitmaps.default) return;
    setBusy(true);
    setExportStatus('正在保存到本机私有库并切换桌面宠物…');
    try {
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
          id: id || makeSlugId(displayName),
          displayName: displayName || '定制宠物',
          renderMode: bakeConfig.renderMode,
          slots: slotsPayload,
        });
        void res;
        setExportStatus(`已为桌面换上「${displayName}」！可随时在桌面「宠物控制中心」切换。`);
      } else {
        const res = await bakeSimpleSourcePackage(bitmaps, bakeConfig);
        const filename = `${id}-local-skin.zip`;
        downloadBlob(res.zipBytes, filename);
        setExportStatus(`未检测到桌面端运行，已下载 ${filename}；也可先打开 PetPetOverlay 后再一键换装`);
      }
    } catch (err) {
      setExportStatus(`应用失败: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const buildAiHatchPromptText = (): string => {
    const presetMeta = AI_STYLE_PRESETS.find((p) => p.id === aiStylePreset) ?? AI_STYLE_PRESETS[0];
    const targetName = aiSkinName.trim() || '我的专属萌宠';
    const targetId = makeSlugId(targetName);
    const renderFlag = aiStylePreset === 'chibi-sticker' || aiStylePreset === 'geek-buddy' ? 'smooth' : 'pixel';
    const lines = [
      `请使用 hatch-pet Skill（~/.gemini/config/plugins/petpet/skills/hatch-pet/SKILL.md）为我定制桌面宠物皮肤：`,
      `- 名称：${targetName}（id: ${targetId}）`,
      `- 画风：${presetMeta.title}（${presetMeta.id}）`,
      `- 数量：${aiFiveStates ? '全套 5 态表情（default/running/waiting/done/failed）' : '单张主图极速模式'}`,
      `- 构图：纯平 #FFFFFF 白色背景，二头身 Q 版正面居中，四周留 18% 白边，无阴影无文字`,
    ];
    if (aiRefUrl) {
      lines.push(`- 附带我的参考宠物图片（先看图提取物种/毛色/花纹/神态，再按可爱 Q 版画风重绘提亮，不直接糊缩原图）`);
    }
    if (aiPrompt.trim()) {
      lines.push(`- 补充要求：${aiPrompt.trim()}`);
    }
    lines.push(
      `完成后请执行 node "$HOME/.gemini/config/plugins/petpet/bin/petpet-install-skin.mjs" --id "${targetId}" --name "${targetName}" --render ${renderFlag} --cutout auto --sticker --default <生成图路径> 自动去底安装并热切桌面宠物。`,
    );
    return lines.join('\n');
  };

  const handleTriggerAiHatch = async () => {
    if (!aiPrompt.trim() && !aiRefUrl) {
      setExportStatus('请先输入一句宠物描述，或上传一张参考图');
      return;
    }
    setBusy(true);
    setExportStatus('正在提交 AI 萌化定制任务到 AGY…');
    try {
      const res = await bridgeRef.current?.triggerAiHatch({
        prompt: aiPrompt.trim(),
        stylePreset: aiStylePreset,
        skinName: aiSkinName.trim() || '我的专属萌宠',
        fiveStates: aiFiveStates,
        referenceImageDataUrl: aiRefUrl ?? undefined,
      });
      if (res?.started) {
        setExportStatus('已发送给 AGY 后台绘制！完成后桌面宠物将自动热切换并导出分享包。');
      } else {
        const textToCopy = res?.copiedPrompt || buildAiHatchPromptText();
        await navigator.clipboard?.writeText(textToCopy).catch(() => {});
        setExportStatus(
          res
            ? 'AGY 暂未建立实时连接，已自动复制标准孵宠提示词到剪贴板，去 AGY 粘贴发送即可'
            : '已复制 hatch-pet 提示词到剪贴板，去 AGY 粘贴发送即可自动生宠并换装',
        );
      }
    } catch (err) {
      setExportStatus(`AI 生宠提交失败: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleCopyAiPrompt = async () => {
    const txt = buildAiHatchPromptText();
    try {
      await navigator.clipboard.writeText(txt);
      setExportStatus('已复制标准孵宠提示词！如带着图片去 AGY，一并拖入参考图发给 AI 即可');
    } catch {
      setExportStatus(txt);
    }
  };

  const handleExportOpenPets = async () => {
    if (!bitmaps.default || !manifestCheck.valid) return;
    setBusy(true);
    setExportStatus('正在烘焙精灵图并打包...');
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
          `已导出 ${dims.width}×${dims.height} (${res.manifest.spritesheetPath}) 并保存至 ${saved?.savedZipPath ?? filename}`,
        );
      } else {
        downloadBlob(res.zipBytes, filename);
        setExportStatus(
          `已下载 ${filename}（${dims.width}×${dims.height}，共 ${(res.zipBytes.byteLength / 1024).toFixed(1)} KB）`,
        );
      }
    } catch (err) {
      setExportStatus(`导出失败: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleExportSimple = async () => {
    if (!bitmaps.default || !manifestCheck.valid) return;
    setBusy(true);
    setExportStatus('正在打包 Simple 源码包...');
    try {
      const res = await bakeSimpleSourcePackage(bitmaps, bakeConfig, {
        running: { bubble: '正在干活...' },
        waiting: { bubble: '等待确认中' },
        done: { bubble: '搞定！' },
        failed: { bubble: '出错啦' },
      });
      const filename = `${id}-simple-source.zip`;
      if (bridgeRef.current?.canSaveToDisk()) {
        const saved = await bridgeRef.current.savePetPack({
          id,
          format: 'simple',
          zipBase64: uint8ToBase64(res.zipBytes),
          manifest: res.manifest,
        });
        setExportStatus(`已保存 Simple 源码包至 ${saved?.savedZipPath ?? filename}`);
      } else {
        downloadBlob(res.zipBytes, filename);
        setExportStatus(`已下载 ${filename}`);
      }
    } catch (err) {
      setExportStatus(`导出失败: ${err instanceof Error ? err.message : String(err)}`);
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
      {heroDragging && (
        <div className="drop-overlay">松开鼠标即可导入图片或 .zip 宠物包</div>
      )}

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
            <div className="brand-sub">{galleryItems.length} 款原创桌宠 · 传图或一句话定制你的桌面搭子</div>
          </div>
        </div>
        <div className="header-actions">
          <span className={`conn-pill ${overlayBridgeReady ? 'connected' : ''}`}>
            <span className="conn-dot" />
            {overlayBridgeReady ? '已连接桌面宠物' : '独立预览模式'}
          </span>
          {!bridgeRef.current?.isEmbedded && (
            <button
              type="button"
              className="btn"
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
            >
              {theme === 'light' ? '深色模式' : '浅色模式'}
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
              宠物库 ({galleryItems.length})
            </button>
            <button
              type="button"
              className={`tab-btn ${leftTab === 'ai' ? 'active' : ''}`}
              onClick={() => setLeftTab('ai')}
            >
              <IconSparkSvg />
              AI 捏宠
            </button>
            <button
              type="button"
              className={`tab-btn ${leftTab === 'custom' ? 'active' : ''}`}
              onClick={() => setLeftTab('custom')}
            >
              <IconImageSvg />
              传图定制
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
                        const clean = sanitizeDisplayNameFromFilename(f.name.replace(/\.[^.]+$/, ''));
                        if (aiSkinName === '我的专属萌宠') setAiSkinName(clean);
                      });
                    }
                    e.target.value = '';
                  }}
                />
                {aiRefUrl ? (
                  <>
                    <img src={aiRefUrl} alt="参考图" className="ref-thumb" />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 12, fontWeight: 700 }}>已挂载参考照（看图萌化重绘）</div>
                      <div style={{ fontSize: 10.5, color: 'var(--txt-2)' }}>AI 将提取毛色花纹重绘成高颜值 Q 版</div>
                    </div>
                    <button type="button" className="chip-btn" onClick={() => setAiRefUrl(null)}>
                      清除
                    </button>
                  </>
                ) : (
                  <>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 12, fontWeight: 700 }}>参考照片（可选 · 实拍重绘）</div>
                      <div style={{ fontSize: 10.5, color: 'var(--txt-2)' }}>不传图也能直接用一句话从零生成</div>
                    </div>
                    <button type="button" className="chip-btn" onClick={() => aiRefFileRef.current?.click()}>
                      选参考图…
                    </button>
                  </>
                )}
              </div>

              <div>
                <h2 className="section-title">1. 选一种出片画风</h2>
                <div className="preset-grid">
                  {AI_STYLE_PRESETS.map((preset) => (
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
                <label>2. 给它起个名字</label>
                <input
                  className="input"
                  value={aiSkinName}
                  placeholder="例如：揣手虎斑像素喵"
                  onChange={(e) => setAiSkinName(e.target.value)}
                />
              </div>

              <div className="field">
                <label>3. 一句话描述特征或动作</label>
                <textarea
                  className="input"
                  rows={2}
                  value={aiPrompt}
                  placeholder="例如：把我家灰虎斑猫重画成大眼 16-bit 像素猫，保留额头 M 纹和揣手蹲姿"
                  onChange={(e) => setAiPrompt(e.target.value)}
                />
              </div>

              <div className="inspiration-row">
                {AI_INSPIRATION_CHIPS.map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    className="chip-btn"
                    style={{ fontSize: 11, padding: '4px 8px' }}
                    onClick={() => {
                      setAiPrompt(idea);
                      setAiSkinName(idea.slice(0, 10));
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
                  单图极速 (约15秒)
                </button>
                <button
                  type="button"
                  className={`chip-btn ${aiFiveStates ? 'active' : ''}`}
                  style={{ flex: 1 }}
                  onClick={() => setAiFiveStates(true)}
                >
                  全套 5 态表情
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
                  一键生成{overlayBridgeReady ? '并换上桌面' : ''}
                </button>
                <button type="button" className="btn" onClick={() => void handleCopyAiPrompt()}>
                  复制提示词
                </button>
              </div>
            </div>
          ) : leftTab === 'gallery' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="theme-pills">
                {themeFilters.map((t) => (
                  <button
                    key={t}
                    type="button"
                    className={`chip-btn ${selectedThemeFilter === t ? 'active' : ''}`}
                    onClick={() => setSelectedThemeFilter(t)}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <div className="gallery-grid">
                {filteredTemplates.map((tpl) => {
                  const isPixel = tpl.renderMode === 'pixel';
                  return (
                    <div
                      key={tpl.id}
                      className={`skin-card ${selectedTemplateId === tpl.id ? 'active' : ''}`}
                      onClick={() => void applyTemplate(tpl.id)}
                      title={tpl.description}
                    >
                      {isPixel && <span className="pixel-tag">像素</span>}
                      <img src={templateThumbMap[tpl.id]} alt={tpl.displayName} crossOrigin="anonymous" />
                      <div className="skin-card-name">{tpl.displayName}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div
                className={`hero-dropzone ${heroDragging ? 'dragging' : ''}`}
                onClick={() => heroFileRef.current?.click()}
              >
                <div className="hero-title">+ 选择 / 拖入本地图片或 .zip 包</div>
                <div className="hero-sub">支持自家猫狗照、表情包、角色图（仅保留在本地）</div>
                <div className="hero-actions" onClick={(e) => e.stopPropagation()}>
                  <button type="button" className="chip-btn active" onClick={() => heroFileRef.current?.click()}>
                    选择图片…
                  </button>
                  <button type="button" className="chip-btn" onClick={() => void handlePasteButtonClick()}>
                    粘贴截图 (⌘V)
                  </button>
                  <button type="button" className="chip-btn" onClick={() => zipInputRef.current?.click()}>
                    导入 .zip 包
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
                  单图极速模式 (1 张)
                </button>
                <button
                  type="button"
                  className={`chip-btn ${uploadMode === '5-expression' ? 'active' : ''}`}
                  style={{ flex: 1 }}
                  onClick={() => setUploadMode('5-expression')}
                >
                  5 表情进阶模式
                </button>
              </div>

              <UploadSlots
                mode={uploadMode}
                slotUrls={slotUrls}
                onUploadSlot={(slot, url) => applyUploadedDataUrl(slot, url)}
                onClearSlot={handleClearSlot}
              />

              {lowQualityReason && (
                <div className="rescue-banner">
                  <div>
                    <strong>检测到低对比度/实拍素材</strong>（{lowQualityReason}）：已自动提亮画面。若想获得更可爱的游戏像素效果，可直接转给 AI 重绘：
                  </div>
                  <button
                    type="button"
                    className="btn btn-ai"
                    style={{ padding: '6px 10px', fontSize: 12 }}
                    onClick={() => {
                      if (rawSlotUrls.default ?? slotUrls.default) {
                        setAiRefUrl(rawSlotUrls.default ?? slotUrls.default ?? null);
                      }
                      if (displayName && displayName !== '火焰小精灵') {
                        setAiSkinName(displayName);
                      }
                      if (!aiPrompt.trim()) {
                        setAiPrompt('保留参考图里的毛色花纹、耳型与蹲姿，重绘成高对比大眼二头身 16-bit 像素桌宠');
                      }
                      setLeftTab('ai');
                    }}
                  >
                    转去 AI 看图萌化重绘
                  </button>
                </div>
              )}

              <div>
                <h2 className="section-title">抠图去底</h2>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    disabled={busy}
                    className={`chip-btn ${cutoutMode === 'ai' ? 'active' : ''}`}
                    style={{ flex: 1 }}
                    onClick={() => void handleCutoutModeChange('ai')}
                  >
                    AI 抠主体
                  </button>
                  <button
                    type="button"
                    className={`chip-btn ${cutoutMode === 'chroma' ? 'active' : ''}`}
                    style={{ flex: 1 }}
                    onClick={() => void handleCutoutModeChange('chroma')}
                  >
                    纯色去底
                  </button>
                  <button
                    type="button"
                    className={`chip-btn ${cutoutMode === 'none' ? 'active' : ''}`}
                    style={{ flex: 1 }}
                    onClick={() => void handleCutoutModeChange('none')}
                  >
                    不抠图
                  </button>
                </div>
              </div>

              {cutoutMode === 'chroma' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div className="toggle-row">
                    <span>指定抠除颜色</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <input
                        type="color"
                        value={customKeyHex ?? '#ffffff'}
                        onChange={(e) => setCustomKeyHex(e.target.value)}
                      />
                      {'EyeDropper' in window && (
                        <button type="button" className="chip-btn" onClick={() => void handleEyeDropper()}>
                          吸管取色
                        </button>
                      )}
                      {customKeyHex !== null && (
                        <button type="button" className="chip-btn" onClick={() => setCustomKeyHex(null)}>
                          四角自动
                        </button>
                      )}
                    </div>
                  </div>
                  <label className="toggle-row">
                    <span>去底容差 ({chromaTolerance})</span>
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
                <h2 className="section-title">风格滤镜</h2>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className={`chip-btn ${styleEffect === 'none' ? 'active' : ''}`}
                    style={{ flex: 1 }}
                    onClick={() => handleStyleEffectChange('none')}
                  >
                    原图高清
                  </button>
                  <button
                    type="button"
                    className={`chip-btn ${styleEffect === 'sticker' ? 'active' : ''}`}
                    style={{ flex: 1 }}
                    onClick={() => handleStyleEffectChange('sticker')}
                  >
                    白边贴纸
                  </button>
                  <button
                    type="button"
                    className={`chip-btn ${styleEffect === 'pixelize' ? 'active' : ''}`}
                    style={{ flex: 1 }}
                    onClick={() => handleStyleEffectChange('pixelize')}
                  >
                    转像素风
                  </button>
                </div>
              </div>

              {styleEffect === 'pixelize' && (
                <label className="toggle-row">
                  <span>像素网格精度 ({pixelGrid}px)</span>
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
                <label>宠物名称</label>
                <input
                  className="input"
                  value={displayName}
                  onChange={(e) => {
                    const v = e.target.value;
                    setDisplayName(v);
                    if (selectedTemplateId === 'custom') setId(makeSlugId(v));
                  }}
                />
              </div>

              <label className="toggle-row">
                <span>画面大小 ({Math.round(scale * 100)}%)</span>
                <input
                  type="range"
                  min={0.55}
                  max={1.15}
                  step={0.05}
                  value={scale}
                  onChange={(e) => setScale(Number(e.target.value))}
                />
              </label>

              <details className="dev-drawer">
                <summary>
                  <span>高级参数调整</span>
                  <span>▾</span>
                </summary>
                <div className="dev-drawer-body">
                  <div className="field">
                    <label>唯一标识 (英文/连字符)</label>
                    <input className="input" value={id} onChange={(e) => setId(e.target.value.toLowerCase())} />
                  </div>
                  <label className="toggle-row">
                    <span>自动裁切透明留白</span>
                    <input type="checkbox" checked={autoTrim} onChange={(e) => setAutoTrim(e.target.checked)} />
                  </label>
                  <label className="toggle-row">
                    <span>实拍美颜提亮</span>
                    <input type="checkbox" checked={enhancePhoto} onChange={(e) => setEnhancePhoto(e.target.checked)} />
                  </label>
                  <label className="toggle-row">
                    <span>叠加状态小图标</span>
                    <input type="checkbox" checked={showBadges} onChange={(e) => setShowBadges(e.target.checked)} />
                  </label>
                  <label className="toggle-row">
                    <span>上下位置微调 ({offsetY}px)</span>
                    <input
                      type="range"
                      min={-24}
                      max={18}
                      step={2}
                      value={offsetY}
                      onChange={(e) => setOffsetY(Number(e.target.value))}
                    />
                  </label>
                  <div className="field-grid">
                    <div className="field">
                      <label>动效幅度</label>
                      <select
                        className="select"
                        value={intensity}
                        onChange={(e) => setIntensity(e.target.value as MotionIntensity)}
                      >
                        <option value="subtle">克制</option>
                        <option value="normal">标准</option>
                        <option value="bouncy">活泼</option>
                      </select>
                    </div>
                    <div className="field">
                      <label>渲染插值</label>
                      <select
                        className="select"
                        value={bakeConfig.renderMode}
                        onChange={(e) => setRenderMode(e.target.value as 'pixel' | 'smooth')}
                      >
                        <option value="smooth">平滑插画</option>
                        <option value="pixel">像素锐利</option>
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
              桌面效果预览 · {displayName}
            </h2>
          </div>

          {!showGrid ? (
            <>
              <PetStage
                bitmaps={bitmaps}
                activeRow={activeRow}
                config={bakeConfig}
                bubbleText={activeBubble}
                backdrop={backdrop}
                onBackdropChange={setBackdrop}
              />
              <div>
                <h2 className="section-title">看看不同心情状态</h2>
                <div className="action-pills">
                  {CONSUMER_MOODS.map((m) => (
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
                <span>显示 {CELL_WIDTH}×{CELL_HEIGHT} 对齐辅助线与行标签</span>
                <input
                  type="checkbox"
                  checked={showGridOverlay}
                  onChange={(e) => setShowGridOverlay(e.target.checked)}
                />
              </label>
              <GridInspector bitmaps={bitmaps} config={bakeConfig} showGridOverlay={showGridOverlay} />
            </>
          )}

          <div className="cta-row">
            <button
              type="button"
              className="btn btn-success primary-apply-btn"
              disabled={busy || !bitmaps.default}
              onClick={() => void handleApplyToDesktopPet()}
            >
              <IconSparkleSendSvg />
              一键换到桌面宠物
            </button>
            <button
              type="button"
              className="btn"
              disabled={busy || !bitmaps.default || !manifestCheck.valid}
              onClick={() => void handleExportSimple()}
              title="导出轻量皮肤分享包 (.zip)，可发给朋友导入或向开源仓库投稿"
            >
              导出分享包 (.zip)
            </button>
          </div>

          {!manifestCheck.valid && (
            <div style={{ color: 'var(--danger)', fontSize: 12 }}>
              校验未通过：{manifestCheck.errors.join('；')}
            </div>
          )}
          {exportStatus && <div className="status-note">{exportStatus}</div>}

          <details className="dev-drawer">
            <summary>
              <span>高级调试与兼容 Codex 导出（OpenPets v{spriteVersion} · {dims.width}×{dims.height}）</span>
              <span>▾</span>
            </summary>
            <div className="dev-drawer-body">
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={`chip-btn ${!showGrid ? 'active' : ''}`}
                  onClick={() => setShowGrid(false)}
                >
                  单宠动画舞台
                </button>
                <button
                  type="button"
                  className={`chip-btn ${showGrid ? 'active' : ''}`}
                  onClick={() => setShowGrid(true)}
                >
                  精灵图网格检查 ({dims.width}×{dims.height})
                </button>
              </div>

              <div>
                <h2 className="section-title">全部动作行调试（R0–R{rowSpecs.length - 1}）</h2>
                <div className="action-pills">
                  {rowSpecs.map((spec) => (
                    <button
                      key={spec.id}
                      type="button"
                      className={`chip-btn ${activeRow === spec.id ? 'active' : ''}`}
                      onClick={() => setActiveRow(spec.id)}
                    >
                      R{spec.row} {spec.labelZh}
                    </button>
                  ))}
                </div>
              </div>

              <div className="export-bar" style={{ paddingTop: 4 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <label style={{ fontSize: 12, fontWeight: 600 }}>导出格式:</label>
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
                    导出兼容 Codex 包 (OpenPets ZIP)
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
