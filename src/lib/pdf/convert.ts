import { execFile } from 'node:child_process';
import { existsSync, promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { extensionOf, type SourceKind } from '../filetypes';

/**
 * המרת קבצים שאינם PDF באמצעות התוכנות שכבר מותקנות במחשב:
 *
 * - Word / Excel / PowerPoint — Microsoft Office (ואם אינו מותקן, LibreOffice)
 * - תמונות שאינן JPG/PNG — מפענחי התמונות של Windows, לקובצי PNG
 * - טקסט, HTML ו-SVG — הדפסה ל-PDF בדפדפן (Edge או Chrome) ללא חלון
 *
 * הקובץ נכתב לתיקייה זמנית בשם ASCII קבוע: שמות בעברית נשברים בשורת
 * הפקודה של חלק מהכלים.
 */

const TIMEOUT_MS = 120_000;

/** הודעת השגיאה שהסקריפט דיווח, או השורה הראשונה בפלט השגיאה */
function firstErrorLine(stderr: string, fallback: string): string {
  const lines = stderr.split('\n').map((line) => line.trim()).filter(Boolean);
  const reported = lines.find((line) => line.startsWith('CONV_ERR '));
  if (reported) return reported.slice('CONV_ERR '.length);
  return lines.find((line) => !line.startsWith('#< CLIXML') && !line.startsWith('<Objs')) ?? fallback;
}

/**
 * מריץ תוכנית חיצונית. כשמועבר successMarker, ההצלחה נקבעת לפי הופעתו
 * בפלט ולא לפי קוד היציאה.
 */
function run(
  command: string,
  args: string[],
  env: Record<string, string> = {},
  successMarker?: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    execFile(
      command,
      args,
      { timeout: TIMEOUT_MS, windowsHide: true, env: { ...process.env, ...env } },
      (err, stdout, stderr) => {
        if (successMarker ? String(stdout).includes(successMarker) : !err) return resolve();
        // הודעת השגיאה של execFile כוללת את כל שורת הפקודה, ולכן אינה מוצגת
        const fallback = err?.killed ? 'הפעולה נמשכה זמן רב מדי והופסקה' : 'שגיאה לא ידועה';
        reject(new Error(firstErrorLine(String(stderr), fallback)));
      }
    );
  });
}

/**
 * ממתין שקובץ הפלט ייכתב במלואו. תהליך הדפדפן שהופעל מסתיים לפני
 * שתהליך המשנה שלו גמר לכתוב את ה-PDF.
 */
async function readWhenWritten(file: string, seconds = 30): Promise<Uint8Array> {
  let lastSize = -1;
  for (let i = 0; i < seconds * 5; i++) {
    const stat = await fs.stat(file).catch(() => null);
    if (stat && stat.size > 0 && stat.size === lastSize) return fs.readFile(file);
    lastSize = stat?.size ?? -1;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('הקובץ לא נוצר');
}

async function withWorkDir<T>(action: (dir: string) => Promise<T>): Promise<T> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'annex-convert-'));
  try {
    return await action(dir);
  } finally {
    // לא ממתינים: הדפדפן משחרר את קובצי הפרופיל הזמני רק שניות אחרי שסיים
    void fs.rm(dir, { recursive: true, force: true, maxRetries: 30, retryDelay: 500 }).catch(() => {});
  }
}

function firstExisting(candidates: Array<string | undefined>): string | null {
  return candidates.find((c): c is string => Boolean(c) && existsSync(c as string)) ?? null;
}

function programDirs(): string[] {
  return [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].filter(
    (d): d is string => Boolean(d)
  );
}

/* ── PowerShell: Office ומפענחי התמונות של Windows ── */

/**
 * הסקריפט מקבל את הקלט דרך משתני סביבה, כדי שלא יידרש ציטוט של נתיבים.
 * פקודות מאקרו מנוטרלות. יישום שכבר היה פתוח (PowerPoint חולק תהליך אחד
 * עם החלון שהמשתמש אולי עובד בו) נסגר רק אם לא נותרו בו מסמכים פתוחים;
 * יישום שהסקריפט עצמו הפעיל נסגר תמיד, גם אחרי כישלון.
 */
const POWERSHELL_SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
$kind = $env:CONV_KIND; $in = $env:CONV_IN; $out = $env:CONV_OUT

# Office instances started by this run, found by comparing process lists
$exe = @{ word = 'WINWORD'; excel = 'EXCEL'; powerpoint = 'POWERPNT' }[$kind]
function Get-OfficeIds { if ($exe) { @(Get-Process -Name $exe -ErrorAction SilentlyContinue | ForEach-Object { $_.Id }) } else { @() } }
$before = Get-OfficeIds
$started = @()

