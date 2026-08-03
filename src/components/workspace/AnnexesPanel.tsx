'use client';
import { useState } from 'react';
import { formatBytes } from '@/lib/labels';
import type { AnnexView, PackageLayout } from '@/lib/types';
import { useDragReorder } from '@/lib/client/useDragReorder';
import { Grip, Pencil, Trash } from '../icons';
import { DropZone } from './DropZone';

/**
 * טבלת הנספחים. שינוי הסדר בגרירה מעדכן את מספר הנספח, את התווית,
 * את דף ההסבר, את תוכן העניינים ואת מספרי העמודים בהפקה הבאה.
 */

const GRID =
  'grid grid-cols-[30px_74px_minmax(150px,1fr)_minmax(150px,1.3fr)_96px_112px_84px_72px] items-center gap-2';

interface Props {
  annexes: AnnexView[];
  layout: PackageLayout | null;
  filter: string;
  busy: boolean;
  onUpload: (files: File[]) => void;
  onReorder: (order: string[]) => void;
  onPatch: (annexId: string, patch: Record<string, unknown>) => void;
  onDelete: (annexId: string) => void;
  onEdit: (annex: AnnexView) => void;
}

export function AnnexesPanel({
  annexes,
  layout,
  filter,
  busy,
  onUpload,
  onReorder,
  onPatch,
  onDelete,
  onEdit,
}: Props) {
  const { rowProps } = useDragReorder(
    annexes.map((a) => a.id),
    onReorder
  );
  const [draft, setDraft] = useState<Record<string, string>>({});

  const term = filter.trim().toLowerCase();
  const visible = term
    ? annexes.filter((a) => `${a.annex_label} ${a.title} ${a.description}`.toLowerCase().includes(term))
    : annexes;

  const rangeOf = (id: string) => {
    const entry = layout?.annexes.find((a) => a.annex_id === id);
    if (!entry || entry.page_count === 0) return '—';
    return entry.start_page === entry.end_page
      ? String(entry.start_page)
      : `${entry.start_page}–${entry.end_page}`;
  };

  const key = (id: string, field: string) => `${id}:${field}`;

  const cell = (annex: AnnexView, field: 'title' | 'description', placeholder: string) => (
    <input
      value={draft[key(annex.id, field)] ?? annex[field] ?? ''}
      placeholder={placeholder}
      onChange={(e) => setDraft((p) => ({ ...p, [key(annex.id, field)]: e.target.value }))}
      onBlur={() => {
        const value = draft[key(annex.id, field)];
        setDraft((p) => {
          const { [key(annex.id, field)]: _, ...rest } = p;
          return rest;
        });
        if (value !== undefined && value !== (annex[field] ?? '')) {
          onPatch(annex.id, { [field]: value });
        }
      }}
      className={`min-w-0 truncate rounded border border-transparent bg-transparent px-1 py-0.5 outline-none
                  placeholder:text-ink-faint hover:border-line focus:border-brand focus:bg-white
                  ${field === 'title' ? 'font-medium' : 'text-ink-muted'}`}
    />
  );

  return (
    <section className="panel flex min-h-[230px] flex-col overflow-hidden">
      <div className={`${GRID} border-b border-line px-3 py-2 text-[12px] font-semibold text-ink-muted`}>
        <span />
        <span className="rounded-[3px] border border-ink px-2 py-1 text-center text-ink">סימון</span>
        <span className="rounded-[3px] border border-ink px-2 py-1 text-center text-ink">נספחים</span>
        <span>תיאור המסמך</span>
        <span>מס׳ עמודים</span>
        <span>טווח עמודים</span>
        <span>גודל</span>
        <span />
      </div>

      <DropZone
        onFiles={onUpload}
        busy={busy}
        empty={annexes.length === 0}
        hint="כל קובץ שייגרר ייהפך לנספח נפרד"
      >
        {visible.length > 0 && (
          <ul className="divide-y divide-line/70">
            {visible.map((annex) => {
              const drag = rowProps(annex.id);
              const size = annex.files.reduce((s, f) => s + f.size_bytes, 0);
              return (
                <li
                  key={annex.id}
                  {...drag}
                  className={`${GRID} group px-3 py-2 text-[13px] hover:bg-slate-50/80 ${drag.className}`}
                >
                  <span className="cursor-grab text-ink-faint active:cursor-grabbing" title="גרור לשינוי הסדר">
                    <Grip size={15} />
                  </span>

                  <span className="flex items-center justify-center">
                    <span className="min-w-[30px] rounded-[3px] border border-line bg-slate-50 px-2 py-0.5 text-center text-[13px] font-semibold tabular-nums">
                      {annex.annex_label}
                    </span>
                  </span>

                  {cell(annex, 'title', 'שם הנספח')}
                  {cell(annex, 'description', 'תיאור')}

                  <span className="tabular-nums text-ink-muted">
                    {annex.page_count || '—'}
                    {annex.file_count > 1 && (
                      <span className="mr-1 text-[11px] text-ink-faint">({annex.file_count} קבצים)</span>
                    )}
                  </span>
                  <span className="tabular-nums text-ink-muted">{rangeOf(annex.id)}</span>
                  <span className="tabular-nums text-ink-muted">{formatBytes(size)}</span>

                  <span className="flex items-center justify-end gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                    <button
                      onClick={() => onEdit(annex)}
                      title="עריכת הנספח וקבציו"
                      className="rounded p-1.5 text-ink-muted hover:bg-black/5 hover:text-ink"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      onClick={() => onDelete(annex.id)}
                      title="מחק נספח"
                      className="rounded p-1.5 text-ink-muted hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash size={15} />
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
        )}

        {annexes.length > 0 && visible.length === 0 && (
          <p className="py-10 text-center text-[13px] text-ink-muted">אין נספח התואם לחיפוש</p>
        )}
      </DropZone>

      {annexes.length > 0 && (
        <div className="flex items-center justify-between border-t border-line px-3 py-1.5 text-[12px] text-ink-muted">
          <span>
            {annexes.length} נספחים · {annexes.reduce((s, a) => s + a.page_count, 0)} עמודים
          </span>
          <span>הסימון והמספור מתעדכנים אוטומטית לפי סדר השורות</span>
        </div>
      )}
    </section>
  );
}
