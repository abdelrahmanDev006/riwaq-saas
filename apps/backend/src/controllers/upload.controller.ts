import { presignStorageKey } from "../utils/presign";
import { Request, Response, NextFunction } from "express";
import {
  PutObjectCommand,
  CreateMultipartUploadCommand,
  UploadPartCommand,
  CompleteMultipartUploadCommand,
  AbortMultipartUploadCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { prisma } from "@riwaq/database";
import crypto from "crypto";
import { getTenantId, isNonEmptyString } from "../utils/request";
import { s3Client, presignS3Client, S3_BUCKET } from "../config/s3";
import { verifyUploadedObject } from "../utils/uploadVerification";
import {
  isValidFileSize,
  isValidReceiptUpload,
  isValidVideoUpload,
  isValidAttachmentUpload,
  isValidSupportAttachmentUpload,
  normalizeMimeType,
  sanitizeFileName,
  isTenantObjectKey,
  isDevMockStorage,
  buildLocalUploadQuery,
  verifyLocalUploadQuery,
} from "../utils/storage";
import { logger } from "../utils/logger";
import fs from "fs";
import path from "path";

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
    const rawFileName = (req.body?.fileName || req.body?.filename) as string;
    const rawFileType = (req.body?.fileType || req.body?.contentType) as string;
    const rawFileSize = req.body?.fileSize !== undefined ? req.body?.fileSize : req.body?.filesize !== undefined ? req.body?.filesize : req.body?.size;

    if (!isNonEmptyString(rawFileName) || !isNonEmptyString(rawFileType)) {
      res.status(400).json({ error: "fileName and fileType are required." });
      return;
    }

    const fileName = rawFileName;
    const fileType = normalizeMimeType(fileName, rawFileType);
    const validation = isValidReceiptUpload(fileName, fileType);
    if (!validation.valid) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const fileSize = Number(rawFileSize);
    if (!isValidFileSize(fileSize, MAX_RECEIPT_SIZE_BYTES)) {
      res.status(400).json({ error: "Receipt file size is required and must be between 1 byte and 10 MB." });
      return;
    }

    const tenantId = getTenantId(req);
    if (!tenantId || !req.user?.id) {
      res.status(403).json({ error: "Tenant context is missing for storage operation." });
      return;
    }

    const objectKey = `tenants/${tenantId}/receipts/${req.user.id}/${crypto.randomUUID()}-${sanitizeFileName(fileName)}`;
    const command = new PutObjectCommand({
      Bucket: S3_BUCKET,
      Key: objectKey,
      ContentType: fileType,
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
      uploadUrl = await getSignedUrl(presignS3Client, command, { expiresIn: 300 });
    }
    res.json({ uploadUrl, key: objectKey });
  } catch (error) {
    logger.error("[S3 Upload Error]:", { error: error instanceof Error ? error.message : String(error) });
    res.status(500).json({ error: "Failed to generate secure upload URL." });
  }
};

