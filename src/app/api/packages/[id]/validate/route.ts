import { calculateLayout } from '@/lib/pdf/build';
import { getBundle } from '@/lib/repo';
import { validate } from '@/lib/validate';
import { handler, notFound, ok } from '@/lib/api';
import type { PackageLayout } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Params = { params: { id: string } };

/** בדיקות טרום־הפקה. מוצגות למשתמש לפני יצירת הכרך הסופי. */
export const GET = handler(async (_req: Request, { params }: Params) => {
  const bundle = await getBundle(params.id);
  if (!bundle) return notFound('החבילה');

  let layout: PackageLayout | null = null;
  try {
    layout = await calculateLayout(bundle);
  } catch {
    // חישוב שנכשל יתבטא ממילא כשגיאת קובץ באחת הבדיקות
  }

  const issues = await validate({ ...bundle, layout });
  return ok({
    issues,
    layout,
    errors: issues.filter((i) => i.severity === 'error').length,
    warnings: issues.filter((i) => i.severity === 'warning').length,
  });
});
