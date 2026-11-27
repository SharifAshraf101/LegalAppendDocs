import type { SourceKind } from '../filetypes';

/**
 * גרסת הדפדפן של pdf/convert.ts.
 *
 * בדפדפן אין גישה ל-Microsoft Office או ל-LibreOffice, ולכן מסמכי Office,
 * טקסט ו-HTML אינם מומרים — המשתמש מתבקש לשמור אותם כ-PDF. תמונות
 * שהדפדפן יודע לפענח (GIF, BMP, WebP ועוד) מומרות ל-PNG על גבי canvas.
 */

export function documentToPdf(
  _kind: Extract<SourceKind, 'word' | 'excel' | 'powerpoint' | 'text' | 'web'>,
  _bytes: Uint8Array,
  _fileName: string
): Promise<Uint8Array> {
  return Promise.reject(
    new Error(
      'בגרסה זו ניתן לצרף קובצי PDF ותמונות בלבד. יש לשמור את המסמך כ-PDF (ב-Word: קובץ ← שמירה בשם ← PDF) ולהעלות אותו שוב.'
    )
  );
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
