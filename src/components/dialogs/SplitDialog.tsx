'use client';
import { useState } from 'react';
import type { PackageDocument } from '@/lib/types';
import { CheckRow, Field, Modal } from '../Modal';
import { Plus, Spinner, Trash } from '../icons';

/**
 * פיצול מסמך אחד למספר נספחים לפי טווחי עמודים — למקרה שכל המוצגים
 * נסרקו לקובץ אחד.
 */

interface Row {
  from: string;
  to: string;
  title: string;
}

export function SplitDialog({
  documents,
  onClose,
  onSplit,
}: {
  documents: PackageDocument[];
  onClose: () => void;
  onSplit: (
    documentId: string,
    ranges: Array<{ from: number; to: number; title: string }>,
    removeSource: boolean
  ) => Promise<void>;
}) {
  const [docId, setDocId] = useState(documents[0]?.id ?? '');
  const [rows, setRows] = useState<Row[]>([{ from: '1', to: '', title: '' }]);
  const [removeSource, setRemoveSource] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const doc = documents.find((d) => d.id === docId);
  const total = doc?.page_count ?? 0;

  const update = (index: number, patch: Partial<Row>) =>
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)));

  const submit = async () => {
    setError(null);
    const ranges = rows.map((r) => ({
      from: Number(r.from),
      to: Number(r.to),
      title: r.title,
    }));

    const bad = ranges.find(
      (r) =>
        !Number.isInteger(r.from) ||
        !Number.isInteger(r.to) ||
        r.from < 1 ||
        r.to > total ||
        r.from > r.to
    );
    if (bad) {
      setError(`טווח לא תקין: ${bad.from || '?'}–${bad.to || '?'}. הקובץ מכיל ${total} עמודים.`);
      return;
    }

    setBusy(true);
    try {
      await onSplit(docId, ranges, removeSource);
      onClose();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title="פיצול לנספחים"
      subtitle="מחלק קובץ אחד לנספחים נפרדים לפי טווחי עמודים"
      onClose={onClose}
      footer={
        <>
          <button className="btn-outline" onClick={onClose}>
            ביטול
          </button>
          <button className="btn-primary" onClick={submit} disabled={busy || !docId}>
            {busy && <Spinner size={14} />}
            צור {rows.length} נספחים
          </button>
        </>
      }
    >
      {documents.length === 0 ? (
        <p className="py-8 text-center text-[13px] text-ink-muted">
          יש להעלות תחילה מסמך לחלק הראשי.
        </p>
      ) : (
        <div className="space-y-4">
          <Field label="הקובץ לפיצול" hint={doc ? `${total} עמודים` : undefined}>
            <select className="field" value={docId} onChange={(e) => setDocId(e.target.value)}>
              {documents.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title} ({d.page_count} עמ׳)
                </option>
              ))}
            </select>
          </Field>

          <div>
            <div className="mb-1.5 grid grid-cols-[70px_70px_1fr_32px] gap-2 text-[12px] font-semibold text-ink-muted">
              <span>מעמוד</span>
              <span>עד עמוד</span>
              <span>שם הנספח</span>
              <span />
            </div>
            <div className="space-y-1.5">
              {rows.map((row, i) => (
                <div key={i} className="grid grid-cols-[70px_70px_1fr_32px] items-center gap-2">
                  <input
                    className="field"
                    type="number"
                    min={1}
                    max={total}
                    value={row.from}
                    onChange={(e) => update(i, { from: e.target.value })}
                  />
                  <input
                    className="field"
                    type="number"
                    min={1}
                    max={total}
                    value={row.to}
                    onChange={(e) => update(i, { to: e.target.value })}
                  />
                  <input
                    className="field"
                    placeholder="ריק = שם אוטומטי"
                    value={row.title}
                    onChange={(e) => update(i, { title: e.target.value })}
                  />
                  <button
                    onClick={() => setRows((prev) => prev.filter((_, k) => k !== i))}
                    disabled={rows.length === 1}
                    className="rounded p-1.5 text-ink-muted hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                    title="הסר טווח"
                  >
                    <Trash size={15} />
                  </button>
                </div>
              ))}
            </div>

            <button
              onClick={() => {
                const last = rows[rows.length - 1];
                const next = String(Math.min(total, (Number(last?.to) || 0) + 1) || 1);
                setRows((prev) => [...prev, { from: next, to: '', title: '' }]);
              }}
              className="btn-ghost mt-2 h-8 px-2 text-[12px]"
            >
              <Plus size={14} />
              הוסף טווח
            </button>
          </div>

          <CheckRow
            label="הסר את הקובץ המקורי מהמסמכים הראשיים"
            hint="בחר כשהקובץ שימש רק כמכל לנספחים"
            checked={removeSource}
            onChange={setRemoveSource}
          />

          {error && (
            <p className="rounded-md bg-rose-50 px-3 py-2 text-[13px] text-rose-700">{error}</p>
          )}
        </div>
      )}
    </Modal>
  );
}
