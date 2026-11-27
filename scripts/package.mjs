#!/usr/bin/env node
/**
 * אורז את המערכת לתיקייה עצמאית שניתן להעתיק למחשב אחר.
 *
 * Next בונה שרת standalone עם רק המודולים שבאמת נדרשים, ולכן התוצר קטן
 * בהרבה מ-node_modules המלא. לחבילה מצורף גם node.exe עצמו, כך שבמחשב
 * היעד לא נדרשת שום התקנה.
 *
 * הבנייה נעשית לתיקייה משלה (.next-pack) כדי לא לדרוס את .next של שרת
 * הפיתוח, שאולי רץ ברגע זה.
 *
 * הרצה: npm run package
 */
import { spawnSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(root, 'dist');

const BUILD_DIR = '.next-pack';
const STANDALONE = path.join(root, BUILD_DIR, 'standalone');

async function exists(target) {
  try {
    await fs.access(target);
    return true;
  } catch {
    return false;
  }
}

console.log('בונה…');
await fs.rm(path.join(root, BUILD_DIR), { recursive: true, force: true });
const built = spawnSync(
  process.execPath,
  [path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next'), 'build'],
  {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, NEXT_DIST_DIR: BUILD_DIR, NODE_ENV: 'production' },
  }
);
if (built.status !== 0 || !(await exists(STANDALONE))) {
  console.error('הבנייה נכשלה.');
  process.exit(1);
}

/**
 * Next עלול להעתיק ל-standalone גם תיקיות שאינן חלק מהתוכנה, ובהן .data —
 * מסד הנתונים והקבצים של התיקים. אריזה שכוללת אותם הייתה שולחת את
 * חומרי הלקוחות למחשב היעד. הסינון כאן הוא הגנה, לא ניקיון.
 */
const EXCLUDED = new Set(['.data', '.git', '.env', '.env.local', 'dist', '.next', '.next-app']);

// ההשוואה היא על הרמה העליונה בלבד. סינון לפי שם בסיס היה פוסל גם
// תיקיות dist לגיטימיות בתוך node_modules ומייצר חבילה שבורה.
const keep = (source) => {
  const relative = path.relative(STANDALONE, source);
  if (!relative) return true;
  const [top] = relative.split(path.sep);
  return !EXCLUDED.has(top);
};

console.log('אורז…');
await fs.rm(OUT, { recursive: true, force: true });
await fs.mkdir(OUT, { recursive: true });

// השרת והמודולים שנדרשים לו
await fs.cp(STANDALONE, OUT, { recursive: true, filter: keep });

// Next אינו מעתיק את אלה בעצמו
await fs.cp(path.join(root, BUILD_DIR, 'static'), path.join(OUT, BUILD_DIR, 'static'), {
  recursive: true,
});
await fs.cp(path.join(root, 'public'), path.join(OUT, 'public'), { recursive: true });
await fs.cp(path.join(root, 'scripts', 'launch.mjs'), path.join(OUT, 'launch.mjs'));

// קיצור הדרך לשולחן העבודה: המשגר השקט, האייקון, והסקריפט שיוצר את הקיצור
for (const name of ['app.vbs', 'app.ico', 'make-shortcut.ps1']) {
  await fs.cp(path.join(root, 'scripts', name), path.join(OUT, name));
}

// Node עצמו, כדי שבמחשב היעד לא תידרש התקנה
if (process.platform === 'win32') {
  await fs.cp(process.execPath, path.join(OUT, 'node.exe'));
}

/**
 * שמות הקבצים באנגלית בכוונה: שמות בעברית נשברים בכלי כיווץ, בהעברה
 * דרך רשת ובשורת הפקודה. גם תוכן ה-bat נשאר ASCII — cmd קורא את הקובץ
 * לפי דף הקוד הפעיל, וטקסט עברי בתוכו מוצג כג׳יבריש. ההסבר בעברית
 * נמצא ב-README.txt.
 */

// יוצר את האייקון בשולחן העבודה של מחשב היעד
const installer = `@echo off
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0make-shortcut.ps1"
if errorlevel 1 (
  echo.
  echo   Could not create the desktop shortcut.
  pause
  exit /b 1
)
echo.
echo   Done. The icon is on your desktop.
timeout /t 4 >nul
`;
await fs.writeFile(path.join(OUT, 'Install.bat'), installer.replace(/\n/g, '\r\n'), 'ascii');

// הפעלה חלופית: חלון מסוף ודפדפן רגיל
const launcher = `@echo off
chcp 65001 >nul
title Annexes
cd /d "%~dp0"

set "NODE=%~dp0node.exe"
if exist "%NODE%" goto run
set "NODE=node"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Node.js is not installed on this computer.
  echo   Install it from https://nodejs.org and run this again.
  echo.
  pause
  exit /b 1
)

:run
"%NODE%" launch.mjs
pause
`;
await fs.writeFile(path.join(OUT, 'Start.bat'), launcher.replace(/\n/g, '\r\n'), 'ascii');

const readme = `מערכת ניהול נספחים — התקנה במחשב חדש
=====================================

1. העתק את כל התיקייה הזו למחשב, למקום קבוע (למשל C:\\Annexes).
   לא לשים אותה בתוך OneDrive או תיקייה מסונכרנת אחרת.
2. לחץ פעמיים על Install.bat — נוצר אייקון "נספחים" בשולחן העבודה.
3. מעכשיו מפעילים את המערכת מהאייקון.

אין צורך להתקין דבר: Node.js כלול בתיקייה.

מה צריך להיות במחשב
-------------------
- Windows 10 או 11 (64 סיביות), עם הדפדפן Edge (מותקן כברירת מחדל) או Chrome.
- Microsoft Office — רק אם מצרפים קובצי Word, Excel או PowerPoint.
  בלי Office אפשר לצרף PDF, תמונות, טקסט ו-HTML.

נתונים
------
הנתונים והקבצים נשמרים בתיקייה .data שנוצרת כאן. המחשב החדש מתחיל ריק.
לגיבוי — העתק את התיקייה .data.

אם העברת את התיקייה למקום אחר — הרץ שוב את Install.bat.

הפעלה חלופית: Start.bat פותח את המערכת בדפדפן הרגיל, עם חלון שחור
שסגירתו עוצרת את המערכת.
`;
// BOM כדי ש-Notepad יציג את העברית נכון
await fs.writeFile(path.join(OUT, 'README.txt'), '\uFEFF' + readme.replace(/\n/g, '\r\n'), 'utf8');

async function sizeOf(dir) {
  let total = 0;
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    total += entry.isDirectory() ? await sizeOf(full) : (await fs.stat(full)).size;
  }
  return total;
}

// אימות: אריזה שכוללת נתונים היא דליפה, ועדיף להיכשל מאשר לשלוח אותה
if (await exists(path.join(OUT, '.data'))) {
  console.error('\nהאריזה כוללת את תיקיית .data. בוטלה.');
  await fs.rm(OUT, { recursive: true, force: true });
  process.exit(1);
}

// תוצר הביניים כבר הועתק, ואין סיבה שיישאר בתיקיית הפרויקט
await fs.rm(path.join(root, BUILD_DIR), { recursive: true, force: true });

console.log(`\nמוכן: ${OUT}`);
console.log(`גודל: ${((await sizeOf(OUT)) / 1024 / 1024).toFixed(0)} MB`);
console.log('העתק את התיקייה למחשב היעד והפעל שם את Install.bat');
