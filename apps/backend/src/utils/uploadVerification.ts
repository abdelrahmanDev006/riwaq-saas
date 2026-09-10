import path from "path";
import fs from "fs";
import { s3Client, S3_BUCKET } from "../config/s3";
import { isDevMockStorage } from "./storage";

export interface UploadedObjectMeta {
  size: number;
  contentType: string | null;
}

/**
 * Read object metadata (size + content type) after a direct-to-storage upload.
 * Returns null when the object does not exist or storage is unreachable — the
 * caller decides whether absence is acceptable.
 */
export const getUploadedObjectMeta = async (key: string): Promise<UploadedObjectMeta | null> => {
  if (isDevMockStorage) {
    try {
      const filePath = path.join(process.cwd(), "uploads", key);
      const stat = await fs.promises.stat(filePath);
      return { size: stat.size, contentType: null };
    } catch {
      return null;
    }
  }

  try {
    const { HeadObjectCommand } = await import("@aws-sdk/client-s3");
    const head = await s3Client.send(new HeadObjectCommand({ Bucket: S3_BUCKET, Key: key }));
    return { size: head.ContentLength ?? 0, contentType: head.ContentType ?? null };
  } catch {
    return null;
  }
};

/**
 * Defense-in-depth check for presigned direct uploads: the URL itself cannot
 * bound the payload size, so the registered object is inspected before it is
 * trusted (receipt, attachment, support file, video...).
 *
 * Missing objects are allowed: referencing a nonexistent key is harmless, and
 * failing closed here would take down payments during a storage outage.
 */
export const verifyUploadedObject = async (
  key: string,
  options: { maxBytes: number; allowedContentTypes?: readonly string[] }
): Promise<{ ok: true } | { ok: false; error: string }> => {
  const meta = await getUploadedObjectMeta(key);
  if (!meta) return { ok: true };

  if (meta.size > options.maxBytes) {
    return { ok: false, error: "Uploaded file exceeds the allowed size limit." };
  }

  if (options.allowedContentTypes && options.allowedContentTypes.length > 0 && meta.contentType) {
    const normalized = meta.contentType.split(";")[0].trim().toLowerCase();
    const allowed = options.allowedContentTypes.some(
      (type) => normalized === type || (type.endsWith("/*") && normalized.startsWith(type.slice(0, -1)))
    );
    if (!allowed) {
      return { ok: false, error: "Uploaded file type is not allowed." };
    }
  }

  return { ok: true };
};
