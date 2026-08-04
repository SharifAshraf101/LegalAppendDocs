import { getBundle, outputName } from '@/lib/repo';
import * as storage from '@/lib/storage';
import { handler, fail, notFound } from '@/lib/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Params = { params: { id: string } };

/** הורדת הכרך הסופי שהופק לאחרונה */
export const GET = handler(async (_req: Request, { params }: Params) => {
  const bundle = await getBundle(params.id);
  if (!bundle) return notFound('החבילה');
  if (!bundle.pkg.final_pdf_url) return fail('טרם הופק כרך סופי לחבילה זו.', 409);

  const bytes = await storage.load(bundle.pkg.final_pdf_url);
  // שם הקובץ נגזר מהמסמך הראשון בחלק הראשי
  const name = `${outputName(bundle.pkg, bundle.documents)}.pdf`;

  return new Response(bytes as any, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(name)}`,
      'Cache-Control': 'no-store',
    },
  });
});
