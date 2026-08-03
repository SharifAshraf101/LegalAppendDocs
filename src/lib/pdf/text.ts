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

export interface DrawTextOptions {
  /** נקודת עיגון במרחב החזותי; המשמעות נקבעת לפי align */
  vx: number;
  /** קו הבסיס של השורה, במרחב החזותי */
  vy: number;
  size: number;
  font: PDFFont;
  color?: RGB;
  opacity?: number;
  align?: Align;
  base?: 'rtl' | 'ltr';
}

/** רוחב הטקסט. אינו תלוי בסדר הגליפים, ולכן נמדד על המחרוזת הלוגית. */
export function measure(text: string, font: PDFFont, size: number): number {
  if (!text) return 0;
  return font.widthOfTextAtSize(text, size);
}

/** מצייר שורה אחת ומחזיר את רוחבה */
export function drawText(page: PDFPage, text: string, o: DrawTextOptions): number {
  if (!text) return 0;

  const runs = resolveRuns(text, o.base ?? 'rtl');
  const widths = runs.map((run) => measure(run.text, o.font, o.size));
  const total = widths.reduce((sum, w) => sum + w, 0);

  const align = o.align ?? 'right';
  let left = align === 'right' ? o.vx - total : align === 'center' ? o.vx - total / 2 : o.vx;

  runs.forEach((run, i) => {
    const anchor = place(page, left, o.vy);
    page.drawText(run.text, {
      x: anchor.x,
      y: anchor.y,
      size: o.size,
      font: o.font,
      color: o.color,
      opacity: o.opacity,
      rotate: anchor.rotate,
    });
    left += widths[i];
  });

  return total;
}
