import { promises as fs } from 'fs';
import path from 'path';
import fontkit from '@pdf-lib/fontkit';
import type { PDFDocument, PDFFont } from 'pdf-lib';

/**
 * ניהול גופנים להטבעה ב-PDF.
 *
 * המערכת מגיעה עם David Libre (רישיון OFL) המותר להטמעה ולהפצה, ולכן
 * מתאים גם להרצה בענן. גופן David של Windows אינו נכלל בכוונה: הרישיון
 * שלו אינו מתיר בהכרח העתקה לשרת או הטמעה. משרד שברשותו רישיון מתאים
 * יכול להעתיק קובץ TTF לתיקיית public/fonts והוא יופיע אוטומטית ברשימה.
 */

const FONTS_DIR = path.join(process.cwd(), 'public', 'fonts');


export const DEFAULT_FONT = 'DavidLibre';

export interface FontFace {
  /** מזהה המשפחה, לדוגמה DavidLibre */
  family: string;
  regular: string;
  bold: string | null;
}

let catalogCache: FontFace[] | null = null;

/** סורק את תיקיית הגופנים ומקבץ קבצים למשפחות לפי שם */
export async function catalog(): Promise<FontFace[]> {
  if (catalogCache) return catalogCache;
  let entries: string[] = [];
  try {
    entries = await fs.readdir(FONTS_DIR);
  } catch {
    entries = [];
  }
  const files = entries.filter((f) => /\.(ttf|otf)$/i.test(f));
  const families = new Map<string, FontFace>();

  for (const file of files) {
    const stem = file.replace(/\.(ttf|otf)$/i, '');
    const match = stem.match(/^(.*?)[-_ ]?(Regular|Bold|Medium|Book)?$/i);
    const family = (match?.[1] || stem).replace(/[-_ ]+$/, '');
    const weight = (match?.[2] || 'Regular').toLowerCase();
    const face = families.get(family) ?? { family, regular: '', bold: null };
    if (weight === 'bold') face.bold = file;
    else if (!face.regular) face.regular = file;
    families.set(family, face);
  }

  // משפחה בלי קובץ Regular תשתמש במשקל שנמצא
  for (const face of Array.from(families.values())) {
    if (!face.regular && face.bold) face.regular = face.bold;
  }

  catalogCache = Array.from(families.values()).filter((f) => f.regular);
  return catalogCache;
}

export interface EmbeddedFonts {
  regular: PDFFont;
  bold: PDFFont;
  family: string;
}

const fileCache = new Map<string, Buffer>();

async function readFontFile(file: string): Promise<Buffer> {
  const cached = fileCache.get(file);
  if (cached) return cached;
  const buf = await fs.readFile(path.join(FONTS_DIR, file));
  fileCache.set(file, buf);
  return buf;
}

/**
 * מטביע משפחת גופן במסמך. אם המשפחה המבוקשת אינה זמינה, נופל חזרה
 * לגופן ברירת המחדל, וזורק רק אם גם הוא חסר.
 */
export async function embed(
  pdf: PDFDocument,
  family: string = DEFAULT_FONT
): Promise<EmbeddedFonts> {
  // fontkit מעצב והופך כל ריצה כיוונית בנפרד. סדר הריצות על השורה נקבע
  // ב-src/lib/pdf/text.ts, שמצייר כל ריצה בנפרד במיקום שחושב לה.
  pdf.registerFontkit(fontkit);
  const faces = await catalog();
  if (faces.length === 0) {
    throw new Error(
      'לא נמצא אף קובץ גופן בתיקייה public/fonts. יש להוסיף קובץ TTF לפני הפקת מסמכים בעברית.'
    );
  }

  const normalized = family.replace(/\s+/g, '');
  const face =
    faces.find((f) => f.family.toLowerCase() === normalized.toLowerCase()) ??
    faces.find((f) => f.family.toLowerCase() === DEFAULT_FONT.toLowerCase()) ??
    faces[0];

  const regularBytes = await readFontFile(face.regular);
  const boldBytes = face.bold ? await readFontFile(face.bold) : regularBytes;

  // subset: true הכרחי. בהטמעה מלאה pdf-lib בונה טבלת ToUnicode שגויה
  // לספרות שמופיעות בתוך מחרוזת עברית, והטקסט שנוצר אינו ניתן לחיפוש
  // או להעתקה נכונה. בנוסף, תת־קבוצה מקטינה משמעותית את הקובץ הסופי.
  const regular = await pdf.embedFont(regularBytes, { subset: true });
  const bold = await pdf.embedFont(boldBytes, { subset: true });

  return { regular, bold, family: face.family };
}
