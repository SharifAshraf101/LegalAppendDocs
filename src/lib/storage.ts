import { promises as fs } from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';

/**
 * אחסון הקבצים עצמם. כרגע מערכת הקבצים המקומית; ההחלפה ל-Supabase Storage
 * או ל-S3 מחייבת מימוש מחדש של save/load/remove בלבד.
 *
 * file_url שנשמר במסד הוא מפתח יחסי, לדוגמה: "abc-123/9f2e.pdf".
 */

const FILES_DIR = path.join(process.cwd(), '.data', 'files');

function resolveKey(key: string): string {
  const full = path.resolve(FILES_DIR, key);
  // מניעת יציאה מתיקיית האחסון דרך ../
  if (full !== FILES_DIR && !full.startsWith(FILES_DIR + path.sep)) {
    throw new Error('Invalid storage key');
  }
  return full;
}

export async function save(
  scope: string,
  fileName: string,
  data: Buffer | Uint8Array
): Promise<string> {
  const ext = path.extname(fileName).toLowerCase() || '.bin';
  const key = `${scope}/${randomUUID()}${ext}`;
  const full = resolveKey(key);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, data);
  return key;
}

export async function load(key: string): Promise<Buffer> {
  return fs.readFile(resolveKey(key));
}

export async function exists(key: string): Promise<boolean> {
  try {
    await fs.access(resolveKey(key));
    return true;
  } catch {
    return false;
  }
}

export async function remove(key: string): Promise<void> {
  try {
    await fs.unlink(resolveKey(key));
  } catch {
    /* קובץ שכבר נמחק אינו שגיאה */
  }
}

/** מוחק את כל הקבצים של חבילה */
export async function removeScope(scope: string): Promise<void> {
  try {
    await fs.rm(resolveKey(scope), { recursive: true, force: true });
  } catch {
    /* ignore */
  }
}

export const publicUrl = (key: string) =>
  `/api/files/${key.split('/').map(encodeURIComponent).join('/')}`;
