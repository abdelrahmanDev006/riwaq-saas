import { Request, Response, NextFunction } from "express";
import { prisma } from "@riwaq/database";
import { getParam, getTenantId, isNonEmptyString, getPagination, paginationMeta } from "../utils/request";
import { audit } from "../utils/audit";
import { logger } from "../utils/logger";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { s3Client, presignS3Client, S3_BUCKET } from "../config/s3";
import { isDevMockStorage } from "../utils/storage";
import { createNotification, notifyTenantStaff } from "../utils/notification";
import { acceptsNewEnrollments, getTenantSubscriptionHealth } from "../utils/subscriptionHealth";

export const getLessonInteractions = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const lessonId = getParam(req, "lessonId");
    const tenantId = getTenantId(req);
    const userId = req.user?.id;

    if (!lessonId || !tenantId) {
      res.status(400).json({ error: "Lesson ID and tenant context are required." });
      return;
    }

    if (req.user?.role === "STUDENT") {
      const lesson = await prisma.lesson.findFirst({
        where: { id: lessonId, tenantId, deletedAt: null },
        select: {
          moduleId: true,
          isFreePreview: true,
          module: { select: { courseId: true, course: { select: { price: true, deletedAt: true } } } }
        }
      });
      if (!lesson || !lesson.module || lesson.module.course?.deletedAt) {
         res.status(404).json({ error: "Lesson not found." });
         return;
      }
      
      const isCourseFree = Number(lesson.module.course?.price) === 0;

      if (!lesson.isFreePreview && (!isCourseFree || !acceptsNewEnrollments(await getTenantSubscriptionHealth(tenantId)))) {
        const [enrollment, lessonEnrollment] = await Promise.all([
          prisma.enrollment.findFirst({
            where: { studentId: userId!, courseId: lesson.module.courseId, tenantId, status: "ACTIVE" }
          }),
          prisma.lessonEnrollment.findFirst({
            where: { studentId: userId!, lessonId, tenantId, status: "ACTIVE" }
          }),
        ]);
        if (!enrollment && !lessonEnrollment) {
          res.status(403).json({ error: "عذراً، يجب أن تكون مشتركاً في الكورس أو هذا الدرس لمشاهدة المرفقات والتفاعل معه." });
          return;
        }
      }
    }

    // 1. Fetch Comments (paged — latest first)
    const { page, limit, offset } = getPagination(req, 20, 50);
    const [comments, totalComments] = await Promise.all([
      prisma.lessonComment.findMany({
        where: { lessonId, tenantId, isReply: false },
        include: {
          user: { select: { id: true, firstName: true, lastName: true, role: true } },
          replies: {
            include: { user: { select: { id: true, firstName: true, lastName: true, role: true } } },
            orderBy: { createdAt: "asc" },
          },
        },
        orderBy: { createdAt: "desc" },
        skip: offset,
        take: limit,
      }),
      prisma.lessonComment.count({ where: { lessonId, tenantId, isReply: false } }),
    ]);

    // 2. Fetch Likes Count and User Like Status
    const likesCount = await prisma.lessonLike.count({
      where: { lessonId, tenantId }
    });

    let hasLiked = false;
    if (userId) {
      const userLike = await prisma.lessonLike.findFirst({
        where: { lessonId, userId, tenantId }
      });
      hasLiked = !!userLike;
    }

    // 3. Fetch Attachments
    const attachments = await prisma.attachment.findMany({
      where: { lessonId, tenantId },
      orderBy: { createdAt: "asc" }
    });

    // isDevMockStorage is imported
    const presignedAttachments = await Promise.all(
      attachments.map(async (att) => {
        if (att.fileUrl && !att.fileUrl.startsWith("http://") && !att.fileUrl.startsWith("https://")) {
          if (isDevMockStorage) {
             return { ...att, fileUrl: `http://localhost:4000/uploads/${att.fileUrl}` };
          }
          try {
            if (!att.fileUrl.startsWith(`tenants/${tenantId}/`)) {
              throw new Error("Invalid attachment key");
            }
            const command = new GetObjectCommand({
              Bucket: S3_BUCKET,
              Key: att.fileUrl,
            });
            const url = await getSignedUrl(presignS3Client, command, { expiresIn: 3600 });
            return { ...att, fileUrl: url };
          } catch (err) {
            logger.error("Failed to presign attachment URL", { error: err instanceof Error ? err.message : String(err) });
            return att;
          }
        }
        return att;
      })
    );

    res.json({ comments, commentsMeta: paginationMeta(page, limit, totalComments), likesCount, hasLiked, userLiked: hasLiked, attachments: presignedAttachments });
  } catch (error) {
    next(error);
  }
};

