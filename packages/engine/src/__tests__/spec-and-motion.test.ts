import { describe, expect, it } from 'vitest';
import { computeFrameTransform } from '../motion.js';
import {
  CELL_HEIGHT,
  CELL_WIDTH,
  GRID_COLS,
  V1_ROW_SPECS,
  V2_ROW_SPECS,
  getLookAngleRadians,
  getSheetDimensions,
} from '../spec.js';

describe('OpenPets spec geometry', () => {
  it('defines exact v1 8x9 (1536x1872) and v2 8x11 (1536x2288) dimensions', () => {
    expect(CELL_WIDTH).toBe(192);
    expect(CELL_HEIGHT).toBe(208);
    expect(GRID_COLS).toBe(8);

    expect(getSheetDimensions(1)).toEqual({ width: 1536, height: 1872, rows: 9, cols: 8 });
    expect(getSheetDimensions(2)).toEqual({ width: 1536, height: 2288, rows: 11, cols: 8 });
  });

  it('matches standard row order for v1 and v2', () => {
    expect(V1_ROW_SPECS.map((r) => r.id)).toEqual([
      'idle',
      'running-right',
      'running-left',
      'waving',
      'jumping',
      'failed',
      'waiting',
      'running',
      'review',
    ]);
    expect(V2_ROW_SPECS.slice(9).map((r) => r.id)).toEqual(['look-1', 'look-2']);
  });

  it('maps 16 gaze angles across look-1 and look-2 in 22.5-degree increments', () => {
    expect(getLookAngleRadians('look-1', 0)).toBeCloseTo(0);
    expect(getLookAngleRadians('look-1', 4)).toBeCloseTo(Math.PI / 2);
    expect(getLookAngleRadians('look-2', 0)).toBeCloseTo(Math.PI);
    expect(getLookAngleRadians('look-2', 7)).toBeCloseTo((337.5 * Math.PI) / 180);
  });
});

describe('Procedural motion curves', () => {
  it('mirrors running-left relative to running-right', () => {
    const r = computeFrameTransform('running-right', 2);
    const l = computeFrameTransform('running-left', 2);
    expect(r.flipX).toBe(false);
    expect(l.flipX).toBe(true);
    expect(l.offsetX).toBeCloseTo(-r.offsetX);
  });

  it('respects showBadges toggle across alert/waiting/running rows', () => {
    expect(computeFrameTransform('failed', 0, { showBadges: true }).badge).toBe('alert');
    expect(computeFrameTransform('failed', 0, { showBadges: false }).badge).toBe('none');
    expect(computeFrameTransform('waiting', 0, { showBadges: true }).badge).toBe('question');
    expect(computeFrameTransform('running', 0, { showBadges: true }).badge).toBe('spark');
  });

  it('scales jumping amplitude by intensity', () => {
    const subtle = computeFrameTransform('jumping', 2, { intensity: 'subtle' });
    const bouncy = computeFrameTransform('jumping', 2, { intensity: 'bouncy' });
    expect(Math.abs(bouncy.offsetY)).toBeGreaterThan(Math.abs(subtle.offsetY));
  });
});
