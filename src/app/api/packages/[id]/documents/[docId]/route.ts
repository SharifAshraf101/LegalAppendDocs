import { mutate } from '@/lib/db';
import * as storage from '@/lib/storage';
import { handler, notFound, ok, readJson } from '@/lib/api';
import type { PackageDocument } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Params = { params: { id: string; docId: string } };

const EDITABLE: Array<keyof PackageDocument> = [
  'title',
  'document_role',
  'include_in_numbering',
  'start_new_page',
  'sort_order',
];

export const PATCH = handler(async (req: Request, { params }: Params) => {
  const body = await readJson<Partial<PackageDocument>>(req);

  const updated = await mutate((db) => {
    const index = db.package_documents.findIndex(
      (d) => d.id === params.docId && d.package_id === params.id
    );
    if (index === -1) return null;
    const doc = db.package_documents[index];
    for (const key of EDITABLE) {
      if (key in body) (doc as any)[key] = body[key];
    }
    return doc;
  });

  return updated ? ok(updated) : notFound('המסמך');
});

export const DELETE = handler(async (_req: Request, { params }: Params) => {
  const removed = await mutate((db) => {
    const doc = db.package_documents.find(
      (d) => d.id === params.docId && d.package_id === params.id
    );
    if (!doc) return null;
    db.package_documents = db.package_documents.filter((d) => d.id !== params.docId);
    // סידור מחדש כדי לשמור על רצף
    db.package_documents
      .filter((d) => d.package_id === params.id)
      .sort((a, b) => a.sort_order - b.sort_order)
      .forEach((d, i) => {
        d.sort_order = i + 1;
      });
    return doc;
  });

  if (!removed) return notFound('המסמך');
  await storage.remove(removed.file_url);
  return ok({ success: true });
});
