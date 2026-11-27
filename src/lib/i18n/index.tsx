'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { CATALOGUES, he, type MessageKey } from './messages';

/**
 * שפת הממשק.
 *
 * נפרדת משפת המסמך המופק, שנשמרת ברמת החבילה וקובעת את נוסח העמודים
 * שהמערכת מחוללת. שינוי כאן משפיע רק על מה שמוצג על המסך.
 */

export const LOCALES = ['he', 'ar', 'en'] as const;
export type Locale = (typeof LOCALES)[number];

export const DIRECTION: Record<Locale, 'rtl' | 'ltr'> = {
  he: 'rtl',
  ar: 'rtl',
  en: 'ltr',
};

const STORAGE_KEY = 'annexes.locale';

export type Vars = Record<string, string | number>;

interface I18nApi {
  locale: Locale;
  dir: 'rtl' | 'ltr';
  setLocale: (locale: Locale) => void;
  t: (key: MessageKey, vars?: Vars) => string;
  /** תרגום לפי מפתח שנבנה בזמן ריצה, עם נפילה לטקסט שהתקבל מהשרת */
  tr: (key: string, vars: Vars | undefined, fallback: string) => string;
}

function interpolate(template: string, vars?: Vars): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name) =>
    name in vars ? String(vars[name]) : match
  );
}

const I18nContext = createContext<I18nApi>({
  locale: 'he',
  dir: 'rtl',
  setLocale: () => {},
  t: (key) => he[key],
  tr: (_key, vars, fallback) => interpolate(fallback, vars),
});

export const useI18n = () => useContext(I18nContext);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  // ברירת המחדל בשרת ובעיבוד הראשון היא עברית, כדי שה-HTML יהיה עקבי
  const [locale, setLocaleState] = useState<Locale>('he');

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored && (LOCALES as readonly string[]).includes(stored)) {
      setLocaleState(stored as Locale);
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = locale;
    root.dir = DIRECTION[locale];
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    window.localStorage.setItem(STORAGE_KEY, next);
  }, []);

  // מוצג בתוך מערכת אחרת: החלפת שפה שם מחליפה אותה גם כאן
  useEffect(() => {
    if (window.parent === window) return;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== window.parent) return;
      const data = event.data as { type?: string; lang?: string } | null;
      if (data?.type !== 'annexes:set-lang') return;
      if ((LOCALES as readonly string[]).includes(data.lang ?? '')) setLocale(data.lang as Locale);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [setLocale]);

  const api = useMemo<I18nApi>(() => {
    const catalogue = CATALOGUES[locale];
    const t = (key: MessageKey, vars?: Vars) =>
      interpolate(catalogue[key] ?? he[key] ?? key, vars);
    return {
      locale,
      dir: DIRECTION[locale],
      setLocale,
      t,
      tr: (key, vars, fallback) => {
        const template = (catalogue as Record<string, string>)[key];
        return interpolate(template ?? fallback, vars);
      },
    };
  }, [locale, setLocale]);

  return <I18nContext.Provider value={api}>{children}</I18nContext.Provider>;
}

export type { MessageKey };
