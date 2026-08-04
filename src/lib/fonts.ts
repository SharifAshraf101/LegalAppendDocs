import { promises as fs } from 'fs';
import path from 'path';
import fontkit from '@pdf-lib/fontkit';
import type { PDFDocument, PDFFont } from 'pdf-lib';

/**
 * ניהול גופנים להטבעה ב-PDF.
 *
 * המערכת מגיעה עם גופנים ברישיון OFL, המתיר הטמעה ב-PDF והפצה, ולכן
 * מתאימים גם להרצה בענן. גופן David של Windows אינו נכלל בכוונה:
 * הרישיון שלו אינו מתיר בהכרח העתקה לשרת או הטמעה. משרד שברשותו רישיון
 * מתאים יכול להעתיק קובץ TTF לתיקיית public/fonts והוא יופיע ברשימה.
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

const fileCache = new Map<string, Buffer>();

async function readFontFile(file: string): Promise<Buffer> {
  const cached = fileCache.get(file);
  if (cached) return cached;
  const buf = await fs.readFile(path.join(FONTS_DIR, file));
  fileCache.set(file, buf);
  return buf;
}

/* ── כתבים ── */

export type Script = 'hebrew' | 'arabic' | 'latin';

const SCRIPT_RANGES: Array<[Script, Array<[number, number]>]> = [
  [
    'hebrew',
    [
      [0x0590, 0x05ff],
      [0xfb1d, 0xfb4f],
    ],
  ],
  [
    'arabic',
    [
      [0x0600, 0x06ff],
      [0x0750, 0x077f],
      [0x08a0, 0x08ff],
      [0xfb50, 0xfdff],
      [0xfe70, 0xfeff],
    ],
  ],
];

/** תו מייצג לכל כתב, לבדיקת כיסוי הגופן */
const PROBE: Record<Script, number> = {
  hebrew: 0x05d0, // א
  arabic: 0x0627, // ا
  latin: 0x0041, // A
};

/** הכתב של קטע טקסט, לפי התו החזק הראשון */
export function scriptOf(text: string): Script {
  for (const ch of text) {
    const code = ch.codePointAt(0)!;
    for (const [script, ranges] of SCRIPT_RANGES) {
      if (ranges.some(([lo, hi]) => code >= lo && code <= hi)) return script;
    }
  }
  return 'latin';
}

const SCRIPT_OF_LANGUAGE: Record<string, Script> = {
  he: 'hebrew',
  ar: 'arabic',
  en: 'latin',
};

async function faceCovers(face: FontFace, script: Script): Promise<boolean> {
  const font: any = (fontkit as any).create(await readFontFile(face.regular));
  if (typeof font.hasGlyphForCodePoint === 'function') {
    return Boolean(font.hasGlyphForCodePoint(PROBE[script]));
  }
  const glyphs = font.glyphsForString?.(String.fromCodePoint(PROBE[script])) ?? [];
  return glyphs.length > 0 && glyphs[0].id !== 0;
}

function resolveFace(faces: FontFace[], family: string): FontFace {
  const normalized = family.replace(/\s+/g, '').toLowerCase();
  return (
    faces.find((f) => f.family.toLowerCase() === normalized) ??
    faces.find((f) => f.family.toLowerCase() === DEFAULT_FONT.toLowerCase()) ??
    faces[0]
  );
}

/** האם קיים בכלל גופן המכסה את שפת המסמך */
export async function coversLanguage(family: string, language: string): Promise<boolean> {
  const script = SCRIPT_OF_LANGUAGE[language];
  if (!script) return true;
  const faces = await catalog();
  if (faces.length === 0) return false;
  return faceCovers(resolveFace(faces, family), script);
}

/**
 * האם הגופן מסתמך על חיבור קורסיבי (מאפיין GPOS בשם curs).
 *
 * גופני נַסְח' קליגרפיים — Amiri, Scheherazade, Lateef — מחברים אותיות
 * באמצעות התאמת מיקום ולא באמצעות מידות התו. pdf-lib מצייר לפי מידות
 * התו בלבד, ולכן בגופנים כאלה האותיות הערביות יוצאות מנותקות זו מזו.
 * הבדיקה מזהירה מראש במקום להפיק מסמך שנראה שבור.
 */
