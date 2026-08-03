'use client';
import type { ValidationReport } from '@/lib/client/api';
import { Alert, Check, Info, Spinner } from '../icons';
import { Modal } from '../Modal';

/**
 * הבדיקות שרצות לפני ההפקה. שגיאה חוסמת את יצירת הכרך; אזהרה אינה
 * חוסמת, אך מוצגת כדי שהמשתמש יחליט.
 */

interface Props {
  report: ValidationReport | null;
  loading: boolean;
  generating: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

const CHECKLIST = [
  'נספח ללא קובץ',
  'קובץ פגום או מוגן בסיסמה',
  'עמודים בגדלים שונים או מסובבים',
  'התאמת תוכן העניינים למספרי העמודים',
  'תווית לכל נספח, מספר לכל עמוד',
  'סימון כפול או שם נספח ארוך מדי',
  'מסמך שאינו בפורמט A4',
];

export function PreflightDialog({ report, loading, generating, onClose, onConfirm }: Props) {
  const errors = report?.issues.filter((i) => i.severity === 'error') ?? [];
  const warnings = report?.issues.filter((i) => i.severity === 'warning') ?? [];
  const clean = !loading && errors.length === 0 && warnings.length === 0;

  return (
    <Modal
      title="בדיקה לפני הפקה"
      subtitle={
        report?.layout
          ? `${report.layout.total_pages} עמודים · ${report.layout.toc_pages} עמודי תוכן עניינים · ${report.layout.annexes.length} נספחים`
          : undefined
      }
      onClose={onClose}
      footer={
        <>
          <button className="btn-outline" onClick={onClose}>
            סגור
          </button>
          <button
            className="btn-primary"
            onClick={onConfirm}
            disabled={loading || generating || errors.length > 0}
          >
            {generating && <Spinner size={14} />}
            {errors.length > 0 ? 'יש לתקן שגיאות' : warnings.length > 0 ? 'הפק בכל זאת' : 'הפק כרך'}
          </button>
        </>
      }
    >
      {loading && (
        <div className="flex items-center justify-center gap-2 py-10 text-[13px] text-ink-muted">
          <Spinner size={18} className="text-brand" />
          בודק את הקבצים ומחשב את מספרי העמודים…
        </div>
      )}

      {!loading && clean && (
        <div className="flex flex-col items-center gap-2 py-8 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <Check size={22} />
          </span>
          <p className="text-[14px] font-semibold">כל הבדיקות עברו</p>
          <p className="text-[12px] text-ink-muted">הכרך מוכן להפקה.</p>
        </div>
      )}

      {!loading && !clean && (
        <div className="space-y-4">
          {errors.length > 0 && (
            <section>
              <h3 className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-rose-700">
                <Alert size={15} />
                שגיאות חוסמות ({errors.length})
              </h3>
              <ul className="space-y-1.5">
                {errors.map((issue, i) => (
                  <li
                    key={`${issue.code}-${i}`}
                    className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-[13px]"
                  >
                    {issue.target && <span className="font-semibold">{issue.target}: </span>}
                    {issue.message}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {warnings.length > 0 && (
            <section>
              <h3 className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-amber-700">
                <Info size={15} />
                אזהרות ({warnings.length})
              </h3>
              <ul className="space-y-1.5">
                {warnings.map((issue, i) => (
                  <li
                    key={`${issue.code}-${i}`}
                    className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[13px]"
                  >
                    {issue.target && <span className="font-semibold">{issue.target}: </span>}
                    {issue.message}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {!loading && (
        <details className="mt-5 rounded-md border border-line px-3 py-2">
          <summary className="cursor-pointer text-[12px] font-semibold text-ink-muted">
            מה נבדק
          </summary>
          <ul className="mt-2 list-inside list-disc space-y-0.5 text-[12px] text-ink-muted">
            {CHECKLIST.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </details>
      )}
    </Modal>
  );
}
