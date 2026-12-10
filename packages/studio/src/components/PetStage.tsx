import { useEffect, useRef, useState, type PointerEvent } from 'react';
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
import { drawTrue3DPetOnCanvas, mapActionRowTo3DMotion, type True3DPetId } from '../true3d';

export type StageBackdrop = 'checker' | 'dark-desk' | 'light-desk';

const DEFAULT_3D_YAW = -0.34;
const STAGE_3D_CSS_SIZE = 220;

export interface PetStageProps {
  bitmaps: Partial<Record<ExpressionSlotId, ProcessedSlotBitmap>>;
  activeRow: PetActionRowId;
  config: BakeConfig;
  locale: PetLocale;
  bubbleText?: string;
  backdrop: StageBackdrop;
  onBackdropChange: (b: StageBackdrop) => void;
  true3DId?: True3DPetId | null;
}

export function PetStage({
  bitmaps,
  activeRow,
  config,
  locale,
  bubbleText,
  backdrop,
  onBackdropChange,
  true3DId,
}: PetStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvas3DRef = useRef<HTMLCanvasElement | null>(null);
  const [frameIndex, setFrameIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [enable3DDepth, setEnable3DDepth] = useState(true);
  const [yaw, setYaw] = useState(DEFAULT_3D_YAW);
  const [dragging3D, setDragging3D] = useState(false);

  const yawRef = useRef(yaw);
  yawRef.current = yaw;
  const dragStartXRef = useRef(0);
  const dragBaseYawRef = useRef(DEFAULT_3D_YAW);

  const isTrue3D = Boolean(true3DId);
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
    setYaw(DEFAULT_3D_YAW);
  }, [true3DId]);

  useEffect(() => {
    if (paused || isTrue3D) return;
    const intervalMs = Math.max(60, Math.round(1000 / rowSpec.fps));
    const timer = window.setInterval(() => {
      setFrameIndex((prev) => (prev + 1) % rowSpec.frameCount);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [paused, isTrue3D, rowSpec.fps, rowSpec.frameCount]);

  useEffect(() => {
    if (isTrue3D) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, CELL_WIDTH, CELL_HEIGHT);
    const bmp = resolveBitmapForRow(bitmaps, activeRow);
    if (!bmp) return;

    drawCellFrame(ctx, bmp, activeRow, frameIndex % rowSpec.frameCount, 0, 0, config);
  }, [isTrue3D, bitmaps, activeRow, frameIndex, rowSpec.frameCount, config]);

  useEffect(() => {
    if (!true3DId) return;
    const canvas = canvas3DRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pixelSize = Math.round(STAGE_3D_CSS_SIZE * dpr);
    if (canvas.width !== pixelSize || canvas.height !== pixelSize) {
      canvas.width = pixelSize;
      canvas.height = pixelSize;
    }

    const motion = mapActionRowTo3DMotion(activeRow);
    const reducedMotion =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    const drawFrame = (clockSec: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawTrue3DPetOnCanvas(ctx, STAGE_3D_CSS_SIZE, STAGE_3D_CSS_SIZE, true3DId, clockSec, motion, yawRef.current);
    };

    if (paused || reducedMotion) {
      drawFrame(0.45);
      return;
    }

    let rafId = 0;
    const startMs = performance.now();
    const tick = (nowMs: number) => {
      drawFrame((nowMs - startMs) / 1000);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [true3DId, activeRow, paused, yaw]);

  const handle3DPointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!isTrue3D) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging3D(true);
    dragStartXRef.current = e.clientX;
    dragBaseYawRef.current = yawRef.current;
  };

  const handle3DPointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!dragging3D) return;
    const dx = e.clientX - dragStartXRef.current;
    setYaw(dragBaseYawRef.current + dx * 0.012);
  };

  const handle3DPointerEnd = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!dragging3D) return;
    setDragging3D(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer already released
    }
  };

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
        {isTrue3D && (
          <div className="orbit-hint-pill" aria-hidden="true">
            {msg.stageOrbitHint}
          </div>
        )}
        {isTrue3D ? (
          <div
            style={{
              position: 'relative',
              width: STAGE_3D_CSS_SIZE,
              height: STAGE_3D_CSS_SIZE,
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: '50%',
                bottom: 18,
                width: 112,
                height: 14,
                borderRadius: '999px',
                background: 'rgba(15, 23, 42, 0.22)',
                filter: 'blur(4px)',
                transform: 'translateX(-50%)',
                pointerEvents: 'none',
              }}
            />
            <canvas
              ref={canvas3DRef}
              onPointerDown={handle3DPointerDown}
              onPointerMove={handle3DPointerMove}
              onPointerUp={handle3DPointerEnd}
              onPointerCancel={handle3DPointerEnd}
              style={{
                position: 'relative',
                width: STAGE_3D_CSS_SIZE,
                height: STAGE_3D_CSS_SIZE,
                cursor: dragging3D ? 'grabbing' : 'grab',
                touchAction: 'none',
              }}
            />
          </div>
        ) : (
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
        )}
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
            {isTrue3D
              ? formatStudioTemplate(msg.stageTrue3DHud, { rowLabel })
              : formatStudioTemplate(msg.stageFrameHud, {
                  rowLabel,
                  rowId: rowSpec.id,
                  frame: (frameIndex % rowSpec.frameCount) + 1,
                  total: rowSpec.frameCount,
                  width: CELL_WIDTH,
                  height: CELL_HEIGHT,
                })}
          </span>
          <div style={{ display: 'flex', gap: 4 }}>
            {isTrue3D ? (
              Math.abs(yaw - DEFAULT_3D_YAW) > 0.05 && (
                <button
                  type="button"
                  className="btn"
                  style={{ padding: '3px 8px', fontSize: 11 }}
                  onClick={() => setYaw(DEFAULT_3D_YAW)}
                >
                  {msg.stageOrbitReset}
                </button>
              )
            ) : (
              <button
                type="button"
                className={`btn ${enable3DDepth ? 'btn-primary' : ''}`}
                style={{ padding: '3px 8px', fontSize: 11 }}
                onClick={() => setEnable3DDepth((v) => !v)}
              >
                {enable3DDepth ? msg.stageDepthOn : msg.stageDepthOff}
              </button>
            )}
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
