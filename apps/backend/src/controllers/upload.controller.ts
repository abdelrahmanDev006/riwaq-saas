import { Request, Response, NextFunction } from "express";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { prisma } from "@riwaq/database";
import crypto from "crypto";
import { getTenantId, isNonEmptyString } from "../utils/request";
import { s3Client, S3_BUCKET } from "../config/s3";
import {
  isValidFileSize,
  isValidReceiptUpload,
  isValidVideoUpload,
  isValidAttachmentUpload,
  sanitizeFileName,
  isDevMockStorage,
  buildLocalUploadQuery,
  verifyLocalUploadQuery,
} from "../utils/storage";
import { logger } from "../utils/logger";

const MAX_RECEIPT_SIZE_BYTES = 10 * 1024 * 1024;
const MAX_VIDEO_SIZE_BYTES = 2 * 1024 * 1024 * 1024;
const MAX_AVATAR_SIZE_BYTES = 5 * 1024 * 1024;

const ALLOWED_AVATAR_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

interface PresignedUrlRequest {
  fileName: string;
  fileType: string;
  fileSize?: number;
}

export const generateUploadUrl = async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
  try {
    const { fileName, fileType, fileSize } = req.body as PresignedUrlRequest;

    if (!isNonEmptyString(fileName) || !isNonEmptyString(fileType)) {
      res.status(400).json({ error: "fileName and fileType are required." });
      return;
    }

    const validation = isValidReceiptUpload(fileName, fileType);
    if (!validation.valid) {
      res.status(400).json({ error: validation.error });
      return;
    }

    if (!isValidFileSize(fileSize, MAX_RECEIPT_SIZE_BYTES)) {
      res.status(400).json({ error: "Receipt file size is required and must be between 1 byte and 10 MB." });
      return;
    }

    const tenantId = getTenantId(req);
    if (!tenantId) {
      res.status(403).json({ error: "Tenant context is missing for storage operation." });
      return;
    }

    const objectKey = `tenants/${tenantId}/receipts/${crypto.randomUUID()}-${sanitizeFileName(fileName)}`;
    const command = new PutObjectCommand({
      Bucket: S3_BUCKET,
      Key: objectKey,
      ContentType: fileType,
      ContentLength: fileSize,
      ContentDisposition: "attachment",
      Metadata: {
        tenantId,
        uploadedBy: req.user?.id || "unknown",
        purpose: "payment-receipt",
      },
    });

    // isDevMockStorage is imported
    let uploadUrl: string;
    if (isDevMockStorage) {
      uploadUrl = `http://localhost:4000/api/v1/uploads/local-direct-upload?${buildLocalUploadQuery(objectKey, MAX_RECEIPT_SIZE_BYTES)}`;
    } else {
      uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 300 });
    }
    res.json({ uploadUrl, key: objectKey });
  } catch (error) {
    logger.error("[S3 Upload Error]:", { error: error instanceof Error ? error.message : String(error) });
    res.status(500).json({ error: "Failed to generate secure upload URL." });
  }
};

