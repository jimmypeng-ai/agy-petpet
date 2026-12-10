import type { SkinStyleEffect } from './chroma.js';
import type { MotionIntensity } from './motion.js';
import type { ExpressionSlotId, PetActionRowId } from './spec.js';

export type PetLocale = 'zh-CN' | 'en' | 'ja';
export type PetLanguageSetting = 'system' | PetLocale;

export const SUPPORTED_PET_LOCALES: readonly PetLocale[] = ['zh-CN', 'en', 'ja'] as const;
export const SUPPORTED_LANGUAGE_SETTINGS: readonly PetLanguageSetting[] = [
  'system',
  'zh-CN',
  'en',
  'ja',
] as const;

/**
 * Resolves any BCP-47 / POSIX locale tag or shorthand to a supported PetLocale.
 * Maps `zh*` -> `'zh-CN'`, `ja*` -> `'ja'`, and defaults everything else to `'en'`.
 */
export function resolvePetLocale(input?: string | null): PetLocale {
  if (!input || typeof input !== 'string') {
    return 'en';
  }
  const normalized = input.trim().toLowerCase().replace(/_/g, '-');
  if (!normalized) {
    return 'en';
  }
  if (normalized === 'zh' || normalized.startsWith('zh-')) {
    return 'zh-CN';
  }
  if (normalized.startsWith('zh')) {
    return 'zh-CN';
  }
  if (normalized === 'ja' || normalized.startsWith('ja-') || normalized.startsWith('ja')) {
    return 'ja';
  }
  return 'en';
}

/**
 * Normalizes a persisted language preference string into a valid PetLanguageSetting.
 */
export function normalizePetLanguageSetting(input?: string | null): PetLanguageSetting {
  if (!input || typeof input !== 'string') {
    return 'system';
  }
  const trimmed = input.trim();
  if (!trimmed || trimmed.toLowerCase() === 'system') {
    return 'system';
  }
  const lower = trimmed.toLowerCase().replace(/_/g, '-');
  if (lower.startsWith('zh')) return 'zh-CN';
  if (lower.startsWith('ja')) return 'ja';
  if (lower.startsWith('en')) return 'en';
  return 'system';
}

/**
 * Resolves a `PetLanguageSetting` (`'system' | PetLocale`) using an optional system language tag.
 */
export function resolvePetLanguageSetting(
  setting?: string | null,
  systemLocale?: string | null,
): PetLocale {
  const normalized = normalizePetLanguageSetting(setting);
  if (normalized === 'system') {
    return resolvePetLocale(systemLocale);
  }
  return normalized;
}

export const CANONICAL_SKIN_THEMES = [
  '原生真 3D 精选',
  '元素像素幻兽',
  '治愈绘本插画',
  '潮玩盲盒 3D',
  '赛博极客搭子',
  '元气甜品拟人',
  '二次元奇幻宠',
  '国潮东方瑞兽',
  '复古街机像素',
  '毛毡针织治愈',
] as const;

export type CanonicalSkinTheme = (typeof CANONICAL_SKIN_THEMES)[number];

