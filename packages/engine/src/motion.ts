import { getLookAngleRadians, getRowSpec, type PetActionRowId } from './spec.js';

export type MotionIntensity = 'subtle' | 'normal' | 'bouncy';
export type BadgeKind = 'none' | 'spark' | 'question' | 'alert' | 'star' | 'wave' | 'scan';

export interface FrameTransform {
  offsetX: number;
  offsetY: number;
  scaleX: number;
  scaleY: number;
  rotationDeg: number;
  flipX: boolean;
  tintColor?: string;
  tintAlpha?: number;
  badge: BadgeKind;
  badgeOffsetY: number;
  pitchDeg?: number;
  yawDeg?: number;
  depthZ?: number;
}

const INTENSITY_FACTOR: Record<MotionIntensity, number> = {
  subtle: 0.55,
  normal: 1.0,
  bouncy: 1.45,
};

export interface MotionOptions {
  intensity?: MotionIntensity;
  showBadges?: boolean;
}

/**
 * Computes deterministic procedural keyframe transforms for any OpenPets row and frame index.
 */
export function computeFrameTransform(
  rowId: PetActionRowId,
  frameIndex: number,
  options: MotionOptions = {},
): FrameTransform {
  const spec = getRowSpec(rowId);
  const k = INTENSITY_FACTOR[options.intensity ?? 'normal'];
  const showBadges = options.showBadges ?? true;
  const count = spec.frameCount;
  const idx = ((frameIndex % count) + count) % count;
  const phase = (idx / count) * Math.PI * 2;

  const base: FrameTransform = {
    offsetX: 0,
    offsetY: 0,
    scaleX: 1,
    scaleY: 1,
    rotationDeg: 0,
    flipX: false,
    badge: 'none',
    badgeOffsetY: 0,
    pitchDeg: 0,
    yawDeg: 0,
    depthZ: 0,
  };

  switch (rowId) {
    case 'idle': {
      const breath = Math.sin(phase);
      base.scaleY = 1 + breath * 0.025 * k;
      base.scaleX = 1 - breath * 0.016 * k;
      base.offsetY = -Math.max(0, breath) * 1.5 * k;
      base.rotationDeg = 0;
      base.pitchDeg = breath * 4.5 * k;
      base.yawDeg = Math.cos(phase * 0.5) * 3.5 * k;
      base.depthZ = (breath + 0.5) * 6 * k;
      return base;
    }

    case 'running-right': {
      const hop = Math.abs(Math.sin(phase * 2));
      base.offsetX = Math.sin(phase) * 5 * k;
      base.offsetY = -hop * 10 * k;
      base.rotationDeg = 5 * k + Math.sin(phase * 2) * 3 * k;
      base.scaleY = 1 + (hop - 0.5) * 0.06 * k;
      base.scaleX = 1 - (hop - 0.5) * 0.04 * k;
      base.yawDeg = 14 * k;
      base.pitchDeg = -5 * k + hop * 4 * k;
      base.depthZ = hop * 8 * k;
      return base;
    }

    case 'running-left': {
      const hop = Math.abs(Math.sin(phase * 2));
      base.flipX = true;
      base.offsetX = -Math.sin(phase) * 5 * k;
      base.offsetY = -hop * 10 * k;
      base.rotationDeg = -5 * k - Math.sin(phase * 2) * 3 * k;
      base.scaleY = 1 + (hop - 0.5) * 0.06 * k;
      base.scaleX = 1 - (hop - 0.5) * 0.04 * k;
      base.yawDeg = -14 * k;
      base.pitchDeg = -5 * k + hop * 4 * k;
      base.depthZ = hop * 8 * k;
      return base;
    }

    case 'waving': {
      const sway = Math.sin(phase);
      base.rotationDeg = sway * 4 * k;
      base.offsetY = -Math.abs(sway) * 4 * k;
      base.yawDeg = sway * 14 * k;
      base.pitchDeg = 4 * k;
      base.depthZ = Math.abs(sway) * 8 * k;
      base.badge = showBadges ? 'wave' : 'none';
      base.badgeOffsetY = -sway * 3;
      return base;
    }

    case 'jumping': {
      // 5 frames: 0 = crouch, 1 = takeoff, 2 = apex, 3 = descend, 4 = squash land
      const presets = [
        { oy: 4, sx: 1.1, sy: 0.88, rot: 0, pitch: 10, yaw: 0, z: -4 },
        { oy: -12, sx: 0.94, sy: 1.08, rot: -3, pitch: -8, yaw: -12, z: 10 },
        { oy: -22, sx: 0.96, sy: 1.05, rot: 0, pitch: 0, yaw: 18, z: 18 },
        { oy: -10, sx: 0.95, sy: 1.06, rot: 3, pitch: 6, yaw: 8, z: 8 },
        { oy: 3, sx: 1.08, sy: 0.9, rot: 0, pitch: 9, yaw: 0, z: -3 },
      ];
      const p = presets[idx] ?? presets[0];
      base.offsetY = p.oy * k;
      base.scaleX = 1 + (p.sx - 1) * k;
      base.scaleY = 1 + (p.sy - 1) * k;
      base.rotationDeg = p.rot * k;
      base.pitchDeg = p.pitch * k;
      base.yawDeg = p.yaw * k;
      base.depthZ = p.z * k;
      base.badge = showBadges && (idx === 1 || idx === 2 || idx === 3) ? 'star' : 'none';
      base.badgeOffsetY = idx === 2 ? -4 : 0;
      return base;
    }

    case 'failed': {
      const shake = (idx % 2 === 0 ? 1 : -1) * (1 - idx / (count * 1.6));
      base.offsetX = shake * 8 * k;
      base.rotationDeg = shake * 7 * k;
      base.scaleY = 0.96;
      base.scaleX = 1.03;
      base.pitchDeg = 8 * k;
      base.yawDeg = shake * 12 * k;
      base.depthZ = -8 * k;
      base.tintColor = '#ef4444';
      base.tintAlpha = idx % 2 === 0 ? 0.22 : 0.1;
      base.badge = showBadges ? 'alert' : 'none';
      base.badgeOffsetY = idx % 2 === 0 ? -2 : 1;
      return base;
    }

    case 'waiting': {
      const bounce = idx < 3 ? Math.abs(Math.sin((idx / 3) * Math.PI)) : 0;
      base.offsetY = -bounce * 4.5 * k;
      base.rotationDeg = (idx >= 3 ? -4.5 : Math.sin(phase) * 1.2) * k;
      base.yawDeg = (idx >= 3 ? 13 : Math.sin(phase) * 5) * k;
      base.pitchDeg = (idx >= 3 ? 5 : -bounce * 4) * k;
      base.depthZ = bounce * 7 * k;
      base.badge = showBadges ? 'question' : 'none';
      base.badgeOffsetY = -bounce * 2;
      return base;
    }

    case 'running': {
      const tap = idx % 2 === 0 ? -1 : 1;
      base.offsetY = (idx % 2 === 0 ? -2.2 : 0) * k;
      base.rotationDeg = tap * 0.8 * k;
      base.scaleY = idx % 2 === 0 ? 1 + 0.025 * k : 1 - 0.025 * k;
      base.scaleX = idx % 2 === 0 ? 1 - 0.018 * k : 1 + 0.018 * k;
      base.pitchDeg = (idx % 2 === 0 ? -6.5 : 3.5) * k;
      base.yawDeg = Math.sin(phase) * 4 * k;
      base.depthZ = (idx % 2 === 0 ? 7 : 1) * k;
      base.badge = showBadges ? 'spark' : 'none';
      base.badgeOffsetY = idx % 2 === 0 ? -2 : 1;
      return base;
    }

    case 'review': {
      const pan = Math.sin(phase);
      base.offsetX = pan * 2.0 * k;
      base.rotationDeg = 0;
      base.yawDeg = pan * 14 * k;
      base.pitchDeg = Math.cos(phase) * 4.5 * k;
      base.depthZ = 6 * k;
      base.badge = showBadges ? 'scan' : 'none';
      base.badgeOffsetY = Math.cos(phase) * 2;
      return base;
    }

    case 'look-1':
    case 'look-2': {
      const rad = getLookAngleRadians(rowId, idx);
      const radius = 6 * k;
      base.offsetX = Math.cos(rad) * radius;
      base.offsetY = Math.sin(rad) * (radius * 0.65);
      base.rotationDeg = Math.cos(rad) * 2.5 * k;
      base.yawDeg = Math.cos(rad) * 16 * k;
      base.pitchDeg = -Math.sin(rad) * 10 * k;
      base.depthZ = 6 * k;
      base.flipX = false;
      return base;
    }
  }
}
