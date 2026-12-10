import { useEffect, useRef, useState } from 'react';
import {
  CELL_HEIGHT,
  CELL_WIDTH,
  computeFrameTransform,
  drawCellFrame,
  getRowSpec,
  resolveBitmapForRow,
  translateActionRow,
  type BakeConfig,
  type ExpressionSlotId,
  type PetActionRowId,
  type PetLocale,
  type ProcessedSlotBitmap,
} from '@petpet/engine';
import { STUDIO_MESSAGES, formatStudioTemplate } from '../i18n';

export type StageBackdrop = 'checker' | 'dark-desk' | 'light-desk';

export interface PetStageProps {
  bitmaps: Partial<Record<ExpressionSlotId, ProcessedSlotBitmap>>;
  activeRow: PetActionRowId;
  config: BakeConfig;
  locale: PetLocale;
  bubbleText?: string;
  backdrop: StageBackdrop;
  onBackdropChange: (b: StageBackdrop) => void;
}

export function PetStage({
  bitmaps,
  activeRow,
  config,
  locale,
  bubbleText,
  backdrop,
  onBackdropChange,
}: PetStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [frameIndex, setFrameIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [enable3DDepth, setEnable3DDepth] = useState(true);

  const msg = STUDIO_MESSAGES[locale];
  const rowSpec = getRowSpec(activeRow);
  const rowLabel = translateActionRow(activeRow, locale);
  const currentFrameTransform = computeFrameTransform(activeRow, frameIndex % rowSpec.frameCount, {
    intensity: config.intensity,
    showBadges: config.showBadges,
  });

  useEffect(() => {
    setFrameIndex(0);
  }, [activeRow]);

  useEffect(() => {
    if (paused) return;
    const intervalMs = Math.max(60, Math.round(1000 / rowSpec.fps));
    const timer = window.setInterval(() => {
      setFrameIndex((prev) => (prev + 1) % rowSpec.frameCount);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [paused, rowSpec.fps, rowSpec.frameCount]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, CELL_WIDTH, CELL_HEIGHT);
    const bmp = resolveBitmapForRow(bitmaps, activeRow);
    if (!bmp) return;

    drawCellFrame(ctx, bmp, activeRow, frameIndex % rowSpec.frameCount, 0, 0, config);
  }, [bitmaps, activeRow, frameIndex, rowSpec.frameCount, config]);

  const bgClass =
    backdrop === 'dark-desk'
      ? 'stage-bg-dark-desk'
      : backdrop === 'light-desk'
        ? 'stage-bg-light-desk'
        : 'stage-bg-checker';

  const pitchDeg = enable3DDepth ? currentFrameTransform.pitchDeg ?? 0 : 0;
  const yawDeg = enable3DDepth ? currentFrameTransform.yawDeg ?? 0 : 0;
  const depthZ = enable3DDepth ? currentFrameTransform.depthZ ?? 0 : 0;
  const shadowShiftX = enable3DDepth ? -yawDeg * 0.45 : 0;
  const shadowScale = enable3DDepth ? Math.max(0.78, 1 - depthZ * 0.009) : 1;

  return (
    <div className="stage-wrap">
      <div className={`stage-box ${bgClass}`} style={{ perspective: '380px', transformStyle: 'preserve-3d' }}>
        {bubbleText && <div className="speech-bubble">{bubbleText}</div>}
        <div
          style={{
            position: 'relative',
            width: CELL_WIDTH,
            height: CELL_HEIGHT,
            transformStyle: 'preserve-3d',
            transform: enable3DDepth
              ? `translate3d(0, 0, ${depthZ.toFixed(1)}px) rotateX(${pitchDeg.toFixed(2)}deg) rotateY(${yawDeg.toFixed(2)}deg)`
              : 'none',
            transition: 'transform 140ms cubic-bezier(0.22, 1, 0.36, 1)',
            willChange: 'transform',
          }}
        >
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: '50%',
              bottom: 12,
              width: 96,
              height: 12,
              borderRadius: '999px',
              background: 'rgba(15, 23, 42, 0.22)',
              filter: 'blur(3px)',
              transform: `translateX(calc(-50% + ${shadowShiftX.toFixed(1)}px)) scale(${shadowScale.toFixed(3)})`,
              transition: 'transform 140ms ease-out',
              pointerEvents: 'none',
            }}
          />
          <canvas
            ref={canvasRef}
            width={CELL_WIDTH}
            height={CELL_HEIGHT}
            style={{
              position: 'relative',
              width: CELL_WIDTH,
              height: CELL_HEIGHT,
              imageRendering: config.renderMode === 'pixel' ? 'pixelated' : 'auto',
              filter: enable3DDepth ? 'drop-shadow(0 8px 10px rgba(15, 23, 42, 0.16))' : 'none',
            }}
          />
        </div>
        <div
          style={{
            position: 'absolute',
            bottom: 10,
            left: 12,
            right: 12,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
            fontSize: 11,
            color: backdrop === 'dark-desk' ? '#cbd5e1' : 'var(--txt-2)',
          }}
        >
          <span>
            {formatStudioTemplate(msg.stageFrameHud, {
              rowLabel,
              rowId: rowSpec.id,
              frame: (frameIndex % rowSpec.frameCount) + 1,
              total: rowSpec.frameCount,
              width: CELL_WIDTH,
              height: CELL_HEIGHT,
            })}
          </span>
          <div style={{ display: 'flex', gap: 4 }}>
            <button
              type="button"
              className={`btn ${enable3DDepth ? 'btn-primary' : ''}`}
              style={{ padding: '3px 8px', fontSize: 11 }}
              onClick={() => setEnable3DDepth((v) => !v)}
            >
              {enable3DDepth ? msg.stageDepthOn : msg.stageDepthOff}
            </button>
            <button type="button" className="btn" style={{ padding: '3px 8px', fontSize: 11 }} onClick={() => setPaused((p) => !p)}>
              {paused ? msg.stageResume : msg.stagePause}
            </button>
            <select
              className="select"
              style={{ width: 'auto', padding: '2px 6px', fontSize: 11 }}
              value={backdrop}
              onChange={(e) => onBackdropChange(e.target.value as StageBackdrop)}
              aria-label={msg.stageBackdropAria}
            >
              <option value="checker">{msg.backdropChecker}</option>
              <option value="dark-desk">{msg.backdropDarkDesk}</option>
              <option value="light-desk">{msg.backdropLightDesk}</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}
