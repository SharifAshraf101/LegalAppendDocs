import { PDFDocument, rgb, type PDFPage } from 'pdf-lib';
import { embed, type EmbeddedFonts } from '../fonts';
import { annexLabel, docStrings, pageLabel } from '../labels';
import * as storage from '../storage';
import type {
  Annex,
  AnnexFile,
  AnnexLayout,
  PackageDocument,
  PackageLayout,
  PleadingPackage,
  StampPosition,
  StampScope,
} from '../types';
import { place, visualBox } from './geometry';
import { drawSeparator, drawToc, planToc, type TocEntry } from './pages';
import { drawText, measure } from './text';

/**
 * מנוע יצירת הכרך.
 *
 * הרכב המסמך הסופי:
 *   המסמכים הראשיים → תוכן עניינים → [דף הסבר + עמודי הנספח] לכל נספח.
 *
 * מספרי העמודים אינם ניתנים לגזירה ממספר הקבצים, ולכן המנוע קורא את
 * מספר העמודים בפועל מכל PDF. תוכן העניינים עצמו עשוי להשתרע על יותר
 * מעמוד אחד, וכל עמוד נוסף שלו מזיז את כל הנספחים שאחריו — לכן החישוב
 * מתבצע איטרטיבית עד להתכנסות.
 */

export interface AnnexBundle {
  annex: Annex;
  files: AnnexFile[];
}

export interface BuildInput {
  pkg: PleadingPackage;
  documents: PackageDocument[];
  annexes: AnnexBundle[];
}

export interface BuildResult {
  bytes: Uint8Array;
  layout: PackageLayout;
}

type PageKind = 'main' | 'toc' | 'separator' | 'annex';

interface PageMeta {
  kind: PageKind;
  numbered: boolean;
  annexIndex: number | null;
  /** מיקום העמוד בתוך הנספח, 0-based */
  offsetInAnnex: number;
}

const sortByOrder = <T extends { sort_order: number }>(items: T[]): T[] =>
  [...items].sort((a, b) => a.sort_order - b.sort_order);

/* ── שלב א׳: חישוב מיקומים ── */

interface CountedAnnex {
  bundle: AnnexBundle;
  label: string;
  pageCount: number;
  hasSeparator: boolean;
}

export function computeLayout(
  pkg: PleadingPackage,
  documents: PackageDocument[],
  annexes: CountedAnnex[],
  tocPages: number
): PackageLayout {
  const docs: PackageLayout['documents'] = [];
  let cursor = 0;

  for (const doc of documents) {
    const start = cursor + 1;
    cursor += doc.page_count;
    docs.push({
      document_id: doc.id,
      title: doc.title || doc.file_name,
      start_page: start,
      end_page: Math.max(start, cursor),
      page_count: doc.page_count,
    });
  }

  const mainPages = cursor;
  const tocStart = tocPages > 0 ? cursor + 1 : null;
  cursor += tocPages;

  const laidOut: AnnexLayout[] = annexes.map(({ bundle, label, pageCount, hasSeparator }) => {
    const separatorPage = hasSeparator ? ++cursor : null;
    const start = cursor + 1;
    cursor += pageCount;
    const end = pageCount > 0 ? cursor : start - 1;

    // כשאין קבצים, ההפניה מצביעה על דף ההסבר כדי לא להפנות לעמוד לא קיים
    const firstContentPage = pageCount > 0 ? start : separatorPage;
    const tocPage =
      pkg.toc_target === 'separator' && separatorPage !== null
        ? separatorPage
        : firstContentPage ?? start;

    return {
      annex_id: bundle.annex.id,
      label,
      title: bundle.annex.title,
      description: bundle.annex.description,
      separator_page: separatorPage,
      start_page: start,
      end_page: end,
      page_count: pageCount,
      toc_page: tocPage,
      include_in_toc: bundle.annex.include_in_toc !== false,
    };
  });

  return {
    main_pages: mainPages,
    toc_pages: tocPages,
    toc_start_page: tocStart,
    total_pages: cursor,
    annexes: laidOut,
    documents: docs,
    iterations: 1,
  };
}

