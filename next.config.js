/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // קיצור הדרך בשולחן העבודה בונה לתיקייה נפרדת, כדי ש-next dev לא ידרוס אותה
  distDir: process.env.NEXT_DIST_DIR || '.next',
  // בונה שרת עצמאי ב-.next/standalone, לאריזה למחשב אחר
  // (לא בבנייה של קיצור הדרך: standalone מעתיק לתוכו גם את .data)
  output: process.env.NEXT_DIST_DIR ? undefined : 'standalone',
  experimental: {
    // pdf-lib ו-fontkit רצים בצד השרת בלבד ואינם עוברים bundling
    serverComponentsExternalPackages: ['pdf-lib', '@pdf-lib/fontkit'],
  },
};

module.exports = nextConfig;
