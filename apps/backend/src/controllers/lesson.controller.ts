import { Request, Response, NextFunction } from "express";
import { prisma } from "@riwaq/database";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getParam, getTenantId, isNonEmptyString } from "../utils/request";
import { env } from "../config/env";
import { s3Client, presignS3Client, S3_BUCKET } from "../config/s3";
import { isValidHttpUrl, validateVideoUrl, isDevMockStorage, isTenantObjectKey, isYouTubeUrl } from "../utils/storage";
import { cacheGet, cacheSet } from "../utils/cache";
import { logger } from "../utils/logger";
import { getTenantSubscriptionHealth } from "../utils/subscriptionHealth";

export const getLessonStreamUrl = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const lessonId = getParam(req, "lessonId");
    const tenantId = getTenantId(req);
    const userId = req.user?.id;
    const userRole = req.user?.role;

    if (!lessonId || !tenantId) {
      res.status(400).json({ error: "Missing lesson or tenant context." });
      return;
    }

    const health = await getTenantSubscriptionHealth(tenantId);
    if (health.isFrozen) {
      res.status(403).json({
        error: "خدمة مشاهدة الفيديو متوقفة مؤقتاً للتحديث. يرجى مراجعة إدارة الأكاديمية.",
        code: "ACADEMY_SUBSCRIPTION_EXPIRED",
        isExpired: true,
      });
      return;
    }

    const streamCacheKey = `stream:${userId || "guest"}:${lessonId}`;
    const cachedStream = cacheGet<{ streamUrl: string }>(streamCacheKey);
    if (cachedStream) {
      res.json(cachedStream);
      return;
    }

    const lesson = await prisma.lesson.findFirst({
      where: { id: lessonId, tenantId },
      select: {
        id: true,
        videoUrl: true,
        isFreePreview: true,
        moduleId: true,
        module: {
          select: {
            courseId: true,
            course: { select: { price: true } },
          },
        },
      },
    });

    if (!lesson || !lesson.videoUrl || !lesson.module) {
      res.status(404).json({ error: "Lesson not found or no video content available." });
      return;
    }

    // Check user suspension if logged in
    if (userId) {
      const studentUser = await prisma.user.findFirst({
        where: { id: userId, tenantId },
        select: { isSuspended: true, role: true },
      });

      if (studentUser?.isSuspended) {
        res.status(403).json({
          error: "حسابك موقوف مؤقتاً. يرجى التواصل مع إدارة الأكاديمية أو الدعم الفني لإعادة تفعيل الحساب.",
          isSuspended: true,
        });
        return;
      }
    }

    const isCourseFree = Number(lesson.module.course?.price) === 0;

    // Free preview lessons or free courses (price = 0) are accessible to all non-suspended users
    if (!lesson.isFreePreview && !isCourseFree) {
      if (!userId || !userRole) {
        res.status(403).json({ error: "Access Denied. You do not have an active enrollment for this course." });
        return;
      }

      if (userRole === "STUDENT") {
        const enrollment = await prisma.enrollment.findFirst({
          where: {
            studentId: userId,
            courseId: lesson.module.courseId,
            tenantId,
            status: "ACTIVE",
          },
        });

        if (!enrollment) {
          res.status(403).json({ error: "Access Denied. You do not have an active enrollment for this course." });
          return;
        }
      } else if (!["TENANT_ADMIN", "INSTRUCTOR", "SUPER_ADMIN"].includes(userRole)) {
        res.status(403).json({ error: "Access Denied. You do not have an active enrollment for this course." });
        return;
      }
    }

    // YouTube URLs: return streamUrl directly for the secure player wrapper
    if (isYouTubeUrl(lesson.videoUrl)) {
      res.json({ streamUrl: lesson.videoUrl, isYouTube: true });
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

    // isDevMockStorage is imported
    let streamUrl: string;

    if (isDevMockStorage) {
      streamUrl = `http://localhost:4000/uploads/${lesson.videoUrl}`;
    } else {
      const command = new GetObjectCommand({
        Bucket: S3_BUCKET,
        Key: lesson.videoUrl,
      });
      streamUrl = await getSignedUrl(presignS3Client, command, { expiresIn: 3600 });
    }

    res.json({ streamUrl });
    cacheSet(streamCacheKey, { streamUrl }, 60_000);
  } catch (error) {
    logger.error("[Stream URL Error]", { error: error instanceof Error ? error.message : String(error) });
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

    // Only tenant-owned attachment keys (or valid external http(s) URLs) may
    // be stored. This prevents both cross-tenant object keys and leaking
    // other purposes' objects (e.g. receipts) into lesson attachments.
    const trimmedFileUrl = fileUrl.trim();
    const isExternalUrl = trimmedFileUrl.startsWith("http://") || trimmedFileUrl.startsWith("https://");
    if (!isExternalUrl && !isTenantObjectKey(trimmedFileUrl, tenantId, "attachments")) {
      res.status(400).json({ error: "Attachment file must be a tenant-owned attachment key or a valid external URL." });
      return;
    }
    if (isExternalUrl && !isValidHttpUrl(trimmedFileUrl)) {
      res.status(400).json({ error: "Invalid attachment URL." });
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
        fileUrl: trimmedFileUrl,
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