const tocEntries = (layout: PackageLayout): TocEntry[] =>
  layout.annexes
    .filter((a) => a.include_in_toc)
    .map((a) => ({ label: a.label, title: a.title, page: a.toc_page }));

/* ── טעינת מקורות ── */

interface LoadedSource {
  doc: PDFDocument;
  pageCount: number;
}

async function loadSource(
  cache: Map<string, LoadedSource>,
  fileUrl: string
): Promise<LoadedSource> {
  const cached = cache.get(fileUrl);
  if (cached) return cached;
  const bytes = await storage.load(fileUrl);
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const loaded = { doc, pageCount: doc.getPageCount() };
  cache.set(fileUrl, loaded);
  return loaded;
}

/**
 * חישוב הפריסה בלבד, בלי לייצר את הקובץ. משמש לכפתור "חשב עמודים"
 * ולהצגת טווח העמודים של כל נספח בממשק.
 */
export async function calculateLayout(input: BuildInput): Promise<PackageLayout> {
  const { pkg } = input;
  const documents = sortByOrder(input.documents);
  const annexes = [...input.annexes].sort(
    (a, b) => a.annex.sort_order - b.annex.sort_order
  );

  const cache = new Map<string, LoadedSource>();
  const counted = await countAnnexes(pkg, annexes, cache);

  // גופנים נדרשים כדי למדוד את שבירת השורות בתוכן העניינים
  const probe = await PDFDocument.create();
  const fonts = await embed(probe, pkg.font_family, textsToRender(pkg, counted));

  return converge(pkg, documents, counted, fonts);
}

async function countAnnexes(
  pkg: PleadingPackage,
  annexes: AnnexBundle[],
  cache: Map<string, LoadedSource>
): Promise<CountedAnnex[]> {
  const out: CountedAnnex[] = [];
  for (let i = 0; i < annexes.length; i++) {
    const bundle = annexes[i];
    const files = sortByOrder(bundle.files);
    let pageCount = 0;
    for (const file of files) {
      const src = await loadSource(cache, file.file_url);
      pageCount += src.pageCount;
    }
    out.push({
      bundle: { annex: bundle.annex, files },
      label:
        bundle.annex.label_override?.trim() ||
        annexLabel(i + 1, pkg.annex_label_style),
      pageCount,
      hasSeparator: pkg.separator_enabled && bundle.annex.separator_enabled !== false,
    });
  }
  return out;
}

/**
 * כל הטקסט שהמערכת עומדת לצייר בעצמה. משמש לקביעת הכתבים הנדרשים,
 * כדי להטביע רק את הגופנים שבאמת דרושים למסמך.
 */
function textsToRender(pkg: PleadingPackage, annexes: CountedAnnex[]): string[] {
  const words = docStrings(pkg.language);
  return [
    pkg.toc_title || words.toc,
    words.annex,
    words.colLabel,
    words.colTitle,
    words.colPage,
    words.pageShort,
    words.pageFull,
    pkg.stamp.template,
    ...annexes.flatMap((entry) => [
      entry.label,
      entry.bundle.annex.title,
      entry.bundle.annex.description,
    ]),
  ].filter(Boolean);
}

/**
 * שני המעברים של המפרט: חישוב טיוטה, מדידת תוכן העניינים, וחישוב חוזר
 * עד שמספר עמודי תוכן העניינים יציב.
 */
function converge(
  pkg: PleadingPackage,
  documents: PackageDocument[],
  annexes: CountedAnnex[],
  fonts: EmbeddedFonts
): PackageLayout {
  let tocPages = pkg.toc_enabled ? 1 : 0;
  let layout = computeLayout(pkg, documents, annexes, tocPages);
  let iterations = 1;

  if (pkg.toc_enabled) {
    for (let i = 0; i < 8; i++) {
      const plan = planToc(tocEntries(layout), fonts);
      if (plan.count === tocPages) break;
      tocPages = plan.count;
      layout = computeLayout(pkg, documents, annexes, tocPages);
      iterations++;
    }
  }

  return { ...layout, iterations };
}

