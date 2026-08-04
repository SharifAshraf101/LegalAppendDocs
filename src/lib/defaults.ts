import { newId } from './db';
import { DEFAULT_FONT } from './fonts';
import type { PleadingPackage, StampSettings } from './types';

export const DEFAULT_STAMP: StampSettings = {
  position: 'left-top',
  scope: 'first',
  // ריק = נגזר משפת המסמך בזמן ההפקה
  template: '',
  font_size: 14,
  margin: 24,
  background: true,
  border: true,
  opacity: 1,
};

export function newPackage(overrides: Partial<PleadingPackage> = {}): PleadingPackage {
  const now = new Date().toISOString();
  return {
    id: newId(),
    case_id: null,
    title: 'הליך חדש',
    court_name: '',
    case_number: '',
    document_type: '',
    parties: '',
    language: 'he',
    font_family: DEFAULT_FONT,
    status: 'draft',
    created_at: now,
    updated_at: now,
    created_by: null,
    final_pdf_url: null,

    toc_enabled: true,
    separator_enabled: true,
    stamp_enabled: true,
    toc_target: 'annex_first_page',
    // ריק = נגזר משפת המסמך בזמן ההפקה
    toc_title: '',
    annex_label_style: 'number',

    numbering_enabled: true,
    numbering_start: 1,
    numbering_first_number: 1,
    page_label_style: 'plain',
    numbering_font_size: 10,
    numbering_position: 'bottom-center',
    numbering_cover_existing: false,

    stamp: { ...DEFAULT_STAMP },
    ...overrides,
  };
}

/** ממזג הגדרות חבילה שנשמרו עם ברירות מחדל, כדי שרשומות ישנות לא יישברו */
export function withDefaults(pkg: PleadingPackage): PleadingPackage {
  const base = newPackage();
  return {
    ...base,
    ...pkg,
    stamp: { ...base.stamp, ...(pkg.stamp ?? {}) },
  };
}
