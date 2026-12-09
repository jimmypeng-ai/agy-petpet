import type { ExpressionSlotId } from './spec.js';
import type { StarterTemplate } from './templates.js';

function makeKeycapMech(mood: ExpressionSlotId): string {
  let rgb = '#22d3ee';
  let capColor = '#f8fafc';
  let legend = `
    <rect x="52" y="54" width="10" height="4" fill="#0f172a"/>
    <rect x="60" y="58" width="8" height="4" fill="#0f172a"/>
    <rect x="52" y="62" width="10" height="4" fill="#0f172a"/>
    <rect x="86" y="66" width="18" height="4" fill="#0f172a"/>
  `;
  let capOffset = 0;

  if (mood === 'running') {
    rgb = '#a855f7';
    capOffset = 6;
    legend = `
      <rect x="50" y="56" width="12" height="6" fill="#0284c7"/>
      <rect x="96" y="56" width="12" height="6" fill="#a855f7"/>
      <rect x="70" y="66" width="20" height="4" fill="#0f172a"/>
    `;
  } else if (mood === 'waiting') {
    rgb = '#fbbf24';
    legend = `
      <rect x="54" y="58" width="12" height="4" fill="#0f172a"/>
      <rect x="94" y="58" width="12" height="4" fill="#0f172a"/>
      <rect x="76" y="68" width="8" height="6" fill="#b45309"/>
    `;
  } else if (mood === 'done') {
    rgb = '#34d399';
    legend = `
      <rect x="52" y="60" width="14" height="4" fill="#059669"/>
      <rect x="56" y="56" width="6" height="4" fill="#059669"/>
      <rect x="94" y="60" width="14" height="4" fill="#059669"/>
      <rect x="98" y="56" width="6" height="4" fill="#059669"/>
      <rect x="70" y="68" width="20" height="6" fill="#10b981"/>
    `;
  } else if (mood === 'failed') {
    rgb = '#ef4444';
    capColor = '#fee2e2';
    legend = `
      <rect x="52" y="54" width="4" height="4" fill="#dc2626"/>
      <rect x="60" y="54" width="4" height="4" fill="#dc2626"/>
      <rect x="56" y="58" width="4" height="4" fill="#dc2626"/>
      <rect x="52" y="62" width="4" height="4" fill="#dc2626"/>
      <rect x="60" y="62" width="4" height="4" fill="#dc2626"/>
      <rect x="96" y="54" width="4" height="4" fill="#dc2626"/>
      <rect x="104" y="54" width="4" height="4" fill="#dc2626"/>
      <rect x="100" y="58" width="4" height="4" fill="#dc2626"/>
      <rect x="96" y="62" width="4" height="4" fill="#dc2626"/>
      <rect x="104" y="62" width="4" height="4" fill="#dc2626"/>
    `;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160" shape-rendering="crispEdges">
    <!-- Switch housing & RGB glow -->
    <rect x="28" y="96" width="104" height="28" fill="#1e293b" stroke="#0f172a" stroke-width="4"/>
    <rect x="34" y="106" width="92" height="12" fill="${rgb}"/>
    <!-- Feet -->
    <rect x="46" y="124" width="18" height="14" fill="#0f172a"/>
    <rect x="96" y="124" width="18" height="14" fill="#0f172a"/>
    <!-- Sculpted keycap top -->
    <g transform="translate(0 ${capOffset})">
      <rect x="32" y="34" width="96" height="68" fill="#0f172a"/>
      <rect x="36" y="38" width="88" height="60" fill="#cbd5e1"/>
      <rect x="44" y="42" width="72" height="42" fill="${capColor}"/>
      ${legend}
    </g>
  </svg>`;
}

function makeGpuFurnace(mood: ExpressionSlotId): string {
  let fanColor = '#38bdf8';
  let ledColor = '#22c55e';
  let extra = '';

  if (mood === 'running') {
    fanColor = '#22d3ee';
    ledColor = '#38bdf8';
    extra = `
      <rect x="44" y="24" width="16" height="14" fill="#f97316"/>
      <rect x="100" y="20" width="16" height="18" fill="#facc15"/>
    `;
  } else if (mood === 'waiting') {
    fanColor = '#94a3b8';
    ledColor = '#fbbf24';
  } else if (mood === 'done') {
    fanColor = '#34d399';
    ledColor = '#10b981';
    extra = `<rect x="28" y="38" width="104" height="6" fill="#34d399"/>`;
  } else if (mood === 'failed') {
    fanColor = '#ef4444';
    ledColor = '#ef4444';
    extra = `<rect x="66" y="18" width="28" height="14" fill="#64748b"/>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160" shape-rendering="crispEdges">
    <!-- PCIe gold pins as feet -->
    <rect x="44" y="114" width="10" height="16" fill="#facc15" stroke="#0f172a" stroke-width="2"/>
    <rect x="58" y="114" width="10" height="16" fill="#facc15" stroke="#0f172a" stroke-width="2"/>
    <rect x="92" y="114" width="10" height="16" fill="#facc15" stroke="#0f172a" stroke-width="2"/>
    <rect x="106" y="114" width="10" height="16" fill="#facc15" stroke="#0f172a" stroke-width="2"/>
    <!-- GPU shroud -->
    <rect x="18" y="44" width="124" height="72" fill="#0f172a"/>
    <rect x="22" y="48" width="116" height="64" fill="#1e293b"/>
    <rect x="26" y="52" width="108" height="6" fill="#334155"/>
    <!-- Power LED -->
    <rect x="118" y="52" width="12" height="6" fill="${ledColor}"/>
    <!-- Dual Cooling Fans -->
    <rect x="30" y="64" width="40" height="40" fill="#0f172a"/>
    <rect x="90" y="64" width="40" height="40" fill="#0f172a"/>
    <rect x="36" y="70" width="28" height="28" fill="${fanColor}"/>
    <rect x="96" y="70" width="28" height="28" fill="${fanColor}"/>
    <rect x="46" y="80" width="8" height="8" fill="#0f172a"/>
    <rect x="106" y="80" width="8" height="8" fill="#0f172a"/>
    ${extra}
  </svg>`;
}

function makeRedPanda(mood: ExpressionSlotId): string {
  let eyes = `
    <circle cx="64" cy="64" r="5" fill="#0f172a"/>
    <circle cx="62.5" cy="62" r="1.8" fill="#ffffff"/>
    <circle cx="96" cy="64" r="5" fill="#0f172a"/>
    <circle cx="94.5" cy="62" r="1.8" fill="#ffffff"/>
    <path d="M74 79 Q80 85 86 79" fill="none" stroke="#451a03" stroke-width="2.6" stroke-linecap="round"/>
  `;
  let bamboo = `
    <rect x="108" y="74" width="9" height="46" rx="4" transform="rotate(14 108 74)" fill="#22c55e" stroke="#14532d" stroke-width="2.5"/>
    <ellipse cx="122" cy="76" rx="9" ry="4" transform="rotate(-24 122 76)" fill="#4ade80"/>
  `;

  if (mood === 'running') {
    eyes = `
      <path d="M58 60 L70 64 L58 68" fill="none" stroke="#0f172a" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M102 60 L90 64 L102 68" fill="none" stroke="#0f172a" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M74 80 Q80 76 86 80" fill="none" stroke="#451a03" stroke-width="2.6" stroke-linecap="round"/>
    `;
  } else if (mood === 'waiting') {
    eyes = `
      <circle cx="64" cy="64" r="5" fill="#0f172a"/>
      <line x1="90" y1="64" x2="102" y2="64" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/>
      <circle cx="80" cy="81" r="3" fill="#451a03"/>
    `;
  } else if (mood === 'done') {
    eyes = `
      <path d="M58 66 Q64 57 70 66" fill="none" stroke="#0f172a" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M90 66 Q96 57 102 66" fill="none" stroke="#0f172a" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M72 79 Q80 88 88 79 Z" fill="#fb7185" stroke="#451a03" stroke-width="2.2"/>
    `;
    bamboo = `
      <!-- Iconic red panda both paws raised cheer! -->
      <ellipse cx="38" cy="74" rx="10" ry="14" transform="rotate(-28 38 74)" fill="#451a03"/>
      <ellipse cx="122" cy="74" rx="10" ry="14" transform="rotate(28 122 74)" fill="#451a03"/>
    `;
  } else if (mood === 'failed') {
    eyes = `
      <path d="M59 59 L69 69 M69 59 L59 69" stroke="#dc2626" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M91 59 L101 69 M101 59 L91 69" stroke="#dc2626" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M72 82 Q80 77 88 82" fill="none" stroke="#451a03" stroke-width="2.8" stroke-linecap="round"/>
    `;
    bamboo = '';
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160">
    <!-- Striped bushy tail -->
    <path d="M108 118 C136 106 146 78 130 68 C118 62 110 82 104 102 Z" fill="#c2410c" stroke="#451a03" stroke-width="3.5"/>
    <path d="M122 86 L136 92 M116 102 L130 110" stroke="#7c2d12" stroke-width="6" stroke-linecap="round"/>
    <!-- Ears -->
    <circle cx="46" cy="40" r="12" fill="#f8fafc" stroke="#451a03" stroke-width="3.2"/>
    <circle cx="114" cy="40" r="12" fill="#f8fafc" stroke="#451a03" stroke-width="3.2"/>
    <circle cx="46" cy="40" r="6" fill="#9a3412"/>
    <circle cx="114" cy="40" r="6" fill="#9a3412"/>
    <!-- Body -->
    <ellipse cx="80" cy="114" rx="30" ry="26" fill="#451a03" stroke="#292524" stroke-width="3"/>
    <ellipse cx="80" cy="112" rx="18" ry="18" fill="#c2410c"/>
    <!-- Head -->
    <ellipse cx="80" cy="66" rx="38" ry="30" fill="#c2410c" stroke="#451a03" stroke-width="3.5"/>
    <!-- White cheek & eyebrow patches -->
    <ellipse cx="64" cy="53" rx="6" ry="3.5" fill="#fffbeb"/>
    <ellipse cx="96" cy="53" rx="6" ry="3.5" fill="#fffbeb"/>
    <ellipse cx="52" cy="70" rx="10" ry="8" fill="#fffbeb"/>
    <ellipse cx="108" cy="70" rx="10" ry="8" fill="#fffbeb"/>
    <ellipse cx="80" cy="76" rx="14" ry="10" fill="#fffbeb"/>
    <ellipse cx="80" cy="73" rx="4.5" ry="3" fill="#1e293b"/>
    ${eyes}
    ${bamboo}
  </svg>`;
}

function makeOnigiriSan(mood: ExpressionSlotId): string {
  let eyes = `
    <rect x="64" y="64" width="8" height="10" fill="#0f172a"/>
    <rect x="88" y="64" width="8" height="10" fill="#0f172a"/>
    <rect x="54" y="74" width="8" height="5" fill="#fda4af"/>
    <rect x="98" y="74" width="8" height="5" fill="#fda4af"/>
    <rect x="74" y="76" width="12" height="4" fill="#0f172a"/>
  `;
  let topping = '';

  if (mood === 'running') {
    eyes = `
      <rect x="62" y="62" width="10" height="6" fill="#0f172a"/>
      <rect x="88" y="62" width="10" height="6" fill="#0f172a"/>
      <rect x="74" y="76" width="12" height="4" fill="#0f172a"/>
    `;
    topping = `<rect x="20" y="96" width="10" height="6" fill="#ffffff"/><rect x="130" y="88" width="10" height="6" fill="#ffffff"/>`;
  } else if (mood === 'waiting') {
    eyes = `
      <rect x="64" y="66" width="8" height="6" fill="#0f172a"/>
      <rect x="88" y="66" width="8" height="6" fill="#0f172a"/>
    `;
  } else if (mood === 'done') {
    eyes = `
      <rect x="60" y="66" width="12" height="4" fill="#0f172a"/>
      <rect x="64" y="62" width="4" height="4" fill="#0f172a"/>
      <rect x="88" y="66" width="12" height="4" fill="#0f172a"/>
      <rect x="92" y="62" width="4" height="4" fill="#0f172a"/>
      <rect x="74" y="74" width="12" height="8" fill="#fb7185"/>
    `;
    topping = `<rect x="70" y="20" width="20" height="12" fill="#f97316" stroke="#0f172a" stroke-width="2"/><rect x="84" y="14" width="10" height="8" fill="#ef4444"/>`;
  } else if (mood === 'failed') {
    eyes = `
      <rect x="62" y="62" width="4" height="4" fill="#dc2626"/>
      <rect x="70" y="62" width="4" height="4" fill="#dc2626"/>
      <rect x="66" y="66" width="4" height="4" fill="#dc2626"/>
      <rect x="62" y="70" width="4" height="4" fill="#dc2626"/>
      <rect x="70" y="70" width="4" height="4" fill="#dc2626"/>
      <rect x="88" y="62" width="4" height="4" fill="#dc2626"/>
      <rect x="96" y="62" width="4" height="4" fill="#dc2626"/>
      <rect x="92" y="66" width="4" height="4" fill="#dc2626"/>
      <rect x="88" y="70" width="4" height="4" fill="#dc2626"/>
      <rect x="96" y="70" width="4" height="4" fill="#dc2626"/>
    `;
    topping = `<rect x="94" y="42" width="16" height="16" fill="#ef4444" opacity="0.25"/>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160" shape-rendering="crispEdges">
    <!-- Stepped pixel rounded triangle rice-ball -->
    <rect x="66" y="30" width="28" height="10" fill="#0f172a"/>
    <rect x="54" y="40" width="52" height="16" fill="#0f172a"/>
    <rect x="42" y="56" width="76" height="24" fill="#0f172a"/>
    <rect x="30" y="80" width="100" height="44" fill="#0f172a"/>
    <rect x="68" y="34" width="24" height="10" fill="#ffffff"/>
    <rect x="58" y="44" width="44" height="14" fill="#ffffff"/>
    <rect x="46" y="58" width="68" height="24" fill="#ffffff"/>
    <rect x="34" y="82" width="92" height="38" fill="#ffffff"/>
    <!-- Roasted nori seaweed wrap -->
    <rect x="52" y="88" width="56" height="36" fill="#14532d" stroke="#0f172a" stroke-width="3"/>
    <!-- Sesame speckles -->
    <rect x="74" y="42" width="4" height="4" fill="#475569"/>
    <rect x="84" y="48" width="4" height="4" fill="#475569"/>
    <!-- Tiny legs -->
    <rect x="58" y="124" width="12" height="14" fill="#0f172a"/>
    <rect x="90" y="124" width="12" height="14" fill="#0f172a"/>
    ${eyes}
    ${topping}
  </svg>`;
}

function makeTaiyakiFish(mood: ExpressionSlotId): string {
  let crust = '#f59e0b';
  let eye = `
    <circle cx="54" cy="74" r="6" fill="#451a03"/>
    <circle cx="52" cy="72" r="2.2" fill="#ffffff"/>
    <path d="M58 88 Q65 93 72 88" fill="none" stroke="#451a03" stroke-width="2.8" stroke-linecap="round"/>
  `;
  let extra = '';

  if (mood === 'running') {
    eye = `
      <path d="M48 70 L59 74 L48 78" fill="none" stroke="#451a03" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M58 88 Q66 84 72 88" fill="none" stroke="#451a03" stroke-width="2.8" stroke-linecap="round"/>
    `;
    extra = `<circle cx="136" cy="54" r="5" fill="#bae6fd"/><circle cx="144" cy="44" r="4" fill="#bae6fd"/>`;
  } else if (mood === 'waiting') {
    eye = `
      <line x1="48" y1="74" x2="60" y2="74" stroke="#451a03" stroke-width="3" stroke-linecap="round"/>
      <circle cx="62" cy="89" r="3.5" fill="#451a03"/>
    `;
  } else if (mood === 'done') {
    eye = `
      <path d="M48 76 Q54 67 60 76" fill="none" stroke="#451a03" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M56 87 Q65 95 74 87 Z" fill="#fb7185" stroke="#451a03" stroke-width="2"/>
    `;
    extra = `<circle cx="76" cy="34" r="14" fill="#4ade80" stroke="#14532d" stroke-width="3"/><circle cx="80" cy="24" r="4.5" fill="#f43f5e"/>`;
  } else if (mood === 'failed') {
    crust = '#b45309';
    eye = `
      <path d="M49 69 L59 79 M59 69 L49 79" stroke="#ef4444" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M56 90 Q64 85 72 90" fill="none" stroke="#451a03" stroke-width="2.8" stroke-linecap="round"/>
    `;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160">
    <!-- Top & bottom crispy fins -->
    <path d="M68 48 C74 30 96 30 100 48 Z" fill="#d97706" stroke="#451a03" stroke-width="3.5"/>
    <!-- Forked waffle tail -->
    <path d="M110 78 L142 56 C144 68 140 76 130 82 C140 88 144 96 142 108 L110 86 Z" fill="${crust}" stroke="#451a03" stroke-width="3.5" stroke-linejoin="round"/>
    <!-- Fish waffle body -->
    <ellipse cx="74" cy="82" rx="46" ry="36" fill="${crust}" stroke="#451a03" stroke-width="4"/>
    <!-- Red bean swirl highlight & waffle scales -->
    <path d="M78 68 C84 74 84 90 78 96 M90 64 C96 72 96 92 90 100 M102 68 C107 75 107 89 102 96" fill="none" stroke="#b45309" stroke-width="3.2" stroke-linecap="round"/>
    <ellipse cx="44" cy="84" rx="5.5" ry="3.2" fill="#fda4af" opacity="0.8"/>
    ${eye}
    ${extra}
  </svg>`;
}

export const LIFESTYLE_TEMPLATES: StarterTemplate[] = [
  {
    manifest: {
      id: 'keycap-mech',
      displayName: '机械键帽灵',
      description: 'Tactile pixel mechanical keycap buddy with RGB underglow.',
      author: 'petpet',
      license: 'CC0-1.0',
      theme: '极客桌面搭子',
      format: 'simple',
      renderMode: 'pixel',
      intensity: 'bouncy',
      showBadges: true,
      states: { default: 'default.svg', running: 'running.svg', waiting: 'waiting.svg', done: 'done.svg', failed: 'failed.svg' },
      reactions: {
        running: { bubble: '轴体连击触发中！' },
        waiting: { bubble: 'RGB 呼吸灯待机中' },
        done: { bubble: '手感清脆一击必中！' },
        failed: { bubble: '按到 ERR 键帽啦！' },
      },
    },
    svgs: {
      default: makeKeycapMech('default'),
      running: makeKeycapMech('running'),
      waiting: makeKeycapMech('waiting'),
      done: makeKeycapMech('done'),
      failed: makeKeycapMech('failed'),
    },
  },
  {
    manifest: {
      id: 'gpu-furnace',
      displayName: '显卡小灶台',
      description: 'Dual-fan pixel GPU buddy roaring with turbo compute.',
      author: 'petpet',
      license: 'CC0-1.0',
      theme: '极客桌面搭子',
      format: 'simple',
      renderMode: 'pixel',
      intensity: 'normal',
      showBadges: true,
      states: { default: 'default.svg', running: 'running.svg', waiting: 'waiting.svg', done: 'done.svg', failed: 'failed.svg' },
      reactions: {
        running: { bubble: '风扇拉满算力狂飙！' },
        waiting: { bubble: '零转静音待机中' },
        done: { bubble: '绿灯亮起满帧跑通' },
        failed: { bubble: '显卡过热冒烟啦！' },
      },
    },
    svgs: {
      default: makeGpuFurnace('default'),
      running: makeGpuFurnace('running'),
      waiting: makeGpuFurnace('waiting'),
      done: makeGpuFurnace('done'),
      failed: makeGpuFurnace('failed'),
    },
  },
  {
    manifest: {
      id: 'red-panda',
      displayName: '抱竹小熊猫',
      description: 'Sweet cinnamon red panda raising paws to cheer you on.',
      author: 'petpet',
      license: 'CC0-1.0',
      theme: '治愈萌宠森友',
      format: 'simple',
      renderMode: 'smooth',
      intensity: 'bouncy',
      showBadges: true,
      states: { default: 'default.svg', running: 'running.svg', waiting: 'waiting.svg', done: 'done.svg', failed: 'failed.svg' },
      reactions: {
        running: { bubble: '抱着竹笋冲刺中！' },
        waiting: { bubble: '啃口叶子等你回复' },
        done: { bubble: '举高双手太棒啦！' },
        failed: { bubble: '吓得竹子都掉了…' },
      },
    },
    svgs: {
      default: makeRedPanda('default'),
      running: makeRedPanda('running'),
      waiting: makeRedPanda('waiting'),
      done: makeRedPanda('done'),
      failed: makeRedPanda('failed'),
    },
  },
  {
    manifest: {
      id: 'onigiri-san',
      displayName: '海苔饭团君',
      description: 'Crisp pixel rice ball wrapped in crunchy green nori.',
      author: 'petpet',
      license: 'CC0-1.0',
      theme: '元气食玩甜品',
      format: 'simple',
      renderMode: 'pixel',
      intensity: 'bouncy',
      showBadges: true,
      states: { default: 'default.svg', running: 'running.svg', waiting: 'waiting.svg', done: 'done.svg', failed: 'failed.svg' },
      reactions: {
        running: { bubble: '饭团咕噜噜滚动中' },
        waiting: { bubble: '裹紧海苔乖乖等你' },
        done: { bubble: '加一颗炸虾完成！' },
        failed: { bubble: '谁咬了我一角…' },
      },
    },
    svgs: {
      default: makeOnigiriSan('default'),
      running: makeOnigiriSan('running'),
      waiting: makeOnigiriSan('waiting'),
      done: makeOnigiriSan('done'),
      failed: makeOnigiriSan('failed'),
    },
  },
  {
    manifest: {
      id: 'taiyaki-fish',
      displayName: '红豆鲷鱼烧',
      description: 'Golden sweet waffle pastry fish buddy.',
      author: 'petpet',
      license: 'CC0-1.0',
      theme: '元气食玩甜品',
      format: 'simple',
      renderMode: 'smooth',
      intensity: 'normal',
      showBadges: true,
      states: { default: 'default.svg', running: 'running.svg', waiting: 'waiting.svg', done: 'done.svg', failed: 'failed.svg' },
      reactions: {
        running: { bubble: '香甜出炉加速中！' },
        waiting: { bubble: '红豆馅保温中…' },
        done: { bubble: '配上抹茶冰淇淋完成！' },
        failed: { bubble: '烤过头有点焦啦！' },
      },
    },
    svgs: {
      default: makeTaiyakiFish('default'),
      running: makeTaiyakiFish('running'),
      waiting: makeTaiyakiFish('waiting'),
      done: makeTaiyakiFish('done'),
      failed: makeTaiyakiFish('failed'),
    },
  },
];