/* ── שלב ב׳: הרכבת הקובץ ── */

export async function build(
  input: BuildInput,
  onProgress?: (percent: number, note: string) => void
): Promise<BuildResult> {
  const { pkg } = input;
  const documents = sortByOrder(input.documents);
  const annexBundles = [...input.annexes].sort(
    (a, b) => a.annex.sort_order - b.annex.sort_order
  );

  const report = (p: number, note: string) => onProgress?.(p, note);
  const cache = new Map<string, LoadedSource>();

  report(5, 'קורא את קובצי המקור');
  const counted = await countAnnexes(pkg, annexBundles, cache);

  const out = await PDFDocument.create();
  const fonts = await embed(out, pkg.font_family, textsToRender(pkg, counted));

  report(20, 'מחשב מיקומי עמודים');
  const layout = converge(pkg, documents, counted, fonts);

  const meta: PageMeta[] = [];

  /* המסמכים הראשיים */
  report(35, 'מצרף את המסמכים הראשיים');
  for (const doc of documents) {
    const src = await loadSource(cache, doc.file_url);
    const copied = await out.copyPages(src.doc, src.doc.getPageIndices());
    for (const page of copied) {
      out.addPage(page);
      meta.push({
        kind: 'main',
        numbered: doc.include_in_numbering !== false,
        annexIndex: null,
        offsetInAnnex: 0,
      });
    }
  }

  /* תוכן עניינים */
  if (pkg.toc_enabled) {
    report(50, 'יוצר תוכן עניינים');
    const plan = planToc(tocEntries(layout), fonts);
    const tocPages = drawToc(out, plan, fonts, pkg);
    for (const _ of tocPages) {
      meta.push({ kind: 'toc', numbered: true, annexIndex: null, offsetInAnnex: 0 });
    }
  }

  /* נספחים */
  report(60, 'מצרף נספחים');
  for (let i = 0; i < counted.length; i++) {
    const entry = counted[i];
    const annexLayout = layout.annexes[i];

    if (entry.hasSeparator) {
      drawSeparator(out, fonts, pkg, {
        label: entry.label,
        title: entry.bundle.annex.title,
        description: entry.bundle.annex.description,
        startPage: entry.pageCount > 0 ? annexLayout.start_page : null,
      });
      meta.push({ kind: 'separator', numbered: true, annexIndex: i, offsetInAnnex: -1 });
    }

    let offset = 0;
    for (const file of entry.bundle.files) {
      const src = await loadSource(cache, file.file_url);
      const copied = await out.copyPages(src.doc, src.doc.getPageIndices());
      for (const page of copied) {
        out.addPage(page);
        meta.push({ kind: 'annex', numbered: true, annexIndex: i, offsetInAnnex: offset++ });
      }
    }
  }

  const pages = out.getPages();

  /* תוויות */
  if (pkg.stamp_enabled) {
    report(80, 'מטביע תוויות נספחים');
    stampAnnexes(pages, meta, counted, pkg, fonts);
  }

  /* מספור */
  if (pkg.numbering_enabled) {
    report(90, 'מוסיף מספור עמודים');
    numberPages(pages, meta, pkg, fonts);
  }

  report(97, 'שומר את הקובץ');
  const bytes = await out.save();
  return { bytes, layout };
}

/* ── תוויות ── */

function stampAnnexes(
  pages: PDFPage[],
  meta: PageMeta[],
  annexes: CountedAnnex[],
  pkg: PleadingPackage,
  fonts: EmbeddedFonts
) {
  for (let i = 0; i < pages.length; i++) {
    const m = meta[i];
    if (m.kind !== 'annex' || m.annexIndex === null) continue;

    const entry = annexes[m.annexIndex];
    if (entry.bundle.annex.stamp_enabled === false) continue;

    const scope: StampScope = entry.bundle.annex.stamp_scope ?? pkg.stamp.scope;
    if (scope === 'first' && m.offsetInAnnex !== 0) continue;

    const position: StampPosition = entry.bundle.annex.stamp_position ?? pkg.stamp.position;
    const template = pkg.stamp.template || `${docStrings(pkg.language).annex} {label}`;
    const text = template.replace('{label}', entry.label);
    drawStamp(pages[i], text, fonts, pkg, position);
  }
}