export const SKIN_THEME_TRANSLATIONS: Record<PetLocale, Record<CanonicalSkinTheme, string>> = {
  'zh-CN': {
    '原生真 3D 精选': '原生真 3D 精选',
    '元素像素幻兽': '元素像素幻兽',
    '治愈绘本插画': '治愈绘本插画',
    '潮玩盲盒 3D': '潮玩盲盒 3D',
    '赛博极客搭子': '赛博极客搭子',
    '元气甜品拟人': '元气甜品拟人',
    '二次元奇幻宠': '二次元奇幻宠',
    '国潮东方瑞兽': '国潮东方瑞兽',
    '复古街机像素': '复古街机像素',
    '毛毡针织治愈': '毛毡针织治愈',
  },
  en: {
    '原生真 3D 精选': 'Native True 3D',
    '元素像素幻兽': 'Elemental Pixel Mons',
    '治愈绘本插画': 'Cozy Storybook',
    '潮玩盲盒 3D': 'Designer Toy 3D',
    '赛博极客搭子': 'Cyber Geek Buddies',
    '元气甜品拟人': 'Sweet Treats',
    '二次元奇幻宠': 'Anime Fantasy',
    '国潮东方瑞兽': 'Eastern Mythic Beasts',
    '复古街机像素': 'Retro Arcade Pixel',
    '毛毡针织治愈': 'Felted & Knitted Plush',
  },
  ja: {
    '原生真 3D 精选': 'ネイティブ真 3D',
    '元素像素幻兽': 'エレメンタルドット幻獣',
    '治愈绘本插画': '癒やし絵本イラスト',
    '潮玩盲盒 3D': 'デザイナートイ 3D',
    '赛博极客搭子': 'サイバーギーク相棒',
    '元气甜品拟人': '元気スイーツキャラ',
    '二次元奇幻宠': 'アニメファンタジー',
    '国潮东方瑞兽': '東洋瑞獣モチーフ',
    '复古街机像素': 'レトロアーケードドット',
    '毛毡针织治愈': '羊毛フェルト・編みぐるみ',
  },
};

const EXTRA_THEME_ALIASES: Record<PetLocale, Record<string, string>> = {
  'zh-CN': {
    '全部': '全部',
    '本地定制': '本地定制',
    '内置精选': '内置精选',
    'Codex 皮肤': 'Codex 皮肤',
    'Studio 导出': 'Studio 导出',
    '三维实验工坊': '三维实验工坊',
    '元气食玩甜品': '元气食玩甜品',
    '极客桌面搭子': '极客桌面搭子',
    '治愈萌宠森友': '治愈萌宠森友',
    '精选皮肤': '精选皮肤',
    '精选宠物': '精选宠物',
    '其他主题': '其他主题',
  },
  en: {
    '全部': 'All',
    '本地定制': 'Local Custom',
    '内置精选': 'Built-in',
    'Codex 皮肤': 'Codex Skins',
    'Studio 导出': 'Studio Exports',
    '三维实验工坊': '3D Model Lab',
    '元气食玩甜品': 'Sweet Treats',
    '极客桌面搭子': 'Cyber Geek Buddies',
    '治愈萌宠森友': 'Cozy Forest Critters',
    '精选皮肤': 'Featured Skins',
    '精选宠物': 'Featured Pets',
    '其他主题': 'Other Themes',
  },
  ja: {
    '全部': 'すべて',
    '本地定制': 'ローカルカスタム',
    '内置精选': '内蔵コレクション',
    'Codex 皮肤': 'Codex スキン',
    'Studio 导出': 'Studio 書き出し',
    '三维实验工坊': '3D モデルラボ',
    '元气食玩甜品': '元気スイーツキャラ',
    '极客桌面搭子': 'サイバーギーク相棒',
    '治愈萌宠森友': '癒やしアニマル仲間',
    '精选皮肤': '注目スキン',
    '精选宠物': '注目ペット',
    '其他主题': 'その他のテーマ',
  },
};

export function translateSkinTheme(theme: string, locale: PetLocale): string {
  const canonical = SKIN_THEME_TRANSLATIONS[locale][theme as CanonicalSkinTheme];
  if (canonical) return canonical;
  return EXTRA_THEME_ALIASES[locale][theme] ?? theme;
}

