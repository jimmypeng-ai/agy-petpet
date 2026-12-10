import { formatPhotoQualityReason, type PetLocale, type PhotoQualityReasonCode } from './i18n.js';

export interface ChromaKeyOptions {
  enabled: boolean;
  /** Euclidean RGB distance threshold (0..200). Default 34. */
  tolerance?: number;
  /** Soft feather width beyond tolerance. Default 18. */
  feather?: number;
  /** Explicit RGB background color; when omitted, samples the 4 image corners. */
  keyColor?: [number, number, number];
}

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Samples the average RGB of opaque/semi-opaque corner pixels.
 */
export function detectCornerBackgroundColor(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): [number, number, number] | null {
  if (width <= 0 || height <= 0) return null;
  const coords = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
  ];

  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let count = 0;

  for (const [cx, cy] of coords) {
    const idx = (cy * width + cx) * 4;
    if (data[idx + 3] < 200) {
      // Corner is already transparent: likely already a transparent PNG/WebP.
      return null;
    }
    rSum += data[idx];
    gSum += data[idx + 1];
    bSum += data[idx + 2];
    count++;
  }

  if (count === 0) return null;
  return [Math.round(rSum / count), Math.round(gSum / count), Math.round(bSum / count)];
}

/**
 * Flood-fills from image edges to remove solid backgrounds while protecting interior colors
 * that aren't edge-connected to the background.
 */
