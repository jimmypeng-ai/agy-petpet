export const CELL_WIDTH = 192;
export const CELL_HEIGHT = 208;
export const GRID_COLS = 8;

export type SpriteVersion = 1 | 2;

export type PetActionRowId =
  | 'idle'
  | 'running-right'
  | 'running-left'
  | 'waving'
  | 'jumping'
  | 'failed'
  | 'waiting'
  | 'running'
  | 'review'
  | 'look-1'
  | 'look-2';

export type ExpressionSlotId = 'default' | 'running' | 'waiting' | 'done' | 'failed';

export interface RowSpec {
  row: number;
  id: PetActionRowId;
  label: string;
  labelZh: string;
  frameCount: number;
  fps: number;
  preferredSlot: ExpressionSlotId;
  fallbackSlot?: ExpressionSlotId;
}

export const V1_ROW_SPECS: readonly RowSpec[] = [
  { row: 0, id: 'idle', label: 'Idle', labelZh: '待机', frameCount: 6, fps: 6, preferredSlot: 'default' },
  { row: 1, id: 'running-right', label: 'Running Right', labelZh: '向右跑', frameCount: 8, fps: 10, preferredSlot: 'running', fallbackSlot: 'default' },
  { row: 2, id: 'running-left', label: 'Running Left', labelZh: '向左跑', frameCount: 8, fps: 10, preferredSlot: 'running', fallbackSlot: 'default' },
  { row: 3, id: 'waving', label: 'Waving', labelZh: '打招呼', frameCount: 4, fps: 6, preferredSlot: 'done', fallbackSlot: 'default' },
  { row: 4, id: 'jumping', label: 'Jumping / Done', labelZh: '庆祝跳跃', frameCount: 5, fps: 8, preferredSlot: 'done', fallbackSlot: 'default' },
  { row: 5, id: 'failed', label: 'Failed / Error', labelZh: '报错', frameCount: 8, fps: 12, preferredSlot: 'failed', fallbackSlot: 'default' },
  { row: 6, id: 'waiting', label: 'Waiting', labelZh: '等待中', frameCount: 6, fps: 6, preferredSlot: 'waiting', fallbackSlot: 'default' },
  { row: 7, id: 'running', label: 'Working', labelZh: '干活中', frameCount: 6, fps: 8, preferredSlot: 'running', fallbackSlot: 'default' },
  { row: 8, id: 'review', label: 'Reviewing', labelZh: '审阅中', frameCount: 6, fps: 6, preferredSlot: 'running', fallbackSlot: 'default' },
];

export const V2_EXTRA_ROW_SPECS: readonly RowSpec[] = [
  { row: 9, id: 'look-1', label: 'Look Directions 1-8', labelZh: '视线 0°~157.5°', frameCount: 8, fps: 8, preferredSlot: 'default' },
  { row: 10, id: 'look-2', label: 'Look Directions 9-16', labelZh: '视线 180°~337.5°', frameCount: 8, fps: 8, preferredSlot: 'default' },
];

export const V2_ROW_SPECS: readonly RowSpec[] = [...V1_ROW_SPECS, ...V2_EXTRA_ROW_SPECS];

export interface GazeAnchor {
  x: number;
  y: number;
}

export interface OpenPetsManifest {
  id: string;
  displayName: string;
  description: string;
  spritesheetPath: 'spritesheet.webp' | 'spritesheet.png';
  spriteVersionNumber?: SpriteVersion;
  gazeAnchor?: GazeAnchor;
}

export interface SimplePackReaction {
  bubble?: string;
}

export interface SimplePackManifest {
  id: string;
  displayName: string;
  description: string;
  author: string;
  license: string;
  theme?: string;
  format: 'simple';
  renderMode?: 'pixel' | 'smooth';
  intensity?: 'subtle' | 'normal' | 'bouncy';
  showBadges?: boolean;
  states: {
    default: string;
    running?: string;
    waiting?: string;
    done?: string;
    failed?: string;
  };
  reactions?: Record<string, SimplePackReaction>;
}

export function getRowCount(version: SpriteVersion): number {
  return version === 2 ? 11 : 9;
}

export function getSheetDimensions(version: SpriteVersion): { width: number; height: number; rows: number; cols: number } {
  const rows = getRowCount(version);
  return {
    width: GRID_COLS * CELL_WIDTH,
    height: rows * CELL_HEIGHT,
    rows,
    cols: GRID_COLS,
  };
}

export function getRowSpecs(version: SpriteVersion): readonly RowSpec[] {
  return version === 2 ? V2_ROW_SPECS : V1_ROW_SPECS;
}

export function getRowSpec(rowId: PetActionRowId): RowSpec {
  const found = V2_ROW_SPECS.find((r) => r.id === rowId);
  if (!found) {
    throw new Error(`Unknown row id: ${rowId}`);
  }
  return found;
}

/**
 * Resolves the 16 clockwise gaze angle (radians, 0 = right, 90deg = down) for v2 rows 9 & 10.
 */
export function getLookAngleRadians(rowId: 'look-1' | 'look-2', frameIndex: number): number {
  const index = (rowId === 'look-1' ? 0 : 8) + (frameIndex % 8);
  const degrees = index * 22.5;
  return (degrees * Math.PI) / 180;
}
