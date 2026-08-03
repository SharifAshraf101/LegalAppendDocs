import { mutate, newId, read } from '@/lib/db';
import { nextOrder } from '@/lib/repo';
import { filesFrom, storeAll } from '@/lib/upload';
import { handler, fail, ok } from '@/lib/api';
import type { DocumentRole, PackageDocument } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Params = { params: { id: string } };

const ROLES: DocumentRole[] = [
  'pleading',
  'affidavit',
  'power_of_attorney',
  'other_main_document',
];

export const GET = handler(async (_req: Request, { params }: Params) => {
  const docs = await read((db) =>
    db.package_documents
      .filter((d) => d.package_id === params.id)
      .sort((a, b) => a.sort_order - b.sort_order)
  );
  return ok(docs);
});

/** העלאת מסמכים ראשיים. תומך בכמה קבצים בבקשה אחת. */
export const POST = handler(async (req: Request, { params }: Params) => {
  const exists = await read((db) => db.pleading_packages.some((p) => p.id === params.id));
  if (!exists) return fail('החבילה לא נמצאה', 404);

  const form = await req.formData();
  const files = filesFrom(form);
  if (files.length === 0) return fail('לא נשלח אף קובץ');

  const roleInput = String(form.get('document_role') ?? 'pleading') as DocumentRole;
  const role: DocumentRole = ROLES.includes(roleInput) ? roleInput : 'other_main_document';

  const { stored, failed } = await storeAll(params.id, files);

  const created = await mutate((db) => {
    const siblings = db.package_documents.filter((d) => d.package_id === params.id);
    let order = nextOrder(siblings);
    const rows: PackageDocument[] = stored.map((file) => ({
      id: newId(),
      package_id: params.id,
      document_role: role,
      title: file.file_name.replace(/\.[^.]+$/, ''),
      file_name: file.file_name,
      file_url: file.file_url,
      sort_order: order++,
      page_count: file.page_count,
      size_bytes: file.size_bytes,
      include_in_numbering: true,
      start_new_page: true,
      created_at: new Date().toISOString(),
    }));
    db.package_documents.push(...rows);

    const pkgIndex = db.pleading_packages.findIndex((p) => p.id === params.id);
    if (pkgIndex !== -1) db.pleading_packages[pkgIndex].updated_at = new Date().toISOString();

    return rows;
  });

  return ok({ documents: created, failed, warnings: stored.filter((s) => s.warning) }, 201);
});
