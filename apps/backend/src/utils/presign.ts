import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { presignS3Client, S3_BUCKET } from "../config/s3";
import { isDevMockStorage } from "./storage";
import { logger } from "./logger";

/**
 * Convert a stored object key into a short-lived presigned GET URL so private
 * uploads (receipts, support screenshots) remain private in the bucket and are
 * only readable through the authenticated API response that embeds them.
 *
 * Full URLs are returned untouched, and mock-storage keys map to the local
 * uploads route (development only).
 */
export const presignStorageKey = async (
  key: string | null | undefined,
  expiresInSeconds = 3600
): Promise<string | null> => {
  if (!key) return null;
  if (key.startsWith("http://") || key.startsWith("https://")) return key;
  if (key === "AUTO_APPROVED_COUPON" || key === "PAYMOB_GATEWAY") return key;

  if (isDevMockStorage) {
    return `http://localhost:4000/uploads/${key}`;
  }

  try {
    const command = new GetObjectCommand({ Bucket: S3_BUCKET, Key: key, ResponseCacheControl: "private, no-store" });
    return await getSignedUrl(presignS3Client, command, { expiresIn: expiresInSeconds });
  } catch (error) {
    logger.error("Failed to presign storage key", {
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
};

/** Presign the `receiptImageUrl` field of one record (returns a new object). */
export const withPresignedReceipt = async <T extends { receiptImageUrl?: string | null }>(
  record: T
): Promise<T> => {
  if (!record || record.receiptImageUrl === undefined) return record;
  const signed = await presignStorageKey(record.receiptImageUrl);
  return { ...record, receiptImageUrl: signed ?? record.receiptImageUrl };
};