/**
 * Enrollment gate for interactive actions (comments, likes). Free-preview
 * lessons are open to any student of the tenant; everything else requires an
 * ACTIVE enrollment in the lesson's course or the individual lesson.
 */
const canStudentInteract = async (
  lessonId: string,
  tenantId: string,
  userId: string,
): Promise<{ allowed: true } | { allowed: false; status: number; error: string }> => {
  const lesson = await prisma.lesson.findFirst({
    where: { id: lessonId, tenantId, deletedAt: null },
    select: {
      isFreePreview: true,
      module: { select: { courseId: true, course: { select: { price: true, deletedAt: true } } } },
    },
  });
  if (!lesson || lesson.module?.course?.deletedAt) {
    return { allowed: false, status: 404, error: "Lesson not found." };
  }
  if (lesson.isFreePreview) return { allowed: true };
  // Free courses (price = 0) are open to any non-suspended student of the
  // tenant — mirror the stream/interactions gates, not just free previews.
  if (Number(lesson.module?.course?.price) === 0 && acceptsNewEnrollments(await getTenantSubscriptionHealth(tenantId))) return { allowed: true };

  const [enrollment, lessonEnrollment] = await Promise.all([
    prisma.enrollment.findFirst({
      where: { studentId: userId, courseId: lesson.module?.courseId ?? "", tenantId, status: "ACTIVE" },
      select: { id: true },
    }),
    prisma.lessonEnrollment.findFirst({
      where: { studentId: userId, lessonId, tenantId, status: "ACTIVE" },
      select: { id: true },
    }),
  ]);
  if (!enrollment && !lessonEnrollment) {
    return { allowed: false, status: 403, error: "عذراً، يجب أن تكون مشتركاً في الكورس أو هذا الدرس للتفاعل معه." };
  }
  return { allowed: true };
};

export const addComment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const lessonId = getParam(req, "lessonId");
    const tenantId = getTenantId(req);
    const userId = req.user?.id;
    const { content, parentId } = req.body;

    if (!lessonId || !tenantId || !userId) {
      res.status(400).json({ error: "Unauthorized or missing context." });
      return;
    }

    if (!isNonEmptyString(content)) {
      res.status(400).json({ error: "Comment content cannot be empty." });
      return;
    }

    if (content.trim().length > 5000) {
      res.status(400).json({ error: "التعليق يتجاوز الحد المسموح (5000 حرف)." });
      return;
    }

    if (req.user?.role === "STUDENT") {
      const gate = await canStudentInteract(lessonId, tenantId, userId);
      if (!gate.allowed) {
        res.status(gate.status).json({ error: gate.error });
        return;
      }
    } else {
      const lessonBelongs = await prisma.lesson.findFirst({
        where: { id: lessonId, tenantId, deletedAt: null },
        select: { id: true },
      });
      if (!lessonBelongs) {
        res.status(404).json({ error: "Lesson not found." });
        return;
      }
    }

    // A reply may only target a top-level comment of the SAME lesson and
    // tenant — otherwise a foreign tenant's thread could be contaminated.
    if (parentId) {
      const parent = await prisma.lessonComment.findFirst({
        where: { id: parentId, tenantId, lessonId, isReply: false },
        select: { id: true },
      });
      if (!parent) {
        res.status(400).json({ error: "Parent comment not found in this lesson." });
        return;
      }
    }

    const comment = await prisma.lessonComment.create({
      data: {
        content: content.trim(),
        isReply: !!parentId,
        parentId: parentId || null,
        lessonId,
        userId,
        tenantId
      },
      include: {
        user: { select: { id: true, firstName: true, lastName: true, role: true } }
      }
    });

    audit("LESSON_COMMENT_ADD", { req, actorId: userId, actorRole: req.user?.role, tenantId }, {
      lessonId,
      commentId: comment.id,
      isReply: !!parentId
    });

    // Fire-and-forget notification dispatch
    (async () => {
      try {
        const lesson = await prisma.lesson.findUnique({
          where: { id: lessonId },
          select: { title: true, module: { select: { courseId: true } } },
        });
        const courseId = lesson?.module?.courseId;
        const lessonLink = courseId ? `/courses/${courseId}/lessons/${lessonId}` : undefined;
        const authorName = comment.user ? `${comment.user.firstName} ${comment.user.lastName}`.trim() : "مستخدم";

        if (parentId) {
          // If this is a reply, notify the parent comment owner (if different person)
          const parentComment = await prisma.lessonComment.findUnique({
            where: { id: parentId },
            select: { userId: true },
          });

          if (parentComment && parentComment.userId !== userId) {
            await createNotification({
              userId: parentComment.userId,
              tenantId,
              type: "COMMENT_REPLY",
              title: "رد جديد على تعليقك",
              message: `قام ${authorName} بالرد على استفسارك في درس "${lesson?.title || "الدرس"}".`,
              link: lessonLink,
            });
          }
        } else if (req.user?.role === "STUDENT") {
          // If this is a new student question, notify teacher/staff
          await notifyTenantStaff(tenantId, {
            type: "NEW_COMMENT",
            title: "سؤال جديد من طالب",
            message: `أضاف الطالب ${authorName} استفساراً جديداً على درس "${lesson?.title || "الدرس"}".`,
            link: lessonLink,
          });
        }
      } catch (notifErr) {
        logger.error("Failed to send comment notification", { error: String(notifErr) });
      }
    })().catch(() => {});

    res.status(201).json({ message: "Comment added", comment });
  } catch (error) {
    next(error);
  }
};

