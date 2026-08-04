import * as storage from './storage';
import { inspect } from './pdf/source';
import { isA4 } from './pdf/geometry';
import { annexLabel } from './labels';
import { pickFontFor, scriptOf, usesCursiveAttachment } from './fonts';
import type {
  AnnexFile,
  PackageDocument,
  PackageLayout,
  PleadingPackage,
  ValidationIssue,
} from './types';
import type { AnnexBundle } from './pdf/build';

/**
 * בדיקות טרום־הפקה. הבדיקות רצות על הקבצים עצמם ולא על המטא־נתונים
 * בלבד, כדי לתפוס קבצים שנפגמו אחרי ההעלאה.
 */

const MAX_TITLE_LENGTH = 120;

export interface ValidationInput {
  pkg: PleadingPackage;
  documents: PackageDocument[];
  annexes: AnnexBundle[];
  layout: PackageLayout | null;
}

export async function validate(input: ValidationInput): Promise<ValidationIssue[]> {
  const { pkg, documents, annexes, layout } = input;
  const issues: ValidationIssue[] = [];

  if (documents.length === 0) {
    issues.push({
      code: 'no_main_document',
      severity: 'error',
      message: 'לא הועלה אף מסמך ראשי. יש להעלות לפחות את כתב הטענות.',
    });
  }

  /* ── קבצים ── */
  const sizes: string[] = [];
  const allFiles: Array<{ label: string; file: { file_name: string; file_url: string } }> = [
    ...documents.map((d) => ({ label: d.title || d.file_name, file: d })),
    ...annexes.flatMap((b, i) =>
      b.files.map((f: AnnexFile) => ({
        label: `נספח ${b.annex.label_override || annexLabel(i + 1, pkg.annex_label_style)} — ${f.file_name}`,
        file: f,
      }))
    ),
  ];

  let rotatedCount = 0;
  let nonA4Count = 0;

  for (const { label, file } of allFiles) {
    if (!(await storage.exists(file.file_url))) {
      issues.push({
        code: 'missing_file',
        severity: 'error',
        message: `הקובץ אינו נמצא באחסון: ${file.file_name}`,
        params: { file: file.file_name },
        target: label,
      });
      continue;
    }

    try {
      const bytes = await storage.load(file.file_url);
      const info = await inspect(bytes);

      if (info.encrypted) {
        issues.push({
          code: 'encrypted',
          severity: 'error',
          message: 'הקובץ מוגן בסיסמה ולא ניתן לצרפו לכרך.',
          target: label,
        });
      }
      if (info.page_count === 0) {
        issues.push({
          code: 'empty_file',
          severity: 'error',
          message: 'הקובץ אינו מכיל עמודים.',
          target: label,
        });
      }

      for (const page of info.pages) {
        sizes.push(`${Math.round(page.width)}x${Math.round(page.height)}`);
        if (page.rotation !== 0) rotatedCount++;
        if (!isA4(page.width, page.height)) nonA4Count++;
      }
    } catch (err: any) {
      issues.push({
        code: 'corrupt_file',
        severity: 'error',
        message: `הקובץ פגום ולא ניתן לקריאה: ${err?.message ?? ''}`.trim(),
        params: { detail: err?.message ?? '' },
        target: label,
      });
    }
  }

  const distinctSizes = new Set(sizes);
  if (distinctSizes.size > 1) {
    issues.push({
      code: 'mixed_page_sizes',
      severity: 'warning',
      message: `הכרך מכיל עמודים ב-${distinctSizes.size} גדלים שונים.`,
      params: { n: distinctSizes.size },
      fixable: true,
    });
  }
  if (rotatedCount > 0) {
    issues.push({
      code: 'rotated_pages',
      severity: 'warning',
      message: `${rotatedCount} עמודים מסובבים. התוויות והמספור יוטבעו בהתאם לסיבוב, אך מומלץ ליישר.`,
      params: { n: rotatedCount },
      fixable: true,
    });
  }
  if (nonA4Count > 0) {
    issues.push({
      code: 'not_a4',
      severity: 'warning',
      message: `${nonA4Count} עמודים אינם בגודל A4.`,
      params: { n: nonA4Count },
      fixable: true,
    });
  }

  /* ── כיסוי גופנים ── */
  // כשהגופן הראשי אינו מכסה כתב מסוים, המנוע בוחר לו גופן חלופי.
  // הבדיקה נכשלת רק כשאין בתיקייה אף גופן לאותו כתב — אז האותיות
  // היו מצוירות כריבועים ריקים במסמך שנראה תקין.
  const scriptsInUse = new Set<string>([pkg.language]);
  for (const bundle of annexes) {
    for (const text of [bundle.annex.title, bundle.annex.description]) {
      if (!text?.trim()) continue;
      const script = scriptOf(text);
      scriptsInUse.add(script === 'hebrew' ? 'he' : script === 'arabic' ? 'ar' : 'en');
    }
  }
  if (scriptsInUse.has('ar') && (await usesCursiveAttachment(pkg.font_family))) {
    issues.push({
      code: 'font_cursive_unsupported',
      severity: 'warning',
      message: `הגופן "${pkg.font_family}" מחבר אותיות ערביות באמצעות מיקום, ומנוע ההפקה אינו תומך בכך — האותיות עלולות לצאת מנותקות. מומלץ לבחור גופן אחר.`,
      params: { font: pkg.font_family },
    });
  }

  for (const language of Array.from(scriptsInUse)) {
    if (!(await pickFontFor(language))) {
      issues.push({
        code: 'font_missing_script',
        severity: 'error',
        message: `אין בתיקייה public/fonts גופן המכיל אותיות לכתב שבשימוש (${language}). האותיות יופקו כריבועים ריקים.`,
        params: { font: pkg.font_family, language },
      });
    }
  }

  /* ── נספחים ── */
  const seenLabels = new Map<string, number>();
  annexes.forEach((bundle, i) => {
    const label = bundle.annex.label_override?.trim() || annexLabel(i + 1, pkg.annex_label_style);
    const name = `נספח ${label}`;

    if (bundle.files.length === 0) {
      issues.push({
        code: 'annex_without_file',
        severity: 'error',
        message: 'לנספח לא צורף אף קובץ.',
        target: name,
      });
    }
    if (!label) {
      issues.push({
        code: 'annex_without_label',
        severity: 'error',
        message: 'לנספח אין סימון.',
        target: name,
      });
    }
    seenLabels.set(label, (seenLabels.get(label) ?? 0) + 1);

    if (!bundle.annex.title?.trim()) {
      issues.push({
        code: 'annex_without_title',
        severity: 'warning',
        message: 'לנספח אין שם, והוא יופיע בתוכן העניינים כשורה ריקה.',
        target: name,
      });
    } else if (bundle.annex.title.length > MAX_TITLE_LENGTH) {
      issues.push({
        code: 'annex_title_too_long',
        severity: 'warning',
        message: `שם הנספח ארוך מ-${MAX_TITLE_LENGTH} תווים ועלול להיחתך בתצוגה.`,
        params: { max: MAX_TITLE_LENGTH },
        target: name,
      });
    }
  });

  for (const [label, count] of Array.from(seenLabels.entries())) {
    if (count > 1) {
      issues.push({
        code: 'duplicate_label',
        severity: 'error',
        message: `הסימון "${label}" מופיע ב-${count} נספחים.`,
        params: { label, n: count },
      });
    }
  }

  /* ── עקביות הכרך ── */
  if (layout) {
    if (pkg.toc_enabled) {
      const mismatched = layout.annexes.filter((a) => {
        const expected =
          pkg.toc_target === 'separator' && a.separator_page !== null
            ? a.separator_page
            : a.page_count > 0
              ? a.start_page
              : a.separator_page;
        return a.include_in_toc && a.toc_page !== expected;
      });
      if (mismatched.length > 0) {
        issues.push({
          code: 'toc_mismatch',
          severity: 'error',
          message: `${mismatched.length} שורות בתוכן העניינים אינן תואמות למספרי העמודים המחושבים.`,
          params: { n: mismatched.length },
        });
      }
    }

    if (!pkg.stamp_enabled) {
      issues.push({
        code: 'stamps_disabled',
        severity: 'warning',
        message: 'הטבעת התוויות מכובה — הנספחים יופקו ללא סימון על העמוד הראשון.',
      });
    }

    if (!pkg.numbering_enabled) {
      issues.push({
        code: 'numbering_disabled',
        severity: 'warning',
        message: 'מספור העמודים מכובה — הכרך יופק ללא מספרים מודפסים.',
      });
    } else {
      const unnumbered =
        Math.max(0, pkg.numbering_start - 1) +
        layout.documents.reduce((sum, d) => {
          const doc = documents.find((x) => x.id === d.document_id);
          return sum + (doc && doc.include_in_numbering === false ? d.page_count : 0);
        }, 0);
      if (unnumbered > 0) {
        issues.push({
          code: 'pages_without_number',
          severity: 'warning',
          message: `${unnumbered} עמודים ייכללו בכרך ללא מספר מודפס, לפי ההגדרות.`,
          params: { n: unnumbered },
        });
      }
    }

    if (pkg.stamp_enabled && pkg.stamp.margin < 12) {
      issues.push({
        code: 'stamp_margin_small',
        severity: 'warning',
        message:
          'מרחק התווית משולי הדף קטן מ-12 נקודות ועלול לכסות תוכן. מומלץ לבדוק בתצוגה המקדימה.',
      });
    }
  }

  return issues;
}
