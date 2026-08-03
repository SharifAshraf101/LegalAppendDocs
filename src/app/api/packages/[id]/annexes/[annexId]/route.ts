import { mutate } from '@/lib/db';
import * as storage from '@/lib/storage';
import { handler, notFound, ok, readJson } from '@/lib/api';
import type { Annex } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Params = { params: { id: string; annexId: string } };

const EDITABLE: Array<keyof Annex> = [
  'title',
  'description',
  'doc_date',
  'label_override',
  'separator_enabled',
  'stamp_enabled',
  'stamp_position',
  'stamp_scope',
  'include_in_toc',
];

export const PATCH = handler(async (req: Request, { params }: Params) => {
  const body = await readJson<Partial<Annex>>(req);

  const updated = await mutate((db) => {
    const annex = db.annexes.find(
      (a) => a.id === params.annexId && a.package_id === params.id
    );
    if (!annex) return null;
    for (const key of EDITABLE) {
      if (key in body) (annex as any)[key] = body[key];
    }
    return annex;
  });

  return updated ? ok(updated) : notFound('הנספח');
});

export const DELETE = handler(async (_req: Request, { params }: Params) => {
  const removedFiles = await mutate((db) => {
    const annex = db.annexes.find(
      (a) => a.id === params.annexId && a.package_id === params.id
    );
    if (!annex) return null;

    const files = db.annex_files.filter((f) => f.annex_id === annex.id);
    db.annex_files = db.annex_files.filter((f) => f.annex_id !== annex.id);
    db.annexes = db.annexes.filter((a) => a.id !== annex.id);

    // מספור מחדש: מחיקת נספח מזיזה את כל מי שאחריו
    db.annexes
      .filter((a) => a.package_id === params.id)
      .sort((a, b) => a.sort_order - b.sort_order)
      .forEach((a, i) => {
        a.sort_order = i + 1;
        a.annex_number = i + 1;
      });

    return files;
  });

  if (!removedFiles) return notFound('הנספח');
  await Promise.all(removedFiles.map((f) => storage.remove(f.file_url)));
  return ok({ success: true });
});
