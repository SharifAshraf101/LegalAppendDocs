'use client';
import type { ValidationReport } from '@/lib/client/api';
import { useI18n } from '@/lib/i18n';
import type { ValidationIssue } from '@/lib/types';
import { Alert, Check, Info, Spinner } from '../icons';
import { Modal } from '../Modal';

/**
 * הבדיקות שרצות לפני ההפקה. שגיאה חוסמת את יצירת הכרך; אזהרה אינה
 * חוסמת, אך מוצגת כדי שהמשתמש יחליט.
 *
 * הממצאים מגיעים מהשרת עם קוד ופרמטרים, והתרגום נעשה כאן — כך אותה
 * בדיקה מוצגת בשפת הממשק שנבחרה.
 */

interface Props {
  report: ValidationReport | null;
  loading: boolean;
  generating: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

const CHECKS = [
  'preflight.check1',
  'preflight.check2',
  'preflight.check3',
  'preflight.check4',
  'preflight.check5',
  'preflight.check6',
  'preflight.check7',
] as const;

export function PreflightDialog({ report, loading, generating, onClose, onConfirm }: Props) {
  const { t, tr } = useI18n();

  const errors = report?.issues.filter((i) => i.severity === 'error') ?? [];
  const warnings = report?.issues.filter((i) => i.severity === 'warning') ?? [];
  const clean = !loading && errors.length === 0 && warnings.length === 0;

  const describe = (issue: ValidationIssue) =>
    tr(`issue.${issue.code}`, issue.params, issue.message);

  const list = (issues: ValidationIssue[], tone: 'error' | 'warning') => (
    <ul className="space-y-1.5">
      {issues.map((issue, i) => (
        <li
          key={`${issue.code}-${i}`}
          className={`rounded-md border px-3 py-2 text-[13px] ${
            tone === 'error'
              ? 'border-rose-200 bg-rose-50'
              : 'border-amber-200 bg-amber-50'
          }`}
        >
          {issue.target && <span className="font-semibold">{issue.target}: </span>}
          {describe(issue)}
        </li>
      ))}
    </ul>
  );

  return (
    <Modal
      title={t('preflight.title')}
      subtitle={
        report?.layout
          ? t('preflight.subtitle', {
              pages: report.layout.total_pages,
              toc: report.layout.toc_pages,
              annexes: report.layout.annexes.length,
            })
          : undefined
      }
      onClose={onClose}
      footer={
        <>
          <button className="btn-outline" onClick={onClose}>
            {t('common.close')}
          </button>
          <button
            className="btn-primary"
            onClick={onConfirm}
            disabled={loading || generating || errors.length > 0}
          >
            {generating && <Spinner size={14} />}
            {errors.length > 0
              ? t('preflight.fixFirst')
              : warnings.length > 0
                ? t('preflight.generateAnyway')
                : t('preflight.generate')}
          </button>
        </>
      }
    >
      {loading && (
        <div className="flex items-center justify-center gap-2 py-10 text-[13px] text-ink-muted">
          <Spinner size={18} className="text-brand" />
          {t('preflight.checking')}
        </div>
      )}

      {!loading && clean && (
        <div className="flex flex-col items-center gap-2 py-8 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <Check size={22} />
          </span>
          <p className="text-[14px] font-semibold">{t('preflight.allPassed')}</p>
          <p className="text-[12px] text-ink-muted">{t('preflight.readyMsg')}</p>
        </div>
      )}

      {!loading && !clean && (
        <div className="space-y-4">
          {errors.length > 0 && (
            <section>
              <h3 className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-rose-700">
                <Alert size={15} />
                {t('preflight.errors', { n: errors.length })}
              </h3>
              {list(errors, 'error')}
            </section>
          )}

          {warnings.length > 0 && (
            <section>
              <h3 className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-amber-700">
                <Info size={15} />
                {t('preflight.warnings', { n: warnings.length })}
              </h3>
              {list(warnings, 'warning')}
            </section>
          )}
        </div>
      )}

      {!loading && (
        <details className="mt-5 rounded-md border border-line px-3 py-2">
          <summary className="cursor-pointer text-[12px] font-semibold text-ink-muted">
            {t('preflight.whatChecked')}
          </summary>
          <ul className="mt-2 list-inside list-disc space-y-0.5 text-[12px] text-ink-muted">
            {CHECKS.map((key) => (
              <li key={key}>{t(key)}</li>
            ))}
          </ul>
        </details>
      )}
    </Modal>
  );
}
