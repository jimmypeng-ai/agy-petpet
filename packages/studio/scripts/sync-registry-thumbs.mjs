import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const studioDir = path.resolve(__dirname, '..');
const repoRoot = path.resolve(studioDir, '../..');
const registryPath = path.join(repoRoot, 'skins', 'registry.json');
const outputPath = path.join(studioDir, 'src', 'generatedRegistry.ts');

const THUMB_SIZE = 96;
const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function paethPredictor(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function decodePngRgba(buffer, fileLabel) {
  if (buffer.length < 24 || !buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error(`Invalid PNG signature in ${fileLabel}`);
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  let palette = null;
  let trns = null;
  const idatChunks = [];

  while (offset + 8 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > buffer.length) {
      throw new Error(`Truncated PNG chunk ${type} in ${fileLabel}`);
    }
    const data = buffer.subarray(dataStart, dataEnd);

    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      interlace = data[12];
    } else if (type === 'PLTE') {
      palette = data;
    } else if (type === 'tRNS') {
      trns = data;
    } else if (type === 'IDAT') {
      idatChunks.push(data);
    } else if (type === 'IEND') {
      break;
    }
    offset = dataEnd + 4;
  }

  if (width <= 0 || height <= 0 || bitDepth !== 8 || interlace !== 0) {
    throw new Error(
      `Unsupported PNG format (${width}x${height}, depth=${bitDepth}, interlace=${interlace}) in ${fileLabel}`,
    );
  }

  const channelsByType = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
  const channels = channelsByType[colorType];
  if (!channels) {
    throw new Error(`Unsupported PNG colorType=${colorType} in ${fileLabel}`);
  }

  const raw = zlib.inflateSync(Buffer.concat(idatChunks));
  const stride = width * channels;
  const expectedLen = (stride + 1) * height;
  if (raw.length < expectedLen) {
    throw new Error(`Incomplete IDAT stream in ${fileLabel}`);
  }

  const unfilt = new Uint8Array(width * height * channels);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    const filter = raw[rowStart];
    const outRow = y * stride;
    const prevRow = (y - 1) * stride;

    for (let x = 0; x < stride; x++) {
      const val = raw[rowStart + 1 + x];
      const a = x >= channels ? unfilt[outRow + x - channels] : 0;
      const b = y > 0 ? unfilt[prevRow + x] : 0;
      const c = y > 0 && x >= channels ? unfilt[prevRow + x - channels] : 0;

      let recon = val;
      if (filter === 1) recon = (val + a) & 0xff;
      else if (filter === 2) recon = (val + b) & 0xff;
      else if (filter === 3) recon = (val + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) recon = (val + paethPredictor(a, b, c)) & 0xff;
      else if (filter !== 0) {
        throw new Error(`Unsupported PNG filter=${filter} in ${fileLabel}`);
      }
      unfilt[outRow + x] = recon;
    }
  }

  if (colorType === 6) {
    return { width, height, rgba: unfilt };
  }

  const rgba = new Uint8Array(width * height * 4);
  const pixelCount = width * height;
  for (let i = 0; i < pixelCount; i++) {
    const dst = i * 4;
    if (colorType === 2) {
      const src = i * 3;
      rgba[dst] = unfilt[src];
      rgba[dst + 1] = unfilt[src + 1];
      rgba[dst + 2] = unfilt[src + 2];
      rgba[dst + 3] = 255;
    } else if (colorType === 0) {
      const g = unfilt[i];
      rgba[dst] = g;
      rgba[dst + 1] = g;
      rgba[dst + 2] = g;
      rgba[dst + 3] = 255;
    } else if (colorType === 4) {
      const src = i * 2;
      const g = unfilt[src];
      rgba[dst] = g;
      rgba[dst + 1] = g;
      rgba[dst + 2] = g;
      rgba[dst + 3] = unfilt[src + 1];
    } else if (colorType === 3) {
      const idx = unfilt[i];
      const p = idx * 3;
      rgba[dst] = palette ? palette[p] ?? 0 : 0;
      rgba[dst + 1] = palette ? palette[p + 1] ?? 0 : 0;
      rgba[dst + 2] = palette ? palette[p + 2] ?? 0 : 0;
      rgba[dst + 3] = trns && idx < trns.length ? trns[idx] : 255;
    }
  }

  return { width, height, rgba };
}

