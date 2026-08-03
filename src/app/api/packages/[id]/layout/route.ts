import { calculateLayout } from '@/lib/pdf/build';
import { getBundle } from '@/lib/repo';
import { handler, notFound, ok } from '@/lib/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Params = { params: { id: string } };

/**
 * "חשב עמודים": מריץ את שני מעברי החישוב בלי לייצר קובץ, ומחזיר את
 * טווח העמודים של כל מסמך ושל כל נספח. זהו המקור לעמודת "טווח עמודים"
 * בממשק ולהפניות שבתוכן העניינים.
 */
export const GET = handler(async (_req: Request, { params }: Params) => {
  const bundle = await getBundle(params.id);
  if (!bundle) return notFound('החבילה');

  const layout = await calculateLayout(bundle);
  return ok(layout);
});
