import {
  resolvePetLocale,
  type PetActionRowId,
  type PetLocale,
} from '@petpet/engine';

export const STUDIO_LOCALE_STORAGE_KEY = 'petpet.locale';

export const STUDIO_LANGUAGE_OPTIONS: ReadonlyArray<{ locale: PetLocale; label: string; ariaLabel: string }> = [
  { locale: 'zh-CN', label: '中文', ariaLabel: '简体中文' },
  { locale: 'en', label: 'EN', ariaLabel: 'English' },
  { locale: 'ja', label: '日本語', ariaLabel: '日本語' },
];

export function detectInitialStudioLocale(): PetLocale {
  if (typeof window !== 'undefined') {
    try {
      const params = new URLSearchParams(window.location.search);
      const urlLang = params.get('lang');
      if (urlLang && urlLang.trim().length > 0) {
        return resolvePetLocale(urlLang);
      }
    } catch {
      // Ignore URL parsing issues
    }

    try {
      const saved = window.localStorage?.getItem(STUDIO_LOCALE_STORAGE_KEY);
      if (saved && saved.trim().length > 0) {
        return resolvePetLocale(saved);
      }
    } catch {
      // Ignore sandboxed iframe localStorage exceptions
    }

    const navLang =
      (typeof navigator !== 'undefined' && (navigator.language || navigator.languages?.[0])) || 'en';
    return resolvePetLocale(navLang);
  }
  return 'en';
}

export function persistStudioLocale(locale: PetLocale): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage?.setItem(STUDIO_LOCALE_STORAGE_KEY, locale);
  } catch {
    // Ignore sandboxed storage failure
  }
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale;
  }
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('lang') || url.protocol === 'http:' || url.protocol === 'https:') {
      url.searchParams.set('lang', locale);
      window.history.replaceState(null, '', url.toString());
    }
  } catch {
    // Ignore history replace failure in restricted webviews
  }
}

export function formatStudioTemplate(
  template: string,
  vars: Record<string, string | number>,
): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_match, key: string) => {
    const v = vars[key];
    return v !== undefined ? String(v) : `{${key}}`;
  });
}

export interface StudioMessages {
  pageTitle: string;
  brandSubtitle: string;
  connectedOverlay: string;
  standaloneMode: string;
  languageGroupAria: string;
  switchToDark: string;
  switchToLight: string;
  dropOverlay: string;

  tabGallery: string;
  tabAi: string;
  tabCustom: string;

  defaultCustomPetName: string;
  clipboardPetName: string;
  fallbackCustomPetName: string;
  customSkinDescription: string;
  lowQualityFallbackReason: string;

  moodIdle: string;
  moodRunning: string;
  moodReview: string;
  moodJumping: string;
  moodFailed: string;

  presetPixelGameTitle: string;
  presetPixelGameDesc: string;
  presetChibiStickerTitle: string;
  presetChibiStickerDesc: string;
  presetTamagoLcdTitle: string;
  presetTamagoLcdDesc: string;
  presetGeekBuddyTitle: string;
  presetGeekBuddyDesc: string;

  idea1: string;
  idea2: string;
  idea3: string;
  idea4: string;

  refAttachedAlt: string;
  refAttachedTitle: string;
  refAttachedSub: string;
  refClearBtn: string;
  refOptionalTitle: string;
  refOptionalSub: string;
  refChooseBtn: string;

  aiStep1Style: string;
  aiStep2Name: string;
  aiNamePlaceholder: string;
  aiStep3Prompt: string;
  aiPromptPlaceholder: string;
  aiSingleFastBtn: string;
  aiFiveStatesBtn: string;
  aiGenerateBtn: string;
  aiGenerateAndApplyBtn: string;
  aiCopyPromptBtn: string;

  pixelTag: string;
  true3dTag: string;

  heroDropTitle: string;
  heroDropSub: string;
  heroChooseImage: string;
  heroPasteClipboard: string;
  heroImportZip: string;
  mode1Image: string;
  mode5Expression: string;

  slotUploadTitle: string;
  slotClearTitle: string;

  rescueTitle: string;
  rescueBody: string;
  rescueDefaultPrompt: string;
  rescueButton: string;

  cutoutSectionTitle: string;
  cutoutAiBtn: string;
  cutoutChromaBtn: string;
  cutoutNoneBtn: string;
  chromaPickColorLabel: string;
  chromaEyedropperBtn: string;
  chromaAutoCornerBtn: string;
  chromaToleranceLabel: string;

  filterSectionTitle: string;
  filterOriginalBtn: string;
  filterStickerBtn: string;
  filterPixelBtn: string;
  pixelGridLabel: string;

  petNameLabel: string;
  scaleLabel: string;
  advancedDrawerTitle: string;
  slugIdLabel: string;
  autoTrimLabel: string;
  enhancePhotoLabel: string;
  showBadgesLabel: string;
  offsetYLabel: string;
  motionIntensityLabel: string;
  renderModeLabel: string;

  previewHeaderTitle: string;
  moodSectionTitle: string;
  gridOverlayToggleLabel: string;
  applyToDesktopBtn: string;
  exportShareZipBtn: string;
  exportShareZipTooltip: string;
  validationFailedPrefix: string;

  debugExportDrawerTitle: string;
  singleStageViewBtn: string;
  gridInspectorViewBtn: string;
  allActionRowsTitle: string;
  exportFormatLabel: string;
  exportOpenPetsBtn: string;

  stageFrameHud: string;
  stageDepthOn: string;
  stageDepthOff: string;
  stageResume: string;
  stagePause: string;
  stageBackdropAria: string;
  stageOrbitHint: string;
  stageOrbitReset: string;
  stageTrue3DHud: string;
  true3dCustomNotice: string;
  backdropChecker: string;
  backdropDarkDesk: string;
  backdropLightDesk: string;

