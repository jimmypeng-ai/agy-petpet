import {
  applyChromaKeyToBuffer,
  applyPixelizeToBuffer,
  applyStickerOutlineToBuffer,
  computeOpaqueBoundingBox,
  enhancePhotoBuffer,
  type ChromaKeyOptions,
  type StyleEffectOptions,
} from './chroma.js';
import { computeFrameTransform, type BadgeKind, type MotionIntensity } from './motion.js';
import {
  CELL_HEIGHT,
  CELL_WIDTH,
  getRowSpec,
  getRowSpecs,
  getSheetDimensions,
  type ExpressionSlotId,
  type OpenPetsManifest,
  type PetActionRowId,
  type SimplePackManifest,
  type SpriteVersion,
} from './spec.js';
import { buildOpenPetsZip, buildSimpleSourceZip } from './zip.js';

export interface ProcessedSlotBitmap {
  canvas: HTMLCanvasElement;
  contentWidth: number;
  contentHeight: number;
}

export interface BakeConfig {
  id: string;
  displayName: string;
  description: string;
  author: string;
  license: string;
  spriteVersion: SpriteVersion;
  renderMode: 'pixel' | 'smooth';
  intensity: MotionIntensity;
  showBadges: boolean;
  /** 0.5 .. 1.15 scale inside the 192x208 safe cell. */
  scale: number;
  /** Extra vertical offset in px (negative moves up). */
  offsetY: number;
  gazeAnchor: { x: number; y: number };
}

export type SlotSources = Partial<Record<ExpressionSlotId, HTMLImageElement | HTMLCanvasElement>>;

/**
 * Loads an image from a data URL or object URL.
 */
export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = src;
  });
}

/**
 * Processes a raw user image: optional chroma-key removal, tight bounding-box crop,
 * and optional sticker outline / pixel-art conversion.
 */
export function processSourceBitmap(
  source: HTMLImageElement | HTMLCanvasElement,
  chroma: ChromaKeyOptions,
  autoTrim = true,
  styleEffect: StyleEffectOptions = {},
): ProcessedSlotBitmap {
  const srcWidth = source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width;
  const srcHeight = source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height;
  const maxDim = 512;
  const downscale = Math.min(1, maxDim / Math.max(1, srcWidth, srcHeight));
  const w = Math.max(1, Math.round(srcWidth * downscale));
  const h = Math.max(1, Math.round(srcHeight * downscale));

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const wctx = work.getContext('2d');
  if (!wctx) throw new Error('2D canvas context unavailable');
  wctx.drawImage(source, 0, 0, w, h);

  let imgData = wctx.getImageData(0, 0, w, h);
  if (chroma.enabled) {
    const keyed = applyChromaKeyToBuffer(imgData.data, w, h, chroma);
    imgData = new ImageData(new Uint8ClampedArray(keyed), w, h);
    wctx.putImageData(imgData, 0, 0);
  }

  const bbox = autoTrim ? computeOpaqueBoundingBox(imgData.data, w, h) : { x: 0, y: 0, width: w, height: h };

  const cropped = document.createElement('canvas');
  cropped.width = bbox.width;
  cropped.height = bbox.height;
  const cctx = cropped.getContext('2d');
  if (!cctx) throw new Error('2D canvas context unavailable');
  cctx.drawImage(work, bbox.x, bbox.y, bbox.width, bbox.height, 0, 0, bbox.width, bbox.height);

  if (styleEffect.enhancePhoto) {
    const rawCrop = cctx.getImageData(0, 0, bbox.width, bbox.height);
    const boosted = enhancePhotoBuffer(rawCrop.data, bbox.width, bbox.height);
    cctx.putImageData(new ImageData(new Uint8ClampedArray(boosted), bbox.width, bbox.height), 0, 0);
  }

  const effect = styleEffect.effect ?? 'none';
  if (effect === 'pixelize') {
    const croppedData = cctx.getImageData(0, 0, bbox.width, bbox.height);
    const pix = applyPixelizeToBuffer(
      croppedData.data,
      bbox.width,
      bbox.height,
      styleEffect.pixelGrid ?? 44,
      styleEffect.pixelWhiteRim ?? true,
    );
    const tiny = document.createElement('canvas');
    tiny.width = pix.width;
    tiny.height = pix.height;
    const tctx = tiny.getContext('2d');
    if (tctx) {
      tctx.putImageData(new ImageData(new Uint8ClampedArray(pix.data), pix.width, pix.height), 0, 0);
      const scaleUp = Math.max(1, Math.floor(256 / Math.max(pix.width, pix.height)));
      const outCanvas = document.createElement('canvas');
      outCanvas.width = pix.width * scaleUp;
      outCanvas.height = pix.height * scaleUp;
      const octx = outCanvas.getContext('2d');
      if (octx) {
        octx.imageSmoothingEnabled = false;
        octx.drawImage(tiny, 0, 0, outCanvas.width, outCanvas.height);
        return {
          canvas: outCanvas,
          contentWidth: outCanvas.width,
          contentHeight: outCanvas.height,
        };
      }
    }
  } else if (effect === 'sticker') {
    const croppedData = cctx.getImageData(0, 0, bbox.width, bbox.height);
    const stick = applyStickerOutlineToBuffer(
      croppedData.data,
      bbox.width,
      bbox.height,
      styleEffect.stickerRadius ?? 6,
    );
    const outCanvas = document.createElement('canvas');
    outCanvas.width = stick.width;
    outCanvas.height = stick.height;
    const octx = outCanvas.getContext('2d');
    if (octx) {
      octx.putImageData(new ImageData(new Uint8ClampedArray(stick.data), stick.width, stick.height), 0, 0);
      return {
        canvas: outCanvas,
        contentWidth: outCanvas.width,
        contentHeight: outCanvas.height,
      };
    }
  }

  return {
    canvas: cropped,
    contentWidth: bbox.width,
    contentHeight: bbox.height,
  };
}

