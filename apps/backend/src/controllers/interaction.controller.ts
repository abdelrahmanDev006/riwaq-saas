import { Request, Response, NextFunction } from "express";
import { prisma } from "@riwaq/database";
import { getParam, getTenantId, isNonEmptyString } from "../utils/request";
import { audit } from "../utils/audit";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { s3Client, S3_BUCKET } from "../config/s3";

export const getLessonInteractions = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const lessonId = getParam(req, "lessonId");
    const tenantId = getTenantId(req);
    const userId = req.user?.id;

    if (!lessonId || !tenantId) {
      res.status(400).json({ error: "Lesson ID and tenant context are required." });
      return;
    }

    // 1. Fetch Comments
    const comments = await prisma.lessonComment.findMany({
      where: { lessonId, tenantId, isReply: false },
      include: {
        user: { select: { id: true, firstName: true, lastName: true, role: true } },
        replies: {
          include: { user: { select: { id: true, firstName: true, lastName: true, role: true } } },
          orderBy: { createdAt: "asc" }
        }
      },
      orderBy: { createdAt: "desc" }
    });

    // 2. Fetch Likes Count and User Like Status
    const likesCount = await prisma.lessonLike.count({
      where: { lessonId, tenantId }
    });

    let hasLiked = false;
    if (userId) {
      const userLike = await prisma.lessonLike.findUnique({
        where: { lessonId_userId: { lessonId, userId } }
      });
      hasLiked = !!userLike;
    }

    // 3. Fetch Attachments
    const attachments = await prisma.attachment.findMany({
      where: { lessonId, tenantId },
      orderBy: { createdAt: "asc" }
    });

    const isDevMockStorage = process.env.NODE_ENV !== "production" && (!process.env.AWS_ACCESS_KEY_ID || process.env.AWS_ACCESS_KEY_ID === "minioadmin" || process.env.AWS_ENDPOINT?.includes("localhost:9000"));

    const presignedAttachments = await Promise.all(
      attachments.map(async (att) => {
        if (att.fileUrl && !att.fileUrl.startsWith("http://") && !att.fileUrl.startsWith("https://")) {
          if (isDevMockStorage) {
             return { ...att, fileUrl: `http://localhost:4000/uploads/${att.fileUrl}` };
          }
          try {
            const command = new GetObjectCommand({
              Bucket: S3_BUCKET,
              Key: att.fileUrl,
            });
            const url = await getSignedUrl(s3Client, command, { expiresIn: 3600 });
            return { ...att, fileUrl: url };
          } catch (err) {
            console.error("Failed to presign attachment URL", err);
            return att;
          }
        }
        return att;
      })
    );

    res.json({ comments, likesCount, hasLiked, userLiked: hasLiked, attachments: presignedAttachments });
  } catch (error) {
    next(error);
  }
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

    await prisma.lessonComment.delete({
      where: { id: commentId }
    });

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

    const existingLike = await prisma.lessonLike.findUnique({
      where: { lessonId_userId: { lessonId, userId } }
    });

    if (existingLike) {
      await prisma.lessonLike.delete({
        where: { lessonId_userId: { lessonId, userId } }
      });
      res.json({ message: "Like removed", hasLiked: false, userLiked: false });
    } else {
      await prisma.lessonLike.create({
        data: {
          lessonId,
          userId,
          tenantId
        }
      });
      res.json({ message: "Like added", hasLiked: true, userLiked: true });
    }
  } catch (error) {
    next(error);
  }
};