export const ACTION_ROW_TRANSLATIONS: Record<PetLocale, Record<PetActionRowId, string>> = {
  'zh-CN': {
    idle: '待机',
    'running-right': '向右跑',
    'running-left': '向左跑',
    waving: '打招呼',
    jumping: '庆祝跳跃',
    failed: '报错',
    waiting: '等待中',
    running: '干活中',
    review: '审阅中',
    'look-1': '视线 0°~157.5°',
    'look-2': '视线 180°~337.5°',
  },
  en: {
    idle: 'Idle',
    'running-right': 'Running Right',
    'running-left': 'Running Left',
    waving: 'Waving',
    jumping: 'Jumping / Done',
    failed: 'Failed / Error',
    waiting: 'Waiting',
    running: 'Working',
    review: 'Reviewing',
    'look-1': 'Look Directions 1-8 (0°–157.5°)',
    'look-2': 'Look Directions 9-16 (180°–337.5°)',
  },
  ja: {
    idle: '待機',
    'running-right': '右へ走る',
    'running-left': '左へ走る',
    waving: '挨拶',
    jumping: 'ジャンプ / 完了',
    failed: 'エラー',
    waiting: '確認待ち',
    running: '作業中',
    review: 'レビュー中',
    'look-1': '視線 1-8 (0°〜157.5°)',
    'look-2': '視線 9-16 (180°〜337.5°)',
  },
};

export function translateActionRow(rowId: PetActionRowId, locale: PetLocale): string {
  return ACTION_ROW_TRANSLATIONS[locale][rowId];
}

export type PetLocomotionProfileId =
  | 'loafCalm'
  | 'floatOrbit'
  | 'jellyBounce'
  | 'mechKeystroke'
  | 'agileTrot'
  | 'perchSnap';

export const PET_LOCOMOTION_PROFILES: readonly PetLocomotionProfileId[] = [
  'loafCalm',
  'floatOrbit',
  'jellyBounce',
  'mechKeystroke',
  'agileTrot',
  'perchSnap',
] as const;

export const LOCOMOTION_LABELS: Record<PetLocale, Record<PetLocomotionProfileId, string>> = {
  'zh-CN': {
    loafCalm: '稳重蹲卧',
    floatOrbit: '悬浮环绕',
    jellyBounce: '果冻弹跳',
    mechKeystroke: '机械节拍',
    agileTrot: '轻快小跑',
    perchSnap: '灵巧停驻',
  },
  en: {
    loafCalm: 'Calm Loaf',
    floatOrbit: 'Floating Orbit',
    jellyBounce: 'Jelly Bounce',
    mechKeystroke: 'Mechanical Cadence',
    agileTrot: 'Agile Trot',
    perchSnap: 'Perch & Hop',
  },
  ja: {
    loafCalm: 'おっとり香箱座り',
    floatOrbit: 'ふわり浮遊',
    jellyBounce: 'ぷるぷるバウンス',
    mechKeystroke: 'メカニックステップ',
    agileTrot: '軽快トロット',
    perchSnap: 'ちょこんとステップ',
  },
};

export function translateLocomotionProfile(
  profileId: PetLocomotionProfileId,
  locale: PetLocale,
): string {
  return LOCOMOTION_LABELS[locale][profileId];
}

export interface SharedUiLabels {
  language: string;
  languageSystem: string;
  languageZhCN: string;
  languageEn: string;
  languageJa: string;
  compactZhCN: string;
  compactEn: string;
  compactJa: string;
  allThemes: string;
  localCustom: string;
  builtInFeatured: string;
  pixelBadge: string;
  true3DBadge: string;
  inUseBadge: string;
  stateIdle: string;
  stateWalking: string;
  stateWaving: string;
  stateThinking: string;
  stateWorking: string;
  stateWaiting: string;
  stateCompleted: string;
  stateFailed: string;
  stateSleeping: string;
  slotDefault: string;
  slotRunning: string;
  slotWaiting: string;
  slotDone: string;
  slotFailed: string;
  slotRequired: string;
  slotOptional: string;
  intensitySubtle: string;
  intensityNormal: string;
  intensityBouncy: string;
  renderSmooth: string;
  renderPixel: string;
  cutoutAi: string;
  cutoutChroma: string;
  cutoutNone: string;
  effectNone: string;
  effectSticker: string;
  effectPixelize: string;
}

