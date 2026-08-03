import type {
  GenerationJob,
  PackageLayout,
  PackageState,
  PleadingPackage,
  ValidationIssue,
} from '@/lib/types';

/**
 * שכבת הגישה ל-API מצד הלקוח. כל שגיאה מגיעה כהודעה בעברית מהשרת.
 */

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    throw new Error(data?.error || `הבקשה נכשלה (${res.status})`);
  }
  return data as T;
}

const json = (body: unknown): RequestInit => ({
  method: 'PUT',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

export interface PackageSummary extends PleadingPackage {
  annex_count: number;
  document_count: number;
}

export interface UploadOutcome {
  failed: Array<{ file_name: string; error: string }>;
}

export interface ValidationReport {
  issues: ValidationIssue[];
  layout: PackageLayout | null;
  errors: number;
  warnings: number;
}

export interface GenerateResult {
  job_id: string;
  status: string;
  layout: PackageLayout;
  total_pages: number;
  download_url: string;
  warnings: ValidationIssue[];
}

export const api = {
  /* חבילות */
  listPackages: () => request<PackageSummary[]>('/api/packages'),

  createPackage: (title?: string) =>
    request<PleadingPackage>('/api/packages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title }),
    }),

  getState: (id: string) => request<PackageState>(`/api/packages/${id}`),

  updatePackage: (id: string, patch: Partial<PleadingPackage>) =>
    request<PleadingPackage>(`/api/packages/${id}`, json(patch)),

  deletePackage: (id: string) =>
    request<{ success: boolean }>(`/api/packages/${id}`, { method: 'DELETE' }),

  /* מסמכים ראשיים */
  uploadDocuments: (id: string, files: File[], role = 'pleading') => {
    const form = new FormData();
    files.forEach((f) => form.append('files', f));
    form.append('document_role', role);
    return request<UploadOutcome>(`/api/packages/${id}/documents`, {
      method: 'POST',
      body: form,
    });
  },

  updateDocument: (id: string, docId: string, patch: Record<string, unknown>) =>
    request(`/api/packages/${id}/documents/${docId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    }),

  deleteDocument: (id: string, docId: string) =>
    request(`/api/packages/${id}/documents/${docId}`, { method: 'DELETE' }),

  reorderDocuments: (id: string, order: string[]) =>
    request(`/api/packages/${id}/documents/reorder`, json({ order })),

  /* נספחים */
  createAnnex: (id: string, title = '') =>
    request(`/api/packages/${id}/annexes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title }),
    }),

  uploadAnnexes: (id: string, files: File[], mode: 'per-file' | 'single' = 'per-file') => {
    const form = new FormData();
    files.forEach((f) => form.append('files', f));
    form.append('mode', mode);
    return request<UploadOutcome>(`/api/packages/${id}/annexes`, {
      method: 'POST',
      body: form,
    });
  },

  updateAnnex: (id: string, annexId: string, patch: Record<string, unknown>) =>
    request(`/api/packages/${id}/annexes/${annexId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    }),

  deleteAnnex: (id: string, annexId: string) =>
    request(`/api/packages/${id}/annexes/${annexId}`, { method: 'DELETE' }),

  reorderAnnexes: (id: string, order: string[]) =>
    request(`/api/packages/${id}/annexes/reorder`, json({ order })),

  /* קבצים בתוך נספח */
  uploadAnnexFiles: (id: string, annexId: string, files: File[]) => {
    const form = new FormData();
    files.forEach((f) => form.append('files', f));
    return request<UploadOutcome>(`/api/packages/${id}/annexes/${annexId}/files`, {
      method: 'POST',
      body: form,
    });
  },

  deleteAnnexFile: (id: string, annexId: string, fileId: string) =>
    request(`/api/packages/${id}/annexes/${annexId}/files/${fileId}`, { method: 'DELETE' }),

  reorderAnnexFiles: (id: string, annexId: string, order: string[]) =>
    request(`/api/packages/${id}/annexes/${annexId}/files`, json({ order })),

  /* פיצול קובץ לנספחים לפי טווחי עמודים */
  split: (
    id: string,
    documentId: string,
    ranges: Array<{ from: number; to: number; title: string }>,
    removeSource: boolean
  ) =>
    request(`/api/packages/${id}/split`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ document_id: documentId, ranges, remove_source: removeSource }),
    }),

  /* מנוע */
  layout: (id: string) => request<PackageLayout>(`/api/packages/${id}/layout`),
  validate: (id: string) => request<ValidationReport>(`/api/packages/${id}/validate`),
  job: (id: string) => request<GenerationJob | null>(`/api/packages/${id}/generate`),

  generate: (id: string) =>
    request<GenerateResult>(`/api/packages/${id}/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    }),

  fonts: () => request<Array<{ family: string; has_bold: boolean }>>('/api/fonts'),
};
