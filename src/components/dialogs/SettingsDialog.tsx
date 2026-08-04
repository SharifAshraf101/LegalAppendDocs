'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/client/api';
import { useI18n, type MessageKey } from '@/lib/i18n';
import { docStrings, hebrewNumeral, latinLetter, pageLabel } from '@/lib/labels';
import type { PleadingPackage } from '@/lib/types';
import { CheckRow, Field, Modal } from '../Modal';

/**
 * הגדרות החבילה. כל השינויים נשמרים בלחיצה על "שמור" ומשפיעים על
 * ההפקה הבאה: הרכב הכרך, התוויות, המספור והגופן.
 */

export type SettingsTab = 'case' | 'structure' | 'stamp' | 'numbering' | 'typography';

const TABS: Array<{ id: SettingsTab; key: MessageKey }> = [
  { id: 'case', key: 'settings.tab.case' },
  { id: 'structure', key: 'settings.tab.structure' },
  { id: 'stamp', key: 'settings.tab.stamp' },
  { id: 'numbering', key: 'settings.tab.numbering' },
  { id: 'typography', key: 'settings.tab.typography' },
];

const POSITIONS: Array<{ value: PleadingPackage['stamp']['position']; key: MessageKey }> = [
  { value: 'left-top', key: 'pos.leftTop' },
  { value: 'right-top', key: 'pos.rightTop' },
  { value: 'left-bottom', key: 'pos.leftBottom' },
  { value: 'right-bottom', key: 'pos.rightBottom' },
];

interface Props {
  pkg: PleadingPackage;
  tab: SettingsTab;
  onClose: () => void;
  onSave: (patch: Partial<PleadingPackage>) => Promise<void> | void;
}

