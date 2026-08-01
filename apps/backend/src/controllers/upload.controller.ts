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
} from "../utils/storage";

const MAX_RECEIPT_SIZE_BYTES = 10 * 1024 * 1024;
const MAX_VIDEO_SIZE_BYTES = 2 * 1024 * 1024 * 1024;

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

    const isDevMockStorage = process.env.NODE_ENV !== "production" && (!process.env.AWS_ACCESS_KEY_ID || process.env.AWS_ACCESS_KEY_ID === "minioadmin" || process.env.AWS_ENDPOINT?.includes("localhost:9000"));
    let uploadUrl: string;
    if (isDevMockStorage) {
      uploadUrl = `http://localhost:4000/api/uploads/local-direct-upload?key=${encodeURIComponent(objectKey)}`;
    } else {
      uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 300 });
    }
    res.json({ uploadUrl, key: objectKey });
  } catch (error) {
    console.error("[S3 Upload Error]:", error);
    res.status(500).json({ error: "Failed to generate secure upload URL." });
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

    const isDevMockStorage = process.env.NODE_ENV !== "production" && (!process.env.AWS_ACCESS_KEY_ID || process.env.AWS_ACCESS_KEY_ID === "minioadmin" || process.env.AWS_ENDPOINT?.includes("localhost:9000"));
    let uploadUrl: string;
    if (isDevMockStorage) {
      uploadUrl = `http://localhost:4000/api/uploads/local-direct-upload?key=${encodeURIComponent(objectKey)}`;
    } else {
      uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 900 });
    }

    res.json({ uploadUrl, key: objectKey });
  } catch (error) {
    console.error("[S3 Video Upload Error]:", error);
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

    const isDevMockStorage = process.env.NODE_ENV !== "production" && (!process.env.AWS_ACCESS_KEY_ID || process.env.AWS_ACCESS_KEY_ID === "minioadmin" || process.env.AWS_ENDPOINT?.includes("localhost:9000"));
    let uploadUrl: string;
    if (isDevMockStorage) {
      uploadUrl = `http://localhost:4000/api/uploads/local-direct-upload?key=${encodeURIComponent(objectKey)}`;
    } else {
      uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 900 });
    }

    res.json({ uploadUrl, key: objectKey });
  } catch (error) {
    console.error("[S3 Attachment Upload Error]:", error);
    res.status(500).json({ error: "Failed to generate attachment upload URL." });
  }
};

import fs from "fs";
import path from "path";

export const handleLocalDirectUpload = async (req: Request, res: Response): Promise<void> => {
  try {
    const key = req.query.key as string;
    if (!key || typeof key !== "string") {
      res.status(400).json({ error: "Missing upload key parameter." });
      return;
    }

    const filePath = path.join(process.cwd(), "uploads", key);
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const writeStream = fs.createWriteStream(filePath);
    req.pipe(writeStream);

    writeStream.on("finish", () => {
      res.status(200).json({ message: "File uploaded successfully locally", key });
    });

    writeStream.on("error", (err) => {
      console.error("[Local Write Error]:", err);
      res.status(500).json({ error: "Failed to write file locally." });
    });
  } catch (err) {
    console.error("[Local Upload Error]:", err);
    res.status(500).json({ error: "Local upload failed." });
  }
};


