import { mutate, newId, read } from '@/lib/db';
import { withDefaults } from '@/lib/defaults';
import { MAX_ANNEXES } from '@/lib/limits';
import { nextOrder, resolveLabel } from '@/lib/repo';
import { filesFrom, storeAll, type StoredUpload } from '@/lib/upload';
import { handler, fail, ok, readJson } from '@/lib/api';
import type { Annex, AnnexFile } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Params = { params: { id: string } };

function blankAnnex(packageId: string, order: number, title: string): Annex {
  return {
    id: newId(),
    package_id: packageId,
    annex_number: order,
    annex_label: String(order),
    label_override: null,
    title,
    description: '',
    doc_date: null,
    sort_order: order,
    separator_enabled: true,
    stamp_enabled: true,
    stamp_position: null,
    stamp_scope: null,
    include_in_toc: true,
    start_page: null,
    end_page: null,
    created_at: new Date().toISOString(),
  };
}

export const GET = handler(async (_req: Request, { params }: Params) => {
  const result = await read((db) => {
    const pkg = db.pleading_packages.find((p) => p.id === params.id);
    if (!pkg) return null;
    const settings = withDefaults(pkg);
    return db.annexes
      .filter((a) => a.package_id === params.id)
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((annex, index) => ({
        ...annex,
        annex_number: index + 1,
        annex_label: resolveLabel(annex, index, settings),
        files: db.annex_files
          .filter((f) => f.annex_id === annex.id)
          .sort((a, b) => a.sort_order - b.sort_order),
      }));
  });

  return result ? ok(result) : fail('החבילה לא נמצאה', 404);
});

/**
 * יצירת נספחים.
 *
 * בקשת JSON יוצרת נספח ריק אחד. בקשת multipart יוצרת נספח לכל קובץ
 * (ברירת המחדל בעת גרירת אצווה של מוצגים), או נספח אחד המאגד את כל
 * הקבצים כאשר mode=single.
 */
export const POST = handler(async (req: Request, { params }: Params) => {
  const exists = await read((db) => db.pleading_packages.some((p) => p.id === params.id));
  if (!exists) return fail('החבילה לא נמצאה', 404);

  const contentType = req.headers.get('content-type') ?? '';

  const count = await read((db) => db.annexes.filter((a) => a.package_id === params.id).length);
  const remaining = MAX_ANNEXES - count;
  const limitMessage = `ניתן לצרף עד ${MAX_ANNEXES} מסמכים נלווים`;
  if (remaining <= 0) return fail(limitMessage);

  if (!contentType.includes('multipart/form-data')) {
    const body = await readJson<{ title?: string }>(req).catch(() => ({}) as { title?: string });
    const created = await mutate((db) => {
      const siblings = db.annexes.filter((a) => a.package_id === params.id);
      const annex = blankAnnex(params.id, nextOrder(siblings), body.title || '');
      db.annexes.push(annex);
      return annex;
    });
    return ok({ annexes: [{ ...created, files: [] }], failed: [] }, 201);
  }

  const form = await req.formData();
  const files = filesFrom(form);
  if (files.length === 0) return fail('לא נשלח אף קובץ');

  const single = String(form.get('mode') ?? 'per-file') === 'single';

  // במצב קובץ-לנספח, קבצים מעבר למגבלה אינם נשמרים ומדווחים ככשל
  const accepted = single ? files : files.slice(0, remaining);
  const { stored, failed } = await storeAll(params.id, accepted);
  for (const file of files.slice(accepted.length)) {
    failed.push({ file_name: file.name, error: limitMessage });
  }

  const created = await mutate((db) => {
    const siblings = db.annexes.filter((a) => a.package_id === params.id);
    let order = nextOrder(siblings);

    const attach = (annex: Annex, uploads: StoredUpload[]) => {
      const rows: AnnexFile[] = uploads.map((file, i) => ({
        id: newId(),
        annex_id: annex.id,
        file_name: file.file_name,
        file_url: file.file_url,
        sort_order: i + 1,
        page_count: file.page_count,
        size_bytes: file.size_bytes,
        created_at: new Date().toISOString(),
      }));
      db.annex_files.push(...rows);
      return rows;
    };

    const cleanName = (name: string) => name.replace(/\.[^.]+$/, '');

    if (single) {
      const annex = blankAnnex(params.id, order, cleanName(stored[0]?.file_name ?? ''));
      db.annexes.push(annex);
      return [{ ...annex, files: attach(annex, stored) }];
    }

    return stored.map((file) => {
      const annex = blankAnnex(params.id, order, cleanName(file.file_name));
      annex.sort_order = order;
      annex.annex_number = order;
      order++;
      db.annexes.push(annex);
      return { ...annex, files: attach(annex, [file]) };
    });
  });

  return ok({ annexes: created, failed }, 201);
});
