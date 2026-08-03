'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, type UploadOutcome, type ValidationReport } from '@/lib/client/api';
import type { AnnexView, PackageLayout, PackageState, PleadingPackage } from '@/lib/types';
import { useToast } from '../Toasts';
import { Brush, Spinner, Table } from '../icons';
import { AnnexDialog } from '../dialogs/AnnexDialog';
import { HelpDialog } from '../dialogs/HelpDialog';
import { PackagesDialog } from '../dialogs/PackagesDialog';
import { PreflightDialog } from '../dialogs/PreflightDialog';
import { SettingsDialog, type SettingsTab } from '../dialogs/SettingsDialog';
import { SplitDialog } from '../dialogs/SplitDialog';
import { AnnexesPanel } from './AnnexesPanel';
import { BottomBar } from './BottomBar';
import { AddFilesButton } from './DropZone';
import { MainDocumentsPanel } from './MainDocumentsPanel';
import { Rail } from './Rail';
import { SearchBox } from './SearchBox';
import { TitleBar } from './TitleBar';
import { Toggle } from './Toggle';

const STORAGE_KEY = 'annexes.activePackage';

type Dialog =
  | { kind: 'none' }
  | { kind: 'settings'; tab: SettingsTab }
  | { kind: 'annex'; annex: AnnexView }
  | { kind: 'packages' }
  | { kind: 'preflight' }
  | { kind: 'split' }
  | { kind: 'help' };

