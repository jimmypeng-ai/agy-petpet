import type { PetActionRowId } from '@petpet/engine';

export type True3DPetId =
  | 'clay-slime-3d'
  | 'voxel-shiba-3d'
  | 'clay-capy-3d'
  | 'voxel-cat-3d'
  | 'clay-bunny-3d'
  | 'voxel-dragon-3d';

export type True3DMotion = 'idle' | 'working' | 'done' | 'waiting';

export interface True3DRigMeta {
  id: True3DPetId;
  displayName: string;
  description: string;
  author: string;
  license: string;
  theme: string;
  rigStyle: 'soft-clay' | 'voxel';
  renderMode: '3d-clay' | '3d-voxel';
}

export const TRUE_3D_RIGS: readonly True3DRigMeta[] = [
  {
    id: 'clay-slime-3d',
    displayName: '3D 软陶云朵史莱姆',
    description: 'Mint soft-clay body with cloud puff crown and orbiting gold octahedron star.',
    author: 'petpet',
    license: 'MIT',
    theme: '原生真 3D 精选',
    rigStyle: 'soft-clay',
    renderMode: '3d-clay',
  },
  {
    id: 'voxel-shiba-3d',
    displayName: '3D 体素极客柴犬',
    description: 'Articulated voxel Shiba Inu with red scarf, head tracking, wagging tail, and tapping paws.',
    author: 'petpet',
    license: 'MIT',
    theme: '原生真 3D 精选',
    rigStyle: 'voxel',
    renderMode: '3d-voxel',
  },
  {
    id: 'clay-capy-3d',
    displayName: '3D 软陶佛系水豚',
    description: 'Warm cocoa matte-clay capybara loaf balancing a swaying citrus yuzu on its head.',
    author: 'petpet',
    license: 'MIT',
    theme: '原生真 3D 精选',
    rigStyle: 'soft-clay',
    renderMode: '3d-clay',
  },
  {
    id: 'voxel-cat-3d',
    displayName: '3D 体素终端黑猫',
    description: 'Midnight voxel cat with cyan chest terminal display, emerald eyes, and articulated tail.',
    author: 'petpet',
    license: 'MIT',
    theme: '原生真 3D 精选',
    rigStyle: 'voxel',
    renderMode: '3d-voxel',
  },
  {
    id: 'clay-bunny-3d',
    displayName: '3D 软陶糯米团兔',
    description: 'Ivory soft-clay mochi bunny with articulated floppy ears, cotton tail, and mini carrot.',
    author: 'petpet',
    license: 'MIT',
    theme: '原生真 3D 精选',
    rigStyle: 'soft-clay',
    renderMode: '3d-clay',
  },
  {
    id: 'voxel-dragon-3d',
    displayName: '3D 体素翡翠幼龙',
    description: 'Emerald-jade voxel baby dragon with burnished gold horns, spiked tail, and flapping wings.',
    author: 'petpet',
    license: 'MIT',
    theme: '原生真 3D 精选',
    rigStyle: 'voxel',
    renderMode: '3d-voxel',
  },
] as const;

const TRUE_3D_ID_SET = new Set<string>(TRUE_3D_RIGS.map((r) => r.id));

export function isTrue3DPetId(id: string): id is True3DPetId {
  return TRUE_3D_ID_SET.has(id);
}

export function mapActionRowTo3DMotion(row: PetActionRowId): True3DMotion {
  switch (row) {
    case 'running':
    case 'running-right':
    case 'running-left':
    case 'review':
      return 'working';
    case 'jumping':
    case 'waving':
      return 'done';
    case 'waiting':
    case 'failed':
      return 'waiting';
    default:
      return 'idle';
  }
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface Pose {
  tx?: number;
  ty?: number;
  tz?: number;
  sx?: number;
  sy?: number;
  sz?: number;
  rx?: number;
  ry?: number;
  rz?: number;
}

type SceneItem =
  | {
      kind: 'poly';
      zDepth: number;
      verts: Vec3[];
      fill: string;
      stroke: string;
    }
  | {
      kind: 'sphere';
      zDepth: number;
      center: Vec3;
      rx: number;
      ry: number;
      color: string;
      gloss: number;
      emissive: boolean;
    };

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function shadeHex(hex: string, factor: number): string {
  const c = hexToRgb(hex);
  const r = Math.max(0, Math.min(255, Math.round(c.r * factor)));
  const g = Math.max(0, Math.min(255, Math.round(c.g * factor)));
  const b = Math.max(0, Math.min(255, Math.round(c.b * factor)));
  return `rgb(${r},${g},${b})`;
}

function tintLightHex(hex: string, mixWhite: number): string {
  const c = hexToRgb(hex);
  const r = Math.round(c.r + (255 - c.r) * mixWhite);
  const g = Math.round(c.g + (255 - c.g) * mixWhite);
  const b = Math.round(c.b + (255 - c.b) * mixWhite);
  return `rgb(${r},${g},${b})`;
}

function rotateX(p: Vec3, a: number): Vec3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: p.x, y: p.y * c - p.z * s, z: p.y * s + p.z * c };
}