export const generateAvatarUploadUrl = async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
  try {
    const { fileName, fileType, fileSize } = req.body as PresignedUrlRequest;

    if (!isNonEmptyString(fileName) || !isNonEmptyString(fileType)) {
      res.status(400).json({ error: "fileName and fileType are required." });
      return;
    }

    if (!ALLOWED_AVATAR_MIME_TYPES.includes(fileType as (typeof ALLOWED_AVATAR_MIME_TYPES)[number])) {
      res.status(400).json({ error: "Invalid image type. Only JPG, PNG, and WEBP are allowed." });
      return;
    }

    if (!isValidFileSize(fileSize, MAX_AVATAR_SIZE_BYTES)) {
      res.status(400).json({ error: "Avatar file size is required and must be between 1 byte and 5 MB." });
      return;
    }

    const tenantId = getTenantId(req);
    if (!tenantId) {
      res.status(403).json({ error: "Tenant context is missing for storage operation." });
      return;
    }

    const userId = req.user?.id || "unknown";
    const objectKey = `tenants/${tenantId}/avatars/${userId}/${crypto.randomUUID()}-${sanitizeFileName(fileName)}`;
    const command = new PutObjectCommand({
      Bucket: S3_BUCKET,
      Key: objectKey,
      ContentType: fileType,
      ContentLength: fileSize,
      ContentDisposition: "inline",
      CacheControl: "public, max-age=31536000, immutable",
      Metadata: {
        tenantId,
        uploadedBy: userId,
        purpose: "profile-avatar",
      },
    });

    let uploadUrl: string;
    if (isDevMockStorage) {
      uploadUrl = `http://localhost:4000/api/v1/uploads/local-direct-upload?${buildLocalUploadQuery(objectKey, MAX_AVATAR_SIZE_BYTES)}`;
    } else {
      uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 300 });
    }
    res.json({ uploadUrl, key: objectKey });
  } catch (error) {
    logger.error("[S3 Avatar Upload Error]:", { error: error instanceof Error ? error.message : String(error) });
    res.status(500).json({ error: "Failed to generate secure avatar upload URL." });
  }
};

export const generateVideoUploadUrl = async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
  try {
    const { courseId, fileName, fileType, fileSize } = req.body;

    if (!isNonEmptyString(courseId) || !isNonEmptyString(fileName) || !isNonEmptyString(fileType)) {
      res.status(400).json({ error: "courseId, fileName, and fileType are required." });
      return;
    }

    const validation = isValidVideoUpload(fileName, fileType);
    if (!validation.valid) {
      res.status(400).json({ error: validation.error });
      return;
    }

    if (!isValidFileSize(fileSize, MAX_VIDEO_SIZE_BYTES)) {
      res.status(400).json({ error: "Video file size is required and must be between 1 byte and 2 GB." });
      return;
    }

    const tenantId = getTenantId(req);
    if (!tenantId) {
      res.status(403).json({ error: "Tenant context is missing." });
      return;
    }

    const course = await prisma.course.findFirst({
      where: { id: courseId, tenantId },
      select: { id: true, tenantId: true },
    });
    if (!course) {
      res.status(404).json({ error: "Course not found or unauthorized access attempt." });
      return;
    }

    const objectKey = `tenants/${tenantId}/courses/${courseId}/lessons/${crypto.randomUUID()}-${sanitizeFileName(fileName)}`;
    const command = new PutObjectCommand({
      Bucket: S3_BUCKET,
      Key: objectKey,
      ContentType: fileType,
      ContentLength: fileSize,
      Metadata: {
        tenantId,
        courseId,
        uploadedBy: req.user?.id || "unknown",
        purpose: "lesson-video",
      },
    });

    // isDevMockStorage is imported
    let uploadUrl: string;
    if (isDevMockStorage) {
      uploadUrl = `http://localhost:4000/api/v1/uploads/local-direct-upload?${buildLocalUploadQuery(objectKey, MAX_VIDEO_SIZE_BYTES, 900)}`;
    } else {
      uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 900 });
    }

    res.json({ uploadUrl, key: objectKey });
  } catch (error) {
    logger.error("[S3 Video Upload Error]:", { error: error instanceof Error ? error.message : String(error) });
    res.status(500).json({ error: "Failed to generate video upload URL." });
  }
};