export const generateAvatarUploadUrl = async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
  try {
    const rawFileName = (req.body.fileName || req.body.filename) as string | undefined;
    const rawFileType = (req.body.fileType || req.body.contentType) as string | undefined;
    const rawFileSize = req.body.fileSize !== undefined ? Number(req.body.fileSize) : undefined;

    if (!isNonEmptyString(rawFileName) || !isNonEmptyString(rawFileType)) {
      res.status(400).json({ error: "fileName and fileType are required." });
      return;
    }

    if (!ALLOWED_AVATAR_MIME_TYPES.includes(rawFileType as (typeof ALLOWED_AVATAR_MIME_TYPES)[number])) {
      res.status(400).json({ error: "Invalid image type. Only JPG, PNG, and WEBP are allowed." });
      return;
    }

    if (rawFileSize !== undefined && !isValidFileSize(rawFileSize, MAX_AVATAR_SIZE_BYTES)) {
      res.status(400).json({ error: "Avatar file size must be between 1 byte and 5 MB." });
      return;
    }

    const tenantId = req.tenant?.id || req.user?.tenantId;
    const userId = req.user?.id || "unknown";
    const objectKey = tenantId
      ? `tenants/${tenantId}/avatars/${userId}/${crypto.randomUUID()}-${sanitizeFileName(rawFileName)}`
      : `platform/avatars/${userId}/${crypto.randomUUID()}-${sanitizeFileName(rawFileName)}`;

    const command = new PutObjectCommand({
      Bucket: S3_BUCKET,
      Key: objectKey,
      ContentType: rawFileType,
      Metadata: {
        ...(tenantId ? { tenantId } : {}),
        uploadedBy: userId,
        purpose: "profile-avatar",
      },
    });

    let uploadUrl: string;
    if (isDevMockStorage) {
      uploadUrl = `http://localhost:4000/api/v1/uploads/local-direct-upload?${buildLocalUploadQuery(objectKey, MAX_AVATAR_SIZE_BYTES)}`;
    } else {
      uploadUrl = await getSignedUrl(presignS3Client, command, { expiresIn: 300 });
    }
    res.json({ uploadUrl, key: objectKey });
  } catch (error) {
    logger.error("[S3 Avatar Upload Error]:", { error: error instanceof Error ? error.message : String(error) });
    res.status(500).json({ error: "Failed to generate secure avatar upload URL." });
  }
};

export const generateThumbnailUploadUrl = async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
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
      res.status(400).json({ error: "Thumbnail file size is required and must be between 1 byte and 5 MB." });
      return;
    }

    const tenantId = getTenantId(req);
    if (!tenantId) {
      res.status(403).json({ error: "Tenant context is missing for storage operation." });
      return;
    }

    const userId = req.user?.id || "unknown";
    const objectKey = `tenants/${tenantId}/thumbnails/${crypto.randomUUID()}-${sanitizeFileName(fileName)}`;
    const command = new PutObjectCommand({
      Bucket: S3_BUCKET,
      Key: objectKey,
      ContentType: fileType,
      Metadata: {
        tenantId,
        uploadedBy: userId,
        purpose: "course-thumbnail",
      },
    });

    let uploadUrl: string;
    if (isDevMockStorage) {
      uploadUrl = `http://localhost:4000/api/v1/uploads/local-direct-upload?${buildLocalUploadQuery(objectKey, MAX_AVATAR_SIZE_BYTES)}`;
    } else {
      uploadUrl = await getSignedUrl(presignS3Client, command, { expiresIn: 300 });
    }
    res.json({ uploadUrl, key: objectKey });
  } catch (error) {
    logger.error("[S3 Thumbnail Upload Error]:", { error: error instanceof Error ? error.message : String(error) });
    res.status(500).json({ error: "Failed to generate secure thumbnail upload URL." });
  }
};

export const generateQuizImageUploadUrl = async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
  try {
    const { fileName, fileType, fileSize } = req.body as PresignedUrlRequest;

    if (!isNonEmptyString(fileName) || !isNonEmptyString(fileType)) {
      res.status(400).json({ error: "fileName and fileType are required." });
      return;
    }

    if (!ALLOWED_AVATAR_MIME_TYPES.includes(fileType as (typeof ALLOWED_AVATAR_MIME_TYPES)[number])) {
      res.status(400).json({ error: "نوع الصورة غير مدعوم. المسموح به فقط JPG, PNG, WEBP." });
      return;
    }

    if (!isValidFileSize(fileSize, MAX_AVATAR_SIZE_BYTES)) {
      res.status(400).json({ error: "حجم الصورة يجب أن يكون بين 1 بايت و 5 ميجابايت." });
      return;
    }

    const tenantId = getTenantId(req);
    if (!tenantId) {
      res.status(403).json({ error: "Tenant context is missing for storage operation." });
      return;
    }

    const userId = req.user?.id || "unknown";
    const objectKey = `tenants/${tenantId}/quizzes/${crypto.randomUUID()}-${sanitizeFileName(fileName)}`;
    const command = new PutObjectCommand({
      Bucket: S3_BUCKET,
      Key: objectKey,
      ContentType: fileType,
      Metadata: {
        tenantId,
        uploadedBy: userId,
        purpose: "quiz-question-image",
      },
    });

    let uploadUrl: string;
    if (isDevMockStorage) {
      uploadUrl = `http://localhost:4000/api/v1/uploads/local-direct-upload?${buildLocalUploadQuery(objectKey, MAX_AVATAR_SIZE_BYTES)}`;
    } else {
      uploadUrl = await getSignedUrl(presignS3Client, command, { expiresIn: 300 });
    }
    res.setHeader("Cache-Control", "private, no-store");
    res.json({ uploadUrl, key: objectKey, imageReadUrl: await presignStorageKey(objectKey, 900) });
  } catch (error) {
    logger.error("[S3 Quiz Image Upload Error]:", { error: error instanceof Error ? error.message : String(error) });
    res.status(500).json({ error: "Failed to generate secure quiz image upload URL." });
  }
};