function rotateY(p: Vec3, a: number): Vec3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: p.x * c + p.z * s, y: p.y, z: -p.x * s + p.z * c };
}

function rotateZ(p: Vec3, a: number): Vec3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c, z: p.z };
}

function transformPoint(pt: Vec3, pose: Pose): Vec3 {
  let p: Vec3 = {
    x: pt.x * (pose.sx ?? 1),
    y: pt.y * (pose.sy ?? 1),
    z: pt.z * (pose.sz ?? 1),
  };
  if (pose.rz) p = rotateZ(p, pose.rz);
  if (pose.rx) p = rotateX(p, pose.rx);
  if (pose.ry) p = rotateY(p, pose.ry);
  p.x += pose.tx ?? 0;
  p.y += pose.ty ?? 0;
  p.z += pose.tz ?? 0;
  return p;
}

function projectPoint(p: Vec3, cx: number, cy: number, scale: number): { x: number; y: number; z: number; f: number } {
  const camDist = 3.8;
  const z = camDist - p.z;
  const f = camDist / Math.max(0.8, z);
  return { x: cx + p.x * scale * f, y: cy - p.y * scale * f, z: p.z, f };
}

function createSceneBuilder(rootPose: Pose) {
  const items: SceneItem[] = [];

  function toWorld(pt: Vec3, localPose?: Pose | null): Vec3 {
    const p = localPose ? transformPoint(pt, localPose) : { x: pt.x, y: pt.y, z: pt.z };
    return transformPoint(p, rootPose);
  }

  function addClaySphere(
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    _rz: number,
    color: string,
    localPose?: Pose | null,
    opts?: { gloss?: number; emissive?: boolean },
  ) {
    const center = toWorld({ x, y, z }, localPose);
    items.push({
      kind: 'sphere',
      zDepth: center.z,
      center,
      rx: rx * (rootPose.sx ?? 1),
      ry: ry * (rootPose.sy ?? 1),
      color,
      gloss: opts?.gloss != null ? opts.gloss : 0.35,
      emissive: Boolean(opts?.emissive),
    });
  }

  function addVoxelBox(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    localPose?: Pose | null,
  ) {
    const hw = w * 0.5;
    const hh = h * 0.5;
    const hd = d * 0.5;
    const corners = [
      { x: x - hw, y: y - hh, z: z - hd },
      { x: x + hw, y: y - hh, z: z - hd },
      { x: x + hw, y: y + hh, z: z - hd },
      { x: x - hw, y: y + hh, z: z - hd },
      { x: x - hw, y: y - hh, z: z + hd },
      { x: x + hw, y: y - hh, z: z + hd },
      { x: x + hw, y: y + hh, z: z + hd },
      { x: x - hw, y: y + hh, z: z + hd },
    ].map((c) => toWorld(c, localPose));

    const faces = [
      { idx: [4, 5, 6, 7], shade: 1.02 },
      { idx: [1, 0, 3, 2], shade: 0.68 },
      { idx: [3, 7, 6, 2], shade: 1.14 },
      { idx: [0, 1, 5, 4], shade: 0.58 },
      { idx: [5, 1, 2, 6], shade: 0.88 },
      { idx: [0, 4, 7, 3], shade: 0.8 },
    ];
    for (const f of faces) {
      const v0 = corners[f.idx[0]];
      const v1 = corners[f.idx[1]];
      const v2 = corners[f.idx[2]];
      const v3 = corners[f.idx[3]];
      const crossZ = (v1.x - v0.x) * (v2.y - v0.y) - (v1.y - v0.y) * (v2.x - v0.x);
      if (crossZ <= 0) continue;
      items.push({
        kind: 'poly',
        zDepth: (v0.z + v1.z + v2.z + v3.z) * 0.25,
        verts: [v0, v1, v2, v3],
        fill: f.shade > 1 ? tintLightHex(color, (f.shade - 1) * 0.75) : shadeHex(color, f.shade),
        stroke: shadeHex(color, Math.max(0.45, f.shade - 0.14)),
      });
    }
  }

  function addOctahedron(
    x: number,
    y: number,
    z: number,
    r: number,
    color: string,
    localPose?: Pose | null,
  ) {
    const rawVerts = [
      { x, y: y + r * 1.3, z },
      { x: x + r, y, z },
      { x, y, z: z + r },
      { x: x - r, y, z },
      { x, y, z: z - r },
      { x, y: y - r * 1.3, z },
    ].map((v) => toWorld(v, localPose));

    const tris = [
      { idx: [0, 1, 2], shade: 1.15 },
      { idx: [0, 2, 3], shade: 0.96 },
      { idx: [0, 3, 4], shade: 0.78 },
      { idx: [0, 4, 1], shade: 0.92 },
      { idx: [5, 2, 1], shade: 0.88 },
      { idx: [5, 3, 2], shade: 0.74 },
      { idx: [5, 4, 3], shade: 0.62 },
      { idx: [5, 1, 4], shade: 0.72 },
    ];
    for (const tr of tris) {
      const a = rawVerts[tr.idx[0]];
      const b = rawVerts[tr.idx[1]];
      const c = rawVerts[tr.idx[2]];
      if ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) <= 0) continue;
      items.push({
        kind: 'poly',
        zDepth: (a.z + b.z + c.z) / 3,
        verts: [a, b, c],
        fill: tr.shade > 1 ? tintLightHex(color, 0.25) : shadeHex(color, tr.shade),
        stroke: shadeHex(color, 0.65),
      });
    }
  }

  return { items, addClaySphere, addVoxelBox, addOctahedron };
}

