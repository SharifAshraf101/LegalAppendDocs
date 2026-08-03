'use client';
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
  return (
    <footer className="flex shrink-0 items-center gap-4 px-6 py-3">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="h-[6px] w-full overflow-hidden rounded-full bg-[#DDE3EC]">
          <div
            className="h-full rounded-full bg-brand transition-[width] duration-300"
            style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
          />
        </div>
        <div className="flex items-center gap-3 text-[12px] text-ink-muted">
          {note && <span>{note}</span>}
          {totalPages !== null && !generating && (
            <span className="tabular-nums">סה״כ {totalPages} עמודים בכרך</span>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <button className="btn-outline" onClick={onCalculate} disabled={calculating}>
          {calculating && <Spinner size={14} />}
          חשב עמודים
        </button>
        <button className="btn-outline" onClick={onPreview} disabled={previewing || !canGenerate}>
          {previewing ? <Spinner size={14} /> : <Eye size={15} />}
          תצוגה מקדימה
        </button>
        {hasOutput && (
          <button className="btn-outline" onClick={onDownload}>
            <Download size={15} />
            הורד
          </button>
        )}
        <button className="btn-primary min-w-[130px]" onClick={onGenerate} disabled={!canGenerate || generating}>
          {generating && <Spinner size={14} />}
          צור מסמך
        </button>
      </div>
    </footer>
  );
}
