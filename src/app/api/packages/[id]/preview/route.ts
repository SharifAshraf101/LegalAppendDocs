import { build } from '@/lib/pdf/build';
import { getBundle } from '@/lib/repo';
import { handler, fail, notFound } from '@/lib/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

type Params = { params: { id: string } };

/**
 * תצוגה מקדימה: בונה את הכרך במלואו ומחזיר אותו בלי לשמור אותו
 * כתוצר סופי ובלי לגעת בסטטוס החבילה.
 */
export const GET = handler(async (_req: Request, { params }: Params) => {
  const bundle = await getBundle(params.id);
  if (!bundle) return notFound('החבילה');

  if (bundle.documents.length === 0 && bundle.annexes.length === 0) {
    return fail('אין מה להציג — לא הועלו מסמכים.', 409);
  }

  const { bytes } = await build(bundle);

  return new Response(bytes as any, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'inline; filename="preview.pdf"',
      'Cache-Control': 'no-store',
    },
  });
});
