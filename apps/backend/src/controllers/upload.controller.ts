import { Request, Response, NextFunction } from "express";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { PrismaClient } from "@riwaq/database";
import crypto from "crypto";
import { getTenantId, isNonEmptyString } from "../utils/request";

const prisma = new PrismaClient();
const MAX_RECEIPT_SIZE_BYTES = 10 * 1024 * 1024;
const MAX_VIDEO_SIZE_BYTES = 2 * 1024 * 1024 * 1024;

interface PresignedUrlRequest {
  fileName: string;
  fileType: string;
  fileSize?: number;
}

const s3 = new S3Client({
  region: process.env.AWS_REGION || "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || "minioadmin",
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || "minioadmin",
  },
  endpoint: process.env.AWS_ENDPOINT || "http://localhost:9000",
  forcePathStyle: true,
});

const sanitizeFileName = (fileName: string) => {
  return fileName.trim().replace(/[^a-zA-Z0-9.-]/g, "_").slice(0, 120);
};

const validateDeclaredSize = (fileSize: unknown, maxSize: number): boolean => {
  if (fileSize === undefined) return true;
  return Number.isFinite(Number(fileSize)) && Number(fileSize) > 0 && Number(fileSize) <= maxSize;
};

export const generateUploadUrl = async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
  try {
    const { fileName, fileType, fileSize } = req.body as PresignedUrlRequest;

    if (!isNonEmptyString(fileName) || !isNonEmptyString(fileType)) {
      res.status(400).json({ error: "fileName and fileType are required." });
      return;
    }

    const allowedTypes = ["image/jpeg", "image/png", "application/pdf"];
    if (!allowedTypes.includes(fileType)) {
      res.status(400).json({ error: "Invalid file type. Only JPG, PNG, and PDF are allowed." });
      return;
    }

    if (!validateDeclaredSize(fileSize, MAX_RECEIPT_SIZE_BYTES)) {
      res.status(400).json({ error: "Receipt file is too large." });
      return;
    }

    const tenantId = getTenantId(req);
    if (!tenantId) {
      res.status(403).json({ error: "Tenant context is missing for storage operation." });
      return;
    }

    const objectKey = `tenants/${tenantId}/receipts/${crypto.randomUUID()}-${sanitizeFileName(fileName)}`;
    const command = new PutObjectCommand({
      Bucket: process.env.AWS_S3_BUCKET || "riwaq-storage-bucket",
      Key: objectKey,
      ContentType: fileType,
      Metadata: {
        tenantId,
        uploadedBy: req.user?.id || "unknown",
        purpose: "payment-receipt",
      },
    });

    const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 300 });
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

    const allowedTypes = ["video/mp4", "video/webm"];
    if (!allowedTypes.includes(fileType)) {
      res.status(400).json({ error: "Invalid format. Only MP4 and WebM videos are allowed." });
      return;
    }

    if (!validateDeclaredSize(fileSize, MAX_VIDEO_SIZE_BYTES)) {
      res.status(400).json({ error: "Video file is too large." });
      return;
    }

    const tenantId = getTenantId(req);
    if (!tenantId) {
      res.status(403).json({ error: "Tenant context is missing." });
      return;
    }

    const course = await prisma.course.findFirst({ where: { id: courseId, tenantId }, select: { id: true } });
    if (!course) {
      res.status(404).json({ error: "Course not found or unauthorized access attempt." });
      return;
    }

    const objectKey = `tenants/${tenantId}/courses/${courseId}/lessons/${crypto.randomUUID()}-${sanitizeFileName(fileName)}`;
    const command = new PutObjectCommand({
      Bucket: process.env.AWS_S3_BUCKET || "riwaq-storage-bucket",
      Key: objectKey,
      ContentType: fileType,
      Metadata: {
        tenantId,
        courseId,
        uploadedBy: req.user?.id || "unknown",
        purpose: "lesson-video",
      },
    });

    const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 900 });
    res.json({ uploadUrl, key: objectKey });
  } catch (error) {
    console.error("[S3 Video Upload Error]:", error);
    res.status(500).json({ error: "Failed to generate video upload URL." });
  }
};