function buildRigGeometry(petId: True3DPetId, clock: number, motion: True3DMotion, yaw?: number): SceneItem[] {
  const isWorking = motion === 'working';
  const isCelebrate = motion === 'done';
  const isSleep = motion === 'waiting';

  const breathFreq = isWorking ? 5.6 : isSleep ? 1.5 : 2.5;
  const breath = Math.sin(clock * breathFreq);
  const celebHop = isCelebrate ? Math.abs(Math.sin(clock * 5.2)) * 0.22 : 0;
  const spinYaw = isCelebrate ? Math.sin(clock * 2.6) * 0.35 : 0;

  const rootPose: Pose = {
    tx: 0,
    ty: -0.04 + celebHop + (isSleep ? -0.04 : Math.max(0, breath) * 0.025),
    tz: 0,
    sx: 1 - breath * (isWorking ? 0.03 : 0.018),
    sy: 1 + breath * (isWorking ? 0.038 : 0.024),
    sz: 1,
    rx: isSleep ? 0.16 : 0.08,
    ry: (yaw ?? -0.34) + spinYaw,
    rz: isWorking ? Math.sin(clock * 9) * 0.04 : 0,
  };

  const headPose: Pose = {
    tx: 0,
    ty: 0.24,
    tz: 0.03,
    rx: isSleep ? 0.22 : isWorking ? -0.1 + Math.sin(clock * 11) * 0.05 : Math.sin(clock * 1.6) * 0.06,
    ry: isSleep ? 0.08 : Math.sin(clock * (isWorking ? 3.2 : 1.1)) * 0.22,
    rz: isCelebrate ? Math.sin(clock * 6) * 0.12 : 0,
  };

  const sb = createSceneBuilder(rootPose);
  const pawTap = isWorking ? Math.sin(clock * 15) * 0.055 : 0;
  const tailWag = Math.sin(clock * (isCelebrate || isWorking ? 9 : isSleep ? 1.5 : 4.0)) * (isSleep ? 0.08 : 0.28);
  const earTwitch = isSleep ? 0 : Math.pow(Math.max(0, Math.sin(clock * 2.4)), 6) * 0.12;

  if (petId === 'clay-slime-3d') {
    sb.addClaySphere(0, -0.04, 0, 0.56, 0.44, 0.52, '#3dd9ad', null, { gloss: 0.46 });
    const slimeFace: Pose = { tx: 0, ty: 0, tz: 0, rx: (headPose.rx ?? 0) * 0.5, ry: (headPose.ry ?? 0) * 0.5 };
    for (let s = -1; s <= 1; s += 2) {
      sb.addClaySphere(s * 0.18, 0.04, 0.46, 0.068, isSleep ? 0.022 : 0.08, 0.05, '#171a26', slimeFace, { gloss: 0.6 });
      if (!isSleep) sb.addClaySphere(s * 0.18 - 0.02, 0.07, 0.51, 0.023, 0.023, 0.02, '#ffffff', slimeFace, { emissive: true });
      sb.addClaySphere(s * 0.29, -0.07, 0.4, 0.085, 0.045, 0.04, '#fa8aa3', slimeFace, { gloss: 0.2 });
    }
    sb.addClaySphere(0, -0.03, 0.46, 0.055, 0.022, 0.02, '#171a26', slimeFace, { gloss: 0.2 });
    sb.addClaySphere(0, 0.42, 0.02, 0.15, 0.13, 0.13, '#fcfbf9', slimeFace, { gloss: 0.25 });
    sb.addClaySphere(-0.13, 0.38, 0.02, 0.11, 0.1, 0.1, '#f8fafc', slimeFace, { gloss: 0.25 });
    sb.addClaySphere(0.13, 0.38, 0.02, 0.11, 0.1, 0.1, '#f8fafc', slimeFace, { gloss: 0.25 });
    const orbAngle = clock * (isWorking ? 3.0 : 1.6);
    sb.addOctahedron(
      Math.cos(orbAngle) * 0.72,
      0.34 + Math.sin(orbAngle * 2) * 0.07,
      Math.sin(orbAngle) * 0.56,
      0.1,
      '#fbbf24',
      { ry: orbAngle * 1.5, rz: 0.22 },
    );
  } else if (petId === 'voxel-shiba-3d') {
    sb.addVoxelBox(0, -0.2, -0.02, 0.46, 0.38, 0.48, '#f59e33', null);
    sb.addVoxelBox(0, -0.21, 0.21, 0.3, 0.26, 0.08, '#fdf5e3', null);
    sb.addVoxelBox(0, -0.01, -0.01, 0.5, 0.08, 0.52, '#eb3d3d', null);
    sb.addVoxelBox(-0.15, -0.35 + Math.max(0, pawTap), 0.17, 0.14, 0.15, 0.16, '#fdf5e3', null);
    sb.addVoxelBox(0.15, -0.35 + Math.max(0, -pawTap), 0.17, 0.14, 0.15, 0.16, '#fdf5e3', null);
    sb.addVoxelBox(-0.15, -0.35, -0.16, 0.14, 0.15, 0.16, '#fdf5e3', null);
    sb.addVoxelBox(0.15, -0.35, -0.16, 0.14, 0.15, 0.16, '#fdf5e3', null);
    const shibaTail: Pose = { tx: 0, ty: -0.14, tz: -0.26, rz: tailWag, rx: -0.45 };
    sb.addVoxelBox(0, 0.12, -0.04, 0.13, 0.26, 0.13, '#f59e33', shibaTail);
    sb.addVoxelBox(0, 0.24, 0.04, 0.12, 0.12, 0.12, '#fdf5e3', shibaTail);
    sb.addVoxelBox(0, 0, 0, 0.6, 0.48, 0.52, '#f59e33', headPose);
    sb.addVoxelBox(0, -0.09, 0.23, 0.52, 0.22, 0.1, '#fdf5e3', headPose);
    sb.addVoxelBox(0, -0.08, 0.3, 0.22, 0.14, 0.15, '#fdf5e3', headPose);
    sb.addVoxelBox(0, -0.03, 0.38, 0.09, 0.06, 0.05, '#1c1c26', headPose);
    for (let sd = -1; sd <= 1; sd += 2) {
      sb.addVoxelBox(sd * 0.15, 0.04, 0.27, 0.085, isSleep ? 0.025 : 0.1, 0.04, '#1c1c26', headPose);
      if (!isSleep) sb.addVoxelBox(sd * 0.15 - 0.018, 0.065, 0.295, 0.03, 0.03, 0.02, '#ffffff', headPose);
      sb.addVoxelBox(sd * 0.15, 0.13, 0.27, 0.08, 0.042, 0.03, '#fdf5e3', headPose);
      sb.addVoxelBox(sd * 0.22, -0.07, 0.27, 0.09, 0.048, 0.03, '#fa8594', headPose);
      sb.addVoxelBox(sd * 0.21, 0.3 + earTwitch, -0.02, 0.15, 0.18, 0.12, '#f59e33', headPose);
      sb.addVoxelBox(sd * 0.21, 0.29 + earTwitch, 0.03, 0.08, 0.11, 0.05, '#fdf5e3', headPose);
    }
  } else if (petId === 'clay-capy-3d') {
    sb.addClaySphere(0, -0.18, -0.02, 0.48, 0.38, 0.52, '#9e704d', null, { gloss: 0.22 });
    sb.addClaySphere(-0.2, -0.43 + Math.max(0, pawTap), 0.22, 0.1, 0.075, 0.12, '#704d36', null, { gloss: 0.2 });
    sb.addClaySphere(0.2, -0.43 + Math.max(0, -pawTap), 0.22, 0.1, 0.075, 0.12, '#704d36', null, { gloss: 0.2 });
    sb.addClaySphere(-0.2, -0.43, -0.2, 0.1, 0.075, 0.12, '#704d36', null, { gloss: 0.2 });
    sb.addClaySphere(0.2, -0.43, -0.2, 0.1, 0.075, 0.12, '#704d36', null, { gloss: 0.2 });
    const capyHead: Pose = { tx: 0, ty: 0.21, tz: 0.1, rx: headPose.rx, ry: headPose.ry, rz: headPose.rz };
    sb.addClaySphere(0, 0, 0, 0.34, 0.3, 0.35, '#9e704d', capyHead, { gloss: 0.24 });
    sb.addClaySphere(0, -0.03, 0.22, 0.2, 0.15, 0.18, '#704d36', capyHead, { gloss: 0.2 });
    sb.addClaySphere(0, 0.02, 0.39, 0.048, 0.034, 0.03, '#1c1714', capyHead, { gloss: 0.4 });
    for (let sc = -1; sc <= 1; sc += 2) {
      sb.addVoxelBox(sc * 0.15, 0.08, 0.3, 0.095, 0.028, 0.04, '#1c1714', capyHead);
      sb.addClaySphere(sc * 0.22, -0.02, 0.27, 0.065, 0.038, 0.03, '#f58f94', capyHead, { gloss: 0.2 });
      sb.addClaySphere(sc * 0.22, 0.23 + earTwitch, -0.04, 0.075, 0.085, 0.06, '#704d36', capyHead, { gloss: 0.2 });
    }
    sb.addClaySphere(0, 0.35, 0.03, 0.125, 0.11, 0.125, '#fa941f', capyHead, { gloss: 0.42 });
    sb.addClaySphere(0.05, 0.46, 0.03, 0.065, 0.025, 0.04, '#38bd5c', capyHead, { gloss: 0.35 });
  } else if (petId === 'voxel-cat-3d') {
    sb.addVoxelBox(0, -0.2, -0.02, 0.44, 0.38, 0.44, '#21293b', null);
    sb.addVoxelBox(0, -0.19, 0.2, 0.26, 0.16, 0.06, '#3d4761', null);
    sb.addVoxelBox(0, -0.19, 0.23, 0.18, 0.09, 0.03, '#38bdf8', null);
    sb.addVoxelBox(-0.14, -0.35 + Math.max(0, pawTap), 0.16, 0.13, 0.14, 0.15, '#3d4761', null);
    sb.addVoxelBox(0.14, -0.35 + Math.max(0, -pawTap), 0.16, 0.13, 0.14, 0.15, '#3d4761', null);
    sb.addVoxelBox(-0.14, -0.35, -0.16, 0.13, 0.14, 0.15, '#3d4761', null);
    sb.addVoxelBox(0.14, -0.35, -0.16, 0.13, 0.14, 0.15, '#3d4761', null);
    const catTail: Pose = { tx: 0, ty: -0.18, tz: -0.23, rz: tailWag * 1.2, rx: -0.5 };
    sb.addVoxelBox(0, 0.16, -0.04, 0.1, 0.34, 0.1, '#21293b', catTail);
    sb.addVoxelBox(0, 0, 0, 0.56, 0.45, 0.48, '#21293b', headPose);
    sb.addVoxelBox(0, -0.05, 0.25, 0.065, 0.045, 0.04, '#fa94ad', headPose);
    for (let sk = -1; sk <= 1; sk += 2) {
      sb.addVoxelBox(sk * 0.14, 0.03, 0.25, 0.105, isSleep ? 0.026 : 0.11, 0.04, '#33e09e', headPose);
      if (!isSleep) sb.addVoxelBox(sk * 0.14 - 0.02, 0.055, 0.275, 0.032, 0.032, 0.02, '#ffffff', headPose);
      sb.addVoxelBox(sk * 0.19, 0.29 + earTwitch, 0, 0.14, 0.18, 0.11, '#21293b', headPose);
      sb.addVoxelBox(sk * 0.19, 0.28 + earTwitch, 0.04, 0.075, 0.11, 0.05, '#fa94ad', headPose);
    }
  } else if (petId === 'clay-bunny-3d') {
    sb.addClaySphere(0, -0.22, 0, 0.39, 0.35, 0.37, '#fcf5f7', null, { gloss: 0.3 });
    sb.addClaySphere(0, -0.26, -0.36, 0.11, 0.11, 0.11, '#ffffff', null, { gloss: 0.25 });
    sb.addClaySphere(-0.15, -0.25 + Math.max(0, pawTap), 0.33, 0.095, 0.09, 0.095, '#fcf5f7', null, { gloss: 0.3 });
    sb.addClaySphere(0.15, -0.25 + Math.max(0, -pawTap), 0.33, 0.095, 0.09, 0.095, '#fcf5f7', null, { gloss: 0.3 });
    sb.addClaySphere(0, -0.22, 0.38, 0.065, 0.13, 0.065, '#fa7524', null, { gloss: 0.36 });
    sb.addClaySphere(0.02, -0.1, 0.39, 0.05, 0.045, 0.045, '#3dc761', null, { gloss: 0.3 });
    const bunHead: Pose = { tx: 0, ty: 0.2, tz: 0.02, rx: headPose.rx, ry: headPose.ry, rz: headPose.rz };
    sb.addClaySphere(0, 0, 0, 0.36, 0.31, 0.33, '#fcf5f7', bunHead, { gloss: 0.32 });
    sb.addClaySphere(0, -0.02, 0.34, 0.03, 0.026, 0.025, '#fa8fad', bunHead, { gloss: 0.35 });
    for (let sbun = -1; sbun <= 1; sbun += 2) {
      sb.addClaySphere(sbun * 0.14, 0.03, 0.31, 0.056, isSleep ? 0.02 : 0.06, 0.04, '#191926', bunHead, { gloss: 0.55 });
      if (!isSleep) sb.addClaySphere(sbun * 0.14 - 0.016, 0.055, 0.35, 0.02, 0.02, 0.015, '#ffffff', bunHead, { emissive: true });
      sb.addClaySphere(sbun * 0.21, -0.05, 0.28, 0.072, 0.04, 0.03, '#fa8fad', bunHead, { gloss: 0.2 });
      const flopSway = Math.sin(clock * 2.4 + sbun) * 0.04;
      sb.addClaySphere(sbun * (0.34 + flopSway), 0.06, 0.02, 0.095, 0.22, 0.08, '#fcf5f7', bunHead, { gloss: 0.28 });
      sb.addClaySphere(sbun * (0.34 + flopSway), 0.05, 0.07, 0.055, 0.14, 0.04, '#fa8fad', bunHead, { gloss: 0.22 });
    }
  } else {
    // voxel-dragon-3d
    sb.addVoxelBox(0, -0.2, -0.02, 0.46, 0.4, 0.46, '#17b885', null);
    sb.addVoxelBox(0, -0.21, 0.2, 0.3, 0.27, 0.08, '#dbf7e8', null);
    sb.addVoxelBox(-0.15, -0.35 + Math.max(0, pawTap), 0.17, 0.13, 0.15, 0.15, '#17b885', null);
    sb.addVoxelBox(0.15, -0.35 + Math.max(0, -pawTap), 0.17, 0.13, 0.15, 0.15, '#17b885', null);
    const wingSpeed = isWorking || isCelebrate ? 11.0 : isSleep ? 1.4 : 4.2;
    const wingAmp = isSleep ? 0.06 : isWorking || isCelebrate ? 0.42 : 0.22;
    const flap = Math.sin(clock * wingSpeed) * wingAmp;
    for (let sw = -1; sw <= 1; sw += 2) {
      const wingPose: Pose = {
        tx: sw * 0.22,
        ty: -0.07,
        tz: -0.18,
        ry: -sw * (0.28 + flap),
        rz: sw * (0.22 + flap * 0.4),
      };
      sb.addVoxelBox(sw * 0.15, 0.08, -0.03, 0.28, 0.22, 0.05, '#dbf7e8', wingPose);
    }
    const drgTail: Pose = { tx: 0, ty: -0.23, tz: -0.24, ry: tailWag * 0.9 };
    sb.addVoxelBox(0, 0.05, -0.13, 0.16, 0.16, 0.28, '#17b885', drgTail);
    sb.addVoxelBox(0, 0.15, -0.19, 0.08, 0.1, 0.1, '#fac733', drgTail);
    sb.addVoxelBox(0, 0, 0.02, 0.55, 0.44, 0.48, '#17b885', headPose);
    sb.addVoxelBox(0, -0.1, 0.25, 0.36, 0.18, 0.18, '#dbf7e8', headPose);
    for (let sdr = -1; sdr <= 1; sdr += 2) {
      sb.addVoxelBox(sdr * 0.145, 0.04, 0.27, 0.088, isSleep ? 0.026 : 0.105, 0.04, '#171c29', headPose);
      if (!isSleep) sb.addVoxelBox(sdr * 0.145 - 0.018, 0.066, 0.295, 0.03, 0.03, 0.02, '#ffffff', headPose);
      sb.addVoxelBox(sdr * 0.16, 0.3, -0.01, 0.09, 0.19, 0.09, '#fac733', headPose);
    }
  }
  return sb.items;
}

