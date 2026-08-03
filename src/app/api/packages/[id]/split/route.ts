import { PDFDocument } from 'pdf-lib';
import { mutate, newId, read } from '@/lib/db';
import { nextOrder } from '@/lib/repo';
import * as storage from '@/lib/storage';
import { handler, fail, ok, readJson } from '@/lib/api';
import type { Annex, AnnexFile } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Params = { params: { id: string } };

interface Range {
  from: number;
  to: number;
  title?: string;
}

interface Body {
  document_id: string;
  ranges: Range[];
  /** האם להסיר את המסמך המקורי מהחלק הראשי אחרי הפיצול */
  remove_source?: boolean;
}

/**
 * פיצול קובץ אחד למספר נספחים לפי טווחי עמודים.
 *
 * שימושי כשכל המוצגים נסרקו לקובץ אחד: במקום לפצל ידנית בכלי חיצוני,
 * מגדירים טווחים והמערכת יוצרת נספח לכל טווח.
 */
export const POST = handler(async (req: Request, { params }: Params) => {
  const body = await readJson<Body>(req);
  if (!body?.document_id || !Array.isArray(body.ranges) || body.ranges.length === 0) {
    return fail('נדרשים document_id ורשימת טווחים');
  }

  const doc = await read((db) =>
    db.package_documents.find((d) => d.id === body.document_id && d.package_id === params.id)
  );
  if (!doc) return fail('המסמך לא נמצא', 404);

  const source = await PDFDocument.load(await storage.load(doc.file_url), {
    ignoreEncryption: true,
  });
  const total = source.getPageCount();

  for (const range of body.ranges) {
    if (
      !Number.isInteger(range.from) ||
      !Number.isInteger(range.to) ||
      range.from < 1 ||
      range.to > total ||
      range.from > range.to
    ) {
      return fail(`טווח לא תקין: ${range.from}–${range.to}. הקובץ מכיל ${total} עמודים.`);
    }
  }

  // חילוץ כל טווח לקובץ נפרד
  const extracted: Array<{ title: string; key: string; pages: number; size: number }> = [];
  for (const [i, range] of body.ranges.entries()) {
    const out = await PDFDocument.create();
    const indices = Array.from({ length: range.to - range.from + 1 }, (_, k) => range.from - 1 + k);
    const pages = await out.copyPages(source, indices);
    pages.forEach((p) => out.addPage(p));
    const bytes = await out.save();
    const key = await storage.save(params.id, `${doc.title || 'split'}-${i + 1}.pdf`, bytes);
    extracted.push({
      title: range.title?.trim() || `${doc.title} — עמודים ${range.from}–${range.to}`,
      key,
      pages: indices.length,
      size: bytes.byteLength,
    });
  }

  const created = await mutate((db) => {
    const siblings = db.annexes.filter((a) => a.package_id === params.id);
    let order = nextOrder(siblings);
    const now = new Date().toISOString();

    const annexes = extracted.map((item) => {
      const annex: Annex = {
        id: newId(),
        package_id: params.id,
        annex_number: order,
        annex_label: String(order),
        label_override: null,
        title: item.title,
        description: '',
        doc_date: null,
        sort_order: order,
        separator_enabled: true,
        stamp_enabled: true,
        stamp_position: null,
        stamp_scope: null,
        include_in_toc: true,
        start_page: null,
        end_page: null,
        created_at: now,
      };
      order++;
      db.annexes.push(annex);

      const file: AnnexFile = {
        id: newId(),
        annex_id: annex.id,
        file_name: `${item.title}.pdf`,
        file_url: item.key,
        sort_order: 1,
        page_count: item.pages,
        size_bytes: item.size,
        created_at: now,
      };
      db.annex_files.push(file);
      return { ...annex, files: [file] };
    });

    if (body.remove_source) {
      db.package_documents = db.package_documents.filter((d) => d.id !== body.document_id);
      db.package_documents
        .filter((d) => d.package_id === params.id)
        .sort((a, b) => a.sort_order - b.sort_order)
        .forEach((d, i) => {
          d.sort_order = i + 1;
        });
    }

    return annexes;
  });

  if (body.remove_source) await storage.remove(doc.file_url);

  return ok({ annexes: created }, 201);
});
