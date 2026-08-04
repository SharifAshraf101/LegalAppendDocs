import type { PDFFont, PDFPage, RGB } from 'pdf-lib';
import { resolveRuns } from '../bidi';
import { place } from './geometry';

/**
 * ציור טקסט דו־כיווני על עמוד.
 *
 * הטקסט מפורק לריצות כיווניות, וכל ריצה מצוירת בנפרד במיקום שחושב לה.
 * כך כל שכבה עושה את מה שהיא יודעת: ה-Bidi שלנו קובע את סדר הריצות,
 * ו-fontkit מעצב והופך את הגליפים בתוך כל ריצה — כולל צורות החיבור
 * של הערבית ושיקוף סוגריים.
 *
 * המיקום נמסר במרחב החזותי של העמוד, ולכן הפונקציה עובדת נכון גם על
 * עמודים הנושאים /Rotate.
 */

export type Align = 'right' | 'center' | 'left';

/**
 * גופן קבוע, או בורר שמחזיר גופן לפי הכתב של הקטע. הבורר מאפשר לצייר
 * שם נספח בעברית בתוך מסמך בערבית מבלי שהאותיות ייעלמו.
 */
export type FontLike = PDFFont | ((text: string) => PDFFont);

const resolveFont = (font: FontLike, text: string): PDFFont =>
  typeof font === 'function' ? font(text) : font;

export interface DrawTextOptions {
  /** נקודת עיגון במרחב החזותי; המשמעות נקבעת לפי align */
  vx: number;
  /** קו הבסיס של השורה, במרחב החזותי */
  vy: number;
  size: number;
  font: FontLike;
  color?: RGB;
  opacity?: number;
  align?: Align;
  base?: 'rtl' | 'ltr';
}

/**
 * רוחב הטקסט. הרוחב אינו תלוי בסדר הגליפים, אך כן בגופן, ולכן המדידה
 * מתבצעת ריצה־ריצה — בדיוק כפי שהטקסט ייוצר.
 */
export function measure(text: string, font: FontLike, size: number): number {
  if (!text) return 0;
  if (typeof font !== 'function') return font.widthOfTextAtSize(text, size);
  return resolveRuns(text, 'rtl').reduce(
    (sum, run) => sum + font(run.text).widthOfTextAtSize(run.text, size),
    0
  );
}

/** מצייר שורה אחת ומחזיר את רוחבה */
export function drawText(page: PDFPage, text: string, o: DrawTextOptions): number {
  if (!text) return 0;

  const runs = resolveRuns(text, o.base ?? 'rtl');
  const fonts = runs.map((run) => resolveFont(o.font, run.text));
  const widths = runs.map((run, i) => fonts[i].widthOfTextAtSize(run.text, o.size));
  const total = widths.reduce((sum, w) => sum + w, 0);

  const align = o.align ?? 'right';
  let left = align === 'right' ? o.vx - total : align === 'center' ? o.vx - total / 2 : o.vx;

  runs.forEach((run, i) => {
    const anchor = place(page, left, o.vy);
    page.drawText(run.text, {
      x: anchor.x,
      y: anchor.y,
      size: o.size,
      font: fonts[i],
      color: o.color,
      opacity: o.opacity,
      rotate: anchor.rotate,
    });
    left += widths[i];
  });

  return total;
}
