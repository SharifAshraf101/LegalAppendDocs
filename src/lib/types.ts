/**
 * מודל הנתונים של המערכת.
 * שמות השדות זהים לסכמת Postgres שב-supabase/schema.sql,
 * כך שהחלפת שכבת האחסון ב-Supabase לא תדרוש שינוי בקוד הלוגי.
 */

export type DocumentRole =
  | 'pleading'
  | 'affidavit'
  | 'power_of_attorney'
  | 'other_main_document';

export type StampPosition =
  | 'left-top'
  | 'right-top'
  | 'left-bottom'
  | 'right-bottom';

/** על אילו עמודי הנספח מוטבעת התווית */
export type StampScope = 'first' | 'all';

/** שיטת הסימון של הנספחים */
export type LabelStyle = 'number' | 'hebrew' | 'latin';

/** להיכן מפנה מספר העמוד בתוכן העניינים */
export type TocTarget = 'separator' | 'annex_first_page';

/** נוסח מספר העמוד המודפס */
export type PageLabelStyle = 'plain' | 'short' | 'full' | 'dashes';

export type PackageStatus = 'draft' | 'generating' | 'ready' | 'failed';

export type JobStatus = 'queued' | 'running' | 'done' | 'failed';

export interface StampSettings {
  position: StampPosition;
  scope: StampScope;
  /** תבנית התווית. {label} מוחלף בסימון הנספח */
  template: string;
  font_size: number;
  /** מרחק משולי הדף בנקודות */
  margin: number;
  background: boolean;
  border: boolean;
  /** 0–1 */
  opacity: number;
}

export interface PleadingPackage {
  id: string;
  case_id: string | null;
  title: string;
  court_name: string;
  case_number: string;
  document_type: string;
  parties: string;
  language: 'he' | 'ar' | 'en';
  font_family: string;
  status: PackageStatus;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  final_pdf_url: string | null;

  /* ── הרכב הכרך ── */
  toc_enabled: boolean;
  separator_enabled: boolean;
  stamp_enabled: boolean;
  toc_target: TocTarget;
  toc_title: string;
  annex_label_style: LabelStyle;

  /* ── מספור עמודים ── */
  numbering_enabled: boolean;
  /** מאיזו עמדה בכרך הסופי מתחיל המספור המודפס (1-based) */
  numbering_start: number;
  /** איזה מספר יודפס בעמדה זו */
  numbering_first_number: number;
  page_label_style: PageLabelStyle;
  numbering_font_size: number;
  numbering_position: 'bottom-center' | 'bottom-left' | 'bottom-right';
  /** כיסוי מספור קיים ברקע לבן לפני הדפסת המספור החדש */
  numbering_cover_existing: boolean;

  stamp: StampSettings;
}

export interface PackageDocument {
  id: string;
  package_id: string;
  document_role: DocumentRole;
  title: string;
  file_name: string;
  file_url: string;
  sort_order: number;
  page_count: number;
  size_bytes: number;
  include_in_numbering: boolean;
  start_new_page: boolean;
  created_at: string;
}

export interface Annex {
  id: string;
  package_id: string;
  annex_number: number;
  /** הסימון המוצג. נגזר אוטומטית מ-sort_order אלא אם נדרסה ידנית */
  annex_label: string;
  label_override: string | null;
  title: string;
  description: string;
  doc_date: string | null;
  sort_order: number;
  separator_enabled: boolean;
  stamp_enabled: boolean;
  stamp_position: StampPosition | null;
  stamp_scope: StampScope | null;
  include_in_toc: boolean;
  /** מחושב ע"י המנוע, לא נערך ידנית */
  start_page: number | null;
  end_page: number | null;
  created_at: string;
}

export interface AnnexFile {
  id: string;
  annex_id: string;
  file_name: string;
  file_url: string;
  sort_order: number;
  page_count: number;
  size_bytes: number;
  created_at: string;
}

export interface GenerationJob {
  id: string;
  package_id: string;
  status: JobStatus;
  progress: number;
  /** תיאור השלב הנוכחי, להצגה לצד פס ההתקדמות */
  note: string | null;
  error_message: string | null;
  output_url: string | null;
  started_at: string;
  completed_at: string | null;
}

export interface Database {
  pleading_packages: PleadingPackage[];
  package_documents: PackageDocument[];
  annexes: Annex[];
  annex_files: AnnexFile[];
  generation_jobs: GenerationJob[];
}

/* ── תוצרי המנוע ── */

export interface AnnexLayout {
  annex_id: string;
  label: string;
  title: string;
  description: string;
  /** עמדת דף ההסבר בכרך, אם קיים */
  separator_page: number | null;
  /** עמדת העמוד הראשון של המסמך המצורף */
  start_page: number;
  end_page: number;
  page_count: number;
  /** העמוד שאליו מפנה תוכן העניינים */
  toc_page: number;
  include_in_toc: boolean;
}

export interface PackageLayout {
  main_pages: number;
  toc_pages: number;
  toc_start_page: number | null;
  total_pages: number;
  annexes: AnnexLayout[];
  documents: Array<{
    document_id: string;
    title: string;
    start_page: number;
    end_page: number;
    page_count: number;
  }>;
  /** מספר איטרציות שנדרשו להתכנסות תוכן העניינים */
  iterations: number;
}

/* ── טיפוסי תצוגה, כפי שה-API מחזיר ללקוח ── */

export interface AnnexView extends Annex {
  files: AnnexFile[];
  file_count: number;
  /** סך עמודי כל הקבצים בנספח */
  page_count: number;
}

export interface PackageState {
  package: PleadingPackage;
  documents: PackageDocument[];
  annexes: AnnexView[];
}

export type IssueSeverity = 'error' | 'warning';

export interface ValidationIssue {
  code: string;
  severity: IssueSeverity;
  /** נוסח בעברית, משמש כנפילה כשאין תרגום למפתח issue.<code> */
  message: string;
  /** ערכים להצבה בתבנית התרגום בצד הלקוח */
  params?: Record<string, string | number>;
  target?: string;
  fixable?: boolean;
}
