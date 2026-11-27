/**
 * גרסת הדפדפן של api.ts: אותן פונקציות עזר ל-routes, בלי תלות ב-next/server.
 */

export const ok = <T>(data: T, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

export const fail = (message: string, status = 400) => ok({ error: message }, status);

export const notFound = (what = 'המשאב') => fail(`${what} לא נמצא`, 404);

export function handler<Args extends unknown[]>(fn: (...args: Args) => Promise<Response>) {
  return async (...args: Args): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (err: any) {
      console.error('[api]', err);
      return fail(err?.message || 'אירעה שגיאה', 500);
    }
  };
}

export async function readJson<T = any>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new Error('גוף הבקשה אינו JSON תקין');
  }
}
