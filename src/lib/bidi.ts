/**
 * פירוק טקסט דו־כיווני לריצות כיווניות, לצורך ציור ב-pdf-lib.
 *
 * חלוקת האחריות:
 *   כאן  — סדר הריצות על השורה, לפי אלגוריתם ה-Bidi של יוניקוד.
 *   fontkit — עיצוב הגליפים בתוך כל ריצה והיפוכה, כולל צורות החיבור
 *             של הערבית ושיקוף סוגריים.
 *
 * הפרדה זו הכרחית. fontkit מהפך ריצת RTL כמקשה אחת ואינו מיישם Bidi:
 * במחרוזת "מיום 11.2.2023" הוא היה מהפך גם את התאריך ומצייר 3202.2.11.
 * מנגד, היפוך התווים אצלנו לפני העיצוב היה שובר את צורות החיבור בערבית,
 * כי אות פותחת ואות סוגרת מתחלפות. לכן כל ריצה נמסרת ל-fontkit בסדר
 * הלוגי שלה, ואנחנו רק קובעים היכן היא ממוקמת על השורה.
 */

const RTL_RANGES: Array<[number, number]> = [
  [0x0590, 0x05ff], // עברית
  [0xfb1d, 0xfb4f], // צורות תצוגה של עברית
  [0x0600, 0x06ff], // ערבית
  [0x0750, 0x077f], // ערבית מורחבת
  [0x08a0, 0x08ff],
  [0xfb50, 0xfdff], // צורות תצוגה של ערבית A
  [0xfe70, 0xfeff], // צורות תצוגה של ערבית B
];

type Dir = 'R' | 'L' | 'N';

function isRtlChar(ch: string): boolean {
  const c = ch.codePointAt(0)!;
  return RTL_RANGES.some(([lo, hi]) => c >= lo && c <= hi);
}

function isLtrChar(ch: string): boolean {
  // אותיות לטיניות, ספרות ותווים אחרים בעלי כיווניות חזקה שמאל־לימין
  return /[A-Za-z0-9À-ɏͰ-֏]/.test(ch) && !isRtlChar(ch);
}

function classify(ch: string): Dir {
  if (isRtlChar(ch)) return 'R';
  if (isLtrChar(ch)) return 'L';
  return 'N';
}

interface Run {
  dir: Dir;
  text: string;
}

function tokenize(text: string): Run[] {
  const runs: Run[] = [];
  for (const ch of text) {
    const dir = classify(ch);
    const last = runs[runs.length - 1];
    if (last && last.dir === dir) last.text += ch;
    else runs.push({ dir, text: ch });
  }
  return runs;
}

/** כללי N1/N2 של UBA: ניטרלים בין שני צדדים זהים מקבלים את כיוונם, אחרת כיוון הבסיס */
function resolveNeutrals(runs: Run[], base: Dir): Run[] {
  const out = runs.map((r) => ({ ...r }));
  for (let i = 0; i < out.length; i++) {
    if (out[i].dir !== 'N') continue;
    const prev = i > 0 ? out[i - 1].dir : base;
    const next = i < out.length - 1 ? out[i + 1].dir : base;
    out[i].dir = prev === next && prev !== 'N' ? prev : base;
  }
  const merged: Run[] = [];
  for (const run of out) {
    const last = merged[merged.length - 1];
    if (last && last.dir === run.dir) last.text += run.text;
    else merged.push({ ...run });
  }
  return merged;
}

export interface DirectionalRun {
  /** כיוון הריצה, כפי שיימסר ל-fontkit */
  rtl: boolean;
  /** הטקסט בסדר הלוגי שלו, כדי שהעיצוב יהיה נכון */
  text: string;
}

/**
 * מחזיר את ריצות הטקסט לפי סדר הופעתן על השורה, משמאל לימין.
 * הטקסט בתוך כל ריצה נשאר בסדר לוגי.
 */
export function resolveRuns(text: string, base: 'rtl' | 'ltr' = 'rtl'): DirectionalRun[] {
  if (!text) return [];
  const baseDir: Dir = base === 'rtl' ? 'R' : 'L';
  const runs = resolveNeutrals(tokenize(text), baseDir);
  const ordered = baseDir === 'R' ? runs.slice().reverse() : runs;
  return ordered.map((r) => ({ rtl: r.dir === 'R', text: r.text }));
}

export function hasRtl(text: string): boolean {
  return Array.from(text).some(isRtlChar);
}

/**
 * שבירת טקסט לשורות לפי רוחב מרבי. השבירה מתבצעת על הטקסט הלוגי;
 * רוחב השורה אינו תלוי בסדר הגליפים, ולכן המדידה תקפה.
 */
export function wrapText(
  text: string,
  maxWidth: number,
  measure: (s: string) => number
): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (measure(candidate) <= maxWidth || !current) {
        current = candidate;
      } else {
        lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}