export const SHARED_UI_LABELS: Record<PetLocale, SharedUiLabels> = {
  'zh-CN': {
    language: '语言',
    languageSystem: '跟随系统',
    languageZhCN: '简体中文',
    languageEn: 'English',
    languageJa: '日本語',
    compactZhCN: '中文',
    compactEn: 'EN',
    compactJa: '日本語',
    allThemes: '全部',
    localCustom: '本地定制',
    builtInFeatured: '内置精选',
    pixelBadge: '像素',
    true3DBadge: '真3D',
    inUseBadge: '使用中',
    stateIdle: '待机',
    stateWalking: '散步中',
    stateWaving: '打招呼',
    stateThinking: '正在思考',
    stateWorking: '正在执行',
    stateWaiting: '等待确认',
    stateCompleted: '已完成',
    stateFailed: '报错',
    stateSleeping: '休眠中',
    slotDefault: '主图 / Idle',
    slotRunning: '干活 / Run',
    slotWaiting: '等待 / Wait',
    slotDone: '完成 / Done',
    slotFailed: '报错 / Fail',
    slotRequired: '必填',
    slotOptional: '可选',
    intensitySubtle: '克制',
    intensityNormal: '标准',
    intensityBouncy: '活泼',
    renderSmooth: '平滑插画',
    renderPixel: '像素锐利',
    cutoutAi: 'AI 抠主体',
    cutoutChroma: '纯色去底',
    cutoutNone: '不抠图',
    effectNone: '原图高清',
    effectSticker: '白边贴纸',
    effectPixelize: '转像素风',
  },
  en: {
    language: 'Language',
    languageSystem: 'System Default',
    languageZhCN: '简体中文',
    languageEn: 'English',
    languageJa: '日本語',
    compactZhCN: '中文',
    compactEn: 'EN',
    compactJa: '日本語',
    allThemes: 'All',
    localCustom: 'Local Custom',
    builtInFeatured: 'Built-in',
    pixelBadge: 'Pixel',
    true3DBadge: 'True 3D',
    inUseBadge: 'Active',
    stateIdle: 'Idle',
    stateWalking: 'Walking',
    stateWaving: 'Waving',
    stateThinking: 'Thinking',
    stateWorking: 'Working',
    stateWaiting: 'Waiting',
    stateCompleted: 'Completed',
    stateFailed: 'Error',
    stateSleeping: 'Sleeping',
    slotDefault: 'Main / Idle',
    slotRunning: 'Work / Run',
    slotWaiting: 'Wait',
    slotDone: 'Done',
    slotFailed: 'Error / Fail',
    slotRequired: 'Required',
    slotOptional: 'Optional',
    intensitySubtle: 'Subtle',
    intensityNormal: 'Normal',
    intensityBouncy: 'Bouncy',
    renderSmooth: 'Smooth',
    renderPixel: 'Crisp Pixel',
    cutoutAi: 'AI Subject Cutout',
    cutoutChroma: 'Color Key',
    cutoutNone: 'Original',
    effectNone: 'Original HD',
    effectSticker: 'White Outline Sticker',
    effectPixelize: 'Pixelate',
  },
  ja: {
    language: '言語',
    languageSystem: 'システム設定に従う',
    languageZhCN: '简体中文',
    languageEn: 'English',
    languageJa: '日本語',
    compactZhCN: '中文',
    compactEn: 'EN',
    compactJa: '日本語',
    allThemes: 'すべて',
    localCustom: 'ローカルカスタム',
    builtInFeatured: '内蔵コレクション',
    pixelBadge: 'ドット',
    true3DBadge: '真3D',
    inUseBadge: '使用中',
    stateIdle: '待機',
    stateWalking: '散歩中',
    stateWaving: '挨拶',
    stateThinking: '思考中',
    stateWorking: '実行中',
    stateWaiting: '確認待ち',
    stateCompleted: '完了',
    stateFailed: 'エラー',
    stateSleeping: 'スリープ中',
    slotDefault: 'メイン / Idle',
    slotRunning: '作業 / Run',
    slotWaiting: '待機 / Wait',
    slotDone: '完了 / Done',
    slotFailed: 'エラー / Fail',
    slotRequired: '必須',
    slotOptional: '任意',
    intensitySubtle: '控えめ',
    intensityNormal: '標準',
    intensityBouncy: '元気',
    renderSmooth: 'スムーズ',
    renderPixel: 'くっきりドット',
    cutoutAi: 'AI 被写体切り抜き',
    cutoutChroma: '単色背景透過',
    cutoutNone: '切り抜きなし',
    effectNone: 'オリジナル高画質',
    effectSticker: '白フチステッカー',
    effectPixelize: 'ドット絵変換',
  },
};