  statusUnsupportedFile: string;
  statusImageLoadFailed: string;
  statusOfflineEdits: string;
  statusImageLoaded: string;
  statusPastedImage: string;
  statusClipboardRead: string;
  statusClipboardEmpty: string;
  statusPressPasteShortcut: string;
  statusAiBridgeUnavailable: string;
  statusAiCuttingOut: string;
  statusAiCutoutDone: string;
  statusAiNoForeground: string;
  statusAiCutoutFallback: string;
  statusZipMissingManifest: string;
  statusZipImportedPack: string;
  statusZipMissingSheet: string;
  statusZipImportedOpenPets: string;
  statusZipImportFailed: string;
  statusApplyingToDesktop: string;
  statusAppliedToDesktop: string;
  statusSelectingBuiltIn: string;
  statusSelectedBuiltIn: string;
  statusBuiltInOfflinePrompt: string;
  copyAgyPromptBtn: string;
  agySwitchPrompt: string;
  statusAgyPromptCopied: string;
  statusCopyPromptFailed: string;
  statusApplyUnconfirmed: string;
  statusBuiltInNotAvailable: string;
  statusOverlayOfflineDownloaded: string;
  statusApplyFailed: string;
  offlineInstallBannerTitle: string;
  offlineInstallBannerBody: string;
  offlineInstallCopyMac: string;
  offlineInstallCopyWin: string;
  statusInstallCmdCopied: string;
  statusAiNeedInput: string;
  statusAiSubmitting: string;
  statusAiStarted: string;
  statusAiOfflineCopied: string;
  statusAiPromptCopiedShort: string;
  statusAiSubmitFailed: string;
  statusAiPromptCopiedManual: string;
  statusBakingOpenPets: string;
  statusExportedSavedToDisk: string;
  statusDownloadedOpenPets: string;
  statusExportFailed: string;
  statusPackingSimple: string;
  statusSavedSimpleToDisk: string;
  statusDownloadedSimple: string;

  promptHeader: string;
  promptNameLine: string;
  promptStyleLine: string;
  promptCountFive: string;
  promptCountSingle: string;
  promptCompositionLine: string;
  promptRefPhotoLine: string;
  promptExtraReqLine: string;
  promptInstallCmdLine: string;
}

