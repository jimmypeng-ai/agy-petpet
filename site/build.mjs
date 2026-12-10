#!/usr/bin/env node
/**
 * PetPet Landing Site — Zero-Dependency Static Bundler & 8x11 OpenPets Sprite Baker
 * Assembles site/dist/ from site/src/, plugin/assets/, docs/assets/, and skins/.
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { LOCALES } from './src/locales.mjs';
import {
  REPRESENTATIVE_SHEET_IDS,
  SKIN_TRANSLATIONS,
  THEMES,
  TRUE_3D_PETS,
} from './src/pets-data.mjs';

const __filename = fileURLToPath(import.meta.url);
const SITE_DIR = path.dirname(__filename);
const REPO_ROOT = path.resolve(SITE_DIR, '..');
const SRC_DIR = path.join(SITE_DIR, 'src');
const DIST_DIR = path.join(SITE_DIR, 'dist');

const CELL_W = 96;
const CELL_H = 96;
const SHEET_COLS = 8;
const SHEET_ROWS = 11;

// -------------------- Pure Node.js RGBA PNG Codec (Zero Dependencies) --------------------

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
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

function makePngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodeRgbaPng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // 8-bit depth
  ihdr[9] = 6; // RGBA color type
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowOut = y * (stride + 1);
    raw[rowOut] = 0; // Filter type 0 (None)
    const srcStart = y * stride;
    rgba.copy(raw, rowOut + 1, srcStart, srcStart + stride);
  }

  const compressed = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([
    signature,
    makePngChunk('IHDR', ihdr),
    makePngChunk('IDAT', compressed),
    makePngChunk('IEND', Buffer.alloc(0)),
  ]);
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

function decodeRgbaPng(buf) {
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  for (let i = 0; i < 8; i++) {
    if (buf[i] !== sig[i]) throw new Error('Invalid PNG signature');
  }

  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  const idatParts = [];

  let offset = 8;
  while (offset < buf.length) {
    const len = buf.readUInt32BE(offset);
    const type = buf.toString('ascii', offset + 4, offset + 8);
    const data = buf.subarray(offset + 8, offset + 8 + len);
    offset += 12 + len;

    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
    } else if (type === 'IDAT') {
      idatParts.push(data);
    } else if (type === 'IEND') {
      break;
    }
  }

  if (bitDepth !== 8 || (colorType !== 6 && colorType !== 2)) {
    throw new Error(`Unsupported PNG format bitDepth=${bitDepth} colorType=${colorType}`);
  }

  const bpp = colorType === 6 ? 4 : 3;
  const stride = width * bpp;
  const inflated = zlib.inflateSync(Buffer.concat(idatParts));
  const recon = Buffer.alloc(height * stride);

  for (let y = 0; y < height; y++) {
    const filter = inflated[y * (stride + 1)];
    const inRow = y * (stride + 1) + 1;
    const outRow = y * stride;
    const prevRow = (y - 1) * stride;

    for (let x = 0; x < stride; x++) {
      const rawByte = inflated[inRow + x];
      const a = x >= bpp ? recon[outRow + x - bpp] : 0;
      const b = y > 0 ? recon[prevRow + x] : 0;
      const c = (x >= bpp && y > 0) ? recon[prevRow + x - bpp] : 0;

      let val = rawByte;
      if (filter === 1) val = (rawByte + a) & 0xff;
      else if (filter === 2) val = (rawByte + b) & 0xff;
      else if (filter === 3) val = (rawByte + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) val = (rawByte + paethPredictor(a, b, c)) & 0xff;
      recon[outRow + x] = val;
    }
  }

  if (colorType === 6) {
    return { width, height, data: recon };
  }

  const rgba = Buffer.alloc(width * height * 4);
  for (let i = 0, j = 0; i < recon.length; i += 3, j += 4) {
    rgba[j] = recon[i];
    rgba[j + 1] = recon[i + 1];
    rgba[j + 2] = recon[i + 2];
    rgba[j + 3] = 255;
  }
  return { width, height, data: rgba };
}

// -------------------- 8x11 OpenPets v2 Sprite Sheet Baker --------------------

const ROW_SPECS = [
  { row: 0, id: 'idle', frames: 6 },
  { row: 1, id: 'running-right', frames: 8 },
  { row: 2, id: 'running-left', frames: 8 },
  { row: 3, id: 'waving', frames: 4 },
  { row: 4, id: 'jumping', frames: 5 },
  { row: 5, id: 'failed', frames: 8 },
  { row: 6, id: 'waiting', frames: 6 },
  { row: 7, id: 'running', frames: 6 },
  { row: 8, id: 'review', frames: 6 },
  { row: 9, id: 'look-1', frames: 8 },
  { row: 10, id: 'look-2', frames: 8 },
];

function computeCellMotion(rowId, frameIdx, frameCount) {
  const phase = (frameIdx / frameCount) * Math.PI * 2;
  const m = { ox: 0, oy: 0, sx: 1, sy: 1, flipX: false, badge: null };

  switch (rowId) {
    case 'idle': {
      const b = Math.sin(phase);
      m.sx = 1 - b * 0.035;
      m.sy = 1 + b * 0.045;
      m.oy = -Math.max(0, b) * 3;
      break;
    }
    case 'running-right': {
      const hop = Math.abs(Math.sin(phase * 2));
      m.ox = Math.sin(phase) * 4;
      m.oy = -hop * 7;
      m.sy = 1 + (hop - 0.5) * 0.07;
      m.sx = 1 - (hop - 0.5) * 0.05;
      break;
    }
    case 'running-left': {
      const hop = Math.abs(Math.sin(phase * 2));
      m.flipX = true;
      m.ox = -Math.sin(phase) * 4;
      m.oy = -hop * 7;
      m.sy = 1 + (hop - 0.5) * 0.07;
      m.sx = 1 - (hop - 0.5) * 0.05;
      break;
    }
    case 'waving': {
      const sway = Math.sin(phase);
      m.ox = sway * 3.5;
      m.oy = -Math.abs(sway) * 4;
      break;
    }
    case 'jumping': {
      const presets = [
        { oy: 4, sx: 1.1, sy: 0.88 },
        { oy: -8, sx: 0.94, sy: 1.07 },
        { oy: -13, sx: 0.96, sy: 1.05 },
        { oy: -7, sx: 0.95, sy: 1.06 },
        { oy: 3, sx: 1.08, sy: 0.91 },
      ];
      const p = presets[frameIdx % presets.length];
      m.oy = p.oy;
      m.sx = p.sx;
      m.sy = p.sy;
      if (frameIdx >= 1 && frameIdx <= 3) m.badge = 'star';
      break;
    }
    case 'failed': {
      const shake = (frameIdx % 2 === 0 ? 1 : -1) * (1 - frameIdx / 11);
      m.ox = shake * 5;
      m.sy = 0.95;
      m.sx = 1.03;
      break;
    }
    case 'waiting': {
      const nod = Math.sin(phase);
      m.oy = nod * 2.5 + 2;
      m.sy = 0.97 - nod * 0.02;
      m.sx = 1.02 + nod * 0.02;
      m.badge = 'sleep';
      break;
    }
    case 'running': {
      const pulse = Math.abs(Math.sin(phase * 2));
      m.oy = -pulse * 6.5;
      m.ox = Math.sin(phase) * 2.5;
      m.sy = 1 + (pulse - 0.4) * 0.08;
      m.sx = 1 - (pulse - 0.4) * 0.06;
      m.badge = 'spark';
      break;
    }
    case 'review': {
      m.ox = Math.sin(phase) * 4;
      break;
    }
    case 'look-1':
    case 'look-2': {
      const idx16 = (rowId === 'look-1' ? 0 : 8) + (frameIdx % 8);
      const ang = (idx16 * 22.5 * Math.PI) / 180;
      m.ox = Math.cos(ang) * 3.5;
      m.oy = Math.sin(ang) * 2.5;
      break;
    }
  }
  return m;
}

function stampPixelDot(out, sheetW, sheetH, x, y, r, g, b, a = 255) {
  if (x < 0 || y < 0 || x >= sheetW || y >= sheetH) return;
  const idx = (y * sheetW + x) * 4;
  out[idx] = r;
  out[idx + 1] = g;
  out[idx + 2] = b;
  out[idx + 3] = a;
}

function drawCellBadge(out, sheetW, sheetH, cellX, cellY, kind, frameIdx) {
  const bx = cellX + CELL_W - 16;
  const by = cellY + 14 - (frameIdx % 2) * 2;
  if (kind === 'star') {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        if (Math.abs(dx) + Math.abs(dy) <= 4) {
          stampPixelDot(out, sheetW, sheetH, bx + dx, by + dy, 251, 191, 36);
        }
      }
    }
  } else if (kind === 'spark') {
    const col = frameIdx % 2 === 0 ? [56, 189, 248] : [52, 211, 153];
    for (let d = -3; d <= 3; d++) {
      stampPixelDot(out, sheetW, sheetH, bx + d, by, col[0], col[1], col[2]);
      stampPixelDot(out, sheetW, sheetH, bx, by + d, col[0], col[1], col[2]);
    }
  } else if (kind === 'sleep') {
    for (let dx = -2; dx <= 2; dx++) {
      stampPixelDot(out, sheetW, sheetH, bx + dx, by - 2, 148, 163, 184);
      stampPixelDot(out, sheetW, sheetH, bx + dx, by + 2, 148, 163, 184);
      stampPixelDot(out, sheetW, sheetH, bx - dx, by + dx, 148, 163, 184);
    }
  }
}

function bake8x11SpriteSheet(srcPngBuf) {
  const src = decodeRgbaPng(srcPngBuf);
  const sheetW = CELL_W * SHEET_COLS;
  const sheetH = CELL_H * SHEET_ROWS;
  const out = Buffer.alloc(sheetW * sheetH * 4, 0);

  const baseSize = 78;

  for (const rowSpec of ROW_SPECS) {
    for (let col = 0; col < rowSpec.frames; col++) {
      const m = computeCellMotion(rowSpec.id, col, rowSpec.frames);
      const cellOriginX = col * CELL_W;
      const cellOriginY = rowSpec.row * CELL_H;

      const drawW = Math.max(16, Math.round(baseSize * m.sx));
      const drawH = Math.max(16, Math.round(baseSize * m.sy));
      const startX = Math.round(cellOriginX + (CELL_W - drawW) * 0.5 + m.ox);
      const startY = Math.round(cellOriginY + (CELL_H - drawH) * 0.5 + 3 + m.oy);

      for (let dy = 0; dy < drawH; dy++) {
        const py = startY + dy;
        if (py < cellOriginY || py >= cellOriginY + CELL_H) continue;
        const sy = Math.min(src.height - 1, Math.floor((dy / drawH) * src.height));

        for (let dx = 0; dx < drawW; dx++) {
          const px = startX + dx;
          if (px < cellOriginX || px >= cellOriginX + CELL_W) continue;
          const u = m.flipX ? 1 - (dx + 0.5) / drawW : (dx + 0.5) / drawW;
          const sx = Math.max(0, Math.min(src.width - 1, Math.floor(u * src.width)));

          const sIdx = (sy * src.width + sx) * 4;
          const alpha = src.data[sIdx + 3];
          if (alpha === 0) continue;

          const dIdx = (py * sheetW + px) * 4;
          out[dIdx] = src.data[sIdx];
          out[dIdx + 1] = src.data[sIdx + 1];
          out[dIdx + 2] = src.data[sIdx + 2];
          out[dIdx + 3] = alpha;
        }
      }

      if (m.badge) {
        drawCellBadge(out, sheetW, sheetH, cellOriginX, cellOriginY, m.badge, col);
      }
    }
  }

  return encodeRgbaPng(sheetW, sheetH, out);
}

// -------------------- 3D Pet Thumbnail Renderer (128x128 RGBA PNG) --------------------

function parseHexColor(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function createCanvasBuffer(size) {
  const data = Buffer.alloc(size * size * 4, 0);

  function blendPixel(x, y, r, g, b, a) {
    if (x < 0 || y < 0 || x >= size || y >= size || a <= 0) return;
    const idx = (y * size + x) * 4;
    const sa = a / 255;
    const da = data[idx + 3] / 255;
    const outA = sa + da * (1 - sa);
    if (outA <= 0) return;
    data[idx] = Math.round((r * sa + data[idx] * da * (1 - sa)) / outA);
    data[idx + 1] = Math.round((g * sa + data[idx + 1] * da * (1 - sa)) / outA);
    data[idx + 2] = Math.round((b * sa + data[idx + 2] * da * (1 - sa)) / outA);
    data[idx + 3] = Math.round(outA * 255);
  }

  function fillShadedEllipse(cx, cy, rx, ry, hex, alpha = 255, flat = false) {
    const [br, bg, bb] = parseHexColor(hex);
    const x0 = Math.max(0, Math.floor(cx - rx - 1));
    const x1 = Math.min(size - 1, Math.ceil(cx + rx + 1));
    const y0 = Math.max(0, Math.floor(cy - ry - 1));
    const y1 = Math.min(size - 1, Math.ceil(cy + ry + 1));

    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const nx = (x - cx) / rx;
        const ny = (y - cy) / ry;
        const d2 = nx * nx + ny * ny;
        if (d2 > 1.04) continue;
        const edge = d2 > 0.92 ? Math.max(0, (1.04 - d2) / 0.12) : 1;
        let light = 1;
        if (!flat) {
          const lx = nx + 0.32;
          const ly = ny + 0.35;
          const hl = Math.max(0, 1 - Math.sqrt(lx * lx + ly * ly) * 0.72);
          light = 0.74 + hl * 0.44;
        }
        const r = Math.min(255, Math.round(br * light + (light > 1.04 ? (light - 1.04) * 180 : 0)));
        const g = Math.min(255, Math.round(bg * light + (light > 1.04 ? (light - 1.04) * 180 : 0)));
        const b = Math.min(255, Math.round(bb * light + (light > 1.04 ? (light - 1.04) * 180 : 0)));
        blendPixel(x, y, r, g, b, Math.round(alpha * edge));
      }
    }
  }

  function fillRoundedBox(cx, cy, w, h, radius, hex) {
    const [br, bg, bb] = parseHexColor(hex);
    const hw = w * 0.5;
    const hh = h * 0.5;
    const x0 = Math.max(0, Math.floor(cx - hw - 1));
    const x1 = Math.min(size - 1, Math.ceil(cx + hw + 1));
    const y0 = Math.max(0, Math.floor(cy - hh - 1));
    const y1 = Math.min(size - 1, Math.ceil(cy + hh + 1));

    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const qx = Math.abs(x - cx) - (hw - radius);
        const qy = Math.abs(y - cy) - (hh - radius);
        const dist = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - radius;
        if (dist > 0.8) continue;
        const edge = dist > -0.8 ? (0.8 - dist) / 1.6 : 1;
        // Top & left bevel highlight for crisp 3D voxel look
        const ny = (y - cy) / hh;
        const nx = (x - cx) / hw;
        const shade = 0.94 - ny * 0.14 - nx * 0.06;
        blendPixel(
          x,
          y,
          Math.min(255, Math.round(br * shade)),
          Math.min(255, Math.round(bg * shade)),
          Math.min(255, Math.round(bb * shade)),
          Math.round(255 * edge)
        );
      }
    }
  }

  return { data, fillShadedEllipse, fillRoundedBox };
}

function renderTrue3dThumbnailPng(petId) {
  const S = 128;
  const c = createCanvasBuffer(S);
  // Subtle contact shadow
  c.fillShadedEllipse(64, 108, 36, 8, '#0f172a', 75, true);

  if (petId === 'clay-slime-3d') {
    c.fillShadedEllipse(64, 72, 42, 33, '#3dd9ad');
    c.fillShadedEllipse(52, 42, 10, 9, '#f8fafc');
    c.fillShadedEllipse(76, 42, 10, 9, '#f8fafc');
    c.fillShadedEllipse(64, 38, 13, 11, '#ffffff');
    c.fillShadedEllipse(49, 70, 5.5, 6.5, '#171a26', 255, true);
    c.fillShadedEllipse(79, 70, 5.5, 6.5, '#171a26', 255, true);
    c.fillShadedEllipse(47, 68, 2, 2, '#ffffff', 255, true);
    c.fillShadedEllipse(77, 68, 2, 2, '#ffffff', 255, true);
    c.fillShadedEllipse(39, 78, 6.5, 3.8, '#fa8aa3', 210, true);
    c.fillShadedEllipse(89, 78, 6.5, 3.8, '#fa8aa3', 210, true);
    c.fillRoundedBox(104, 36, 13, 13, 3, '#fbbf24');
  } else if (petId === 'voxel-shiba-3d') {
    c.fillRoundedBox(46, 32, 14, 18, 4, '#f59e33');
    c.fillRoundedBox(82, 32, 14, 18, 4, '#f59e33');
    c.fillRoundedBox(64, 84, 38, 30, 7, '#f59e33');
    c.fillRoundedBox(64, 87, 24, 20, 5, '#fdf5e3');
    c.fillRoundedBox(64, 71, 42, 7, 3, '#eb3d3d');
    c.fillRoundedBox(64, 51, 48, 38, 8, '#f59e33');
    c.fillRoundedBox(64, 59, 38, 17, 5, '#fdf5e3');
    c.fillRoundedBox(51, 49, 7, 8, 2, '#1c1c26');
    c.fillRoundedBox(77, 49, 7, 8, 2, '#1c1c26');
    c.fillRoundedBox(64, 56, 8, 5, 2, '#1c1c26');
  } else if (petId === 'clay-capy-3d') {
    c.fillShadedEllipse(64, 82, 38, 27, '#9e704d');
    c.fillShadedEllipse(47, 37, 7, 8, '#704d36');
    c.fillShadedEllipse(81, 37, 7, 8, '#704d36');
    c.fillShadedEllipse(64, 54, 29, 25, '#9e704d');
    c.fillRoundedBox(64, 58, 28, 20, 8, '#704d36');
    c.fillRoundedBox(49, 49, 8, 3, 1, '#1c1714');
    c.fillRoundedBox(79, 49, 8, 3, 1, '#1c1714');
    c.fillShadedEllipse(64, 27, 10, 9, '#fa941f');
    c.fillShadedEllipse(69, 18, 5, 2.5, '#38bd5c');
  } else if (petId === 'voxel-cat-3d') {
    c.fillRoundedBox(46, 31, 13, 18, 3, '#21293b');
    c.fillRoundedBox(82, 31, 13, 18, 3, '#21293b');
    c.fillRoundedBox(46, 33, 7, 10, 2, '#fa94ad');
    c.fillRoundedBox(82, 33, 7, 10, 2, '#fa94ad');
    c.fillRoundedBox(92, 78, 9, 26, 4, '#21293b');
    c.fillRoundedBox(64, 84, 36, 30, 7, '#21293b');
    c.fillRoundedBox(64, 84, 18, 11, 3, '#38bdf8');
    c.fillRoundedBox(64, 52, 46, 36, 8, '#21293b');
    c.fillRoundedBox(51, 51, 9, 9, 2, '#33e09e');
    c.fillRoundedBox(77, 51, 9, 9, 2, '#33e09e');
    c.fillRoundedBox(64, 58, 6, 4, 2, '#fa94ad');
  } else if (petId === 'clay-bunny-3d') {
    c.fillShadedEllipse(36, 58, 8, 20, '#fcf5f7');
    c.fillShadedEllipse(92, 58, 8, 20, '#fcf5f7');
    c.fillShadedEllipse(36, 59, 4.5, 13, '#fa8fad');
    c.fillShadedEllipse(92, 59, 4.5, 13, '#fa8fad');
    c.fillShadedEllipse(64, 84, 31, 26, '#fcf5f7');
    c.fillShadedEllipse(64, 52, 29, 25, '#fcf5f7');
    c.fillShadedEllipse(52, 51, 4.8, 5.5, '#191926', 255, true);
    c.fillShadedEllipse(76, 51, 4.8, 5.5, '#191926', 255, true);
    c.fillShadedEllipse(44, 58, 5.5, 3.2, '#fa8fad', 210, true);
    c.fillShadedEllipse(84, 58, 5.5, 3.2, '#fa8fad', 210, true);
    c.fillShadedEllipse(64, 86, 6, 12, '#fa7524');
    c.fillShadedEllipse(65, 74, 5, 4, '#3dc761');
  } else {
    // voxel-dragon-3d
    c.fillRoundedBox(33, 74, 18, 16, 4, '#dbf7e8');
    c.fillRoundedBox(95, 74, 18, 16, 4, '#dbf7e8');
    c.fillRoundedBox(50, 29, 8, 16, 3, '#fac733');
    c.fillRoundedBox(78, 29, 8, 16, 3, '#fac733');
    c.fillRoundedBox(64, 84, 38, 31, 7, '#17b885');
    c.fillRoundedBox(64, 86, 24, 21, 5, '#dbf7e8');
    c.fillRoundedBox(64, 52, 46, 36, 8, '#17b885');
    c.fillRoundedBox(64, 60, 30, 14, 4, '#dbf7e8');
    c.fillRoundedBox(51, 49, 7.5, 8.5, 2, '#171c29');
    c.fillRoundedBox(77, 49, 7.5, 8.5, 2, '#171c29');
  }

  return encodeRgbaPng(S, S, c.data);
}

// -------------------- Main Build Pipeline --------------------

function main() {
  const startedAt = Date.now();

  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(path.join(DIST_DIR, 'assets'), { recursive: true });
  fs.mkdirSync(path.join(DIST_DIR, 'skins'), { recursive: true });

  // 1. Copy static brand & showcase assets
  fs.copyFileSync(
    path.join(REPO_ROOT, 'plugin', 'assets', 'logo.png'),
    path.join(DIST_DIR, 'assets', 'logo.png')
  );
  fs.copyFileSync(
    path.join(REPO_ROOT, 'docs', 'assets', 'hero-showcase.png'),
    path.join(DIST_DIR, 'assets', 'hero-showcase.png')
  );

  // 2. Copy HTML, CSS, JS & .nojekyll
  fs.copyFileSync(path.join(SRC_DIR, 'index.html'), path.join(DIST_DIR, 'index.html'));
  fs.copyFileSync(path.join(SRC_DIR, 'styles.css'), path.join(DIST_DIR, 'assets', 'styles.css'));
  fs.copyFileSync(path.join(SRC_DIR, 'app.js'), path.join(DIST_DIR, 'assets', 'app.js'));
  fs.writeFileSync(path.join(DIST_DIR, '.nojekyll'), '');

  // 3. Process skins/registry.json + 54 CC0-1.0 2.5D skins + 6 True-3D pets + 6 live 8x11 sheets
  const registryPath = path.join(REPO_ROOT, 'skins', 'registry.json');
  const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
  fs.copyFileSync(registryPath, path.join(DIST_DIR, 'skins', 'registry.json'));

  const themeByRaw = new Map(THEMES.map((th) => [th.rawTheme, th.id]));
  const repSet = new Set(REPRESENTATIVE_SHEET_IDS);
  const catalogPets = [];

  // 3a. 6 True-3D Soft-Clay / Voxel pets
  for (const pet3d of TRUE_3D_PETS) {
    const outSkinDir = path.join(DIST_DIR, 'skins', pet3d.id);
    fs.mkdirSync(outSkinDir, { recursive: true });
    const thumbBuf = renderTrue3dThumbnailPng(pet3d.id);
    fs.writeFileSync(path.join(outSkinDir, 'preview.png'), thumbBuf);

    catalogPets.push({
      id: pet3d.id,
      is3D: true,
      hasSheet: false,
      renderMode: pet3d.renderMode,
      themeId: pet3d.themeId,
      license: pet3d.license,
      name: pet3d.name,
      previewUrl: `./skins/${pet3d.id}/preview.png`,
      sheetUrl: null,
    });
  }

  // 3b. 54 Built-in CC0-1.0 2.5D skins + 6 representative 8x11 sprite sheets
  let bakedSheetCount = 0;
  for (const skin of registry.skins) {
    const srcSkinDir = path.join(REPO_ROOT, 'skins', skin.id);
    const outSkinDir = path.join(DIST_DIR, 'skins', skin.id);
    fs.mkdirSync(outSkinDir, { recursive: true });

    const previewCandidate = path.join(srcSkinDir, 'preview.png');
    const defaultCandidate = path.join(REPO_ROOT, skin.previewImage || `skins/${skin.id}/default.png`);
    const resolvedPreviewSrc = fs.existsSync(previewCandidate) ? previewCandidate : defaultCandidate;

    if (!fs.existsSync(resolvedPreviewSrc)) {
      throw new Error(`Missing skin image for ${skin.id}: ${resolvedPreviewSrc}`);
    }
    fs.copyFileSync(resolvedPreviewSrc, path.join(outSkinDir, 'preview.png'));

    const hasSheet = repSet.has(skin.id);
    let sheetUrl = null;
    if (hasSheet) {
      const existingSheet = path.join(srcSkinDir, 'sheet.png');
      const outSheet = path.join(outSkinDir, 'sheet.png');
      if (fs.existsSync(existingSheet)) {
        fs.copyFileSync(existingSheet, outSheet);
      } else {
        const rawBuf = fs.readFileSync(resolvedPreviewSrc);
        const sheetPng = bake8x11SpriteSheet(rawBuf);
        fs.writeFileSync(outSheet, sheetPng);
      }
      sheetUrl = `./skins/${skin.id}/sheet.png`;
      bakedSheetCount++;
    }

    const tr = SKIN_TRANSLATIONS[skin.id] || {};
    const themeId = themeByRaw.get(skin.theme) || 'elemental-pixel';

    catalogPets.push({
      id: skin.id,
      is3D: false,
      hasSheet,
      renderMode: skin.renderMode || 'smooth',
      themeId,
      license: skin.license || 'CC0-1.0',
      name: {
        'zh-CN': skin.displayName,
        en: tr.en || skin.id,
        ja: tr.ja || skin.displayName,
      },
      previewUrl: `./skins/${skin.id}/preview.png`,
      sheetUrl,
    });
  }

  // 4. Emit catalog.js for zero-waterfall client boot
  const payload = {
    locales: LOCALES,
    themes: THEMES,
    representativeSheetIds: REPRESENTATIVE_SHEET_IDS,
    sheetSpec: {
      cellWidth: CELL_W,
      cellHeight: CELL_H,
      cols: SHEET_COLS,
      rows: SHEET_ROWS,
    },
    pets: catalogPets,
  };

  const catalogJs = `window.PETPET_SITE_DATA = ${JSON.stringify(payload)};\n`;
  fs.writeFileSync(path.join(DIST_DIR, 'assets', 'catalog.js'), catalogJs, 'utf8');

  const elapsed = Date.now() - startedAt;
  console.log(
    `[petpet-site] Built site/dist in ${elapsed}ms (${catalogPets.length} pets across ${THEMES.length} themes, ${bakedSheetCount} live 8x11 sprite sheets).`
  );
}

main();