export function getSharedUiLabels(locale: PetLocale): SharedUiLabels {
  return SHARED_UI_LABELS[locale];
}

export function translateExpressionSlot(
  slot: ExpressionSlotId,
  locale: PetLocale,
): { label: string; hint: string } {
  const ui = SHARED_UI_LABELS[locale];
  switch (slot) {
    case 'default':
      return { label: ui.slotDefault, hint: ui.slotRequired };
    case 'running':
      return { label: ui.slotRunning, hint: ui.slotOptional };
    case 'waiting':
      return { label: ui.slotWaiting, hint: ui.slotOptional };
    case 'done':
      return { label: ui.slotDone, hint: ui.slotOptional };
    case 'failed':
      return { label: ui.slotFailed, hint: ui.slotOptional };
  }
}

export function translateMotionIntensity(intensity: MotionIntensity, locale: PetLocale): string {
  const ui = SHARED_UI_LABELS[locale];
  switch (intensity) {
    case 'subtle':
      return ui.intensitySubtle;
    case 'normal':
      return ui.intensityNormal;
    case 'bouncy':
      return ui.intensityBouncy;
  }
}

export function translateStyleEffect(effect: SkinStyleEffect, locale: PetLocale): string {
  const ui = SHARED_UI_LABELS[locale];
  switch (effect) {
    case 'none':
      return ui.effectNone;
    case 'sticker':
      return ui.effectSticker;
    case 'pixelize':
      return ui.effectPixelize;
  }
}

export type PhotoQualityReasonCode = 'low-res' | 'dim-low-sat' | 'small-size';

export function formatPhotoQualityReason(
  code: PhotoQualityReasonCode,
  width: number,
  height: number,
  locale: PetLocale,
): string {
  switch (locale) {
    case 'zh-CN':
      if (code === 'low-res') return `原图分辨率偏低 (${width}×${height})`;
      if (code === 'dim-low-sat') return '实拍照偏暗/低饱和，直接像素化易糊成灰块';
      return `素材尺寸较小 (${width}×${height})`;
    case 'ja':
      if (code === 'low-res') return `元画像の解像度が低めです (${width}×${height})`;
      if (code === 'dim-low-sat') return '実写写真が暗め・低彩度のため、そのままドット化すると潰れやすい状態です';
      return `画像サイズが小さめです (${width}×${height})`;
    case 'en':
    default:
      if (code === 'low-res') return `Low source resolution (${width}×${height})`;
      if (code === 'dim-low-sat') return 'Dim or low-saturation photo may look muddy when directly pixelated';
      return `Small image dimensions (${width}×${height})`;
  }
}