try {
  switch ($kind) {
    'word' {
      $app = New-Object -ComObject Word.Application
      $started = @(Get-OfficeIds | Where-Object { $before -notcontains $_ })
      $app.Visible = $false; $app.DisplayAlerts = 0; $app.AutomationSecurity = 3
      # a dummy password makes a protected file fail at once instead of waiting on a hidden prompt
      $doc = $app.Documents.Open($in, $false, $true, $false, 'x')
      $doc.ExportAsFixedFormat($out, 17)
      $doc.Close([ref]0)
      if ($app.Documents.Count -eq 0) { $app.Quit([ref]0) }
    }
    'excel' {
      $app = New-Object -ComObject Excel.Application
      $started = @(Get-OfficeIds | Where-Object { $before -notcontains $_ })
      $app.Visible = $false; $app.DisplayAlerts = $false; $app.AutomationSecurity = 3
      $book = $app.Workbooks.Open($in, 0, $true, [Type]::Missing, 'x')
      $book.ExportAsFixedFormat(0, $out)
      $book.Close($false)
      if ($app.Workbooks.Count -eq 0) { $app.Quit() }
    }
    'powerpoint' {
      $app = New-Object -ComObject PowerPoint.Application
      $started = @(Get-OfficeIds | Where-Object { $before -notcontains $_ })
      $app.AutomationSecurity = 3
      $deck = $app.Presentations.Open($in, -1, 0, 0)
      $deck.SaveAs($out, 32)
      $deck.Close()
      if ($app.Presentations.Count -eq 0) { $app.Quit() }
    }
    'raster' {
      Add-Type -AssemblyName PresentationCore
      $stream = [IO.File]::OpenRead($in)
      try {
        $decoder = [Windows.Media.Imaging.BitmapDecoder]::Create($stream, 'PreservePixelFormat', 'OnLoad')
        $frames = @($decoder.Frames)
        # GIF: every frame is an animation step, not a page
        if ($env:CONV_FIRST_ONLY -eq '1') { $frames = @($frames[0]) }
        $i = 0
        foreach ($frame in $frames) {
          $encoder = New-Object Windows.Media.Imaging.PngBitmapEncoder
          $encoder.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($frame))
          $file = [IO.File]::Create((Join-Path $out ('{0:d5}.png' -f $i)))
          try { $encoder.Save($file) } finally { $file.Close() }
          $i++
        }
      } finally { $stream.Close() }
    }
  }
  [Console]::Out.WriteLine('CONV_OK')
} catch {
  [Console]::Error.WriteLine('CONV_ERR ' + (($_.Exception.Message -split '[\r\n]+')[0]))
} finally {
  # An instance this run started must not stay behind, hidden: give it a
  # moment to close by itself, then end it. Instances that were already
  # running (the user's own windows) are never touched.
  foreach ($id in $started) {
    $p = Get-Process -Id $id -ErrorAction SilentlyContinue
    if ($p -and -not $p.WaitForExit(1500)) { try { $p.Kill() } catch {} }
  }
}
# Normal shutdown can stall for a full minute while .NET lets go of Office,
# so end this process at once. The result was already reported above.
[Console]::Out.Flush(); [Console]::Error.Flush()
Stop-Process -Id $PID -Force
`;

function powershell(kind: string, input: string, output: string, extra: Record<string, string> = {}) {
  const encoded = Buffer.from(POWERSHELL_SCRIPT, 'utf16le').toString('base64');
  return run(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-OutputFormat', 'Text', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded],
    { CONV_KIND: kind, CONV_IN: input, CONV_OUT: output, ...extra },
    'CONV_OK'
  );
}

/* ── Office ── */

const OFFICE_NAMES = { word: 'Word', excel: 'Excel', powerpoint: 'PowerPoint' } as const;

function findLibreOffice(): string | null {
  return firstExisting(programDirs().map((d) => path.join(d, 'LibreOffice', 'program', 'soffice.exe')));
}

async function officeToPdf(kind: keyof typeof OFFICE_NAMES, input: string, dir: string): Promise<Uint8Array> {
  const output = path.join(dir, 'out.pdf');
  let failure = '';

  if (process.platform === 'win32') {
    try {
      await powershell(kind, input, output);
      return await fs.readFile(output);
    } catch (err: any) {
      failure = err?.message ?? '';
    }
  }

  const soffice = process.platform === 'win32' ? findLibreOffice() : 'soffice';
  if (soffice) {
    try {
      await run(soffice, ['--headless', '--convert-to', 'pdf', '--outdir', dir, input]);
      return await fs.readFile(path.join(dir, 'in.pdf'));
    } catch (err: any) {
      failure ||= err?.message ?? '';
    }
  }

  // 80040154 = היישום אינו רשום במחשב, כלומר אינו מותקן
  if (!failure || /80040154|ENOENT/i.test(failure)) {
    throw new Error(
      `להמרת קובצי ${OFFICE_NAMES[kind]} נדרש Microsoft Office או LibreOffice מותקן במחשב. ניתן גם לשמור את הקובץ כ-PDF ולהעלות מחדש.`
    );
  }
  throw new Error(`המרת קובץ ה-${OFFICE_NAMES[kind]} ל-PDF נכשלה: ${failure}`);
}

/* ── דפדפן ── */

function findBrowser(): string | null {
  const tails = ['Microsoft/Edge/Application/msedge.exe', 'Google/Chrome/Application/chrome.exe'];
  return firstExisting(tails.flatMap((tail) => programDirs().map((d) => path.join(d, tail))));
}

async function printToPdf(page: string, dir: string): Promise<Uint8Array> {
  const browser = findBrowser();
  if (!browser) {
    throw new Error('להמרת קובץ זה נדרש דפדפן Edge או Chrome מותקן במחשב.');
  }
  const output = path.join(dir, 'out.pdf');
  try {
    await run(browser, [
      '--headless=new',
      '--disable-gpu',
      '--disable-extensions',
      '--no-first-run',
      '--no-pdf-header-footer',
      // פרופיל זמני: בלעדיו הפקודה מועברת לדפדפן שכבר פתוח ואינה מדפיסה
      `--user-data-dir=${path.join(dir, 'profile')}`,
      `--print-to-pdf=${output}`,
      pathToFileURL(page).href,
    ]);
    return await readWhenWritten(output);
  } catch (err: any) {
    throw new Error(`המרת הקובץ ל-PDF נכשלה: ${err?.message ?? 'שגיאה לא ידועה'}`);
  }
}

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** UTF-8 כברירת מחדל; קובץ שאינו UTF-8 תקין נקרא כעברית של Windows */
function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1255').decode(bytes);
  }
}

function textPage(bytes: Uint8Array): string {
  // dir=auto לכל שורה: שורות בעברית מיושרות לימין ושורות באנגלית לשמאל
  const lines = decodeText(bytes)
    .split(/\r?\n/)
    .map((line) => `<div dir="auto">${escapeHtml(line) || '&nbsp;'}</div>`)
    .join('\n');
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@page { size: A4; margin: 20mm; }
body { font: 11.5pt/1.5 "David", "Segoe UI", Arial, sans-serif; white-space: pre-wrap; overflow-wrap: anywhere; margin: 0; }
</style></head><body>${lines}</body></html>`;
}

