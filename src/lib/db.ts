import { promises as fs } from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';
import type { Database } from './types';

/**
 * אחסון מקומי מבוסס קובץ JSON.
 *
 * כל קריאה/כתיבה עוברת דרך המודול הזה, ולכן החלפה ל-Supabase דורשת
 * מימוש מחדש של הפונקציות כאן בלבד. הסכמה זהה לזו שב-supabase/schema.sql.
 */

const DATA_DIR = path.join(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

const EMPTY: Database = {
  pleading_packages: [],
  package_documents: [],
  annexes: [],
  annex_files: [],
  generation_jobs: [],
};

/** מסרן כתיבות כדי למנוע דריסה הדדית בין בקשות מקבילות */
let writeChain: Promise<unknown> = Promise.resolve();

async function ensureDir() {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

async function readDb(): Promise<Database> {
  await ensureDir();
  try {
    const raw = await fs.readFile(DB_FILE, 'utf8');
    return { ...EMPTY, ...(JSON.parse(raw) as Partial<Database>) };
  } catch (err: any) {
    if (err.code === 'ENOENT') return structuredClone(EMPTY);
    throw err;
  }
}

async function writeDb(db: Database): Promise<void> {
  await ensureDir();
  // כתיבה אטומית: קובץ זמני ואז rename
  const tmp = `${DB_FILE}.${randomUUID()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(db, null, 2), 'utf8');
  await fs.rename(tmp, DB_FILE);
}

/** קריאה בלבד */
export async function read<T>(fn: (db: Database) => T): Promise<T> {
  const db = await readDb();
  return fn(db);
}

/**
 * קריאה־שינוי־כתיבה אטומית. הפונקציה מקבלת את מצב מסד הנתונים,
 * משנה אותו במקום, ומחזירה ערך שיוחזר לקורא.
 */
export async function mutate<T>(fn: (db: Database) => T | Promise<T>): Promise<T> {
  const run = writeChain.then(async () => {
    const db = await readDb();
    const result = await fn(db);
    await writeDb(db);
    return result;
  });
  // שרשור נמשך גם אם פעולה נכשלה, כדי לא לתקוע את התור
  writeChain = run.catch(() => undefined);
  return run;
}

export const newId = () => randomUUID();