export const generateVideoUploadUrl = async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
  try {
    const { courseId, fileName, fileType: rawFileType, fileSize } = req.body;

    if (!isNonEmptyString(courseId) || !isNonEmptyString(fileName) || !isNonEmptyString(rawFileType)) {
      res.status(400).json({ error: "courseId, fileName, and fileType are required." });
      return;
    }

    const fileType = normalizeMimeType(fileName, rawFileType);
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
      where: { id: courseId, tenantId, deletedAt: null },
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
      uploadUrl = await getSignedUrl(presignS3Client, command, { expiresIn: 900 });
    }

    res.json({ uploadUrl, key: objectKey });
  } catch (error) {
    logger.error("[S3 Video Upload Error]:", { error: error instanceof Error ? error.message : String(error) });
    res.status(500).json({ error: "Failed to generate video upload URL." });
  }
};

export const generateAttachmentUploadUrl = async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
  try {
    const { lessonId, fileName, fileType: rawFileType, fileSize } = req.body;

    if (!isNonEmptyString(fileName) || !isNonEmptyString(rawFileType)) {
      res.status(400).json({ error: "fileName and fileType are required." });
      return;
    }

    const fileType = normalizeMimeType(fileName, rawFileType);

    // Case 1: Lesson attachment (when lessonId is provided)
    if (isNonEmptyString(lessonId)) {
      // SEC: Only staff with manage_courses permission can upload lesson attachments
      const role = req.user?.role;
      if (role === "STUDENT") {
        res.status(403).json({ error: "ليس لديك صلاحية رفع مرفقات الدروس." });
        return;
      }
      if (role === "INSTRUCTOR") {
        const perms: string[] = (req.user as any)?.permissions ?? [];
        if (!perms.includes("manage_courses")) {
          res.status(403).json({ error: "ليس لديك صلاحية رفع مرفقات الدروس." });
          return;
        }
      }
      const validation = isValidAttachmentUpload(fileName, fileType);
      if (!validation.valid) {
        res.status(400).json({ error: validation.error });
        return;
      }

      if (!isValidFileSize(fileSize, 50 * 1024 * 1024)) {
        res.status(400).json({ error: "Attachment file size must be between 1 byte and 50 MB." });
        return;
      }

      const tenantId = req.tenant?.id || req.user?.tenantId;
      if (!tenantId) {
        res.status(403).json({ error: "Tenant context is missing." });
        return;
      }

      const lesson = await prisma.lesson.findFirst({
        where: { id: lessonId, tenantId, deletedAt: null },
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
        Metadata: {
          tenantId,
          lessonId,
          uploadedBy: req.user?.id || "unknown",
          purpose: "lesson-attachment",
        },
      });

      let uploadUrl: string;
      if (isDevMockStorage) {
        uploadUrl = `http://localhost:4000/api/v1/uploads/local-direct-upload?${buildLocalUploadQuery(objectKey, 50 * 1024 * 1024, 900)}`;
      } else {
        uploadUrl = await getSignedUrl(presignS3Client, command, { expiresIn: 900 });
      }

      res.json({ uploadUrl, key: objectKey });
      return;
    }

    // Case 2: Support Ticket Attachment / Screenshot (when lessonId is omitted)
    const supportValidation = isValidSupportAttachmentUpload(fileName, fileType);
    if (!supportValidation.valid) {
      res.status(400).json({ error: supportValidation.error });
      return;
    }

    if (!isValidFileSize(fileSize, 15 * 1024 * 1024)) {
      res.status(400).json({ error: "حجم الملف يجب ألا يتجاوز 15 ميجابايت." });
      return;
    }

    const userId = req.user?.id || "unknown";
    const tenantId = req.tenant?.id || req.user?.tenantId;
    const objectKey = tenantId
      ? `tenants/${tenantId}/support/${userId}/${crypto.randomUUID()}-${sanitizeFileName(fileName)}`
      : `platform/support/${userId}/${crypto.randomUUID()}-${sanitizeFileName(fileName)}`;

    const command = new PutObjectCommand({
      Bucket: S3_BUCKET,
      Key: objectKey,
      ContentType: fileType,
      Metadata: {
        ...(tenantId ? { tenantId } : {}),
        uploadedBy: userId,
        purpose: "support-attachment",
      },
    });

    let uploadUrl: string;
    if (isDevMockStorage) {
      uploadUrl = `http://localhost:4000/api/v1/uploads/local-direct-upload?${buildLocalUploadQuery(objectKey, 15 * 1024 * 1024, 900)}`;
    } else {
      uploadUrl = await getSignedUrl(presignS3Client, command, { expiresIn: 900 });
    }

    res.json({ uploadUrl, key: objectKey });
  } catch (error) {
    logger.error("[S3 Attachment Upload Error]:", { error: error instanceof Error ? error.message : String(error) });
    res.status(500).json({ error: "Failed to generate attachment upload URL." });
  }
};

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

  // Prevent directory traversal but allow subdirectories under tenants/ and platform/
  if (!key || key.includes("..") || key.startsWith("/") || key.includes("\\") || (!key.startsWith("tenants/") && !key.startsWith("platform/"))) {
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

export const initiateMultipartUpload = async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
  try {
    const { courseId, fileName, fileType: rawFileType, fileSize } = req.body;

    if (!isNonEmptyString(courseId) || !isNonEmptyString(fileName) || !isNonEmptyString(rawFileType)) {
      res.status(400).json({ error: "courseId, fileName, and fileType are required." });
      return;
    }

    const fileType = normalizeMimeType(fileName, rawFileType);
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
      where: { id: courseId, tenantId, deletedAt: null },
      select: { id: true, tenantId: true },
    });
    if (!course) {
      res.status(404).json({ error: "Course not found or unauthorized access attempt." });
      return;
    }

    const objectKey = `tenants/${tenantId}/courses/${courseId}/lessons/${crypto.randomUUID()}-${sanitizeFileName(fileName)}`;

    const createCmd = new CreateMultipartUploadCommand({
      Bucket: S3_BUCKET,
      Key: objectKey,
      ContentType: fileType,
      Metadata: {
        tenantId,
        courseId,
        uploadedBy: req.user?.id || "unknown",
        purpose: "lesson-video",
      },
    });

    const createRes = await s3Client.send(createCmd);
    if (!createRes.UploadId) {
      res.status(500).json({ error: "Failed to initiate multipart upload session." });
      return;
    }

    res.json({
      uploadId: createRes.UploadId,
      key: objectKey,
    });
  } catch (error) {
    logger.error("[S3 Multipart Initiate Error]:", { error: error instanceof Error ? error.message : String(error) });
    res.status(500).json({ error: "Failed to initiate video upload session." });
  }
};

