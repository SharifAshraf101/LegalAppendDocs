const path = require('path');

/**
 * גרסת הדפדפן (ANNEX_WEB=1, ראו scripts/export-web.mjs): אתר סטטי בלי שרת.
 * ה-API רץ בתוך הדפדפן והנתונים נשמרים ב-IndexedDB, ולכן אפשר להגיש את
 * המערכת מכל אחסון סטטי — למשל כחלק ממערכת ניהול המשרד, תחת /annexes.
 */
const WEB = process.env.ANNEX_WEB === '1';
const WEB_BASE_PATH = process.env.ANNEX_BASE_PATH || '/annexes';

const SRC = path.join(__dirname, 'src');

/**
 * מודולים שתלויים בשרת (דיסק, תהליכים, next/server) והמקבילה שלהם
 * לדפדפן. הנתיבים יחסיים ל-src וללא סיומת.
 */
const WEB_REPLACEMENTS = {
  'lib/db': 'lib/web/db',
  'lib/storage': 'lib/web/storage',
  'lib/api': 'lib/web/api',
  'lib/fonts-io': 'lib/web/fonts-io',
  'lib/pdf/convert': 'lib/web/convert',
  'lib/client/local-router': 'lib/web/router',
};

function webReplacementPlugin(webpack) {
  const table = new Map(
    Object.entries(WEB_REPLACEMENTS).map(([from, to]) => [path.join(SRC, from), path.join(SRC, to)])
  );
  const webDir = path.join(SRC, 'lib', 'web');
  return new webpack.NormalModuleReplacementPlugin(/^(\.{1,2}\/|@\/)/, (resource) => {
    // קובצי web עצמם אינם מוחלפים
    if (resource.context.startsWith(webDir)) return;
    const request = resource.request.replace(/\.(ts|tsx)$/, '');
    const absolute = request.startsWith('@/')
      ? path.join(SRC, request.slice(2))
      : path.resolve(resource.context, request);
    const replacement = table.get(absolute);
    if (replacement) resource.request = replacement;
  });
}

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

/** @type {import('next').NextConfig} */
const webConfig = {
  reactStrictMode: true,
  output: 'export',
  // ב-output: 'export' זו תיקיית האתר הסטטי המוגמר
  distDir: 'out-web',
  basePath: WEB_BASE_PATH,
  // רק קובצי tsx הם עמודים: קובצי ה-route (‏.ts) אינם נבנים כנתיבי שרת,
  // אלא נטענים כמודולים רגילים על ידי lib/web/router.ts
  // (שתי סיומות: Next 14.1 נכשל כשהרשימה מכילה סיומת אחת בלבד)
  pageExtensions: ['tsx', 'jsx'],
  images: { unoptimized: true },
  env: {
    NEXT_PUBLIC_ANNEX_WEB: '1',
    NEXT_PUBLIC_BASE_PATH: WEB_BASE_PATH,
  },
  webpack(config, { webpack }) {
    config.plugins.push(webReplacementPlugin(webpack));
    return config;
  },
};

module.exports = WEB ? webConfig : nextConfig;