export const STUDIO_MESSAGES: Record<PetLocale, StudioMessages> = {
  'zh-CN': {
    pageTitle: 'PetPet Studio — 开源桌面宠物皮肤工坊',
    brandSubtitle: '{count} 款内置桌宠 · 传图或一句话定制你的桌面伙伴',
    connectedOverlay: '已连接桌面宠物',
    standaloneMode: '独立预览模式',
    languageGroupAria: '界面语言',
    switchToDark: '深色模式',
    switchToLight: '浅色模式',
    dropOverlay: '松开鼠标即可导入图片或 .zip 宠物包',

    tabGallery: '宠物库 ({count})',
    tabAi: 'AI 捏宠',
    tabCustom: '传图定制',

    defaultCustomPetName: '我的专属萌宠',
    clipboardPetName: '剪贴板宠物',
    fallbackCustomPetName: '定制宠物',
    customSkinDescription: '由用户上传图片定制的私有桌面宠物皮肤',
    lowQualityFallbackReason: '实拍原图偏暗/像素偏低',

    moodIdle: '待机',
    moodRunning: '干活中',
    moodReview: '思考中',
    moodJumping: '开心庆祝',
    moodFailed: '报错提醒',

    presetPixelGameTitle: '👾 16-bit 亮色像素',
    presetPixelGameDesc: '二头身大眼高光，清晰像素轮廓',
    presetChibiStickerTitle: '🧸 Q版潮玩白边贴纸',
    presetChibiStickerDesc: '圆润立体厚涂，干净白边贴纸风',
    presetTamagoLcdTitle: '📟 复古电子宠点阵',
    presetTamagoLcdDesc: '大颗粒掌机像素，简洁点阵造型',
    presetGeekBuddyTitle: '🎧 极客桌面搭子',
    presetGeekBuddyDesc: '戴耳机/键帽/咖啡杯开发者主题',

    idea1: '揣手手灰虎斑小猫',
    idea2: '戴墨镜喝冰美式的柴犬',
    idea3: '抱竹子打瞌睡的小熊猫',
    idea4: '披风闪电像素小幼龙',

    refAttachedAlt: '参考图',
    refAttachedTitle: '已挂载参考照（看图重绘）',
    refAttachedSub: '提取毛色与花纹特征，重绘为清晰 Q 版造型',
    refClearBtn: '清除',
    refOptionalTitle: '参考照片（可选 · 实拍重绘）',
    refOptionalSub: '不传图也能直接用一句话从零生成',
    refChooseBtn: '选参考图…',

    aiStep1Style: '1. 选择画风预设',
    aiStep2Name: '2. 给它起个名字',
    aiNamePlaceholder: '例如：揣手虎斑像素喵',
    aiStep3Prompt: '3. 一句话描述特征或动作',
    aiPromptPlaceholder: '例如：把我家灰虎斑猫重画成大眼 16-bit 像素猫，保留额头 M 纹和揣手蹲姿',
    aiSingleFastBtn: '单图快速模式',
    aiFiveStatesBtn: '全套 5 态表情',
    aiGenerateBtn: '一键生成',
    aiGenerateAndApplyBtn: '一键生成并换上桌面',
    aiCopyPromptBtn: '复制提示词',

    pixelTag: '像素',
    true3dTag: '真3D',

    heroDropTitle: '+ 选择 / 拖入本地图片或 .zip 包',
    heroDropSub: '支持自家猫狗照、表情包、角色图（仅保留在本地）',
    heroChooseImage: '选择图片…',
    heroPasteClipboard: '粘贴截图 (⌘V)',
    heroImportZip: '导入 .zip 包',
    mode1Image: '单图快速模式 (1 张)',
    mode5Expression: '5 表情进阶模式',

    slotUploadTitle: '点击或拖拽上传 PNG / WebP / SVG / JPG',
    slotClearTitle: '清除该表情槽位（回退使用主图）',

    rescueTitle: '检测到低对比度/实拍素材',
    rescueBody: '（{reason}）：已自动提亮画面。若想生成更清晰的像素造型，可转给 AI 看图重绘：',
    rescueDefaultPrompt: '保留参考图里的毛色花纹、耳型与蹲姿，重绘成高对比大眼二头身 16-bit 像素桌宠',
    rescueButton: '转去 AI 看图重绘',

    cutoutSectionTitle: '抠图去底',
    cutoutAiBtn: 'AI 抠主体',
    cutoutChromaBtn: '纯色去底',
    cutoutNoneBtn: '不抠图',
    chromaPickColorLabel: '指定抠除颜色',
    chromaEyedropperBtn: '吸管取色',
    chromaAutoCornerBtn: '四角自动',
    chromaToleranceLabel: '去底容差 ({value})',

    filterSectionTitle: '风格滤镜',
    filterOriginalBtn: '原图高清',
    filterStickerBtn: '白边贴纸',
    filterPixelBtn: '转像素风',
    pixelGridLabel: '像素网格精度 ({value}px)',

    petNameLabel: '宠物名称',
    scaleLabel: '画面大小 ({percent}%)',
    advancedDrawerTitle: '高级参数调整',
    slugIdLabel: '唯一标识 (英文/连字符)',
    autoTrimLabel: '自动裁切透明留白',
    enhancePhotoLabel: '实拍提亮增强',
    showBadgesLabel: '叠加状态小图标',
    offsetYLabel: '上下位置微调 ({value}px)',
    motionIntensityLabel: '动效幅度',
    renderModeLabel: '渲染插值',

    previewHeaderTitle: '桌面效果预览 · {name}',
    moodSectionTitle: '预览不同状态动作',
    gridOverlayToggleLabel: '显示 {width}×{height} 对齐辅助线与行标签',
    applyToDesktopBtn: '一键换到桌面宠物',
    exportShareZipBtn: '导出分享包 (.zip)',
    exportShareZipTooltip: '导出轻量皮肤分享包 (.zip)，可导入或提交到开源皮肤库',
    validationFailedPrefix: '校验未通过：{errors}',

    debugExportDrawerTitle: '高级调试与兼容 Codex 导出（OpenPets v{version} · {width}×{height}）',
    singleStageViewBtn: '单宠动画舞台',
    gridInspectorViewBtn: '精灵图网格检查 ({width}×{height})',
    allActionRowsTitle: '全部动作行调试（R0–R{maxRow}）',
    exportFormatLabel: '导出格式:',
    exportOpenPetsBtn: '导出兼容 Codex 包 (OpenPets ZIP)',

    stageFrameHud: '{rowLabel} ({rowId}) · 帧 {frame}/{total} · {width}×{height}',
    stageDepthOn: '2.5D 景深: 开',
    stageDepthOff: '2.5D 景深: 关',
    stageResume: '继续',
    stagePause: '暂停',
    stageBackdropAria: '预览背景',
    stageOrbitHint: '拖拽旋转 3D 视角',
    stageOrbitReset: '重置视角',
    stageTrue3DHud: '{rowLabel} · 原生真 3D 预览',
    true3dCustomNotice: '当前选中原生真 3D 模型（桌面端由 SceneKit / WPF 实时渲染）。上传图片或粘贴截图即可创建自定义 2.5D 皮肤。',
    backdropChecker: '透明棋盘',
    backdropDarkDesk: '深色桌面',
    backdropLightDesk: '浅色桌面',

    statusImageLoadFailed: "图片读取失败：{error}",
    statusOfflineEdits: "桌面端尚未连接，请先启动 PetPet 后再应用当前修改。",
    statusUnsupportedFile: '不支持的文件类型：{file}',
    statusImageLoaded: '已载入「{file}」，可选择 AI 抠主体 / 纯色去底 / 贴纸 / 像素化后一键换装',
    statusPastedImage: '已从剪贴板粘贴图片，可选择 AI 抠图或贴纸效果',
    statusClipboardRead: '已读取剪贴板图片到定制工作台',
    statusClipboardEmpty: '剪贴板里没有图片，也可直接按 ⌘V 粘贴',
    statusPressPasteShortcut: '请直接按 ⌘V 粘贴剪贴板图片',
    statusAiBridgeUnavailable: '未检测到本地 PetPet 桌面端或 MCP 通道，已切换纯色去底；启动 PetPetOverlay 后即可直连本地 Vision AI 抠图',
    statusAiCuttingOut: '正在使用本地 Vision AI 抠取前景主体…',
    statusAiCutoutDone: 'AI 抠主体完成，可搭配白边贴纸或像素化效果后换到桌面',
    statusAiNoForeground: '未识别到明确前景主体，已切换纯色去底',
    statusAiCutoutFallback: 'AI 抠图回退纯色去底: {error}',
    statusZipMissingManifest: '导入失败：ZIP 包内缺少 pet.json',
    statusZipImportedPack: '已导入皮肤包 {name}',
    statusZipMissingSheet: '导入失败：未找到精灵图 {sheet}',
    statusZipImportedOpenPets: '已从 OpenPets 精灵图导入：{name}',
    statusZipImportFailed: '导入 ZIP 失败: {error}',
    statusApplyingToDesktop: '正在保存到本机私有库并切换桌面宠物…',
    statusAppliedToDesktop: '已为桌面换上「{name}」，可随时在桌面控制中心切换',
    statusSelectingBuiltIn: '正在切换桌面宠物为「{name}」…',
    statusSelectedBuiltIn: '已将桌面宠物切换为「{name}」（原生直切）',
    statusBuiltInOfflinePrompt: "桌面端尚未连接。请启动 PetPet 后再切换「{name}」，或复制 AGY 换宠指令到对话中发送。",
    statusOverlayOfflineDownloaded: '未检测到桌面端运行，已下载 {file}；也可先打开 PetPetOverlay 后再一键换装',
    copyAgyPromptBtn: "复制 AGY 换宠指令",
    agySwitchPrompt: "请使用 PetPet 的 select_skin 工具，将我的桌面宠物切换为「{name}」（ID: {id}）。如果尚未安装 PetPet，请先从 https://github.com/jimmypeng-ai/agy-petpet 安装并确认桌面宠物正常运行，再切换为这个角色。",
    statusAgyPromptCopied: "已复制换宠指令，请粘贴到 Antigravity 对话中发送。",
    statusCopyPromptFailed: "未能复制，请手动复制以下指令：{prompt}",
    statusApplyUnconfirmed: "桌面端未确认应用结果，请检查 PetPet 是否正在运行。",
    statusBuiltInNotAvailable: "桌面端未找到这个角色，请更新 PetPet 后重试，或复制 AGY 换宠指令。",
    statusApplyFailed: '应用失败: {error}',
    offlineInstallBannerTitle: '桌面端尚未连接（独立预览模式）',
    offlineInstallBannerBody: "可离线预览全部 60 款角色。启动桌面端即可直接换宠，也可以复制换宠指令发给 AGY 安装并切换：",
    offlineInstallCopyMac: '复制 macOS 安装命令',
    offlineInstallCopyWin: '复制 Windows 安装命令',
    statusInstallCmdCopied: '已复制 {os} 安装命令到剪贴板，在终端运行即可安装桌面端',
    statusAiNeedInput: '请先输入一句宠物描述，或上传一张参考图',
    statusAiSubmitting: '正在提交 AI 定制任务到 AGY…',
    statusAiStarted: '已发送至 AGY 后台绘制，完成后桌面宠物将自动热切换',
    statusAiOfflineCopied: 'AGY 暂未建立实时连接，已复制标准孵宠提示词到剪贴板，去 AGY 粘贴发送即可',
    statusAiPromptCopiedShort: '已复制 hatch-pet 提示词到剪贴板，去 AGY 粘贴发送即可自动生成并换装',
    statusAiSubmitFailed: 'AI 定制任务提交失败: {error}',
    statusAiPromptCopiedManual: '已复制标准孵宠提示词；如附带参考图，请一并拖入 AGY 发送',
    statusBakingOpenPets: '正在烘焙精灵图并打包…',
    statusExportedSavedToDisk: '已导出 {width}×{height} ({sheet}) 并保存至 {path}',
    statusDownloadedOpenPets: '已下载 {file}（{width}×{height}，共 {kb} KB）',
    statusExportFailed: '导出失败: {error}',
    statusPackingSimple: '正在打包 Simple 皮肤包…',
    statusSavedSimpleToDisk: '已保存 Simple 皮肤包至 {path}',
    statusDownloadedSimple: '已下载 {file}',

    promptHeader: '请使用 hatch-pet Skill（~/.gemini/config/plugins/petpet/skills/hatch-pet/SKILL.md）为我定制桌面宠物皮肤：',
    promptNameLine: '- 名称：{name}（id: {id}）',
    promptStyleLine: '- 画风：{styleTitle}（{styleId}）',
    promptCountFive: '- 数量：全套 5 态表情（default/running/waiting/done/failed）',
    promptCountSingle: '- 数量：单张主图快速模式',
    promptCompositionLine: '- 构图：纯平 #FFFFFF 白色背景，二头身 Q 版正面居中，四周留 18% 白边，无阴影无文字',
    promptRefPhotoLine: '- 附带参考宠物图片（先提取物种/毛色/花纹/神态，再按 Q 版画风重绘提亮，不直接缩小原图）',
    promptExtraReqLine: '- 补充要求：{prompt}',
    promptInstallCmdLine: '完成后请执行 node "$HOME/.gemini/config/plugins/petpet/bin/petpet-install-skin.mjs" --id "{id}" --name "{name}" --render {render} --cutout auto --sticker --default <生成图路径> 自动去底安装并热切桌面宠物。',
  },

  en: {
    pageTitle: 'PetPet Studio — Open-Source Desktop Pet Skin Workshop',
    brandSubtitle: '{count} built-in desktop pets · Customize from a photo or one-line prompt',
    connectedOverlay: 'Overlay Connected',
    standaloneMode: 'Standalone Preview',
    languageGroupAria: 'Interface language',
    switchToDark: 'Dark Mode',
    switchToLight: 'Light Mode',
    dropOverlay: 'Drop image or .zip skin pack to import',

    tabGallery: 'Gallery ({count})',
    tabAi: 'AI Hatch',
    tabCustom: 'Photo Studio',

    defaultCustomPetName: 'My Custom Pet',
    clipboardPetName: 'Clipboard Pet',
    fallbackCustomPetName: 'Custom Pet',
    customSkinDescription: 'Custom private desktop pet skin created from user-uploaded artwork.',
    lowQualityFallbackReason: 'Dim or low-resolution source photo',

    moodIdle: 'Idle',
    moodRunning: 'Working',
    moodReview: 'Thinking',
    moodJumping: 'Celebrate',
    moodFailed: 'Error',

    presetPixelGameTitle: '👾 16-bit Bright Pixel',
    presetPixelGameDesc: 'Chibi 2-head proportions with crisp pixel outline',
    presetChibiStickerTitle: '🧸 Chibi Die-Cut Sticker',
    presetChibiStickerDesc: 'Soft cel-shaded vinyl look with clean white rim',
    presetTamagoLcdTitle: '📟 Retro Handheld Dot',
    presetTamagoLcdDesc: 'Chunky handheld pixel grid with compact silhouette',
    presetGeekBuddyTitle: '🎧 Developer Desk Buddy',
    presetGeekBuddyDesc: 'Headset, keycap, or coffee mug coding companion',

    idea1: 'Tucked-paw grey tabby kitten',
    idea2: 'Shiba Inu with sunglasses & iced coffee',
    idea3: 'Sleepy red panda hugging bamboo',
    idea4: 'Pixel baby dragon with lightning cape',

    refAttachedAlt: 'Reference photo',
    refAttachedTitle: 'Reference Photo Attached',
    refAttachedSub: 'AI extracts coat colors & markings to redraw a clean chibi sprite',
    refClearBtn: 'Clear',
    refOptionalTitle: 'Reference Photo (Optional · Photo-to-Chibi)',
    refOptionalSub: 'Or leave empty and generate from a text description',
    refChooseBtn: 'Choose Photo…',

    aiStep1Style: '1. Choose Art Style',
    aiStep2Name: '2. Name Your Pet',
    aiNamePlaceholder: 'e.g. Tabby Loaf Cat',
    aiStep3Prompt: '3. Describe Traits or Pose',
    aiPromptPlaceholder: 'e.g. Redraw my grey tabby cat as a 16-bit pixel pet keeping the M forehead stripe and loaf pose',
    aiSingleFastBtn: 'Single Sprite (Fast)',
    aiFiveStatesBtn: 'Full 5-State Pack',
    aiGenerateBtn: 'Generate with AI',
    aiGenerateAndApplyBtn: 'Generate & Apply to Desktop',
    aiCopyPromptBtn: 'Copy Prompt',

    pixelTag: 'Pixel',
    true3dTag: '3D',

    heroDropTitle: '+ Choose or Drop Local Image / .zip Pack',
    heroDropSub: 'Supports pet photos, stickers, or character art (stored locally only)',
    heroChooseImage: 'Choose Image…',
    heroPasteClipboard: 'Paste Image (⌘V)',
    heroImportZip: 'Import .zip',
    mode1Image: '1-Image Fast Mode',
    mode5Expression: '5-Expression Pro Mode',

    slotUploadTitle: 'Click or drop PNG / WebP / SVG / JPG',
    slotClearTitle: 'Clear this expression slot (falls back to Main / Idle)',

    rescueTitle: 'Low-contrast or real photo detected',
    rescueBody: ' ({reason}): Auto-brightening applied. For a cleaner game sprite, send to AI Photo Redraw:',
    rescueDefaultPrompt: 'Keep the coat pattern, ear shape, and pose from the reference photo and redraw as a high-contrast 16-bit chibi pixel desktop pet',
    rescueButton: 'Send to AI Photo Redraw',

    cutoutSectionTitle: 'Background Removal',
    cutoutAiBtn: 'AI Subject',
    cutoutChromaBtn: 'Color Key',
    cutoutNoneBtn: 'None',
    chromaPickColorLabel: 'Key Color to Remove',
    chromaEyedropperBtn: 'Eyedropper',
    chromaAutoCornerBtn: 'Auto Corners',
    chromaToleranceLabel: 'Key Tolerance ({value})',

    filterSectionTitle: 'Style Filter',
    filterOriginalBtn: 'Original HD',
    filterStickerBtn: 'White Sticker',
    filterPixelBtn: 'Pixelate',
    pixelGridLabel: 'Pixel Grid ({value}px)',

    petNameLabel: 'Pet Name',
    scaleLabel: 'Sprite Scale ({percent}%)',
    advancedDrawerTitle: 'Advanced Parameters',
    slugIdLabel: 'Skin ID (lowercase kebab-case)',
    autoTrimLabel: 'Auto-trim transparent margins',
    enhancePhotoLabel: 'Auto-brighten real photos',
    showBadgesLabel: 'Show status mini-badges',
    offsetYLabel: 'Vertical Offset ({value}px)',
    motionIntensityLabel: 'Motion Intensity',
    renderModeLabel: 'Interpolation',

    previewHeaderTitle: 'Desktop Preview · {name}',
    moodSectionTitle: 'Preview Mood States',
    gridOverlayToggleLabel: 'Show {width}×{height} cell guides & row labels',
    applyToDesktopBtn: 'Apply to Desktop Pet',
    exportShareZipBtn: 'Export Share Pack (.zip)',
    exportShareZipTooltip: 'Export lightweight skin pack (.zip) to share or contribute to the repository',
    validationFailedPrefix: 'Validation failed: {errors}',

    debugExportDrawerTitle: 'Inspector & Codex Export (OpenPets v{version} · {width}×{height})',
    singleStageViewBtn: 'Animated Stage',
    gridInspectorViewBtn: 'Spritesheet Grid ({width}×{height})',
    allActionRowsTitle: 'All Action Rows (R0–R{maxRow})',
    exportFormatLabel: 'Format:',
    exportOpenPetsBtn: 'Export Codex-Compatible ZIP (OpenPets)',

    stageFrameHud: '{rowLabel} ({rowId}) · Frame {frame}/{total} · {width}×{height}',
    stageDepthOn: '2.5D Depth: On',
    stageDepthOff: '2.5D Depth: Off',
    stageResume: 'Resume',
    stagePause: 'Pause',
    stageBackdropAria: 'Preview backdrop',
    stageOrbitHint: 'Drag to orbit 3D',
    stageOrbitReset: 'Reset angle',
    stageTrue3DHud: '{rowLabel} · Native True-3D',
    true3dCustomNotice: 'Native True-3D rig active (rendered via SceneKit / WPF on desktop). Drop or paste an image anytime to craft a custom 2.5D skin.',
    backdropChecker: 'Checkerboard',
    backdropDarkDesk: 'Dark Desk',
    backdropLightDesk: 'Light Desk',

    statusImageLoadFailed: "Could not read the image: {error}",
    statusOfflineEdits: "The desktop is offline. Start PetPet before applying these edits.",
    statusUnsupportedFile: 'Unsupported file type: {file}',
    statusImageLoaded: 'Loaded "{file}". Pick AI Subject, Color Key, Sticker, or Pixelate, then apply to desktop.',
    statusPastedImage: 'Pasted image from clipboard. Choose AI cutout or sticker filter as needed.',
    statusClipboardRead: 'Loaded clipboard image into Photo Studio.',
    statusClipboardEmpty: 'No image found in clipboard. You can also press ⌘V directly.',
    statusPressPasteShortcut: 'Press ⌘V to paste an image from your clipboard.',
    statusAiBridgeUnavailable: 'Local PetPet overlay or MCP bridge not detected; switched to Color Key. Launch PetPetOverlay for native Vision AI cutout.',
    statusAiCuttingOut: 'Extracting foreground subject with local Vision AI…',
    statusAiCutoutDone: 'AI subject cutout complete. Pair with White Sticker or Pixelate and apply to desktop.',
    statusAiNoForeground: 'No clear foreground subject detected; switched to Color Key.',
    statusAiCutoutFallback: 'AI cutout fell back to Color Key: {error}',
    statusZipMissingManifest: 'Import failed: ZIP archive is missing pet.json',
    statusZipImportedPack: 'Imported skin pack {name}',
    statusZipMissingSheet: 'Import failed: spritesheet {sheet} not found in ZIP',
    statusZipImportedOpenPets: 'Imported OpenPets spritesheet: {name}',
    statusZipImportFailed: 'ZIP import failed: {error}',
    statusApplyingToDesktop: 'Saving to local skin library and switching desktop pet…',
    statusAppliedToDesktop: 'Applied "{name}" to desktop pet. Switch anytime in Control Center.',
    statusSelectingBuiltIn: 'Switching desktop pet to "{name}"…',
    statusSelectedBuiltIn: 'Switched desktop pet to "{name}" natively.',
    statusBuiltInOfflinePrompt: "Desktop offline. Start PetPet to switch to \"{name}\", or copy the AGY switch instruction into chat.",
    statusOverlayOfflineDownloaded: 'Desktop overlay not detected; downloaded {file}. Launch PetPetOverlay for 1-click hot-swap.',
    copyAgyPromptBtn: "Copy AGY switch instruction",
    agySwitchPrompt: "Use PetPet's select_skin tool to switch my desktop pet to \"{name}\" (ID: {id}). If PetPet is not installed, first install it from https://github.com/jimmypeng-ai/agy-petpet and verify that the desktop pet is running, then switch to this companion.",
    statusAgyPromptCopied: "Copied. Paste and send this instruction in Antigravity chat.",
    statusCopyPromptFailed: "Could not copy. Select and copy this instruction manually: {prompt}",
    statusApplyUnconfirmed: "The desktop did not confirm the result. Check that PetPet is running.",
    statusBuiltInNotAvailable: "The desktop could not find this pet. Update PetPet and retry, or copy the AGY switch instruction.",
    statusApplyFailed: 'Apply failed: {error}',
    offlineInstallBannerTitle: 'Desktop App Offline (Standalone Preview)',
    offlineInstallBannerBody: "Preview all 60 companions offline. Start PetPet to switch pets directly, or copy a switch instruction for AGY to install and select your companion:",
    offlineInstallCopyMac: 'Copy macOS Install',
    offlineInstallCopyWin: 'Copy Windows Install',
    statusInstallCmdCopied: 'Copied {os} install command to clipboard. Run it in your terminal to install PetPetOverlay.',
    statusAiNeedInput: 'Enter a short pet description or attach a reference photo first.',
    statusAiSubmitting: 'Submitting AI pet generation task to AGY…',
    statusAiStarted: 'Sent to AGY in background. Your desktop pet will hot-swap automatically once finished.',
    statusAiOfflineCopied: 'AGY live bridge unavailable; copied hatch-pet prompt to clipboard. Paste and send it in AGY.',
    statusAiPromptCopiedShort: 'Copied hatch-pet prompt to clipboard. Paste and send it in AGY to generate and install.',
    statusAiSubmitFailed: 'AI hatch submission failed: {error}',
    statusAiPromptCopiedManual: 'Copied hatch-pet prompt. If using a reference photo, drag it into AGY alongside the prompt.',
    statusBakingOpenPets: 'Baking spritesheet and building ZIP…',
    statusExportedSavedToDisk: 'Exported {width}×{height} ({sheet}) to {path}',
    statusDownloadedOpenPets: 'Downloaded {file} ({width}×{height}, {kb} KB)',
    statusExportFailed: 'Export failed: {error}',
    statusPackingSimple: 'Building Simple skin ZIP…',
    statusSavedSimpleToDisk: 'Saved Simple skin pack to {path}',
    statusDownloadedSimple: 'Downloaded {file}',

    promptHeader: 'Please use the hatch-pet Skill (~/.gemini/config/plugins/petpet/skills/hatch-pet/SKILL.md) to create a custom desktop pet skin:',
    promptNameLine: '- Name: {name} (id: {id})',
    promptStyleLine: '- Style: {styleTitle} ({styleId})',
    promptCountFive: '- Output: Full 5-state expressions (default/running/waiting/done/failed)',
    promptCountSingle: '- Output: Single main sprite (fast mode)',
    promptCompositionLine: '- Framing: Flat #FFFFFF white background, centered front-facing 2-head chibi, 18% margin, no drop shadow or text',
    promptRefPhotoLine: '- Reference photo attached (extract species, coat colors, markings, and pose first, then redraw as a clean chibi sprite instead of downsampling the raw photo)',
    promptExtraReqLine: '- Additional details: {prompt}',
    promptInstallCmdLine: 'When finished, run node "$HOME/.gemini/config/plugins/petpet/bin/petpet-install-skin.mjs" --id "{id}" --name "{name}" --render {render} --cutout auto --sticker --default <generated_image_path> to remove background, install locally, and hot-swap the desktop pet.',
  },

  ja: {
    pageTitle: 'PetPet Studio — オープンソースデスクトップペット工房',
    brandSubtitle: '内蔵ペット {count} 種 · 写真やひとこと指示でデスクトップの相棒をカスタム',
    connectedOverlay: 'デスクトップ接続中',
    standaloneMode: 'スタンドアロンプレビュー',
    languageGroupAria: '表示言語',
    switchToDark: 'ダークモード',
    switchToLight: 'ライトモード',
    dropOverlay: 'ドロップして画像または .zip スキンパックを読み込む',

    tabGallery: 'ギャラリー ({count})',
    tabAi: 'AI 生成',
    tabCustom: '写真カスタム',

    defaultCustomPetName: 'マイカスタムペット',
    clipboardPetName: 'クリップボードペット',
    fallbackCustomPetName: 'カスタムペット',
    customSkinDescription: 'アップロード画像から作成したローカル専用デスクトップペットスキン',
    lowQualityFallbackReason: '実写画像が暗め・低解像度',

    moodIdle: '待機',
    moodRunning: '作業中',
    moodReview: '思考中',
    moodJumping: 'お祝い',
    moodFailed: 'エラー',

    presetPixelGameTitle: '👾 16-bit ブライトドット',
    presetPixelGameDesc: '2頭身デフォルメと明瞭なドット輪郭',
    presetChibiStickerTitle: '🧸 ちびキャラ白フチステッカー',
    presetChibiStickerDesc: '立体感のある厚塗りと白フチシール風',
    presetTamagoLcdTitle: '📟 レトロ携帯機ドット',
    presetTamagoLcdDesc: '大きめピクセルの携帯ゲーム機風造形',
    presetGeekBuddyTitle: '🎧 ギークデスク相棒',
    presetGeekBuddyDesc: 'ヘッドホン・キーキャップ・コーヒーモチーフ',

    idea1: '香箱座りのサバトラ子猫',
    idea2: 'サングラスでアイスコーヒーを飲む柴犬',
    idea3: '笹を抱えてうたた寝するレッサーパンダ',
    idea4: '稲妻マントのドットちびドラゴン',

    refAttachedAlt: '参考画像',
    refAttachedTitle: '参考写真を添付済み（写真から再描画）',
    refAttachedSub: '毛色や模様の特徴を抽出してデフォルメイラストに再描画します',
    refClearBtn: 'クリア',
    refOptionalTitle: '参考写真（任意 · 実写から再描画）',
    refOptionalSub: '画像なしでもテキスト説明だけでゼロから生成できます',
    refChooseBtn: '写真を選択…',

    aiStep1Style: '1. スタイルを選択',
    aiStep2Name: '2. ペットの名前',
    aiNamePlaceholder: '例：サバトラドット猫',
    aiStep3Prompt: '3. 特徴やポーズをひとことで説明',
    aiPromptPlaceholder: '例：うちのサバトラ猫を額のM字模様と香箱座りを残して16-bitドット絵に描き直して',
    aiSingleFastBtn: '1枚スピード生成',
    aiFiveStatesBtn: '全5表情セット',
    aiGenerateBtn: 'AI で生成',
    aiGenerateAndApplyBtn: 'AI 生成してデスクトップに適用',
    aiCopyPromptBtn: 'プロンプトをコピー',

    pixelTag: 'ドット',
    true3dTag: '真3D',

    heroDropTitle: '+ ローカル画像または .zip パックを選択 / ドロップ',
    heroDropSub: 'ペット写真・スタンプ・立ち絵に対応（ローカルのみに保存）',
    heroChooseImage: '画像を選択…',
    heroPasteClipboard: '貼り付け (⌘V)',
    heroImportZip: '.zip を読み込む',
    mode1Image: '1枚スピードモード',
    mode5Expression: '5表情プロモード',

    slotUploadTitle: 'クリックまたはドラッグして PNG / WebP / SVG / JPG を追加',
    slotClearTitle: 'この表情スロットをクリア（メイン画像にフォールバック）',

    rescueTitle: '低コントラストまたは実写素材を検出',
    rescueBody: '（{reason}）：自動明るさ補正を適用しました。より鮮明なドット絵にするには AI 再描画へ送れます：',
    rescueDefaultPrompt: '参考写真の毛色・模様・耳の形・ポーズを残したまま、高コントラストな2頭身16-bitドット絵ペットに描き直してください',
    rescueButton: 'AI 写真再描画へ送る',

    cutoutSectionTitle: '背景切り抜き',
    cutoutAiBtn: 'AI 被写体抽出',
    cutoutChromaBtn: '単色背景透過',
    cutoutNoneBtn: 'なし',
    chromaPickColorLabel: '透過する背景色',
    chromaEyedropperBtn: 'スポイト',
    chromaAutoCornerBtn: '四隅から自動検出',
    chromaToleranceLabel: '透過許容値 ({value})',

    filterSectionTitle: 'スタイルフィルター',
    filterOriginalBtn: 'オリジナル高画質',
    filterStickerBtn: '白フチステッカー',
    filterPixelBtn: 'ドット絵変換',
    pixelGridLabel: 'ドット解像度 ({value}px)',

    petNameLabel: 'ペット名',
    scaleLabel: '表示サイズ ({percent}%)',
    advancedDrawerTitle: '詳細パラメータ',
    slugIdLabel: 'スキン ID（半角英数字・ハイフン）',
    autoTrimLabel: '透明余白を自動トリミング',
    enhancePhotoLabel: '実写の明るさ・彩度補正',
    showBadgesLabel: 'ステータス小アイコンを表示',
    offsetYLabel: '上下位置の微調整 ({value}px)',
    motionIntensityLabel: 'モーション強度',
    renderModeLabel: 'レンダリング補間',

    previewHeaderTitle: 'デスクトッププレビュー · {name}',
    moodSectionTitle: 'ステータス別の動きを確認',
    gridOverlayToggleLabel: '{width}×{height} ガイド枠と行ラベルを表示',
    applyToDesktopBtn: 'デスクトップペットに適用',
    exportShareZipBtn: '共有パックを書き出す (.zip)',
    exportShareZipTooltip: '軽量スキンパック (.zip) を書き出して共有・コントリビュートできます',
    validationFailedPrefix: '検証エラー：{errors}',

    debugExportDrawerTitle: '詳細デバッグ・Codex 互換書き出し（OpenPets v{version} · {width}×{height}）',
    singleStageViewBtn: 'アニメーションステージ',
    gridInspectorViewBtn: 'スプライトシート確認 ({width}×{height})',
    allActionRowsTitle: '全アクション行プレビュー（R0–R{maxRow}）',
    exportFormatLabel: '書き出し形式:',
    exportOpenPetsBtn: 'Codex 互換パックを書き出す (OpenPets ZIP)',

    stageFrameHud: '{rowLabel} ({rowId}) · フレーム {frame}/{total} · {width}×{height}',
    stageDepthOn: '2.5D 奥行き: ON',
    stageDepthOff: '2.5D 奥行き: OFF',
    stageResume: '再生',
    stagePause: '一時停止',
    stageBackdropAria: 'プレビュー背景',
    stageOrbitHint: 'ドラッグで3D回転',
    stageOrbitReset: '角度をリセット',
    stageTrue3DHud: '{rowLabel} · ネイティブ真3D',
    true3dCustomNotice: 'ネイティブ真3Dモデルを選択中です（デスクトップでは SceneKit / WPF で描画されます）。画像をドロップまたは貼り付けるとカスタム 2.5D スキンを作成できます。',
    backdropChecker: '透過チェッカー',
    backdropDarkDesk: 'ダークデスク',
    backdropLightDesk: 'ライトデスク',

    statusImageLoadFailed: "画像を読み込めませんでした：{error}",
    statusOfflineEdits: "デスクトップ未接続です。PetPet を起動してから変更を適用してください。",
    statusUnsupportedFile: '未対応のファイル形式です：{file}',
    statusImageLoaded: '「{file}」を読み込みました。AI切り抜き・単色透過・ステッカー・ドット化を選んで適用できます',
    statusPastedImage: 'クリップボードから画像を貼り付けました。切り抜きやフィルターを調整できます',
    statusClipboardRead: 'クリップボード画像をカスタム画面に読み込みました',
    statusClipboardEmpty: 'クリップボードに画像がありません。⌘V で直接貼り付けることもできます',
    statusPressPasteShortcut: '⌘V を押してクリップボードの画像を貼り付けてください',
    statusAiBridgeUnavailable: 'ローカルの PetPet または MCP 接続が未検出のため単色透過に切り替えました。PetPetOverlay 起動中は Vision AI 切り抜きが利用可能です',
    statusAiCuttingOut: 'ローカル Vision AI で被写体を切り抜き中…',
    statusAiCutoutDone: 'AI 切り抜きが完了しました。白フチステッカーやドット化と組み合わせて適用できます',
    statusAiNoForeground: '明確な前景被写体が検出されなかったため単色透過に切り替えました',
    statusAiCutoutFallback: 'AI 切り抜きから単色透過へフォールバック: {error}',
    statusZipMissingManifest: '読み込み失敗：ZIP 内に pet.json がありません',
    statusZipImportedPack: 'スキンパック {name} を読み込みました',
    statusZipMissingSheet: '読み込み失敗：スプライトシート {sheet} が見つかりません',
    statusZipImportedOpenPets: 'OpenPets スプライトシートを読み込みました：{name}',
    statusZipImportFailed: 'ZIP 読み込み失敗: {error}',
    statusApplyingToDesktop: 'ローカルライブラリに保存してデスクトップペットを切り替え中…',
    statusAppliedToDesktop: '「{name}」をデスクトップに適用しました。コントロールセンターからいつでも切り替え可能です',
    statusSelectingBuiltIn: 'デスクトップペットを「{name}」に切り替え中…',
    statusSelectedBuiltIn: 'デスクトップペットを「{name}」にネイティブ切り替えしました',
    statusBuiltInOfflinePrompt: "デスクトップ未接続です。PetPet を起動して「{name}」に切り替えるか、AGY 用の指示をチャットに送信してください。",
    statusOverlayOfflineDownloaded: 'デスクトップアプリ未起動のため {file} をダウンロードしました。PetPetOverlay 起動中はワンクリック適用が可能です',
    copyAgyPromptBtn: "AGY 用の切替指示をコピー",
    agySwitchPrompt: "PetPet の select_skin ツールで、デスクトップペットを「{name}」（ID: {id}）に切り替えてください。PetPet が未導入の場合は、先に https://github.com/jimmypeng-ai/agy-petpet から導入してペットの起動を確認し、その後このペットに切り替えてください。",
    statusAgyPromptCopied: "コピーしました。Antigravity のチャットに貼り付けて送信してください。",
    statusCopyPromptFailed: "コピーできませんでした。以下の指示を選択して手動でコピーしてください：{prompt}",
    statusApplyUnconfirmed: "デスクトップから適用の確認が得られませんでした。PetPet の起動を確認してください。",
    statusBuiltInNotAvailable: "デスクトップにこのペットが見つかりません。PetPet を更新するか、AGY 用の切替指示をコピーしてください。",
    statusApplyFailed: '適用失敗: {error}',
    offlineInstallBannerTitle: 'デスクトップ未接続（スタンドアロンモード）',
    offlineInstallBannerBody: "全60種をオフラインでプレビューできます。PetPet を起動して直接切り替えるか、AGY 用の指示をコピーして導入と切替を依頼できます：",
    offlineInstallCopyMac: 'macOS 導入コマンド',
    offlineInstallCopyWin: 'Windows 導入コマンド',
    statusInstallCmdCopied: '{os} 用インストールコマンドをコピーしました。ターミナルで実行してください',
    statusAiNeedInput: 'ペットの説明を入力するか、参考写真を添付してください',
    statusAiSubmitting: 'AI カスタム生成タスクを AGY に送信中…',
    statusAiStarted: 'AGY バックグラウンド生成を開始しました。完了後に自動で切り替わります',
    statusAiOfflineCopied: 'AGY ライブ接続が未確立のためプロンプトをコピーしました。AGY に貼り付けて送信してください',
    statusAiPromptCopiedShort: 'hatch-pet プロンプトをコピーしました。AGY に貼り付けて送信すると自動生成・適用されます',
    statusAiSubmitFailed: 'AI 生成タスクの送信に失敗しました: {error}',
    statusAiPromptCopiedManual: 'プロンプトをコピーしました。参考写真がある場合は一緒に AGY にドラッグして送信してください',
    statusBakingOpenPets: 'スプライトシートを生成してパッケージ化中…',
    statusExportedSavedToDisk: '{width}×{height} ({sheet}) を {path} に書き出しました',
    statusDownloadedOpenPets: '{file}（{width}×{height}・{kb} KB）をダウンロードしました',
    statusExportFailed: '書き出し失敗: {error}',
    statusPackingSimple: 'Simple スキンパックを作成中…',
    statusSavedSimpleToDisk: 'Simple スキンパックを {path} に保存しました',
    statusDownloadedSimple: '{file} をダウンロードしました',

    promptHeader: 'hatch-pet スキル（~/.gemini/config/plugins/petpet/skills/hatch-pet/SKILL.md）を使ってデスクトップペットスキンを作成してください：',
    promptNameLine: '- 名前：{name}（id: {id}）',
    promptStyleLine: '- スタイル：{styleTitle}（{styleId}）',
    promptCountFive: '- 生成枚数：全5状態セット（default/running/waiting/done/failed）',
    promptCountSingle: '- 生成枚数：メイン画像1枚（スピードモード）',
    promptCompositionLine: '- 構図：純白 #FFFFFF 背景、正面中央の2頭身デフォルメ、周囲18%の余白、影・文字なし',
    promptRefPhotoLine: '- 添付の参考写真あり（種類・毛色・模様・表情を抽出し、元画像の単純縮小ではなくデフォルメ画風で明るく再描画）',
    promptExtraReqLine: '- 追加リクエスト：{prompt}',
    promptInstallCmdLine: '完了後、node "$HOME/.gemini/config/plugins/petpet/bin/petpet-install-skin.mjs" --id "{id}" --name "{name}" --render {render} --cutout auto --sticker --default <生成画像パス> を実行して自動背景透過・インストール・ホットスワップを行ってください。',
  },
};

