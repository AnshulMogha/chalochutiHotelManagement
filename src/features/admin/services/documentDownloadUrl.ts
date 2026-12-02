/**
 * Hotel/finance documents are private (S3 and local private keys under finance/).
 * List APIs intentionally omit documentUrl for those rows, so View must always
 * request a short-lived signed download URL via the download-url endpoint.
 */
export function usesSignedDocumentDownloadUrls(): boolean {
  return true;
}

export function getStoredDocumentUrl(document: {
  documentUrl?: string | null;
  fileUrl?: string | null;
}): string {
  return String(document.documentUrl || document.fileUrl || "").trim();
}

/** List APIs return `documentId`; older payloads may use `id` / `docId`. */
export function getDocumentId(document: {
  documentId?: number | string | null;
  id?: number | string | null;
  docId?: number | string | null;
}): number | null {
  const raw = document.documentId ?? document.id ?? document.docId;
  if (raw == null || raw === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}
