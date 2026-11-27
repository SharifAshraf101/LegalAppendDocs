import { normalize } from './pdf/source';
import * as storage from './storage';

/**
 * קליטת קובץ שהועלה: המרה ל-PDF במידת הצורך, שמירה באחסון,
 * והחזרת המטא־נתונים שיישמרו במסד.
 */

export interface StoredUpload {
  file_name: string;
  file_url: string;
  page_count: number;
  size_bytes: number;
  warning?: string;
}

export interface UploadFailure {
  file_name: string;
  error: string;
}

export async function storeFile(scope: string, file: File): Promise<StoredUpload> {
  const original = new Uint8Array(await file.arrayBuffer());
  const result = await normalize(original, file.name);

  // כל מה שאינו PDF נשמר לאחר המרה, ולכן גם הסיומת משתנה
  const storedName = result.bytes === original ? file.name : file.name.replace(/(\.[^.]+)?$/, '.pdf');
  const key = await storage.save(scope, storedName, result.bytes);

  return {
    file_name: file.name,
    file_url: key,
    page_count: result.page_count,
    size_bytes: result.bytes.byteLength,
    warning: result.warning,
  };
}

export interface BatchResult {
  stored: StoredUpload[];
  failed: UploadFailure[];
}

/** מעלה מספר קבצים ומדווח על כל כשל בנפרד, בלי להפיל את כל האצווה */
export async function storeAll(scope: string, files: File[]): Promise<BatchResult> {
  const stored: StoredUpload[] = [];
  const failed: UploadFailure[] = [];

  for (const file of files) {
    try {
      stored.push(await storeFile(scope, file));
    } catch (err: any) {
      failed.push({ file_name: file.name, error: err?.message ?? 'שגיאה בקליטת הקובץ' });
    }
  }

  return { stored, failed };
}

/** שולף את כל הקבצים מתוך FormData, תחת השם files או file */
export function filesFrom(form: FormData): File[] {
  const entries = [...form.getAll('files'), ...form.getAll('file')];
  return entries.filter((e): e is File => e instanceof File && e.size > 0);
}
