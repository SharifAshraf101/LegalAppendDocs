/**
 * סוגי הקבצים שניתן לצרף, לפי דרך ההמרה שלהם ל-PDF.
 * משותף לשרת (בחירת ממיר) וללקוח (סינון בחלון בחירת הקבצים).
 */

export type SourceKind =
  | 'pdf'
  /** נטמע ישירות על ידי pdf-lib */
  | 'image'
  /** תמונה שמפוענחת תחילה על ידי מערכת ההפעלה */
  | 'raster'
  | 'word'
  | 'excel'
  | 'powerpoint'
  | 'text'
  /** מוצג ומודפס על ידי הדפדפן: HTML ו-SVG */
  | 'web'
  | 'unsupported';

const KINDS: Record<Exclude<SourceKind, 'unsupported'>, string[]> = {
  pdf: ['pdf'],
  image: ['jpg', 'jpeg', 'jfif', 'png'],
  raster: ['gif', 'bmp', 'tif', 'tiff', 'webp', 'heic', 'heif', 'ico'],
  word: ['doc', 'docx', 'docm', 'dot', 'dotx', 'rtf', 'odt'],
  excel: ['xls', 'xlsx', 'xlsm', 'xlsb', 'csv', 'ods'],
  powerpoint: ['ppt', 'pptx', 'pptm', 'pps', 'ppsx', 'odp'],
  text: ['txt', 'md', 'log', 'json', 'xml'],
  web: ['html', 'htm', 'mht', 'mhtml', 'svg'],
};

const BY_EXTENSION = new Map<string, SourceKind>(
  Object.entries(KINDS).flatMap(([kind, exts]) => exts.map((ext) => [ext, kind as SourceKind]))
);

export const extensionOf = (fileName: string) =>
  fileName.includes('.') ? fileName.toLowerCase().split('.').pop()! : '';

export function kindOf(fileName: string): SourceKind {
  return BY_EXTENSION.get(extensionOf(fileName)) ?? 'unsupported';
}

/**
 * בגרסת הדפדפן אין תוכנות המרה מקומיות, ולכן חלון בחירת הקבצים מציע רק
 * את מה שניתן לקלוט שם: PDF, תמונות שהדפדפן מפענח, ומסמכי Office שהמערכת
 * המארחת יודעת להמיר.
 */
// מסמכי Word ו-PowerPoint מומרים בשרת של המערכת המארחת (ראו web/convert.ts)
const WEB_OFFICE = ['doc', 'docx', 'docm', 'rtf', 'odt', 'ppt', 'pptx', 'pptm', 'pps', 'ppsx', 'odp'];
const WEB_EXTENSIONS = [...KINDS.pdf, ...WEB_OFFICE, ...KINDS.image, 'gif', 'bmp', 'webp', 'ico'];

/** ערך ל-accept של שדה בחירת קבצים */
export const ACCEPT = (
  process.env.NEXT_PUBLIC_ANNEX_WEB === '1' ? WEB_EXTENSIONS : [...BY_EXTENSION.keys()]
)
  .map((ext) => `.${ext}`)
  .join(',');
