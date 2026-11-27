#!/usr/bin/env node
/**
 * משגר האפליקציה.
 *
 * מאתר פורט פנוי, מפעיל את השרת ופותח את הדפדפן. משמש גם בהרצה מתוך
 * תיקיית הפיתוח וגם בחבילה הארוזה, ולכן אינו מניח שקיימת תיקיית
 * node_modules מלאה.
 *
 * APP_WINDOW=1 — מצב "אפליקציה": המערכת נפתחת בחלון עצמאי (Edge או
 * Chrome במצב --app), השרת נסגר כשהחלון נסגר, והבנייה מתעדכנת לבד
 * כשקוד המקור השתנה. זה המצב שקיצור הדרך בשולחן העבודה מפעיל.
 */
import { spawn } from 'node:child_process';
import { createServer as createHttpServer } from 'node:http';
import { createServer } from 'node:net';
import { existsSync, mkdirSync, openSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = existsSync(path.join(here, 'server.js')) ? here : path.resolve(here, '..');

const WINDOW = process.env.APP_WINDOW === '1';
const standalone = path.join(root, 'server.js');
const PACKAGED = existsSync(standalone);

// מצב החלון משתמש בטווח פורטים משלו ובתיקיית בנייה משלו, כדי לא
// להתנגש בשרת הפיתוח (next dev) שכותב ל-.next ויושב על 3000
const FIRST_PORT = Number(process.env.PORT) || (WINDOW ? 3210 : 3000);
const LAST_PORT = FIRST_PORT + 20;
const DIST_DIR = WINDOW ? '.next-app' : '.next';

const STATE_DIR = path.join(process.env.LOCALAPPDATA || os.tmpdir(), 'LegalAnnexes');
const LOCK_FILE = path.join(STATE_DIR, 'running.json');
const LOG_FILE = path.join(STATE_DIR, 'launch.log');

function bindable(port, host) {
  return new Promise((resolve) => {
    const server = createServer();
    server.once('error', () => resolve(false));
    server.once('listening', () => server.close(() => resolve(true)));
    server.listen(port, host);
  });
}

// בדיקה גם בכתובת הכללית: ב-Windows ניתן להיקשר ל-127.0.0.1 גם כששרת
// אחר כבר מאזין על אותו פורט ב-0.0.0.0
const isFree = async (port) => (await bindable(port, '127.0.0.1')) && (await bindable(port));

async function findPort() {
  for (let port = FIRST_PORT; port <= LAST_PORT; port++) {
    if (await isFree(port)) return port;
  }
  throw new Error(`כל הפורטים בטווח ${FIRST_PORT}–${LAST_PORT} תפוסים.`);
}

async function responds(url) {
  try {
    const res = await fetch(`${url}/api/fonts`, { signal: AbortSignal.timeout(2000) });
    return res.ok;
  } catch {
    return false;
  }
}

async function waitUntilUp(url, seconds = 40) {
  for (let i = 0; i < seconds * 4; i++) {
    if (await responds(url)) return true;
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

function openBrowser(url) {
  const command =
    process.platform === 'win32'
      ? ['cmd', ['/c', 'start', '""', url]]
      : process.platform === 'darwin'
        ? ['open', [url]]
        : ['xdg-open', [url]];
  try {
    spawn(command[0], command[1], { detached: true, stdio: 'ignore' }).unref();
  } catch {
    /* אם הפתיחה נכשלה, הכתובת מודפסת ממילא */
  }
}

/** Edge או Chrome, לפתיחה כחלון אפליקציה בלי סרגל כתובת ולשוניות */
function findAppBrowser() {
  const bases = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA];
  const tails = ['Microsoft/Edge/Application/msedge.exe', 'Google/Chrome/Application/chrome.exe'];
  for (const tail of tails) {
    for (const base of bases) {
      if (base && existsSync(path.join(base, tail))) return path.join(base, tail);
    }
  }
  return null;
}

/**
 * פותח חלון אפליקציה ומחזיר Promise שנפתר כשהחלון נסגר. פרופיל נפרד
 * גורם לכך שתהליך הדפדפן שהופעל חי בדיוק כל עוד החלון פתוח.
 * מחזיר null כשאין דפדפן מתאים.
 */
function openAppWindow(url) {
  const browser = findAppBrowser();
  if (!browser) return null;
  const child = spawn(
    browser,
    [
      `--app=${url}`,
      `--user-data-dir=${path.join(STATE_DIR, 'window')}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-background-mode',
      // תוספים שמותקנים במחשב פותחים חלון דפדפן רגיל משלהם, שמשאיר את
      // התהליך חי אחרי סגירת חלון האפליקציה — והשרת לא היה נסגר
      '--disable-extensions',
      '--disable-features=Translate',
      '--window-size=1440,900',
    ],
    { stdio: 'ignore' }
  );
  return new Promise((resolve) => {
    child.once('exit', resolve);
    child.once('error', resolve);
  });
}

/* ── בנייה (מצב חלון, מתוך תיקיית הפיתוח) ── */

const nextBin = path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next');

function newestMtime(target) {
  const stat = statSync(target, { throwIfNoEntry: false });
  if (!stat) return 0;
  if (!stat.isDirectory()) return stat.mtimeMs;
  let newest = 0;
  for (const name of readdirSync(target)) newest = Math.max(newest, newestMtime(path.join(target, name)));
  return newest;
}

function buildIsStale() {
  const built = statSync(path.join(root, DIST_DIR, 'BUILD_ID'), { throwIfNoEntry: false });
  if (!built) return true;
  const sources = ['src', 'public', 'package.json', 'next.config.js', 'tailwind.config.js', 'postcss.config.js'];
  return sources.some((s) => newestMtime(path.join(root, s)) > built.mtimeMs);
}

function build(log) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [nextBin, 'build'], {
      cwd: root,
      stdio: ['ignore', log, log],
      env: { ...process.env, NEXT_DIST_DIR: DIST_DIR, NEXT_NO_STANDALONE: '1', NODE_ENV: 'production' },
      windowsHide: true,
    });
    child.once('exit', (code) => resolve(code === 0));
    child.once('error', () => resolve(false));
  });
}

/** עמוד המתנה שמוצג בחלון בזמן בנייה, ומתרענן עד שהמערכת עולה */
function splashServer(port) {
  let failed = false;
  const page = () => `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8">
${failed ? '' : '<meta http-equiv="refresh" content="2">'}
<title>מערכת ניהול נספחים</title>
<style>body{font-family:"Segoe UI",sans-serif;display:flex;flex-direction:column;align-items:center;
justify-content:center;height:100vh;margin:0;background:#f4f6fa;color:#334155;gap:10px}
h1{font-size:22px;margin:0}p{margin:0;color:#64748b;font-size:14px}code{direction:ltr}</style></head><body>
${
  failed
    ? `<h1>עדכון המערכת נכשל</h1><p>פרטים בקובץ: <code>${LOG_FILE}</code></p>`
    : '<h1>מעדכן את המערכת…</h1><p>הפעולה נמשכת כדקה ומתבצעת רק אחרי שינוי בקוד.</p>'
}
</body></html>`;
  const server = createHttpServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(page());
  });
  server.listen(port, '127.0.0.1');
  return {
    fail: () => (failed = true),
    close: () =>
      new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      }),
  };
}

/* ── מצב חלון ── */

async function runWindowed() {
  mkdirSync(STATE_DIR, { recursive: true });

  // כבר רץ? פותחים חלון נוסף על אותו שרת ויוצאים
  try {
    const running = JSON.parse(readFileSync(LOCK_FILE, 'utf8'));
    if (await responds(running.url)) {
      if (!openAppWindow(running.url)) openBrowser(running.url);
      return;
    }
  } catch {
    /* אין נעילה, או שנשארה מהרצה שנקטעה */
  }

  const log = openSync(LOG_FILE, 'w');
  const port = await findPort();
  const url = `http://127.0.0.1:${port}`;

  let windowClosed = null;
  if (!PACKAGED && buildIsStale()) {
    const splash = splashServer(port);
    windowClosed = openAppWindow(url);
    if (!windowClosed) openBrowser(url);
    if (!(await build(log))) {
      splash.fail();
      await (windowClosed ?? new Promise((r) => setTimeout(r, 120_000)));
      await splash.close();
      process.exit(1);
    }
    await splash.close();
  }

  const [command, args] = PACKAGED
    ? [process.execPath, [standalone]]
    : [process.execPath, [nextBin, 'start', '-p', String(port), '-H', '127.0.0.1']];

  const server = spawn(command, args, {
    cwd: root,
    stdio: ['ignore', log, log],
    env: {
      ...process.env,
      PORT: String(port),
      HOSTNAME: '127.0.0.1',
      NODE_ENV: 'production',
      NEXT_DIST_DIR: DIST_DIR,
      NEXT_NO_STANDALONE: '1',
    },
    windowsHide: true,
  });

  const shutdown = (code = 0) => {
    rmSync(LOCK_FILE, { force: true });
    server.kill();
    process.exit(code);
  };
  server.once('exit', (code) => {
    rmSync(LOCK_FILE, { force: true });
    process.exit(code ?? 0);
  });

  if (!(await waitUntilUp(url))) shutdown(1);
  writeFileSync(LOCK_FILE, JSON.stringify({ url, pid: process.pid }));

  windowClosed ??= openAppWindow(url);
  if (windowClosed) {
    await windowClosed;
    // סגירה אחרי הפקה שולחת בקשת מחיקה ברגע האחרון; נותנים לה להסתיים
    await new Promise((r) => setTimeout(r, 2000));
    shutdown();
  } else {
    // אין Edge/Chrome: נפתח בדפדפן ברירת המחדל, והשרת נשאר ברקע
    openBrowser(url);
  }
}

/* ── מצב רגיל (חלון מסוף + דפדפן) ── */

async function runConsole() {
  const port = await findPort();
  const url = `http://localhost:${port}`;

  // חבילה ארוזה מריצה את server.js של Next; בסביבת פיתוח מריצים את ה-CLI.
  // ה-CLI מופעל ישירות דרך node: הפעלת npm.cmd בלי shell נכשלת ב-Node חדש.
  const [command, args] = PACKAGED
    ? [process.execPath, [standalone]]
    : [process.execPath, [nextBin, 'start', '-p', String(port)]];

  console.log('');
  console.log('  מערכת ניהול נספחים');
  console.log(`  ${url}`);
  console.log('');
  console.log('  לסגירה: Ctrl+C, או סגירת החלון הזה.');
  console.log('');

  const child = spawn(command, args, {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, PORT: String(port), NODE_ENV: 'production' },
  });

  // הדפדפן נפתח אחרי שהשרת הספיק לעלות. NO_BROWSER=1 מדלג, לשימוש
  // בהרצה אוטומטית או על מכונה בלי ממשק גרפי.
  if (process.env.NO_BROWSER !== '1') setTimeout(() => openBrowser(url), 1500);

  child.on('exit', (code) => process.exit(code ?? 0));
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => child.kill(signal));
  }
}

await (WINDOW ? runWindowed() : runConsole());
