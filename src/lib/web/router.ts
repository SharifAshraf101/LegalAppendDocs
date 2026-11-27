/**
 * גרסת הדפדפן של שכבת ה-API: מריץ את אותם route handlers שהשרת מריץ,
 * אבל בתוך הדפדפן. כך הלוגיקה נשארת במקום אחד (src/app/api) ושתי
 * הגרסאות — השרת המקומי והדפדפן — מתנהגות זהה.
 *
 * מחליף את client/local-router.ts בבניית גרסת הדפדפן (ראו next.config.js).
 */

type Handler = (req: Request, ctx: { params: Record<string, any> }) => Promise<Response>;

interface Route {
  segments: string[];
  module: Record<string, Handler>;
}

// webpack אוסף את כל קובצי ה-route בזמן הבנייה
const context = (require as any).context('../../app/api', true, /route\.ts$/);

const routes: Route[] = (context.keys() as string[])
  // webpack עשוי להחזיר כל קובץ פעמיים: בנתיב יחסי ובנתיב מלא
  .filter((key) => key.startsWith('./'))
  .map((key) => ({
    segments: key
      .replace(/^\.\//, '')
      .replace(/\/?route\.ts$/, '')
      .split('/')
      .filter(Boolean),
    module: context(key),
  }));

function match(route: Route, parts: string[]): Record<string, any> | null {
  const params: Record<string, any> = {};
  for (let i = 0; i < route.segments.length; i++) {
    const segment = route.segments[i];
    const rest = segment.match(/^\[\.\.\.(.+)\]$/);
    if (rest) {
      if (parts.length <= i) return null;
      params[rest[1]] = parts.slice(i);
      return params;
    }
    if (i >= parts.length) return null;
    const dynamic = segment.match(/^\[(.+)\]$/);
    if (dynamic) params[dynamic[1]] = parts[i];
    else if (segment !== parts[i]) return null;
  }
  return route.segments.length === parts.length ? params : null;
}

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const dynamicCount = (route: Route) => route.segments.filter((s) => s.startsWith('[')).length;

export async function dispatch(url: string, init?: RequestInit): Promise<Response> {
  const target = new URL(url, 'http://annexes.local');
  const parts = target.pathname
    .replace(/^\/api\/?/, '')
    .split('/')
    .filter(Boolean)
    .map(decodeURIComponent);
  const method = (init?.method ?? 'GET').toUpperCase();

  // נתיב קבוע גובר על נתיב עם פרמטר (למשל annexes/reorder מול annexes/[annexId])
  const found = routes
    .map((route) => ({ route, params: match(route, parts) }))
    .filter((candidate) => candidate.params)
    .sort((a, b) => dynamicCount(a.route) - dynamicCount(b.route))[0];

  if (!found) return json({ error: 'הכתובת לא נמצאה' }, 404);
  const handle = found.route.module[method];
  if (!handle) return json({ error: 'הפעולה אינה נתמכת' }, 405);

  // keepalive אינו רלוונטי לבקשה שאינה יוצאת לרשת
  const { keepalive: _keepalive, ...rest } = init ?? {};
  return handle(new Request(target.toString(), rest), { params: found.params! });
}
