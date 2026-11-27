import { FILES, run } from './idb';

/**
 * גרסת הדפדפן של storage.ts: הקבצים נשמרים ב-IndexedDB של הדפדפן.
 * המפתח זהה במבנהו לזה של האחסון בדיסק: "<חבילה>/<מזהה>.<סיומת>".
 */

const extensionOf = (fileName: string) => {
  const match = fileName.toLowerCase().match(/\.[^./\\]+$/);
  return match ? match[0] : '.bin';
};

export async function save(scope: string, fileName: string, data: Uint8Array): Promise<string> {
  const key = `${scope}/${crypto.randomUUID()}${extensionOf(fileName)}`;
  // עותק עצמאי: המאגר שומר את התוכן כפי שהוא ברגע השמירה
  const bytes = new Uint8Array(data);
  await run(FILES, 'readwrite', (s) => {
    s.put(bytes, key);
  });
  return key;
}

export async function load(key: string): Promise<Uint8Array> {
  const stored = await run<Uint8Array | undefined>(FILES, 'readonly', (s) => s.get(key));
  if (!stored) throw new Error('הקובץ לא נמצא באחסון');
  return new Uint8Array(stored);
}

export async function exists(key: string): Promise<boolean> {
  const count = await run<number>(FILES, 'readonly', (s) => s.count(key));
  return count > 0;
}

export async function remove(key: string): Promise<void> {
  await run(FILES, 'readwrite', (s) => {
    s.delete(key);
  });
}

/** מוחק את כל הקבצים של חבילה */
export async function removeScope(scope: string): Promise<void> {
  await run(FILES, 'readwrite', (s) => {
    s.delete(IDBKeyRange.bound(`${scope}/`, `${scope}/￿`));
  });
}

export const publicUrl = (key: string) =>
  `/api/files/${key.split('/').map(encodeURIComponent).join('/')}`;
