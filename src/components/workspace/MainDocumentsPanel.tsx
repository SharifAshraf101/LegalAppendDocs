'use client';
import { useState } from 'react';
import { formatBytes } from '@/lib/labels';
import type { PackageDocument, PackageLayout } from '@/lib/types';
import { viewInTab } from '@/lib/client/transport';
import { useDragReorder } from '@/lib/client/useDragReorder';
import { useI18n, type MessageKey } from '@/lib/i18n';
import { Eye, Grip, Trash } from '../icons';
import { DropZone } from './DropZone';

/**
 * המסמכים הראשיים: כתב הטענות, תצהיר, ייפוי כוח וכל מסמך נוסף
 * השייך לחלק הראשי. הסדר בטבלה הוא סדר העמודים בכרך.
 */

const ROLES: Array<PackageDocument['document_role']> = [
  'pleading',
  'affidavit',
  'power_of_attorney',
  'other_main_document',
];

const GRID =
  'grid grid-cols-[30px_minmax(180px,1fr)_128px_96px_112px_84px_72px] items-center gap-2';

interface Props {
  documents: PackageDocument[];
  layout: PackageLayout | null;
  busy: boolean;
  onUpload: (files: File[]) => void;
  onReorder: (order: string[]) => void;
  onPatch: (docId: string, patch: Record<string, unknown>) => void;
  onDelete: (docId: string) => void;
}

export function MainDocumentsPanel({
  documents,
  layout,
  busy,
  onUpload,
  onReorder,
  onPatch,
  onDelete,
}: Props) {
  const { t } = useI18n();
  const { rowProps } = useDragReorder(
    documents.map((d) => d.id),
    onReorder
  );
  const [editing, setEditing] = useState<Record<string, string>>({});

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
        <span className="text-ink">{t('table.documents')}</span>
        <span>{t('table.type')}</span>
        <span>{t('table.pages')}</span>
        <span>{t('table.range')}</span>
        <span>{t('table.size')}</span>
        <span />
      </div>

      <DropZone onFiles={onUpload} busy={busy} empty={documents.length === 0}>
        {documents.length > 0 && (
          <ul className="divide-y divide-line/70">
            {documents.map((doc) => {
              const drag = rowProps(doc.id);
              return (
                <li
                  key={doc.id}
                  {...drag}
                  className={`${GRID} group px-3 py-2 text-[13px] hover:bg-slate-50/80 ${drag.className}`}
                >
                  <span className="cursor-grab text-ink-faint active:cursor-grabbing" title={t('table.dragHint')}>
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
                    {ROLES.map((role) => (
                      <option key={role} value={role}>
                        {t(`role.${role}` as MessageKey)}
                      </option>
                    ))}
                  </select>

                  <span className="tabular-nums text-ink-muted">{doc.page_count}</span>
                  <span className="tabular-nums text-ink-muted">{rangeOf(doc.id)}</span>
                  <span className="tabular-nums text-ink-muted">{formatBytes(doc.size_bytes)}</span>

                  <span className="flex items-center justify-end gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                    <a
                      href={`/api/files/${doc.file_url}`}
                      onClick={viewInTab(`/api/files/${doc.file_url}`, doc.file_name)}
                      target="_blank"
                      rel="noreferrer"
                      title={t('table.openFile')}
                      className="rounded p-1.5 text-ink-muted hover:bg-black/5 hover:text-ink"
                    >
                      <Eye size={15} />
                    </a>
                    <button
                      onClick={() => onDelete(doc.id)}
                      title={t('table.remove')}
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

      </DropZone>

      {documents.length > 0 && (
        <div className="flex items-center justify-between border-t border-line px-3 py-1.5 text-[12px] text-ink-muted">
          <span>
            {t('table.docSummary', {
              n: documents.length,
              p: documents.reduce((sum, d) => sum + d.page_count, 0),
            })}
          </span>
          <span>{t('table.docFooterHint')}</span>
        </div>
      )}
    </section>
  );
}
