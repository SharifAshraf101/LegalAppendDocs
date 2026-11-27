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
    if (l === 'he' || l === 'ar' || l === 'en') {
      document.documentElement.lang = l;
      document.documentElement.dir = l === 'en' ? 'ltr' : 'rtl';
    }
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="he" dir="rtl" translate="no">
      <head>
        {/* הממשק כבר מתורגם בעצמו; בלי זה הדפדפן מציע לתרגם את הדף מעברית */}
        <meta name="google" content="notranslate" />
        <script dangerouslySetInnerHTML={{ __html: applyStoredLocale }} />
      </head>
      <body>
        <I18nProvider>
          <ToastProvider>{children}</ToastProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
