import { describe, expect, it } from 'vitest';
import { applyChromaKeyToBuffer, computeOpaqueBoundingBox, detectCornerBackgroundColor } from '../chroma.js';

function createSolidSpriteBuffer(w: number, h: number, bg: [number, number, number], fg: [number, number, number]): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const inside = x >= 2 && x <= w - 3 && y >= 2 && y <= h - 3;
      const [r, g, b] = inside ? fg : bg;
      buf[i] = r;
      buf[i + 1] = g;
      buf[i + 2] = b;
      buf[i + 3] = 255;
    }
  }
  return buf;
}

describe('Chroma key & auto-trim', () => {
  it('removes edge-connected solid background while preserving inner pixels', () => {
    const buf = createSolidSpriteBuffer(8, 8, [255, 255, 255], [20, 120, 220]);
    expect(detectCornerBackgroundColor(buf, 8, 8)).toEqual([255, 255, 255]);

    const keyed = applyChromaKeyToBuffer(buf, 8, 8, { enabled: true, tolerance: 25, feather: 10 });
    // Corner pixel becomes transparent
    expect(keyed[3]).toBe(0);
    // Center pixel remains opaque
    const centerAlpha = keyed[(4 * 8 + 4) * 4 + 3];
    expect(centerAlpha).toBe(255);

    const bbox = computeOpaqueBoundingBox(keyed, 8, 8);
    expect(bbox).toEqual({ x: 2, y: 2, width: 4, height: 4 });
  });

  it('protects interior pixels that match background color if enclosed by foreground', () => {
    const buf = createSolidSpriteBuffer(8, 8, [255, 255, 255], [20, 120, 220]);
    // White eye pixel inside foreground
    const eyeIdx = (4 * 8 + 4) * 4;
    buf[eyeIdx] = 255;
    buf[eyeIdx + 1] = 255;
    buf[eyeIdx + 2] = 255;

    const keyed = applyChromaKeyToBuffer(buf, 8, 8, { enabled: true, tolerance: 20, feather: 5 });
    expect(keyed[eyeIdx + 3]).toBe(255);
  });
});