export async function usesCursiveAttachment(family: string): Promise<boolean> {
  const faces = await catalog();
  if (faces.length === 0) return false;
  const face = resolveFace(faces, family);
  const font: any = (fontkit as any).create(await readFontFile(face.regular));
  const features: Array<{ tag?: string }> = font.GPOS?.featureList ?? [];
  return features.some((f) => f.tag === 'curs');
}

/** משפחת גופן המכסה את השפה, או null אם אין כזו */
export async function pickFontFor(language: string): Promise<string | null> {
  const script = SCRIPT_OF_LANGUAGE[language];
  if (!script) return null;
  for (const face of await catalog()) {
    if (await faceCovers(face, script)) return face.family;
  }
  return null;
}

/* ── הטבעה ── */

export interface EmbeddedFonts {
  family: string;
  /** בוחר גופן לקטע טקסט לפי הכתב שבו */
  regular: (text: string) => PDFFont;
  bold: (text: string) => PDFFont;
}

interface FacePair {
  regular: PDFFont;
  bold: PDFFont;
}

/**
 * מטביע את הגופנים הדרושים למסמך.
 *
 * `texts` הוא כל הטקסט שהמערכת עומדת לצייר. ממנו נגזרים הכתבים הנדרשים,
 * ורק הם מוטבעים — כרך בעברית בלבד לא יישא גופן ערבי. כשהגופן הראשי
 * אינו מכסה כתב מסוים, נבחר לו גופן חלופי מהתיקייה; בלי זה שם נספח
 * בעברית במסמך בערבית היה מצויר כריבועים ריקים.
 */
export async function embed(
  pdf: PDFDocument,
  family: string = DEFAULT_FONT,
  texts: string[] = []
): Promise<EmbeddedFonts> {
  pdf.registerFontkit(fontkit);
  const faces = await catalog();
  if (faces.length === 0) {
    throw new Error(
      'לא נמצא אף קובץ גופן בתיקייה public/fonts. יש להוסיף קובץ TTF לפני הפקת מסמכים.'
    );
  }

  const primary = resolveFace(faces, family);
  const embedded = new Map<string, FacePair>();

  const embedFace = async (face: FontFace): Promise<FacePair> => {
    const cached = embedded.get(face.family);
    if (cached) return cached;
    // subset: false הכרחי. תת־הקבוצה של pdf-lib מאבדת את המתארים של
    // גליפים מורכבים, וטקסט ערבי יוצא ריק או קטוע. ההטמעה המלאה מגדילה
    // את הקובץ בכ-150KB לגופן — מחיר סביר עבור מסמך שמוגש לבית משפט.
    const pair: FacePair = {
      regular: await pdf.embedFont(await readFontFile(face.regular), { subset: false }),
      bold: await pdf.embedFont(await readFontFile(face.bold ?? face.regular), {
        subset: false,
      }),
    };
    embedded.set(face.family, pair);
    return pair;
  };

  const primaryPair = await embedFace(primary);
  const byScript = new Map<Script, FacePair>();

  // לטינית נדרשת תמיד: ספרות ומספרי עמודים מופיעים בכל מסמך
  const needed = new Set<Script>(['latin']);
  for (const text of texts) if (text) needed.add(scriptOf(text));

  for (const script of Array.from(needed)) {
    if (await faceCovers(primary, script)) {
      byScript.set(script, primaryPair);
      continue;
    }
    for (const candidate of faces) {
      if (candidate.family === primary.family) continue;
      if (await faceCovers(candidate, script)) {
        byScript.set(script, await embedFace(candidate));
        break;
      }
    }
  }

  const pick =
    (weight: keyof FacePair) =>
    (text: string): PDFFont =>
      (byScript.get(scriptOf(text)) ?? primaryPair)[weight];

  return { family: primary.family, regular: pick('regular'), bold: pick('bold') };
}
