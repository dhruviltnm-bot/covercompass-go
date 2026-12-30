import { apiFetch } from "@/api/client";
import type {
  Document,
  DocumentBatchUploadRequest,
  DocumentBatchUploadResponse,
  LibraryDocumentListResponse,
} from "@/api/types";
import { ApiError } from "@/lib/errors";

/**
 * POST /api/v1/submissions/{id}/documents — register a batch of 1–20 files, get back one
 * presigned S3 POST target per file (demo guide §6). All-or-nothing on the backend side.
 */
export function batchUploadDocuments(
  submissionId: string,
  payload: DocumentBatchUploadRequest,
): Promise<DocumentBatchUploadResponse> {
  return apiFetch<DocumentBatchUploadResponse>(`/submissions/${submissionId}/documents`, {
    method: "POST",
    body: payload,
  });
}

/** GET /api/v1/submissions/{id}/documents — list/poll target for virus_scan_status. */
export function listDocuments(submissionId: string): Promise<Document[]> {
  return apiFetch<Document[]>(`/submissions/${submissionId}/documents`);
}

/**
 * Uploads a file straight to S3 using the presigned POST target from `batchUploadDocuments`.
 * This does NOT go through `apiFetch`/`API_BASE_URL` — per the demo guide §6, this upload goes
 * browser-direct to S3, never through this backend, so no Authorization header is attached here.
 */
export async function uploadFileToS3(
  uploadUrl: string,
  uploadFields: Record<string, string>,
  file: File,
): Promise<void> {
  // The demo's mock API (CLAUDE.md §0): files never leave the browser, only their names and sizes.
  if (uploadUrl.startsWith("mock://")) return;
  const formData = new FormData();
  for (const [key, value] of Object.entries(uploadFields)) {
    formData.append(key, value);
  }
  // The actual file blob must be the final field, per the S3 presigned-POST convention.
  formData.append("file", file);

  const response = await fetch(uploadUrl, { method: "POST", body: formData });
  if (!response.ok) {
    throw new ApiError(
      response.status,
      `Upload to S3 failed for "${file.name}" (status ${response.status}).`,
    );
  }
}

/** The document library (2026-11-17): every uploaded file's name, from every feature. Mock API only. */
export function listLibraryDocuments(): Promise<LibraryDocumentListResponse> {
  return apiFetch<LibraryDocumentListResponse>("/documents");
}
