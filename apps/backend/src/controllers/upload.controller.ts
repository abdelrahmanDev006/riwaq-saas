import { Request, Response, NextFunction } from "express";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import crypto from "crypto";

interface PresignedUrlRequest {
  fileName: string;
  fileType: string;
}

// In production, configure these via secure environment variables
const s3 = new S3Client({
  region: process.env.AWS_REGION || "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || "dummy-key-id",
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || "dummy-secret",
  },
});

export const generateUploadUrl = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { fileName, fileType } = req.body as PresignedUrlRequest;
    
    // 1. Strict Validation
    if (!fileName || !fileType) {
      res.status(400).json({ error: "fileName and fileType are strictly required." });
      return;
    }

    const allowedTypes = ["image/jpeg", "image/png", "application/pdf"];
    if (!allowedTypes.includes(fileType)) {
       res.status(400).json({ error: "Invalid file type. Only JPG, PNG, and PDF are allowed." });
       return;
    }

    // 2. Multi-Tenancy Enforcement
    const tenantId = req.tenant?.id;
    if (!tenantId) {
      res.status(403).json({ error: "Critical Error: Tenant context is missing for storage operation." });
      return;
    }

    // 3. Strict S3 Data Isolation Pattern
    // Enforcing: tenants/{tenantId}/receipts/{uuid}-{filename}
    const safeFileName = fileName.replace(/[^a-zA-Z0-9.-]/g, "_");
    const uniqueId = crypto.randomUUID();
    const objectKey = `tenants/${tenantId}/receipts/${uniqueId}-${safeFileName}`;

    // 4. Generate the Presigned URL
    const command = new PutObjectCommand({
      Bucket: process.env.AWS_S3_BUCKET || "riwaq-storage-bucket",
      Key: objectKey,
      ContentType: fileType,
    });

    // URL strictly expires in 5 minutes (300 seconds) for enhanced security
    const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 300 });

    res.json({
      uploadUrl,
      key: objectKey, // To be submitted during the payment step
    });
  } catch (error) {
    console.error("[S3 Upload Error]:", error);
    res.status(500).json({ error: "Failed to generate secure upload URL." });
  }
};

export const generateVideoUploadUrl = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { courseId, fileName, fileType } = req.body;
    
    if (!courseId || !fileName || !fileType) {
      res.status(400).json({ error: "courseId, fileName, and fileType are strictly required." });
      return;
    }

    const allowedTypes = ["video/mp4", "video/webm"];
    if (!allowedTypes.includes(fileType)) {
       res.status(400).json({ error: "Invalid format. Only MP4 and WebM videos are allowed." });
       return;
    }

    const tenantId = req.tenant?.id;
    if (!tenantId) {
      res.status(403).json({ error: "Tenant context is missing." });
      return;
    }

    // Strict validation: Ensure course belongs to this tenant before granting upload URL
    const { PrismaClient } = await import("@riwaq/database");
    const prisma = new PrismaClient();
    const course = await prisma.course.findFirst({ where: { id: courseId, tenantId } });
    
    if (!course) {
       res.status(404).json({ error: "Course not found or unauthorized access attempt." });
       return;
    }

    const safeFileName = fileName.replace(/[^a-zA-Z0-9.-]/g, "_");
    const uniqueId = crypto.randomUUID();
    
    // ENFORCED RULE: tenants/{tenantId}/courses/{courseId}/lessons/{uuid}.mp4
    const objectKey = `tenants/${tenantId}/courses/${courseId}/lessons/${uniqueId}-${safeFileName}`;

    const command = new PutObjectCommand({
      Bucket: process.env.AWS_S3_BUCKET || "riwaq-storage-bucket",
      Key: objectKey,
      ContentType: fileType,
    });

    // 15 minutes (900s) for heavy video uploads
    const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 900 });

    res.json({ uploadUrl, key: objectKey });
  } catch (error) {
    console.error("[S3 Video Upload Error]:", error);
    res.status(500).json({ error: "Failed to generate video upload URL." });
  }
};
