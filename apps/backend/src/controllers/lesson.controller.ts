import { Request, Response, NextFunction } from "express";
import { prisma } from "@riwaq/database";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getParam, getTenantId, isNonEmptyString, isWithinMaxLength } from "../utils/request";
import { env } from "../config/env";
import { getPlanLimits } from "../config/plans";
import { s3Client, presignS3Client, S3_BUCKET } from "../config/s3";
import { isValidHttpUrl, validateVideoUrl, isDevMockStorage, isTenantObjectKey, isYouTubeUrl } from "../utils/storage";
import { verifyUploadedObject } from "../utils/uploadVerification";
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

    const lesson = await prisma.lesson.findFirst({
      where: { id: lessonId, tenantId, deletedAt: null },
      select: {
        id: true,
        title: true,
        videoUrl: true,
        isFreePreview: true,
        price: true,
        isAvailableIndividually: true,
        moduleId: true,
        module: {
          select: {
            courseId: true,
            course: { select: { price: true, deletedAt: true, requireQuizToUnlockNextLesson: true } },
          },
        },
      },
    });

    if (!lesson || !lesson.videoUrl || !lesson.module) {
      res.status(404).json({ error: "Lesson not found or no video content available." });
      return;
    }

    // Soft-deleted courses must stop streaming immediately.
    if (lesson.module.course?.deletedAt) {
      res.status(404).json({ error: "Lesson not found or no video content available." });
      return;
    }

    // SEC: Cross-tenant isolation for authenticated users.
    // If logged in, verify the user belongs to this tenant before granting
    // any staff/admin privileges. Cross-tenant users are treated as guests.
    const userTenantId = req.user?.tenantId;
    const isCrossTenant = userId && userTenantId && userTenantId !== tenantId;
    const effectiveRole = isCrossTenant ? undefined : userRole;
    const effectiveUserId = isCrossTenant ? undefined : userId;

    // Check user suspension if logged in AND belongs to this tenant
    if (effectiveUserId) {
      const studentUser = await prisma.user.findFirst({
        where: { id: effectiveUserId, tenantId },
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
      if (!effectiveUserId || !effectiveRole) {
        res.status(403).json({
          error: "Access Denied. You do not have an active enrollment for this course or lesson.",
          code: "ENROLLMENT_REQUIRED",
          isAvailableIndividually: lesson.isAvailableIndividually,
          lessonPrice: lesson.price ? Number(lesson.price) : null,
          coursePrice: lesson.module.course?.price ? Number(lesson.module.course.price) : null,
          courseId: lesson.module.courseId,
          lessonTitle: lesson.title,
        });
        return;
      }

      if (effectiveRole === "STUDENT") {
        const enrollment = await prisma.enrollment.findFirst({
          where: {
            studentId: effectiveUserId,
            courseId: lesson.module.courseId,
            tenantId,
            status: "ACTIVE",
          },
        });

        if (!enrollment) {
          const lessonEnrollment = await prisma.lessonEnrollment.findFirst({
            where: {
              studentId: effectiveUserId,
              lessonId,
              tenantId,
              status: "ACTIVE",
            },
          });

          if (!lessonEnrollment) {
            res.status(403).json({
              error: "Access Denied. You do not have an active enrollment for this course or lesson.",
              code: "ENROLLMENT_REQUIRED",
              isAvailableIndividually: lesson.isAvailableIndividually,
              lessonPrice: lesson.price ? Number(lesson.price) : null,
              coursePrice: lesson.module.course?.price ? Number(lesson.module.course.price) : null,
              courseId: lesson.module.courseId,
              lessonTitle: lesson.title,
            });
            return;
          }
        }
      } else if (!["TENANT_ADMIN", "INSTRUCTOR", "SUPER_ADMIN"].includes(effectiveRole)) {
        res.status(403).json({ error: "Access Denied. You do not have an active enrollment for this course." });
        return;
      }
    }

    // Sequential and lesson quiz enforcement: when enabled, students must complete required quizzes
    const isStaff = Boolean(effectiveRole && ["TENANT_ADMIN", "INSTRUCTOR", "SUPER_ADMIN"].includes(effectiveRole));
    if (lesson.module.course?.requireQuizToUnlockNextLesson && !isStaff) {
      if (!effectiveUserId) {
        res.status(403).json({
          error: "يجب تسجيل الدخول وحل اختبار الدرس لتتمكن من متابعة هذا المحتوى.",
          code: "AUTH_REQUIRED",
        });
        return;
      }

      const allModules = await prisma.module.findMany({
        where: { courseId: lesson.module.courseId, deletedAt: null },
        orderBy: [{ order: "asc" }, { createdAt: "asc" }],
        include: {
          lessons: {
            where: { deletedAt: null },
            orderBy: [{ order: "asc" }, { createdAt: "asc" }],
            include: {
              quiz: {
                select: { id: true, title: true, deletedAt: true },
              },
            },
          },
        },
      });

      const flatLessons = allModules.flatMap((m) => m.lessons);
      const currentIndex = flatLessons.findIndex((l) => l.id === lessonId);

      // Check if student has full course enrollment or only single lesson enrollment
      const courseEnrollment = await prisma.enrollment.findFirst({
        where: { studentId: effectiveUserId, courseId: lesson.module.courseId, tenantId, status: "ACTIVE" },
        select: { id: true },
      });

      // 1. If enrolled in the course and navigating past the first lesson, check previous lessons
      if (courseEnrollment && currentIndex > 0) {
        for (let i = 0; i < currentIndex; i++) {
          const prevLesson = flatLessons[i];
          if (prevLesson.quiz && !prevLesson.quiz.deletedAt) {
            const quizResult = await prisma.quizResult.findFirst({
              where: {
                quizId: prevLesson.quiz.id,
                studentId: effectiveUserId,
              },
              select: { id: true },
            });

            if (!quizResult) {
              res.status(403).json({
                error: `يجب حل اختبار الدرس السابق (${prevLesson.title}) أولاً لتتمكن من متابعة هذا الدرس.`,
                code: "PREVIOUS_QUIZ_REQUIRED",
                requiredLessonId: prevLesson.id,
                requiredLessonTitle: prevLesson.title,
                requiredQuizId: prevLesson.quiz.id,
                requiredQuizTitle: prevLesson.quiz.title,
              });
              return;
            }
          }
        }
      }

      // 2. Check current lesson's quiz! If this lesson has a quiz, it must be solved before streaming
      const currentLessonItem = currentIndex >= 0 ? flatLessons[currentIndex] : null;
      if (currentLessonItem?.quiz && !currentLessonItem.quiz.deletedAt) {
        const currentQuizResult = await prisma.quizResult.findFirst({
          where: {
            quizId: currentLessonItem.quiz.id,
            studentId: effectiveUserId,
          },
          select: { id: true },
        });

        if (!currentQuizResult) {
          res.status(403).json({
            error: `يجب حل اختبار هذا الدرس (${currentLessonItem.title}) أولاً لتتمكن من مشاهدة الفيديو ومتابعة المحتوى.`,
            code: "CURRENT_QUIZ_REQUIRED",
            requiredLessonId: currentLessonItem.id,
            requiredLessonTitle: currentLessonItem.title,
            requiredQuizId: currentLessonItem.quiz.id,
            requiredQuizTitle: currentLessonItem.quiz.title,
          });
          return;
        }
      }
    }

    // YouTube URLs: return streamUrl directly for the secure player wrapper.
    // The plan gate is enforced here as well, otherwise a tenant that
    // downgraded keeps streaming YouTube lessons configured on a higher plan.
    if (isYouTubeUrl(lesson.videoUrl)) {
      const tenant = await prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { plan: true },
      });
      if (!tenant || !getPlanLimits(tenant.plan).allowYouTubeVideos) {
        res.status(403).json({
          error: "فيديوهات يوتيوب غير متاحة في باقة هذه الأكاديمية الحالية (متاحة في باقة ULTRA فقط). يرجى التواصل مع إدارة الأكاديمية.",
        });
        return;
      }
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

    const streamCacheKey = `stream:${effectiveUserId || "guest"}:${lessonId}`;
    const cachedStream = cacheGet<{ streamUrl: string }>(streamCacheKey);
    if (cachedStream) {
      res.json(cachedStream);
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
      streamUrl = await getSignedUrl(presignS3Client, command, { expiresIn: 900 });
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

    if (!isWithinMaxLength(title, 300) || !isWithinMaxLength(fileUrl, 2048)) {
      res.status(400).json({ error: "Input exceeds the maximum allowed length." });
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

    // Verify direct-upload size for tenant-hosted objects (50 MB cap).
    if (!isExternalUrl) {
      const objectCheck = await verifyUploadedObject(trimmedFileUrl, { maxBytes: 50 * 1024 * 1024 });
      if (!objectCheck.ok) {
        res.status(400).json({ error: objectCheck.error });
        return;
      }
    }

    const lesson = await prisma.lesson.findFirst({
      where: { id: lessonId, tenantId, deletedAt: null },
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

    // Best-effort S3 file deletion. Object keys are only ever derived from
    // stored *keys*, never from an external URL — otherwise a crafted URL like
    // https://evil/tenants/<tid>/attachments/x would delete arbitrary objects.
    if (existing.fileUrl) {
      try {
        const isExternalUrl = existing.fileUrl.startsWith("http://") || existing.fileUrl.startsWith("https://");
        const objectKey = isExternalUrl ? null : existing.fileUrl.replace(/^\//, "");

        if (objectKey && isTenantObjectKey(objectKey, tenantId, "attachments")) {
          const { DeleteObjectCommand } = await import("@aws-sdk/client-s3");
          await s3Client.send(new DeleteObjectCommand({ Bucket: S3_BUCKET, Key: objectKey }));
        }
      } catch (s3Err) {
        // Log but don't block the DB deletion — the file may already be gone
        logger.error("[S3 Attachment Delete] Best-effort cleanup failed", {
          error: s3Err instanceof Error ? s3Err.message : String(s3Err),
        });
      }
    }

    const { count } = await prisma.attachment.deleteMany({
      where: { id: attachmentId, tenantId },
    });

    if (count === 0) {
      res.status(404).json({ error: "Attachment not found." });
      return;
    }

    res.json({ message: "Attachment deleted" });
  } catch (error) {
    next(error);
  }
};
