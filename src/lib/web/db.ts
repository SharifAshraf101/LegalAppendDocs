import type { Database } from '../types';
import { KV, run } from './idb';

/**
 * גרסת הדפדפן של db.ts: אותו ממשק (read / mutate / newId), אך הרשומות
 * נשמרות ב-IndexedDB במקום בקובץ JSON בדיסק. מחליפה את db.ts בבניית
 * גרסת הדפדפן (ראו next.config.js).
 */

const DB_KEY = 'db';

const EMPTY: Database = {
  pleading_packages: [],
  package_documents: [],
  annexes: [],
  annex_files: [],
  generation_jobs: [],
};

let writeChain: Promise<unknown> = Promise.resolve();

async function readDb(): Promise<Database> {
  const stored = await run<Partial<Database> | undefined>(KV, 'readonly', (s) => s.get(DB_KEY));
  return { ...structuredClone(EMPTY), ...(stored ?? {}) };
}

async function writeDb(db: Database): Promise<void> {
  await run(KV, 'readwrite', (s) => {
    s.put(db, DB_KEY);
  });
}

export async function read<T>(fn: (db: Database) => T): Promise<T> {
  // קריאה ממתינה לכתיבות שבתור, כדי לא להחזיר מצב ישן
  await writeChain;
  return fn(await readDb());
}

export async function mutate<T>(fn: (db: Database) => T | Promise<T>): Promise<T> {
  const next = writeChain.then(async () => {
    const db = await readDb();
    const result = await fn(db);
    await writeDb(db);
    return result;
  });
  writeChain = next.catch(() => undefined);
  return next;
}

export const newId = () => crypto.randomUUID();
