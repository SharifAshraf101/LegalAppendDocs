'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, type UploadOutcome, type ValidationReport } from '@/lib/client/api';
import { apiFetch, hostWindow, openApiUrl, requestFromCase } from '@/lib/client/transport';
import { useI18n } from '@/lib/i18n';
import { CATALOGUES } from '@/lib/i18n/messages';
import { MAX_ANNEXES } from '@/lib/limits';
import type { AnnexView, PackageLayout, PackageState, PleadingPackage } from '@/lib/types';
import { useToast } from '../Toasts';
import { Gear, Spinner } from '../icons';
import { Modal } from '../Modal';
import { AnnexDialog } from '../dialogs/AnnexDialog';
import { HelpDialog } from '../dialogs/HelpDialog';
import { LanguageDialog } from '../dialogs/LanguageDialog';
import { PackagesDialog } from '../dialogs/PackagesDialog';
import { PreflightDialog } from '../dialogs/PreflightDialog';
import { SettingsDialog, type SettingsTab } from '../dialogs/SettingsDialog';
import { AnnexesPanel } from './AnnexesPanel';
import { BottomBar } from './BottomBar';
import { AddFilesButton } from './DropZone';
import { MainDocumentsPanel } from './MainDocumentsPanel';
import { Rail } from './Rail';
import { TitleBar } from './TitleBar';
import { Toggle } from './Toggle';

const STORAGE_KEY = 'annexes.activePackage';
/** חבילה שסגירת החלון אושרה עבורה, וממתינה למחיקה בפתיחה הבאה */
const RESET_KEY = 'annexes.pendingReset';

type Dialog =
  | { kind: 'none' }
  | { kind: 'settings'; tab: SettingsTab }
  | { kind: 'annex'; annex: AnnexView }
  | { kind: 'packages' }
  | { kind: 'preflight' }
  | { kind: 'reset' }
  | { kind: 'language' }
  | { kind: 'help' };

