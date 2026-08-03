import { mutate, read } from '@/lib/db';
import { newPackage, withDefaults } from '@/lib/defaults';
import { handler, ok, readJson } from '@/lib/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = handler(async () => {
  const list = await read((db) => {
    const annexCount = new Map<string, number>();
    for (const annex of db.annexes) {
      annexCount.set(annex.package_id, (annexCount.get(annex.package_id) ?? 0) + 1);
    }
    const docCount = new Map<string, number>();
    for (const doc of db.package_documents) {
      docCount.set(doc.package_id, (docCount.get(doc.package_id) ?? 0) + 1);
    }
    return db.pleading_packages
      .map(withDefaults)
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
      .map((pkg) => ({
        ...pkg,
        annex_count: annexCount.get(pkg.id) ?? 0,
        document_count: docCount.get(pkg.id) ?? 0,
      }));
  });
  return ok(list);
});

export const POST = handler(async (req: Request) => {
  const body = await readJson(req).catch(() => ({}) as any);
  const pkg = newPackage({
    title: body?.title || 'הליך חדש',
    court_name: body?.court_name || '',
    case_number: body?.case_number || '',
    document_type: body?.document_type || '',
    parties: body?.parties || '',
  });

  await mutate((db) => {
    db.pleading_packages.push(pkg);
  });

  return ok(pkg, 201);
});
