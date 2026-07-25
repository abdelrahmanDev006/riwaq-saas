import { Request, Response, NextFunction } from "express";
import { PrismaClient } from "@riwaq/database";
import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const prisma = new PrismaClient();
const s3 = new S3Client({
  region: process.env.AWS_REGION || "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || "dummy-key-id",
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || "dummy-secret",
  },
});

export const getLessonStreamUrl = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { lessonId } = req.params;
    const tenantId = req.tenant?.id;
    const studentId = req.user?.id;
    const userRole = req.user?.role;

    if (!tenantId || !studentId) {
      res.status(403).json({ error: "Critical Error: Missing authentication or tenant context." });
      return;
    }

    // 1. Fetch Lesson with Module hierarchy to resolve Course ID (Strict Tenant Isolation)
    const lesson = await prisma.lesson.findFirst({
      where: { id: lessonId, tenantId },
      include: { module: true }
    });

    if (!lesson || !lesson.videoUrl) {
      res.status(404).json({ error: "Lesson not found or no video content available." });
      return;
    }

    // 2. CRITICAL SECURITY: Verify ACTIVE Enrollment or RBAC Bypass
    let isAuthorized = false;

    // Admins, Instructors, or Free Previews bypass the enrollment check
    if (lesson.isFreePreview || userRole === "TENANT_ADMIN" || userRole === "INSTRUCTOR") {
      isAuthorized = true;
    } else {
      // Students must have an ACTIVE enrollment for the exact course and tenant
      const enrollment = await prisma.enrollment.findFirst({
        where: {
          studentId,
          courseId: lesson.module.courseId,
          tenantId, // Strict Isolation Check
          status: "ACTIVE"
        }
      });
      if (enrollment) isAuthorized = true;
    }

    if (!isAuthorized) {
      res.status(403).json({ error: "Access Denied. You do not have an active enrollment for this course." });
      return;
    }

    // 3. Generate Secure Presigned GET URL (Strict 60 mins expiry)
    const command = new GetObjectCommand({
      Bucket: process.env.AWS_S3_BUCKET || "riwaq-storage-bucket",
      Key: lesson.videoUrl, // The exact isolated S3 key mapped securely in DB
    });

    // 3600 seconds = 60 minutes. Prevents link sharing.
    const streamUrl = await getSignedUrl(s3, command, { expiresIn: 3600 });
    
    res.json({ streamUrl });
  } catch (error) {
    console.error("[S3 Stream URL Error]:", error);
    next(error);
  }
};
