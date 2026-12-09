import type { ExpressionSlotId } from './spec.js';
import type { StarterTemplate } from './templates.js';

function makeVoltBun(mood: ExpressionSlotId): string {
  let fur = '#facc15';
  let furShade = '#eab308';
  let eyes = `
    <rect x="56" y="72" width="10" height="12" fill="#0f172a"/>
    <rect x="94" y="72" width="10" height="12" fill="#0f172a"/>
    <rect x="58" y="74" width="4" height="4" fill="#ffffff"/>
    <rect x="96" y="74" width="4" height="4" fill="#ffffff"/>
    <rect x="76" y="84" width="8" height="4" fill="#451a03"/>
  `;
  let rightEar = `
    <rect x="92" y="16" width="16" height="36" fill="#0f172a"/>
    <rect x="96" y="20" width="8" height="8" fill="#0f172a"/>
    <rect x="96" y="28" width="8" height="24" fill="${fur}"/>
  `;
  let extra = '';

  if (mood === 'running') {
    eyes = `
      <rect x="54" y="70" width="6" height="4" fill="#0f172a"/>
      <rect x="60" y="74" width="6" height="4" fill="#0f172a"/>
      <rect x="54" y="78" width="6" height="4" fill="#0f172a"/>
      <rect x="100" y="70" width="6" height="4" fill="#0f172a"/>
      <rect x="94" y="74" width="6" height="4" fill="#0f172a"/>
      <rect x="100" y="78" width="6" height="4" fill="#0f172a"/>
      <rect x="74" y="84" width="12" height="5" fill="#451a03"/>
    `;
    extra = `
      <rect x="20" y="64" width="12" height="6" fill="#38bdf8"/>
      <rect x="14" y="70" width="12" height="6" fill="#fde047"/>
      <rect x="128" y="60" width="12" height="6" fill="#38bdf8"/>
      <rect x="134" y="66" width="12" height="6" fill="#fde047"/>
    `;
  } else if (mood === 'waiting') {
    rightEar = `
      <rect x="96" y="40" width="28" height="14" fill="#0f172a"/>
      <rect x="98" y="44" width="16" height="6" fill="${fur}"/>
      <rect x="116" y="44" width="6" height="6" fill="#0f172a"/>
    `;
    eyes = `
      <rect x="56" y="72" width="10" height="12" fill="#0f172a"/>
      <rect x="58" y="74" width="4" height="4" fill="#ffffff"/>
      <rect x="92" y="76" width="12" height="4" fill="#0f172a"/>
      <rect x="77" y="84" width="6" height="6" fill="#451a03"/>
    `;
    extra = `<rect x="126" y="28" width="6" height="6" fill="#fbbf24"/><rect x="134" y="22" width="6" height="6" fill="#fbbf24"/>`;
  } else if (mood === 'done') {
    eyes = `
      <rect x="52" y="76" width="14" height="4" fill="#0f172a"/>
      <rect x="56" y="72" width="6" height="4" fill="#0f172a"/>
      <rect x="94" y="76" width="14" height="4" fill="#0f172a"/>
      <rect x="98" y="72" width="6" height="4" fill="#0f172a"/>
      <rect x="72" y="84" width="16" height="8" fill="#fb7185"/>
    `;
    extra = `
      <rect x="26" y="40" width="8" height="8" fill="#fef08a"/>
      <rect x="126" y="40" width="8" height="8" fill="#fef08a"/>
      <rect x="76" y="24" width="8" height="8" fill="#fde047"/>
    `;
  } else if (mood === 'failed') {
    fur = '#cbd5e1';
    furShade = '#94a3b8';
    eyes = `
      <rect x="54" y="70" width="4" height="4" fill="#dc2626"/>
      <rect x="62" y="70" width="4" height="4" fill="#dc2626"/>
      <rect x="58" y="74" width="4" height="4" fill="#dc2626"/>
      <rect x="54" y="78" width="4" height="4" fill="#dc2626"/>
      <rect x="62" y="78" width="4" height="4" fill="#dc2626"/>
      <rect x="94" y="70" width="4" height="4" fill="#dc2626"/>
      <rect x="102" y="70" width="4" height="4" fill="#dc2626"/>
      <rect x="98" y="74" width="4" height="4" fill="#dc2626"/>
      <rect x="94" y="78" width="4" height="4" fill="#dc2626"/>
      <rect x="102" y="78" width="4" height="4" fill="#dc2626"/>
      <rect x="72" y="86" width="16" height="4" fill="#475569"/>
    `;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160" shape-rendering="crispEdges">
    <!-- Left antenna ear -->
    <rect x="50" y="16" width="16" height="36" fill="#0f172a"/>
    <rect x="54" y="20" width="8" height="8" fill="#0f172a"/>
    <rect x="54" y="28" width="8" height="24" fill="${fur}"/>
    ${rightEar}
    <!-- Zigzag lightning tail -->
    <rect x="116" y="96" width="16" height="10" fill="#a16207"/>
    <rect x="124" y="84" width="16" height="12" fill="${fur}"/>
    <rect x="132" y="70" width="14" height="14" fill="#fef08a"/>
    <!-- Head & body outline -->
    <rect x="44" y="48" width="72" height="48" fill="#0f172a"/>
    <rect x="40" y="56" width="80" height="36" fill="#0f172a"/>
    <rect x="48" y="52" width="64" height="40" fill="${fur}"/>
    <rect x="44" y="60" width="72" height="30" fill="${fur}"/>
    <rect x="48" y="96" width="64" height="34" fill="#0f172a"/>
    <rect x="52" y="96" width="56" height="30" fill="${fur}"/>
    <rect x="64" y="98" width="32" height="24" fill="${furShade}"/>
    <!-- Electric cheek sparks -->
    <rect x="46" y="80" width="10" height="8" fill="#ef4444"/>
    <rect x="104" y="80" width="10" height="8" fill="#ef4444"/>
    <!-- Feet -->
    <rect x="50" y="130" width="18" height="12" fill="#0f172a"/>
    <rect x="92" y="130" width="18" height="12" fill="#0f172a"/>
    <rect x="54" y="130" width="10" height="8" fill="${fur}"/>
    <rect x="96" y="130" width="10" height="8" fill="${fur}"/>
    ${eyes}
    ${extra}
  </svg>`;
}

function makeAquaShell(mood: ExpressionSlotId): string {
  let shellColor = '#b45309';
  let skinColor = '#38bdf8';
  let eyes = `
    <rect x="54" y="54" width="10" height="12" fill="#0f172a"/>
    <rect x="92" y="54" width="10" height="12" fill="#0f172a"/>
    <rect x="56" y="56" width="4" height="4" fill="#ffffff"/>
    <rect x="94" y="56" width="4" height="4" fill="#ffffff"/>
    <rect x="68" y="70" width="20" height="4" fill="#0369a1"/>
  `;
  let extra = `<rect x="122" y="42" width="10" height="10" fill="#bae6fd"/><rect x="126" y="44" width="4" height="4" fill="#ffffff"/>`;

  if (mood === 'running') {
    eyes = `
      <rect x="52" y="52" width="12" height="4" fill="#0f172a"/>
      <rect x="92" y="52" width="12" height="4" fill="#0f172a"/>
      <rect x="56" y="58" width="8" height="8" fill="#0f172a"/>
      <rect x="92" y="58" width="8" height="8" fill="#0f172a"/>
      <rect x="68" y="70" width="20" height="5" fill="#0369a1"/>
    `;
    extra = `
      <rect x="16" y="88" width="16" height="8" fill="#7dd3fc"/>
      <rect x="124" y="78" width="18" height="10" fill="#0ea5e9"/>
      <rect x="136" y="70" width="10" height="10" fill="#bae6fd"/>
    `;
  } else if (mood === 'waiting') {
    eyes = `
      <rect x="56" y="60" width="10" height="8" fill="#0f172a"/>
      <rect x="90" y="60" width="10" height="8" fill="#0f172a"/>
      <rect x="74" y="72" width="8" height="4" fill="#0369a1"/>
    `;
    extra = `<rect x="122" y="34" width="6" height="6" fill="#38bdf8"/><rect x="130" y="28" width="6" height="6" fill="#38bdf8"/>`;
  } else if (mood === 'done') {
    eyes = `
      <!-- Cool pixel squad shades -->
      <rect x="44" y="52" width="68" height="6" fill="#0f172a"/>
      <rect x="48" y="56" width="24" height="14" fill="#0f172a"/>
      <rect x="84" y="56" width="24" height="14" fill="#0f172a"/>
      <rect x="52" y="58" width="8" height="4" fill="#ffffff"/>
      <rect x="88" y="58" width="8" height="4" fill="#ffffff"/>
      <rect x="68" y="72" width="20" height="6" fill="#0369a1"/>
    `;
    extra = `
      <rect x="24" y="38" width="8" height="8" fill="#fde047"/>
      <rect x="128" y="38" width="8" height="8" fill="#fde047"/>
    `;
  } else if (mood === 'failed') {
    skinColor = '#7dd3fc';
    shellColor = '#991b1b';
    eyes = `
      <rect x="52" y="52" width="4" height="4" fill="#dc2626"/>
      <rect x="60" y="52" width="4" height="4" fill="#dc2626"/>
      <rect x="56" y="56" width="4" height="4" fill="#dc2626"/>
      <rect x="52" y="60" width="4" height="4" fill="#dc2626"/>
      <rect x="60" y="60" width="4" height="4" fill="#dc2626"/>
      <rect x="92" y="52" width="4" height="4" fill="#dc2626"/>
      <rect x="100" y="52" width="4" height="4" fill="#dc2626"/>
      <rect x="96" y="56" width="4" height="4" fill="#dc2626"/>
      <rect x="92" y="60" width="4" height="4" fill="#dc2626"/>
      <rect x="100" y="60" width="4" height="4" fill="#dc2626"/>
      <rect x="68" y="72" width="20" height="4" fill="#0f172a"/>
    `;
    extra = '';
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160" shape-rendering="crispEdges">
    <!-- Shell behind shoulders -->
    <rect x="34" y="76" width="92" height="54" fill="#0f172a"/>
    <rect x="38" y="80" width="84" height="46" fill="${shellColor}"/>
    <!-- Cream belly plastron -->
    <rect x="50" y="86" width="60" height="40" fill="#fef3c7"/>
    <rect x="76" y="86" width="4" height="40" fill="#d97706"/>
    <rect x="50" y="104" width="60" height="4" fill="#d97706"/>
    <!-- Curved pixel tail -->
    <rect x="118" y="102" width="20" height="18" fill="${skinColor}" stroke="#0f172a" stroke-width="3"/>
    <!-- Head -->
    <rect x="44" y="34" width="68" height="48" fill="#0f172a"/>
    <rect x="48" y="38" width="60" height="40" fill="${skinColor}"/>
    <!-- Paws & feet -->
    <rect x="30" y="92" width="18" height="22" fill="${skinColor}" stroke="#0f172a" stroke-width="3"/>
    <rect x="110" y="92" width="18" height="22" fill="${skinColor}" stroke="#0f172a" stroke-width="3"/>
    <rect x="48" y="128" width="20" height="14" fill="#0f172a"/>
    <rect x="92" y="128" width="20" height="14" fill="#0f172a"/>
    <rect x="52" y="128" width="12" height="10" fill="${skinColor}"/>
    <rect x="96" y="128" width="12" height="10" fill="${skinColor}"/>
    ${eyes}
    ${extra}
  </svg>`;
}

function makeSproutDino(mood: ExpressionSlotId): string {
  let leaf = `
    <rect x="76" y="28" width="8" height="14" fill="#15803d"/>
    <rect x="52" y="16" width="24" height="14" fill="#22c55e"/>
    <rect x="84" y="14" width="24" height="14" fill="#4ade80"/>
  `;
  let eyes = `
    <rect x="56" y="64" width="10" height="12" fill="#0f172a"/>
    <rect x="94" y="64" width="10" height="12" fill="#0f172a"/>
    <rect x="58" y="66" width="4" height="4" fill="#ffffff"/>
    <rect x="96" y="66" width="4" height="4" fill="#ffffff"/>
    <rect x="72" y="80" width="16" height="4" fill="#064e3b"/>
  `;
  let extra = '';

  if (mood === 'running') {
    leaf = `
      <rect x="76" y="28" width="8" height="14" fill="#15803d"/>
      <rect x="38" y="18" width="84" height="10" fill="#4ade80"/>
      <rect x="46" y="14" width="68" height="6" fill="#bbf7d0"/>
    `;
    eyes = `
      <rect x="54" y="62" width="6" height="4" fill="#0f172a"/>
      <rect x="60" y="66" width="6" height="4" fill="#0f172a"/>
      <rect x="54" y="70" width="6" height="4" fill="#0f172a"/>
      <rect x="100" y="62" width="6" height="4" fill="#0f172a"/>
      <rect x="94" y="66" width="6" height="4" fill="#0f172a"/>
      <rect x="100" y="70" width="6" height="4" fill="#0f172a"/>
      <rect x="72" y="80" width="16" height="5" fill="#064e3b"/>
    `;
  } else if (mood === 'waiting') {
    eyes = `
      <rect x="56" y="66" width="10" height="8" fill="#0f172a"/>
      <rect x="92" y="66" width="12" height="5" fill="#0f172a"/>
      <rect x="76" y="80" width="8" height="6" fill="#064e3b"/>
    `;
    extra = `<rect x="122" y="114" width="12" height="12" fill="#f43f5e"/>`;
  } else if (mood === 'done') {
    leaf = `
      <rect x="76" y="30" width="8" height="12" fill="#15803d"/>
      <rect x="64" y="10" width="32" height="22" fill="#facc15"/>
      <rect x="72" y="16" width="16" height="10" fill="#fb7185"/>
    `;
    eyes = `
      <rect x="54" y="68" width="14" height="4" fill="#0f172a"/>
      <rect x="58" y="64" width="6" height="4" fill="#0f172a"/>
      <rect x="92" y="68" width="14" height="4" fill="#0f172a"/>
      <rect x="96" y="64" width="6" height="4" fill="#0f172a"/>
      <rect x="70" y="78" width="20" height="8" fill="#fb7185"/>
    `;
  } else if (mood === 'failed') {
    leaf = `
      <rect x="76" y="28" width="8" height="14" fill="#78350f"/>
      <rect x="44" y="24" width="26" height="10" fill="#a16207"/>
    `;
    eyes = `
      <rect x="54" y="62" width="4" height="4" fill="#dc2626"/>
      <rect x="62" y="62" width="4" height="4" fill="#dc2626"/>
      <rect x="58" y="66" width="4" height="4" fill="#dc2626"/>
      <rect x="54" y="70" width="4" height="4" fill="#dc2626"/>
      <rect x="62" y="70" width="4" height="4" fill="#dc2626"/>
      <rect x="94" y="62" width="4" height="4" fill="#dc2626"/>
      <rect x="102" y="62" width="4" height="4" fill="#dc2626"/>
      <rect x="98" y="66" width="4" height="4" fill="#dc2626"/>
      <rect x="94" y="70" width="4" height="4" fill="#dc2626"/>
      <rect x="102" y="70" width="4" height="4" fill="#dc2626"/>
      <rect x="72" y="82" width="16" height="4" fill="#064e3b"/>
    `;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160" shape-rendering="crispEdges">
    ${leaf}
    <!-- Dino tail -->
    <rect x="116" y="102" width="22" height="20" fill="#10b981" stroke="#0f172a" stroke-width="3"/>
    <!-- Body & Head -->
    <rect x="42" y="40" width="76" height="50" fill="#0f172a"/>
    <rect x="46" y="44" width="68" height="44" fill="#34d399"/>
    <!-- Dark green spots -->
    <rect x="50" y="48" width="10" height="8" fill="#059669"/>
    <rect x="100" y="50" width="8" height="10" fill="#059669"/>
    <!-- Torso & cream tummy -->
    <rect x="44" y="90" width="72" height="40" fill="#0f172a"/>
    <rect x="48" y="90" width="64" height="36" fill="#34d399"/>
    <rect x="62" y="94" width="36" height="28" fill="#dcfce7"/>
    <!-- Feet -->
    <rect x="48" y="130" width="20" height="14" fill="#0f172a"/>
    <rect x="92" y="130" width="20" height="14" fill="#0f172a"/>
    <rect x="52" y="130" width="12" height="10" fill="#34d399"/>
    <rect x="96" y="130" width="12" height="10" fill="#34d399"/>
    <rect x="48" y="74" width="8" height="5" fill="#fda4af"/>
    <rect x="104" y="74" width="8" height="5" fill="#fda4af"/>
    ${eyes}
    ${extra}
  </svg>`;
}

function makeStarDrake(mood: ExpressionSlotId): string {
  let eyes = `
    <rect x="58" y="64" width="10" height="12" fill="#facc15"/>
    <rect x="92" y="64" width="10" height="12" fill="#facc15"/>
    <rect x="62" y="68" width="4" height="6" fill="#0f172a"/>
    <rect x="96" y="68" width="4" height="6" fill="#0f172a"/>
    <rect x="74" y="80" width="12" height="4" fill="#e2e8f0"/>
  `;
  let extra = `<rect x="132" y="84" width="12" height="12" fill="#fde047"/>`;

  if (mood === 'running') {
    eyes = `
      <rect x="56" y="62" width="12" height="6" fill="#38bdf8"/>
      <rect x="92" y="62" width="12" height="6" fill="#38bdf8"/>
      <rect x="60" y="68" width="6" height="6" fill="#ffffff"/>
      <rect x="94" y="68" width="6" height="6" fill="#ffffff"/>
    `;
    extra = `
      <rect x="14" y="74" width="16" height="10" fill="#38bdf8"/>
      <rect x="6" y="78" width="10" height="8" fill="#f472b6"/>
      <rect x="132" y="84" width="12" height="12" fill="#38bdf8"/>
    `;
  } else if (mood === 'waiting') {
    eyes = `
      <rect x="58" y="68" width="10" height="6" fill="#facc15"/>
      <rect x="92" y="68" width="10" height="6" fill="#facc15"/>
    `;
  } else if (mood === 'done') {
    eyes = `
      <rect x="56" y="68" width="14" height="4" fill="#fde047"/>
      <rect x="60" y="64" width="6" height="4" fill="#fde047"/>
      <rect x="90" y="68" width="14" height="4" fill="#fde047"/>
      <rect x="94" y="64" width="6" height="4" fill="#fde047"/>
      <rect x="72" y="80" width="16" height="6" fill="#fb7185"/>
    `;
    extra = `
      <rect x="24" y="28" width="8" height="8" fill="#fde047"/>
      <rect x="128" y="28" width="8" height="8" fill="#fde047"/>
      <rect x="132" y="84" width="12" height="12" fill="#fde047"/>
    `;
  } else if (mood === 'failed') {
    eyes = `
      <rect x="56" y="64" width="4" height="4" fill="#f87171"/>
      <rect x="64" y="64" width="4" height="4" fill="#f87171"/>
      <rect x="60" y="68" width="4" height="4" fill="#f87171"/>
      <rect x="56" y="72" width="4" height="4" fill="#f87171"/>
      <rect x="64" y="72" width="4" height="4" fill="#f87171"/>
      <rect x="92" y="64" width="4" height="4" fill="#f87171"/>
      <rect x="100" y="64" width="4" height="4" fill="#f87171"/>
      <rect x="96" y="68" width="4" height="4" fill="#f87171"/>
      <rect x="92" y="72" width="4" height="4" fill="#f87171"/>
      <rect x="100" y="72" width="4" height="4" fill="#f87171"/>
    `;
    extra = `<rect x="66" y="18" width="28" height="10" fill="#64748b"/>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160" shape-rendering="crispEdges">
    <!-- Tiny golden wings -->
    <rect x="26" y="86" width="20" height="22" fill="#f59e0b" stroke="#0f172a" stroke-width="3"/>
    <rect x="114" y="86" width="20" height="22" fill="#f59e0b" stroke="#0f172a" stroke-width="3"/>
    <!-- Tail -->
    <rect x="112" y="102" width="26" height="14" fill="#4f46e5" stroke="#0f172a" stroke-width="3"/>
    <!-- Amber horns -->
    <rect x="46" y="24" width="12" height="20" fill="#fbbf24" stroke="#0f172a" stroke-width="3"/>
    <rect x="102" y="24" width="12" height="20" fill="#fbbf24" stroke="#0f172a" stroke-width="3"/>
    <!-- Head & body -->
    <rect x="44" y="42" width="72" height="48" fill="#0f172a"/>
    <rect x="48" y="46" width="64" height="42" fill="#4338ca"/>
    <rect x="46" y="90" width="68" height="38" fill="#0f172a"/>
    <rect x="50" y="90" width="60" height="34" fill="#4f46e5"/>
    <rect x="64" y="94" width="32" height="26" fill="#fef3c7"/>
    <!-- Feet -->
    <rect x="50" y="128" width="18" height="14" fill="#0f172a"/>
    <rect x="92" y="128" width="18" height="14" fill="#0f172a"/>
    <rect x="54" y="128" width="10" height="10" fill="#6366f1"/>
    <rect x="96" y="128" width="10" height="10" fill="#6366f1"/>
    ${eyes}
    ${extra}
  </svg>`;
}

function makeFrostPengu(mood: ExpressionSlotId): string {
  let scarfColor = '#ef4444';
  let eyes = `
    <rect x="56" y="60" width="10" height="10" fill="#0f172a"/>
    <rect x="94" y="60" width="10" height="10" fill="#0f172a"/>
    <rect x="58" y="62" width="4" height="4" fill="#ffffff"/>
    <rect x="96" y="62" width="4" height="4" fill="#ffffff"/>
  `;
  let extra = '';

  if (mood === 'running') {
    eyes = `
      <rect x="54" y="58" width="12" height="6" fill="#0f172a"/>
      <rect x="94" y="58" width="12" height="6" fill="#0f172a"/>
    `;
    extra = `<rect x="20" y="40" width="8" height="8" fill="#bae6fd"/><rect x="132" y="48" width="8" height="8" fill="#bae6fd"/>`;
  } else if (mood === 'waiting') {
    eyes = `
      <rect x="56" y="62" width="10" height="6" fill="#0f172a"/>
      <rect x="94" y="62" width="10" height="6" fill="#0f172a"/>
    `;
    extra = `<rect x="128" y="34" width="8" height="8" fill="#e0f2fe"/>`;
  } else if (mood === 'done') {
    eyes = `
      <rect x="54" y="64" width="14" height="4" fill="#0f172a"/>
      <rect x="58" y="60" width="6" height="4" fill="#0f172a"/>
      <rect x="92" y="64" width="14" height="4" fill="#0f172a"/>
      <rect x="96" y="60" width="6" height="4" fill="#0f172a"/>
    `;
    extra = `
      <!-- Ice crown -->
      <rect x="60" y="20" width="40" height="14" fill="#38bdf8"/>
      <rect x="64" y="14" width="8" height="6" fill="#bae6fd"/>
      <rect x="76" y="12" width="8" height="8" fill="#ffffff"/>
      <rect x="88" y="14" width="8" height="6" fill="#bae6fd"/>
    `;
  } else if (mood === 'failed') {
    scarfColor = '#64748b';
    eyes = `
      <rect x="54" y="58" width="4" height="4" fill="#dc2626"/>
      <rect x="62" y="58" width="4" height="4" fill="#dc2626"/>
      <rect x="58" y="62" width="4" height="4" fill="#dc2626"/>
      <rect x="54" y="66" width="4" height="4" fill="#dc2626"/>
      <rect x="62" y="66" width="4" height="4" fill="#dc2626"/>
      <rect x="94" y="58" width="4" height="4" fill="#dc2626"/>
      <rect x="102" y="58" width="4" height="4" fill="#dc2626"/>
      <rect x="98" y="62" width="4" height="4" fill="#dc2626"/>
      <rect x="94" y="66" width="4" height="4" fill="#dc2626"/>
      <rect x="102" y="66" width="4" height="4" fill="#dc2626"/>
    `;
    extra = `<rect x="34" y="34" width="92" height="100" fill="#bae6fd" opacity="0.32" stroke="#38bdf8" stroke-width="3"/>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160" shape-rendering="crispEdges">
    <!-- Flippers -->
    <rect x="28" y="88" width="16" height="28" fill="#1d4ed8" stroke="#0f172a" stroke-width="3"/>
    <rect x="116" y="88" width="16" height="28" fill="#1d4ed8" stroke="#0f172a" stroke-width="3"/>
    <!-- Body -->
    <rect x="42" y="34" width="76" height="96" fill="#0f172a"/>
    <rect x="46" y="38" width="68" height="88" fill="#2563eb"/>
    <!-- White belly & face patch -->
    <rect x="52" y="48" width="56" height="76" fill="#f8fafc"/>
    <rect x="74" y="46" width="12" height="10" fill="#2563eb"/>
    <!-- Red pixel scarf -->
    <rect x="44" y="80" width="72" height="12" fill="${scarfColor}"/>
    <rect x="92" y="92" width="14" height="22" fill="${scarfColor}"/>
    <!-- Rosy cheeks & yellow beak -->
    <rect x="50" y="70" width="8" height="5" fill="#fda4af"/>
    <rect x="102" y="70" width="8" height="5" fill="#fda4af"/>
    <rect x="72" y="68" width="16" height="10" fill="#facc15"/>
    <!-- Feet -->
    <rect x="50" y="130" width="22" height="12" fill="#f97316" stroke="#0f172a" stroke-width="3"/>
    <rect x="88" y="130" width="22" height="12" fill="#f97316" stroke="#0f172a" stroke-width="3"/>
    ${eyes}
    ${extra}
  </svg>`;
}

function makeMagmaGolem(mood: ExpressionSlotId): string {
  let lava = '#f97316';
  let core = '#fde047';
  let eyes = `
    <rect x="52" y="62" width="14" height="10" fill="${lava}"/>
    <rect x="94" y="62" width="14" height="10" fill="${lava}"/>
    <rect x="56" y="64" width="6" height="6" fill="${core}"/>
    <rect x="98" y="64" width="6" height="6" fill="${core}"/>
  `;
  let extra = '';

  if (mood === 'running') {
    lava = '#38bdf8';
    core = '#ffffff';
    eyes = `
      <rect x="50" y="60" width="18" height="12" fill="${lava}"/>
      <rect x="92" y="60" width="18" height="12" fill="${lava}"/>
      <rect x="54" y="63" width="10" height="6" fill="${core}"/>
      <rect x="96" y="63" width="10" height="6" fill="${core}"/>
    `;
    extra = `<rect x="64" y="16" width="32" height="16" fill="#38bdf8"/>`;
  } else if (mood === 'waiting') {
    eyes = `
      <rect x="54" y="66" width="12" height="4" fill="${lava}"/>
      <rect x="94" y="66" width="12" height="4" fill="${lava}"/>
    `;
    extra = `<rect x="44" y="30" width="24" height="8" fill="#4ade80"/>`;
  } else if (mood === 'done') {
    lava = '#34d399';
    core = '#ecfdf5';
    eyes = `
      <rect x="52" y="64" width="14" height="4" fill="${core}"/>
      <rect x="56" y="60" width="6" height="4" fill="${core}"/>
      <rect x="94" y="64" width="14" height="4" fill="${core}"/>
      <rect x="98" y="60" width="6" height="4" fill="${core}"/>
    `;
    extra = `<polygon points="80,12 94,28 80,40 66,28" fill="#34d399" stroke="#0f172a" stroke-width="3"/>`;
  } else if (mood === 'failed') {
    lava = '#ef4444';
    core = '#fca5a5';
    eyes = `
      <rect x="52" y="58" width="4" height="4" fill="${lava}"/>
      <rect x="60" y="58" width="4" height="4" fill="${lava}"/>
      <rect x="56" y="62" width="4" height="4" fill="${lava}"/>
      <rect x="52" y="66" width="4" height="4" fill="${lava}"/>
      <rect x="60" y="66" width="4" height="4" fill="${lava}"/>
      <rect x="96" y="58" width="4" height="4" fill="${lava}"/>
      <rect x="104" y="58" width="4" height="4" fill="${lava}"/>
      <rect x="100" y="62" width="4" height="4" fill="${lava}"/>
      <rect x="96" y="66" width="4" height="4" fill="${lava}"/>
      <rect x="104" y="66" width="4" height="4" fill="${lava}"/>
    `;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160" shape-rendering="crispEdges">
    <!-- Chunky rock fists -->
    <rect x="18" y="80" width="24" height="30" fill="#334155" stroke="#0f172a" stroke-width="4"/>
    <rect x="118" y="80" width="24" height="30" fill="#334155" stroke="#0f172a" stroke-width="4"/>
    <!-- Boulder body -->
    <rect x="38" y="34" width="84" height="90" fill="#0f172a"/>
    <rect x="42" y="38" width="76" height="82" fill="#475569"/>
    <rect x="48" y="42" width="64" height="18" fill="#64748b"/>
    <!-- Lava fissures -->
    <rect x="74" y="88" width="12" height="26" fill="${lava}"/>
    <rect x="56" y="96" width="48" height="8" fill="${lava}"/>
    <rect x="76" y="92" width="8" height="18" fill="${core}"/>
    <!-- Feet -->
    <rect x="46" y="124" width="24" height="18" fill="#1e293b"/>
    <rect x="90" y="124" width="24" height="18" fill="#1e293b"/>
    ${eyes}
    ${extra}
  </svg>`;
}

function makeShadowImp(mood: ExpressionSlotId): string {
  let eyeColor = '#facc15';
  let eyes = `
    <rect x="56" y="66" width="12" height="12" fill="${eyeColor}"/>
    <rect x="92" y="66" width="12" height="12" fill="${eyeColor}"/>
    <rect x="60" y="70" width="4" height="6" fill="#0f172a"/>
    <rect x="96" y="70" width="4" height="6" fill="#0f172a"/>
    <rect x="72" y="86" width="4" height="4" fill="#ffffff"/>
    <rect x="84" y="86" width="4" height="4" fill="#ffffff"/>
  `;
  let extra = '';

  if (mood === 'running') {
    eyeColor = '#c084fc';
    eyes = `
      <rect x="54" y="64" width="14" height="8" fill="${eyeColor}"/>
      <rect x="92" y="64" width="14" height="8" fill="${eyeColor}"/>
    `;
    extra = `
      <rect x="16" y="68" width="22" height="22" fill="#581c87" stroke="#0f172a" stroke-width="3"/>
      <rect x="122" y="68" width="22" height="22" fill="#581c87" stroke="#0f172a" stroke-width="3"/>
    `;
  } else if (mood === 'waiting') {
    eyes = `
      <rect x="56" y="70" width="12" height="5" fill="${eyeColor}"/>
      <rect x="92" y="70" width="12" height="5" fill="${eyeColor}"/>
    `;
  } else if (mood === 'done') {
    eyes = `
      <rect x="54" y="70" width="14" height="4" fill="#fde047"/>
      <rect x="58" y="66" width="6" height="4" fill="#fde047"/>
      <rect x="92" y="70" width="14" height="4" fill="#fde047"/>
      <rect x="96" y="66" width="6" height="4" fill="#fde047"/>
    `;
    extra = `<polygon points="80,96 92,108 80,120 68,108" fill="#f43f5e" stroke="#ffffff" stroke-width="2"/>`;
  } else if (mood === 'failed') {
    eyes = `
      <rect x="54" y="64" width="14" height="14" fill="#ffffff"/>
      <rect x="59" y="69" width="4" height="4" fill="#dc2626"/>
      <rect x="92" y="64" width="14" height="14" fill="#ffffff"/>
      <rect x="97" y="69" width="4" height="4" fill="#dc2626"/>
    `;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160" shape-rendering="crispEdges">
    <!-- Pointed fork tail -->
    <rect x="114" y="106" width="24" height="8" fill="#4c1d95"/>
    <rect x="134" y="96" width="10" height="10" fill="#a855f7"/>
    <!-- Bat ears -->
    <rect x="44" y="20" width="16" height="28" fill="#312e81" stroke="#0f172a" stroke-width="3"/>
    <rect x="100" y="20" width="16" height="28" fill="#312e81" stroke="#0f172a" stroke-width="3"/>
    <rect x="48" y="26" width="8" height="16" fill="#c084fc"/>
    <rect x="104" y="26" width="8" height="16" fill="#c084fc"/>
    <!-- Body -->
    <rect x="44" y="44" width="72" height="84" fill="#0f172a"/>
    <rect x="48" y="48" width="64" height="76" fill="#312e81"/>
    <rect x="52" y="84" width="56" height="6" fill="#6366f1"/>
    <!-- Feet -->
    <rect x="52" y="128" width="18" height="12" fill="#1e1b4b"/>
    <rect x="90" y="128" width="18" height="12" fill="#1e1b4b"/>
    ${eyes}
    ${extra}
  </svg>`;
}

export const PIXEL_MON_TEMPLATES: StarterTemplate[] = [
  {
    manifest: {
      id: 'volt-bun',
      displayName: '雷电像素兔',
      description: 'Gold electric pixel rabbit crackling with cyan sparks.',
      author: 'petpet',
      license: 'CC0-1.0',
      theme: '元素像素幻兽',
      format: 'simple',
      renderMode: 'pixel',
      intensity: 'bouncy',
      showBadges: true,
      states: { default: 'default.svg', running: 'running.svg', waiting: 'waiting.svg', done: 'done.svg', failed: 'failed.svg' },
      reactions: {
        running: { bubble: '十万伏特编译中！' },
        waiting: { bubble: '折起一只耳朵等你' },
        done: { bubble: '满电通过！' },
        failed: { bubble: '劈里啪啦短路了！' },
      },
    },
    svgs: {
      default: makeVoltBun('default'),
      running: makeVoltBun('running'),
      waiting: makeVoltBun('waiting'),
      done: makeVoltBun('done'),
      failed: makeVoltBun('failed'),
    },
  },
  {
    manifest: {
      id: 'aqua-shell',
      displayName: '泡泡水灵龟',
      description: 'Azure pixel baby turtle with a sapphire shell and cool shades.',
      author: 'petpet',
      license: 'CC0-1.0',
      theme: '元素像素幻兽',
      format: 'simple',
      renderMode: 'pixel',
      intensity: 'normal',
      showBadges: true,
      states: { default: 'default.svg', running: 'running.svg', waiting: 'waiting.svg', done: 'done.svg', failed: 'failed.svg' },
      reactions: {
        running: { bubble: '高压水炮推进中' },
        waiting: { bubble: '缩进壳里偷偷看你' },
        done: { bubble: '墨镜一戴，全部搞定' },
        failed: { bubble: '四脚朝天报错了…' },
      },
    },
    svgs: {
      default: makeAquaShell('default'),
      running: makeAquaShell('running'),
      waiting: makeAquaShell('waiting'),
      done: makeAquaShell('done'),
      failed: makeAquaShell('failed'),
    },
  },
  {
    manifest: {
      id: 'sprout-dino',
      displayName: '嫩芽小恐龙',
      description: 'Mint pixel dinosaur whose sprout leaves bloom when tasks pass.',
      author: 'petpet',
      license: 'CC0-1.0',
      theme: '元素像素幻兽',
      format: 'simple',
      renderMode: 'pixel',
      intensity: 'bouncy',
      showBadges: true,
      states: { default: 'default.svg', running: 'running.svg', waiting: 'waiting.svg', done: 'done.svg', failed: 'failed.svg' },
      reactions: {
        running: { bubble: '螺旋嫩芽起飞运行中' },
        waiting: { bubble: '嗅嗅小果子等待中' },
        done: { bubble: '头顶开花啦！' },
        failed: { bubble: '叶子蔫掉了…' },
      },
    },
    svgs: {
      default: makeSproutDino('default'),
      running: makeSproutDino('running'),
      waiting: makeSproutDino('waiting'),
      done: makeSproutDino('done'),
      failed: makeSproutDino('failed'),
    },
  },
  {
    manifest: {
      id: 'star-drake',
      displayName: '星云小幼龙',
      description: 'Indigo pixel dragonet breathing cyan-magenta starfire.',
      author: 'petpet',
      license: 'CC0-1.0',
      theme: '元素像素幻兽',
      format: 'simple',
      renderMode: 'pixel',
      intensity: 'bouncy',
      showBadges: true,
      states: { default: 'default.svg', running: 'running.svg', waiting: 'waiting.svg', done: 'done.svg', failed: 'failed.svg' },
      reactions: {
        running: { bubble: '喷射星云吐息中！' },
        waiting: { bubble: '收起小翅膀待命' },
        done: { bubble: '摘下星星交付啦' },
        failed: { bubble: '呛了一口黑烟…' },
      },
    },
    svgs: {
      default: makeStarDrake('default'),
      running: makeStarDrake('running'),
      waiting: makeStarDrake('waiting'),
      done: makeStarDrake('done'),
      failed: makeStarDrake('failed'),
    },
  },
  {
    manifest: {
      id: 'frost-pengu',
      displayName: '冰晶小企鹅',
      description: 'Cozy arctic pixel penguin wearing a bright red scarf.',
      author: 'petpet',
      license: 'CC0-1.0',
      theme: '元素像素幻兽',
      format: 'simple',
      renderMode: 'pixel',
      intensity: 'normal',
      showBadges: true,
      states: { default: 'default.svg', running: 'running.svg', waiting: 'waiting.svg', done: 'done.svg', failed: 'failed.svg' },
      reactions: {
        running: { bubble: '冰面滑行高速构建中' },
        waiting: { bubble: '接住一片雪花等你' },
        done: { bubble: '戴上冰晶王冠完成！' },
        failed: { bubble: '被冻在冰块里了…' },
      },
    },
    svgs: {
      default: makeFrostPengu('default'),
      running: makeFrostPengu('running'),
      waiting: makeFrostPengu('waiting'),
      done: makeFrostPengu('done'),
      failed: makeFrostPengu('failed'),
    },
  },
  {
    manifest: {
      id: 'magma-golem',
      displayName: '熔岩小石怪',
      description: 'Basalt pixel rock golem powered by an amber magma core.',
      author: 'petpet',
      license: 'CC0-1.0',
      theme: '元素像素幻兽',
      format: 'simple',
      renderMode: 'pixel',
      intensity: 'subtle',
      showBadges: true,
      states: { default: 'default.svg', running: 'running.svg', waiting: 'waiting.svg', done: 'done.svg', failed: 'failed.svg' },
      reactions: {
        running: { bubble: '蓝白炽热炉心超频中' },
        waiting: { bubble: '安静石化待命' },
        done: { bubble: '长出翡翠宝石啦！' },
        failed: { bubble: '核心熄火裂开了！' },
      },
    },
    svgs: {
      default: makeMagmaGolem('default'),
      running: makeMagmaGolem('running'),
      waiting: makeMagmaGolem('waiting'),
      done: makeMagmaGolem('done'),
      failed: makeMagmaGolem('failed'),
    },
  },
  {
    manifest: {
      id: 'shadow-imp',
      displayName: '暗影小恶魔',
      description: 'Midnight bat-eared pixel imp guarding a ruby gem.',
      author: 'petpet',
      license: 'CC0-1.0',
      theme: '元素像素幻兽',
      format: 'simple',
      renderMode: 'pixel',
      intensity: 'bouncy',
      showBadges: true,
      states: { default: 'default.svg', running: 'running.svg', waiting: 'waiting.svg', done: 'done.svg', failed: 'failed.svg' },
      reactions: {
        running: { bubble: '夜翼展开夜间突击中' },
        waiting: { bubble: '托腮眨眼等你决定' },
        done: { bubble: '奉上红宝石完成！' },
        failed: { bubble: '吓成一团大眼煤球！' },
      },
    },
    svgs: {
      default: makeShadowImp('default'),
      running: makeShadowImp('running'),
      waiting: makeShadowImp('waiting'),
      done: makeShadowImp('done'),
      failed: makeShadowImp('failed'),
    },
  },
];