export function SettingsDialog({ pkg, tab, onClose, onSave }: Props) {
  const { t, locale } = useI18n();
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
      title={t('settings.title')}
      subtitle={t('settings.subtitle')}
      onClose={onClose}
      width="max-w-3xl"
      footer={
        <>
          <button className="btn-outline" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button className="btn-primary" onClick={save} disabled={saving}>
            {t('common.save')}
          </button>
        </>
      }
    >
      <div className="mb-5 flex flex-wrap gap-1 border-b border-line">
        {TABS.map((entry) => (
          <button
            key={entry.id}
            onClick={() => setActive(entry.id)}
            className={`-mb-px border-b-2 px-3 py-2 text-[13px] transition-colors ${
              active === entry.id
                ? 'border-brand font-semibold text-brand'
                : 'border-transparent text-ink-muted hover:text-ink'
            }`}
          >
            {t(entry.key)}
          </button>
        ))}
      </div>

      {active === 'case' && (
        <div className="grid grid-cols-2 gap-4">
          <Field label={t('settings.case.title')} className="col-span-2">
            <input className="field" value={form.title} onChange={(e) => set('title', e.target.value)} />
          </Field>
          <Field label={t('settings.case.type')}>
            <input
              className="field"
              value={form.document_type}
              onChange={(e) => set('document_type', e.target.value)}
              placeholder={t('settings.case.typePlaceholder')}
            />
          </Field>
          <Field label={t('settings.case.number')}>
            <input
              className="field"
              value={form.case_number}
              onChange={(e) => set('case_number', e.target.value)}
              placeholder="12345-06-23"
            />
          </Field>
          <Field label={t('settings.case.court')} className="col-span-2">
            <input
              className="field"
              value={form.court_name}
              onChange={(e) => set('court_name', e.target.value)}
            />
          </Field>
          <Field label={t('settings.case.parties')} className="col-span-2">
            <textarea
              className="field"
              rows={3}
              value={form.parties}
              onChange={(e) => set('parties', e.target.value)}
              placeholder={t('settings.case.partiesPlaceholder')}
            />
          </Field>
        </div>
      )}

      {active === 'structure' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <Field label={t('settings.struct.tocTitle')}>
              <input
                className="field"
                value={form.toc_title}
                placeholder={docStrings(form.language).toc}
                onChange={(e) => set('toc_title', e.target.value)}
              />
            </Field>
            <Field label={t('settings.struct.labelStyle')} hint={labelSample}>
              <select
                className="field"
                value={form.annex_label_style}
                onChange={(e) =>
                  set('annex_label_style', e.target.value as PleadingPackage['annex_label_style'])
                }
              >
                <option value="number">{t('settings.struct.styleNumber')}</option>
                <option value="hebrew">{t('settings.struct.styleHebrew')}</option>
                <option value="latin">{t('settings.struct.styleLatin')}</option>
              </select>
            </Field>
            <Field
              label={t('settings.struct.tocTarget')}
              className="col-span-2"
              hint={t('settings.struct.tocTargetHint')}
            >
              <select
                className="field"
                value={form.toc_target}
                onChange={(e) => set('toc_target', e.target.value as PleadingPackage['toc_target'])}
              >
                <option value="annex_first_page">{t('settings.struct.targetFirst')}</option>
                <option value="separator">{t('settings.struct.targetSeparator')}</option>
              </select>
            </Field>
          </div>

          <div className="rounded-md border border-line p-3">
            <CheckRow
              label={t('settings.struct.tocEnabled')}
              hint={t('settings.struct.tocEnabledHint')}
              checked={form.toc_enabled}
              onChange={(v) => set('toc_enabled', v)}
            />
            <CheckRow
              label={t('settings.struct.sepEnabled')}
              hint={t('settings.struct.sepEnabledHint')}
              checked={form.separator_enabled}
              onChange={(v) => set('separator_enabled', v)}
            />
            <CheckRow
              label={t('settings.struct.stampEnabled')}
              checked={form.stamp_enabled}
              onChange={(v) => set('stamp_enabled', v)}
            />
          </div>
        </div>
      )}

      {active === 'stamp' && (
        <div className="grid grid-cols-2 gap-4">
          <Field
            label={t('settings.stamp.template')}
            hint={t('settings.stamp.templateHint')}
            className="col-span-2"
          >
            <input
              className="field"
              value={form.stamp.template}
              placeholder={`${docStrings(form.language).annex} {label}`}
              onChange={(e) => setStamp('template', e.target.value)}
            />
          </Field>
          <Field label={t('settings.stamp.position')}>
            <select
              className="field"
              value={form.stamp.position}
              onChange={(e) =>
                setStamp('position', e.target.value as PleadingPackage['stamp']['position'])
              }
            >
              {POSITIONS.map((p) => (
                <option key={p.value} value={p.value}>
                  {t(p.key)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('settings.stamp.scope')}>
            <select
              className="field"
              value={form.stamp.scope}
              onChange={(e) => setStamp('scope', e.target.value as PleadingPackage['stamp']['scope'])}
            >
              <option value="first">{t('annexDlg.scopeFirst')}</option>
              <option value="all">{t('annexDlg.scopeAll')}</option>
            </select>
          </Field>
          <Field label={t('settings.stamp.fontSize')}>
            <input
              type="number"
              min={8}
              max={40}
              className="field"
              value={form.stamp.font_size}
              onChange={(e) => setStamp('font_size', Number(e.target.value) || 14)}
            />
          </Field>
          <Field label={t('settings.stamp.margin')}>
            <input
              type="number"
              min={0}
              max={120}
              className="field"
              value={form.stamp.margin}
              onChange={(e) => setStamp('margin', Number(e.target.value) || 0)}
            />
          </Field>
          <Field label={t('settings.stamp.opacity')} hint={`${Math.round(form.stamp.opacity * 100)}%`}>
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
              label={t('settings.stamp.background')}
              checked={form.stamp.background}
              onChange={(v) => setStamp('background', v)}
            />
            <CheckRow
              label={t('settings.stamp.border')}
              checked={form.stamp.border}
              onChange={(v) => setStamp('border', v)}
            />
          </div>
          <p className="col-span-2 rounded-md bg-brand-soft px-3 py-2 text-[12px] leading-relaxed text-ink">
            {t('settings.stamp.note')}
          </p>
        </div>
      )}

      {active === 'numbering' && (
        <div className="space-y-4">
          <CheckRow
            label={t('settings.num.enabled')}
            checked={form.numbering_enabled}
            onChange={(v) => set('numbering_enabled', v)}
          />
          <div className="grid grid-cols-2 gap-4">
            <Field label={t('settings.num.start')} hint={t('settings.num.startHint')}>
              <input
                type="number"
                min={1}
                className="field"
                value={form.numbering_start}
                onChange={(e) => set('numbering_start', Math.max(1, Number(e.target.value) || 1))}
              />
            </Field>
            <Field label={t('settings.num.first')}>
              <input
                type="number"
                min={0}
                className="field"
                value={form.numbering_first_number}
                onChange={(e) => set('numbering_first_number', Number(e.target.value) || 1)}
              />
            </Field>
            <Field
              label={t('settings.num.style')}
              hint={t('settings.num.styleHint', {
                sample: pageLabel(13, form.page_label_style, form.language),
              })}
            >
              <select
                className="field"
                value={form.page_label_style}
                onChange={(e) =>
                  set('page_label_style', e.target.value as PleadingPackage['page_label_style'])
                }
              >
                <option value="plain">{pageLabel(13, 'plain', form.language)}</option>
                <option value="short">{pageLabel(13, 'short', form.language)}</option>
                <option value="full">{pageLabel(13, 'full', form.language)}</option>
                <option value="dashes">{pageLabel(13, 'dashes', form.language)}</option>
              </select>
            </Field>
            <Field label={t('settings.num.position')}>
              <select
                className="field"
                value={form.numbering_position}
                onChange={(e) =>
                  set('numbering_position', e.target.value as PleadingPackage['numbering_position'])
                }
              >
                <option value="bottom-center">{t('settings.num.posCenter')}</option>
                <option value="bottom-right">{t('settings.num.posRight')}</option>
                <option value="bottom-left">{t('settings.num.posLeft')}</option>
              </select>
            </Field>
            <Field label={t('settings.num.fontSize')}>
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
            label={t('settings.num.cover')}
            hint={t('settings.num.coverHint')}
            checked={form.numbering_cover_existing}
            onChange={(v) => set('numbering_cover_existing', v)}
          />
          <p className="rounded-md bg-slate-50 px-3 py-2 text-[12px] leading-relaxed text-ink-muted">
            {t('settings.num.note')}
          </p>
        </div>
      )}

      {active === 'typography' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Field
              label={t('settings.type.docLanguage')}
              hint={t('settings.type.docLanguageHint')}
            >
              <select
                className="field"
                value={form.language}
                onChange={(e) => set('language', e.target.value as PleadingPackage['language'])}
              >
                <option value="he">{t('lang.he')}</option>
                <option value="ar">{t('lang.ar')}</option>
                <option value="en">{t('lang.en')}</option>
              </select>
            </Field>
            <Field label={t('settings.type.font')}>
              <select
                className="field"
                value={form.font_family}
                onChange={(e) => set('font_family', e.target.value)}
              >
                {fonts.map((f) => (
                  <option key={f.family} value={f.family}>
                    {f.family}
                    {f.has_bold ? '' : t('settings.type.noBold')}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div
            className="rounded-md border border-line p-4 text-center font-david"
            dir={form.language === 'en' ? 'ltr' : 'rtl'}
            lang={form.language}
          >
            <p className="text-[22px] font-bold">
              {form.language === 'ar' ? 'ملحق 1' : form.language === 'en' ? 'Annex 1' : 'נספח 1'}
            </p>
            <p className="mt-2 text-[15px]">
              {form.language === 'ar'
                ? 'شهادات أكاديمية ورخص مهنية وشهادات اعتماد'
                : form.language === 'en'
                  ? 'Academic certificates and professional licences'
                  : 'תעודות אקדמיות, רישיונות מקצועיים ותעודות הסמכה'}
            </p>
            <p className="mt-3 text-[13px] text-ink-muted">
              {pageLabel(13, 'short', form.language)}
            </p>
          </div>

          <p
            className="rounded-md bg-amber-50 px-3 py-2 text-[12px] leading-relaxed text-amber-900"
            lang={locale}
          >
            {t('settings.type.fontNote')}
          </p>
        </div>
      )}
    </Modal>
  );
}
