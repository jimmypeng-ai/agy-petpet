import type { ExpressionSlotId } from './spec.js';
import type { StarterTemplate } from './templates.js';

function makeEmberSprite(mood: ExpressionSlotId): string {
  let hoodFill = '#ea580c';
  let hoodDark = '#9a3412';
  let faceFill = '#ffedd5';
  let flameOuter = '#f97316';
  let flameMid = '#facc15';
  let flameCore = '#fef08a';
  let bellyGlow = '#f59e0b';
  let flameShape = `
    <rect x="64" y="12" width="16" height="8" fill="${flameOuter}"/>
    <rect x="60" y="20" width="24" height="8" fill="${flameOuter}"/>
    <rect x="52" y="28" width="44" height="8" fill="${flameOuter}"/>
    <rect x="48" y="36" width="56" height="8" fill="${flameOuter}"/>
    <rect x="64" y="20" width="12" height="8" fill="${flameMid}"/>
    <rect x="56" y="28" width="32" height="8" fill="${flameMid}"/>
    <rect x="56" y="36" width="40" height="8" fill="${flameMid}"/>
    <rect x="64" y="32" width="16" height="12" fill="${flameCore}"/>
  `;
  let face = `
    <rect x="56" y="64" width="8" height="10" fill="#0f172a"/>
    <rect x="92" y="64" width="8" height="10" fill="#0f172a"/>
    <rect x="58" y="65" width="3" height="3" fill="#ffffff"/>
    <rect x="94" y="65" width="3" height="3" fill="#ffffff"/>
    <rect x="48" y="74" width="10" height="6" fill="#fda4af"/>
    <rect x="98" y="74" width="10" height="6" fill="#fda4af"/>
    <rect x="74" y="78" width="10" height="4" fill="#9a3412"/>
  `;
  let extra = '';

  if (mood === 'running') {
    flameOuter = '#0284c7';
    flameMid = '#38bdf8';
    flameCore = '#e0f2fe';
    bellyGlow = '#38bdf8';
    flameShape = `
      <rect x="56" y="8" width="12" height="8" fill="${flameOuter}"/>
      <rect x="76" y="10" width="12" height="8" fill="${flameOuter}"/>
      <rect x="52" y="16" width="44" height="8" fill="${flameOuter}"/>
      <rect x="48" y="24" width="56" height="10" fill="${flameOuter}"/>
      <rect x="48" y="34" width="60" height="10" fill="${flameOuter}"/>
      <rect x="60" y="16" width="28" height="10" fill="${flameMid}"/>
      <rect x="56" y="26" width="40" height="14" fill="${flameMid}"/>
      <rect x="64" y="30" width="20" height="12" fill="${flameCore}"/>
    `;
    face = `
      <rect x="54" y="62" width="6" height="4" fill="#0f172a"/>
      <rect x="60" y="66" width="6" height="4" fill="#0f172a"/>
      <rect x="54" y="70" width="6" height="4" fill="#0f172a"/>
      <rect x="98" y="62" width="6" height="4" fill="#0f172a"/>
      <rect x="92" y="66" width="6" height="4" fill="#0f172a"/>
      <rect x="98" y="70" width="6" height="4" fill="#0f172a"/>
      <rect x="48" y="74" width="10" height="6" fill="#fda4af"/>
      <rect x="98" y="74" width="10" height="6" fill="#fda4af"/>
      <rect x="72" y="76" width="14" height="5" fill="#7c2d12"/>
    `;
  } else if (mood === 'waiting') {
    flameShape = `
      <rect x="72" y="24" width="14" height="8" fill="${flameOuter}"/>
      <rect x="64" y="32" width="30" height="12" fill="${flameOuter}"/>
      <rect x="72" y="30" width="14" height="10" fill="${flameMid}"/>
      <rect x="76" y="34" width="8" height="6" fill="${flameCore}"/>
    `;
    face = `
      <rect x="54" y="66" width="12" height="5" fill="#0f172a"/>
      <rect x="92" y="62" width="10" height="9" fill="#0f172a"/>
      <rect x="94" y="64" width="3" height="3" fill="#ffffff"/>
      <rect x="48" y="74" width="8" height="5" fill="#fda4af"/>
      <rect x="100" y="74" width="8" height="5" fill="#fda4af"/>
      <rect x="76" y="78" width="8" height="6" fill="#9a3412"/>
    `;
    extra = `
      <rect x="120" y="42" width="6" height="6" fill="#fbbf24"/>
      <rect x="130" y="36" width="6" height="6" fill="#fbbf24"/>
    `;
  } else if (mood === 'done') {
    flameShape = `
      <rect x="70" y="6" width="16" height="10" fill="${flameOuter}"/>
      <rect x="56" y="14" width="40" height="10" fill="${flameOuter}"/>
      <rect x="46" y="24" width="64" height="10" fill="${flameOuter}"/>
      <rect x="46" y="34" width="64" height="10" fill="${flameOuter}"/>
      <rect x="64" y="14" width="24" height="12" fill="${flameMid}"/>
      <rect x="54" y="26" width="48" height="16" fill="${flameMid}"/>
      <rect x="64" y="28" width="28" height="14" fill="${flameCore}"/>
    `;
    face = `
      <rect x="52" y="66" width="14" height="4" fill="#0f172a"/>
      <rect x="56" y="62" width="6" height="4" fill="#0f172a"/>
      <rect x="90" y="66" width="14" height="4" fill="#0f172a"/>
      <rect x="94" y="62" width="6" height="4" fill="#0f172a"/>
      <rect x="48" y="73" width="10" height="6" fill="#fb7185"/>
      <rect x="98" y="73" width="10" height="6" fill="#fb7185"/>
      <rect x="70" y="76" width="16" height="8" fill="#fb7185"/>
      <rect x="72" y="75" width="12" height="3" fill="#7c2d12"/>
    `;
    extra = `
      <rect x="24" y="36" width="6" height="6" fill="#fde047"/>
      <rect x="128" y="32" width="6" height="6" fill="#fde047"/>
      <rect x="30" y="24" width="4" height="4" fill="#fef08a"/>
    `;
  } else if (mood === 'failed') {
    hoodFill = '#9f1239';
    hoodDark = '#4c0519';
    faceFill = '#fee2e2';
    bellyGlow = '#ef4444';
    flameOuter = '#64748b';
    flameMid = '#94a3b8';
    flameCore = '#cbd5e1';
    flameShape = `
      <rect x="54" y="16" width="16" height="8" fill="${flameOuter}"/>
      <rect x="82" y="12" width="18" height="8" fill="${flameOuter}"/>
      <rect x="60" y="26" width="32" height="10" fill="${flameMid}"/>
      <rect x="68" y="36" width="20" height="8" fill="${flameCore}"/>
    `;
    face = `
      <rect x="54" y="62" width="4" height="4" fill="#dc2626"/>
      <rect x="62" y="62" width="4" height="4" fill="#dc2626"/>
      <rect x="58" y="66" width="4" height="4" fill="#dc2626"/>
      <rect x="54" y="70" width="4" height="4" fill="#dc2626"/>
      <rect x="62" y="70" width="4" height="4" fill="#dc2626"/>
      <rect x="90" y="62" width="4" height="4" fill="#dc2626"/>
      <rect x="98" y="62" width="4" height="4" fill="#dc2626"/>
      <rect x="94" y="66" width="4" height="4" fill="#dc2626"/>
      <rect x="90" y="70" width="4" height="4" fill="#dc2626"/>
      <rect x="98" y="70" width="4" height="4" fill="#dc2626"/>
      <rect x="70" y="78" width="18" height="4" fill="#4c0519"/>
    `;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160" shape-rendering="crispEdges">
    ${flameShape}
    <!-- Hood outline & shell -->
    <rect x="44" y="40" width="72" height="8" fill="#1e293b"/>
    <rect x="36" y="48" width="88" height="42" fill="#1e293b"/>
    <rect x="40" y="44" width="80" height="42" fill="${hoodFill}"/>
    <rect x="108" y="48" width="12" height="36" fill="${hoodDark}"/>
    <!-- Face opening -->
    <rect x="44" y="54" width="68" height="32" fill="${faceFill}"/>
    ${face}
    <!-- Body & arms -->
    <rect x="32" y="90" width="96" height="38" fill="#1e293b"/>
    <rect x="36" y="92" width="16" height="24" fill="${faceFill}"/>
    <rect x="108" y="92" width="16" height="24" fill="${faceFill}"/>
    <rect x="50" y="90" width="60" height="36" fill="${hoodFill}"/>
    <rect x="54" y="92" width="52" height="32" fill="${faceFill}"/>
    <!-- Belly furnace grate -->
    <rect x="66" y="96" width="28" height="24" fill="#1e293b"/>
    <rect x="70" y="100" width="4" height="16" fill="${bellyGlow}"/>
    <rect x="78" y="100" width="4" height="16" fill="${bellyGlow}"/>
    <rect x="86" y="100" width="4" height="16" fill="${bellyGlow}"/>
    <!-- Feet -->
    <rect x="48" y="128" width="22" height="16" fill="#1e293b"/>
    <rect x="90" y="128" width="22" height="16" fill="#1e293b"/>
    <rect x="52" y="128" width="14" height="12" fill="${faceFill}"/>
    <rect x="94" y="128" width="14" height="12" fill="${faceFill}"/>
    ${extra}
  </svg>`;
}

function makeCyberOctopus(mood: ExpressionSlotId): string {
  let bodyFill = '#a855f7';
  let tentacleColor = '#9333ea';
  let eyes = `
    <ellipse cx="64" cy="74" rx="7.5" ry="9.5" fill="#0f172a"/>
    <circle cx="62" cy="70" r="2.8" fill="#ffffff"/>
    <ellipse cx="96" cy="74" rx="7.5" ry="9.5" fill="#0f172a"/>
    <circle cx="94" cy="70" r="2.8" fill="#ffffff"/>
    <ellipse cx="52" cy="84" rx="6" ry="3.5" fill="#f9a8d4" opacity="0.8"/>
    <ellipse cx="108" cy="84" rx="6" ry="3.5" fill="#f9a8d4" opacity="0.8"/>
    <path d="M74 87 Q80 93 86 87" fill="none" stroke="#0f172a" stroke-width="3.2" stroke-linecap="round"/>
  `;
  let extra = '';

  if (mood === 'running') {
    eyes = `
      <rect x="44" y="64" width="72" height="20" rx="8" fill="#0f172a" stroke="#22d3ee" stroke-width="2.8"/>
      <line x1="52" y1="74" x2="72" y2="74" stroke="#22d3ee" stroke-width="3.5" stroke-linecap="round"/>
      <line x1="88" y1="74" x2="108" y2="74" stroke="#22d3ee" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M74 91 Q80 87 86 91" fill="none" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/>
    `;
    extra = `
      <polygon points="134,54 126,68 133,68 125,82 142,64 134,64" fill="#facc15" stroke="#0f172a" stroke-width="2"/>
      <circle cx="26" cy="70" r="7" fill="#38bdf8" stroke="#0f172a" stroke-width="2.5"/>
    `;
  } else if (mood === 'waiting') {
    eyes = `
      <circle cx="64" cy="75" r="7" fill="#0f172a"/>
      <circle cx="62" cy="72" r="2.5" fill="#ffffff"/>
      <path d="M88 73 Q96 69 104 73" fill="none" stroke="#0f172a" stroke-width="3.5" stroke-linecap="round"/>
      <circle cx="80" cy="89" r="4.2" fill="#0f172a"/>
    `;
    extra = `
      <circle cx="122" cy="48" r="3.5" fill="#38bdf8"/>
      <circle cx="132" cy="42" r="4.5" fill="#38bdf8"/>
    `;
  } else if (mood === 'done') {
    eyes = `
      <path d="M55 77 Q64 66 73 77" fill="none" stroke="#0f172a" stroke-width="3.8" stroke-linecap="round"/>
      <path d="M87 77 Q96 66 105 77" fill="none" stroke="#0f172a" stroke-width="3.8" stroke-linecap="round"/>
      <ellipse cx="52" cy="84" rx="6.5" ry="4" fill="#fb7185" opacity="0.85"/>
      <ellipse cx="108" cy="84" rx="6.5" ry="4" fill="#fb7185" opacity="0.85"/>
      <path d="M72 86 Q80 96 88 86 Z" fill="#fb7185" stroke="#0f172a" stroke-width="2.5"/>
    `;
    extra = `
      <polygon points="28,44 31,51 38,52 33,57 34,64 28,60 22,64 23,57 18,52 25,51" fill="#fde047" stroke="#0f172a" stroke-width="1.8"/>
      <polygon points="132,44 135,51 142,52 137,57 138,64 132,60 126,64 127,57 122,52 129,51" fill="#fde047" stroke="#0f172a" stroke-width="1.8"/>
    `;
  } else if (mood === 'failed') {
    bodyFill = '#c084fc';
    tentacleColor = '#7e22ce';
    eyes = `
      <path d="M56 68 L69 75 L56 82" fill="none" stroke="#0f172a" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M104 68 L91 75 L104 82" fill="none" stroke="#0f172a" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M70 91 Q75 86 80 91 Q85 96 90 91" fill="none" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/>
    `;
    extra = `<circle cx="122" cy="112" r="9" fill="#1e293b" opacity="0.75"/><circle cx="131" cy="106" r="6" fill="#334155" opacity="0.65"/>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160">
    <!-- 6 curling tentacles -->
    <path d="M44 96 C26 104 22 124 34 130 C42 134 48 124 46 112" fill="${tentacleColor}" stroke="#0f172a" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M60 102 C48 118 46 136 58 138 C68 140 70 124 68 108" fill="${bodyFill}" stroke="#0f172a" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M76 105 C72 122 76 140 84 140 C92 140 90 122 86 105" fill="${tentacleColor}" stroke="#0f172a" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M100 102 C112 118 114 136 102 138 C92 140 90 124 92 108" fill="${bodyFill}" stroke="#0f172a" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M116 96 C134 104 138 124 126 130 C118 134 112 124 114 112" fill="${tentacleColor}" stroke="#0f172a" stroke-width="3.5" stroke-linecap="round"/>
    <!-- Bulbous head -->
    <ellipse cx="80" cy="70" rx="44" ry="40" fill="${bodyFill}" stroke="#0f172a" stroke-width="4"/>
    <ellipse cx="60" cy="46" rx="14" ry="7" transform="rotate(-22 60 46)" fill="#f3e8ff" opacity="0.65"/>
    ${eyes}
    ${extra}
  </svg>`;
}

function makeRubberDucky(mood: ExpressionSlotId): string {
  let wingPath = `<ellipse cx="62" cy="108" rx="19" ry="12" transform="rotate(-12 62 108)" fill="#facc15" stroke="#0f172a" stroke-width="3.5"/>`;
  let eyes = `
    <circle cx="88" cy="60" r="6" fill="#0f172a"/>
    <circle cx="86" cy="58" r="2.2" fill="#ffffff"/>
    <circle cx="110" cy="60" r="6" fill="#0f172a"/>
    <circle cx="108" cy="58" r="2.2" fill="#ffffff"/>
  `;
  let extra = '';

  if (mood === 'running') {
    eyes = `
      <circle cx="88" cy="60" r="5.5" fill="#0f172a"/>
      <circle cx="110" cy="60" r="5.5" fill="#0f172a"/>
      <line x1="82" y1="52" x2="94" y2="55" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/>
      <line x1="116" y1="52" x2="104" y2="55" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/>
    `;
    extra = `
      <!-- Magnifying glass & tiny green bug -->
      <circle cx="132" cy="96" r="14" fill="#bae6fd" opacity="0.7" stroke="#334155" stroke-width="4"/>
      <circle cx="132" cy="96" r="4.5" fill="#16a34a"/>
      <line x1="120" y1="106" x2="108" y2="120" stroke="#78350f" stroke-width="5" stroke-linecap="round"/>
    `;
  } else if (mood === 'waiting') {
    eyes = `
      <path d="M81 60 Q88 55 95 60" fill="none" stroke="#0f172a" stroke-width="3.5" stroke-linecap="round"/>
      <circle cx="110" cy="60" r="5.5" fill="#0f172a"/>
      <circle cx="108" cy="58" r="2" fill="#ffffff"/>
    `;
    extra = `
      <circle cx="130" cy="40" r="3.5" fill="#64748b"/>
      <circle cx="139" cy="34" r="4.5" fill="#64748b"/>
    `;
  } else if (mood === 'done') {
    eyes = `
      <path d="M81 62 Q88 52 95 62" fill="none" stroke="#0f172a" stroke-width="3.8" stroke-linecap="round"/>
      <path d="M103 62 Q110 52 117 62" fill="none" stroke="#0f172a" stroke-width="3.8" stroke-linecap="round"/>
    `;
    wingPath = `<ellipse cx="56" cy="96" rx="19" ry="11" transform="rotate(-38 56 96)" fill="#fde047" stroke="#0f172a" stroke-width="3.5"/>`;
    extra = `
      <!-- Idea lightbulb -->
      <circle cx="128" cy="28" r="10" fill="#fef08a" stroke="#eab308" stroke-width="3"/>
      <rect x="124" y="38" width="8" height="5" rx="2" fill="#94a3b8"/>
    `;
  } else if (mood === 'failed') {
    eyes = `
      <path d="M83 55 L93 65 M93 55 L83 65" stroke="#dc2626" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M105 55 L115 65 M115 55 L105 65" stroke="#dc2626" stroke-width="3.5" stroke-linecap="round"/>
    `;
    extra = `<polygon points="32,36 42,46 35,48 44,58" fill="none" stroke="#ef4444" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160">
    <!-- Body -->
    <path d="M24 94 C18 118 36 138 78 138 C114 138 130 120 124 98 C118 82 96 76 74 82 C54 88 38 76 26 78 C29 85 26 90 24 94 Z" fill="#fde047" stroke="#0f172a" stroke-width="4" stroke-linejoin="round"/>
    <!-- Head -->
    <circle cx="94" cy="60" r="28" fill="#fef08a" stroke="#0f172a" stroke-width="4"/>
    <!-- Detective cap -->
    <path d="M68 42 C72 24 114 24 120 42 Z" fill="#92400e" stroke="#0f172a" stroke-width="3.2"/>
    <path d="M64 42 L134 45 L118 49 L64 46 Z" fill="#78350f" stroke="#0f172a" stroke-width="3" stroke-linejoin="round"/>
    <!-- Orange bill -->
    <ellipse cx="122" cy="70" rx="15" ry="7.5" fill="#f97316" stroke="#0f172a" stroke-width="3.2"/>
    <ellipse cx="76" cy="70" rx="5.5" ry="3" fill="#fda4af" opacity="0.85"/>
    ${eyes}
    ${wingPath}
    ${extra}
  </svg>`;
}

function makeCoffeeSpirit(mood: ExpressionSlotId): string {
  let steam = `
    <path d="M62 42 Q54 30 64 20" fill="none" stroke="#94a3b8" stroke-width="4" stroke-linecap="round"/>
    <path d="M84 40 Q92 28 82 16" fill="none" stroke="#94a3b8" stroke-width="4" stroke-linecap="round"/>
  `;
  let face = `
    <circle cx="62" cy="84" r="5" fill="#451a03"/>
    <circle cx="94" cy="84" r="5" fill="#451a03"/>
    <circle cx="60" cy="82" r="1.8" fill="#ffffff"/>
    <circle cx="92" cy="82" r="1.8" fill="#ffffff"/>
    <path d="M72 93 Q78 99 84 93" fill="none" stroke="#451a03" stroke-width="3.2" stroke-linecap="round"/>
  `;
  let extra = '';

  if (mood === 'running') {
    steam = `
      <path d="M58 42 Q44 26 60 10" fill="none" stroke="#f97316" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M78 40 Q70 22 84 8" fill="none" stroke="#facc15" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M98 42 Q110 26 98 12" fill="none" stroke="#f97316" stroke-width="4.5" stroke-linecap="round"/>
    `;
    face = `
      <polygon points="56,78 68,84 56,90" fill="#451a03"/>
      <polygon points="100,78 88,84 100,90" fill="#451a03"/>
      <path d="M71 95 Q78 90 85 95" fill="none" stroke="#451a03" stroke-width="3.2" stroke-linecap="round"/>
    `;
  } else if (mood === 'waiting') {
    face = `
      <line x1="56" y1="84" x2="68" y2="84" stroke="#451a03" stroke-width="3.5" stroke-linecap="round"/>
      <line x1="88" y1="84" x2="100" y2="84" stroke="#451a03" stroke-width="3.5" stroke-linecap="round"/>
      <circle cx="78" cy="95" r="3.5" fill="#451a03"/>
    `;
    extra = `<rect x="94" y="24" width="6" height="32" rx="3" transform="rotate(18 94 24)" fill="#cbd5e1" stroke="#475569" stroke-width="2"/>`;
  } else if (mood === 'done') {
    face = `
      <path d="M56 86 Q62 77 68 86" fill="none" stroke="#451a03" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M88 86 Q94 77 100 86" fill="none" stroke="#451a03" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M71 94 Q78 103 85 94 Z" fill="#fb7185" stroke="#451a03" stroke-width="2.2"/>
    `;
    extra = `
      <path d="M54 52 C56 34 98 34 100 52 Z" fill="#ffffff" stroke="#cbd5e1" stroke-width="2.5"/>
      <circle cx="78" cy="34" r="5" fill="#f43f5e"/>
    `;
  } else if (mood === 'failed') {
    face = `
      <path d="M57 79 L67 89 M67 79 L57 89" stroke="#dc2626" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M89 79 L99 89 M99 79 L89 89" stroke="#dc2626" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M68 97 Q73 92 78 97 Q83 102 88 97" fill="none" stroke="#451a03" stroke-width="3" stroke-linecap="round"/>
    `;
    extra = `<ellipse cx="44" cy="134" rx="18" ry="6" fill="#78350f"/>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160">
    ${steam}
    <!-- Legs -->
    <line x1="62" y1="124" x2="62" y2="138" stroke="#451a03" stroke-width="5" stroke-linecap="round"/>
    <line x1="94" y1="124" x2="94" y2="138" stroke="#451a03" stroke-width="5" stroke-linecap="round"/>
    <!-- Mug handle -->
    <path d="M114 68 C136 68 136 106 114 106" fill="none" stroke="#f8fafc" stroke-width="11" stroke-linecap="round"/>
    <path d="M114 68 C136 68 136 106 114 106" fill="none" stroke="#451a03" stroke-width="4" stroke-linecap="round"/>
    <!-- Mug body -->
    <path d="M40 54 L116 54 L112 114 C111 124 102 128 78 128 C54 128 45 124 44 114 Z" fill="#fef3c7" stroke="#451a03" stroke-width="4" stroke-linejoin="round"/>
    <!-- Bandana / sleeve -->
    <rect x="44" y="102" width="68" height="14" rx="4" fill="#d97706"/>
    <!-- Coffee rim -->
    <ellipse cx="78" cy="54" rx="38" ry="10" fill="#78350f" stroke="#451a03" stroke-width="3.5"/>
    <ellipse cx="78" cy="54" rx="28" ry="6" fill="#92400e"/>
    <ellipse cx="52" cy="92" rx="5.5" ry="3.2" fill="#fda4af" opacity="0.85"/>
    <ellipse cx="104" cy="92" rx="5.5" ry="3.2" fill="#fda4af" opacity="0.85"/>
    ${face}
    ${extra}
  </svg>`;
}

function makeGhostShell(mood: ExpressionSlotId): string {
  let bodyFill = '#e0e7ff';
  let lanternGlow = '#22d3ee';
  let eyes = `
    <rect x="58" y="64" width="10" height="12" fill="#0f172a"/>
    <rect x="92" y="64" width="10" height="12" fill="#0f172a"/>
    <rect x="60" y="66" width="4" height="4" fill="#ffffff"/>
    <rect x="94" y="66" width="4" height="4" fill="#ffffff"/>
    <rect x="52" y="78" width="8" height="6" fill="#fda4af"/>
    <rect x="100" y="78" width="8" height="6" fill="#fda4af"/>
    <rect x="76" y="80" width="8" height="4" fill="#312e81"/>
  `;
  let extra = '';

  if (mood === 'running') {
    lanternGlow = '#4ade80';
    eyes = `
      <rect x="54" y="64" width="14" height="6" fill="#0f172a"/>
      <rect x="92" y="64" width="14" height="6" fill="#0f172a"/>
      <rect x="60" y="70" width="8" height="6" fill="#0f172a"/>
      <rect x="92" y="70" width="8" height="6" fill="#0f172a"/>
      <rect x="74" y="80" width="12" height="4" fill="#312e81"/>
    `;
    extra = `
      <rect x="20" y="74" width="10" height="10" fill="#4ade80"/>
      <rect x="130" y="74" width="10" height="10" fill="#4ade80"/>
    `;
  } else if (mood === 'waiting') {
    lanternGlow = '#fbbf24';
    eyes = `
      <rect x="60" y="66" width="10" height="8" fill="#0f172a"/>
      <rect x="92" y="66" width="10" height="8" fill="#0f172a"/>
      <rect x="76" y="80" width="8" height="6" fill="#312e81"/>
    `;
  } else if (mood === 'done') {
    lanternGlow = '#fde047';
    eyes = `
      <rect x="54" y="68" width="16" height="4" fill="#0f172a"/>
      <rect x="58" y="64" width="8" height="4" fill="#0f172a"/>
      <rect x="90" y="68" width="16" height="4" fill="#0f172a"/>
      <rect x="94" y="64" width="8" height="4" fill="#0f172a"/>
      <rect x="52" y="76" width="10" height="6" fill="#fb7185"/>
      <rect x="98" y="76" width="10" height="6" fill="#fb7185"/>
      <rect x="74" y="78" width="12" height="8" fill="#fb7185"/>
    `;
    extra = `
      <rect x="28" y="32" width="6" height="6" fill="#fde047"/>
      <rect x="124" y="36" width="6" height="6" fill="#fde047"/>
    `;
  } else if (mood === 'failed') {
    bodyFill = '#cbd5e1';
    lanternGlow = '#ef4444';
    eyes = `
      <rect x="56" y="62" width="12" height="14" fill="#0f172a"/>
      <rect x="60" y="66" width="4" height="6" fill="#f87171"/>
      <rect x="92" y="62" width="12" height="14" fill="#0f172a"/>
      <rect x="96" y="66" width="4" height="6" fill="#f87171"/>
      <rect x="74" y="82" width="12" height="8" fill="#0f172a"/>
    `;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160" shape-rendering="crispEdges">
    <!-- Pixel ghost silhouette -->
    <rect x="52" y="24" width="56" height="8" fill="#1e293b"/>
    <rect x="44" y="32" width="72" height="12" fill="#1e293b"/>
    <rect x="36" y="44" width="88" height="72" fill="#1e293b"/>
    <rect x="48" y="28" width="64" height="12" fill="${bodyFill}"/>
    <rect x="40" y="40" width="80" height="72" fill="${bodyFill}"/>
    <!-- Wavy hem -->
    <rect x="36" y="112" width="18" height="14" fill="${bodyFill}" stroke="#1e293b" stroke-width="3"/>
    <rect x="60" y="112" width="18" height="14" fill="${bodyFill}" stroke="#1e293b" stroke-width="3"/>
    <rect x="84" y="112" width="18" height="14" fill="${bodyFill}" stroke="#1e293b" stroke-width="3"/>
    <rect x="108" y="112" width="16" height="14" fill="${bodyFill}" stroke="#1e293b" stroke-width="3"/>
    ${eyes}
    <!-- Handheld soul lantern -->
    <rect x="114" y="92" width="22" height="24" fill="#0f172a"/>
    <rect x="118" y="96" width="14" height="16" fill="${lanternGlow}"/>
    <rect x="122" y="100" width="6" height="8" fill="#ffffff"/>
    ${extra}
  </svg>`;
}

export const MASCOT_TEMPLATES: StarterTemplate[] = [
  {
    manifest: {
      id: 'ember-sprite',
      displayName: '火焰小精灵',
      description: 'Pixel ember sprite with flickering crown flame and belly furnace.',
      author: 'petpet',
      license: 'CC0-1.0',
      theme: '元素像素幻兽',
      format: 'simple',
      renderMode: 'pixel',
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
        running: { bubble: '全功率燃烧中！' },
        waiting: { bubble: '小火苗待命' },
        done: { bubble: '火力全开搞定！' },
        failed: { bubble: '冒烟过热啦！' },
      },
    },
    svgs: {
      default: makeEmberSprite('default'),
      running: makeEmberSprite('running'),
      waiting: makeEmberSprite('waiting'),
      done: makeEmberSprite('done'),
      failed: makeEmberSprite('failed'),
    },
  },
  {
    manifest: {
      id: 'cyber-octopus',
      displayName: '八爪并发怪',
      description: 'Six-tentacled violet octopus wearing a cyber visor for parallel tasks.',
      author: 'petpet',
      license: 'CC0-1.0',
      theme: '极客桌面搭子',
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
        running: { bubble: '多线程并发执行中' },
        waiting: { bubble: '触手待命中…' },
        done: { bubble: '所有分支汇合完成！' },
        failed: { bubble: '触手打结了！' },
      },
    },
    svgs: {
      default: makeCyberOctopus('default'),
      running: makeCyberOctopus('running'),
      waiting: makeCyberOctopus('waiting'),
      done: makeCyberOctopus('done'),
      failed: makeCyberOctopus('failed'),
    },
  },
  {
    manifest: {
      id: 'rubber-ducky',
      displayName: '黄鸭调试员',
      description: 'Classic yellow debugging rubber duck with a detective cap.',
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
        running: { bubble: '正在拿放大镜捉 Bug' },
        waiting: { bubble: '跟我说说卡在哪了？' },
        done: { bubble: '嘎！破案成功！' },
        failed: { bubble: '发现一只大 Bug！' },
      },
    },
    svgs: {
      default: makeRubberDucky('default'),
      running: makeRubberDucky('running'),
      waiting: makeRubberDucky('waiting'),
      done: makeRubberDucky('done'),
      failed: makeRubberDucky('failed'),
    },
  },
  {
    manifest: {
      id: 'coffee-spirit',
      displayName: '续命拿铁杯',
      description: 'Cozy ceramic latte mug powering late-night coding sessions.',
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
        running: { bubble: '双倍浓缩加速中！' },
        waiting: { bubble: '稍微晾一下等你指示' },
        done: { bubble: '咖啡满血交付！' },
        failed: { bubble: '洒出一滴报错…' },
      },
    },
    svgs: {
      default: makeCoffeeSpirit('default'),
      running: makeCoffeeSpirit('running'),
      waiting: makeCoffeeSpirit('waiting'),
      done: makeCoffeeSpirit('done'),
      failed: makeCoffeeSpirit('failed'),
    },
  },
  {
    manifest: {
      id: 'ghost-shell',
      displayName: '幽灵终端',
      description: 'Retro pixel ghost carrying a neon cyan soul lantern.',
      author: 'petpet',
      license: 'CC0-1.0',
      theme: '复古街机像素',
      format: 'simple',
      renderMode: 'pixel',
      intensity: 'subtle',
      showBadges: true,
      states: {
        default: 'default.svg',
        running: 'running.svg',
        waiting: 'waiting.svg',
        done: 'done.svg',
        failed: 'failed.svg',
      },
      reactions: {
        running: { bubble: '后台静默运行中…' },
        waiting: { bubble: '幽灵提灯等待回复' },
        done: { bubble: '已无声搞定！' },
        failed: { bubble: '提灯变红警报！' },
      },
    },
    svgs: {
      default: makeGhostShell('default'),
      running: makeGhostShell('running'),
      waiting: makeGhostShell('waiting'),
      done: makeGhostShell('done'),
      failed: makeGhostShell('failed'),
    },
  },
];
