import { mutate } from '@/lib/db';
import { withDefaults } from '@/lib/defaults';
import { coversLanguage, pickFontFor } from '@/lib/fonts';
import { docStrings } from '@/lib/labels';
import { getBundle, getPackage, resolveLabel } from '@/lib/repo';
import * as storage from '@/lib/storage';
import { handler, notFound, ok, readJson } from '@/lib/api';
import type { PleadingPackage } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Params = { params: { id: string } };

/** שדות שהלקוח אינו רשאי לשנות ישירות */
const READ_ONLY: Array<keyof PleadingPackage> = ['id', 'created_at', 'created_by'];

/**
 * מחזיר את מצב החבילה במלואו: פרטי ההליך, המסמכים הראשיים והנספחים
 * על קבציהם. חישוב טווחי העמודים נעשה ב-/layout כי הוא דורש קריאת PDF.
 */
export const GET = handler(async (_req: Request, { params }: Params) => {
  const bundle = await getBundle(params.id);
  if (!bundle) return notFound('החבילה');

  return ok({
    package: bundle.pkg,
    documents: bundle.documents,
    annexes: bundle.annexes.map(({ annex, files }, index) => ({
      ...annex,
      annex_label: resolveLabel(annex, index, bundle.pkg),
      annex_number: index + 1,
      files,
      file_count: files.length,
      page_count: files.reduce((sum, f) => sum + f.page_count, 0),
    })),
  });
});

export const PUT = handler(async (req: Request, { params }: Params) => {
  const body = await readJson<Partial<PleadingPackage>>(req);

  if (body.language) {
    const current = await getPackage(params.id);

    if (current && current.language !== body.language) {
      // גופן שאינו מכסה את השפה החדשה מוחלף אוטומטית, כדי שלא ייווצר
      // מסמך שנראה תקין אך כל אותיותיו ריקות
      if (!body.font_family && !(await coversLanguage(current.font_family, body.language))) {
        const replacement = await pickFontFor(body.language);
        if (replacement) body.font_family = replacement;
      }

      // ניסוחים שנשמרו בשפה הקודמת ולא נערכו ידנית מתאפסים, כדי שייגזרו
      // מחדש מהשפה החדשה. ניסוח שהמשתמש שינה בעצמו נשאר כפי שהוא.
      const previous = docStrings(current.language);
      if (body.toc_title === undefined && current.toc_title === previous.toc) {
        body.toc_title = '';
      }
      if (
        body.stamp?.template === undefined &&
        current.stamp.template === `${previous.annex} {label}`
      ) {
        body.stamp = { ...(body.stamp ?? {}), template: '' } as PleadingPackage['stamp'];
      }
    }
  }

  const updated = await mutate((db) => {
    const index = db.pleading_packages.findIndex((p) => p.id === params.id);
    if (index === -1) return null;

    const patch = { ...body };
    for (const key of READ_ONLY) delete patch[key];

    const merged = withDefaults({
      ...db.pleading_packages[index],
      ...patch,
      stamp: { ...db.pleading_packages[index].stamp, ...(body.stamp ?? {}) },
      updated_at: new Date().toISOString(),
    });
    db.pleading_packages[index] = merged;
    return merged;
  });

  return updated ? ok(updated) : notFound('החבילה');
});

export const DELETE = handler(async (_req: Request, { params }: Params) => {
  const existed = await mutate((db) => {
    const found = db.pleading_packages.some((p) => p.id === params.id);
    if (!found) return false;

    const annexIds = new Set(
      db.annexes.filter((a) => a.package_id === params.id).map((a) => a.id)
    );
    db.pleading_packages = db.pleading_packages.filter((p) => p.id !== params.id);
    db.package_documents = db.package_documents.filter((d) => d.package_id !== params.id);
    db.annexes = db.annexes.filter((a) => a.package_id !== params.id);
    db.annex_files = db.annex_files.filter((f) => !annexIds.has(f.annex_id));
    db.generation_jobs = db.generation_jobs.filter((j) => j.package_id !== params.id);
    return true;
  });

  if (!existed) return notFound('החבילה');
  await storage.removeScope(params.id);
  return ok({ success: true });
});
