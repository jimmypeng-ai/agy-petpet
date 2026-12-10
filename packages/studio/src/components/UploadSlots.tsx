import { useRef, type DragEvent } from 'react';
import { translateExpressionSlot, type ExpressionSlotId, type PetLocale } from '@petpet/engine';
import { STUDIO_MESSAGES } from '../i18n';

export interface UploadSlotsProps {
  mode: '1-image' | '5-expression';
  locale: PetLocale;
  slotUrls: Partial<Record<ExpressionSlotId, string>>;
  onUploadSlot: (slot: ExpressionSlotId, dataUrl: string) => void;
  onClearSlot: (slot: ExpressionSlotId) => void;
}

const SLOT_IDS: readonly ExpressionSlotId[] = ['default', 'running', 'waiting', 'done', 'failed'];

function readFileAsDataUrl(file: File, cb: (url: string) => void): void {
  const reader = new FileReader();
  reader.onload = () => {
    if (typeof reader.result === 'string') {
      cb(reader.result);
    }
  };
  reader.readAsDataURL(file);
}

export function UploadSlots({ mode, locale, slotUrls, onUploadSlot, onClearSlot }: UploadSlotsProps) {
  const inputsRef = useRef<Partial<Record<ExpressionSlotId, HTMLInputElement | null>>>({});
  const visibleSlots = mode === '1-image' ? SLOT_IDS.slice(0, 1) : SLOT_IDS;
  const msg = STUDIO_MESSAGES[locale];

  const handleDrop = (slot: ExpressionSlotId, e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      readFileAsDataUrl(file, (url) => onUploadSlot(slot, url));
    }
  };

  return (
    <div className="slot-grid">
      {visibleSlots.map((slotId) => {
        const url = slotUrls[slotId];
        const { label, hint } = translateExpressionSlot(slotId, locale);
        return (
          <div
            key={slotId}
            className="slot-card"
            onClick={() => inputsRef.current[slotId]?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => handleDrop(slotId, e)}
            title={msg.slotUploadTitle}
          >
            <input
              ref={(el) => {
                inputsRef.current[slotId] = el;
              }}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) readFileAsDataUrl(file, (dataUrl) => onUploadSlot(slotId, dataUrl));
                e.target.value = '';
              }}
            />
            {url && slotId !== 'default' && (
              <button
                type="button"
                className="slot-clear"
                title={msg.slotClearTitle}
                onClick={(e) => {
                  e.stopPropagation();
                  onClearSlot(slotId);
                }}
              >
                ×
              </button>
            )}
            {url ? (
              <img className="slot-thumb" src={url} alt={label} />
            ) : (
              <div className="slot-thumb" style={{ display: 'grid', placeItems: 'center', fontSize: 18 }}>
                +
              </div>
            )}
            <div style={{ fontWeight: 600, fontSize: 11 }}>{label}</div>
            <div style={{ fontSize: 10, color: 'var(--txt-3)' }}>{hint}</div>
          </div>
        );
      })}
    </div>
  );
}
