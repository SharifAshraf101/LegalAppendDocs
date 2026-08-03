import { mutate, newId, read } from '@/lib/db';
import { nextOrder } from '@/lib/repo';
import { filesFrom, storeAll } from '@/lib/upload';
import { handler, fail, ok, readJson } from '@/lib/api';
import type { AnnexFile } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Params = { params: { id: string; annexId: string } };

export const GET = handler(async (_req: Request, { params }: Params) => {
  const files = await read((db) =>
    db.annex_files
      .filter((f) => f.annex_id === params.annexId)
      .sort((a, b) => a.sort_order - b.sort_order)
  );
  return ok(files);
});

/** הוספת קבצים לנספח קיים. סדר הקבצים בתוך הנספח נקבע לפי sort_order. */
export const POST = handler(async (req: Request, { params }: Params) => {
  const exists = await read((db) =>
    db.annexes.some((a) => a.id === params.annexId && a.package_id === params.id)
  );
  if (!exists) return fail('הנספח לא נמצא', 404);

  const form = await req.formData();
  const files = filesFrom(form);
  if (files.length === 0) return fail('לא נשלח אף קובץ');

  const { stored, failed } = await storeAll(params.id, files);

  const created = await mutate((db) => {
    const siblings = db.annex_files.filter((f) => f.annex_id === params.annexId);
    let order = nextOrder(siblings);
    const rows: AnnexFile[] = stored.map((file) => ({
      id: newId(),
      annex_id: params.annexId,
      file_name: file.file_name,
      file_url: file.file_url,
      sort_order: order++,
      page_count: file.page_count,
      size_bytes: file.size_bytes,
      created_at: new Date().toISOString(),
    }));
    db.annex_files.push(...rows);
    return rows;
  });

  return ok({ files: created, failed }, 201);
});

/** שינוי סדר הקבצים בתוך הנספח */
export const PUT = handler(async (req: Request, { params }: Params) => {
  const { order } = await readJson<{ order: string[] }>(req);
  if (!Array.isArray(order)) return fail('נדרש מערך order של מזהי קבצים');

  const result = await mutate((db) => {
    const files = db.annex_files.filter((f) => f.annex_id === params.annexId);
    const known = new Set(files.map((f) => f.id));
    if (order.length !== files.length || order.some((id) => !known.has(id))) return null;
    order.forEach((id, index) => {
      files.find((f) => f.id === id)!.sort_order = index + 1;
    });
    return files.slice().sort((a, b) => a.sort_order - b.sort_order);
  });

  return result ? ok(result) : fail('רשימת הסדר אינה תואמת את קובצי הנספח');
});
