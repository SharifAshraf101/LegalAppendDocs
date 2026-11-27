import { promises as fs } from 'fs';
import path from 'path';

/**
 * קריאת קובצי הגופנים. בשרת — מתיקיית public/fonts; בגרסת הדפדפן הקובץ
 * מוחלף ב-web/fonts-io.ts, שטוען אותם ברשת.
 */

const FONTS_DIR = path.join(process.cwd(), 'public', 'fonts');

export async function listFontFiles(): Promise<string[]> {
  try {
    return await fs.readdir(FONTS_DIR);
  } catch {
    return [];
  }
}

export async function readFontFile(file: string): Promise<Uint8Array> {
  return fs.readFile(path.join(FONTS_DIR, file));
}
