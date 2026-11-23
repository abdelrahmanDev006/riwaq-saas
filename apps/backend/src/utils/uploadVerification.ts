import path from "path";
import fs from "fs";
import { s3Client, S3_BUCKET } from "../config/s3";
import { ALLOWED_RECEIPT_MIME_TYPES, isDevMockStorage, normalizeMimeType } from "./storage";

export interface UploadedObjectMeta {
  size: number;
  contentType: string | null;
  metadata?: Record<string, string>;
}

async function readUploadedObjectMeta(key: string): Promise<UploadedObjectMeta | null> {
  try {
    if (isDevMockStorage) {
      const stat = await fs.promises.stat(path.join(process.cwd(), "uploads", key));
      const parts = key.split("/");
      const metadata = parts[0] === "tenants" && parts[2] === "receipts" && parts.length === 5
        ? { tenantid: parts[1], uploadedby: parts[3], purpose: "payment-receipt" }
        : undefined;
      return stat.isFile() ? { size: stat.size, contentType: normalizeMimeType(key, ""), metadata } : null;
    }

    const { HeadObjectCommand } = await import("@aws-sdk/client-s3");
    const head = await s3Client.send(new HeadObjectCommand({ Bucket: S3_BUCKET, Key: key }));
    const metadata = Object.fromEntries(Object.entries(head.Metadata ?? {}).map(([name, value]) => [name.toLowerCase(), value]));
    return { size: head.ContentLength ?? 0, contentType: head.ContentType ?? null, metadata };
  } catch (error) {
    const failure = error as { code?: string; name?: string; $metadata?: { httpStatusCode?: number } };
    if (failure.code === "ENOENT" || failure.name === "NotFound" || failure.$metadata?.httpStatusCode === 404) return null;
    throw error;
  }
}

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
  const meta = await readUploadedObjectMeta(key).catch(() => null);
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


type ReceiptOwner = { tenantId: string; userId: string };
type ReceiptVerification = { ok: true } | { ok: false; status: 400 | 503; error: string };

export function verifyReceiptMeta(meta: UploadedObjectMeta | null, owner: ReceiptOwner): ReceiptVerification {
  const type = meta?.contentType?.split(";", 1)[0].trim().toLowerCase();
  if (!meta || !meta.metadata || meta.metadata.tenantid !== owner.tenantId ||
      meta.metadata.uploadedby !== owner.userId || meta.metadata.purpose !== "payment-receipt") {
    return { ok: false, status: 400, error: "تعذّر التحقق من الإيصال. ارفع صورة جديدة من حسابك وحاول مرة تانية." };
  }
  if (meta.size < 1 || meta.size > 10 * 1024 * 1024 || !ALLOWED_RECEIPT_MIME_TYPES.some((allowed) => allowed === type)) {
    return { ok: false, status: 400, error: "ملف الإيصال لازم يكون صورة JPG أو PNG أو PDF بحجم لا يتجاوز 10 ميجابايت." };
  }
  return { ok: true };
}

export async function verifyReceiptUpload(
  key: string,
  owner: ReceiptOwner,
  readMeta = readUploadedObjectMeta,
): Promise<ReceiptVerification> {
  try {
    return verifyReceiptMeta(await readMeta(key), owner);
  } catch {
    return { ok: false, status: 503, error: "تعذّر التحقق من الإيصال مؤقتاً. حاول مرة أخرى." };
  }
}
