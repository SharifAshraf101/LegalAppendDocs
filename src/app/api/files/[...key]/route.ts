import * as storage from '@/lib/storage';
import { handler, notFound } from '@/lib/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Params = { params: { key: string[] } };

const MIME: Record<string, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
};

/** מגיש קובץ מקור שנשמר, לצורך תצוגה מקדימה של מסמך בודד */
export const GET = handler(async (_req: Request, { params }: Params) => {
  const key = params.key.map(decodeURIComponent).join('/');
  if (!(await storage.exists(key))) return notFound('הקובץ');

  const bytes = await storage.load(key);
  const ext = key.split('.').pop()?.toLowerCase() ?? '';

  return new Response(bytes as any, {
    headers: {
      'Content-Type': MIME[ext] ?? 'application/octet-stream',
      'Content-Disposition': 'inline',
      'Cache-Control': 'private, max-age=3600',
    },
  });
});