export const BUILTIN_SKIN_NAMES: Record<PetLocale, Record<string, string>> = {
  'zh-CN': {
    // 6 Flagship True-3D Pets
    'clay-slime-3d': '3D 软陶云朵史莱姆',
    'voxel-shiba-3d': '3D 体素极客柴犬',
    'clay-capy-3d': '3D 软陶佛系水豚',
    'voxel-cat-3d': '3D 体素终端黑猫',
    'clay-bunny-3d': '3D 软陶糯米团兔',
    'voxel-dragon-3d': '3D 体素翡翠幼龙',
    // 54 Built-in 2.5D Registry Skins
    'ember-sprite': '火焰小精灵',
    'volt-bun': '雷电像素兔',
    'aqua-shell': '泡泡水灵龟',
    'sprout-dino': '嫩芽小恐龙',
    'star-drake': '星云小幼龙',
    'slime-king': '皇冠史莱姆',
    'capy-zen': '温泉卡皮巴拉',
    'shiba-coder': '柴犬打工人',
    'red-panda': '抱竹小熊猫',
    'calico-loaf': '揣手三花喵',
    'matcha-frog': '抹茶雨蛙',
    'cream-hedgehog': '奶油小刺猬',
    'astro-bear': '宇航盲盒熊',
    'cloud-bunny': '云朵兔盲盒',
    'mecha-duck': '机甲盲盒鸭',
    'dream-whale': '星海小蓝鲸',
    'sakura-fox': '樱花九尾狐',
    'honey-bee-cub': '蜂蜜小熊崽',
    'cat-terminal': '终端黑客猫',
    'pixel-bot': '赛博小机宝',
    'keycap-mech': '机械键帽灵',
    'cyber-octopus': '八爪并发怪',
    'gpu-furnace': '显卡小炉灵',
    'glitch-fox': '霓虹数据狐',
    'boba-duck': '珍珠奶茶鸭',
    'onigiri-san': '海苔饭团君',
    'taiyaki-fish': '红豆鲷鱼烧',
    'coffee-spirit': '续命拿铁杯',
    'pudding-pup': '焦糖布丁犬',
    'dumpling-bun': '小笼包团子',
    'axolotl-axl': '粉粉六角龙',
    'moon-moth': '月光绒绒蛾',
    'witch-cat': '魔法尖帽喵',
    'crystal-deer': '琉璃小灵鹿',
    'cloud-slime': '云朵精灵泥',
    'lantern-spirit': '灯笼火狐灵',
    'jade-dragon': '翡翠小瑞龙',
    'lion-dance-cub': '醒狮萌团子',
    'bamboo-panda': '国潮竹韵熊',
    'lucky-koi': '锦鲤好运鱼',
    'cloud-qilin': '祥云小麒麟',
    'moon-rabbit': '玉兔捣药团',
    'tamago-chick': '拓麻像素鸡',
    'chest-mimic': '宝箱小怪兽',
    'mushroom-kin': '像素红伞菇',
    'alien-invader': '太空像素蟹',
    'ghost-shell': '幽灵终端君',
    'frost-pengu': '冰晶小企鹅',
    'wool-lamb': '羊毛毡绵羊',
    'crochet-bear': '钩针小泰迪',
    'plush-seal': '团子海豹酱',
    'felt-owl': '毛毡猫头鹰',
    'knit-corgi': '针织柯基团',
    'plush-frog-hat': '蛙帽绒绒鸭',
    // Extra Starter Vector Templates
    'mecha-hamster': '跑轮仓鼠核',
    'rubber-ducky': '黄鸭调试员',
    'magma-golem': '熔岩小石怪',
    'shadow-imp': '暗影小恶魔',
  },
  en: {
    'clay-slime-3d': '3D Clay Cloud Slime',
    'voxel-shiba-3d': '3D Voxel Geek Shiba',
    'clay-capy-3d': '3D Clay Zen Capybara',
    'voxel-cat-3d': '3D Voxel Terminal Cat',
    'clay-bunny-3d': '3D Clay Mochi Bunny',
    'voxel-dragon-3d': '3D Voxel Jade Dragon',
    'ember-sprite': 'Ember Sprite',
    'volt-bun': 'Volt Bunny',
    'aqua-shell': 'Aqua Shell Turtle',
    'sprout-dino': 'Sprout Dino',
    'star-drake': 'Nebula Baby Drake',
    'slime-king': 'Crown Slime',
    'capy-zen': 'Onsen Capybara',
    'shiba-coder': 'Coder Shiba',
    'red-panda': 'Bamboo Red Panda',
    'calico-loaf': 'Calico Cat Loaf',
    'matcha-frog': 'Matcha Rain Frog',
    'cream-hedgehog': 'Cream Hedgehog',
    'astro-bear': 'Astro Vinyl Bear',
    'cloud-bunny': 'Cloud Vinyl Bunny',
    'mecha-duck': 'Mecha Vinyl Duck',
    'dream-whale': 'Starry Baby Whale',
    'sakura-fox': 'Sakura Kitsune',
    'honey-bee-cub': 'Honey Bee Cub',
    'cat-terminal': 'Terminal Hacker Cat',
    'pixel-bot': 'Cyber CRT Bot',
    'keycap-mech': 'Keycap Spirit',
    'cyber-octopus': 'Concurrency Octopus',
    'gpu-furnace': 'GPU Furnace Spirit',
    'glitch-fox': 'Neon Data Fox',
    'boba-duck': 'Boba Milk Tea Duck',
    'onigiri-san': 'Nori Onigiri Buddy',
    'taiyaki-fish': 'Red Bean Taiyaki',
    'coffee-spirit': 'Cat-Foam Latte Mug',
    'pudding-pup': 'Caramel Pudding Pup',
    'dumpling-bun': 'Steamed Dumpling Bun',
    'axolotl-axl': 'Pearl Pink Axolotl',
    'moon-moth': 'Moonlight Luna Moth',
    'witch-cat': 'Starry Witch Kitten',
    'crystal-deer': 'Crystal Antler Fawn',
    'cloud-slime': 'Angel Wing Slime',
    'lantern-spirit': 'Lantern Fox Spirit',
    'jade-dragon': 'Emerald Eastern Dragon',
    'lion-dance-cub': 'Lion Dance Cub',
    'bamboo-panda': 'Jade Scroll Panda',
    'lucky-koi': 'Golden Lucky Koi',
    'cloud-qilin': 'Auspicious Baby Qilin',
    'moon-rabbit': 'Mooncake Jade Rabbit',
    'tamago-chick': 'Handheld Pixel Chick',
    'chest-mimic': 'Treasure Chest Mimic',
    'mushroom-kin': 'Arcade Toadstool',
    'alien-invader': 'Space Pixel Crab',
    'ghost-shell': 'Shades Pixel Ghost',
    'frost-pengu': 'Frost Scarf Penguin',
    'wool-lamb': 'Needle-Felt Lamb',
    'crochet-bear': 'Crochet Teddy Bear',
    'plush-seal': 'Plush Harp Seal',
    'felt-owl': 'Felted Glasses Owl',
    'knit-corgi': 'Knitted Corgi Pup',
    'plush-frog-hat': 'Frog-Beanie Duckling',
    'mecha-hamster': 'Wheel Core Hamster',
    'rubber-ducky': 'Debug Rubber Duck',
    'magma-golem': 'Magma Pebble Golem',
    'shadow-imp': 'Shadow Pixel Imp',
  },
  ja: {
    'clay-slime-3d': '3D クレイ雲スライム',
    'voxel-shiba-3d': '3D ボクセル柴犬',
    'clay-capy-3d': '3D クレイ癒やしカピバラ',
    'voxel-cat-3d': '3D ボクセル黒猫',
    'clay-bunny-3d': '3D クレイもちうさぎ',
    'voxel-dragon-3d': '3D ボクセル翡翠ちび竜',
    'ember-sprite': 'フレイムスプライト',
    'volt-bun': 'エレキドットうさぎ',
    'aqua-shell': 'バブル水霊ガメ',
    'sprout-dino': 'わかばちび恐竜',
    'star-drake': '星雲ちびドラゴン',
    'slime-king': 'クラウンスライム',
    'capy-zen': '温泉カピバラ',
    'shiba-coder': 'エンジニア柴犬',
    'red-panda': '笹だっこレッサーパンダ',
    'calico-loaf': '香箱座り三毛猫',
    'matcha-frog': '抹茶アマガエル',
    'cream-hedgehog': 'クリームハリネズミ',
    'astro-bear': '宇宙飛行士トイベア',
    'cloud-bunny': 'くも耳トイバニー',
    'mecha-duck': 'メカアーマーダック',
    'dream-whale': '星海ちびクジラ',
    'sakura-fox': '桜九尾キツネ',
    'honey-bee-cub': 'ミツバチこぐま',
    'cat-terminal': 'ターミナルハッカー猫',
    'pixel-bot': 'サイバーCRTロボ',
    'keycap-mech': 'メカニカルキーキャップ霊',
    'cyber-octopus': '並列サイバータコ',
    'gpu-furnace': 'GPUクーラー精霊',
    'glitch-fox': 'ネオンデータキツネ',
    'boba-duck': 'タピオカミルクティー鴨',
    'onigiri-san': '海苔おにぎり君',
    'taiyaki-fish': '小倉たい焼き君',
    'coffee-spirit': '猫耳ラテマグ',
    'pudding-pup': 'カラメルプリン犬',
    'dumpling-bun': '小籠包だんご',
    'axolotl-axl': 'ピンクウーパールーパー',
    'moon-moth': '月光もふもふモス',
    'witch-cat': '星空魔女帽こねこ',
    'crystal-deer': '瑠璃ツノ小鹿',
    'cloud-slime': '天使羽ミントスライム',
    'lantern-spirit': '提灯火狐スピリット',
    'jade-dragon': '翡翠ちび瑞龍',
    'lion-dance-cub': '獅子舞ちびだんご',
    'bamboo-panda': '竹韻ジャイアントパンダ',
    'lucky-koi': '開運錦鯉',
    'cloud-qilin': '祥雲ちび麒麟',
    'moon-rabbit': '月餅玉うさぎ',
    'tamago-chick': '携帯機ドットひよこ',
    'chest-mimic': '宝箱ちびミミック',
    'mushroom-kin': 'ドット赤傘キノコ',
    'alien-invader': 'スペースドットクラブ',
    'ghost-shell': 'サングラス幽霊くん',
    'frost-pengu': '氷晶ちびペンギン',
    'wool-lamb': '羊毛フェルト子羊',
    'crochet-bear': 'かぎ針編みテディベア',
    'plush-seal': 'まんまるアザラシ',
    'felt-owl': 'フェルト眼鏡フクロウ',
    'knit-corgi': '編みぐるみコーギー',
    'plush-frog-hat': 'カエル帽もふもふアヒル',
    'mecha-hamster': '回し車コアハムスター',
    'rubber-ducky': 'デバッグラバーダック',
    'magma-golem': 'マグマちびゴーレム',
    'shadow-imp': 'シャドウドットインプ',
  },
};

export function translateSkinName(id: string, locale: PetLocale, fallback?: string): string {
  const cleanId = id.startsWith('hd-') ? id.slice(3) : id;
  const translated = BUILTIN_SKIN_NAMES[locale][cleanId];
  if (translated) {
    return id.startsWith('hd-') ? `${translated} HD` : translated;
  }
  return fallback ?? id;
}

export function translateReactionBubble(
  slot: 'running' | 'waiting' | 'done' | 'failed',
  locale: PetLocale,
): string {
  switch (locale) {
    case 'zh-CN':
      if (slot === 'running') return '正在干活...';
      if (slot === 'waiting') return '等待确认中';
      if (slot === 'done') return '搞定！';
      return '出错啦';
    case 'ja':
      if (slot === 'running') return '作業中...';
      if (slot === 'waiting') return '確認待ち...';
      if (slot === 'done') return '完了！';
      return 'エラー発生';
    case 'en':
    default:
      if (slot === 'running') return 'Working...';
      if (slot === 'waiting') return 'Waiting for input';
      if (slot === 'done') return 'All done!';
      return 'Something failed';
  }
}
