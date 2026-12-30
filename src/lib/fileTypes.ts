import type { SupportedContentType } from "@/api/types";

/**
 * Extension -> content type, keyed by lowercase extension without the dot. Browsers are
 * inconsistent about the MIME type they report for several of these (`.rtf`/`.csv`/`.json`/`.xml`
 * often come back blank or as `application/octet-stream`, which isn't in the backend's
 * `SupportedContentType` enum), so the extension is the more reliable signal for picking a value
 * the backend will actually accept.
 */
const EXTENSION_CONTENT_TYPES: Record<string, SupportedContentType> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  csv: "text/csv",
  txt: "text/plain",
  rtf: "application/rtf",
  xml: "text/xml",
  json: "application/json",
  html: "text/html",
  htm: "text/html",
};

const SUPPORTED_CONTENT_TYPES = new Set<string>(Object.values(EXTENSION_CONTENT_TYPES));

function extensionOf(filename: string): string {
  const dot = filename.lastIndexOf(".");
  return dot === -1 ? "" : filename.slice(dot + 1).toLowerCase();
}

/**
 * Resolves the `SupportedContentType` to send for a file, or `null` if there's no value the
 * backend's enum will accept for it. Extension-based lookup is tried first (see above); the
 * browser's own `file.type` is used only as a fallback, and only when it's already an exact
 * match for the enum.
 */
export function resolveSupportedContentType(file: File): SupportedContentType | null {
  const byExtension = EXTENSION_CONTENT_TYPES[extensionOf(file.name)];
  if (byExtension) return byExtension;
  if (SUPPORTED_CONTENT_TYPES.has(file.type)) return file.type as SupportedContentType;
  return null;
}
