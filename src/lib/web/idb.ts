/**
 * גישה ל-IndexedDB של הדפדפן — האחסון של גרסת הדפדפן (ראו web/db.ts ו-web/storage.ts).
 *
 * שני מאגרים: `kv` לרשומות (מסד הנתונים כולו תחת מפתח אחד) ו-`files`
 * לקבצים עצמם. הכול נשמר במחשב המשתמש בלבד ואינו נשלח לשום שרת.
 */

export const IDB_NAME = 'legal-annexes';
const VERSION = 1;

export const KV = 'kv';
export const FILES = 'files';

let opening: Promise<IDBDatabase> | null = null;

export function open(): Promise<IDBDatabase> {
  if (opening) return opening;
  opening = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(IDB_NAME, VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(KV)) db.createObjectStore(KV);
      if (!db.objectStoreNames.contains(FILES)) db.createObjectStore(FILES);
    };
    request.onsuccess = () => {
      const db = request.result;
      // מסד שנמחק או שודרג בלשונית אחרת: נפתח מחדש בפנייה הבאה
      db.onversionchange = () => {
        db.close();
        opening = null;
      };
      resolve(db);
    };
    request.onerror = () => {
      opening = null;
      reject(new Error('לא ניתן לפתוח את אחסון הדפדפן. ייתכן שהדפדפן במצב גלישה פרטית.'));
    };
  });
  return opening;
}

/** מריץ פעולה אחת על מאגר וממתין להשלמת הטרנזקציה */
export async function run<T>(
  store: string,
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T> | void
): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(store, mode);
    let result: T;
    const request = action(tx.objectStore(store));
    if (request) request.onsuccess = () => (result = request.result);
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error ?? new Error('שגיאה באחסון הדפדפן'));
    tx.onabort = () =>
      reject(
        tx.error?.name === 'QuotaExceededError'
          ? new Error('אין מספיק מקום פנוי באחסון הדפדפן לשמירת הקובץ.')
          : tx.error ?? new Error('הפעולה באחסון הדפדפן בוטלה')
      );
  });
}
