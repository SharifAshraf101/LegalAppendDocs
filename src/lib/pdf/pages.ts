import { rgb, type PDFDocument, type PDFPage } from 'pdf-lib';
import { wrapText } from '../bidi';
import { docStrings, pageLabel } from '../labels';
import type { EmbeddedFonts } from '../fonts';
import type { PleadingPackage } from '../types';
import { A4 } from './geometry';
import { drawText, measure as measureText, type Align, type FontLike } from './text';

/**
 * יצירת העמודים שהמערכת מחוללת בעצמה: תוכן העניינים ודפי ההסבר.
 * כל העמודים האלה נוצרים בגודל A4, ללא סיבוב, ובכיוון ימין־לשמאל.
 */

const MARGIN = { top: 70, bottom: 70, side: 56 };
const CONTENT_WIDTH = A4.width - MARGIN.side * 2;
const RIGHT = A4.width - MARGIN.side;
const LEFT = MARGIN.side;

const BLACK = rgb(0, 0, 0);
const GRID = rgb(0.35, 0.35, 0.35);

/* ── עזרי ציור ── */

/** עמודים מחוללים הם A4 ללא סיבוב, ולכן המרחב החזותי זהה למרחב העמוד */
function drawRtl(
  page: PDFPage,
  text: string,
  opts: {
    x: number;
    y: number;
    size: number;
    font: FontLike;
    color?: any;
    align?: Align;
    base?: 'rtl' | 'ltr';
  }
) {
  return drawText(page, text, {
    vx: opts.x,
    vy: opts.y,
    size: opts.size,
    font: opts.font,
    color: opts.color ?? BLACK,
    align: opts.align ?? 'right',
    base: opts.base,
  });
}

/* ── תוכן עניינים ── */

const TOC = {
  titleSize: 22,
  headerSize: 12,
  rowSize: 12,
  lineGap: 1.45,
  cellPadY: 7,
  cellPadX: 8,
  labelWidth: 74,
  pageWidth: 74,
};

export interface TocEntry {
  label: string;
  title: string;
  page: number;
}

interface PlannedRow extends TocEntry {
  lines: string[];
  height: number;
}

export interface TocPlan {
  pages: PlannedRow[][];
  count: number;
}

const titleColWidth = () => CONTENT_WIDTH - TOC.labelWidth - TOC.pageWidth;

function rowHeight(lines: number): number {
  return lines * TOC.rowSize * TOC.lineGap + TOC.cellPadY * 2;
}

const headerHeight = () => TOC.headerSize * TOC.lineGap + TOC.cellPadY * 2;

/** בלוק הכותרת מופיע רק בעמוד הראשון של תוכן העניינים */
const titleBlockHeight = () => TOC.titleSize * 2.2;

/**
 * מחשב לכמה עמודים יתפרס תוכן העניינים ואילו שורות יופיעו בכל עמוד.
 * הפונקציה משמשת גם באיטרציית החישוב וגם בציור בפועל, כדי ששני
 * המעברים ייתנו בדיוק את אותה תוצאה.
 */
export function planToc(entries: TocEntry[], fonts: EmbeddedFonts): TocPlan {
  const measure = (s: string) => measureText(s, fonts.regular, TOC.rowSize);
  const maxTitleWidth = titleColWidth() - TOC.cellPadX * 2;

  const rows: PlannedRow[] = entries.map((entry) => {
    const lines = wrapText(entry.title || '—', maxTitleWidth, measure);
    return { ...entry, lines, height: rowHeight(Math.max(1, lines.length)) };
  });

  const pages: PlannedRow[][] = [];
  let current: PlannedRow[] = [];
  let available =
    A4.height - MARGIN.top - MARGIN.bottom - titleBlockHeight() - headerHeight();

  for (const row of rows) {
    if (current.length > 0 && row.height > available) {
      pages.push(current);
      current = [];
      available = A4.height - MARGIN.top - MARGIN.bottom - headerHeight();
    }
    current.push(row);
    available -= row.height;
  }
  if (current.length > 0 || pages.length === 0) pages.push(current);

  return { pages, count: pages.length };
}

