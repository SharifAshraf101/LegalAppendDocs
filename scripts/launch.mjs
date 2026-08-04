#!/usr/bin/env node
/**
 * משגר האפליקציה.
 *
 * מאתר פורט פנוי, מפעיל את השרת ופותח את הדפדפן. משמש גם בהרצה מתוך
 * תיקיית הפיתוח וגם בחבילה הארוזה, ולכן אינו מניח שקיימת תיקיית
 * node_modules מלאה.
 */
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = existsSync(path.join(here, 'server.js')) ? here : path.resolve(here, '..');

const FIRST_PORT = Number(process.env.PORT) || 3000;
const LAST_PORT = FIRST_PORT + 20;

function isFree(port) {
  return new Promise((resolve) => {
    const server = createServer();
    server.once('error', () => resolve(false));
    server.once('listening', () => server.close(() => resolve(true)));
    server.listen(port, '127.0.0.1');
  });
}

async function findPort() {
  for (let port = FIRST_PORT; port <= LAST_PORT; port++) {
    if (await isFree(port)) return port;
  }
  throw new Error(`כל הפורטים בטווח ${FIRST_PORT}–${LAST_PORT} תפוסים.`);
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

const port = await findPort();
const url = `http://localhost:${port}`;

// חבילה ארוזה מריצה את server.js של Next; בסביבת פיתוח מריצים את ה-CLI
const standalone = path.join(root, 'server.js');
const [command, args] = existsSync(standalone)
  ? [process.execPath, [standalone]]
  : [process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'start', '--', '-p', String(port)]];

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
