'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client/api';
import { hebrewNumeral, latinLetter, pageLabel } from '@/lib/labels';
import type { PleadingPackage } from '@/lib/types';
import { CheckRow, Field, Modal } from '../Modal';

/**
 * הגדרות החבילה. כל השינויים נשמרים בלחיצה על "שמור" ומשפיעים על
 * ההפקה הבאה: הרכב הכרך, התוויות, המספור והגופן.
 */

export type SettingsTab = 'case' | 'structure' | 'stamp' | 'numbering' | 'typography';

const TABS: Array<{ id: SettingsTab; label: string }> = [
  { id: 'case', label: 'פרטי ההליך' },
  { id: 'structure', label: 'תוכן עניינים ודפי הסבר' },
  { id: 'stamp', label: 'תוויות' },
  { id: 'numbering', label: 'מספור עמודים' },
  { id: 'typography', label: 'גופנים ושפה' },
];

interface Props {
  pkg: PleadingPackage;
  tab: SettingsTab;
  onClose: () => void;
  onSave: (patch: Partial<PleadingPackage>) => Promise<void> | void;
}

export function SettingsDialog({ pkg, tab, onClose, onSave }: Props) {
  const [active, setActive] = useState<SettingsTab>(tab);
  const [form, setForm] = useState<PleadingPackage>(pkg);
  const [fonts, setFonts] = useState<Array<{ family: string; has_bold: boolean }>>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.fonts().then(setFonts).catch(() => setFonts([]));
  }, []);

  const set = <K extends keyof PleadingPackage>(key: K, value: PleadingPackage[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const setStamp = <K extends keyof PleadingPackage['stamp']>(
    key: K,
    value: PleadingPackage['stamp'][K]
  ) => setForm((prev) => ({ ...prev, stamp: { ...prev.stamp, [key]: value } }));

  const save = async () => {
    setSaving(true);
    try {
      await onSave(form);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const labelSample =
    form.annex_label_style === 'hebrew'
      ? [1, 2, 3, 11].map(hebrewNumeral).join(', ')
      : form.annex_label_style === 'latin'
        ? [1, 2, 3, 11].map(latinLetter).join(', ')
        : '1, 2, 3, 11';

  return (
    <Modal
      title="הגדרות"
      subtitle="חלות על ההפקה הבאה של הכרך"
      onClose={onClose}
      width="max-w-3xl"
      footer={
        <>
          <button className="btn-outline" onClick={onClose}>
            ביטול
          </button>
          <button className="btn-primary" onClick={save} disabled={saving}>
            שמור
          </button>
        </>
      }
    >
      <div className="mb-5 flex flex-wrap gap-1 border-b border-line">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setActive(t.id)}
            className={`-mb-px border-b-2 px-3 py-2 text-[13px] transition-colors ${
              active === t.id
                ? 'border-brand font-semibold text-brand'
                : 'border-transparent text-ink-muted hover:text-ink'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {active === 'case' && (
        <div className="grid grid-cols-2 gap-4">
          <Field label="שם ההליך" className="col-span-2">
            <input className="field" value={form.title} onChange={(e) => set('title', e.target.value)} />
          </Field>
          <Field label="סוג כתב הטענות">
            <input
              className="field"
              value={form.document_type}
              onChange={(e) => set('document_type', e.target.value)}
              placeholder="כתב הגנה, בקשה, ערעור…"
            />
          </Field>
          <Field label="מספר תיק">
            <input
              className="field"
              value={form.case_number}
              onChange={(e) => set('case_number', e.target.value)}
              placeholder="12345-06-23"
            />
          </Field>
          <Field label="בית המשפט / בית הדין" className="col-span-2">
            <input
              className="field"
              value={form.court_name}
              onChange={(e) => set('court_name', e.target.value)}
            />
          </Field>
          <Field label="שמות הצדדים" className="col-span-2">
            <textarea
              className="field"
              rows={3}
              value={form.parties}
              onChange={(e) => set('parties', e.target.value)}
              placeholder="התובע: … / הנתבע: …"
            />
          </Field>
        </div>
      )}

      {active === 'structure' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <Field label="כותרת תוכן העניינים">
              <input
                className="field"
                value={form.toc_title}
                onChange={(e) => set('toc_title', e.target.value)}
              />
            </Field>
            <Field label="שיטת הסימון" hint={labelSample}>
              <select
                className="field"
                value={form.annex_label_style}
                onChange={(e) => set('annex_label_style', e.target.value as PleadingPackage['annex_label_style'])}
              >
                <option value="number">מספרים — 1, 2, 3</option>
                <option value="hebrew">אותיות עבריות — א, ב, ג</option>
                <option value="latin">אותיות לטיניות — A, B, C</option>
              </select>
            </Field>
            <Field
              label="מספר העמוד בתוכן העניינים מפנה אל"
              className="col-span-2"
              hint="ברירת המחדל מפנה לעמוד הראשון של המסמך המצורף, כמקובל בכתבי טענות"
            >
              <select
                className="field"
                value={form.toc_target}
                onChange={(e) => set('toc_target', e.target.value as PleadingPackage['toc_target'])}
              >
                <option value="annex_first_page">העמוד הראשון של המסמך המצורף</option>
                <option value="separator">דף ההסבר של הנספח</option>
              </select>
            </Field>
          </div>

          <div className="rounded-md border border-line p-3">
            <CheckRow
              label="הוסף תוכן עניינים"
              hint="נוצר אחרי המסמכים הראשיים, ומחושב איטרטיבית כדי שגם תוכן עניינים רב־עמודי לא ישבש את המספור"
              checked={form.toc_enabled}
              onChange={(v) => set('toc_enabled', v)}
            />
            <CheckRow
              label="הוסף דף הסבר לפני כל נספח"
              hint="ניתן לכבות לנספח מסוים בחלון עריכת הנספח"
              checked={form.separator_enabled}
              onChange={(v) => set('separator_enabled', v)}
            />
            <CheckRow
              label="הטבע תווית על הנספחים"
              checked={form.stamp_enabled}
              onChange={(v) => set('stamp_enabled', v)}
            />
          </div>
        </div>
      )}

      {active === 'stamp' && (
        <div className="grid grid-cols-2 gap-4">
          <Field label="נוסח התווית" hint="‏{label} מוחלף בסימון הנספח" className="col-span-2">
            <input
              className="field"
              value={form.stamp.template}
              onChange={(e) => setStamp('template', e.target.value)}
            />
          </Field>
          <Field label="מיקום">
            <select
              className="field"
              value={form.stamp.position}
              onChange={(e) => setStamp('position', e.target.value as PleadingPackage['stamp']['position'])}
            >
              <option value="left-top">שמאל עליון</option>
              <option value="right-top">ימין עליון</option>
              <option value="left-bottom">שמאל תחתון</option>
              <option value="right-bottom">ימין תחתון</option>
            </select>
          </Field>
          <Field label="על אילו עמודים">
            <select
              className="field"
              value={form.stamp.scope}
              onChange={(e) => setStamp('scope', e.target.value as PleadingPackage['stamp']['scope'])}
            >
              <option value="first">רק העמוד הראשון</option>
              <option value="all">כל עמודי הנספח</option>
            </select>
          </Field>
          <Field label="גודל גופן">
            <input
              type="number"
              min={8}
              max={40}
              className="field"
              value={form.stamp.font_size}
              onChange={(e) => setStamp('font_size', Number(e.target.value) || 14)}
            />
          </Field>
          <Field label="מרחק משולי הדף (נק׳)">
            <input
              type="number"
              min={0}
              max={120}
              className="field"
              value={form.stamp.margin}
              onChange={(e) => setStamp('margin', Number(e.target.value) || 0)}
            />
          </Field>
          <Field label="שקיפות" hint={`${Math.round(form.stamp.opacity * 100)}%`}>
            <input
              type="range"
              min={20}
              max={100}
              value={Math.round(form.stamp.opacity * 100)}
              onChange={(e) => setStamp('opacity', Number(e.target.value) / 100)}
              className="w-full accent-brand"
            />
          </Field>
          <div className="pt-5">
            <CheckRow
              label="רקע לבן"
              checked={form.stamp.background}
              onChange={(v) => setStamp('background', v)}
            />
            <CheckRow
              label="מסגרת שחורה"
              checked={form.stamp.border}
              onChange={(v) => setStamp('border', v)}
            />
          </div>
          <p className="col-span-2 rounded-md bg-brand-soft px-3 py-2 text-[12px] leading-relaxed text-ink">
            התווית מוטבעת כשכבת טקסט ווקטורית על העמוד המקורי. המסמך אינו מוקטן, אינו מומר
            לתמונה, והטקסט שבו נשאר ניתן לחיפוש.
          </p>
        </div>
      )}

      {active === 'numbering' && (
        <div className="space-y-4">
          <CheckRow
            label="הדפס מספור עמודים על הכרך"
            checked={form.numbering_enabled}
            onChange={(v) => set('numbering_enabled', v)}
          />
          <div className="grid grid-cols-2 gap-4">
            <Field
              label="התחל להדפיס מהעמוד"
              hint="עמודים שלפניו ייכללו בכרך בלי מספר מודפס — למשל עמוד אישור הגשה"
            >
              <input
                type="number"
                min={1}
                className="field"
                value={form.numbering_start}
                onChange={(e) => set('numbering_start', Math.max(1, Number(e.target.value) || 1))}
              />
            </Field>
            <Field label="המספר הראשון שיודפס">
              <input
                type="number"
                min={0}
                className="field"
                value={form.numbering_first_number}
                onChange={(e) => set('numbering_first_number', Number(e.target.value) || 1)}
              />
            </Field>
            <Field label="נוסח" hint={`דוגמה: ${pageLabel(13, form.page_label_style)}`}>
              <select
                className="field"
                value={form.page_label_style}
                onChange={(e) => set('page_label_style', e.target.value as PleadingPackage['page_label_style'])}
              >
                <option value="plain">13</option>
                <option value="short">עמ׳ 13</option>
                <option value="full">עמוד 13</option>
                <option value="dashes">- 13 -</option>
              </select>
            </Field>
            <Field label="מיקום">
              <select
                className="field"
                value={form.numbering_position}
                onChange={(e) =>
                  set('numbering_position', e.target.value as PleadingPackage['numbering_position'])
                }
              >
                <option value="bottom-center">מרכז תחתון</option>
                <option value="bottom-right">ימין תחתון</option>
                <option value="bottom-left">שמאל תחתון</option>
              </select>
            </Field>
            <Field label="גודל גופן">
              <input
                type="number"
                min={6}
                max={20}
                className="field"
                value={form.numbering_font_size}
                onChange={(e) => set('numbering_font_size', Number(e.target.value) || 10)}
              />
            </Field>
          </div>
          <CheckRow
            label="כסה מספור קיים"
            hint="מצייר מלבן לבן מתחת למספר החדש. שימושי כשהקובץ המקורי כבר ממוספר"
            checked={form.numbering_cover_existing}
            onChange={(v) => set('numbering_cover_existing', v)}
          />
          <p className="rounded-md bg-slate-50 px-3 py-2 text-[12px] leading-relaxed text-ink-muted">
            החרגת מסמך ראשי שלם מהמספור נעשית בטבלת המסמכים, בשדה ההחרגה של אותו מסמך.
          </p>
        </div>
      )}

      {active === 'typography' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label="שפת המסמך">
              <select
                className="field"
                value={form.language}
                onChange={(e) => set('language', e.target.value as PleadingPackage['language'])}
              >
                <option value="he">עברית</option>
                <option value="ar">ערבית</option>
                <option value="en">אנגלית</option>
              </select>
            </Field>
            <Field label="גופן העמודים המופקים">
              <select
                className="field"
                value={form.font_family}
                onChange={(e) => set('font_family', e.target.value)}
              >
                {fonts.map((f) => (
                  <option key={f.family} value={f.family}>
                    {f.family}
                    {f.has_bold ? '' : ' (ללא מודגש)'}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div
            className="rounded-md border border-line p-4 text-center font-david"
            style={{ direction: 'rtl' }}
          >
            <p className="text-[22px] font-bold">נספח 1</p>
            <p className="mt-2 text-[15px]">תעודות אקדמיות, רישיונות מקצועיים ותעודות הסמכה</p>
            <p className="mt-3 text-[13px] text-ink-muted">עמ׳ 13</p>
          </div>

          <p className="rounded-md bg-amber-50 px-3 py-2 text-[12px] leading-relaxed text-amber-900">
            המערכת מגיעה עם <strong>David Libre</strong> ברישיון OFL, המתיר הטמעה ב-PDF והפצה,
            ולכן מתאים גם להרצה בענן. גופן <strong>David</strong> של Windows אינו נכלל: הרישיון
            שלו אינו מתיר בהכרח העתקה לשרת. משרד שברשותו רישיון מתאים יכול להעתיק קובץ TTF
            לתיקייה <code className="font-mono">public/fonts</code>, והוא יופיע ברשימה כאן.
            לערבית יש להוסיף גופן נפרד — David Libre אינו מכיל אותיות ערביות.
          </p>
        </div>
      )}
    </Modal>
  );
}
