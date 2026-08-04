import { read } from './db';
import { withDefaults } from './defaults';
import { annexLabel } from './labels';
import type { AnnexBundle } from './pdf/build';
import type { Annex, AnnexFile, PackageDocument, PleadingPackage } from './types';

/**
 * שליפות מורכבות שמשמשות יותר מ-route אחד.
 */

export interface PackageBundle {
  pkg: PleadingPackage;
  documents: PackageDocument[];
  annexes: AnnexBundle[];
}

const byOrder = <T extends { sort_order: number }>(a: T, b: T) => a.sort_order - b.sort_order;

export async function getBundle(packageId: string): Promise<PackageBundle | null> {
  return read((db) => {
    const raw = db.pleading_packages.find((p) => p.id === packageId);
    if (!raw) return null;

    const documents = db.package_documents
      .filter((d) => d.package_id === packageId)
      .sort(byOrder);

    const annexRows = db.annexes.filter((a) => a.package_id === packageId).sort(byOrder);

    const annexes: AnnexBundle[] = annexRows.map((annex) => ({
      annex,
      files: db.annex_files.filter((f) => f.annex_id === annex.id).sort(byOrder),
    }));

    return { pkg: withDefaults(raw), documents, annexes };
  });
}

export async function getPackage(packageId: string): Promise<PleadingPackage | null> {
  const raw = await read((db) => db.pleading_packages.find((p) => p.id === packageId) ?? null);
  return raw ? withDefaults(raw) : null;
}

/** הסימון המוצג של נספח: דריסה ידנית אם קיימת, אחרת נגזר מהמיקום ברשימה */
export function resolveLabel(
  annex: Annex,
  index: number,
  pkg: Pick<PleadingPackage, 'annex_label_style'>
): string {
  return annex.label_override?.trim() || annexLabel(index + 1, pkg.annex_label_style);
}

/** מספר הסידור הבא הפנוי ברשימה */
export function nextOrder(items: Array<{ sort_order: number }>): number {
  return items.reduce((max, item) => Math.max(max, item.sort_order), 0) + 1;
}

/** תווים שמערכות קבצים אינן מקבלות בשם קובץ. רווחים ומקפים נשמרים. */
const ILLEGAL_IN_FILENAME = /[\\/:*?"<>|]/g;
const MAX_FILENAME = 120;

/** מסיר תווי בקרה, שאינם חוקיים בשם קובץ ואינם נראים בממשק */
const stripControlChars = (text: string): string =>
  Array.from(text)
    .filter((ch) => ch.charCodeAt(0) >= 32)
    .join('');

/**
 * שם הקובץ המופק, ללא סיומת.
 *
 * נגזר משם המסמך הראשון בחלק הראשי — בדרך כלל כתב הטענות — כדי שהכרך
 * יישמר בשם שעורך הדין מזהה. שם ההליך משמש רק כנפילה, למקרה שטרם
 * הועלה מסמך ראשי.
 */
export function outputName(
  pkg: Pick<PleadingPackage, 'title'>,
  documents: PackageDocument[]
): string {
  const first = documents[0];
  const source =
    first?.title?.trim() ||
    first?.file_name?.replace(/\.[^.]+$/, '').trim() ||
    pkg.title?.trim() ||
    'כרך';

  const cleaned = stripControlChars(source)
    .replace(ILLEGAL_IN_FILENAME, '-')
    .replace(/\s+/g, ' ')
    // ווינדוס אינו מקבל נקודה או רווח בסוף שם קובץ
    .replace(/[. ]+$/, '')
    .trim();

  return (cleaned || 'כרך').slice(0, MAX_FILENAME);
}

export type { Annex, AnnexFile, PackageDocument, PleadingPackage };