export function drawTrue3DPetOnCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  petId: True3DPetId,
  clock: number,
  motion: True3DMotion,
  yaw?: number,
): void {
  ctx.clearRect(0, 0, w, h);

  const cx = w * 0.5;
  const cy = h * 0.56;
  const unitScale = Math.min(w, h) * 0.56;
  const items = buildRigGeometry(petId, clock, motion, yaw);
  items.sort((a, b) => a.zDepth - b.zDepth);

  for (const item of items) {
    if (item.kind === 'poly') {
      const pts = item.verts.map((v) => projectPoint(v, cx, cy, unitScale));
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
      ctx.fillStyle = item.fill;
      ctx.fill();
      ctx.strokeStyle = item.stroke;
      ctx.lineWidth = Math.max(0.85, Math.min(w, h) / 170);
      ctx.lineJoin = 'round';
      ctx.stroke();
    } else {
      const pr = projectPoint(item.center, cx, cy, unitScale);
      const rx = Math.max(1.5, item.rx * unitScale * pr.f);
      const ry = Math.max(1.5, item.ry * unitScale * pr.f);
      ctx.save();
      if (item.emissive) {
        ctx.fillStyle = item.color;
      } else {
        const grad = ctx.createRadialGradient(
          pr.x - rx * 0.32,
          pr.y - ry * 0.35,
          Math.min(rx, ry) * 0.08,
          pr.x,
          pr.y,
          Math.max(rx, ry) * 1.05,
        );
        grad.addColorStop(0, tintLightHex(item.color, item.gloss));
        grad.addColorStop(0.62, item.color);
        grad.addColorStop(1, shadeHex(item.color, 0.72));
        ctx.fillStyle = grad;
      }
      ctx.beginPath();
      ctx.ellipse(pr.x, pr.y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

const thumbCache = new Map<True3DPetId, string>();

export function getTrue3DThumbnailDataUrl(petId: True3DPetId, size = 96): string {
  const cached = thumbCache.get(petId);
  if (cached) return cached;
  if (typeof document === 'undefined') return '';

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  drawTrue3DPetOnCanvas(ctx, size, size, petId, 0.45, 'idle', -0.34);
  const url = canvas.toDataURL('image/png');
  thumbCache.set(petId, url);
  return url;
}
