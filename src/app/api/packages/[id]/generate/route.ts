import { mutate, newId, read } from '@/lib/db';
import { build } from '@/lib/pdf/build';
import { getBundle, outputName } from '@/lib/repo';
import * as storage from '@/lib/storage';
import { validate } from '@/lib/validate';
import { handler, fail, notFound, ok, readJson } from '@/lib/api';
import type { GenerationJob } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

type Params = { params: { id: string } };

/** מצב ההפקה האחרון — הלקוח דוגם אותו כדי להציג התקדמות */
export const GET = handler(async (_req: Request, { params }: Params) => {
  const job = await read((db) =>
    db.generation_jobs
      .filter((j) => j.package_id === params.id)
      .sort((a, b) => b.started_at.localeCompare(a.started_at))[0] ?? null
  );
  return ok(job);
});

async function setProgress(jobId: string, progress: number, note: string) {
  await mutate((db) => {
    const job = db.generation_jobs.find((j) => j.id === jobId);
    if (job) {
      job.progress = progress;
      job.note = note;
    }
  });
}

/**
 * הפקת הכרך הסופי.
 *
 * הבנייה מתבצעת בתוך הבקשה, אך ההתקדמות נכתבת לרשומת ה-job תוך כדי,
 * כך שהלקוח יכול לדגום את GET במקביל ולהציג פס התקדמות אמיתי.
 */
export const POST = handler(async (req: Request, { params }: Params) => {
  const body = await readJson<{ ignore_warnings?: boolean }>(req).catch(() => ({}) as any);

  const bundle = await getBundle(params.id);
  if (!bundle) return notFound('החבילה');

  const issues = await validate({ ...bundle, layout: null });
  const errors = issues.filter((i) => i.severity === 'error');
  if (errors.length > 0) {
    return fail(
      `לא ניתן להפיק את הכרך: ${errors.length} בדיקות נכשלו. יש לתקן ולנסות שוב.`,
      422
    );
  }

  const job: GenerationJob = {
    id: newId(),
    package_id: params.id,
    status: 'running',
    progress: 0,
    note: 'ממתין',
    error_message: null,
    output_url: null,
    started_at: new Date().toISOString(),
    completed_at: null,
  };

  await mutate((db) => {
    db.generation_jobs.push(job);
    const pkg = db.pleading_packages.find((p) => p.id === params.id);
    if (pkg) pkg.status = 'generating';
  });

  try {
    const { bytes, layout } = await build(bundle, (percent, note) => {
      void setProgress(job.id, percent, note);
    });

    const fileName = `${outputName(bundle.pkg, bundle.documents)}.pdf`;
    const key = await storage.save(params.id, fileName, bytes);
    const completedAt = new Date().toISOString();

    await mutate((db) => {
      const row = db.generation_jobs.find((j) => j.id === job.id);
      if (row) {
        row.status = 'done';
        row.progress = 100;
        row.note = 'הושלם';
        row.error_message = null;
        row.output_url = key;
        row.completed_at = completedAt;
      }
      const pkg = db.pleading_packages.find((p) => p.id === params.id);
      if (pkg) {
        pkg.status = 'ready';
        pkg.final_pdf_url = key;
        pkg.updated_at = completedAt;
      }
      // שמירת טווחי העמודים שחושבו, לתצוגה בממשק
      layout.annexes.forEach((entry) => {
        const annex = db.annexes.find((a) => a.id === entry.annex_id);
        if (annex) {
          annex.start_page = entry.start_page;
          annex.end_page = entry.end_page;
        }
      });
    });

    return ok({
      job_id: job.id,
      status: 'done',
      layout,
      total_pages: layout.total_pages,
      download_url: `/api/packages/${params.id}/download`,
      file_name: fileName,
      warnings: body?.ignore_warnings ? [] : issues.filter((i) => i.severity === 'warning'),
    });
  } catch (err: any) {
    const message = err?.message ?? 'שגיאה בהפקת המסמך';
    await mutate((db) => {
      const row = db.generation_jobs.find((j) => j.id === job.id);
      if (row) {
        row.status = 'failed';
        row.note = null;
        row.error_message = message;
        row.completed_at = new Date().toISOString();
      }
      const pkg = db.pleading_packages.find((p) => p.id === params.id);
      if (pkg) pkg.status = 'failed';
    });
    return fail(message, 500);
  }
});
