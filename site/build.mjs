#!/usr/bin/env node
/**
 * PetPet Website — Zero-Dependency Multi-Locale SSG Bundler, 8x11 (1536x2288) OpenPets Sprite Baker & SEO Generator
 * Pre-renders site/dist/index.html (en), site/dist/zh/index.html (zh-CN), and site/dist/ja/index.html (ja),
 * plus sitemap.xml, robots.txt, llms.txt, 60 pet previews, and 6 full-resolution 1536x2288 (192x208 cell) sprite sheets.
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { LOCALES } from './src/locales.mjs';
import {
  REPRESENTATIVE_SHEET_IDS,
  SKIN_TRANSLATIONS,
  TAG_LABELS,
  THEMES,
  TRUE_3D_PETS,
} from './src/pets-data.mjs';

const __filename = fileURLToPath(import.meta.url);
const SITE_DIR = path.dirname(__filename);
const REPO_ROOT = path.resolve(SITE_DIR, '..');
const SRC_DIR = path.join(SITE_DIR, 'src');
const DIST_DIR = path.join(SITE_DIR, 'dist');

const SITE_BASE_URL = 'https://jimmypeng-ai.github.io/agy-petpet';
const OG_IMAGE_URL = `${SITE_BASE_URL}/assets/hero-showcase.png`;

// Genuine OpenPets v2 cell specification: 8 cols x 11 rows of 192x208 cells = 1536x2288 RGBA PNG
const CELL_W = 192;
const CELL_H = 208;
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

function encodeRgbaPng(width, height, rgba, compressionLevel = 4) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowOut = y * (stride + 1);
    raw[rowOut] = 0;
    const srcStart = y * stride;
    rgba.copy(raw, rowOut + 1, srcStart, srcStart + stride);
  }

  const compressed = zlib.deflateSync(raw, { level: compressionLevel });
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

// -------------------- 8x11 (1536x2288, 192x208 Cell) OpenPets v2 Sprite Sheet Baker --------------------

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
      m.oy = -Math.max(0, b) * 6;
      break;
    }
    case 'running-right': {
      const hop = Math.abs(Math.sin(phase * 2));
      m.ox = Math.sin(phase) * 8;
      m.oy = -hop * 14;
      m.sy = 1 + (hop - 0.5) * 0.07;
      m.sx = 1 - (hop - 0.5) * 0.05;
      break;
    }
    case 'running-left': {
      const hop = Math.abs(Math.sin(phase * 2));
      m.flipX = true;
      m.ox = -Math.sin(phase) * 8;
      m.oy = -hop * 14;
      m.sy = 1 + (hop - 0.5) * 0.07;
      m.sx = 1 - (hop - 0.5) * 0.05;
      break;
    }
    case 'waving': {
      const sway = Math.sin(phase);
      m.ox = sway * 7;
      m.oy = -Math.abs(sway) * 8;
      break;
    }
    case 'jumping': {
      const presets = [
        { oy: 8, sx: 1.1, sy: 0.88 },
        { oy: -16, sx: 0.94, sy: 1.07 },
        { oy: -26, sx: 0.96, sy: 1.05 },
        { oy: -14, sx: 0.95, sy: 1.06 },
        { oy: 6, sx: 1.08, sy: 0.91 },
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
      m.ox = shake * 10;
      m.sy = 0.95;
      m.sx = 1.03;
      break;
    }
    case 'waiting': {
      const nod = Math.sin(phase);
      m.oy = nod * 5 + 4;
      m.sy = 0.97 - nod * 0.02;
      m.sx = 1.02 + nod * 0.02;
      m.badge = 'sleep';
      break;
    }
    case 'running': {
      const pulse = Math.abs(Math.sin(phase * 2));
      m.oy = -pulse * 13;
      m.ox = Math.sin(phase) * 5;
      m.sy = 1 + (pulse - 0.4) * 0.08;
      m.sx = 1 - (pulse - 0.4) * 0.06;
      m.badge = 'spark';
      break;
    }
    case 'review': {
      m.ox = Math.sin(phase) * 8;
      break;
    }
    case 'look-1':
    case 'look-2': {
      const idx16 = (rowId === 'look-1' ? 0 : 8) + (frameIdx % 8);
      const ang = (idx16 * 22.5 * Math.PI) / 180;
      m.ox = Math.cos(ang) * 7;
      m.oy = Math.sin(ang) * 5;
      break;
    }
  }
  return m;
}

function stampBlockDot(out, sheetW, sheetH, x, y, r, g, b, scale = 2) {
  for (let sy = 0; sy < scale; sy++) {
    for (let sx = 0; sx < scale; sx++) {
      const px = x + sx;
      const py = y + sy;
      if (px < 0 || py < 0 || px >= sheetW || py >= sheetH) continue;
      const idx = (py * sheetW + px) * 4;
      out[idx] = r;
      out[idx + 1] = g;
      out[idx + 2] = b;
      out[idx + 3] = 255;
    }
  }
}

function drawCellBadge(out, sheetW, sheetH, cellX, cellY, kind, frameIdx) {
  const bx = cellX + CELL_W - 30;
  const by = cellY + 28 - (frameIdx % 2) * 4;
  if (kind === 'star') {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        if (Math.abs(dx) + Math.abs(dy) <= 4) {
          stampBlockDot(out, sheetW, sheetH, bx + dx * 2, by + dy * 2, 199, 106, 4, 2);
        }
      }
    }
  } else if (kind === 'spark') {
    const col = frameIdx % 2 === 0 ? [199, 106, 4] : [22, 163, 74];
    for (let d = -3; d <= 3; d++) {
      stampBlockDot(out, sheetW, sheetH, bx + d * 2, by, col[0], col[1], col[2], 2);
      stampBlockDot(out, sheetW, sheetH, bx, by + d * 2, col[0], col[1], col[2], 2);
    }
  } else if (kind === 'sleep') {
    for (let dx = -2; dx <= 2; dx++) {
      stampBlockDot(out, sheetW, sheetH, bx + dx * 2, by - 4, 110, 104, 93, 2);
      stampBlockDot(out, sheetW, sheetH, bx + dx * 2, by + 4, 110, 104, 93, 2);
      stampBlockDot(out, sheetW, sheetH, bx - dx * 2, by + dx * 2, 110, 104, 93, 2);
    }
  }
}

function bake8x11SpriteSheet(srcPngBuf) {
  const src = decodeRgbaPng(srcPngBuf);
  const sheetW = CELL_W * SHEET_COLS; // 1536
  const sheetH = CELL_H * SHEET_ROWS; // 2288
  const out = Buffer.alloc(sheetW * sheetH * 4, 0);

  const baseSize = 166;

  for (const rowSpec of ROW_SPECS) {
    for (let col = 0; col < rowSpec.frames; col++) {
      const m = computeCellMotion(rowSpec.id, col, rowSpec.frames);
      const cellOriginX = col * CELL_W;
      const cellOriginY = rowSpec.row * CELL_H;

      const drawW = Math.max(32, Math.round(baseSize * m.sx));
      const drawH = Math.max(32, Math.round(baseSize * m.sy));
      const startX = Math.round(cellOriginX + (CELL_W - drawW) * 0.5 + m.ox);
      const startY = Math.round(cellOriginY + (CELL_H - drawH) * 0.5 + 8 + m.oy);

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

  return encodeRgbaPng(sheetW, sheetH, out, 3);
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
  c.fillShadedEllipse(64, 108, 36, 8, '#16130e', 55, true);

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

  return encodeRgbaPng(S, S, c.data, 6);
}

// -------------------- Build-Time Multi-Locale SSG Pre-Renderer --------------------

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getDictStr(locale, keyPath) {
  const dict = LOCALES[locale] || LOCALES.en;
  let cur = dict;
  for (const part of keyPath.split('.')) {
    if (cur == null) return '';
    cur = cur[part];
  }
  return typeof cur === 'string' ? cur : '';
}

function renderFilterButtonsHtml(locale, pets) {
  const counts = new Map();
  for (const p of pets) {
    counts.set(p.themeId, (counts.get(p.themeId) || 0) + 1);
  }

  const parts = [];
  parts.push(
    `<button type="button" class="filterBtn" data-filter-theme="all" aria-pressed="true">` +
      `<span>${escapeHtml(getDictStr(locale, 'gallery.allFilter'))}</span>` +
      `<span class="filterCount">${pets.length}</span>` +
      `</button>`
  );

  for (const th of THEMES) {
    const label = th.shortName?.[locale] || th.shortName?.en || th.id;
    const cnt = counts.get(th.id) || 0;
    parts.push(
      `<button type="button" class="filterBtn" data-filter-theme="${escapeHtml(th.id)}" aria-pressed="false">` +
        `<span>${escapeHtml(label)}</span>` +
        `<span class="filterCount">${cnt}</span>` +
        `</button>`
    );
  }
  return parts.join('\n                ');
}

function renderPetCardsHtml(locale, assetRoot, pets) {
  const themeById = new Map(THEMES.map((t) => [t.id, t]));
  const actCursor = escapeHtml(getDictStr(locale, 'gallery.actionCursor'));
  const actInspect = escapeHtml(getDictStr(locale, 'gallery.actionInspect'));
  const actCopy = escapeHtml(getDictStr(locale, 'gallery.actionCopy'));
  const ftCursor = escapeHtml(getDictStr(locale, 'gallery.footerCursor'));
  const ftInspect = escapeHtml(getDictStr(locale, 'gallery.footerInspect'));
  const ftCopy = escapeHtml(getDictStr(locale, 'gallery.footerCopy'));

  return pets
    .map((pet) => {
      const name = escapeHtml(pet.name[locale] || pet.name.en);
      const desc = escapeHtml(pet.desc[locale] || pet.desc.en);
      const th = themeById.get(pet.themeId);
      const thName = escapeHtml(th?.name?.[locale] || th?.name?.en || pet.themeId);
      const imgSrc = `${assetRoot}${pet.previewUrl.slice(1)}`;
      const pixClass = pet.renderMode === 'pixel' ? ' pixelated' : '';
      const badgeKey = pet.is3D ? 'true3d' : pet.hasSheet ? 'sheet' : 'simple';
      const formatBadge = escapeHtml(TAG_LABELS.formatBadge[badgeKey]?.[locale] || TAG_LABELS.formatBadge[badgeKey].en);
      const renderTag = escapeHtml(TAG_LABELS.renderMode[pet.renderMode]?.[locale] || pet.renderMode);
      const locoTag = escapeHtml(TAG_LABELS.locomotion[pet.locomotion]?.[locale] || pet.locomotion);

      return `<article class="petCard" data-pet-id="${escapeHtml(pet.id)}" data-theme-id="${escapeHtml(pet.themeId)}">
              <div class="petCardPreview checkerStage">
                <img class="petSpriteImg${pixClass}" src="${escapeHtml(imgSrc)}" alt="${name}" width="96" height="96" loading="lazy">
                <div class="cardQuickActions">
                  <button type="button" class="cardQuickBtn" data-card-action="cursor" aria-pressed="false" aria-label="${actCursor}" title="${actCursor}">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M4 4l6.8 16 2.5-6.2L19.5 11.3 4 4z"></path>
                    </svg>
                  </button>
                  <button type="button" class="cardQuickBtn" data-card-action="inspect" aria-label="${actInspect}" title="${actInspect}">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <polygon points="5 3 19 12 5 21 5 3"></polygon>
                    </svg>
                  </button>
                  <button type="button" class="cardQuickBtn" data-card-action="copy" aria-label="${actCopy}" title="${actCopy}">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <rect x="9" y="9" width="13" height="13" rx="2"></rect>
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                    </svg>
                  </button>
                </div>
              </div>
              <div class="petCardBody">
                <div class="petTitleRow">
                  <h2>${name}</h2>
                  <span class="petFormatCode">${formatBadge}</span>
                </div>
                <p class="petAttribution">
                  <button type="button" class="petThemeJump" data-filter-theme="${escapeHtml(pet.themeId)}">${thName}</button>
                  <span>· ${escapeHtml(pet.license)}</span>
                </p>
                <p class="petDesc">${desc}</p>
                <div class="petTags">
                  <span class="tagPill">${renderTag}</span>
                  <span class="tagPill">${locoTag}</span>
                </div>
              </div>
              <div class="petCardFooter">
                <button type="button" class="ghostAction" data-card-action="cursor">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M4 4l6.8 16 2.5-6.2L19.5 11.3 4 4z"></path>
                  </svg>
                  <span>${ftCursor}</span>
                </button>
                <button type="button" class="ghostAction" data-card-action="inspect">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <polygon points="5 3 19 12 5 21 5 3"></polygon>
                  </svg>
                  <span>${ftInspect}</span>
                </button>
                <button type="button" class="ghostAction" data-card-action="copy">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M7 17L17 7"></path>
                    <polyline points="8 7 17 7 17 16"></polyline>
                  </svg>
                  <span>${ftCopy}</span>
                </button>
              </div>
            </article>`;
    })
    .join('\n            ');
}

function renderSpotlightsHtml(locale, assetRoot, pets) {
  const petById = new Map(pets.map((p) => [p.id, p]));
  const cards = [
    {
      idx: 1,
      mono: '3D',
      samples: ['voxel-shiba-3d', 'clay-slime-3d', 'voxel-dragon-3d'],
    },
    {
      idx: 2,
      mono: 'PX',
      samples: ['ember-sprite', 'tamago-chick', 'volt-bun'],
    },
    {
      idx: 3,
      mono: '2D',
      samples: ['capy-zen', 'astro-bear', 'wool-lamb'],
    },
  ];

  return cards
    .map((c) => {
      const n = c.idx;
      const kicker = escapeHtml(getDictStr(locale, `creators.spot${n}Kicker`));
      const title = escapeHtml(getDictStr(locale, `creators.spot${n}Title`));
      const m1L = escapeHtml(getDictStr(locale, `creators.spot${n}M1Label`));
      const m1V = escapeHtml(getDictStr(locale, `creators.spot${n}M1Val`));
      const m2L = escapeHtml(getDictStr(locale, `creators.spot${n}M2Label`));
      const m2V = escapeHtml(getDictStr(locale, `creators.spot${n}M2Val`));
      const m3L = escapeHtml(getDictStr(locale, `creators.spot${n}M3Label`));
      const m3V = escapeHtml(getDictStr(locale, `creators.spot${n}M3Val`));

      const tilesHtml = c.samples
        .map((sid) => {
          const pet = petById.get(sid);
          const pName = escapeHtml(pet?.name?.[locale] || pet?.name?.en || sid);
          const src = `${assetRoot}/skins/${sid}/preview.png`;
          const pix = pet?.renderMode === 'pixel' ? ' class="pixelated"' : '';
          return `<button type="button" class="spotlightTile checkerStage" data-load-tester="${escapeHtml(sid)}" aria-label="${pName}" title="${pName}">
                  <img${pix} src="${escapeHtml(src)}" alt="${pName}" width="84" height="84" loading="lazy">
                </button>`;
        })
        .join('\n                ');

      return `<article class="creatorFeatureCard">
              <div>
                <p class="kicker">${kicker}</p>
                <div class="spotlightHead">
                  <span class="monogramBox">${c.mono}</span>
                  <h2 class="spotlightTitle">${title}</h2>
                </div>
              </div>
              <div class="spotlightTiles">
                ${tilesHtml}
              </div>
              <div class="metricStrip">
                <div class="metricCell">
                  <span class="metricLabel">${m1L}</span>
                  <span class="metricVal">${m1V}</span>
                </div>
                <div class="metricCell">
                  <span class="metricLabel">${m2L}</span>
                  <span class="metricVal">${m2V}</span>
                </div>
                <div class="metricCell">
                  <span class="metricLabel">${m3L}</span>
                  <span class="metricVal">${m3V}</span>
                </div>
              </div>
            </article>`;
    })
    .join('\n            ');
}

function renderCollectionRanksHtml(locale, assetRoot, pets) {
  const petById = new Map(pets.map((p) => [p.id, p]));
  const counts = new Map();
  for (const p of pets) {
    counts.set(p.themeId, (counts.get(p.themeId) || 0) + 1);
  }

  const lblPets = escapeHtml(getDictStr(locale, 'creators.ranks.colPets'));
  const lblRender = escapeHtml(getDictStr(locale, 'creators.ranks.colRender'));
  const lblLicense = escapeHtml(getDictStr(locale, 'creators.ranks.colLicense'));
  const lblView = escapeHtml(getDictStr(locale, 'creators.ranks.viewBtn'));

  return THEMES.map((th, idx) => {
    const rankNum = String(idx + 1).padStart(2, '0');
    const title = escapeHtml(th.name[locale] || th.name.en);
    const cnt = counts.get(th.id) || 6;
    const renderText = typeof th.renderLabel === 'object'
      ? (th.renderLabel[locale] || th.renderLabel.en)
      : th.renderLabel;

    const thumbs = th.sampleIds
      .map((sid) => {
        const p = petById.get(sid);
        const pName = escapeHtml(p?.name?.[locale] || sid);
        const pix = p?.renderMode === 'pixel' ? ' class="pixelated"' : '';
        return `<span class="rankThumbTile checkerStage"><img${pix} src="${escapeHtml(`${assetRoot}/skins/${sid}/preview.png`)}" alt="${pName}" width="44" height="44" loading="lazy"></span>`;
      })
      .join('');

    return `<div class="creatorRankRow">
                <div class="rankIdentity">
                  <span class="rankNumBadge">${rankNum}</span>
                  <span class="rankMonogram">${escapeHtml(th.code)}</span>
                  <h3 class="rankTitle">${title}</h3>
                </div>
                <div class="rankThumbs">${thumbs}</div>
                <div class="rankMetrics">
                  <div class="metricCell">
                    <span class="metricLabel">${lblPets}</span>
                    <span class="metricVal">${cnt}</span>
                  </div>
                  <div class="metricCell">
                    <span class="metricLabel">${lblRender}</span>
                    <span class="metricVal">${escapeHtml(renderText)}</span>
                  </div>
                  <div class="metricCell">
                    <span class="metricLabel">${lblLicense}</span>
                    <span class="metricVal">${escapeHtml(th.licenseLabel)}</span>
                  </div>
                </div>
                <button type="button" class="btnOutline" data-filter-theme="${escapeHtml(th.id)}">
                  <span>${lblView}</span>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <line x1="5" y1="12" x2="19" y2="12"></line>
                    <polyline points="12 5 19 12 12 19"></polyline>
                  </svg>
                </button>
              </div>`;
  }).join('\n              ');
}

function applyStaticI18nToHtml(rawHtml, locale) {
  let out = rawHtml;

  // 1. Replace inner text of tags carrying data-i18n="key" (elements with plain text content)
  out = out.replace(
    /(<([a-zA-Z0-9]+)\b[^>]*\bdata-i18n="([^"]+)"[^>]*>)([^<]*)(<\/\2>)/g,
    (full, openTag, tagName, key, _oldText, closeTag) => {
      const translated = getDictStr(locale, key);
      if (!translated) return full;
      return `${openTag}${escapeHtml(translated)}${closeTag}`;
    }
  );

  // 2. Replace placeholder="..." on tags carrying data-i18n-placeholder="key"
  out = out.replace(
    /<([a-zA-Z0-9]+)\b([^>]*\bdata-i18n-placeholder="([^"]+)"[^>]*)>/g,
    (full, tag, attrs, key) => {
      const translated = getDictStr(locale, key);
      if (!translated) return full;
      const cleanVal = escapeHtml(translated);
      if (/\splaceholder="[^"]*"/.test(attrs)) {
        return `<${tag}${attrs.replace(/(\s)placeholder="[^"]*"/, `$1placeholder="${cleanVal}"`)}>`;
      }
      return `<${tag}${attrs} placeholder="${cleanVal}">`;
    }
  );

  // 3. Replace aria-label="..." on tags carrying data-i18n-aria="key"
  out = out.replace(
    /<([a-zA-Z0-9]+)\b([^>]*\bdata-i18n-aria="([^"]+)"[^>]*)>/g,
    (full, tag, attrs, key) => {
      const translated = getDictStr(locale, key);
      if (!translated) return full;
      const cleanVal = escapeHtml(translated);
      if (/\saria-label="[^"]*"/.test(attrs)) {
        return `<${tag}${attrs.replace(/(\s)aria-label="[^"]*"/, `$1aria-label="${cleanVal}"`)}>`;
      }
      return `<${tag}${attrs} aria-label="${cleanVal}">`;
    }
  );

  // 4. Replace data-tooltip="..." on tags carrying data-i18n-tooltip="key"
  out = out.replace(
    /<([a-zA-Z0-9]+)\b([^>]*\bdata-i18n-tooltip="([^"]+)"[^>]*)>/g,
    (full, tag, attrs, key) => {
      const translated = getDictStr(locale, key);
      if (!translated) return full;
      const cleanVal = escapeHtml(translated);
      if (/\sdata-tooltip="[^"]*"/.test(attrs)) {
        return `<${tag}${attrs.replace(/(\s)data-tooltip="[^"]*"/, `$1data-tooltip="${cleanVal}"`)}>`;
      }
      return `<${tag}${attrs} data-tooltip="${cleanVal}">`;
    }
  );

  // 5. Localize capsule default prompt value & tester default sample name
  const capPrompt = escapeHtml(getDictStr(locale, 'installPage.capsulePromptDefault'));
  out = out.replace(
    /(id="capsule-prompt-input"[^>]*\bvalue=")[^"]*(")/,
    `$1${capPrompt}$2`
  );
  const emberNames = {
    en: 'Ember Flame Sprite',
    'zh-CN': '火焰小精灵',
    ja: 'フレイム精霊',
  };
  out = out.replace(
    /(id="tester-name-input"[^>]*\bvalue=")[^"]*(")/,
    `$1${escapeHtml(emberNames[locale] || emberNames.en)}$2`
  );

  return out;
}

function buildLocaleEntrypoint(templateHtml, cfg, catalogPets) {
  const { locale, assetRoot, canonicalUrl, outPath, hrefEn, hrefZh, hrefJa, shortCode } = cfg;
  const metaTitle = getDictStr(locale, 'meta.title');
  const metaDesc = getDictStr(locale, 'meta.description');
  const ogLocale = getDictStr(locale, 'meta.ogLocale');

  const jsonLdObj = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'PetPet',
    headline: metaTitle,
    description: metaDesc,
    inLanguage: locale,
    url: canonicalUrl,
    image: OG_IMAGE_URL,
    applicationCategory: 'DeveloperApplication',
    operatingSystem: 'macOS 13+, Windows 10, Windows 11',
    license: 'https://opensource.org/licenses/MIT',
    downloadUrl: 'https://github.com/jimmypeng-ai/agy-petpet/releases/latest',
    softwareVersion: '0.2.0',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
  };

  let html = templateHtml
    .replace(/\{\{HTML_LANG\}\}/g, locale)
    .replace(/\{\{ASSET_ROOT\}\}/g, assetRoot)
    .replace(/\{\{META_TITLE\}\}/g, escapeHtml(metaTitle))
    .replace(/\{\{META_DESC\}\}/g, escapeHtml(metaDesc))
    .replace(/\{\{CANONICAL_URL\}\}/g, canonicalUrl)
    .replace(/\{\{OG_LOCALE\}\}/g, ogLocale)
    .replace(/\{\{JSON_LD\}\}/g, JSON.stringify(jsonLdObj))
    .replace(/\{\{LANG_SHORT_CODE\}\}/g, shortCode)
    .replace(/\{\{HREF_EN\}\}/g, hrefEn)
    .replace(/\{\{HREF_ZH\}\}/g, hrefZh)
    .replace(/\{\{HREF_JA\}\}/g, hrefJa)
    .replace(/\{\{CURR_EN\}\}/g, locale === 'en' ? 'true' : 'false')
    .replace(/\{\{CURR_ZH\}\}/g, locale === 'zh-CN' ? 'true' : 'false')
    .replace(/\{\{CURR_JA\}\}/g, locale === 'ja' ? 'true' : 'false')
    .replace('{{SSG_FILTER_BUTTONS}}', renderFilterButtonsHtml(locale, catalogPets))
    .replace('{{SSG_PET_CARDS}}', renderPetCardsHtml(locale, assetRoot, catalogPets))
    .replace('{{SSG_SPOTLIGHTS}}', renderSpotlightsHtml(locale, assetRoot, catalogPets))
    .replace('{{SSG_COLLECTION_RANKS}}', renderCollectionRanksHtml(locale, assetRoot, catalogPets));

  html = applyStaticI18nToHtml(html, locale);

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, html, 'utf8');
}

function writeSeoDiscoveryFiles(catalogPets) {
  const today = new Date().toISOString().slice(0, 10);
  const urls = [
    `${SITE_BASE_URL}/`,
    `${SITE_BASE_URL}/zh/`,
    `${SITE_BASE_URL}/ja/`,
  ];

  const altCluster = [
    `    <xhtml:link rel="alternate" hreflang="en" href="${SITE_BASE_URL}/"/>`,
    `    <xhtml:link rel="alternate" hreflang="zh-CN" href="${SITE_BASE_URL}/zh/"/>`,
    `    <xhtml:link rel="alternate" hreflang="ja" href="${SITE_BASE_URL}/ja/"/>`,
    `    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE_BASE_URL}/"/>`,
  ].join('\n');

  const sitemapXml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n` +
    urls
      .map(
        (loc) =>
          `  <url>\n` +
          `    <loc>${loc}</loc>\n` +
          `    <lastmod>${today}</lastmod>\n` +
          `${altCluster}\n` +
          `  </url>`
      )
      .join('\n') +
    `\n</urlset>\n`;

  fs.writeFileSync(path.join(DIST_DIR, 'sitemap.xml'), sitemapXml, 'utf8');

  const robotsTxt =
    `User-agent: *\n` +
    `Allow: /\n\n` +
    `Sitemap: ${SITE_BASE_URL}/sitemap.xml\n`;

  fs.writeFileSync(path.join(DIST_DIR, 'robots.txt'), robotsTxt, 'utf8');

  const llmsTxt =
    `# PetPet — Open Desktop Companions & Sprite Workshop for Antigravity\n\n` +
    `> Open-source native desktop companion overlay (macOS SceneKit + Windows WPF) and 60-pet royalty-free collection wired into Antigravity agent lifecycle hooks.\n\n` +
    `## Entrypoints & Locales\n` +
    `- English (Default): ${SITE_BASE_URL}/\n` +
    `- Simplified Chinese: ${SITE_BASE_URL}/zh/\n` +
    `- Japanese: ${SITE_BASE_URL}/ja/\n` +
    `- Creators & Live 8x11 Sheet Tester: ${SITE_BASE_URL}/#/creators\n` +
    `- Install & Session Capsule Setup: ${SITE_BASE_URL}/#/install\n` +
    `- Source & Releases: https://github.com/jimmypeng-ai/agy-petpet\n\n` +
    `## Quick Install\n` +
    `- Antigravity Chat Prompt: \`Install agy-petpet from https://github.com/jimmypeng-ai/agy-petpet on this computer and verify the PetPet desktop overlay is running.\`\n` +
    `- macOS 13+ (Universal arm64 + x86_64): \`bash <(curl -fsSL https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.sh)\`\n` +
    `- Windows 10/11 (x64 .NET 8 self-contained): \`irm https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.ps1 | iex\`\n\n` +
    `## Antigravity Integration\n` +
    `- MCP Server (\`petpet-studio\`): \`list_skins\`, \`select_skin\`, \`open_studio\`, plus \`hatch-pet\` skill.\n` +
    `- Local Studio & HTTP Bridge: \`http://127.0.0.1:19823/studio\` and \`POST http://127.0.0.1:19823/select-skin\`.\n\n` +
    `## Companion Asset Formats (${catalogPets.length} Built-In Pets across ${THEMES.length} Collections)\n` +
    `- OpenPets v2 Sprite Sheet: 1536x2288 RGBA PNG (8 columns x 11 rows, 192x208 px per cell, rows R0-R10).\n` +
    `- 1-Photo Procedural Pack: Single centered 512x512 RGBA PNG (~18% blank margin) + pet.json.\n` +
    `- Native True-3D Rigs: 6 articulated soft-clay and voxel rigs + macOS SceneKit .usdz drop-in support.\n`;

  fs.writeFileSync(path.join(DIST_DIR, 'llms.txt'), llmsTxt, 'utf8');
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

  // 2. Copy shared CSS, JS & .nojekyll
  fs.copyFileSync(path.join(SRC_DIR, 'styles.css'), path.join(DIST_DIR, 'assets', 'styles.css'));
  fs.copyFileSync(path.join(SRC_DIR, 'app.js'), path.join(DIST_DIR, 'assets', 'app.js'));
  fs.writeFileSync(path.join(DIST_DIR, '.nojekyll'), '');

  // 3. Process skins/registry.json + 6 True-3D rigs + 54 CC0-1.0 2.5D skins + 6 baked 1536x2288 sheets
  const registryPath = path.join(REPO_ROOT, 'skins', 'registry.json');
  const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
  fs.copyFileSync(registryPath, path.join(DIST_DIR, 'skins', 'registry.json'));

  const themeByRaw = new Map(THEMES.map((th) => [th.rawTheme, th.id]));
  const repSet = new Set(REPRESENTATIVE_SHEET_IDS);
  const catalogPets = [];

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
      locomotion: pet3d.locomotion || 'articulated',
      themeId: pet3d.themeId,
      license: pet3d.license,
      name: pet3d.name,
      desc: pet3d.desc,
      previewUrl: `./skins/${pet3d.id}/preview.png`,
      sheetUrl: null,
    });
  }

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
      locomotion: tr.locomotion || 'hop',
      themeId,
      license: skin.license || 'CC0-1.0',
      name: {
        en: tr.en || skin.id,
        'zh-CN': skin.displayName,
        ja: tr.ja || skin.displayName,
      },
      desc: {
        en: skin.description,
        'zh-CN': tr.descZh || skin.description,
        ja: tr.descJa || skin.description,
      },
      previewUrl: `./skins/${skin.id}/preview.png`,
      sheetUrl,
    });
  }

  // 4. Emit catalog.js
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

  fs.writeFileSync(
    path.join(DIST_DIR, 'assets', 'catalog.js'),
    `window.PETPET_SITE_DATA = ${JSON.stringify(payload)};\n`,
    'utf8'
  );

  // 5. Pre-render 3 SSG HTML locale entrypoints (en default, zh-CN, ja)
  const templateHtml = fs.readFileSync(path.join(SRC_DIR, 'index.html'), 'utf8');

  buildLocaleEntrypoint(
    templateHtml,
    {
      locale: 'en',
      shortCode: 'EN',
      assetRoot: '.',
      canonicalUrl: `${SITE_BASE_URL}/`,
      outPath: path.join(DIST_DIR, 'index.html'),
      hrefEn: './',
      hrefZh: './zh/',
      hrefJa: './ja/',
    },
    catalogPets
  );

  buildLocaleEntrypoint(
    templateHtml,
    {
      locale: 'zh-CN',
      shortCode: '中',
      assetRoot: '..',
      canonicalUrl: `${SITE_BASE_URL}/zh/`,
      outPath: path.join(DIST_DIR, 'zh', 'index.html'),
      hrefEn: '../',
      hrefZh: './',
      hrefJa: '../ja/',
    },
    catalogPets
  );

  buildLocaleEntrypoint(
    templateHtml,
    {
      locale: 'ja',
      shortCode: '日',
      assetRoot: '..',
      canonicalUrl: `${SITE_BASE_URL}/ja/`,
      outPath: path.join(DIST_DIR, 'ja', 'index.html'),
      hrefEn: '../',
      hrefZh: '../zh/',
      hrefJa: './',
    },
    catalogPets
  );

  // 6. Emit sitemap.xml, robots.txt, and llms.txt
  writeSeoDiscoveryFiles(catalogPets);

  const elapsed = Date.now() - startedAt;
  console.log(
    `[petpet-site] Built multi-locale SSG bundle in ${elapsed}ms: 3 HTML locales (en, zh-CN, ja), ${catalogPets.length} pets across ${THEMES.length} collections, ${bakedSheetCount} 1536x2288 (192x208) sheets, sitemap.xml, robots.txt, llms.txt.`
  );
}

main();