export function applyChromaKeyToBuffer(
  source: Uint8ClampedArray,
  width: number,
  height: number,
  options: ChromaKeyOptions,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(source);
  if (!options.enabled || width <= 0 || height <= 0) {
    return out;
  }

  const key = options.keyColor ?? detectCornerBackgroundColor(source, width, height);
  if (!key) {
    return out;
  }

  const tolerance = options.tolerance ?? 34;
  const feather = options.feather ?? 18;
  const maxDist = tolerance + feather;
  const [kr, kg, kb] = key;

  const total = width * height;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const pushIfMatch = (px: number, py: number) => {
    const p = py * width + px;
    if (visited[p]) return;
    const i = p * 4;
    const a = out[i + 3];
    if (a === 0) {
      visited[p] = 1;
      queue[tail++] = p;
      return;
    }
    const dr = out[i] - kr;
    const dg = out[i + 1] - kg;
    const db = out[i + 2] - kb;
    const dist = Math.sqrt(dr * dr + dg * dg + db * db);
    if (dist <= maxDist) {
      visited[p] = 1;
      queue[tail++] = p;
      if (dist <= tolerance) {
        out[i + 3] = 0;
      } else {
        const ratio = (dist - tolerance) / Math.max(1, feather);
        out[i + 3] = Math.round(a * ratio);
      }
    }
  };

  for (let x = 0; x < width; x++) {
    pushIfMatch(x, 0);
    pushIfMatch(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    pushIfMatch(0, y);
    pushIfMatch(width - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    const x = p % width;
    const y = (p - x) / width;
    if (x > 0) pushIfMatch(x - 1, y);
    if (x + 1 < width) pushIfMatch(x + 1, y);
    if (y > 0) pushIfMatch(x, y - 1);
    if (y + 1 < height) pushIfMatch(x, y + 1);
  }

  return out;
}

export type SkinStyleEffect = 'none' | 'sticker' | 'pixelize';

export interface StyleEffectOptions {
  effect?: SkinStyleEffect;
  /** Target longest grid dimension when effect === 'pixelize'. Default 44. */
  pixelGrid?: number;
  /** White die-cut sticker border radius in px when effect === 'sticker'. Default 6. */
  stickerRadius?: number;
  /** Stretch luminance levels & boost vibrance before stylizing dim/real photos. */
  enhancePhoto?: boolean;
  /** Add a 1px crisp white outer halo around the dark pixel contour. Default true. */
  pixelWhiteRim?: boolean;
}

export interface PhotoQualityReport {
  isLowResOrDimPhoto: boolean;
  reason?: string;
  reasonCode?: PhotoQualityReasonCode;
  width?: number;
  height?: number;
}

/**
 * Heuristic check detecting low-resolution or dim/low-contrast real-world photos
 * where direct downsampling would produce muddy pixels.
 */
export function analyzePhotoQuality(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  locale: PetLocale = 'zh-CN',
): PhotoQualityReport {
  if (width <= 0 || height <= 0) {
    return { isLowResOrDimPhoto: false };
  }
  const maxDim = Math.max(width, height);
  const opaqueCorners = detectCornerBackgroundColor(data, width, height) !== null;

  const lumHist = new Int32Array(256);
  let opaqueCount = 0;
  let satSum = 0;
  const stride = Math.max(1, Math.floor((width * height) / 6000));

  for (let p = 0; p < width * height; p += stride) {
    const i = p * 4;
    if (data[i + 3] < 64) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const lum = Math.min(255, Math.max(0, Math.round(0.299 * r + 0.587 * g + 0.114 * b)));
    lumHist[lum]++;
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    satSum += mx > 0 ? (mx - mn) / mx : 0;
    opaqueCount++;
  }

  if (opaqueCount === 0) {
    return { isLowResOrDimPhoto: false };
  }

  let acc = 0;
  let p95Lum = 255;
  const target95 = Math.ceil(opaqueCount * 0.95);
  for (let l = 0; l < 256; l++) {
    acc += lumHist[l];
    if (acc >= target95) {
      p95Lum = l;
      break;
    }
  }
  const avgSat = satSum / opaqueCount;

  if (maxDim < 280 && opaqueCorners) {
    return {
      isLowResOrDimPhoto: true,
      reasonCode: 'low-res',
      width,
      height,
      reason: formatPhotoQualityReason('low-res', width, height, locale),
    };
  }
  if ((p95Lum < 175 || avgSat < 0.20) && opaqueCorners) {
    return {
      isLowResOrDimPhoto: true,
      reasonCode: 'dim-low-sat',
      width,
      height,
      reason: formatPhotoQualityReason('dim-low-sat', width, height, locale),
    };
  }
  if (maxDim < 180) {
    return {
      isLowResOrDimPhoto: true,
      reasonCode: 'small-size',
      width,
      height,
      reason: formatPhotoQualityReason('small-size', width, height, locale),
    };
  }
  return { isLowResOrDimPhoto: false };
}

/**
 * Auto-levels luminance stretch + gentle midtone lift + vibrance boost so dim/grey
 * phone photos keep clear highlights and fur separation.
 */
export function enhancePhotoBuffer(
  source: Uint8ClampedArray,
  width: number,
  height: number,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(source);
  const total = width * height;
  if (total <= 0) return out;

  const lumHist = new Int32Array(256);
  let opaqueCount = 0;
  for (let p = 0; p < total; p++) {
    const i = p * 4;
    if (source[i + 3] < 64) continue;
    const lum = Math.min(255, Math.max(0, Math.round(0.299 * source[i] + 0.587 * source[i + 1] + 0.114 * source[i + 2])));
    lumHist[lum]++;
    opaqueCount++;
  }
  if (opaqueCount < 16) return out;

  const targetLow = Math.floor(opaqueCount * 0.05);
  const targetHigh = Math.ceil(opaqueCount * 0.97);
  let acc = 0;
  let p5 = 0;
  let p97 = 255;
  let foundLow = false;
  for (let l = 0; l < 256; l++) {
    acc += lumHist[l];
    if (!foundLow && acc >= targetLow) {
      p5 = l;
      foundLow = true;
    }
    if (acc >= targetHigh) {
      p97 = l;
      break;
    }
  }
  const span = Math.max(24, p97 - p5);

  for (let p = 0; p < total; p++) {
    const i = p * 4;
    if (source[i + 3] === 0) continue;

    let r = source[i];
    let g = source[i + 1];
    let b = source[i + 2];

    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const normLum = Math.max(0, Math.min(1, (lum - p5) / span));
    const targetLum = 26 + Math.pow(normLum, 0.84) * 220;
    const lumScale = lum > 4 ? Math.min(2.6, targetLum / lum) : 1.0;

    r = r * lumScale;
    g = g * lumScale;
    b = b * lumScale;

    // Vibrance boost (protects already saturated tones and prevents grey muddy fur)
    const mean = (r + g + b) / 3;
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    const sat = mx > 1 ? (mx - mn) / mx : 0;
    const boost = 1.0 + 0.34 * (1.0 - sat * 0.65);

    out[i] = Math.max(0, Math.min(255, Math.round(mean + (r - mean) * boost)));
    out[i + 1] = Math.max(0, Math.min(255, Math.round(mean + (g - mean) * boost)));
    out[i + 2] = Math.max(0, Math.min(255, Math.round(mean + (b - mean) * boost)));
  }

  return out;
}

/**
 * Adds a crisp die-cut white sticker backing and subtle dark outer rim around opaque pixels.
 */
export function applyStickerOutlineToBuffer(
  source: Uint8ClampedArray,
  width: number,
  height: number,
  radius = 6,
): { data: Uint8ClampedArray; width: number; height: number } {
  if (width <= 0 || height <= 0) {
    return { data: new Uint8ClampedArray(source), width, height };
  }
  const r = Math.max(2, Math.min(14, Math.round(radius)));
  const pad = r + 4;
  const outW = width + pad * 2;
  const outH = height + pad * 2;
  const out = new Uint8ClampedArray(outW * outH * 4);
  const rimMax = r + 1.4;
  const searchBound = Math.ceil(rimMax);

  for (let y = 0; y < outH; y++) {
    const syBase = y - pad;
    const minSy = Math.max(0, syBase - searchBound);
    const maxSy = Math.min(height - 1, syBase + searchBound);
    for (let x = 0; x < outW; x++) {
      const sxBase = x - pad;
      const minSx = Math.max(0, sxBase - searchBound);
      const maxSx = Math.min(width - 1, sxBase + searchBound);

      let minDistSq = 1e9;
      for (let sy = minSy; sy <= maxSy; sy++) {
        const dy = sy - syBase;
        for (let sx = minSx; sx <= maxSx; sx++) {
          const sa = source[(sy * width + sx) * 4 + 3];
          if (sa > 48) {
            const dx = sx - sxBase;
            const dSq = dx * dx + dy * dy;
            if (dSq < minDistSq) {
              minDistSq = dSq;
              if (dSq === 0) break;
            }
          }
        }
        if (minDistSq === 0) break;
      }

      const outIdx = (y * outW + x) * 4;
      const dist = Math.sqrt(minDistSq);
      let br = 0;
      let bg = 0;
      let bb = 0;
      let ba = 0;

      if (dist <= r) {
        br = 255;
        bg = 255;
        bb = 255;
        ba = 255;
      } else if (dist <= rimMax) {
        const t = Math.max(0, Math.min(1, (rimMax - dist) / 1.4));
        br = 30;
        bg = 41;
        bb = 59;
        ba = Math.round(190 * t);
      }

      if (sxBase >= 0 && sxBase < width && syBase >= 0 && syBase < height) {
        const sIdx = (syBase * width + sxBase) * 4;
        const sa = source[sIdx + 3] / 255;
        if (sa > 0) {
          const sr = source[sIdx];
          const sg = source[sIdx + 1];
          const sb = source[sIdx + 2];
          const baNorm = ba / 255;
          const outA = sa + baNorm * (1 - sa);
          if (outA > 0) {
            out[outIdx] = Math.round((sr * sa + br * baNorm * (1 - sa)) / outA);
            out[outIdx + 1] = Math.round((sg * sa + bg * baNorm * (1 - sa)) / outA);
            out[outIdx + 2] = Math.round((sb * sa + bb * baNorm * (1 - sa)) / outA);
            out[outIdx + 3] = Math.round(outA * 255);
          }
          continue;
        }
      }

      out[outIdx] = br;
      out[outIdx + 1] = bg;
      out[outIdx + 2] = bb;
      out[outIdx + 3] = ba;
    }
  }

  return { data: out, width: outW, height: outH };
}

/**
 * Downsamples an RGBA buffer to a crisp low-res pixel grid, preserving dark eyes/markings
 * with a 1px dark pixel contour and optional 1px white sticker rim.
 */
export function applyPixelizeToBuffer(
  source: Uint8ClampedArray,
  width: number,
  height: number,
  gridSize = 44,
  pixelWhiteRim = true,
): { data: Uint8ClampedArray; width: number; height: number } {
  if (width <= 0 || height <= 0) {
    return { data: new Uint8ClampedArray(source), width, height };
  }
  const targetMax = Math.max(16, Math.min(72, Math.round(gridSize)));
  const scale = targetMax / Math.max(width, height);
  const innerW = Math.max(8, Math.round(width * scale));
  const innerH = Math.max(8, Math.round(height * scale));
  const pad = pixelWhiteRim ? 2 : 1;
  const gw = innerW + pad * 2;
  const gh = innerH + pad * 2;

  const grid = new Uint8ClampedArray(gw * gh * 4);
  for (let gy = 0; gy < innerH; gy++) {
    const sy0 = Math.floor((gy * height) / innerH);
    const sy1 = Math.max(sy0 + 1, Math.floor(((gy + 1) * height) / innerH));
    for (let gx = 0; gx < innerW; gx++) {
      const sx0 = Math.floor((gx * width) / innerW);
      const sx1 = Math.max(sx0 + 1, Math.floor(((gx + 1) * width) / innerW));

      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let lumSum = 0;
      let minLum = 999;
      let minR = 0;
      let minG = 0;
      let minB = 0;
      let opaqueCount = 0;
      let totalCount = 0;
      for (let sy = sy0; sy < sy1; sy++) {
        for (let sx = sx0; sx < sx1; sx++) {
          const i = (sy * width + sx) * 4;
          totalCount++;
          if (source[i + 3] >= 96) {
            const sr = source[i];
            const sg = source[i + 1];
            const sb = source[i + 2];
            const lum = 0.299 * sr + 0.587 * sg + 0.114 * sb;
            rSum += sr;
            gSum += sg;
            bSum += sb;
            lumSum += lum;
            if (lum < minLum) {
              minLum = lum;
              minR = sr;
              minG = sg;
              minB = sb;
            }
            opaqueCount++;
          }
        }
      }

      if (opaqueCount > 0 && opaqueCount * 2 >= totalCount) {
        let fr = rSum / opaqueCount;
        let fg = gSum / opaqueCount;
        let fb = bSum / opaqueCount;
        const avgLum = lumSum / opaqueCount;
        // Preserve high-contrast dark details (eyes/pupils/tabby stripes)
        if (minLum < avgLum * 0.58 && avgLum - minLum > 32) {
          fr = fr * 0.45 + minR * 0.55;
          fg = fg * 0.45 + minG * 0.55;
          fb = fb * 0.45 + minB * 0.55;
        }
        const outIdx = ((gy + pad) * gw + (gx + pad)) * 4;
        grid[outIdx] = Math.min(255, Math.round(Math.round(fr / 16) * 16));
        grid[outIdx + 1] = Math.min(255, Math.round(Math.round(fg / 16) * 16));
        grid[outIdx + 2] = Math.min(255, Math.round(Math.round(fb / 16) * 16));
        grid[outIdx + 3] = 255;
      }
    }
  }

  // Add 1px dark outline around opaque cells
  const darkOutlined = new Uint8ClampedArray(grid);
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      const idx = (y * gw + x) * 4;
      if (grid[idx + 3] > 0) continue;
      const touchesOpaque =
        (x > 0 && grid[(y * gw + (x - 1)) * 4 + 3] > 0) ||
        (x + 1 < gw && grid[(y * gw + (x + 1)) * 4 + 3] > 0) ||
        (y > 0 && grid[((y - 1) * gw + x) * 4 + 3] > 0) ||
        (y + 1 < gh && grid[((y + 1) * gw + x) * 4 + 3] > 0);
      if (touchesOpaque) {
        darkOutlined[idx] = 15;
        darkOutlined[idx + 1] = 23;
        darkOutlined[idx + 2] = 42;
        darkOutlined[idx + 3] = 255;
      }
    }
  }

  if (!pixelWhiteRim) {
    return { data: darkOutlined, width: gw, height: gh };
  }

  // Add 1px crisp white sticker halo around dark pixel outline
  const whiteOutlined = new Uint8ClampedArray(darkOutlined);
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      const idx = (y * gw + x) * 4;
      if (darkOutlined[idx + 3] > 0) continue;
      const touchesContour =
        (x > 0 && darkOutlined[(y * gw + (x - 1)) * 4 + 3] > 0) ||
        (x + 1 < gw && darkOutlined[(y * gw + (x + 1)) * 4 + 3] > 0) ||
        (y > 0 && darkOutlined[((y - 1) * gw + x) * 4 + 3] > 0) ||
        (y + 1 < gh && darkOutlined[((y + 1) * gw + x) * 4 + 3] > 0);
      if (touchesContour) {
        whiteOutlined[idx] = 255;
        whiteOutlined[idx + 1] = 255;
        whiteOutlined[idx + 2] = 255;
        whiteOutlined[idx + 3] = 235;
      }
    }
  }

  return { data: whiteOutlined, width: gw, height: gh };
}

/**
 * Finds the tight bounding box of non-transparent pixels.
 */
export function computeOpaqueBoundingBox(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  alphaThreshold = 8,
): BoundingBox {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const alpha = data[(y * width + x) * 4 + 3];
      if (alpha > alphaThreshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return { x: 0, y: 0, width, height };
  }

  return {
    x: minX,
    y: minY,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
  };
}