export const generateAttachmentUploadUrl = async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
  try {
    const { lessonId, fileName, fileType, fileSize } = req.body;

    if (!isNonEmptyString(lessonId) || !isNonEmptyString(fileName) || !isNonEmptyString(fileType)) {
      res.status(400).json({ error: "lessonId, fileName, and fileType are required." });
      return;
    }

    const validation = isValidAttachmentUpload(fileName, fileType);
    if (!validation.valid) {
      res.status(400).json({ error: validation.error });
      return;
    }

    // Attachments should not exceed 50 MB
    if (!isValidFileSize(fileSize, 50 * 1024 * 1024)) {
      res.status(400).json({ error: "Attachment file size must be between 1 byte and 50 MB." });
      return;
    }

    const tenantId = getTenantId(req);
    if (!tenantId) {
      res.status(403).json({ error: "Tenant context is missing." });
      return;
    }

    const lesson = await prisma.lesson.findFirst({
      where: { id: lessonId, tenantId },
      select: { id: true, tenantId: true },
    });
    if (!lesson) {
      res.status(404).json({ error: "Lesson not found or unauthorized access attempt." });
      return;
    }

    const objectKey = `tenants/${tenantId}/attachments/${lessonId}/${crypto.randomUUID()}-${sanitizeFileName(fileName)}`;
    const command = new PutObjectCommand({
      Bucket: S3_BUCKET,
      Key: objectKey,
      ContentType: fileType,
      ContentLength: fileSize,
      ContentDisposition: `attachment; filename="${fileName}"`,
      Metadata: {
        tenantId,
        lessonId,
        uploadedBy: req.user?.id || "unknown",
        purpose: "lesson-attachment",
      },
    });

    // isDevMockStorage is imported
    let uploadUrl: string;
    if (isDevMockStorage) {
      uploadUrl = `http://localhost:4000/api/v1/uploads/local-direct-upload?${buildLocalUploadQuery(objectKey, 50 * 1024 * 1024, 900)}`;
    } else {
      uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 900 });
    }

    res.json({ uploadUrl, key: objectKey });
  } catch (error) {
    logger.error("[S3 Attachment Upload Error]:", { error: error instanceof Error ? error.message : String(error) });
    res.status(500).json({ error: "Failed to generate attachment upload URL." });
  }
};

import fs from "fs";
import path from "path";

export const handleLocalDirectUpload = async (req: Request, res: Response): Promise<void> => {
  if (!isDevMockStorage) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  const key = req.query.key as string | undefined;
  const maxBytesParam = req.query.maxBytes as string | undefined;
  const expiresParam = req.query.expires as string | undefined;
  const signatureParam = req.query.signature as string | undefined;

  const verification = verifyLocalUploadQuery(key, maxBytesParam, expiresParam, signatureParam);
  if (!verification.valid) {
    res.status(401).json({ error: verification.reason });
    return;
  }

  const maxBytes = Number(maxBytesParam);

  // Prevent directory traversal but allow subdirectories
  if (!key || key.includes("..") || key.startsWith("/") || key.includes("\\") || !key.startsWith("tenants/")) {
    res.status(400).json({ error: "Invalid key" });
    return;
  }

  const contentLength = Number(req.headers["content-length"] || 0);
  if (contentLength > 0 && contentLength > maxBytes) {
    res.status(413).json({ error: "File exceeds the allowed size limit." });
    return;
  }

  const filePath = path.join(process.cwd(), "uploads", key);
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  let responded = false;
  let bytesReceived = 0;
  const writeStream = fs.createWriteStream(filePath);

  req.on("data", (chunk: Buffer) => {
    bytesReceived += chunk.length;
    if (bytesReceived > maxBytes) {
      if (!responded) {
        responded = true;
        res.status(413).json({ error: "File exceeds the allowed size limit." });
      }
      writeStream.destroy();
      req.destroy();
    }
  });

  writeStream.on("finish", () => {
    if (responded) return;
    if (contentLength > 0 && bytesReceived !== contentLength) {
      responded = true;
      fs.unlink(filePath, () => undefined);
      res.status(400).json({ error: "Upload aborted or content length mismatch." });
      return;
    }
    responded = true;
    res.status(200).json({ message: "File uploaded successfully locally", key });
  });

  writeStream.on("error", (err) => {
    logger.error("Local upload stream error:", { error: err instanceof Error ? err.message : String(err) });
    if (!responded) {
      responded = true;
      fs.unlink(filePath, () => undefined);
      res.status(500).json({ error: "Failed to write file locally." });
    }
  });

  req.pipe(writeStream);
};


