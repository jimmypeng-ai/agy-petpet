import { useRef, type DragEvent } from 'react';
import type { ExpressionSlotId } from '@petpet/engine';

export interface UploadSlotsProps {
  mode: '1-image' | '5-expression';
  slotUrls: Partial<Record<ExpressionSlotId, string>>;
  onUploadSlot: (slot: ExpressionSlotId, dataUrl: string) => void;
  onClearSlot: (slot: ExpressionSlotId) => void;
}

const SLOT_LABELS: { id: ExpressionSlotId; label: string; hint: string }[] = [
  { id: 'default', label: '主图 / Idle', hint: '必填' },
  { id: 'running', label: '干活 / Run', hint: '可选' },
  { id: 'waiting', label: '等待 / Wait', hint: '可选' },
  { id: 'done', label: '完成 / Done', hint: '可选' },
  { id: 'failed', label: '报错 / Fail', hint: '可选' },
];

function readFileAsDataUrl(file: File, cb: (url: string) => void): void {
  const reader = new FileReader();
  reader.onload = () => {
    if (typeof reader.result === 'string') {
      cb(reader.result);
    }
  };
  reader.readAsDataURL(file);
}

export function UploadSlots({ mode, slotUrls, onUploadSlot, onClearSlot }: UploadSlotsProps) {
  const inputsRef = useRef<Partial<Record<ExpressionSlotId, HTMLInputElement | null>>>({});
  const visibleSlots = mode === '1-image' ? SLOT_LABELS.slice(0, 1) : SLOT_LABELS;

  const handleDrop = (slot: ExpressionSlotId, e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      readFileAsDataUrl(file, (url) => onUploadSlot(slot, url));
    }
  };

  return (
    <div className="slot-grid">
      {visibleSlots.map((item) => {
        const url = slotUrls[item.id];
        return (
          <div
            key={item.id}
            className="slot-card"
            onClick={() => inputsRef.current[item.id]?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => handleDrop(item.id, e)}
            title="点击或拖拽上传 PNG / WebP / SVG / JPG"
          >
            <input
              ref={(el) => {
                inputsRef.current[item.id] = el;
              }}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) readFileAsDataUrl(file, (dataUrl) => onUploadSlot(item.id, dataUrl));
                e.target.value = '';
              }}
            />
            {url && item.id !== 'default' && (
              <button
                type="button"
                className="slot-clear"
                title="清除该表情槽位（回退使用主图）"
                onClick={(e) => {
                  e.stopPropagation();
                  onClearSlot(item.id);
                }}
              >
                ×
              </button>
            )}
            {url ? (
              <img className="slot-thumb" src={url} alt={item.label} />
            ) : (
              <div className="slot-thumb" style={{ display: 'grid', placeItems: 'center', fontSize: 18 }}>
                +
              </div>
            )}
            <div style={{ fontWeight: 600, fontSize: 11 }}>{item.label}</div>
            <div style={{ fontSize: 10, color: 'var(--txt-3)' }}>{item.hint}</div>
          </div>
        );
      })}
    </div>
  );
}
