import { mutate } from '@/lib/db';
import * as storage from '@/lib/storage';
import { handler, notFound, ok } from '@/lib/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Params = { params: { id: string; annexId: string; fileId: string } };

export const DELETE = handler(async (_req: Request, { params }: Params) => {
  const removed = await mutate((db) => {
    const file = db.annex_files.find(
      (f) => f.id === params.fileId && f.annex_id === params.annexId
    );
    if (!file) return null;
    db.annex_files = db.annex_files.filter((f) => f.id !== params.fileId);
    db.annex_files
      .filter((f) => f.annex_id === params.annexId)
      .sort((a, b) => a.sort_order - b.sort_order)
      .forEach((f, i) => {
        f.sort_order = i + 1;
      });
    return file;
  });

  if (!removed) return notFound('הקובץ');
  await storage.remove(removed.file_url);
  return ok({ success: true });
});
