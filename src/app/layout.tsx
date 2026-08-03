import type { Metadata, Viewport } from 'next';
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

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="he" dir="rtl">
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
