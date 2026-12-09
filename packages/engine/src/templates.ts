import type { ExpressionSlotId, SimplePackManifest } from './spec.js';
import { ANIMAL_TEMPLATES } from './templates-animals.js';
import { ARCADE_TEMPLATES } from './templates-arcade.js';
import { LIFESTYLE_TEMPLATES } from './templates-lifestyle.js';
import { MASCOT_TEMPLATES } from './templates-mascots.js';
import { PIXEL_MON_TEMPLATES } from './templates-pixel-mons.js';

export interface StarterTemplate {
  manifest: SimplePackManifest;
  /** Map of slot -> SVG markup string (CC0-1.0 original art). */
  svgs: Partial<Record<ExpressionSlotId, string>>;
}

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function makePixelBot(mood: ExpressionSlotId): string {
  let antennaColor = '#38bdf8';
  let visorContent = `
    <rect x="54" y="62" width="14" height="16" rx="4" fill="#22d3ee"/>
    <rect x="92" y="62" width="14" height="16" rx="4" fill="#22d3ee"/>
    <rect x="72" y="78" width="16" height="6" rx="3" fill="#38bdf8"/>
  `;
  let chestCore = `<rect x="64" y="117" width="32" height="12" rx="4" fill="#38bdf8"/>`;

  if (mood === 'running') {
    antennaColor = '#4ade80';
    visorContent = `
      <polygon points="52,60 68,69 52,78" fill="#4ade80"/>
      <polygon points="108,60 92,69 108,78" fill="#4ade80"/>
      <rect x="64" y="81" width="32" height="4" rx="2" fill="#22d3ee"/>
    `;
    chestCore = `
      <rect x="62" y="117" width="10" height="12" rx="2" fill="#4ade80"/>
      <rect x="75" y="117" width="10" height="12" rx="2" fill="#22d3ee"/>
      <rect x="88" y="117" width="10" height="12" rx="2" fill="#4ade80"/>
    `;
  } else if (mood === 'waiting') {
    antennaColor = '#fbbf24';
    visorContent = `
      <rect x="54" y="67" width="14" height="6" rx="3" fill="#fbbf24"/>
      <rect x="92" y="67" width="14" height="6" rx="3" fill="#fbbf24"/>
      <circle cx="80" cy="80" r="4" fill="#fbbf24"/>
    `;
    chestCore = `<rect x="64" y="117" width="32" height="12" rx="4" fill="#fbbf24"/>`;
  } else if (mood === 'done') {
    antennaColor = '#34d399';
    visorContent = `
      <path d="M53 72 Q61 60 69 72" fill="none" stroke="#34d399" stroke-width="5" stroke-linecap="round"/>
      <path d="M91 72 Q99 60 107 72" fill="none" stroke="#34d399" stroke-width="5" stroke-linecap="round"/>
      <path d="M70 80 Q80 88 90 80" fill="none" stroke="#34d399" stroke-width="4" stroke-linecap="round"/>
    `;
    chestCore = `<rect x="64" y="117" width="32" height="12" rx="4" fill="#34d399"/>`;
  } else if (mood === 'failed') {
    antennaColor = '#ef4444';
    visorContent = `
      <path d="M55 61 L69 75 M69 61 L55 75" stroke="#ef4444" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M91 61 L105 75 M105 61 L91 75" stroke="#ef4444" stroke-width="4.5" stroke-linecap="round"/>
      <rect x="66" y="81" width="28" height="4" rx="2" fill="#f87171"/>
    `;
    chestCore = `<rect x="64" y="117" width="32" height="12" rx="4" fill="#ef4444"/>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160">
    <rect x="74" y="14" width="12" height="10" rx="3" fill="${antennaColor}"/>
    <rect x="77" y="24" width="6" height="12" fill="#475569"/>
    <rect x="34" y="36" width="92" height="70" rx="18" fill="#1e293b" stroke="#0f172a" stroke-width="4"/>
    <rect x="44" y="48" width="72" height="44" rx="10" fill="#0f172a"/>
    ${visorContent}
    <rect x="24" y="58" width="10" height="24" rx="4" fill="#64748b"/>
    <rect x="126" y="58" width="10" height="24" rx="4" fill="#64748b"/>
    <rect x="46" y="108" width="68" height="30" rx="10" fill="#334155" stroke="#0f172a" stroke-width="4"/>
    ${chestCore}
    <rect x="54" y="138" width="16" height="12" rx="4" fill="#0f172a"/>
    <rect x="90" y="138" width="16" height="12" rx="4" fill="#0f172a"/>
  </svg>`;
}

function makeCloudSlime(mood: ExpressionSlotId): string {
  let eyes = `
    <ellipse cx="62" cy="86" rx="7" ry="9" fill="#0f172a"/>
    <circle cx="60" cy="83" r="2.5" fill="#fff"/>
    <ellipse cx="98" cy="86" rx="7" ry="9" fill="#0f172a"/>
    <circle cx="96" cy="83" r="2.5" fill="#fff"/>
    <path d="M72 99 Q80 106 88 99" fill="none" stroke="#0f172a" stroke-width="3.5" stroke-linecap="round"/>
  `;
  let extra = '';
  let bodyFill = '#6ee7b7';

  if (mood === 'running') {
    eyes = `
      <path d="M53 82 L68 87 L53 92" fill="none" stroke="#0f172a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M107 82 L92 87 L107 92" fill="none" stroke="#0f172a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M73 101 Q80 96 87 101" fill="none" stroke="#0f172a" stroke-width="3.5" stroke-linecap="round"/>
    `;
    extra = `<path d="M26 70 Q80 58 134 70 L132 79 Q80 68 28 79 Z" fill="#f97316"/>`;
  } else if (mood === 'waiting') {
    eyes = `
      <path d="M54 88 Q62 93 70 88" fill="none" stroke="#0f172a" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M90 88 Q98 93 106 88" fill="none" stroke="#0f172a" stroke-width="3.5" stroke-linecap="round"/>
      <circle cx="80" cy="102" r="4" fill="#0f172a"/>
    `;
  } else if (mood === 'done') {
    eyes = `
      <path d="M53 89 Q62 78 71 89" fill="none" stroke="#0f172a" stroke-width="4" stroke-linecap="round"/>
      <path d="M89 89 Q98 78 107 89" fill="none" stroke="#0f172a" stroke-width="4" stroke-linecap="round"/>
      <path d="M69 98 Q80 112 91 98 Z" fill="#fb7185" stroke="#0f172a" stroke-width="3"/>
    `;
    extra = `<circle cx="48" cy="96" r="6" fill="#fda4af" opacity="0.8"/><circle cx="112" cy="96" r="6" fill="#fda4af" opacity="0.8"/>`;
  } else if (mood === 'failed') {
    bodyFill = '#fca5a5';
    eyes = `
      <path d="M55 80 L69 92 M69 80 L55 92" stroke="#0f172a" stroke-width="4" stroke-linecap="round"/>
      <path d="M91 80 L105 92 M105 80 L91 92" stroke="#0f172a" stroke-width="4" stroke-linecap="round"/>
      <path d="M70 105 Q75 99 80 105 Q85 111 90 105" fill="none" stroke="#0f172a" stroke-width="3.5" stroke-linecap="round"/>
    `;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160">
    <path d="M24 106 C20 74 42 42 80 42 C118 42 140 74 136 106 C133 130 110 138 80 138 C50 138 27 130 24 106 Z" fill="${bodyFill}" stroke="#065f46" stroke-width="4"/>
    <ellipse cx="56" cy="59" rx="14" ry="7" transform="rotate(-18 56 59)" fill="#ffffff" opacity="0.55"/>
    ${extra}
    ${eyes}
  </svg>`;
}

function makeCatTerminal(mood: ExpressionSlotId): string {
  let face = `
    <circle cx="64" cy="70" r="5" fill="#0f172a"/>
    <circle cx="96" cy="70" r="5" fill="#0f172a"/>
    <polygon points="77,76 83,76 80,80" fill="#fb7185"/>
    <path d="M73 82 Q76.5 86 80 82 Q83.5 86 87 82" fill="none" stroke="#0f172a" stroke-width="2.8" stroke-linecap="round"/>
  `;
  let screen = `<text x="50" y="122" font-family="monospace" font-size="16" font-weight="bold" fill="#34d399">&gt;_ ok</text>`;

  if (mood === 'running') {
    face = `
      <path d="M58 67 L70 71 L58 75" fill="none" stroke="#0f172a" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M102 67 L90 71 L102 75" fill="none" stroke="#0f172a" stroke-width="3.2" stroke-linecap="round"/>
      <polygon points="77,76 83,76 80,80" fill="#fb7185"/>
    `;
    screen = `<text x="46" y="122" font-family="monospace" font-size="15" font-weight="bold" fill="#38bdf8">&gt; run()</text>`;
  } else if (mood === 'waiting') {
    face = `
      <line x1="58" y1="70" x2="70" y2="70" stroke="#0f172a" stroke-width="3.2" stroke-linecap="round"/>
      <line x1="90" y1="70" x2="102" y2="70" stroke="#0f172a" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="80" cy="81" r="3" fill="#0f172a"/>
    `;
    screen = `<text x="48" y="122" font-family="monospace" font-size="15" font-weight="bold" fill="#fbbf24">? wait</text>`;
  } else if (mood === 'done') {
    face = `
      <path d="M58 72 Q64 63 70 72" fill="none" stroke="#0f172a" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M90 72 Q96 63 102 72" fill="none" stroke="#0f172a" stroke-width="3.2" stroke-linecap="round"/>
      <polygon points="77,76 83,76 80,80" fill="#fb7185"/>
      <path d="M72 82 Q80 90 88 82" fill="none" stroke="#0f172a" stroke-width="2.8" stroke-linecap="round"/>
    `;
    screen = `<text x="48" y="122" font-family="monospace" font-size="15" font-weight="bold" fill="#a7f3d0">✓ done</text>`;
  } else if (mood === 'failed') {
    face = `
      <path d="M59 65 L69 75 M69 65 L59 75" stroke="#dc2626" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M91 65 L101 75 M101 65 L91 75" stroke="#dc2626" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M74 84 Q80 79 86 84" fill="none" stroke="#0f172a" stroke-width="2.8" stroke-linecap="round"/>
    `;
    screen = `<text x="48" y="122" font-family="monospace" font-size="15" font-weight="bold" fill="#f87171">! err</text>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160">
    <polygon points="46,54 52,26 70,44" fill="#f8fafc" stroke="#0f172a" stroke-width="3.5" stroke-linejoin="round"/>
    <polygon points="114,54 108,26 90,44" fill="#f8fafc" stroke="#0f172a" stroke-width="3.5" stroke-linejoin="round"/>
    <polygon points="51,48 54,34 64,44" fill="#fda4af"/>
    <polygon points="109,48 106,34 96,44" fill="#fda4af"/>
    <ellipse cx="80" cy="70" rx="38" ry="30" fill="#f8fafc" stroke="#0f172a" stroke-width="3.5"/>
    ${face}
    <rect x="30" y="92" width="100" height="50" rx="10" fill="#1e293b" stroke="#0f172a" stroke-width="4"/>
    <rect x="38" y="100" width="84" height="34" rx="6" fill="#0f172a"/>
    ${screen}
  </svg>`;
}

const CORE_TEMPLATES: StarterTemplate[] = [
  {
    manifest: {
      id: 'pixel-bot',
      displayName: '像素机器人',
      description: '5-expression retro cyan coding bot with expressive LED visor.',
      author: 'petpet',
      license: 'CC0-1.0',
      theme: '复古街机像素',
      format: 'simple',
      renderMode: 'pixel',
      intensity: 'normal',
      showBadges: true,
      states: {
        default: 'default.svg',
        running: 'running.svg',
        waiting: 'waiting.svg',
        done: 'done.svg',
        failed: 'failed.svg',
      },
      reactions: {
        running: { bubble: '正在写代码...' },
        waiting: { bubble: '等你确认中' },
        done: { bubble: '搞定啦！' },
        failed: { bubble: '这里报错了' },
      },
    },
    svgs: {
      default: makePixelBot('default'),
      running: makePixelBot('running'),
      waiting: makePixelBot('waiting'),
      done: makePixelBot('done'),
      failed: makePixelBot('failed'),
    },
  },
  {
    manifest: {
      id: 'cloud-slime',
      displayName: '云朵史莱姆',
      description: '5-expression starter: squishy mint slime with distinct state faces.',
      author: 'petpet',
      license: 'CC0-1.0',
      theme: '元气食玩甜品',
      format: 'simple',
      renderMode: 'smooth',
      intensity: 'bouncy',
      showBadges: true,
      states: {
        default: 'default.svg',
        running: 'running.svg',
        waiting: 'waiting.svg',
        done: 'done.svg',
        failed: 'failed.svg',
      },
      reactions: {
        running: { bubble: '全力干活中！' },
        waiting: { bubble: '下一步怎么做？' },
        done: { bubble: '任务完成 ✨' },
        failed: { bubble: '哎呀出错了！' },
      },
    },
    svgs: {
      default: makeCloudSlime('default'),
      running: makeCloudSlime('running'),
      waiting: makeCloudSlime('waiting'),
      done: makeCloudSlime('done'),
      failed: makeCloudSlime('failed'),
    },
  },
  {
    manifest: {
      id: 'cat-terminal',
      displayName: '终端猫咪',
      description: '5-expression mascot: tiny cat peeking out of a live terminal monitor.',
      author: 'petpet',
      license: 'CC0-1.0',
      theme: '极客桌面搭子',
      format: 'simple',
      renderMode: 'smooth',
      intensity: 'normal',
      showBadges: true,
      states: {
        default: 'default.svg',
        running: 'running.svg',
        waiting: 'waiting.svg',
        done: 'done.svg',
        failed: 'failed.svg',
      },
      reactions: {
        running: { bubble: '> running tools...' },
        waiting: { bubble: '? need your input' },
        done: { bubble: '✓ all passed!' },
        failed: { bubble: '! check stderr' },
      },
    },
    svgs: {
      default: makeCatTerminal('default'),
      running: makeCatTerminal('running'),
      waiting: makeCatTerminal('waiting'),
      done: makeCatTerminal('done'),
      failed: makeCatTerminal('failed'),
    },
  },
];

const FEATURED_ORDER = [
  'ember-sprite',
  'volt-bun',
  'aqua-shell',
  'sprout-dino',
  'star-drake',
  'frost-pengu',
  'magma-golem',
  'shadow-imp',
  'tamago-chick',
  'slime-king',
  'chest-mimic',
  'mushroom-kin',
  'alien-invader',
  'ghost-shell',
  'pixel-bot',
  'cat-terminal',
  'keycap-mech',
  'gpu-furnace',
  'cyber-octopus',
  'rubber-ducky',
  'coffee-spirit',
  'shiba-coder',
  'capy-zen',
  'red-panda',
  'axolotl-axl',
  'mecha-hamster',
  'boba-duck',
  'onigiri-san',
  'taiyaki-fish',
  'cloud-slime',
];

const ALL_TEMPLATE_MAP = new Map<string, StarterTemplate>(
  [
    ...CORE_TEMPLATES,
    ...MASCOT_TEMPLATES,
    ...ANIMAL_TEMPLATES,
    ...PIXEL_MON_TEMPLATES,
    ...ARCADE_TEMPLATES,
    ...LIFESTYLE_TEMPLATES,
  ].map((tpl) => [tpl.manifest.id, tpl]),
);

export const STARTER_TEMPLATES: StarterTemplate[] = FEATURED_ORDER
  .map((id) => ALL_TEMPLATE_MAP.get(id))
  .filter((tpl): tpl is StarterTemplate => Boolean(tpl));

export function getTemplateDataUrls(template: StarterTemplate): Partial<Record<ExpressionSlotId, string>> {
  const out: Partial<Record<ExpressionSlotId, string>> = {};
  for (const [slot, svg] of Object.entries(template.svgs) as [ExpressionSlotId, string][]) {
    if (svg) out[slot] = svgToDataUrl(svg);
  }
  return out;
}
