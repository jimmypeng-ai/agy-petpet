import type { ExpressionSlotId } from './spec.js';
import type { StarterTemplate } from './templates.js';

function makeTamagoChick(mood: ExpressionSlotId): string {
  let chick = `
    <rect x="48" y="42" width="64" height="54" fill="#0f172a"/>
    <rect x="52" y="46" width="56" height="48" fill="#fde047"/>
    <rect x="60" y="64" width="8" height="10" fill="#0f172a"/>
    <rect x="92" y="64" width="8" height="10" fill="#0f172a"/>
    <rect x="62" y="66" width="3" height="3" fill="#ffffff"/>
    <rect x="94" y="66" width="3" height="3" fill="#ffffff"/>
    <rect x="74" y="74" width="12" height="8" fill="#f97316"/>
    <rect x="52" y="76" width="8" height="5" fill="#fda4af"/>
    <rect x="100" y="76" width="8" height="5" fill="#fda4af"/>
  `;
  let extra = '';

  if (mood === 'running') {
    chick = `
      <rect x="48" y="40" width="64" height="54" fill="#0f172a"/>
      <rect x="52" y="44" width="56" height="48" fill="#fde047"/>
      <rect x="28" y="64" width="18" height="14" fill="#fde047" stroke="#0f172a" stroke-width="3"/>
      <rect x="114" y="64" width="18" height="14" fill="#fde047" stroke="#0f172a" stroke-width="3"/>
      <rect x="58" y="64" width="12" height="5" fill="#0f172a"/>
      <rect x="90" y="64" width="12" height="5" fill="#0f172a"/>
      <rect x="74" y="72" width="12" height="8" fill="#f97316"/>
    `;
    extra = `<rect x="116" y="34" width="8" height="12" fill="#38bdf8"/>`;
  } else if (mood === 'waiting') {
    chick = `
      <!-- Shell lid lowered peeking eyes -->
      <rect x="44" y="32" width="72" height="42" fill="#0f172a"/>
      <rect x="48" y="36" width="64" height="34" fill="#fffbeb"/>
      <rect x="58" y="44" width="10" height="8" fill="#f472b6"/>
      <rect x="90" y="48" width="8" height="8" fill="#f472b6"/>
      <rect x="48" y="70" width="64" height="18" fill="#0f172a"/>
      <rect x="62" y="74" width="8" height="8" fill="#ffffff"/>
      <rect x="90" y="74" width="8" height="8" fill="#ffffff"/>
      <rect x="64" y="76" width="4" height="4" fill="#0f172a"/>
      <rect x="92" y="76" width="4" height="4" fill="#0f172a"/>
    `;
  } else if (mood === 'done') {
    chick = `
      <rect x="48" y="42" width="64" height="54" fill="#0f172a"/>
      <rect x="52" y="46" width="56" height="48" fill="#fde047"/>
      <rect x="58" y="66" width="12" height="4" fill="#0f172a"/>
      <rect x="61" y="62" width="6" height="4" fill="#0f172a"/>
      <rect x="90" y="66" width="12" height="4" fill="#0f172a"/>
      <rect x="93" y="62" width="6" height="4" fill="#0f172a"/>
      <rect x="74" y="74" width="12" height="8" fill="#fb7185"/>
    `;
    extra = `
      <rect x="62" y="20" width="36" height="16" fill="#facc15" stroke="#0f172a" stroke-width="3"/>
      <rect x="66" y="14" width="6" height="6" fill="#facc15"/>
      <rect x="77" y="12" width="6" height="8" fill="#facc15"/>
      <rect x="88" y="14" width="6" height="6" fill="#facc15"/>
    `;
  } else if (mood === 'failed') {
    chick = `
      <rect x="48" y="42" width="64" height="54" fill="#0f172a"/>
      <rect x="52" y="46" width="56" height="48" fill="#fef08a"/>
      <rect x="56" y="60" width="4" height="4" fill="#dc2626"/>
      <rect x="64" y="60" width="4" height="4" fill="#dc2626"/>
      <rect x="60" y="64" width="4" height="4" fill="#dc2626"/>
      <rect x="56" y="68" width="4" height="4" fill="#dc2626"/>
      <rect x="64" y="68" width="4" height="4" fill="#dc2626"/>
      <rect x="92" y="60" width="4" height="4" fill="#dc2626"/>
      <rect x="100" y="60" width="4" height="4" fill="#dc2626"/>
      <rect x="96" y="64" width="4" height="4" fill="#dc2626"/>
      <rect x="92" y="68" width="4" height="4" fill="#dc2626"/>
      <rect x="100" y="68" width="4" height="4" fill="#dc2626"/>
      <rect x="74" y="76" width="12" height="6" fill="#f97316"/>
    `;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160" shape-rendering="crispEdges">
    ${chick}
    <!-- Cracked pixel bottom eggshell -->
    <rect x="38" y="88" width="84" height="48" fill="#0f172a"/>
    <rect x="42" y="92" width="76" height="40" fill="#fffbeb"/>
    <polygon points="42,92 56,82 70,92 80,82 92,92 106,82 118,92" fill="#fffbeb" stroke="#0f172a" stroke-width="3" stroke-linejoin="miter"/>
    <rect x="54" y="106" width="10" height="10" fill="#f472b6"/>
    <rect x="94" y="112" width="12" height="10" fill="#f472b6"/>
    ${extra}
  </svg>`;
}

function makeSlimeKing(mood: ExpressionSlotId): string {
  let bodyColor = '#3b82f6';
  let bodyH = 66;
  let bodyY = 66;
  let eyes = `
    <rect x="54" y="86" width="10" height="14" fill="#ffffff"/>
    <rect x="96" y="86" width="10" height="14" fill="#ffffff"/>
    <rect x="58" y="90" width="6" height="8" fill="#0f172a"/>
    <rect x="100" y="90" width="6" height="8" fill="#0f172a"/>
    <rect x="68" y="108" width="24" height="5" fill="#dc2626"/>
  `;
  let crownTransform = '';

  if (mood === 'running') {
    bodyColor = '#0ea5e9';
    eyes = `
      <rect x="52" y="88" width="14" height="6" fill="#0f172a"/>
      <rect x="94" y="88" width="14" height="6" fill="#0f172a"/>
      <rect x="68" y="108" width="24" height="5" fill="#dc2626"/>
    `;
  } else if (mood === 'waiting') {
    eyes = `
      <rect x="54" y="90" width="12" height="6" fill="#ffffff"/>
      <rect x="94" y="90" width="12" height="6" fill="#ffffff"/>
      <rect x="58" y="92" width="6" height="4" fill="#0f172a"/>
      <rect x="98" y="92" width="6" height="4" fill="#0f172a"/>
      <rect x="76" y="108" width="8" height="6" fill="#0f172a"/>
    `;
  } else if (mood === 'done') {
    bodyColor = '#2563eb';
    eyes = `
      <rect x="52" y="92" width="14" height="4" fill="#0f172a"/>
      <rect x="56" y="88" width="6" height="4" fill="#0f172a"/>
      <rect x="94" y="92" width="14" height="4" fill="#0f172a"/>
      <rect x="98" y="88" width="6" height="4" fill="#0f172a"/>
      <rect x="66" y="106" width="28" height="10" fill="#fb7185"/>
    `;
  } else if (mood === 'failed') {
    bodyColor = '#60a5fa';
    bodyY = 82;
    bodyH = 52;
    crownTransform = 'translate(14 14)';
    eyes = `
      <rect x="52" y="94" width="4" height="4" fill="#dc2626"/>
      <rect x="60" y="94" width="4" height="4" fill="#dc2626"/>
      <rect x="56" y="98" width="4" height="4" fill="#dc2626"/>
      <rect x="52" y="102" width="4" height="4" fill="#dc2626"/>
      <rect x="60" y="102" width="4" height="4" fill="#dc2626"/>
      <rect x="96" y="94" width="4" height="4" fill="#dc2626"/>
      <rect x="104" y="94" width="4" height="4" fill="#dc2626"/>
      <rect x="100" y="98" width="4" height="4" fill="#dc2626"/>
      <rect x="96" y="102" width="4" height="4" fill="#dc2626"/>
      <rect x="104" y="102" width="4" height="4" fill="#dc2626"/>
      <rect x="70" y="114" width="20" height="4" fill="#0f172a"/>
    `;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160" shape-rendering="crispEdges">
    <!-- Teardrop slime body -->
    <rect x="68" y="48" width="24" height="18" fill="${bodyColor}" stroke="#0f172a" stroke-width="4"/>
    <rect x="30" y="${bodyY}" width="100" height="${bodyH}" fill="#0f172a"/>
    <rect x="34" y="${bodyY + 4}" width="92" height="${bodyH - 8}" fill="${bodyColor}"/>
    <rect x="46" y="${bodyY + 10}" width="16" height="8" fill="#93c5fd"/>
    <!-- Golden royal crown -->
    <g transform="${crownTransform}">
      <rect x="54" y="34" width="52" height="18" fill="#facc15" stroke="#0f172a" stroke-width="3"/>
      <rect x="54" y="24" width="10" height="10" fill="#facc15" stroke="#0f172a" stroke-width="3"/>
      <rect x="75" y="20" width="10" height="14" fill="#facc15" stroke="#0f172a" stroke-width="3"/>
      <rect x="96" y="24" width="10" height="10" fill="#facc15" stroke="#0f172a" stroke-width="3"/>
      <rect x="76" y="39" width="8" height="8" fill="#ef4444"/>
    </g>
    ${eyes}
  </svg>`;
}

function makeChestMimic(mood: ExpressionSlotId): string {
  let lidY = 44;
  let interior = '';
  let eyes = `
    <rect x="54" y="66" width="10" height="10" fill="#facc15"/>
    <rect x="96" y="66" width="10" height="10" fill="#facc15"/>
    <rect x="58" y="70" width="4" height="4" fill="#0f172a"/>
    <rect x="100" y="70" width="4" height="4" fill="#0f172a"/>
  `;

  if (mood === 'running') {
    lidY = 26;
    interior = `
      <rect x="36" y="62" width="88" height="24" fill="#0f172a"/>
      <rect x="46" y="66" width="16" height="12" fill="#facc15"/>
      <rect x="70" y="64" width="18" height="14" fill="#fde047"/>
      <rect x="96" y="66" width="16" height="12" fill="#facc15"/>
    `;
    eyes = `
      <rect x="54" y="42" width="12" height="8" fill="#38bdf8"/>
      <rect x="94" y="42" width="12" height="8" fill="#38bdf8"/>
    `;
  } else if (mood === 'waiting') {
    eyes = `
      <rect x="54" y="68" width="12" height="5" fill="#fbbf24"/>
      <rect x="94" y="68" width="12" height="5" fill="#fbbf24"/>
    `;
  } else if (mood === 'done') {
    lidY = 24;
    interior = `
      <rect x="36" y="62" width="88" height="24" fill="#0f172a"/>
      <rect x="48" y="64" width="14" height="14" fill="#38bdf8"/>
      <rect x="72" y="62" width="16" height="16" fill="#fde047"/>
      <rect x="98" y="64" width="14" height="14" fill="#f43f5e"/>
    `;
    eyes = `
      <rect x="52" y="44" width="14" height="4" fill="#fde047"/>
      <rect x="94" y="44" width="14" height="4" fill="#fde047"/>
    `;
  } else if (mood === 'failed') {
    interior = `<rect x="66" y="88" width="28" height="14" fill="#fb7185" stroke="#0f172a" stroke-width="3"/>`;
    eyes = `
      <rect x="54" y="64" width="4" height="4" fill="#ef4444"/>
      <rect x="62" y="64" width="4" height="4" fill="#ef4444"/>
      <rect x="58" y="68" width="4" height="4" fill="#ef4444"/>
      <rect x="54" y="72" width="4" height="4" fill="#ef4444"/>
      <rect x="62" y="72" width="4" height="4" fill="#ef4444"/>
      <rect x="96" y="64" width="4" height="4" fill="#ef4444"/>
      <rect x="104" y="64" width="4" height="4" fill="#ef4444"/>
      <rect x="100" y="68" width="4" height="4" fill="#ef4444"/>
      <rect x="96" y="72" width="4" height="4" fill="#ef4444"/>
      <rect x="104" y="72" width="4" height="4" fill="#ef4444"/>
    `;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160" shape-rendering="crispEdges">
    ${interior}
    <!-- Chest base -->
    <rect x="30" y="82" width="100" height="52" fill="#0f172a"/>
    <rect x="34" y="86" width="92" height="44" fill="#92400e"/>
    <rect x="34" y="86" width="10" height="44" fill="#f59e0b"/>
    <rect x="116" y="86" width="10" height="44" fill="#f59e0b"/>
    <rect x="34" y="120" width="92" height="10" fill="#f59e0b"/>
    <!-- Chest lid -->
    <rect x="28" y="${lidY}" width="104" height="40" fill="#0f172a"/>
    <rect x="32" y="${lidY + 4}" width="96" height="32" fill="#b45309"/>
    <rect x="32" y="${lidY + 4}" width="10" height="32" fill="#facc15"/>
    <rect x="118" y="${lidY + 4}" width="10" height="32" fill="#facc15"/>
    <!-- Golden lock clasp -->
    <rect x="70" y="78" width="20" height="18" fill="#facc15" stroke="#0f172a" stroke-width="3"/>
    <rect x="77" y="83" width="6" height="8" fill="#0f172a"/>
    ${eyes}
  </svg>`;
}

function makeMushroomKin(mood: ExpressionSlotId): string {
  let capColor = '#ef4444';
  let eyes = `
    <rect x="64" y="90" width="8" height="14" fill="#0f172a"/>
    <rect x="88" y="90" width="8" height="14" fill="#0f172a"/>
    <rect x="66" y="92" width="3" height="4" fill="#ffffff"/>
    <rect x="90" y="92" width="3" height="4" fill="#ffffff"/>
    <rect x="74" y="108" width="12" height="4" fill="#92400e"/>
  `;
  let extra = '';

  if (mood === 'running') {
    eyes = `
      <rect x="62" y="88" width="10" height="6" fill="#0f172a"/>
      <rect x="88" y="88" width="10" height="6" fill="#0f172a"/>
      <rect x="74" y="108" width="12" height="4" fill="#92400e"/>
    `;
    extra = `<rect x="22" y="74" width="8" height="8" fill="#fde047"/><rect x="130" y="66" width="8" height="8" fill="#fde047"/>`;
  } else if (mood === 'waiting') {
    eyes = `
      <rect x="64" y="94" width="8" height="6" fill="#0f172a"/>
      <rect x="88" y="94" width="8" height="6" fill="#0f172a"/>
    `;
  } else if (mood === 'done') {
    capColor = '#f59e0b';
    eyes = `
      <rect x="60" y="94" width="12" height="4" fill="#0f172a"/>
      <rect x="64" y="90" width="4" height="4" fill="#0f172a"/>
      <rect x="88" y="94" width="12" height="4" fill="#0f172a"/>
      <rect x="92" y="90" width="4" height="4" fill="#0f172a"/>
      <rect x="72" y="106" width="16" height="8" fill="#fb7185"/>
    `;
    extra = `<rect x="24" y="34" width="8" height="8" fill="#fde047"/><rect x="128" y="34" width="8" height="8" fill="#fde047"/>`;
  } else if (mood === 'failed') {
    capColor = '#9333ea';
    eyes = `
      <rect x="62" y="88" width="4" height="4" fill="#dc2626"/>
      <rect x="70" y="88" width="4" height="4" fill="#dc2626"/>
      <rect x="66" y="92" width="4" height="4" fill="#dc2626"/>
      <rect x="62" y="96" width="4" height="4" fill="#dc2626"/>
      <rect x="70" y="96" width="4" height="4" fill="#dc2626"/>
      <rect x="88" y="88" width="4" height="4" fill="#dc2626"/>
      <rect x="96" y="88" width="4" height="4" fill="#dc2626"/>
      <rect x="92" y="92" width="4" height="4" fill="#dc2626"/>
      <rect x="88" y="96" width="4" height="4" fill="#dc2626"/>
      <rect x="96" y="96" width="4" height="4" fill="#dc2626"/>
    `;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160" shape-rendering="crispEdges">
    <!-- Chubby cream stem body -->
    <rect x="48" y="80" width="64" height="46" fill="#0f172a"/>
    <rect x="52" y="82" width="56" height="40" fill="#fef3c7"/>
    <!-- Feet -->
    <rect x="52" y="126" width="18" height="12" fill="#92400e" stroke="#0f172a" stroke-width="3"/>
    <rect x="90" y="126" width="18" height="12" fill="#92400e" stroke="#0f172a" stroke-width="3"/>
    <!-- Spotted pixel cap -->
    <rect x="44" y="26" width="72" height="10" fill="#0f172a"/>
    <rect x="30" y="36" width="100" height="48" fill="#0f172a"/>
    <rect x="48" y="30" width="64" height="10" fill="${capColor}"/>
    <rect x="34" y="40" width="92" height="40" fill="${capColor}"/>
    <!-- White mushroom spots -->
    <rect x="42" y="48" width="16" height="16" fill="#ffffff"/>
    <rect x="72" y="38" width="18" height="16" fill="#ffffff"/>
    <rect x="102" y="50" width="16" height="16" fill="#ffffff"/>
    ${eyes}
    ${extra}
  </svg>`;
}

function makeAlienInvader(mood: ExpressionSlotId): string {
  let bodyColor = '#22c55e';
  let eyes = `
    <rect x="54" y="64" width="12" height="12" fill="#0f172a"/>
    <rect x="94" y="64" width="12" height="12" fill="#0f172a"/>
    <rect x="58" y="68" width="4" height="4" fill="#ffffff"/>
    <rect x="98" y="68" width="4" height="4" fill="#ffffff"/>
  `;
  let extra = '';

  if (mood === 'running') {
    bodyColor = '#4ade80';
    eyes = `
      <rect x="54" y="64" width="12" height="12" fill="#38bdf8"/>
      <rect x="94" y="64" width="12" height="12" fill="#38bdf8"/>
    `;
    extra = `<rect x="76" y="18" width="8" height="16" fill="#22d3ee"/>`;
  } else if (mood === 'waiting') {
    eyes = `
      <rect x="54" y="68" width="12" height="6" fill="#0f172a"/>
      <rect x="94" y="68" width="12" height="6" fill="#0f172a"/>
    `;
    extra = `<rect x="40" y="24" width="10" height="10" fill="#fbbf24"/><rect x="110" y="24" width="10" height="10" fill="#fbbf24"/>`;
  } else if (mood === 'done') {
    bodyColor = '#22d3ee';
    eyes = `
      <rect x="52" y="68" width="16" height="4" fill="#0f172a"/>
      <rect x="56" y="64" width="8" height="4" fill="#0f172a"/>
      <rect x="92" y="68" width="16" height="4" fill="#0f172a"/>
      <rect x="96" y="64" width="8" height="4" fill="#0f172a"/>
    `;
    extra = `<rect x="20" y="42" width="12" height="28" fill="#22d3ee"/><rect x="128" y="42" width="12" height="28" fill="#22d3ee"/>`;
  } else if (mood === 'failed') {
    bodyColor = '#f43f5e';
    eyes = `
      <rect x="54" y="64" width="12" height="12" fill="#fef08a"/>
      <rect x="94" y="64" width="12" height="12" fill="#fef08a"/>
    `;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160" shape-rendering="crispEdges">
    <!-- Classic 8-bit antennae -->
    <rect x="44" y="30" width="10" height="16" fill="${bodyColor}"/>
    <rect x="106" y="30" width="10" height="16" fill="${bodyColor}"/>
    <!-- Side claws -->
    <rect x="22" y="72" width="14" height="32" fill="${bodyColor}" stroke="#0f172a" stroke-width="3"/>
    <rect x="124" y="72" width="14" height="32" fill="${bodyColor}" stroke="#0f172a" stroke-width="3"/>
    <!-- Body -->
    <rect x="38" y="46" width="84" height="58" fill="#0f172a"/>
    <rect x="42" y="50" width="76" height="50" fill="${bodyColor}"/>
    <!-- Pixel tentacles/legs -->
    <rect x="48" y="104" width="14" height="22" fill="${bodyColor}"/>
    <rect x="73" y="104" width="14" height="22" fill="${bodyColor}"/>
    <rect x="98" y="104" width="14" height="22" fill="${bodyColor}"/>
    ${eyes}
    ${extra}
  </svg>`;
}

export const ARCADE_TEMPLATES: StarterTemplate[] = [
  {
    manifest: {
      id: 'tamago-chick',
      displayName: '拓麻像素鸡',
      description: 'Retro virtual-pet chick popping out of a polka-dot eggshell.',
      author: 'petpet',
      license: 'CC0-1.0',
      theme: '复古街机像素',
      format: 'simple',
      renderMode: 'pixel',
      intensity: 'bouncy',
      showBadges: true,
      states: { default: 'default.svg', running: 'running.svg', waiting: 'waiting.svg', done: 'done.svg', failed: 'failed.svg' },
      reactions: {
        running: { bubble: '拍打小翅膀赶工中！' },
        waiting: { bubble: '扣上蛋壳露眼看你' },
        done: { bubble: '叽！加冕成功！' },
        failed: { bubble: '蛋壳震裂啦！' },
      },
    },
    svgs: {
      default: makeTamagoChick('default'),
      running: makeTamagoChick('running'),
      waiting: makeTamagoChick('waiting'),
      done: makeTamagoChick('done'),
      failed: makeTamagoChick('failed'),
    },
  },
  {
    manifest: {
      id: 'slime-king',
      displayName: '皇冠史莱姆',
      description: 'Classic 16-bit RPG blue pixel slime wearing a royal crown.',
      author: 'petpet',
      license: 'CC0-1.0',
      theme: '复古街机像素',
      format: 'simple',
      renderMode: 'pixel',
      intensity: 'bouncy',
      showBadges: true,
      states: { default: 'default.svg', running: 'running.svg', waiting: 'waiting.svg', done: 'done.svg', failed: 'failed.svg' },
      reactions: {
        running: { bubble: '史莱姆冲刺中！' },
        waiting: { bubble: '原地 Q 弹待命中' },
        done: { bubble: '王冠闪耀通关！' },
        failed: { bubble: '啪叽摊成一滩了…' },
      },
    },
    svgs: {
      default: makeSlimeKing('default'),
      running: makeSlimeKing('running'),
      waiting: makeSlimeKing('waiting'),
      done: makeSlimeKing('done'),
      failed: makeSlimeKing('failed'),
    },
  },
  {
    manifest: {
      id: 'chest-mimic',
      displayName: '宝箱小怪兽',
      description: 'RPG pixel treasure chest brimming with gold coins and gems.',
      author: 'petpet',
      license: 'CC0-1.0',
      theme: '复古街机像素',
      format: 'simple',
      renderMode: 'pixel',
      intensity: 'normal',
      showBadges: true,
      states: { default: 'default.svg', running: 'running.svg', waiting: 'waiting.svg', done: 'done.svg', failed: 'failed.svg' },
      reactions: {
        running: { bubble: '翻找宝箱算力中…' },
        waiting: { bubble: '盒盖轻晃等你开锁' },
        done: { bubble: '开出满箱钻石完成！' },
        failed: { bubble: '盒盖夹到舌头啦！' },
      },
    },
    svgs: {
      default: makeChestMimic('default'),
      running: makeChestMimic('running'),
      waiting: makeChestMimic('waiting'),
      done: makeChestMimic('done'),
      failed: makeChestMimic('failed'),
    },
  },
  {
    manifest: {
      id: 'mushroom-kin',
      displayName: '像素红伞菇',
      description: 'Cheerful spotted pixel mushroom buddy powering up your build.',
      author: 'petpet',
      license: 'CC0-1.0',
      theme: '复古街机像素',
      format: 'simple',
      renderMode: 'pixel',
      intensity: 'bouncy',
      showBadges: true,
      states: { default: 'default.svg', running: 'running.svg', waiting: 'waiting.svg', done: 'done.svg', failed: 'failed.svg' },
      reactions: {
        running: { bubble: '撒出金粉冲刺中' },
        waiting: { bubble: '压低伞帽躲在后面' },
        done: { bubble: '1UP 金菇完成！' },
        failed: { bubble: '变成毒蘑菇警报！' },
      },
    },
    svgs: {
      default: makeMushroomKin('default'),
      running: makeMushroomKin('running'),
      waiting: makeMushroomKin('waiting'),
      done: makeMushroomKin('done'),
      failed: makeMushroomKin('failed'),
    },
  },
  {
    manifest: {
      id: 'alien-invader',
      displayName: '太空像素蟹',
      description: 'Neon 8-bit arcade space alien defending your codebase.',
      author: 'petpet',
      license: 'CC0-1.0',
      theme: '复古街机像素',
      format: 'simple',
      renderMode: 'pixel',
      intensity: 'normal',
      showBadges: true,
      states: { default: 'default.svg', running: 'running.svg', waiting: 'waiting.svg', done: 'done.svg', failed: 'failed.svg' },
      reactions: {
        running: { bubble: '发射 8-bit 激光中' },
        waiting: { bubble: '触角闪烁待命' },
        done: { bubble: '举起双钳胜利之舞！' },
        failed: { bubble: '遭到像素故障攻击！' },
      },
    },
    svgs: {
      default: makeAlienInvader('default'),
      running: makeAlienInvader('running'),
      waiting: makeAlienInvader('waiting'),
      done: makeAlienInvader('done'),
      failed: makeAlienInvader('failed'),
    },
  },
];