function drawBadge(ctx: CanvasRenderingContext2D, badge: BadgeKind, cellX: number, cellY: number, badgeOffsetY: number): void {
  if (badge === 'none') return;
  const bx = cellX + CELL_WIDTH - 32;
  const by = cellY + 28 + badgeOffsetY;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (badge === 'alert') {
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(bx, by, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('!', bx, by + 1);
  } else if (badge === 'question') {
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(bx, by, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('?', bx, by + 1);
  } else if (badge === 'star') {
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? 12 : 5;
      const angle = (i * Math.PI) / 4 - Math.PI / 2;
      const px = bx + Math.cos(angle) * r;
      const py = by + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (badge === 'spark') {
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(bx, by - 11);
    ctx.lineTo(bx + 4, by - 4);
    ctx.lineTo(bx + 11, by);
    ctx.lineTo(bx + 4, by + 4);
    ctx.lineTo(bx, by + 11);
    ctx.lineTo(bx - 4, by + 4);
    ctx.lineTo(bx - 11, by);
    ctx.lineTo(bx - 4, by - 4);
    ctx.closePath();
    ctx.fill();
  } else if (badge === 'wave') {
    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.arc(bx, by, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(bx, by, 6, -Math.PI * 0.75, Math.PI * 0.25);
    ctx.stroke();
  } else if (badge === 'scan') {
    ctx.strokeStyle = '#6366f1';
    ctx.fillStyle = '#eef2ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(bx - 2, by - 2, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bx + 4, by + 4);
    ctx.lineTo(bx + 10, by + 10);
    ctx.stroke();
  }

  ctx.restore();
}

export function resolveBitmapForRow(
  bitmaps: Partial<Record<ExpressionSlotId, ProcessedSlotBitmap>>,
  rowId: PetActionRowId,
): ProcessedSlotBitmap | null {
  const spec = getRowSpec(rowId);
  return (
    bitmaps[spec.preferredSlot] ??
    (spec.fallbackSlot ? bitmaps[spec.fallbackSlot] : undefined) ??
    bitmaps.default ??
    null
  );
}

/**
 * Renders a single 192x208 animation cell at (cellX, cellY) onto the target canvas context.
 */
export function drawCellFrame(
  ctx: CanvasRenderingContext2D,
  bitmap: ProcessedSlotBitmap,
  rowId: PetActionRowId,
  frameIndex: number,
  cellX: number,
  cellY: number,
  config: Pick<BakeConfig, 'renderMode' | 'intensity' | 'showBadges' | 'scale' | 'offsetY'>,
): void {
  const transform = computeFrameTransform(rowId, frameIndex, {
    intensity: config.intensity,
    showBadges: config.showBadges,
  });

  const safeW = CELL_WIDTH * 0.82 * config.scale;
  const safeH = CELL_HEIGHT * 0.78 * config.scale;
  const fit = Math.min(safeW / Math.max(1, bitmap.contentWidth), safeH / Math.max(1, bitmap.contentHeight));
  const drawW = bitmap.contentWidth * fit;
  const drawH = bitmap.contentHeight * fit;

  const anchorX = cellX + CELL_WIDTH / 2 + transform.offsetX;
  const anchorY = cellY + CELL_HEIGHT - 16 + config.offsetY + transform.offsetY;

  ctx.save();
  ctx.beginPath();
  ctx.rect(cellX, cellY, CELL_WIDTH, CELL_HEIGHT);
  ctx.clip();

  ctx.imageSmoothingEnabled = config.renderMode === 'smooth';
  ctx.translate(anchorX, anchorY);
  ctx.rotate((transform.rotationDeg * Math.PI) / 180);
  ctx.scale((transform.flipX ? -1 : 1) * transform.scaleX, transform.scaleY);

  ctx.drawImage(bitmap.canvas, -drawW / 2, -drawH, drawW, drawH);

  if (transform.tintColor && transform.tintAlpha) {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = transform.tintColor;
    ctx.globalAlpha = transform.tintAlpha;
    ctx.fillRect(-drawW / 2, -drawH, drawW, drawH);
  }

  ctx.restore();

  drawBadge(ctx, transform.badge, cellX, cellY, transform.badgeOffsetY);
}

/**
 * Renders the full v1 (1536x1872) or v2 (1536x2288) spritesheet canvas.
 */
export function bakeSpritesheetCanvas(
  bitmaps: Partial<Record<ExpressionSlotId, ProcessedSlotBitmap>>,
  config: BakeConfig,
): HTMLCanvasElement {
  const dims = getSheetDimensions(config.spriteVersion);
  const canvas = document.createElement('canvas');
  canvas.width = dims.width;
  canvas.height = dims.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context unavailable');

  const specs = getRowSpecs(config.spriteVersion);
  for (const spec of specs) {
    const bmp = resolveBitmapForRow(bitmaps, spec.id);
    if (!bmp) continue;
    for (let col = 0; col < spec.frameCount; col++) {
      const cellX = col * CELL_WIDTH;
      const cellY = spec.row * CELL_HEIGHT;
      drawCellFrame(ctx, bmp, spec.id, col, cellX, cellY, config);
    }
  }

  return canvas;
}

async function canvasToEncodedBytes(canvas: HTMLCanvasElement): Promise<{
  bytes: Uint8Array;
  format: 'webp' | 'png';
}> {
  const encode = (mime: string, quality?: number) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), mime, quality));

  const webpBlob = await encode('image/webp', 0.98);
  if (webpBlob && webpBlob.type === 'image/webp' && webpBlob.size > 0) {
    return { bytes: new Uint8Array(await webpBlob.arrayBuffer()), format: 'webp' };
  }

  const pngBlob = await encode('image/png');
  if (!pngBlob) {
    throw new Error('Failed to encode spritesheet image');
  }
  return { bytes: new Uint8Array(await pngBlob.arrayBuffer()), format: 'png' };
}

export async function bakeOpenPetsPackage(
  bitmaps: Partial<Record<ExpressionSlotId, ProcessedSlotBitmap>>,
  config: BakeConfig,
): Promise<{
  manifest: OpenPetsManifest;
  zipBytes: Uint8Array;
  spritesheetCanvas: HTMLCanvasElement;
  spritesheetBytes: Uint8Array;
}> {
  const spritesheetCanvas = bakeSpritesheetCanvas(bitmaps, config);
  const encoded = await canvasToEncodedBytes(spritesheetCanvas);
  const spritesheetPath = encoded.format === 'webp' ? 'spritesheet.webp' : 'spritesheet.png';

  const manifest: OpenPetsManifest = {
    id: config.id,
    displayName: config.displayName,
    description: config.description,
    spritesheetPath,
    spriteVersionNumber: config.spriteVersion,
    ...(config.spriteVersion === 2 ? { gazeAnchor: config.gazeAnchor } : {}),
  };

  const zipBytes = buildOpenPetsZip(manifest, encoded.bytes);
  return {
    manifest,
    zipBytes,
    spritesheetCanvas,
    spritesheetBytes: encoded.bytes,
  };
}

export async function bakeSimpleSourcePackage(
  bitmaps: Partial<Record<ExpressionSlotId, ProcessedSlotBitmap>>,
  config: BakeConfig,
  reactions?: SimplePackManifest['reactions'],
): Promise<{
  manifest: SimplePackManifest;
  zipBytes: Uint8Array;
}> {
  const states: SimplePackManifest['states'] = { default: 'default.png' };
  const files: Record<string, Uint8Array> = {};

  for (const slot of ['default', 'running', 'waiting', 'done', 'failed'] as ExpressionSlotId[]) {
    const bmp = bitmaps[slot];
    if (!bmp) continue;
    const filename = `${slot}.png`;
    const encoded = await new Promise<Blob | null>((resolve) => bmp.canvas.toBlob((b) => resolve(b), 'image/png'));
    if (!encoded) continue;
    files[filename] = new Uint8Array(await encoded.arrayBuffer());
    states[slot] = filename;
  }

  const manifest: SimplePackManifest = {
    id: config.id,
    displayName: config.displayName,
    description: config.description,
    author: config.author,
    license: config.license,
    format: 'simple',
    renderMode: config.renderMode,
    intensity: config.intensity,
    showBadges: config.showBadges,
    states,
    reactions,
  };

  const zipBytes = buildSimpleSourceZip(manifest, files);
  return { manifest, zipBytes };
}
