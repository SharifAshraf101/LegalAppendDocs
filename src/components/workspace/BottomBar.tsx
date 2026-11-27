'use client';
import { useI18n } from '@/lib/i18n';
import { Download, Eye, Spinner } from '../icons';

/**
 * שורת הפעולות התחתונה: התקדמות ההפקה והפעולות המסכמות.
 */

interface Props {
  progress: number;
  note: string | null;
  totalPages: number | null;
  canGenerate: boolean;
  generating: boolean;
  calculating: boolean;
  previewing: boolean;
  hasOutput: boolean;
  onCalculate: () => void;
  onPreview: () => void;
  onGenerate: () => void;
  onDownload: () => void;
}

export function BottomBar({
  progress,
  note,
  totalPages,
  canGenerate,
  generating,
  calculating,
  previewing,
  hasOutput,
  onCalculate,
  onPreview,
  onGenerate,
  onDownload,
}: Props) {
  const { t } = useI18n();

  return (
    <footer className="flex shrink-0 items-center gap-4 px-6 py-3">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="progress-track h-[6px] w-full overflow-hidden rounded-full bg-[#DDE3EC]">
          <div
            className="progress-fill h-full rounded-full bg-brand transition-[width] duration-300"
            style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
          />
        </div>
        <div className="flex items-center gap-3 text-[12px] text-ink-muted">
          {note && <span>{note}</span>}
          {totalPages !== null && !generating && (
            <span className="tabular-nums">{t('bottom.total', { n: totalPages })}</span>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <button className="btn-outline" onClick={onCalculate} disabled={calculating}>
          {calculating && <Spinner size={14} />}
          {t('bottom.calculate')}
        </button>
        <button className="btn-outline" onClick={onPreview} disabled={previewing || !canGenerate}>
          {previewing ? <Spinner size={14} /> : <Eye size={15} />}
          {t('bottom.preview')}
        </button>
        {hasOutput && (
          <button className="btn-outline" onClick={onDownload}>
            <Download size={15} />
            {t('bottom.download')}
          </button>
        )}
        <button className="btn-primary min-w-[130px]" onClick={onGenerate} disabled={!canGenerate || generating}>
          {generating && <Spinner size={14} />}
          {t('bottom.generate')}
        </button>
      </div>
    </footer>
  );
}