const imagePage = (fileName: string) => `<!doctype html><html><head><meta charset="utf-8"><style>
@page { size: A4; margin: 10mm; }
html, body { margin: 0; height: 100%; }
body { display: flex; align-items: center; justify-content: center; }
img { max-width: 100%; max-height: 277mm; }
</style></head><body><img src="${fileName}"></body></html>`;

/* ── נקודות הכניסה ── */

/** ממיר מסמך (Office, טקסט, HTML, SVG) ל-PDF */
export function documentToPdf(
  kind: Extract<SourceKind, 'word' | 'excel' | 'powerpoint' | 'text' | 'web'>,
  bytes: Uint8Array,
  fileName: string
): Promise<Uint8Array> {
  return withWorkDir(async (dir) => {
    const ext = extensionOf(fileName);
    const input = path.join(dir, `in.${ext}`);

    if (kind === 'text') {
      const page = path.join(dir, 'in.html');
      await fs.writeFile(page, textPage(bytes), 'utf8');
      return printToPdf(page, dir);
    }

    await fs.writeFile(input, bytes);

    if (kind === 'web') {
      if (ext !== 'svg') return printToPdf(input, dir);
      const page = path.join(dir, 'page.html');
      await fs.writeFile(page, imagePage('in.svg'), 'utf8');
      return printToPdf(page, dir);
    }

    return officeToPdf(kind, input, dir);
  });
}

/**
 * מפענח תמונה שאינה JPG/PNG לרצף קובצי PNG — אחד לכל עמוד (TIFF רב־עמודי
 * מחזיר כמה).
 */
export function rasterToPngs(bytes: Uint8Array, fileName: string): Promise<Uint8Array[]> {
  if (process.platform !== 'win32') {
    throw new Error('סוג תמונה זה נתמך רק ב-Windows. ניתן להעלות JPG, PNG או PDF.');
  }
  return withWorkDir(async (dir) => {
    const ext = extensionOf(fileName);
    const input = path.join(dir, `in.${ext}`);
    const frames = path.join(dir, 'frames');
    await fs.writeFile(input, bytes);
    await fs.mkdir(frames);

    try {
      await powershell('raster', input, frames, { CONV_FIRST_ONLY: ext === 'gif' ? '1' : '0' });
    } catch (err: any) {
      const heic = ext === 'heic' || ext === 'heif';
      throw new Error(
        heic
          ? 'לא ניתן לקרוא תמונת HEIC במחשב זה. יש להתקין את "HEIF Image Extensions" מחנות Microsoft, או להמיר את התמונה ל-JPG.'
          : `לא ניתן לקרוא את התמונה: ${err?.message ?? 'שגיאה לא ידועה'}`
      );
    }

    const names = (await fs.readdir(frames)).sort();
    if (names.length === 0) throw new Error('התמונה אינה מכילה תוכן שניתן להציג.');
    return Promise.all(names.map((name) => fs.readFile(path.join(frames, name))));
  });
}
