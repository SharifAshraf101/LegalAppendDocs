import { mutate } from '@/lib/db';
import { handler, fail, ok, readJson } from '@/lib/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Params = { params: { id: string } };

/**
 * קובע סדר חדש למסמכים הראשיים לפי מערך מזהים.
 * הסדר קובע את סדר העמודים בחלק הראשי של הכרך.
 */
export const PUT = handler(async (req: Request, { params }: Params) => {
  const { order } = await readJson<{ order: string[] }>(req);
  if (!Array.isArray(order)) return fail('נדרש מערך order של מזהי מסמכים');

  const result = await mutate((db) => {
    const docs = db.package_documents.filter((d) => d.package_id === params.id);
    const known = new Set(docs.map((d) => d.id));
    if (order.some((id) => !known.has(id)) || order.length !== docs.length) {
      return null;
    }
    order.forEach((id, index) => {
      const doc = docs.find((d) => d.id === id)!;
      doc.sort_order = index + 1;
    });
    return docs.slice().sort((a, b) => a.sort_order - b.sort_order);
  });

  return result ? ok(result) : fail('רשימת הסדר אינה תואמת את המסמכים בחבילה');
});