function resizeNearest(src, sw, sh, dw, dh) {
  const out = new Uint8Array(dw * dh * 4);
  for (let dy = 0; dy < dh; dy++) {
    const sy = Math.min(sh - 1, Math.floor(((dy + 0.5) * sh) / dh));
    for (let dx = 0; dx < dw; dx++) {
      const sx = Math.min(sw - 1, Math.floor(((dx + 0.5) * sw) / dw));
      const si = (sy * sw + sx) * 4;
      const di = (dy * dw + dx) * 4;
      out[di] = src[si];
      out[di + 1] = src[si + 1];
      out[di + 2] = src[si + 2];
      out[di + 3] = src[si + 3];
    }
  }
  return out;
}

function resizeSmooth(src, sw, sh, dw, dh) {
  const out = new Uint8Array(dw * dh * 4);
  if (sw >= dw && sh >= dh) {
    // Premultiplied area/box downsampling for crisp, fringe-free edges
    const scaleX = sw / dw;
    const scaleY = sh / dh;
    for (let dy = 0; dy < dh; dy++) {
      const y0 = dy * scaleY;
      const y1 = (dy + 1) * scaleY;
      const iy0 = Math.floor(y0);
      const iy1 = Math.min(sh - 1, Math.floor(y1 - 1e-6));

      for (let dx = 0; dx < dw; dx++) {
        const x0 = dx * scaleX;
        const x1 = (dx + 1) * scaleX;
        const ix0 = Math.floor(x0);
        const ix1 = Math.min(sw - 1, Math.floor(x1 - 1e-6));

        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let aSum = 0;
        let areaSum = 0;

        for (let sy = iy0; sy <= iy1; sy++) {
          const wy = Math.min(sy + 1, y1) - Math.max(sy, y0);
          if (wy <= 0) continue;
          for (let sx = ix0; sx <= ix1; sx++) {
            const wx = Math.min(sx + 1, x1) - Math.max(sx, x0);
            if (wx <= 0) continue;
            const w = wx * wy;
            const si = (sy * sw + sx) * 4;
            const a = src[si + 3] / 255;
            rSum += src[si] * a * w;
            gSum += src[si + 1] * a * w;
            bSum += src[si + 2] * a * w;
            aSum += src[si + 3] * w;
            areaSum += w;
          }
        }

        const di = (dy * dw + dx) * 4;
        if (areaSum > 0 && aSum > 0) {
          const avgA = aSum / areaSum;
          const normA = avgA / 255;
          out[di] = Math.min(255, Math.round(rSum / (areaSum * normA)));
          out[di + 1] = Math.min(255, Math.round(gSum / (areaSum * normA)));
          out[di + 2] = Math.min(255, Math.round(bSum / (areaSum * normA)));
          out[di + 3] = Math.min(255, Math.round(avgA));
        }
      }
    }
    return out;
  }

  // Premultiplied bilinear fallback when upscaling
  for (let dy = 0; dy < dh; dy++) {
    const gy = ((dy + 0.5) * sh) / dh - 0.5;
    const y0 = Math.max(0, Math.min(sh - 1, Math.floor(gy)));
    const y1 = Math.max(0, Math.min(sh - 1, y0 + 1));
    const fy = Math.max(0, Math.min(1, gy - y0));

    for (let dx = 0; dx < dw; dx++) {
      const gx = ((dx + 0.5) * sw) / dw - 0.5;
      const x0 = Math.max(0, Math.min(sw - 1, Math.floor(gx)));
      const x1 = Math.max(0, Math.min(sw - 1, x0 + 1));
      const fx = Math.max(0, Math.min(1, gx - x0));

      const w00 = (1 - fx) * (1 - fy);
      const w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy;
      const w11 = fx * fy;

      const i00 = (y0 * sw + x0) * 4;
      const i10 = (y0 * sw + x1) * 4;
      const i01 = (y1 * sw + x0) * 4;
      const i11 = (y1 * sw + x1) * 4;

      const a00 = (src[i00 + 3] / 255) * w00;
      const a10 = (src[i10 + 3] / 255) * w10;
      const a01 = (src[i01 + 3] / 255) * w01;
      const a11 = (src[i11 + 3] / 255) * w11;
      const aTot = a00 + a10 + a01 + a11;

      const di = (dy * dw + dx) * 4;
      if (aTot > 0) {
        out[di] = Math.min(255, Math.round((src[i00] * a00 + src[i10] * a10 + src[i01] * a01 + src[i11] * a11) / aTot));
        out[di + 1] = Math.min(
          255,
          Math.round((src[i00 + 1] * a00 + src[i10 + 1] * a10 + src[i01 + 1] * a01 + src[i11 + 1] * a11) / aTot),
        );
        out[di + 2] = Math.min(
          255,
          Math.round((src[i00 + 2] * a00 + src[i10 + 2] * a10 + src[i01 + 2] * a01 + src[i11 + 2] * a11) / aTot),
        );
        out[di + 3] = Math.min(255, Math.round(aTot * 255));
      }
    }
  }
  return out;
}

