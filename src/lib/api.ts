import { NextResponse } from 'next/server';

/** תשובות JSON אחידות וטיפול בשגיאות לכל ה-routes */

export const ok = <T>(data: T, status = 200) => NextResponse.json(data, { status });

export const fail = (message: string, status = 400) =>
  NextResponse.json({ error: message }, { status });

export const notFound = (what = 'המשאב') => fail(`${what} לא נמצא`, 404);

/**
 * עוטף handler ומחזיר 500 מסודר במקום מסך שגיאה של Next.
 * הודעות השגיאה שלנו כתובות בעברית ומיועדות להצגה למשתמש.
 */
export function handler<Args extends unknown[]>(
  fn: (...args: Args) => Promise<Response>
) {
  return async (...args: Args): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (err: any) {
      console.error('[api]', err);
      return fail(err?.message || 'אירעה שגיאה בשרת', 500);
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