export const presignMultipartParts = async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
  try {
    const { key, uploadId, partsCount } = req.body;

    if (!isNonEmptyString(key) || !isNonEmptyString(uploadId) || typeof partsCount !== "number") {
      res.status(400).json({ error: "key, uploadId, and partsCount (number) are required." });
      return;
    }

    const count = Math.floor(partsCount);
    if (count < 1 || count > 1000) {
      res.status(400).json({ error: "partsCount must be between 1 and 1000." });
      return;
    }

    const tenantId = getTenantId(req);
    if (!tenantId || !isTenantObjectKey(key, tenantId, "courses")) {
      res.status(403).json({ error: "Unauthorized access to object key." });
      return;
    }

    const parts = await Promise.all(
      Array.from({ length: count }, (_, i) => i + 1).map(async (partNumber) => {
        const cmd = new UploadPartCommand({
          Bucket: S3_BUCKET,
          Key: key,
          UploadId: uploadId,
          PartNumber: partNumber,
        });
        const uploadUrl = await getSignedUrl(presignS3Client, cmd, { expiresIn: 7200 });
        return { partNumber, uploadUrl };
      })
    );

    res.json({ parts });
  } catch (error) {
    logger.error("[S3 Multipart Presign Parts Error]:", { error: error instanceof Error ? error.message : String(error) });
    res.status(500).json({ error: "Failed to generate part upload URLs." });
  }
};