/** מצייר את עמודי תוכן העניינים ומחזיר אותם לפי הסדר */
export function drawToc(
  pdf: PDFDocument,
  plan: TocPlan,
  fonts: EmbeddedFonts,
  pkg: PleadingPackage
): PDFPage[] {
  const created: PDFPage[] = [];
  const titleW = titleColWidth();
  const words = docStrings(pkg.language);
  const base = pkg.language === 'en' ? 'ltr' : 'rtl';

  // סדר העמודות מתהפך לפי כיוון שפת המסמך: הסימון תמיד בצד ההתחלה
  const labelX = base === 'rtl' ? RIGHT - TOC.labelWidth : LEFT;
  const pageX = base === 'rtl' ? LEFT : RIGHT - TOC.pageWidth;
  const titleX = base === 'rtl' ? labelX - titleW : LEFT + TOC.labelWidth;

  plan.pages.forEach((rows, pageIndex) => {
    const page = pdf.addPage([A4.width, A4.height]);
    created.push(page);
    let y = A4.height - MARGIN.top;

    if (pageIndex === 0) {
      drawRtl(page, pkg.toc_title || words.toc, {
        x: A4.width / 2,
        y: y - TOC.titleSize,
        size: TOC.titleSize,
        font: fonts.bold,
        align: 'center',
        base,
      });
      y -= titleBlockHeight();
    }

    // שורת כותרות
    const hH = headerHeight();
    const headers: Array<[number, number, string]> = [
      [labelX, TOC.labelWidth, words.colLabel],
      [titleX, titleW, words.colTitle],
      [pageX, TOC.pageWidth, words.colPage],
    ];
    for (const [x, width, text] of headers) {
      page.drawRectangle({
        x,
        y: y - hH,
        width,
        height: hH,
        borderColor: GRID,
        borderWidth: 0.8,
        color: rgb(0.94, 0.95, 0.97),
      });
      drawRtl(page, text, {
        x: x + width / 2,
        y: y - hH + TOC.cellPadY + 2,
        size: TOC.headerSize,
        font: fonts.bold,
        align: 'center',
        base,
      });
    }
    y -= hH;

    for (const row of rows) {
      const cells: Array<[number, number]> = [
        [labelX, TOC.labelWidth],
        [titleX, titleW],
        [pageX, TOC.pageWidth],
      ];
      for (const [x, width] of cells) {
        page.drawRectangle({
          x,
          y: y - row.height,
          width,
          height: row.height,
          borderColor: GRID,
          borderWidth: 0.8,
        });
      }

      const firstBaseline = y - TOC.cellPadY - TOC.rowSize;
      drawRtl(page, row.label, {
        x: labelX + TOC.labelWidth / 2,
        y: firstBaseline,
        size: TOC.rowSize,
        font: fonts.bold,
        align: 'center',
        base,
      });
      drawRtl(page, String(row.page), {
        x: pageX + TOC.pageWidth / 2,
        y: firstBaseline,
        size: TOC.rowSize,
        font: fonts.regular,
        align: 'center',
      });
      row.lines.forEach((line, i) => {
        drawRtl(page, line, {
          x: base === 'rtl' ? titleX + titleW - TOC.cellPadX : titleX + TOC.cellPadX,
          y: firstBaseline - i * TOC.rowSize * TOC.lineGap,
          size: TOC.rowSize,
          font: fonts.regular,
          align: base === 'rtl' ? 'right' : 'left',
          base,
        });
      });

      y -= row.height;
    }
  });

  return created;
}

/* ── דף הסבר לנספח ── */

const SEP = {
  labelSize: 30,
  titleSize: 18,
  pageRefSize: 14,
  lineGap: 1.5,
};

export interface SeparatorContent {
  label: string;
  title: string;
  description: string;
  /** העמוד שבו מתחיל המסמך המצורף; null אם אין להציג הפניה */
  startPage: number | null;
}

/**
 * דף הסבר ממורכז לפני כל נספח: הסימון בגדול, שם הנספח ותיאורו,
 * והפניה לעמוד שבו מתחיל המסמך המצורף.
 */
export function drawSeparator(
  pdf: PDFDocument,
  fonts: EmbeddedFonts,
  pkg: PleadingPackage,
  content: SeparatorContent
): PDFPage {
  const page = pdf.addPage([A4.width, A4.height]);
  const centerX = A4.width / 2;
  const maxWidth = CONTENT_WIDTH - 40;
  const base = pkg.language === 'en' ? 'ltr' : 'rtl';

  const titleLines = wrapText(content.title || '', maxWidth, (s) =>
    measureText(s, fonts.bold, SEP.titleSize)
  );
  const descLines = content.description
    ? wrapText(content.description, maxWidth, (s) =>
        measureText(s, fonts.regular, SEP.pageRefSize)
      )
    : [];

  const blockHeight =
    SEP.labelSize * 1.6 +
    36 +
    titleLines.length * SEP.titleSize * SEP.lineGap +
    (descLines.length ? 24 + descLines.length * SEP.pageRefSize * SEP.lineGap : 0) +
    (content.startPage !== null ? 40 + SEP.pageRefSize : 0);

  let y = (A4.height + blockHeight) / 2 - SEP.labelSize;

  drawRtl(page, `${docStrings(pkg.language).annex} ${content.label}`, {
    x: centerX,
    y,
    size: SEP.labelSize,
    font: fonts.bold,
    align: 'center',
    base,
  });
  y -= SEP.labelSize * 0.6 + 36;

  for (const line of titleLines) {
    drawRtl(page, line, {
      x: centerX,
      y,
      size: SEP.titleSize,
      font: fonts.bold,
      align: 'center',
      base,
    });
    y -= SEP.titleSize * SEP.lineGap;
  }

  if (descLines.length) {
    y -= 24;
    for (const line of descLines) {
      drawRtl(page, line, {
        x: centerX,
        y,
        size: SEP.pageRefSize,
        font: fonts.regular,
        align: 'center',
        color: rgb(0.2, 0.2, 0.2),
        base,
      });
      y -= SEP.pageRefSize * SEP.lineGap;
    }
  }

  if (content.startPage !== null) {
    y -= 40;
    const style = pkg.page_label_style === 'plain' ? 'short' : pkg.page_label_style;
    drawRtl(page, pageLabel(content.startPage, style, pkg.language), {
      x: centerX,
      y,
      size: SEP.pageRefSize,
      font: fonts.regular,
      align: 'center',
      base,
    });
  }

  return page;
}
