'use client';
import { useEffect, useState } from 'react';
import { api, type PackageSummary } from '@/lib/client/api';
import { useI18n, type MessageKey } from '@/lib/i18n';
import { Spinner, Trash } from '../icons';
import { Modal } from '../Modal';

/** רשימת ההליכים השמורים, לפתיחה או למחיקה */

const STATUS: Record<string, MessageKey> = {
  draft: 'status.draft',
  generating: 'status.generating',
  ready: 'status.ready',
  failed: 'status.failed',
};

export function PackagesDialog({
  currentId,
  onClose,
  onOpen,
  onNew,
}: {
  currentId: string | null;
  onClose: () => void;
  onOpen: (id: string) => void;
  onNew: () => void;
}) {
  const { t } = useI18n();
  const [items, setItems] = useState<PackageSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    api
      .listPackages()
      .then(setItems)
      .catch((e) => setError(e.message));
  };

  useEffect(load, []);

  const remove = async (id: string) => {
    if (!confirm(t('packages.confirmDelete'))) return;
    try {
      await api.deletePackage(id);
      load();
    } catch (e: any) {
      setError(e.message);
    }
  };

  return (
    <Modal
      title={t('packages.title')}
      onClose={onClose}
      footer={
        <button className="btn-primary" onClick={onNew}>
          {t('packages.new')}
        </button>
      }
    >
      {error && <p className="mb-3 rounded-md bg-rose-50 px-3 py-2 text-[13px] text-rose-700">{error}</p>}

      {items === null && (
        <div className="flex justify-center py-10">
          <Spinner size={22} className="text-brand" />
        </div>
      )}

      {items?.length === 0 && (
        <p className="py-10 text-center text-[13px] text-ink-muted">{t('packages.empty')}</p>
      )}

      {items && items.length > 0 && (
        <ul className="divide-y divide-line">
          {items.map((pkg) => (
            <li
              key={pkg.id}
              className={`group flex items-center gap-3 px-2 py-2.5 ${
                pkg.id === currentId ? 'bg-brand-soft/60' : 'hover:bg-slate-50'
              }`}
            >
              <button onClick={() => onOpen(pkg.id)} className="min-w-0 flex-1 text-start">
                <p className="truncate text-[13px] font-semibold">{pkg.title}</p>
                <p className="truncate text-[12px] text-ink-muted">
                  {[pkg.case_number, pkg.court_name].filter(Boolean).join(' · ') ||
                    t('packages.noCase')}
                  {' · '}
                  {t('packages.counts', { docs: pkg.document_count, annexes: pkg.annex_count })}
                </p>
              </button>
              <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-ink-muted">
                {STATUS[pkg.status] ? t(STATUS[pkg.status]) : pkg.status}
              </span>
              <button
                onClick={() => remove(pkg.id)}
                className="shrink-0 rounded p-1.5 text-ink-muted opacity-0 hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100"
                title={t('packages.delete')}
              >
                <Trash size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
