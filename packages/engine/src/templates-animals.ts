import type { ExpressionSlotId } from './spec.js';
import type { StarterTemplate } from './templates.js';

function makeShibaCoder(mood: ExpressionSlotId): string {
  let eyes = `
    <circle cx="63" cy="70" r="5.5" fill="#0f172a"/>
    <circle cx="61" cy="68" r="2" fill="#ffffff"/>
    <circle cx="97" cy="70" r="5.5" fill="#0f172a"/>
    <circle cx="95" cy="68" r="2" fill="#ffffff"/>
  `;
  let mouth = `<path d="M74 87 Q77 91 80 87 Q83 91 86 87" fill="none" stroke="#451a03" stroke-width="2.8" stroke-linecap="round"/>`;
  let props = `
    <!-- Headphones resting around collar -->
    <path d="M46 98 C46 110 114 110 114 98" fill="none" stroke="#334155" stroke-width="5" stroke-linecap="round"/>
    <rect x="40" y="94" width="10" height="14" rx="4" fill="#38bdf8" stroke="#0f172a" stroke-width="2.5"/>
    <rect x="110" y="94" width="10" height="14" rx="4" fill="#38bdf8" stroke="#0f172a" stroke-width="2.5"/>
  `;

  if (mood === 'running') {
    eyes = `
      <circle cx="63" cy="70" r="9.5" fill="#0f172a" opacity="0.18" stroke="#0f172a" stroke-width="2.8"/>
      <circle cx="97" cy="70" r="9.5" fill="#0f172a" opacity="0.18" stroke="#0f172a" stroke-width="2.8"/>
      <line x1="72.5" y1="70" x2="87.5" y2="70" stroke="#0f172a" stroke-width="2.5"/>
      <line x1="58" y1="68" x2="67" y2="68" stroke="#22d3ee" stroke-width="2.8" stroke-linecap="round"/>
      <line x1="92" y1="68" x2="101" y2="68" stroke="#22d3ee" stroke-width="2.8" stroke-linecap="round"/>
    `;
    props = `
      <!-- Headphones on ears -->
      <path d="M36 68 C36 30 124 30 124 68" fill="none" stroke="#1e293b" stroke-width="5" stroke-linecap="round"/>
      <rect x="30" y="58" width="10" height="22" rx="4" fill="#38bdf8" stroke="#0f172a" stroke-width="2.5"/>
      <rect x="120" y="58" width="10" height="22" rx="4" fill="#38bdf8" stroke="#0f172a" stroke-width="2.5"/>
      <!-- Tiny keyboard -->
      <rect x="44" y="122" width="72" height="16" rx="4" fill="#1e293b" stroke="#0f172a" stroke-width="3"/>
      <line x1="52" y1="130" x2="108" y2="130" stroke="#38bdf8" stroke-width="3" stroke-dasharray="6 4"/>
    `;
  } else if (mood === 'waiting') {
    eyes = `
      <circle cx="63" cy="70" r="5.5" fill="#0f172a"/>
      <circle cx="61" cy="68" r="2" fill="#ffffff"/>
      <path d="M90 70 Q97 65 104 70" fill="none" stroke="#0f172a" stroke-width="3.2" stroke-linecap="round"/>
    `;
    mouth = `
      <path d="M74 87 Q80 91 86 87" fill="none" stroke="#451a03" stroke-width="2.6" stroke-linecap="round"/>
      <ellipse cx="80" cy="93" rx="4.5" ry="5" fill="#fb7185" stroke="#451a03" stroke-width="2"/>
    `;
  } else if (mood === 'done') {
    eyes = `
      <path d="M56 71 Q63 62 70 71" fill="none" stroke="#0f172a" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M90 71 Q97 62 104 71" fill="none" stroke="#0f172a" stroke-width="3.5" stroke-linecap="round"/>
    `;
    mouth = `<path d="M72 86 Q80 96 88 86 Z" fill="#fb7185" stroke="#451a03" stroke-width="2.4"/>`;
    props = `
      <polygon points="130,30 133,37 140,38 135,43 136,50 130,46 124,50 125,43 120,38 127,37" fill="#fde047" stroke="#0f172a" stroke-width="1.8"/>
    `;
  } else if (mood === 'failed') {
    eyes = `
      <path d="M58 65 L68 75 M68 65 L58 75" stroke="#dc2626" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M92 65 L102 75 M102 65 L92 75" stroke="#dc2626" stroke-width="3.5" stroke-linecap="round"/>
    `;
    mouth = `<path d="M71 91 Q76 86 80 91 Q84 96 89 91" fill="none" stroke="#451a03" stroke-width="2.8" stroke-linecap="round"/>`;
    props = `<path d="M124 48 C130 58 130 66 124 66 C118 66 118 58 124 48 Z" fill="#38bdf8" stroke="#0f172a" stroke-width="2"/>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160">
    <!-- Ears -->
    <polygon points="44,56 48,24 72,44" fill="#ea8c32" stroke="#451a03" stroke-width="3.5" stroke-linejoin="round"/>
    <polygon points="116,56 112,24 88,44" fill="#ea8c32" stroke="#451a03" stroke-width="3.5" stroke-linejoin="round"/>
    <polygon points="50,50 52,33 65,45" fill="#fef3c7"/>
    <polygon points="110,50 108,33 95,45" fill="#fef3c7"/>
    <!-- Body -->
    <path d="M50 96 C44 122 50 138 80 138 C110 138 116 122 110 96 Z" fill="#ea8c32" stroke="#451a03" stroke-width="3.5"/>
    <ellipse cx="80" cy="118" rx="18" ry="16" fill="#fef3c7"/>
    <!-- Head -->
    <ellipse cx="80" cy="70" rx="40" ry="34" fill="#ea8c32" stroke="#451a03" stroke-width="3.5"/>
    <!-- Shiba cream cheeks -->
    <path d="M44 74 C44 96 64 102 80 102 C96 102 116 96 116 74 C104 72 94 78 80 78 C66 78 56 72 44 74 Z" fill="#fef3c7"/>
    <!-- Signature Shiba eyebrow dots -->
    <ellipse cx="64" cy="57" rx="4.5" ry="2.8" fill="#fef3c7"/>
    <ellipse cx="96" cy="57" rx="4.5" ry="2.8" fill="#fef3c7"/>
    <!-- Rosy cheeks -->
    <ellipse cx="52" cy="81" rx="5.5" ry="3.2" fill="#fda4af" opacity="0.85"/>
    <ellipse cx="108" cy="81" rx="5.5" ry="3.2" fill="#fda4af" opacity="0.85"/>
    <!-- Nose -->
    <ellipse cx="80" cy="80" rx="4.8" ry="3.4" fill="#1e293b"/>
    ${eyes}
    ${mouth}
    ${props}
  </svg>`;
}

function makeCapyZen(mood: ExpressionSlotId): string {
  let yuzu = `
    <circle cx="80" cy="36" r="11" fill="#f97316" stroke="#451a03" stroke-width="3"/>
    <ellipse cx="84" cy="25" rx="5" ry="2.8" transform="rotate(-20 84 25)" fill="#22c55e" stroke="#14532d" stroke-width="1.5"/>
  `;
  let eyes = `
    <line x1="56" y1="68" x2="68" y2="68" stroke="#292524" stroke-width="3.5" stroke-linecap="round"/>
    <line x1="92" y1="68" x2="104" y2="68" stroke="#292524" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M74 82 Q77 86 80 82 Q83 86 86 82" fill="none" stroke="#292524" stroke-width="2.6" stroke-linecap="round"/>
  `;
  let extra = `
    <path d="M36 96 Q30 82 40 74" fill="none" stroke="#cbd5e1" stroke-width="3" stroke-linecap="round"/>
    <path d="M124 96 Q130 82 120 74" fill="none" stroke="#cbd5e1" stroke-width="3" stroke-linecap="round"/>
  `;

  if (mood === 'running') {
    eyes = `
      <circle cx="62" cy="68" r="4.5" fill="#292524"/>
      <circle cx="98" cy="68" r="4.5" fill="#292524"/>
      <path d="M74 82 Q80 86 86 82" fill="none" stroke="#292524" stroke-width="2.8" stroke-linecap="round"/>
    `;
    extra = `
      <!-- Hachimaki headband + water splashes -->
      <rect x="44" y="54" width="72" height="7" rx="3" fill="#f8fafc" stroke="#292524" stroke-width="2"/>
      <circle cx="80" cy="57.5" r="3" fill="#ef4444"/>
      <circle cx="28" cy="100" r="4.5" fill="#38bdf8"/>
      <circle cx="132" cy="100" r="4.5" fill="#38bdf8"/>
    `;
  } else if (mood === 'waiting') {
    eyes = `
      <circle cx="62" cy="68" r="4.5" fill="#292524"/>
      <line x1="92" y1="68" x2="104" y2="68" stroke="#292524" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="80" cy="83" r="3.2" fill="#292524"/>
    `;
    yuzu = `
      <circle cx="72" cy="37" r="10" fill="#f97316" stroke="#451a03" stroke-width="2.8"/>
      <circle cx="92" cy="38" r="8" fill="#fde047" stroke="#451a03" stroke-width="2.5"/>
      <polygon points="100,38 105,40 100,42" fill="#f97316"/>
    `;
  } else if (mood === 'done') {
    eyes = `
      <path d="M55 70 Q62 62 69 70" fill="none" stroke="#292524" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M91 70 Q98 62 105 70" fill="none" stroke="#292524" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M74 82 Q80 88 86 82" fill="none" stroke="#292524" stroke-width="2.8" stroke-linecap="round"/>
    `;
    extra = `
      <circle cx="80" cy="24" r="5" fill="#f472b6"/>
      <circle cx="30" cy="48" r="4" fill="#fde047"/>
      <circle cx="130" cy="48" r="4" fill="#fde047"/>
    `;
  } else if (mood === 'failed') {
    yuzu = `
      <circle cx="106" cy="46" r="10" fill="#f97316" stroke="#451a03" stroke-width="2.8"/>
    `;
    eyes = `
      <path d="M57 63 L67 73 M67 63 L57 73" stroke="#dc2626" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M93 63 L103 73 M103 63 L93 73" stroke="#dc2626" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M72 85 Q80 80 88 85" fill="none" stroke="#292524" stroke-width="2.8" stroke-linecap="round"/>
    `;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160">
    <!-- Ears -->
    <circle cx="48" cy="52" r="9" fill="#9a6b4c" stroke="#451a03" stroke-width="3.2"/>
    <circle cx="112" cy="52" r="9" fill="#9a6b4c" stroke="#451a03" stroke-width="3.2"/>
    <!-- Capybara body & wide snout -->
    <ellipse cx="80" cy="82" rx="40" ry="36" fill="#a87954" stroke="#451a03" stroke-width="3.5"/>
    <ellipse cx="80" cy="80" rx="22" ry="15" fill="#7c5338"/>
    <ellipse cx="73" cy="75" rx="2.5" ry="3.2" fill="#292524"/>
    <ellipse cx="87" cy="75" rx="2.5" ry="3.2" fill="#292524"/>
    <ellipse cx="49" cy="79" rx="6" ry="3.5" fill="#fda4af" opacity="0.75"/>
    <ellipse cx="111" cy="79" rx="6" ry="3.5" fill="#fda4af" opacity="0.75"/>
    ${eyes}
    ${yuzu}
    <!-- Wooden cypress hot-spring tub -->
    <ellipse cx="80" cy="108" rx="54" ry="10" fill="#7dd3fc" stroke="#0284c7" stroke-width="2.5"/>
    <path d="M26 108 L34 134 C36 142 54 146 80 146 C106 146 124 142 126 134 L134 108 C118 116 42 116 26 108 Z" fill="#d97706" stroke="#451a03" stroke-width="3.5"/>
    <line x1="50" y1="115" x2="52" y2="142" stroke="#92400e" stroke-width="2.5"/>
    <line x1="80" y1="116" x2="80" y2="146" stroke="#92400e" stroke-width="2.5"/>
    <line x1="110" y1="115" x2="108" y2="142" stroke="#92400e" stroke-width="2.5"/>
    ${extra}
  </svg>`;
}

function makeBobaDuck(mood: ExpressionSlotId): string {
  let duckY = 0;
  let eyes = `
    <circle cx="66" cy="54" r="4.8" fill="#0f172a"/>
    <circle cx="64.5" cy="52.5" r="1.7" fill="#ffffff"/>
    <circle cx="94" cy="54" r="4.8" fill="#0f172a"/>
    <circle cx="92.5" cy="52.5" r="1.7" fill="#ffffff"/>
  `;
  let extra = '';

  if (mood === 'running') {
    eyes = `
      <path d="M60 51 L71 54 L60 57" fill="none" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/>
      <path d="M100 51 L89 54 L100 57" fill="none" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/>
    `;
    extra = `<circle cx="38" cy="60" r="3" fill="#bae6fd"/><circle cx="122" cy="56" r="3.5" fill="#bae6fd"/>`;
  } else if (mood === 'waiting') {
    duckY = 8;
    eyes = `
      <circle cx="66" cy="${54 + duckY}" r="4.8" fill="#0f172a"/>
      <circle cx="94" cy="${54 + duckY}" r="4.8" fill="#0f172a"/>
    `;
  } else if (mood === 'done') {
    duckY = -6;
    eyes = `
      <path d="M60 49 Q66 42 72 49" fill="none" stroke="#0f172a" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M88 49 Q94 42 100 49" fill="none" stroke="#0f172a" stroke-width="3.2" stroke-linecap="round"/>
    `;
    extra = `
      <polygon points="28,36 30,42 36,43 32,47 33,53 28,50 23,53 24,47 20,43 26,42" fill="#fde047" stroke="#0f172a" stroke-width="1.5"/>
      <polygon points="132,36 134,42 140,43 136,47 137,53 132,50 127,53 128,47 124,43 130,42" fill="#fde047" stroke="#0f172a" stroke-width="1.5"/>
    `;
  } else if (mood === 'failed') {
    duckY = 4;
    eyes = `
      <path d="M61 53 L70 62 M70 53 L61 62" stroke="#dc2626" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M90 53 L99 62 M99 53 L90 62" stroke="#dc2626" stroke-width="3.2" stroke-linecap="round"/>
    `;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160">
    <!-- Purple boba straw -->
    <path d="M108 72 L124 18 L134 21 L118 75 Z" fill="#c084fc" stroke="#0f172a" stroke-width="3" stroke-linejoin="round"/>
    <!-- Duckling peeking out -->
    <g transform="translate(0 ${duckY})">
      <circle cx="80" cy="56" r="28" fill="#fef08a" stroke="#0f172a" stroke-width="3.5"/>
      <ellipse cx="56" cy="61" rx="5" ry="3" fill="#fda4af" opacity="0.85"/>
      <ellipse cx="104" cy="61" rx="5" ry="3" fill="#fda4af" opacity="0.85"/>
      <ellipse cx="80" cy="62" rx="9" ry="5" fill="#fb923c" stroke="#0f172a" stroke-width="2.5"/>
      ${eyes}
    </g>
    <!-- Clear milk tea cup -->
    <path d="M40 70 L120 70 L110 136 C109 142 98 144 80 144 C62 144 51 142 50 136 Z" fill="#fef3c7" stroke="#0f172a" stroke-width="3.8" stroke-linejoin="round"/>
    <path d="M44 88 L116 88 L109 135 C108 140 96 142 80 142 C64 142 52 140 51 135 Z" fill="#fed7aa"/>
    <!-- Milk tea foam rim -->
    <ellipse cx="80" cy="70" rx="40" ry="7" fill="#ffffff" stroke="#0f172a" stroke-width="3"/>
    <!-- Duckling wings resting on cup rim -->
    <ellipse cx="52" cy="72" rx="10" ry="6" fill="#fde047" stroke="#0f172a" stroke-width="3"/>
    <ellipse cx="108" cy="72" rx="10" ry="6" fill="#fde047" stroke="#0f172a" stroke-width="3"/>
    <!-- Tapioca boba pearls -->
    <circle cx="62" cy="130" r="6" fill="#292524"/>
    <circle cx="75" cy="133" r="6.5" fill="#292524"/>
    <circle cx="89" cy="131" r="6" fill="#292524"/>
    <circle cx="101" cy="128" r="5.5" fill="#292524"/>
    <circle cx="69" cy="120" r="5" fill="#451a03"/>
    <circle cx="94" cy="118" r="5" fill="#451a03"/>
    ${extra}
  </svg>`;
}

function makeAxolotlAxl(mood: ExpressionSlotId): string {
  let gillColor = '#f43f5e';
  let eyes = `
    <circle cx="58" cy="70" r="5.5" fill="#0f172a"/>
    <circle cx="56.5" cy="68" r="2" fill="#ffffff"/>
    <circle cx="102" cy="70" r="5.5" fill="#0f172a"/>
    <circle cx="100.5" cy="68" r="2" fill="#ffffff"/>
    <path d="M70 80 Q80 88 90 80" fill="none" stroke="#881337" stroke-width="3.2" stroke-linecap="round"/>
  `;
  let extra = `<circle cx="132" cy="48" r="7" fill="#bae6fd" opacity="0.7" stroke="#38bdf8" stroke-width="2"/>`;

  if (mood === 'running') {
    gillColor = '#e11d48';
    eyes = `
      <path d="M52 66 L64 70 L52 74" fill="none" stroke="#0f172a" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M108 66 L96 70 L108 74" fill="none" stroke="#0f172a" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M72 82 Q80 78 88 82" fill="none" stroke="#881337" stroke-width="3.2" stroke-linecap="round"/>
    `;
    extra = `
      <circle cx="24" cy="54" r="5" fill="#bae6fd" stroke="#38bdf8" stroke-width="2"/>
      <circle cx="134" cy="44" r="7" fill="#bae6fd" stroke="#38bdf8" stroke-width="2"/>
      <circle cx="140" cy="30" r="4" fill="#bae6fd" stroke="#38bdf8" stroke-width="2"/>
    `;
  } else if (mood === 'waiting') {
    eyes = `
      <circle cx="58" cy="70" r="5" fill="#0f172a"/>
      <circle cx="102" cy="70" r="5" fill="#0f172a"/>
      <line x1="74" y1="81" x2="86" y2="81" stroke="#881337" stroke-width="3" stroke-linecap="round"/>
    `;
    extra = `<circle cx="84" cy="64" r="8" fill="#e0f2fe" opacity="0.8" stroke="#38bdf8" stroke-width="2"/>`;
  } else if (mood === 'done') {
    eyes = `
      <path d="M51 72 Q58 63 65 72" fill="none" stroke="#0f172a" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M95 72 Q102 63 109 72" fill="none" stroke="#0f172a" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M71 80 Q80 90 89 80 Z" fill="#fb7185" stroke="#881337" stroke-width="2.2"/>
    `;
    extra = `<polygon points="80,104 84,114 95,114 86,120 89,130 80,124 71,130 74,120 65,114 76,114" fill="#fde047" stroke="#0f172a" stroke-width="2.2"/>`;
  } else if (mood === 'failed') {
    gillColor = '#9f1239';
    eyes = `
      <path d="M53 65 L63 75 M63 65 L53 75" stroke="#dc2626" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M97 65 L107 75 M107 65 L97 75" stroke="#dc2626" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M70 84 Q75 79 80 84 Q85 89 90 84" fill="none" stroke="#881337" stroke-width="3" stroke-linecap="round"/>
    `;
    extra = '';
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160">
    <!-- External feathery gill stalks -->
    <line x1="42" y1="62" x2="18" y2="52" stroke="${gillColor}" stroke-width="8" stroke-linecap="round"/>
    <line x1="38" y1="72" x2="14" y2="72" stroke="${gillColor}" stroke-width="8" stroke-linecap="round"/>
    <line x1="42" y1="82" x2="20" y2="92" stroke="${gillColor}" stroke-width="8" stroke-linecap="round"/>
    <line x1="118" y1="62" x2="142" y2="52" stroke="${gillColor}" stroke-width="8" stroke-linecap="round"/>
    <line x1="122" y1="72" x2="146" y2="72" stroke="${gillColor}" stroke-width="8" stroke-linecap="round"/>
    <line x1="118" y1="82" x2="140" y2="92" stroke="${gillColor}" stroke-width="8" stroke-linecap="round"/>
    <!-- Tail fin -->
    <path d="M104 118 C126 112 138 122 132 132 C124 138 110 134 100 128 Z" fill="#fbcfe8" stroke="#881337" stroke-width="3"/>
    <!-- Body -->
    <ellipse cx="80" cy="116" rx="28" ry="24" fill="#fbcfe8" stroke="#881337" stroke-width="3.5"/>
    <ellipse cx="80" cy="118" rx="16" ry="15" fill="#fce7f3"/>
    <!-- Feet -->
    <ellipse cx="62" cy="138" rx="9" ry="6" fill="#f9a8d4" stroke="#881337" stroke-width="3"/>
    <ellipse cx="98" cy="138" rx="9" ry="6" fill="#f9a8d4" stroke="#881337" stroke-width="3"/>
    <!-- Big wide head -->
    <ellipse cx="80" cy="72" rx="44" ry="33" fill="#fbcfe8" stroke="#881337" stroke-width="3.5"/>
    <ellipse cx="52" cy="80" rx="6" ry="3.5" fill="#fb7185" opacity="0.65"/>
    <ellipse cx="108" cy="80" rx="6" ry="3.5" fill="#fb7185" opacity="0.65"/>
    ${eyes}
    ${extra}
  </svg>`;
}

function makeMechaHamster(mood: ExpressionSlotId): string {
  let ringColor = '#38bdf8';
  let eyes = `
    <circle cx="68" cy="70" r="5" fill="#0f172a"/>
    <circle cx="66.5" cy="68" r="1.8" fill="#ffffff"/>
    <circle cx="92" cy="70" r="5" fill="#0f172a"/>
    <circle cx="90.5" cy="68" r="1.8" fill="#ffffff"/>
  `;
  let prop = `
    <!-- Sunflower seed -->
    <ellipse cx="80" cy="100" rx="7" ry="10" fill="#334155" stroke="#0f172a" stroke-width="2.2"/>
    <line x1="80" y1="92" x2="80" y2="108" stroke="#e2e8f0" stroke-width="2"/>
  `;

  if (mood === 'running') {
    ringColor = '#22d3ee';
    eyes = `
      <path d="M62 66 L72 70 L62 74" fill="none" stroke="#0f172a" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M98 66 L88 70 L98 74" fill="none" stroke="#0f172a" stroke-width="3.2" stroke-linecap="round"/>
    `;
    prop = `
      <path d="M22 60 A60 60 0 0 1 36 34" fill="none" stroke="#38bdf8" stroke-width="4" stroke-linecap="round"/>
      <path d="M138 100 A60 60 0 0 1 124 126" fill="none" stroke="#38bdf8" stroke-width="4" stroke-linecap="round"/>
    `;
  } else if (mood === 'waiting') {
    ringColor = '#fbbf24';
    eyes = `
      <circle cx="68" cy="69" r="4.8" fill="#0f172a"/>
      <line x1="88" y1="69" x2="98" y2="69" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/>
    `;
    prop = '';
  } else if (mood === 'done') {
    ringColor = '#34d399';
    eyes = `
      <path d="M62 72 Q68 63 74 72" fill="none" stroke="#0f172a" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M86 72 Q92 63 98 72" fill="none" stroke="#0f172a" stroke-width="3.2" stroke-linecap="round"/>
    `;
    prop = `<ellipse cx="80" cy="100" rx="8" ry="11" fill="#facc15" stroke="#854d0e" stroke-width="2.5"/>`;
  } else if (mood === 'failed') {
    ringColor = '#ef4444';
    eyes = `
      <path d="M63 65 L73 75 M73 65 L63 75" stroke="#dc2626" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M87 65 L97 75 M97 65 L87 75" stroke="#dc2626" stroke-width="3.2" stroke-linecap="round"/>
    `;
    prop = '';
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" width="160" height="160">
    <!-- Cyber wheel ring -->
    <circle cx="80" cy="84" r="56" fill="#0f172a" opacity="0.12" stroke="#1e293b" stroke-width="9"/>
    <circle cx="80" cy="84" r="56" fill="none" stroke="${ringColor}" stroke-width="4" stroke-dasharray="18 8"/>
    <!-- Hamster ears -->
    <circle cx="56" cy="50" r="10" fill="#f59e0b" stroke="#451a03" stroke-width="3"/>
    <circle cx="104" cy="50" r="10" fill="#f59e0b" stroke="#451a03" stroke-width="3"/>
    <circle cx="56" cy="50" r="5" fill="#fda4af"/>
    <circle cx="104" cy="50" r="5" fill="#fda4af"/>
    <!-- Chubby hamster body -->
    <ellipse cx="80" cy="88" rx="34" ry="36" fill="#fef3c7" stroke="#451a03" stroke-width="3.5"/>
    <path d="M48 76 C50 50 110 50 112 76 C100 66 90 70 80 60 C70 70 60 66 48 76 Z" fill="#f59e0b"/>
    <!-- Puffy cheeks -->
    <circle cx="56" cy="80" r="10" fill="#fde68a"/>
    <circle cx="104" cy="80" r="10" fill="#fde68a"/>
    <ellipse cx="56" cy="81" rx="5" ry="3.2" fill="#fda4af" opacity="0.85"/>
    <ellipse cx="104" cy="81" rx="5" ry="3.2" fill="#fda4af" opacity="0.85"/>
    <!-- Nose & whiskers -->
    <polygon points="77,77 83,77 80,81" fill="#fb7185"/>
    <path d="M74 83 Q80 87 86 83" fill="none" stroke="#451a03" stroke-width="2.4" stroke-linecap="round"/>
    ${eyes}
    ${prop}
  </svg>`;
}

export const ANIMAL_TEMPLATES: StarterTemplate[] = [
  {
    manifest: {
      id: 'shiba-coder',
      displayName: '柴犬程序员',
      description: 'Energetic Shiba Inu coder wearing cyan headphones and glasses.',
      author: 'petpet',
      license: 'CC0-1.0',
      theme: '治愈萌宠森友',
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
        running: { bubble: '戴上耳机狂敲代码中' },
        waiting: { bubble: '歪头等你确认~' },
        done: { bubble: '汪！一次通过！' },
        failed: { bubble: '眼镜掉了，快查日志' },
      },
    },
    svgs: {
      default: makeShibaCoder('default'),
      running: makeShibaCoder('running'),
      waiting: makeShibaCoder('waiting'),
      done: makeShibaCoder('done'),
      failed: makeShibaCoder('failed'),
    },
  },
  {
    manifest: {
      id: 'capy-zen',
      displayName: '佛系卡皮巴拉',
      description: 'Zen capybara soaking in a yuzu hot spring tub.',
      author: 'petpet',
      license: 'CC0-1.0',
      theme: '治愈萌宠森友',
      format: 'simple',
      renderMode: 'smooth',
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
        running: { bubble: '情绪稳定，稳步推进中' },
        waiting: { bubble: '小鸭和橘子都在等你' },
        done: { bubble: '头顶开花，岁月静好' },
        failed: { bubble: '橘子掉了一半，先别慌' },
      },
    },
    svgs: {
      default: makeCapyZen('default'),
      running: makeCapyZen('running'),
      waiting: makeCapyZen('waiting'),
      done: makeCapyZen('done'),
      failed: makeCapyZen('failed'),
    },
  },
  {
    manifest: {
      id: 'boba-duck',
      displayName: '珍珠奶茶鸭',
      description: 'Chubby duckling chilling inside a sweet milk tea cup with boba.',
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
        running: { bubble: '狂吸奶茶补算力中' },
        waiting: { bubble: '探出杯口等你话' },
        done: { bubble: '全糖加波霸完成！' },
        failed: { bubble: '波霸卡吸管了！' },
      },
    },
    svgs: {
      default: makeBobaDuck('default'),
      running: makeBobaDuck('running'),
      waiting: makeBobaDuck('waiting'),
      done: makeBobaDuck('done'),
      failed: makeBobaDuck('failed'),
    },
  },
  {
    manifest: {
      id: 'axolotl-axl',
      displayName: '粉粉六角恐龙',
      description: 'Pastel pink axolotl blowing bubbles while helping you build.',
      author: 'petpet',
      license: 'CC0-1.0',
      theme: '治愈萌宠森友',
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
        running: { bubble: '吐泡泡高速编译中' },
        waiting: { bubble: '呆萌盯住等待中' },
        done: { bubble: '抱住小星星完成！' },
        failed: { bubble: '腮羽炸毛啦！' },
      },
    },
    svgs: {
      default: makeAxolotlAxl('default'),
      running: makeAxolotlAxl('running'),
      waiting: makeAxolotlAxl('waiting'),
      done: makeAxolotlAxl('done'),
      failed: makeAxolotlAxl('failed'),
    },
  },
  {
    manifest: {
      id: 'mecha-hamster',
      displayName: '跑轮仓鼠核',
      description: 'Turbo hamster sprinting inside a glowing cyan CPU wheel.',
      author: 'petpet',
      license: 'CC0-1.0',
      theme: '治愈萌宠森友',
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
        running: { bubble: 'CPU 跑轮全速运转！' },
        waiting: { bubble: '停下跑轮等你指示' },
        done: { bubble: '获得一颗黄金瓜子！' },
        failed: { bubble: '跑轮过载转晕了…' },
      },
    },
    svgs: {
      default: makeMechaHamster('default'),
      running: makeMechaHamster('running'),
      waiting: makeMechaHamster('waiting'),
      done: makeMechaHamster('done'),
      failed: makeMechaHamster('failed'),
    },
  },
];