export function Workspace() {
  const toast = useToast();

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

  const [progress, setProgress] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const [report, setReport] = useState<ValidationReport | null>(null);
  const [validating, setValidating] = useState(false);

  const [mainFilter, setMainFilter] = useState('');
  const [annexFilter, setAnnexFilter] = useState('');

  const layoutTimer = useRef<number | null>(null);

  /* ── טעינה ראשונית ── */

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const list = await api.listPackages();
        if (cancelled) return;
        const stored = window.localStorage.getItem(STORAGE_KEY);
        const chosen =
          (stored && list.find((p) => p.id === stored)?.id) ?? list[0]?.id ?? null;
        if (chosen) {
          setPackageId(chosen);
        } else {
          const created = await api.createPackage('הליך חדש');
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

  const generate = async () => {
    if (!packageId) return;
    setGenerating(true);
    setProgress(2);
    setNote('מתחיל בהפקה');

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
      setNote('הכרך מוכן');
      result.warnings?.forEach((w) => toast.info(w.message));
      toast.success(`הכרך הופק — ${result.total_pages} עמודים.`);
      setLayout(result.layout);
      setDialog({ kind: 'none' });
      await refresh(false);
      window.open(result.download_url, '_blank');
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
    setNote('בונה תצוגה מקדימה');
    try {
      const res = await fetch(`/api/packages/${packageId}/preview`);
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? 'יצירת התצוגה המקדימה נכשלה');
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
    try {
      const created = await api.createPackage('הליך חדש');
      openPackage(created.id);
      toast.success('נוצר הליך חדש');
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  /* ── תצוגה ── */

  if (!state) {
    return (
      <div className="flex h-screen flex-col">
        <TitleBar />
        <div className="flex flex-1 items-center justify-center gap-2 text-[14px] text-ink-muted">
          <Spinner size={20} className="text-brand" />
          טוען…
        </div>
      </div>
    );
  }

  const pkg = state.package;
  const subtitle = [pkg.title, pkg.case_number, pkg.court_name].filter(Boolean).join(' · ');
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
            toast.success('הטיוטה מעודכנת. כל שינוי נשמר אוטומטית.');
          }}
          onNumbering={() => setDialog({ kind: 'settings', tab: 'numbering' })}
          onTypography={() => setDialog({ kind: 'settings', tab: 'typography' })}
          onHelp={() => setDialog({ kind: 'help' })}
        />

        <main className="flex min-w-0 flex-1 flex-col overflow-y-auto px-6 pt-4">
          {/* ── מסמכים עיקריים ── */}
          <div className="mb-2.5 flex items-center gap-2">
            <h2 className="text-[15px] font-semibold">מסמכים עיקריים</h2>
            <AddFilesButton onFiles={uploadMain} disabled={uploadingMain} />

            <div className="flex-1" />

            <button className="btn-outline" onClick={() => setDialog({ kind: 'split' })}>
              פיצול לנספחים
            </button>
            <button
              className="btn-outline"
              onClick={() => toast.info('מחשבון המועדים אינו נכלל בגרסה זו.')}
            >
              מחשבון מועדים
            </button>
            <button
              className="btn-outline"
              onClick={() => toast.info('מחולל כתבי הטענות אינו נכלל בגרסה זו.')}
            >
              מחולל כתבי טענות
            </button>
            <button className="btn-quiet" disabled title="אינו נכלל בגרסה זו">
              מסמך פורטפוליו
            </button>
            <SearchBox value={mainFilter} onChange={setMainFilter} placeholder="חיפוש מסמך" />
          </div>

          <MainDocumentsPanel
            documents={state.documents}
            layout={layout}
            filter={mainFilter}
            busy={uploadingMain}
            onUpload={uploadMain}
            onReorder={(order) => void run(() => api.reorderDocuments(pkg.id, order))}
            onPatch={(docId, patch) => void run(() => api.updateDocument(pkg.id, docId, patch))}
            onDelete={(docId) => void run(() => api.deleteDocument(pkg.id, docId), 'המסמך הוסר')}
          />

          {/* ── מסמכים נלווים ── */}
          <div className="mb-2.5 mt-5 flex items-center gap-2">
            <h2 className="text-[15px] font-semibold">מסמכים נלווים</h2>
            <AddFilesButton onFiles={uploadAnnexes} disabled={uploadingAnnex} />

            <div className="flex-1" />

            <Toggle
              label="הוסף תוכן עניינים"
              checked={pkg.toc_enabled}
              onChange={(v) => void patchPackage({ toc_enabled: v })}
            />
            <Toggle
              label="הוסף עמודי שער"
              title="דף הסבר לפני כל נספח"
              checked={pkg.separator_enabled}
              onChange={(v) => void patchPackage({ separator_enabled: v })}
            />
            <Toggle
              label="הוסף סימון בעמוד הראשון"
              title="הטבעת תווית הנספח"
              checked={pkg.stamp_enabled}
              onChange={(v) => void patchPackage({ stamp_enabled: v })}
            />

            <button
              onClick={() => setDialog({ kind: 'settings', tab: 'structure' })}
              className="rounded p-1.5 text-ink hover:bg-black/5"
              title="הגדרות תוכן עניינים ודפי הסבר"
            >
              <Table size={20} />
            </button>
            <button
              onClick={() => setDialog({ kind: 'settings', tab: 'stamp' })}
              className="rounded p-1.5 text-ink hover:bg-black/5"
              title="עיצוב התוויות"
            >
              <Brush size={20} />
            </button>
            <SearchBox value={annexFilter} onChange={setAnnexFilter} placeholder="חיפוש נספח" />
          </div>

          <AnnexesPanel
            annexes={state.annexes}
            layout={layout}
            filter={annexFilter}
            busy={uploadingAnnex}
            onUpload={uploadAnnexes}
            onReorder={(order) => void run(() => api.reorderAnnexes(pkg.id, order))}
            onPatch={(annexId, patch) => void run(() => api.updateAnnex(pkg.id, annexId, patch))}
            onDelete={(annexId) => void run(() => api.deleteAnnex(pkg.id, annexId), 'הנספח נמחק')}
            onEdit={(annex) => setDialog({ kind: 'annex', annex })}
          />

          <div className="h-4 shrink-0" />
        </main>
      </div>

      <BottomBar
        progress={generating ? progress : layout ? 100 : 0}
        note={generating ? note : calculating ? 'מחשב מספרי עמודים…' : note}
        totalPages={layout?.total_pages ?? null}
        canGenerate={canGenerate}
        generating={generating}
        calculating={calculating}
        previewing={previewing}
        hasOutput={Boolean(pkg.final_pdf_url)}
        onCalculate={() => void refreshLayout(pkg.id)}
        onPreview={preview}
        onGenerate={openPreflight}
        onDownload={() => window.open(`/api/packages/${pkg.id}/download`, '_blank')}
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
          pkg={pkg}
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

      {dialog.kind === 'split' && (
        <SplitDialog
          documents={state.documents}
          onClose={() => setDialog({ kind: 'none' })}
          onSplit={async (docId, ranges, removeSource) => {
            await api.split(pkg.id, docId, ranges, removeSource);
            await refresh();
            toast.success(`נוצרו ${ranges.length} נספחים`);
          }}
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

      {dialog.kind === 'help' && <HelpDialog onClose={() => setDialog({ kind: 'none' })} />}
    </div>
  );
}
