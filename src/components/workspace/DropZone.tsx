'use client';
import { useCallback, useRef, useState } from 'react';
import { useI18n } from '@/lib/i18n';
import { Spinner } from '../icons';

/**
 * אזור קליטת קבצים. משמש גם כמצב הריק של הטבלה וגם כשכבת גרירה
 * מעל טבלה מלאה.
 */

interface DropZoneProps {
  onFiles: (files: File[]) => void;
  busy?: boolean;
  /** מוצג כשאין עדיין שורות בטבלה */
  empty?: boolean;
  hint?: string;
  children?: React.ReactNode;
}

const ACCEPT = '.pdf,.jpg,.jpeg,.png,.doc,.docx';

export function DropZone({ onFiles, busy, empty, hint, children }: DropZoneProps) {
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const depth = useRef(0);
  const { t } = useI18n();

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      depth.current = 0;
      setOver(false);
      const files = Array.from(e.dataTransfer.files ?? []);
      if (files.length) onFiles(files);
    },
    [onFiles]
  );

  return (
    <div
      onDragEnter={(e) => {
        // התעלמות מגרירת שורות פנימית, שאינה נושאת קבצים
        if (!e.dataTransfer.types.includes('Files')) return;
        depth.current += 1;
        setOver(true);
      }}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
      }}
      onDragLeave={() => {
        depth.current = Math.max(0, depth.current - 1);
        if (depth.current === 0) setOver(false);
      }}
      onDrop={handleDrop}
      className={`relative flex-1 ${over ? 'bg-brand-soft/70' : ''}`}
    >
      <input
        ref={input}
        type="file"
        multiple
        accept={ACCEPT}
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          if (files.length) onFiles(files);
          e.target.value = '';
        }}
      />

      {children}

      {empty && (
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="flex h-full min-h-[190px] w-full flex-col items-center justify-center gap-2 text-center"
        >
          {busy ? (
            <>
              <Spinner size={26} className="text-brand" />
              <span className="text-[14px] text-ink-muted">{t('drop.uploading')}</span>
            </>
          ) : (
            <>
              <span className="text-[20px] text-ink-faint">{t('drop.title')}</span>
              <span className="text-[13px] text-ink-faint/90">
                {hint ?? t('drop.hint')}
              </span>
            </>
          )}
        </button>
      )}

      {over && !empty && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center border-2 border-dashed border-brand bg-brand-soft/80">
          <span className="text-[15px] font-semibold text-brand">{t('drop.release')}</span>
        </div>
      )}
    </div>
  );
}

/** כפתור להוספת קבצים מתוך שורת הכותרת של המקטע */
export function AddFilesButton({
  onFiles,
  label,
  className = 'btn-primary',
  disabled,
}: {
  onFiles: (files: File[]) => void;
  label?: string;
  className?: string;
  disabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const { t } = useI18n();
  return (
    <>
      <input
        ref={input}
        type="file"
        multiple
        accept={ACCEPT}
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          if (files.length) onFiles(files);
          e.target.value = '';
        }}
      />
      <button
        type="button"
        className={className}
        disabled={disabled}
        onClick={() => input.current?.click()}
      >
        {label ?? t('btn.add')}
      </button>
    </>
  );
}
