import { mutate } from '@/lib/db';
import { handler, fail, ok, readJson } from '@/lib/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Params = { params: { id: string } };

/**
 * שינוי סדר הנספחים.
 *
 * הסדר הוא מקור האמת היחיד: ממנו נגזרים מספר הנספח, הסימון שעל התווית,
 * דף ההסבר, שורות תוכן העניינים ומספרי העמודים. לכן די בעדכון sort_order
 * כדי שכל השאר יתעדכן בהפקה הבאה.
 */
export const PUT = handler(async (req: Request, { params }: Params) => {
  const { order } = await readJson<{ order: string[] }>(req);
  if (!Array.isArray(order)) return fail('נדרש מערך order של מזהי נספחים');

  const result = await mutate((db) => {
    const annexes = db.annexes.filter((a) => a.package_id === params.id);
    const known = new Set(annexes.map((a) => a.id));
    if (order.length !== annexes.length || order.some((id) => !known.has(id))) {
      return null;
    }
    order.forEach((id, index) => {
      const annex = annexes.find((a) => a.id === id)!;
      annex.sort_order = index + 1;
      annex.annex_number = index + 1;
    });
    return annexes.slice().sort((a, b) => a.sort_order - b.sort_order);
  });

  return result ? ok(result) : fail('רשימת הסדר אינה תואמת את הנספחים בחבילה');
});
