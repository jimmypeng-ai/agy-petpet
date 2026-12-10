import { useEffect, useRef } from 'react';
import {
  CELL_HEIGHT,
  CELL_WIDTH,
  GRID_COLS,
  bakeSpritesheetCanvas,
  getRowSpecs,
  getSheetDimensions,
  translateActionRow,
  type BakeConfig,
  type ExpressionSlotId,
  type PetLocale,
  type ProcessedSlotBitmap,
} from '@petpet/engine';

export interface GridInspectorProps {
  bitmaps: Partial<Record<ExpressionSlotId, ProcessedSlotBitmap>>;
  config: BakeConfig;
  locale: PetLocale;
  showGridOverlay: boolean;
}

export function GridInspector({ bitmaps, config, locale, showGridOverlay }: GridInspectorProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dims = getSheetDimensions(config.spriteVersion);

  useEffect(() => {
    const target = canvasRef.current;
    if (!target) return;
    const ctx = target.getContext('2d');
    if (!ctx) return;

    target.width = dims.width;
    target.height = dims.height;
    ctx.clearRect(0, 0, dims.width, dims.height);

    const baked = bakeSpritesheetCanvas(bitmaps, config);
    ctx.drawImage(baked, 0, 0);

    if (showGridOverlay) {
      ctx.save();
      ctx.strokeStyle = 'rgba(14, 165, 233, 0.55)';
      ctx.lineWidth = 2;

      for (let c = 0; c <= GRID_COLS; c++) {
        const x = c * CELL_WIDTH;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, dims.height);
        ctx.stroke();
      }
      for (let r = 0; r <= dims.rows; r++) {
        const y = r * CELL_HEIGHT;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(dims.width, y);
        ctx.stroke();
      }

      const specs = getRowSpecs(config.spriteVersion);
      ctx.font = 'bold 19px sans-serif';
      for (const spec of specs) {
        const y = spec.row * CELL_HEIGHT + 24;
        const localized = translateActionRow(spec.id, locale);
        const tagText = `R${spec.row}: ${localized} (${spec.frameCount}f)`;
        const boxWidth = Math.max(220, Math.ceil(ctx.measureText(tagText).width) + 20);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.fillRect(6, y - 18, boxWidth, 24);
        ctx.fillStyle = '#38bdf8';
        ctx.fillText(tagText, 12, y);
      }
      ctx.restore();
    }
  }, [bitmaps, config, dims.width, dims.height, dims.rows, locale, showGridOverlay]);

  return (
    <div className="grid-scroll">
      <canvas ref={canvasRef} />
    </div>
  );
}