export function Workspace() {
  const toast = useToast();
  const { t, locale } = useI18n();

  const [packageId, setPackageId] = useState<string | null>(null);
  const [state, setState] = useState<PackageState | null>(null);
  const [layout, setLayout] = useState<PackageLayout | null>(null);
  const [dialog, setDialog] = useState<Dialog>({ kind: 'none' });

  const [uploadingMain, setUploadingMain] = useState(false);
  const [uploadingAnnex, setUploadingAnnex] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);

  const [progress, setProgress] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const [report, setReport] = useState<ValidationReport | null>(null);
  const [validating, setValidating] = useState(false);

  const layoutTimer = useRef<number | null>(null);

  /* ── טעינה ראשונית ── */

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        // סגירה קודמת שאושרה אך בקשת המחיקה שלה לא הספיקה להגיע לשרת
        const pending = window.localStorage.getItem(RESET_KEY);
        if (pending) {
          await api.deletePackage(pending).catch(() => {});
          window.localStorage.removeItem(RESET_KEY);
        }

        const list = await api.listPackages();
        if (cancelled) return;
        const stored = window.localStorage.getItem(STORAGE_KEY);
        const chosen =
          (stored && list.find((p) => p.id === stored)?.id) ?? list[0]?.id ?? null;
        if (chosen) {
          setPackageId(chosen);
        } else {
          const created = await api.createPackage(t('rail.new'));
          if (!cancelled) setPackageId(created.id);
        }
      } catch (err: any) {
        if (!cancelled) toast.error(err.message);
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (packageId) window.localStorage.setItem(STORAGE_KEY, packageId);
  }, [packageId]);

  /* ── סגירה אחרי הפקה: אזהרה, ואם אושרה — מחיקת המסמכים ── */

  const generated = Boolean(state?.package.final_pdf_url);

  useEffect(() => {
    if (!packageId || !generated) return;

    // הדפדפן מציג כאן נוסח אזהרה משלו; לא ניתן להחליף אותו בטקסט אחר
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };

    // מגיעים לכאן רק אם המשתמש אישר את הסגירה
    const wipe = () => {
      window.localStorage.setItem(RESET_KEY, packageId);
      void apiFetch(`/api/packages/${packageId}`, { method: 'DELETE', keepalive: true }).catch(() => {});
    };

    window.addEventListener('beforeunload', warn);
    window.addEventListener('pagehide', wipe);
    return () => {
      window.removeEventListener('beforeunload', warn);
      window.removeEventListener('pagehide', wipe);
    };
  }, [packageId, generated]);

  /* ── רענון מצב וחישוב פריסה ── */

  const refreshLayout = useCallback(
    async (id: string) => {
      setCalculating(true);
      try {
        setLayout(await api.layout(id));
      } catch (err: any) {
        // חישוב יכול להיכשל כשקובץ פגום; הבדיקות לפני ההפקה יסבירו למה
        setLayout(null);
        console.warn('layout failed:', err.message);
      } finally {
        setCalculating(false);
      }
    },
    []
  );

  const scheduleLayout = useCallback(
    (id: string) => {
      if (layoutTimer.current) window.clearTimeout(layoutTimer.current);
      layoutTimer.current = window.setTimeout(() => void refreshLayout(id), 350);
    },
    [refreshLayout]
  );

  const refresh = useCallback(
    async (recalculate = true) => {
      if (!packageId) return;
      try {
        const next = await api.getState(packageId);
        setState(next);
        if (recalculate) scheduleLayout(packageId);
      } catch (err: any) {
        toast.error(err.message);
      }
    },
    [packageId, scheduleLayout, toast]
  );

  useEffect(() => {
    if (packageId) void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [packageId]);

  /* ── עזרים ── */

  const reportFailures = (outcome: UploadOutcome | undefined) => {
    outcome?.failed?.forEach((f) => toast.error(`${f.file_name}: ${f.error}`));
  };

  const run = useCallback(
    async (action: () => Promise<unknown>, successMessage?: string) => {
      try {
        await action();
        await refresh();
        if (successMessage) toast.success(successMessage);
      } catch (err: any) {
        toast.error(err.message);
      }
    },
    [refresh, toast]
  );

  const patchPackage = useCallback(
    async (patch: Partial<PleadingPackage>) => {
      if (!packageId) return;
      setSaving(true);
      try {
        await api.updatePackage(packageId, patch);
        await refresh();
      } catch (err: any) {
        toast.error(err.message);
      } finally {
        setSaving(false);
      }
    },
    [packageId, refresh, toast]
  );

  /* ── פעולות ── */

  const uploadMain = async (files: File[]) => {
    if (!packageId) return;
    setUploadingMain(true);
    try {
      const outcome = await api.uploadDocuments(packageId, files);
      reportFailures(outcome);
      await refresh();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setUploadingMain(false);
    }
  };

  const uploadAnnexes = async (files: File[]) => {
    if (!packageId) return;

    // עד MAX_ANNEXES מסמכים נלווים; עודפים נחתכים עם הודעה אחת
    const remaining = MAX_ANNEXES - (state?.annexes.length ?? 0);
    if (remaining <= 0) {
      toast.error(t('annex.limitReached', { max: MAX_ANNEXES }));
      return;
    }
    if (files.length > remaining) {
      toast.info(
        t('annex.limitPartial', {
          added: remaining,
          skipped: files.length - remaining,
          max: MAX_ANNEXES,
        })
      );
      files = files.slice(0, remaining);
    }

    setUploadingAnnex(true);
    try {
      const outcome = await api.uploadAnnexes(packageId, files);
      reportFailures(outcome);
      await refresh();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setUploadingAnnex(false);
    }
  };

  /* ── מסמכים שנבחרו מתיק לקוח במערכת המארחת ── */

  // הכפתור "הוספה מתיקי לקוח" מוצג רק כשהמערכת מוצגת בתוך מערכת ניהול המשרד
  const [hosted, setHosted] = useState(false);
  useEffect(() => setHosted(hostWindow() !== null), []);

  const uploaders = useRef({ main: uploadMain, annex: uploadAnnexes });
  uploaders.current = { main: uploadMain, annex: uploadAnnexes };

  useEffect(() => {
    const host = hostWindow();
    if (!host) return;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== host) return;
      const data = event.data as { type?: string; target?: string; files?: unknown } | null;
      if (data?.type !== 'annexes:add-files' || !Array.isArray(data.files)) return;
      const files = data.files.filter((f): f is File => f instanceof File);
      if (files.length === 0) return;
      void uploaders.current[data.target === 'main' ? 'main' : 'annex'](files);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  // בתוך מערכת מארחת, שפתה קובעת גם את שפת המסמך המופק — כל עוד ההליך
  // ריק. הליך שכבר נוספו לו מסמכים שומר על השפה שנבחרה לו.
  const emptyCase = state ? state.documents.length === 0 && state.annexes.length === 0 : false;
  const docLanguage = state?.package.language;
  useEffect(() => {
    if (!hosted || !emptyCase || !docLanguage || docLanguage === locale) return;
    void patchPackage({ language: locale });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hosted, emptyCase, docLanguage, locale]);

  const generate = async () => {
    if (!packageId) return;
    setGenerating(true);
    setProgress(2);
    setNote(t('progress.start'));

    const poll = window.setInterval(async () => {
      try {
        const job = await api.job(packageId);
        if (job && job.status === 'running') {
          setProgress(job.progress);
          setNote(job.note);
        }
      } catch {
        /* דגימה כושלת אינה עוצרת את ההפקה */
      }
    }, 600);

    try {
      const result = await api.generate(packageId);
      setProgress(100);
      setNote(t('progress.done'));
      result.warnings?.forEach((w) => toast.info(w.message));
      toast.success(t('toast.generated', { n: result.total_pages }));
      setLayout(result.layout);
      setDialog({ kind: 'none' });
      await refresh(false);
      await openApiUrl(result.download_url, result.file_name).catch((err) => toast.error(err.message));
    } catch (err: any) {
      setProgress(0);
      setNote(null);
      toast.error(err.message);
    } finally {
      window.clearInterval(poll);
      setGenerating(false);
    }
  };

  const openPreflight = async () => {
    if (!packageId) return;
    setDialog({ kind: 'preflight' });
    setValidating(true);
    setReport(null);
    try {
      const next = await api.validate(packageId);
      setReport(next);
      if (next.layout) setLayout(next.layout);
    } catch (err: any) {
      toast.error(err.message);
      setDialog({ kind: 'none' });
    } finally {
      setValidating(false);
    }
  };

  const preview = async () => {
    if (!packageId) return;
    setPreviewing(true);
    setNote(t('progress.preview'));
    try {
      const res = await apiFetch(`/api/packages/${packageId}/preview`);
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? t('toast.previewFailed'));
      }
      const url = URL.createObjectURL(await res.blob());
      window.open(url, '_blank');
      // שחרור מאוחר: החלון החדש עדיין קורא מה-blob ברגע הפתיחה
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setNote(null);
      setPreviewing(false);
    }
  };

  const openPackage = (id: string) => {
    setPackageId(id);
    setState(null);
    setLayout(null);
    setDialog({ kind: 'none' });
  };

  const createPackage = async () => {
    // אחרי הפקה, מסמך חדש מוחק את הנוכחי — ולכן נדרש אישור
    if (state?.package.final_pdf_url) {
      setDialog({ kind: 'reset' });
      return;
    }
    try {
      const created = await api.createPackage(t('rail.new'));
      openPackage(created.id);
      toast.success(t('toast.packageCreated'));
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const resetAndCreate = async () => {
    if (!packageId) return;
    setResetting(true);
    try {
      await api.deletePackage(packageId);
      const created = await api.createPackage(t('rail.new'));
      openPackage(created.id);
      toast.success(t('toast.reset'));
    } catch (err: any) {
      toast.error(err.message);
      setDialog({ kind: 'none' });
      await refresh();
    } finally {
      setResetting(false);
    }
  };

  /* ── תצוגה ── */

  if (!state) {
    return (
      <div className="flex h-screen flex-col">
        <TitleBar />
        <div className="flex flex-1 items-center justify-center gap-2 text-[14px] text-ink-muted">
          <Spinner size={20} className="text-brand" />
          {t('app.loading')}
        </div>
      </div>
    );
  }

  const pkg = state.package;
  // שם ברירת המחדל של הליך נשמר בשפה שבה נוצר; מוצג בשפת הממשק הנוכחית
  const isDefaultTitle =
    Object.values(CATALOGUES).some((c) => c['rail.new'] === pkg.title) ||
    // שמות ברירת המחדל הקודמים, של הליכים שנוצרו לפני שינוי הנוסח
    ['הליך חדש', 'دعوى جديدة', 'New case'].includes(pkg.title);
  const subtitle = [isDefaultTitle ? t('rail.new') : pkg.title, pkg.case_number, pkg.court_name]
    .filter(Boolean)
    .join(' · ');
  const canGenerate = state.documents.length > 0 || state.annexes.length > 0;

  return (
    <div className="flex h-screen flex-col">
      <TitleBar
        subtitle={subtitle}
        onSubtitleClick={() => setDialog({ kind: 'settings', tab: 'case' })}
      />

      <div className="flex min-h-0 flex-1">
        <Rail
          saving={saving}
          onNew={createPackage}
          onOpen={() => setDialog({ kind: 'packages' })}
          onSave={() => {
            void refresh();
            toast.success(t('toast.draftSaved'));
          }}
          onNumbering={() => setDialog({ kind: 'settings', tab: 'numbering' })}
          onTypography={() => setDialog({ kind: 'language' })}
          onHelp={() => setDialog({ kind: 'help' })}
        />

        <main className="flex min-w-0 flex-1 flex-col overflow-y-auto px-6 pt-4">
          {/* ── מסמכים עיקריים ── */}
          <div className="mb-2.5 flex items-center gap-2">
            <h2 className="section-title text-[15px] font-semibold">{t('section.main')}</h2>
            <AddFilesButton onFiles={uploadMain} disabled={uploadingMain} />
            {hosted && (
              <button
                type="button"
                className="btn-primary"
                disabled={uploadingMain}
                onClick={() => requestFromCase('main')}
              >
                {t('btn.addFromCase')}
              </button>
            )}
          </div>

          <MainDocumentsPanel
            documents={state.documents}
            layout={layout}
            busy={uploadingMain}
            onUpload={uploadMain}
            onReorder={(order) => void run(() => api.reorderDocuments(pkg.id, order))}
            onPatch={(docId, patch) => void run(() => api.updateDocument(pkg.id, docId, patch))}
            onDelete={(docId) => void run(() => api.deleteDocument(pkg.id, docId), t('toast.docRemoved'))}
          />

          {/* ── מסמכים נלווים ── */}
          <div className="mb-2.5 mt-5 flex items-center gap-2">
            <h2 className="section-title text-[15px] font-semibold">{t('section.annex')}</h2>
            <AddFilesButton
              onFiles={uploadAnnexes}
              disabled={uploadingAnnex || state.annexes.length >= MAX_ANNEXES}
            />
            {hosted && (
              <button
                type="button"
                className="btn-primary"
                disabled={uploadingAnnex || state.annexes.length >= MAX_ANNEXES}
                onClick={() => requestFromCase('annex')}
              >
                {t('btn.addFromCase')}
              </button>
            )}
            <span
              dir="ltr"
              className={`text-[12px] tabular-nums ${
                state.annexes.length >= MAX_ANNEXES ? 'font-semibold text-rose-600' : 'text-ink-muted'
              }`}
              title={t('annex.limitReached', { max: MAX_ANNEXES })}
            >
              {state.annexes.length}/{MAX_ANNEXES}
            </span>

            <div className="flex-1" />

            <Toggle
              label={t('toggle.toc')}
              checked={pkg.toc_enabled}
              onChange={(v) => void patchPackage({ toc_enabled: v })}
            />
            <Toggle
              label={t('toggle.cover')}
              title={t('toggle.coverHint')}
              checked={pkg.separator_enabled}
              onChange={(v) => void patchPackage({ separator_enabled: v })}
            />
            <Toggle
              label={t('toggle.stamp')}
              title={t('toggle.stampHint')}
              checked={pkg.stamp_enabled}
              onChange={(v) => void patchPackage({ stamp_enabled: v })}
            />

            <button
              onClick={() => setDialog({ kind: 'settings', tab: 'structure' })}
              className="rounded p-1.5 text-ink hover:bg-black/5"
              title={t('settings.title')}
            >
              <Gear size={20} />
            </button>
          </div>

          <AnnexesPanel
            annexes={state.annexes}
            layout={layout}
            busy={uploadingAnnex}
            onUpload={uploadAnnexes}
            onReorder={(order) => void run(() => api.reorderAnnexes(pkg.id, order))}
            onPatch={(annexId, patch) => void run(() => api.updateAnnex(pkg.id, annexId, patch))}
            onDelete={(annexId) => void run(() => api.deleteAnnex(pkg.id, annexId), t('toast.annexDeleted'))}
            onEdit={(annex) => setDialog({ kind: 'annex', annex })}
          />

          <div className="h-4 shrink-0" />
        </main>
      </div>

      <BottomBar
        progress={generating ? progress : layout ? 100 : 0}
        note={generating ? note : calculating ? t('bottom.calculating') : note}
        totalPages={layout?.total_pages ?? null}
        canGenerate={canGenerate}
        generating={generating}
        calculating={calculating}
        previewing={previewing}
        hasOutput={Boolean(pkg.final_pdf_url)}
        onCalculate={() => void refreshLayout(pkg.id)}
        onPreview={preview}
        onGenerate={openPreflight}
        onDownload={() =>
          void openApiUrl(`/api/packages/${pkg.id}/download`).catch((err) => toast.error(err.message))
        }
      />

      {/* ── דיאלוגים ── */}

      {dialog.kind === 'settings' && (
        <SettingsDialog
          pkg={pkg}
          tab={dialog.tab}
          onClose={() => setDialog({ kind: 'none' })}
          onSave={patchPackage}
        />
      )}

      {dialog.kind === 'annex' && (
        <AnnexDialog
          annex={state.annexes.find((a) => a.id === dialog.annex.id) ?? dialog.annex}
          onClose={() => setDialog({ kind: 'none' })}
          onPatch={(patch) => run(() => api.updateAnnex(pkg.id, dialog.annex.id, patch))}
          onAddFiles={async (files) => {
            try {
              reportFailures(await api.uploadAnnexFiles(pkg.id, dialog.annex.id, files));
              await refresh();
            } catch (err: any) {
              toast.error(err.message);
            }
          }}
          onRemoveFile={(fileId) =>
            run(() => api.deleteAnnexFile(pkg.id, dialog.annex.id, fileId))
          }
          onReorderFiles={(order) =>
            run(() => api.reorderAnnexFiles(pkg.id, dialog.annex.id, order))
          }
        />
      )}

      {dialog.kind === 'packages' && (
        <PackagesDialog
          currentId={pkg.id}
          onClose={() => setDialog({ kind: 'none' })}
          onOpen={openPackage}
          onNew={createPackage}
        />
      )}

      {dialog.kind === 'preflight' && (
        <PreflightDialog
          report={report}
          loading={validating}
          generating={generating}
          onClose={() => setDialog({ kind: 'none' })}
          onConfirm={generate}
        />
      )}

      {dialog.kind === 'reset' && (
        <Modal
          title={t('reset.title')}
          width="max-w-md"
          onClose={() => !resetting && setDialog({ kind: 'none' })}
          footer={
            <>
              <button
                className="btn-outline"
                disabled={resetting}
                onClick={() => setDialog({ kind: 'none' })}
              >
                {t('common.cancel')}
              </button>
              <button
                className="btn-primary bg-rose-600 hover:bg-rose-700"
                disabled={resetting}
                onClick={() => void resetAndCreate()}
              >
                {t('reset.confirm')}
              </button>
            </>
          }
        >
          <p className="text-[14px] leading-relaxed text-ink">{t('reset.body')}</p>
        </Modal>
      )}

      {dialog.kind === 'language' && (
        <LanguageDialog
          pkg={pkg}
          onClose={() => setDialog({ kind: 'none' })}
          onDocLanguage={(language) => void patchPackage({ language })}
          onOpenFontSettings={() => setDialog({ kind: 'settings', tab: 'typography' })}
        />
      )}

      {dialog.kind === 'help' && <HelpDialog onClose={() => setDialog({ kind: 'none' })} />}
    </div>
  );
}
