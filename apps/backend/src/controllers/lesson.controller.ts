import { Request, Response, NextFunction } from "express";
import { PrismaClient } from "@riwaq/database";
import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getParam, getTenantId } from "../utils/request";

const prisma = new PrismaClient();
const s3 = new S3Client({
  region: process.env.AWS_REGION || "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || "minioadmin",
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || "minioadmin",
  },
  endpoint: process.env.AWS_ENDPOINT || "http://localhost:9000",
  forcePathStyle: true,
});

export const getLessonStreamUrl = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const lessonId = getParam(req, "lessonId");
    const tenantId = getTenantId(req);
    const userId = req.user?.id;
    const userRole = req.user?.role;

    if (!lessonId || !tenantId || !userId || !userRole) {
      res.status(403).json({ error: "Missing authentication or tenant context." });
      return;
    }

    if (userRole === "STUDENT") {
      const studentUser = await prisma.user.findFirst({
        where: { id: userId, tenantId, role: "STUDENT" },
        select: { isSuspended: true },
      });

      if (!studentUser || studentUser.isSuspended) {
        res.status(403).json({
          error: "حسابك موقوف مؤقتاً. يرجى التواصل مع إدارة الأكاديمية أو الدعم الفني لإعادة تفعيل الحساب.",
          isSuspended: true,
        });
        return;
      }
    }

    const lesson = await prisma.lesson.findFirst({
      where: { id: lessonId, tenantId },
      select: {
        id: true,
        videoUrl: true,
        isFreePreview: true,
        moduleId: true,
      },
    });

    if (!lesson || !lesson.videoUrl) {
      res.status(404).json({ error: "Lesson not found or no video content available." });
      return;
    }

    const moduleItem = await prisma.module.findFirst({
      where: { id: lesson.moduleId, tenantId },
      select: { courseId: true },
    });

    if (!moduleItem) {
      res.status(404).json({ error: "Lesson course hierarchy is invalid." });
      return;
    }

    let isAuthorized = lesson.isFreePreview || userRole === "TENANT_ADMIN" || userRole === "INSTRUCTOR" || userRole === "SUPER_ADMIN";

    if (!isAuthorized) {
      const enrollment = await prisma.enrollment.findFirst({
        where: {
          studentId: userId,
          courseId: moduleItem.courseId,
          tenantId,
          status: "ACTIVE",
        },
      });
      isAuthorized = !!enrollment;
    }

    if (!isAuthorized) {
      res.status(403).json({ error: "Access Denied. You do not have an active enrollment for this course." });
      return;
    }

    if (lesson.videoUrl.startsWith("http://") || lesson.videoUrl.startsWith("https://")) {
      if (process.env.ALLOW_EXTERNAL_VIDEO_URLS === "true") {
        res.json({ streamUrl: lesson.videoUrl });
        return;
      }

      res.status(403).json({ error: "External video URLs are disabled." });
      return;
    }

    const command = new GetObjectCommand({
      Bucket: process.env.AWS_S3_BUCKET || "riwaq-storage-bucket",
      Key: lesson.videoUrl,
    });

    const streamUrl = await getSignedUrl(s3, command, { expiresIn: 3600 });
    res.json({ streamUrl });
  } catch (error) {
    console.error("[S3 Stream URL Error]:", error);
    next(error);
  }
};
