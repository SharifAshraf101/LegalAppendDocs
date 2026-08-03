import { PDFDocument } from 'pdf-lib';
import { A4 } from './geometry';

/**
 * קליטת קבצי מקור והפיכתם ל-PDF תקין שאפשר לצרף לכרך.
 */

export type SourceKind = 'pdf' | 'image' | 'word' | 'unsupported';

export function kindOf(fileName: string): SourceKind {
  const ext = fileName.toLowerCase().split('.').pop() ?? '';
  if (ext === 'pdf') return 'pdf';
  if (['jpg', 'jpeg', 'png'].includes(ext)) return 'image';
  if (['doc', 'docx', 'rtf'].includes(ext)) return 'word';
  return 'unsupported';
}

/** עוטף תמונה בעמוד A4 תוך שמירת יחס הצדדים */
async function imageToPdf(bytes: Uint8Array, fileName: string): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const isPng = /\.png$/i.test(fileName);
  const image = isPng ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);

  const margin = 28;
  const maxW = A4.width - margin * 2;
  const maxH = A4.height - margin * 2;
  const scale = Math.min(maxW / image.width, maxH / image.height, 1);
  const w = image.width * scale;
  const h = image.height * scale;

  const page = pdf.addPage([A4.width, A4.height]);
  page.drawImage(image, {
    x: (A4.width - w) / 2,
    y: (A4.height - h) / 2,
    width: w,
    height: h,
  });
  return pdf.save();
}

export interface NormalizeResult {
  bytes: Uint8Array;
  page_count: number;
  /** אזהרה שתוצג למשתמש, אם הקובץ נקלט אך אינו מוכן להפקה */
  warning?: string;
}

/**
 * ממיר קובץ שהועלה לייצוג PDF. תמונות נעטפות בעמוד A4, קובצי PDF
 * נבדקים ונספרים, וקובצי Word נדחים בהודעה מפורשת — המרה אוטומטית
 * שמורה לשלב הבא של הפיתוח.
 */
export async function normalize(
  bytes: Uint8Array,
  fileName: string
): Promise<NormalizeResult> {
  const kind = kindOf(fileName);

  if (kind === 'image') {
    const pdfBytes = await imageToPdf(bytes, fileName);
    return { bytes: pdfBytes, page_count: 1 };
  }

  if (kind === 'word') {
    throw new Error(
      'קובצי Word אינם נתמכים בגרסה זו. יש לשמור את המסמך כ-PDF ולהעלות מחדש.'
    );
  }

  if (kind !== 'pdf') {
    throw new Error('סוג הקובץ אינו נתמך. ניתן להעלות PDF, JPG או PNG.');
  }

  let pdf: PDFDocument;
  try {
    pdf = await PDFDocument.load(bytes, { ignoreEncryption: true });
  } catch (err: any) {
    throw new Error(`הקובץ פגום או אינו PDF תקין: ${err?.message ?? 'שגיאה לא ידועה'}`);
  }

  if (pdf.isEncrypted) {
    return {
      bytes,
      page_count: pdf.getPageCount(),
      warning: 'הקובץ מוגן בסיסמה. ייתכן שלא ניתן יהיה לצרפו לכרך.',
    };
  }

  const count = pdf.getPageCount();
  if (count === 0) throw new Error('הקובץ אינו מכיל עמודים.');

  return { bytes, page_count: count };
}

export interface PageInfo {
  width: number;
  height: number;
  rotation: number;
}

export interface SourceInfo {
  page_count: number;
  encrypted: boolean;
  pages: PageInfo[];
}

/** קורא מטא־נתונים גיאומטריים מכל עמודי הקובץ, לצורך בדיקות טרום־הפקה */
export async function inspect(bytes: Uint8Array): Promise<SourceInfo> {
  const pdf = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const pages = pdf.getPages().map((p) => {
    const { width, height } = p.getSize();
    return {
      width,
      height,
      rotation: ((p.getRotation().angle % 360) + 360) % 360,
    };
  });
  return { page_count: pages.length, encrypted: pdf.isEncrypted, pages };
}
