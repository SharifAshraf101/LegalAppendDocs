import { dispatch } from './local-router';

/**
 * נקודת המגע היחידה של הממשק עם ה-API.
 *
 * בגרסת שולחן העבודה הבקשות יוצאות לשרת המקומי. בגרסת הדפדפן
 * (NEXT_PUBLIC_ANNEX_WEB=1) אותן בקשות מטופלות בתוך הדפדפן עצמו,
 * והקבצים נשמרים באחסון הדפדפן — שום דבר אינו נשלח לשרת.
 */

export const WEB = process.env.NEXT_PUBLIC_ANNEX_WEB === '1';

export function apiFetch(url: string, init?: RequestInit): Promise<Response> {
  return WEB ? dispatch(url, init) : fetch(url, init);
}

/**
 * המערכת שבתוכה גרסת הדפדפן מוצגת (מערכת ניהול המשרד), אם יש כזו.
 * ההודעות עוברות רק בין דפים מאותו מקור.
 */
export function hostWindow(): Window | null {
  if (!WEB || typeof window === 'undefined') return null;
  return window.parent !== window ? window.parent : null;
}

/** מבקש מהמערכת המארחת לבחור מסמך מתיק לקוח, עבור אחת משתי הרשימות */
export function requestFromCase(target: 'main' | 'annex'): void {
  hostWindow()?.postMessage({ type: 'annexes:pick-from-case', target }, window.location.origin);
}

function fileNameFrom(disposition: string): string | null {
  const encoded = disposition.match(/filename\*=UTF-8''([^;]+)/i);
  if (encoded) {
    try {
      return decodeURIComponent(encoded[1]);
    } catch {
      return encoded[1];
    }
  }
  return disposition.match(/filename="?([^";]+)"?/i)?.[1] ?? null;
}

function saveAs(objectUrl: string, fileName: string) {
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

/**
 * onClick לקישור אל קובץ שנשמר. בגרסת שולחן העבודה הקישור עצמו עובד,
 * ולכן אין צורך בטיפול; בגרסת הדפדפן הקובץ נשלף מהאחסון המקומי.
 */
export function viewInTab(url: string, fileName: string) {
  if (!WEB) return undefined;
  return (event: { preventDefault(): void }) => {
    event.preventDefault();
    void openApiUrl(url, fileName).catch(() => {});
  };
}

/**
 * פותח כתובת של ה-API מחוץ לממשק: תצוגת קובץ בלשונית חדשה, או הורדה.
 * בגרסת הדפדפן התוכן מגיע מהאחסון המקומי ומוגש ככתובת blob.
 */
export async function openApiUrl(url: string, fallbackName = 'document.pdf'): Promise<void> {
  if (!WEB) {
    window.open(url, '_blank');
    return;
  }

  const res = await apiFetch(url);
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error ?? 'פתיחת הקובץ נכשלה');
  }

  const disposition = res.headers.get('Content-Disposition') ?? '';
  const name = fileNameFrom(disposition) ?? fallbackName;
  const objectUrl = URL.createObjectURL(await res.blob());
  // שחרור מאוחר: הלשונית החדשה או ההורדה עדיין קוראות מה-blob
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 120_000);

  if (/attachment/i.test(disposition)) {
    saveAs(objectUrl, name);
    return;
  }
  // חוסם חלונות קופצים: נופלים להורדה במקום לא לעשות דבר
  if (!window.open(objectUrl, '_blank')) saveAs(objectUrl, name);
}