export const completeMultipartUpload = async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
  try {
    const { key, uploadId, parts } = req.body;

    if (!isNonEmptyString(key) || !isNonEmptyString(uploadId) || !Array.isArray(parts) || parts.length === 0) {
      res.status(400).json({ error: "key, uploadId, and parts array are required." });
      return;
    }

    const tenantId = getTenantId(req);
    if (!tenantId || !isTenantObjectKey(key, tenantId, "courses")) {
      res.status(403).json({ error: "Unauthorized access to object key." });
      return;
    }

    const sortedParts = [...parts]
      .map((p: any) => ({
        PartNumber: Number(p.PartNumber || p.partNumber),
        ETag: String(p.ETag || p.etag).replace(/^"|"$/g, ""),
      }))
      .filter((p) => Number.isInteger(p.PartNumber) && p.PartNumber > 0 && p.ETag)
      .sort((a, b) => a.PartNumber - b.PartNumber);

    const completeCmd = new CompleteMultipartUploadCommand({
      Bucket: S3_BUCKET,
      Key: key,
      UploadId: uploadId,
      MultipartUpload: {
        Parts: sortedParts.map((p) => ({
          PartNumber: p.PartNumber,
          ETag: `"${p.ETag}"`,
        })),
      },
    });

    await s3Client.send(completeCmd);

    // The presigned parts cannot bound the total size; verify the assembled
    // object before telling the client the video is ready.
    const objectCheck = await verifyUploadedObject(key, {
      maxBytes: MAX_VIDEO_SIZE_BYTES,
      allowedContentTypes: ["video/*"],
    });
    if (!objectCheck.ok) {
      try {
        await s3Client.send(new DeleteObjectCommand({ Bucket: S3_BUCKET, Key: key }));
      } catch (cleanupError) {
        logger.error("[S3 Multipart Complete] Failed to clean up invalid object", {
          error: cleanupError instanceof Error ? cleanupError.message : String(cleanupError),
        });
      }
      res.status(400).json({ error: objectCheck.error });
      return;
    }

    res.json({
      message: "Multipart upload completed successfully.",
      key,
    });
  } catch (error) {
    logger.error("[S3 Multipart Complete Error]:", { error: error instanceof Error ? error.message : String(error) });
    res.status(500).json({ error: "Failed to finalize video upload." });
  }
};

export const abortMultipartUpload = async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
  try {
    const { key, uploadId } = req.body;

    if (!isNonEmptyString(key) || !isNonEmptyString(uploadId)) {
      res.status(400).json({ error: "key and uploadId are required." });
      return;
    }

    const tenantId = getTenantId(req);
    if (!tenantId || !isTenantObjectKey(key, tenantId, "courses")) {
      res.status(403).json({ error: "Unauthorized access to object key." });
      return;
    }

    const abortCmd = new AbortMultipartUploadCommand({
      Bucket: S3_BUCKET,
      Key: key,
      UploadId: uploadId,
    });

    await s3Client.send(abortCmd);
    res.json({ message: "Multipart upload aborted successfully." });
  } catch (error) {
    logger.error("[S3 Multipart Abort Error]:", { error: error instanceof Error ? error.message : String(error) });
    res.status(500).json({ error: "Failed to abort upload session." });
  }
};


