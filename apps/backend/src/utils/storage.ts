import { Request } from "express";
import crypto from "crypto";
import path from "path";
import { env } from "../config/env";

export const ALLOWED_RECEIPT_MIME_TYPES = ["image/jpeg", "image/png", "application/pdf"] as const;
export const ALLOWED_VIDEO_MIME_TYPES = ["video/mp4", "video/webm"] as const;
export const ALLOWED_ATTACHMENT_MIME_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
] as const;
export const ALLOWED_SUPPORT_ATTACHMENT_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
] as const;

export type ReceiptMimeType = (typeof ALLOWED_RECEIPT_MIME_TYPES)[number];
export type VideoMimeType = (typeof ALLOWED_VIDEO_MIME_TYPES)[number];
export type AttachmentMimeType = (typeof ALLOWED_ATTACHMENT_MIME_TYPES)[number];
export type SupportAttachmentMimeType = (typeof ALLOWED_SUPPORT_ATTACHMENT_MIME_TYPES)[number];

// Local-mock storage may only ever be active in an explicitly declared
// development/test environment. A production box with NODE_ENV unset must not
// silently expose the unauthenticated local-direct-upload surface (~2GB of
// arbitrary file writes) or the /uploads static directory.
const isExplicitDevOrTest = process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test";

export const isDevMockStorage = isExplicitDevOrTest && 
  (!process.env.AWS_ACCESS_KEY_ID || process.env.AWS_ACCESS_KEY_ID === "minioadmin" || process.env.AWS_ENDPOINT?.includes("localhost:9000"));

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

const SUPPORT_ATTACHMENT_EXTENSIONS: Record<SupportAttachmentMimeType, string[]> = {
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  "image/webp": ["webp"],
  "image/gif": ["gif"],
  "application/pdf": ["pdf"],
};

const MIME_BY_EXT: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  mp4: "video/mp4",
  webm: "video/webm",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
};

export const normalizeMimeType = (fileName: string, fileType: string): string => {
  const ext = getExtension(fileName);
  if (!fileType || fileType === "application/octet-stream" || fileType === "binary/octet-stream" || fileType === "application/x-pdf") {
    if (ext && MIME_BY_EXT[ext]) {
      return MIME_BY_EXT[ext];
    }
  }
  return fileType;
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

export const isValidSupportAttachmentUpload = (
  fileName: string,
  fileType: string,
): { valid: true } | { valid: false; error: string } => {
  if (!ALLOWED_SUPPORT_ATTACHMENT_MIME_TYPES.includes(fileType as SupportAttachmentMimeType)) {
    return { valid: false, error: "نوع الملف غير مدعوم. المسموح به فقط صور (JPG, PNG, WEBP, GIF) أو ملفات PDF." };
  }

  const ext = getExtension(fileName);
  if (!ext || !SUPPORT_ATTACHMENT_EXTENSIONS[fileType as SupportAttachmentMimeType].includes(ext)) {
    return { valid: false, error: `امتداد الملف لا يتطابق مع نوع الملف المرفوع.` };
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
  if (typeof key !== "string" || key.includes("\0")) return false;
  const normalized = path.posix.normalize(key.replace(/\\/g, "/"));
  if (normalized.includes("..") || normalized.startsWith("/")) return false;
  const prefix = buildTenantObjectPrefix(tenantId, purpose);
  return normalized.startsWith(prefix + "/");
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

export const isValidQuizImageUrl = (
  value: string | null | undefined,
  tenantId: string,
): { valid: true } | { valid: false; error: string } => {
  if (!value) {
    return { valid: true };
  }
  if (isTenantObjectKey(value, tenantId, "quizzes") || isValidHttpUrl(value)) {
    return { valid: true };
  }
  return { valid: false, error: "Quiz question image URL must be a valid external URL or a tenant-owned object key." };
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

export const extractYouTubeVideoId = (url: string | undefined | null): string | null => {
  if (!url || typeof url !== "string") return null;
  const trimmed = url.trim();
  // Handles standard watch?v=, embed/, youtu.be/, shorts/, and raw 11-char video IDs
  const match = trimmed.match(
    /^(?:https?:\/\/)?(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|v\/|shorts\/)|youtu\.be\/|youtube-nocookie\.com\/embed\/)?([\w-]{11})(?:\S+)?$/i
  );
  return match && match[1] ? match[1] : null;
};

export const isYouTubeUrl = (url: string | undefined | null): boolean => {
  return !!extractYouTubeVideoId(url);
};

export const validateVideoUrl = (
  videoUrl: string | undefined,
  tenantId: string,
): { valid: true } | { valid: false; error: string } => {
  if (!videoUrl) {
    return { valid: true }; // empty/null is allowed
  }
  if (isYouTubeUrl(videoUrl)) {
    return { valid: true };
  }
  if (!isTenantObjectKey(videoUrl, tenantId, "courses")) {
    return { valid: false, error: "Video URL must be a valid YouTube link or belong to the current tenant." };
  }
  return { valid: true };
};

export const getUserIdForLog = (req: Request): string | undefined => {
  return req.user?.id;
};

const LOCAL_UPLOAD_MAX_BYTES = 2 * 1024 * 1024 * 1024;

const getLocalUploadSecret = (): string => env.JWT_SECRET;

const signLocalUploadKey = (key: string, maxBytes: number, expires: number): string => {
  const message = `${key}:${maxBytes}:${expires}`;
  return crypto.createHmac("sha256", getLocalUploadSecret()).update(message).digest("base64");
};

export const buildLocalUploadQuery = (objectKey: string, maxBytes: number, expiresInSeconds = 300): string => {
  const expires = Math.floor(Date.now() / 1000) + expiresInSeconds;
  const signature = signLocalUploadKey(objectKey, maxBytes, expires);
  return `key=${encodeURIComponent(objectKey)}&maxBytes=${maxBytes}&expires=${expires}&signature=${encodeURIComponent(signature)}`;
};

const timingSafeCompare = (a: string, b: string): boolean => {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
};

export const verifyLocalUploadQuery = (
  key: string | undefined,
  maxBytesParam: string | undefined,
  expiresParam: string | undefined,
  signatureParam: string | undefined,
): { valid: true } | { valid: false; reason: string } => {
  const maxBytes = Number(maxBytesParam);
  const expires = Number(expiresParam);
  if (!Number.isFinite(maxBytes) || maxBytes <= 0 || maxBytes > LOCAL_UPLOAD_MAX_BYTES) {
    return { valid: false, reason: "Invalid or missing maxBytes parameter." };
  }
  if (!Number.isFinite(expires) || expires < Math.floor(Date.now() / 1000)) {
    return { valid: false, reason: "Upload link has expired or carries an invalid expiry." };
  }
  if (typeof signatureParam !== "string" || signatureParam.length === 0 || signatureParam.length > 512) {
    return { valid: false, reason: "Missing or malformed signature." };
  }
  const expected = signLocalUploadKey(key ?? "", maxBytes, expires);
  if (!timingSafeCompare(signatureParam, expected)) {
    return { valid: false, reason: "Invalid signature." };
  }
  return { valid: true };
};
