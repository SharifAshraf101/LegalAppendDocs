/**
 * גרסת הדפדפן של fonts-io.ts: הגופנים נטענים מהשרת הסטטי. רשימת הקבצים
 * נכתבת בזמן הבנייה אל fonts/manifest.json (ראו scripts/export-web.mjs).
 */

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

export async function listFontFiles(): Promise<string[]> {
  try {
    const res = await fetch(`${BASE}/fonts/manifest.json`);
    if (!res.ok) return [];
    const files = await res.json();
    return Array.isArray(files) ? files.filter((f) => typeof f === 'string') : [];
  } catch {
    return [];
  }
}

export async function readFontFile(file: string): Promise<Uint8Array> {
  const res = await fetch(`${BASE}/fonts/${encodeURIComponent(file)}`);
  if (!res.ok) throw new Error(`טעינת הגופן נכשלה: ${file}`);
  return new Uint8Array(await res.arrayBuffer());
}
