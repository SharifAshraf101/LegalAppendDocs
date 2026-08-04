'use client';
import { DIRECTION, LOCALES, useI18n, type Locale } from '@/lib/i18n';
import type { PleadingPackage } from '@/lib/types';
import { Check } from '../icons';
import { Field, Modal } from '../Modal';

/**
 * בחירת שפה.
 *
 * בחירה אחת משנה גם את הממשק וגם את המסמך המופק — זו הציפייה הטבעית,
 * ובלעדיה נוצר מסמך בערבית שכותרותיו בעברית. את שפת המסמך אפשר לדרוס
 * בנפרד בשדה שמתחת, למקרה שעובדים בממשק בשפה אחת ומגישים בשפה אחרת.
 */

const NATIVE: Record<Locale, string> = {
  he: 'עברית',
  ar: 'العربية',
  en: 'English',
};

const LABEL_KEY = { he: 'lang.he', ar: 'lang.ar', en: 'lang.en' } as const;

export function LanguageDialog({
  pkg,
  onClose,
  onDocLanguage,
  onOpenFontSettings,
}: {
  pkg: PleadingPackage;
  onClose: () => void;
  onDocLanguage: (language: PleadingPackage['language']) => void;
  onOpenFontSettings: () => void;
}) {
  const { t, locale, setLocale } = useI18n();

  // בחירת שפה מיישרת את שתי ההגדרות. הדריסה נשארת זמינה בשדה שמתחת.
  const choose = (code: Locale) => {
    setLocale(code);
    if (pkg.language !== code) onDocLanguage(code);
  };

  return (
    <Modal title={t('lang.title')} onClose={onClose} width="max-w-lg">
      <div className="space-y-6">
        <section>
          <h3 className="text-[13px] font-semibold">{t('lang.ui')}</h3>
          <p className="mb-3 mt-0.5 text-[12px] text-ink-faint">{t('lang.uiHint')}</p>

          <div className="space-y-1.5">
            {LOCALES.map((code) => {
              const active = code === locale;
              return (
                <button
                  key={code}
                  onClick={() => choose(code)}
                  dir={DIRECTION[code]}
                  className={`flex w-full items-center justify-between rounded-md border px-3 py-2.5 text-start transition-colors ${
                    active
                      ? 'border-brand bg-brand-soft'
                      : 'border-line hover:border-ink-faint hover:bg-slate-50'
                  }`}
                >
                  <span>
                    <span className="block text-[14px] font-semibold">{NATIVE[code]}</span>
                    <span className="block text-[11px] text-ink-muted">{t(LABEL_KEY[code])}</span>
                  </span>
                  <span
                    className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border ${
                      active ? 'border-brand bg-brand text-white' : 'border-line text-transparent'
                    }`}
                  >
                    <Check size={13} />
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="border-t border-line pt-5">
          <Field label={t('lang.docTitle')} hint={t('lang.docHint')}>
            <select
              className="field"
              value={pkg.language}
              onChange={(e) => onDocLanguage(e.target.value as PleadingPackage['language'])}
            >
              <option value="he">{NATIVE.he}</option>
              <option value="ar">{NATIVE.ar}</option>
              <option value="en">{NATIVE.en}</option>
            </select>
          </Field>

          <button className="btn-ghost mt-3 h-8 px-2 text-[12px]" onClick={onOpenFontSettings}>
            {t('lang.openFontSettings')}
          </button>
        </section>
      </div>
    </Modal>
  );
}
