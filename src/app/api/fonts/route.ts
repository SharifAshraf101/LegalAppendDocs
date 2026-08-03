import { catalog } from '@/lib/fonts';
import { handler, ok } from '@/lib/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * הגופנים הזמינים להטבעה. הרשימה נסרקת מתיקיית public/fonts, ולכן
 * הוספת קובץ TTF שם מספיקה כדי שהגופן יופיע בהגדרות.
 */
export const GET = handler(async () => {
  const faces = await catalog();
  return ok(
    faces.map((f) => ({
      family: f.family,
      has_bold: Boolean(f.bold),
    }))
  );
});