export const deleteComment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const commentId = getParam(req, "commentId");
    const tenantId = getTenantId(req);
    const userId = req.user?.id;
    const userRole = req.user?.role;

    if (!commentId || !tenantId || !userId) {
      res.status(400).json({ error: "Unauthorized or missing context." });
      return;
    }

    const existing = await prisma.lessonComment.findFirst({
      where: { id: commentId, tenantId }
    });

    if (!existing) {
      res.status(404).json({ error: "Comment not found." });
      return;
    }

    // Only comment author or Instructors/Admins can delete
    const isOwner = existing.userId === userId;
    const isAdmin = userRole === "TENANT_ADMIN" || userRole === "INSTRUCTOR" || userRole === "SUPER_ADMIN";

    if (!isOwner && !isAdmin) {
      res.status(403).json({ error: "You don't have permission to delete this comment." });
      return;
    }

    const { count } = await prisma.lessonComment.deleteMany({
      where: { id: commentId, tenantId },
    });

    if (count === 0) {
      res.status(404).json({ error: "Comment not found." });
      return;
    }

    audit("LESSON_COMMENT_DELETE", { req, actorId: userId, actorRole: userRole, tenantId }, {
      lessonId: existing.lessonId,
      commentId
    });

    res.json({ message: "Comment deleted" });
  } catch (error) {
    next(error);
  }
};

export const toggleLike = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const lessonId = getParam(req, "lessonId");
    const tenantId = getTenantId(req);
    const userId = req.user?.id;

    if (!lessonId || !tenantId || !userId) {
      res.status(400).json({ error: "Unauthorized or missing context." });
      return;
    }

    if (req.user?.role === "STUDENT") {
      const gate = await canStudentInteract(lessonId, tenantId, userId);
      if (!gate.allowed) {
        res.status(gate.status).json({ error: gate.error });
        return;
      }
    } else {
      const lessonBelongs = await prisma.lesson.findFirst({
        where: { id: lessonId, tenantId, deletedAt: null },
        select: { id: true },
      });
      if (!lessonBelongs) {
        res.status(404).json({ error: "Lesson not found." });
        return;
      }
    }

    // Atomic toggle: the scoped deleteMany both checks and removes in one step,
    // so concurrent requests cannot both create (unique constraint race).
    const deleted = await prisma.lessonLike.deleteMany({
      where: { lessonId, userId, tenantId },
    });

    if (deleted.count > 0) {
      audit("LESSON_UNLIKE", { req, actorId: userId, tenantId }, { lessonId });
      res.json({ message: "Like removed", hasLiked: false, userLiked: false });
      return;
    }

    try {
      await prisma.lessonLike.create({
        data: {
          lessonId,
          userId,
          tenantId
        }
      });
    } catch (error: any) {
      // A concurrent request created the like first — treat as liked.
      if (error?.code !== "P2002") throw error;
    }

    audit("LESSON_LIKE", { req, actorId: userId, tenantId }, { lessonId });
    res.json({ message: "Like added", hasLiked: true, userLiked: true });
  } catch (error) {
    next(error);
  }
};