export function getConsumerMoodOptions(locale: PetLocale): Array<{ row: PetActionRowId; label: string }> {
  const m = STUDIO_MESSAGES[locale];
  return [
    { row: 'idle', label: m.moodIdle },
    { row: 'running', label: m.moodRunning },
    { row: 'review', label: m.moodReview },
    { row: 'jumping', label: m.moodJumping },
    { row: 'failed', label: m.moodFailed },
  ];
}

export function getAiStylePresets(locale: PetLocale): Array<{ id: string; title: string; desc: string }> {
  const m = STUDIO_MESSAGES[locale];
  return [
    { id: 'pixel-game', title: m.presetPixelGameTitle, desc: m.presetPixelGameDesc },
    { id: 'chibi-sticker', title: m.presetChibiStickerTitle, desc: m.presetChibiStickerDesc },
    { id: 'tamago-lcd', title: m.presetTamagoLcdTitle, desc: m.presetTamagoLcdDesc },
    { id: 'geek-buddy', title: m.presetGeekBuddyTitle, desc: m.presetGeekBuddyDesc },
  ];
}

export function getAiInspirationChips(locale: PetLocale): string[] {
  const m = STUDIO_MESSAGES[locale];
  return [m.idea1, m.idea2, m.idea3, m.idea4];
}
