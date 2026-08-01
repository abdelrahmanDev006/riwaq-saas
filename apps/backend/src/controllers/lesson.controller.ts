import { Request, Response, NextFunction } from "express";
import { prisma } from "@riwaq/database";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getParam, getTenantId, isNonEmptyString } from "../utils/request";
import { env } from "../config/env";
import { s3Client, S3_BUCKET } from "../config/s3";
import { isValidHttpUrl, validateVideoUrl } from "../utils/storage";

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

    // External URLs must be explicitly enabled and pass basic URL validation.
    if (lesson.videoUrl.startsWith("http://") || lesson.videoUrl.startsWith("https://")) {
      if (env.ALLOW_EXTERNAL_VIDEO_URLS && isValidHttpUrl(lesson.videoUrl)) {
        res.json({ streamUrl: lesson.videoUrl });
        return;
      }

      res.status(400).json({ error: "External video URLs are disabled or invalid." });
      return;
    }

    // Tenant-scoped S3 key validation: never sign an object that belongs to another tenant.
    const videoValidation = validateVideoUrl(lesson.videoUrl, tenantId);
    if (!videoValidation.valid) {
      res.status(400).json({ error: videoValidation.error });
      return;
    }

    const isDevMockStorage = process.env.NODE_ENV !== "production" && (!process.env.AWS_ACCESS_KEY_ID || process.env.AWS_ACCESS_KEY_ID === "minioadmin" || env.AWS_ENDPOINT?.includes("localhost:9000"));
    let streamUrl: string;

    if (isDevMockStorage) {
      streamUrl = `http://localhost:4000/uploads/${lesson.videoUrl}`;
    } else {
      const command = new GetObjectCommand({
        Bucket: S3_BUCKET,
        Key: lesson.videoUrl,
      });
      streamUrl = await getSignedUrl(s3Client, command, { expiresIn: 3600 });
    }

    res.json({ streamUrl });
  } catch (error) {
    console.error("[Stream URL Error]:", error);
    next(error);
  }
};

export const addAttachment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const lessonId = getParam(req, "lessonId");
    const tenantId = getTenantId(req);
    const { title, fileUrl } = req.body;

    if (!lessonId || !tenantId || !isNonEmptyString(title) || !isNonEmptyString(fileUrl)) {
      res.status(400).json({ error: "Missing required fields for attachment." });
      return;
    }

    const lesson = await prisma.lesson.findFirst({
      where: { id: lessonId, tenantId },
      select: { id: true },
    });

    if (!lesson) {
      res.status(404).json({ error: "Lesson not found." });
      return;
    }

    const attachment = await prisma.attachment.create({
      data: {
        title: title.trim(),
        fileUrl: fileUrl.trim(),
        lessonId,
        tenantId,
      },
    });

    res.status(201).json({ message: "Attachment added", attachment });
  } catch (error) {
    next(error);
  }
};

export const deleteAttachment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const attachmentId = getParam(req, "attachmentId");
    const tenantId = getTenantId(req);

    if (!attachmentId || !tenantId) {
      res.status(400).json({ error: "Missing required fields." });
      return;
    }

    const existing = await prisma.attachment.findFirst({
      where: { id: attachmentId, tenantId },
    });

    if (!existing) {
      res.status(404).json({ error: "Attachment not found." });
      return;
    }

    // TODO: Consider deleting the file from S3 as well here, if needed.

    await prisma.attachment.delete({
      where: { id: attachmentId },
    });

    res.json({ message: "Attachment deleted" });
  } catch (error) {
    next(error);
  }
};
