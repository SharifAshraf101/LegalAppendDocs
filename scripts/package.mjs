#!/usr/bin/env node
/**
 * אורז את המערכת לתיקייה עצמאית שניתן להעתיק למחשב אחר.
 *
 * Next בונה ל-.next/standalone שרת עם רק המודולים שבאמת נדרשים, ולכן
 * התוצר קטן בהרבה מ-node_modules המלא ואינו דורש התקנה במחשב היעד —
 * רק Node.js.
 *
 * הרצה: npm run package
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(root, 'dist');

const STANDALONE = path.join(root, '.next', 'standalone');

async function exists(target) {
  try {
    await fs.access(target);
    return true;
  } catch {
    return false;
  }
}

if (!(await exists(STANDALONE))) {
  console.error(
    'לא נמצאה תיקיית .next/standalone.\nיש להריץ תחילה: npm run build'
  );
  process.exit(1);
}

/**
 * Next מעתיק ל-standalone גם תיקיות שאינן חלק מהתוכנה, ובהן .data —
 * מסד הנתונים והקבצים של התיקים. אריזה שכוללת אותם הייתה שולחת את
 * חומרי הלקוחות למחשב היעד. הסינון כאן הוא הגנה, לא ניקיון.
 */
const EXCLUDED = new Set(['.data', '.git', '.env', '.env.local', 'dist']);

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
await fs.cp(path.join(root, '.next', 'static'), path.join(OUT, '.next', 'static'), {
  recursive: true,
});
await fs.cp(path.join(root, 'public'), path.join(OUT, 'public'), { recursive: true });
await fs.cp(path.join(root, 'scripts', 'launch.mjs'), path.join(OUT, 'launch.mjs'));

/**
 * שם הקובץ באנגלית בכוונה: שמות בעברית נשברים בכלי כיווץ, בהעברה
 * דרך רשת ובשורת הפקודה. גם תוכן ה-bat נשאר ASCII — cmd קורא את הקובץ
 * לפי דף הקוד הפעיל, וטקסט עברי בתוכו מוצג כג׳יבריש. ההסבר בעברית
 * מודפס על ידי launch.mjs, ש-Node מוציא כ-UTF-8 אחרי chcp.
 */
const launcher = `@echo off
chcp 65001 >nul
title Annexes
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Node.js is not installed on this computer.
  echo   Install it from https://nodejs.org and run this again.
  echo.
  pause
  exit /b 1
)

node launch.mjs
pause
`;
await fs.writeFile(path.join(OUT, 'Start.bat'), launcher, 'ascii');

const readme = `מערכת ניהול נספחים — הפעלה
============================

1. התקן Node.js מ- https://nodejs.org (גרסה 18 ומעלה). התקנה חד־פעמית.
2. לחץ פעמיים על Start.bat
3. הדפדפן ייפתח אוטומטית.

הנתונים והקבצים נשמרים בתיקייה .data שנוצרת כאן.
לגיבוי או להעברה למחשב אחר — העתק את כל התיקייה הזו.

לסגירה: סגור את חלון השחור, או Ctrl+C בתוכו.
`;
// BOM כדי ש-Notepad יציג את העברית נכון
await fs.writeFile(path.join(OUT, 'README.txt'), '﻿' + readme, 'utf8');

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

console.log(`\nמוכן: ${OUT}`);
console.log(`גודל: ${(await sizeOf(OUT) / 1024 / 1024).toFixed(0)} MB`);
console.log('העתק את התיקייה למחשב היעד והפעל את Start.bat');
