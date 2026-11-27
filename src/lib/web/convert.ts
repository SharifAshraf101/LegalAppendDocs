import { convertViaHost } from '../client/transport';
import type { SourceKind } from '../filetypes';

/**
 * גרסת הדפדפן של pdf/convert.ts.
 *
 * בדפדפן אין גישה ל-Microsoft Office או ל-LibreOffice. מסמכי Word
 * ו-PowerPoint נשלחים להמרה אל המערכת המארחת (מערכת ניהול המשרד), שממירה
 * אותם בשרת שלה; גיליונות, טקסט ו-HTML אינם מומרים, והמשתמש מתבקש לשמור
 * אותם כ-PDF. תמונות שהדפדפן יודע לפענח (GIF, BMP, WebP ועוד) מומרות ל-PNG
 * על גבי canvas.
 */

const SAVE_AS_PDF =
  'יש לשמור את המסמך כ-PDF (ב-Word: קובץ ← שמירה בשם ← PDF) ולהעלות אותו שוב.';

export async function documentToPdf(
  kind: Extract<SourceKind, 'word' | 'excel' | 'powerpoint' | 'text' | 'web'>,
  bytes: Uint8Array,
  fileName: string
): Promise<Uint8Array> {
  if (kind !== 'word' && kind !== 'powerpoint') {
    throw new Error(`סוג קובץ זה אינו מומר בגרסה זו. ${SAVE_AS_PDF}`);
  }

  const result = await convertViaHost(bytes, fileName);
  if (result.ok === true) return result.pdf;

  const reason = (result as { reason: string }).reason;
  if (reason === 'too_large') {
    throw new Error(`המסמך גדול מדי להמרה אוטומטית. ${SAVE_AS_PDF}`);
  }
  if (reason === 'failed') {
    throw new Error(`המרת המסמך ל-PDF נכשלה. אפשר לנסות שוב, או: ${SAVE_AS_PDF.replace('יש לשמור', 'לשמור')}`);
  }
  // אין מערכת מארחת, או שהמשרד אינו מחובר לשירות ההמרה
  throw new Error(`המרה אוטומטית של מסמכי Word אינה זמינה למשרד זה. ${SAVE_AS_PDF}`);
}

export async function rasterToPngs(bytes: Uint8Array, _fileName: string): Promise<Uint8Array[]> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(new Blob([bytes as BlobPart]));
  } catch {
    throw new Error('הדפדפן אינו יודע לקרוא סוג תמונה זה. יש להמיר את התמונה ל-JPG, PNG או PDF.');
  }

  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('לא ניתן לעבד את התמונה בדפדפן זה.');
  // רקע לבן: שקיפות הייתה מודפסת שחורה בחלק מהמדפסות
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0);
  bitmap.close?.();

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('התמונה אינה מכילה תוכן שניתן להציג.');
  return [new Uint8Array(await blob.arrayBuffer())];
}
