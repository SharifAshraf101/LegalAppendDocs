import type { Metadata, Viewport } from 'next';
import { I18nProvider } from '@/lib/i18n';
import { ToastProvider } from '@/components/Toasts';
import './globals.css';

export const metadata: Metadata = {
  title: 'נספחים — ניהול צירוף נספחים לכתבי טענות',
  description:
    'הפקת כרך משפטי אחד: מסמכים ראשיים, תוכן עניינים, דפי הסבר, תוויות נספחים ומספור רציף.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

/**
 * קובע את שפת הממשק וכיוונה לפני הציור הראשון, כדי שטעינה בערבית
 * או באנגלית לא תהבהב דרך עברית.
 */
const applyStoredLocale = `
(function () {
  try {
    var l = localStorage.getItem('annexes.locale');
    // מוצג בתוך מערכת אחרת (?lang=ar): שפת המערכת המארחת קובעת, גם אם
    // נשמרה כאן בעבר שפה אחרת. בחלון עצמאי היא רק ברירת המחדל.
    var q = new URLSearchParams(location.search).get('lang');
    if ((q === 'he' || q === 'ar' || q === 'en') && (!l || window.parent !== window)) {
      l = q;
      localStorage.setItem('annexes.locale', q);
    }
    if (l === 'he' || l === 'ar' || l === 'en') {
      document.documentElement.lang = l;
      document.documentElement.dir = l === 'en' ? 'ltr' : 'rtl';
    }
  } catch (e) {}
})();
`;

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

/** גופן העמודים המופקים, נטען מקומית כדי שהתצוגה תשקף את קובץ ה-PDF */
const fontFaces = `
@font-face {
  font-family: 'David Libre';
  src: url('${BASE}/fonts/DavidLibre-Regular.ttf') format('truetype');
  font-weight: 400;
  font-display: swap;
}
@font-face {
  font-family: 'David Libre';
  src: url('${BASE}/fonts/DavidLibre-Bold.ttf') format('truetype');
  font-weight: 700;
  font-display: swap;
}
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="he"
      dir="rtl"
      translate="no"
      // גרסת הדפדפן מוצגת בתוך מערכת ניהול המשרד, ולובשת את המראה שלה
      className={process.env.NEXT_PUBLIC_ANNEX_WEB === '1' ? 'theme-office' : undefined}
    >
      <head>
        {/* הממשק כבר מתורגם בעצמו; בלי זה הדפדפן מציע לתרגם את הדף מעברית */}
        <meta name="google" content="notranslate" />
        <script dangerouslySetInnerHTML={{ __html: applyStoredLocale }} />
        <style dangerouslySetInnerHTML={{ __html: fontFaces }} />
      </head>
      <body>
        <I18nProvider>
          <ToastProvider>{children}</ToastProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