/**
 * מטביע את התווית כשכבת טקסט ווקטורית על העמוד הקיים. העמוד המקורי
 * אינו מוקטן ואינו מומר לתמונה, ולכן הטקסט שבו נשאר ניתן לחיפוש.
 */
function drawStamp(
  page: PDFPage,
  text: string,
  fonts: EmbeddedFonts,
  pkg: PleadingPackage,
  position: StampPosition
) {
  const { width: VW, height: VH } = visualBox(page);
  const size = pkg.stamp.font_size;
  const margin = pkg.stamp.margin;
  const padX = size * 0.6;
  const padY = size * 0.42;

  const textW = measure(text, fonts.bold, size);
  const boxW = textW + padX * 2;
  const boxH = size + padY * 2;

  const isLeft = position.startsWith('left');
  const isTop = position.endsWith('top');
  const vx = isLeft ? margin : VW - margin - boxW;
  const vy = isTop ? VH - margin - boxH : margin;

  if (pkg.stamp.background || pkg.stamp.border) {
    const box = place(page, vx, vy);
    page.drawRectangle({
      x: box.x,
      y: box.y,
      width: boxW,
      height: boxH,
      rotate: box.rotate,
      color: pkg.stamp.background ? rgb(1, 1, 1) : undefined,
      borderColor: pkg.stamp.border ? rgb(0, 0, 0) : undefined,
      borderWidth: pkg.stamp.border ? 1 : 0,
      opacity: pkg.stamp.background ? pkg.stamp.opacity : undefined,
      borderOpacity: pkg.stamp.border ? pkg.stamp.opacity : undefined,
    });
  }

  drawText(page, text, {
    vx: vx + padX,
    vy: vy + padY,
    size,
    font: fonts.bold,
    color: rgb(0, 0, 0),
    opacity: pkg.stamp.opacity,
    align: 'left',
  });
}

/* ── מספור ── */

/**
 * שלושת המספרים שהמפרט מבחין ביניהם: מיקום העמוד בקובץ (האינדקס כאן),
 * המספר המקורי שמודפס על הקובץ שהועלה (נשאר כפי שהוא), והמספר המשפטי
 * שהמערכת מדפיסה. עמוד יכול להיכלל בכרך בלי לקבל מספר מודפס, והמספור
 * יכול להתחיל מעמוד מאוחר יותר ומכל מספר התחלתי.
 */
function numberPages(
  pages: PDFPage[],
  meta: PageMeta[],
  pkg: PleadingPackage,
  fonts: EmbeddedFonts
) {
  let counter = pkg.numbering_first_number;
  const startAt = Math.max(1, pkg.numbering_start);
  const size = pkg.numbering_font_size;

  for (let i = 0; i < pages.length; i++) {
    const position = i + 1;
    if (position < startAt) continue;
    if (!meta[i].numbered) continue;

    const page = pages[i];
    const { width: VW } = visualBox(page);
    const text = pageLabel(counter, pkg.page_label_style, pkg.language);
    const textW = measure(text, fonts.regular, size);

    const bottom = 28;
    let vx: number;
    if (pkg.numbering_position === 'bottom-left') vx = 56;
    else if (pkg.numbering_position === 'bottom-right') vx = VW - 56 - textW;
    else vx = (VW - textW) / 2;

    if (pkg.numbering_cover_existing) {
      const coverW = Math.max(textW + 28, 90);
      const cover = place(page, vx - (coverW - textW) / 2, bottom - 6);
      page.drawRectangle({
        x: cover.x,
        y: cover.y,
        width: coverW,
        height: size + 12,
        rotate: cover.rotate,
        color: rgb(1, 1, 1),
      });
    }

    drawText(page, text, {
      vx,
      vy: bottom,
      size,
      font: fonts.regular,
      color: rgb(0, 0, 0),
      align: 'left',
    });

    counter++;
  }
}
