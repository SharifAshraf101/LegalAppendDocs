/**
 * בגרסת השרת (שולחן העבודה) ה-API רץ בשרת, ואין ניתוב בתוך הדפדפן.
 * בבניית גרסת הדפדפן הקובץ הזה מוחלף ב-web/router.ts (ראו next.config.js).
 */
export async function dispatch(_url: string, _init?: RequestInit): Promise<Response> {
  throw new Error('ניתוב מקומי זמין רק בגרסת הדפדפן');
}
