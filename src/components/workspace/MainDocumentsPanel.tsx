'use client';
import { useState } from 'react';
import { formatBytes } from '@/lib/labels';
import type { PackageDocument, PackageLayout } from '@/lib/types';
import { useDragReorder } from '@/lib/client/useDragReorder';
import { Eye, Grip, Trash } from '../icons';
import { DropZone } from './DropZone';

/**
 * המסמכים הראשיים: כתב הטענות, תצהיר, ייפוי כוח וכל מסמך נוסף
 * השייך לחלק הראשי. הסדר בטבלה הוא סדר העמודים בכרך.
 */

const ROLES: Array<{ value: PackageDocument['document_role']; label: string }> = [
  { value: 'pleading', label: 'כתב טענות' },
  { value: 'affidavit', label: 'תצהיר' },
  { value: 'power_of_attorney', label: 'ייפוי כוח' },
  { value: 'other_main_document', label: 'מסמך נוסף' },
];

const GRID =
  'grid grid-cols-[30px_minmax(180px,1fr)_128px_96px_112px_84px_72px] items-center gap-2';

interface Props {
  documents: PackageDocument[];
  layout: PackageLayout | null;
  filter: string;
  busy: boolean;
  onUpload: (files: File[]) => void;
  onReorder: (order: string[]) => void;
  onPatch: (docId: string, patch: Record<string, unknown>) => void;
  onDelete: (docId: string) => void;
}

export function MainDocumentsPanel({
  documents,
  layout,
  filter,
  busy,
  onUpload,
  onReorder,
  onPatch,
  onDelete,
}: Props) {
  const { rowProps } = useDragReorder(
    documents.map((d) => d.id),
    onReorder
  );
  const [editing, setEditing] = useState<Record<string, string>>({});

  const term = filter.trim().toLowerCase();
  const visible = term
    ? documents.filter((d) => `${d.title} ${d.file_name}`.toLowerCase().includes(term))
    : documents;

  const rangeOf = (id: string) => {
    const entry = layout?.documents.find((d) => d.document_id === id);
    if (!entry || entry.page_count === 0) return '—';
    return entry.start_page === entry.end_page
      ? String(entry.start_page)
      : `${entry.start_page}–${entry.end_page}`;
  };

  return (
    <section className="panel flex min-h-[230px] flex-col overflow-hidden">
      <div
        className={`${GRID} border-b border-line px-3 py-2.5 text-[12px] font-semibold text-ink-muted`}
      >
        <span />
        <span className="text-ink">מסמכים</span>
        <span>סוג</span>
        <span>מס׳ עמודים</span>
        <span>טווח עמודים</span>
        <span>גודל</span>
        <span />
      </div>

      <DropZone onFiles={onUpload} busy={busy} empty={documents.length === 0}>
        {visible.length > 0 && (
          <ul className="divide-y divide-line/70">
            {visible.map((doc) => {
              const drag = rowProps(doc.id);
              return (
                <li
                  key={doc.id}
                  {...drag}
                  className={`${GRID} group px-3 py-2 text-[13px] hover:bg-slate-50/80 ${drag.className}`}
                >
                  <span className="cursor-grab text-ink-faint active:cursor-grabbing" title="גרור לשינוי הסדר">
                    <Grip size={15} />
                  </span>

                  <input
                    value={editing[doc.id] ?? doc.title}
                    onChange={(e) => setEditing((p) => ({ ...p, [doc.id]: e.target.value }))}
                    onBlur={() => {
                      const next = editing[doc.id];
                      setEditing((p) => {
                        const { [doc.id]: _, ...rest } = p;
                        return rest;
                      });
                      if (next !== undefined && next !== doc.title) {
                        onPatch(doc.id, { title: next });
                      }
                    }}
                    title={doc.file_name}
                    className="min-w-0 truncate rounded border border-transparent bg-transparent px-1 py-0.5
                               font-medium outline-none hover:border-line focus:border-brand focus:bg-white"
                  />

                  <select
                    value={doc.document_role}
                    onChange={(e) => onPatch(doc.id, { document_role: e.target.value })}
                    className="h-7 rounded border border-transparent bg-transparent px-1 text-[12px] text-ink-muted
                               outline-none hover:border-line focus:border-brand focus:bg-white"
                  >
                    {ROLES.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>

                  <span className="tabular-nums text-ink-muted">{doc.page_count}</span>
                  <span className="tabular-nums text-ink-muted">{rangeOf(doc.id)}</span>
                  <span className="tabular-nums text-ink-muted">{formatBytes(doc.size_bytes)}</span>

                  <span className="flex items-center justify-end gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                    <a
                      href={`/api/files/${doc.file_url}`}
                      target="_blank"
                      rel="noreferrer"
                      title="פתח את הקובץ"
                      className="rounded p-1.5 text-ink-muted hover:bg-black/5 hover:text-ink"
                    >
                      <Eye size={15} />
                    </a>
                    <button
                      onClick={() => onDelete(doc.id)}
                      title="הסר"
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

        {documents.length > 0 && visible.length === 0 && (
          <p className="py-10 text-center text-[13px] text-ink-muted">אין מסמך התואם לחיפוש</p>
        )}
      </DropZone>

      {documents.length > 0 && (
        <div className="flex items-center justify-between border-t border-line px-3 py-1.5 text-[12px] text-ink-muted">
          <span>
            {documents.length} מסמכים · {documents.reduce((s, d) => s + d.page_count, 0)} עמודים
          </span>
          <span>גרירת שורה משנה את סדר העמודים בכרך</span>
        </div>
      )}
    </section>
  );
}
