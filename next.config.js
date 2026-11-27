/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // קיצור הדרך בשולחן העבודה בונה לתיקייה נפרדת, כדי ש-next dev לא ידרוס אותה
  distDir: process.env.NEXT_DIST_DIR || '.next',
  // בונה שרת עצמאי ב-.next/standalone, לאריזה למחשב אחר
  // (לא בבנייה של קיצור הדרך, שמריצה next start רגיל)
  output: process.env.NEXT_NO_STANDALONE ? undefined : 'standalone',
  experimental: {
    // בלי זה standalone מעתיק לתוכו גם את .data — חומרי התיקים.
    // התבנית נבדקת כתת־מחרוזת של הנתיב, ולכן אין להוסיף כאן שמות כלליים
    // כמו dist: הם יסננו גם תיקיות בתוך node_modules וישברו את החבילה.
    outputFileTracingExcludes: { '*': ['.data/**'] },
    // pdf-lib ו-fontkit רצים בצד השרת בלבד ואינם עוברים bundling
    serverComponentsExternalPackages: ['pdf-lib', '@pdf-lib/fontkit'],
  },
};

module.exports = nextConfig;
