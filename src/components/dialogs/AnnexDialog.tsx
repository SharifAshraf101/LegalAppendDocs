'use client';
import { useState } from 'react';
import { formatBytes } from '@/lib/labels';
import { useI18n } from '@/lib/i18n';
import { viewInTab } from '@/lib/client/transport';
import type { AnnexView, StampPosition, StampScope } from '@/lib/types';
import { CheckRow, Field, Modal } from '../Modal';
import { AddFilesButton } from '../workspace/DropZone';
import { Grip, Trash } from '../icons';
import { useDragReorder } from '@/lib/client/useDragReorder';

/**
 * עריכת נספח בודד: הפרטים, הקבצים וסדרם, והגדרות התווית ודף ההסבר
 * החורגות מברירת המחדל של החבילה.
 */

const POSITIONS: Array<{ value: StampPosition; key: 'pos.leftTop' | 'pos.rightTop' | 'pos.leftBottom' | 'pos.rightBottom' }> = [
  { value: 'left-top', key: 'pos.leftTop' },
  { value: 'right-top', key: 'pos.rightTop' },
  { value: 'left-bottom', key: 'pos.leftBottom' },
  { value: 'right-bottom', key: 'pos.rightBottom' },
];

interface Props {
  annex: AnnexView;
  onClose: () => void;
  onPatch: (patch: Record<string, unknown>) => Promise<void> | void;
  onAddFiles: (files: File[]) => Promise<void> | void;
  onRemoveFile: (fileId: string) => Promise<void> | void;
  onReorderFiles: (order: string[]) => Promise<void> | void;
}

export function AnnexDialog({
  annex,
  onClose,
  onPatch,
  onAddFiles,
  onRemoveFile,
  onReorderFiles,
}: Props) {
  const { t } = useI18n();
  const [form, setForm] = useState({
    title: annex.title ?? '',
    description: annex.description ?? '',
    doc_date: annex.doc_date ?? '',
    label_override: annex.label_override ?? '',
    separator_enabled: annex.separator_enabled !== false,
    stamp_enabled: annex.stamp_enabled !== false,
    include_in_toc: annex.include_in_toc !== false,
    stamp_position: (annex.stamp_position ?? '') as StampPosition | '',
    stamp_scope: (annex.stamp_scope ?? '') as StampScope | '',
  });
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const { rowProps } = useDragReorder(
    annex.files.map((f) => f.id),
    (order) => void onReorderFiles(order)
  );

  const save = async () => {
    setSaving(true);
    try {
      await onPatch({
        ...form,
        doc_date: form.doc_date || null,
        label_override: form.label_override.trim() || null,
        stamp_position: form.stamp_position || null,
        stamp_scope: form.stamp_scope || null,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={t('annexDlg.title', { label: annex.annex_label })}
      subtitle={t('annexDlg.subtitle', { files: annex.file_count, pages: annex.page_count })}
      onClose={onClose}
      width="max-w-3xl"
      footer={
        <>
          <button className="btn-outline" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button className="btn-primary" onClick={save} disabled={saving}>
            {t('common.save')}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-4">
          <Field label={t('annexDlg.name')} className="col-span-2">
            <input
              className="field"
              value={form.title}
              onChange={(e) => set('title', e.target.value)}
              placeholder={t('annexDlg.namePlaceholder')}
            />
          </Field>

          <Field
            label={t('annexDlg.description')}
            className="col-span-2"
            hint={t('annexDlg.descriptionHint')}
          >
            <textarea
              className="field"
              rows={3}
              value={form.description}
              onChange={(e) => set('description', e.target.value)}
            />
          </Field>

          <Field label={t('annexDlg.date')}>
            <input
              type="date"
              className="field"
              value={form.doc_date ?? ''}
              onChange={(e) => set('doc_date', e.target.value)}
            />
          </Field>

          <Field
            label={t('annexDlg.marking')}
            hint={t('annexDlg.markingHint', { label: annex.annex_label })}
          >
            <input
              className="field"
              value={form.label_override}
              onChange={(e) => set('label_override', e.target.value)}
              placeholder={annex.annex_label}
            />
          </Field>
        </div>

        {/* קבצים */}
        <section className="rounded-md border border-line">
          <header className="flex items-center justify-between border-b border-line px-3 py-2">
            <h3 className="text-[13px] font-semibold">{t('annexDlg.files')}</h3>
            <AddFilesButton
              onFiles={(files) => void onAddFiles(files)}
              label={t('annexDlg.addFile')}
              className="btn-outline h-8 px-3 text-[12px]"
            />
          </header>

          {annex.files.length === 0 ? (
            <p className="px-3 py-6 text-center text-[13px] text-ink-muted">
              {t('annexDlg.noFiles')}
            </p>
          ) : (
            <ul className="divide-y divide-line/70">
              {annex.files.map((file) => {
                const drag = rowProps(file.id);
                return (
                  <li
                    key={file.id}
                    {...drag}
                    className={`group flex items-center gap-2 px-3 py-2 text-[13px] hover:bg-slate-50 ${drag.className}`}
                  >
                    <span className="cursor-grab text-ink-faint" title={t('annexDlg.dragFiles')}>
                      <Grip size={14} />
                    </span>
                    <a
                      href={`/api/files/${file.file_url}`}
                      onClick={viewInTab(`/api/files/${file.file_url}`, file.file_name)}
                      target="_blank"
                      rel="noreferrer"
                      className="min-w-0 flex-1 truncate hover:text-brand hover:underline"
                    >
                      {file.file_name}
                    </a>
                    <span className="shrink-0 tabular-nums text-ink-muted">
                      {t('annexDlg.pagesShort', { n: file.page_count })}
                    </span>
                    <span className="w-16 shrink-0 text-end tabular-nums text-ink-muted">
                      {formatBytes(file.size_bytes)}
                    </span>
                    <button
                      onClick={() => void onRemoveFile(file.id)}
                      className="rounded p-1 text-ink-muted opacity-0 hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100"
                      title={t('annexDlg.removeFile')}
                    >
                      <Trash size={14} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* חריגות מברירת המחדל */}
        <section className="grid grid-cols-2 gap-x-6 gap-y-1">
          <div>
            <CheckRow
              label={t('annexDlg.separator')}
              checked={form.separator_enabled}
              onChange={(v) => set('separator_enabled', v)}
            />
            <CheckRow
              label={t('annexDlg.stamp')}
              checked={form.stamp_enabled}
              onChange={(v) => set('stamp_enabled', v)}
            />
            <CheckRow
              label={t('annexDlg.inToc')}
              checked={form.include_in_toc}
              onChange={(v) => set('include_in_toc', v)}
            />
          </div>

          <div className="space-y-3">
            <Field label={t('annexDlg.stampPos')}>
              <select
                className="field"
                value={form.stamp_position}
                onChange={(e) => set('stamp_position', e.target.value as StampPosition | '')}
              >
                <option value="">{t('annexDlg.byPackage')}</option>
                {POSITIONS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {t(p.key)}
                  </option>
                ))}
              </select>
            </Field>

            <Field label={t('annexDlg.stampScope')}>
              <select
                className="field"
                value={form.stamp_scope}
                onChange={(e) => set('stamp_scope', e.target.value as StampScope | '')}
              >
                <option value="">{t('annexDlg.byPackage')}</option>
                <option value="first">{t('annexDlg.scopeFirst')}</option>
                <option value="all">{t('annexDlg.scopeAll')}</option>
              </select>
            </Field>
          </div>
        </section>
      </div>
    </Modal>
  );
}