function cleanTransparentAndQuantize(rgba, quantizeStep) {
  for (let i = 0; i < rgba.length; i += 4) {
    const a = rgba[i + 3];
    if (a <= 2) {
      rgba[i] = 0;
      rgba[i + 1] = 0;
      rgba[i + 2] = 0;
      rgba[i + 3] = 0;
      continue;
    }
    if (a >= 253) {
      rgba[i + 3] = 255;
    } else if (quantizeStep > 1) {
      rgba[i + 3] = Math.min(255, Math.round(a / quantizeStep) * quantizeStep);
    }
    if (quantizeStep > 1) {
      rgba[i] = Math.min(255, Math.round(rgba[i] / quantizeStep) * quantizeStep);
      rgba[i + 1] = Math.min(255, Math.round(rgba[i + 1] / quantizeStep) * quantizeStep);
      rgba[i + 2] = Math.min(255, Math.round(rgba[i + 2] / quantizeStep) * quantizeStep);
    }
  }
  return rgba;
}

function makeChunk(type, data) {
  const len = data.length;
  const out = Buffer.allocUnsafe(12 + len);
  out.writeUInt32BE(len, 0);
  out.write(type, 4, 4, 'ascii');
  data.copy(out, 8);
  const crc = crc32(out.subarray(4, 8 + len));
  out.writeUInt32BE(crc, 8 + len);
  return out;
}

