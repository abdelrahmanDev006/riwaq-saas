import { Request } from "express";

export const ALLOWED_RECEIPT_MIME_TYPES = ["image/jpeg", "image/png", "application/pdf"] as const;
export const ALLOWED_VIDEO_MIME_TYPES = ["video/mp4", "video/webm"] as const;
export const ALLOWED_ATTACHMENT_MIME_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
] as const;

export type ReceiptMimeType = (typeof ALLOWED_RECEIPT_MIME_TYPES)[number];
export type VideoMimeType = (typeof ALLOWED_VIDEO_MIME_TYPES)[number];
export type AttachmentMimeType = (typeof ALLOWED_ATTACHMENT_MIME_TYPES)[number];

const RECEIPT_EXTENSIONS: Record<ReceiptMimeType, string[]> = {
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  "application/pdf": ["pdf"],
};

const VIDEO_EXTENSIONS: Record<VideoMimeType, string[]> = {
  "video/mp4": ["mp4"],
  "video/webm": ["webm"],
};

const ATTACHMENT_EXTENSIONS: Record<AttachmentMimeType, string[]> = {
  "application/pdf": ["pdf"],
  "application/msword": ["doc"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ["docx"],
  "application/vnd.ms-excel": ["xls"],
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ["xlsx"],
};

const getExtension = (fileName: string): string | null => {
  const parts = fileName.split(".");
  if (parts.length < 2) return null;
  return parts.pop()?.toLowerCase() || null;
};

export const isValidReceiptUpload = (
  fileName: string,
  fileType: string,
): { valid: true } | { valid: false; error: string } => {
  if (!ALLOWED_RECEIPT_MIME_TYPES.includes(fileType as ReceiptMimeType)) {
    return { valid: false, error: "Invalid file type. Only JPG, PNG, and PDF are allowed." };
  }

  const ext = getExtension(fileName);
  if (!ext || !RECEIPT_EXTENSIONS[fileType as ReceiptMimeType].includes(ext)) {
    return { valid: false, error: `File extension does not match the declared type ${fileType}.` };
  }

  return { valid: true };
};

export const isValidVideoUpload = (
  fileName: string,
  fileType: string,
): { valid: true } | { valid: false; error: string } => {
  if (!ALLOWED_VIDEO_MIME_TYPES.includes(fileType as VideoMimeType)) {
    return { valid: false, error: "Invalid format. Only MP4 and WebM videos are allowed." };
  }

  const ext = getExtension(fileName);
  if (!ext || !VIDEO_EXTENSIONS[fileType as VideoMimeType].includes(ext)) {
    return { valid: false, error: `File extension does not match the declared type ${fileType}.` };
  }

  return { valid: true };
};

export const isValidAttachmentUpload = (
  fileName: string,
  fileType: string,
): { valid: true } | { valid: false; error: string } => {
  if (!ALLOWED_ATTACHMENT_MIME_TYPES.includes(fileType as AttachmentMimeType)) {
    return { valid: false, error: "Invalid format. Only PDF, Word, and Excel files are allowed." };
  }

  const ext = getExtension(fileName);
  if (!ext || !ATTACHMENT_EXTENSIONS[fileType as AttachmentMimeType].includes(ext)) {
    return { valid: false, error: `File extension does not match the declared type ${fileType}.` };
  }

  return { valid: true };
};

export const sanitizeFileName = (fileName: string) => {
  return fileName.trim().replace(/[^a-zA-Z0-9.-]/g, "_").slice(0, 120);
};

export const buildTenantObjectPrefix = (tenantId: string, purpose: string) => {
  return `tenants/${tenantId}/${purpose}`;
};

export const isTenantObjectKey = (key: string | null | undefined, tenantId: string, purpose: string): boolean => {
  if (!key) return true; // null/empty is allowed (no file)
  const prefix = buildTenantObjectPrefix(tenantId, purpose);
  return key.startsWith(prefix + "/");
};

export const isValidFileSize = (fileSize: unknown, maxBytes: number): boolean => {
  if (fileSize === undefined || fileSize === null) return false;
  const size = Number(fileSize);
  return Number.isFinite(size) && size > 0 && size <= maxBytes;
};

export const isValidHttpUrl = (value: string): boolean => {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};

export const isValidThumbnailUrl = (
  value: string | null | undefined,
  tenantId: string,
): { valid: true } | { valid: false; error: string } => {
  if (!value) {
    return { valid: true };
  }
  if (isTenantObjectKey(value, tenantId, "thumbnails") || isValidHttpUrl(value)) {
    return { valid: true };
  }
  return { valid: false, error: "Thumbnail URL must be a valid external URL or a tenant-owned object key." };
};

export const validateReceiptImageKey = (
  key: string | undefined,
  tenantId: string,
): { valid: true } | { valid: false; error: string } => {
  if (!key) {
    return { valid: false, error: "Receipt image key is required." };
  }
  if (!isTenantObjectKey(key, tenantId, "receipts")) {
    return { valid: false, error: "Invalid receipt object key." };
  }
  return { valid: true };
};

export const validateVideoUrl = (
  videoUrl: string | undefined,
  tenantId: string,
): { valid: true } | { valid: false; error: string } => {
  if (!videoUrl) {
    return { valid: true }; // empty/null is allowed
  }
  if (!isTenantObjectKey(videoUrl, tenantId, "courses")) {
    return { valid: false, error: "Video URL must belong to the current tenant." };
  }
  return { valid: true };
};

export const getUserIdForLog = (req: Request): string | undefined => {
  return req.user?.id;
};
