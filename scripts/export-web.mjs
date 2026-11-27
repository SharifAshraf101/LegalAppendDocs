#!/usr/bin/env node
/**
 * בונה את גרסת הדפדפן: אתר סטטי בתיקייה out-web/, בלי שרת.
 *
 * בגרסה זו ה-API רץ בתוך הדפדפן והקבצים נשמרים באחסון הדפדפן, ולכן ניתן
 * להגיש אותה מכל אחסון סטטי. מערכת ניהול המשרד מעתיקה את התוצר אל
 * public/annexes שלה (ראו scripts/sync-annexes.mjs שם).
 *
 * הרצה: npm run export:web
 * נתיב הבסיס נקבע ב-ANNEX_BASE_PATH (ברירת המחדל: /annexes).
 */
import { spawnSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(root, 'out-web');
const FONTS = path.join(root, 'public', 'fonts');

// רשימת הגופנים: בדפדפן אי אפשר לסרוק תיקייה, ולכן היא נכתבת מראש
const fonts = (await fs.readdir(FONTS)).filter((f) => /\.(ttf|otf)$/i.test(f)).sort();
await fs.writeFile(path.join(FONTS, 'manifest.json'), JSON.stringify(fonts, null, 2) + '\n');

await fs.rm(OUT, { recursive: true, force: true });

const built = spawnSync(
  process.execPath,
  [path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next'), 'build'],
  { cwd: root, stdio: 'inherit', env: { ...process.env, ANNEX_WEB: '1', NODE_ENV: 'production' } }
);
if (built.status !== 0) process.exit(built.status ?? 1);

// חומרי תיקים לעולם אינם חלק מהאתר הסטטי
for (const forbidden of ['.data', 'db.json']) {
  try {
    await fs.access(path.join(OUT, forbidden));
    console.error(`התוצר מכיל את ${forbidden} — הבנייה בוטלה.`);
    process.exit(1);
  } catch {
    /* כצפוי: אינו קיים */
  }
}

console.log(`\nגרסת הדפדפן מוכנה: ${OUT}`);