function encodeRgbaPng(rgba, width, height) {
  const bpp = 4;
  const stride = width * bpp;
  const filtered = Buffer.allocUnsafe((stride + 1) * height);
  const candidate = new Uint8Array(stride);

  for (let y = 0; y < height; y++) {
    const rowIn = y * stride;
    const prevIn = (y - 1) * stride;
    let bestFilter = 0;
    let bestScore = Infinity;
    let bestBytes = null;

    for (let f = 0; f <= 4; f++) {
      let score = 0;
      for (let x = 0; x < stride; x++) {
        const cur = rgba[rowIn + x];
        const a = x >= bpp ? rgba[rowIn + x - bpp] : 0;
        const b = y > 0 ? rgba[prevIn + x] : 0;
        const c = y > 0 && x >= bpp ? rgba[prevIn + x - bpp] : 0;
        let diff = cur;
        if (f === 1) diff = (cur - a) & 0xff;
        else if (f === 2) diff = (cur - b) & 0xff;
        else if (f === 3) diff = (cur - ((a + b) >> 1)) & 0xff;
        else if (f === 4) diff = (cur - paethPredictor(a, b, c)) & 0xff;
        candidate[x] = diff;
        score += diff < 128 ? diff : 256 - diff;
      }
      if (score < bestScore) {
        bestScore = score;
        bestFilter = f;
        bestBytes = Buffer.from(candidate);
      }
    }

    const rowOut = y * (stride + 1);
    filtered[rowOut] = bestFilter;
    bestBytes.copy(filtered, rowOut + 1);
  }

  const ihdr = Buffer.allocUnsafe(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const compressed = zlib.deflateSync(filtered, { level: 9 });
  return Buffer.concat([
    PNG_SIGNATURE,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function main() {
  if (!fs.existsSync(registryPath)) {
    throw new Error(`Missing skins registry at ${registryPath}`);
  }
  const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
  const skins = Array.isArray(registry.skins) ? registry.skins : [];
  if (skins.length === 0) {
    throw new Error('skins/registry.json contains zero skins');
  }

  const entries = skins.map((skin) => {
    const previewRel = skin.previewImage || `skins/${skin.id}/default.png`;
    const previewAbs = path.join(repoRoot, previewRel);
    if (!fs.existsSync(previewAbs)) {
      throw new Error(`Missing preview image for ${skin.id}: ${previewAbs}`);
    }
    const pngBytes = fs.readFileSync(previewAbs);
    const decoded = decodePngRgba(pngBytes, previewRel);
    const renderMode = skin.renderMode === 'pixel' ? 'pixel' : 'smooth';
    const resized =
      renderMode === 'pixel'
        ? resizeNearest(decoded.rgba, decoded.width, decoded.height, THUMB_SIZE, THUMB_SIZE)
        : resizeSmooth(decoded.rgba, decoded.width, decoded.height, THUMB_SIZE, THUMB_SIZE);
    cleanTransparentAndQuantize(resized, renderMode === 'pixel' ? 12 : 24);
    const thumbPng = encodeRgbaPng(resized, THUMB_SIZE, THUMB_SIZE);
    const previewDataUrl = `data:image/png;base64,${thumbPng.toString('base64')}`;

    return {
      id: String(skin.id),
      displayName: String(skin.displayName || skin.id),
      description: String(skin.description || ''),
      author: String(skin.author || 'petpet'),
      license: String(skin.license || 'CC0-1.0'),
      theme: String(skin.theme || '其他主题'),
      renderMode,
      previewDataUrl,
    };
  });

  const lines = [
    '// Auto-generated by scripts/sync-registry-thumbs.mjs from skins/registry.json. Do not edit manually.',
    '',
    'export interface GeneratedRegistrySkin {',
    '  id: string;',
    '  displayName: string;',
    '  description: string;',
    '  author: string;',
    '  license: string;',
    '  theme: string;',
    "  renderMode: 'pixel' | 'smooth';",
    '  previewDataUrl: string;',
    '}',
    '',
    `export const GENERATED_REGISTRY_SKINS: readonly GeneratedRegistrySkin[] = [`,
    ...entries.map((e) => `  ${JSON.stringify(e)},`),
    '] as const;',
    '',
  ];

  const nextContent = lines.join('\n');
  const prevContent = fs.existsSync(outputPath) ? fs.readFileSync(outputPath, 'utf8') : null;
  if (prevContent !== nextContent) {
    fs.writeFileSync(outputPath, nextContent, 'utf8');
  }
  const kb = (Buffer.byteLength(nextContent, 'utf8') / 1024).toFixed(1);
  console.log(`Synced ${entries.length} registry thumbnails (${THUMB_SIZE}x${THUMB_SIZE} PNG) -> ${path.relative(repoRoot, outputPath)} (${kb} KB)`);
}

main();
