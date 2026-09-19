import { Request, Response, NextFunction } from "express";
import { prisma } from "@riwaq/database";
import { getPagination, getParam, getTenantId, isNonEmptyString, isWithinMaxLength, LENGTH_LIMITS, paginationMeta } from "../utils/request";
import { audit } from "../utils/audit";
import { withPresignedReceipt } from "../utils/presign";
import { cacheDelete } from "../utils/cache";

const safeStudentSelect = {
  id: true,
  studentCode: true,
  email: true,
  firstName: true,
  lastName: true,
  phone: true,
  role: true,
  isSuspended: true,
  createdAt: true,
  updatedAt: true,
} as const;

export const getTenantStudents = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tenantId = getTenantId(req);
    if (!tenantId) {
      res.status(403).json({ error: "Missing tenant context" });
      return;
    }

    const { page, limit, offset } = getPagination(req, 50, 100);
    const q = typeof req.query.q === "string" ? req.query.q.trim() : undefined;
    const where = {
      tenantId,
      role: "STUDENT" as const,
      deletedAt: null,
      NOT: [
        { email: { startsWith: "deleted_" } },
        { lastName: { contains: "(حساب محذوف)" } },
      ],
      ...(q ? {
        OR: [
          { firstName: { contains: q, mode: "insensitive" as const } },
          { lastName: { contains: q, mode: "insensitive" as const } },
          { email: { contains: q, mode: "insensitive" as const } },
          { phone: { contains: q } },
          { studentCode: { contains: q, mode: "insensitive" as const } },
          {
            payments: {
              some: {
                coupon: {
                  code: { contains: q, mode: "insensitive" as const },
                },
              },
            },
          },
        ],
      } : {}),
    };

    const [students, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          ...safeStudentSelect,
          enrollments: {
            select: {
              id: true,
              status: true,
              course: { select: { id: true, title: true } },
            },
          },
          payments: {
            where: {
              OR: [
                { status: "APPROVED", couponId: { not: null } },
                { status: "PENDING" },
              ],
            },
            select: {
              id: true,
              courseId: true,
              amount: true,
              status: true,
              paymentMethod: true,
              createdAt: true,
              course: { select: { id: true, title: true } },
              coupon: {
                select: {
                  id: true,
                  code: true,
                  discountType: true,
                  discountValue: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip: offset,
        take: limit,
      }),
      prisma.user.count({ where }),
    ]);

    res.json({ students, meta: paginationMeta(page, limit, total) });
  } catch (error) {
    next(error);
  }
};

export const getStudentProfile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const studentId = getParam(req, "studentId");
    const tenantId = getTenantId(req);
    if (!studentId || !tenantId) {
      res.status(400).json({ error: "Student id and tenant context are required." });
      return;
    }

    const student = await prisma.user.findFirst({
      where: { id: studentId, tenantId, role: "STUDENT" },
      select: { ...safeStudentSelect, avatarUrl: true, deletedAt: true },
    });
    if (!student) {
      res.status(404).json({ error: "Student not found in this academy." });
      return;
    }

    const canViewPayments =
      req.user?.role === "TENANT_ADMIN" ||
      req.user?.role === "SUPER_ADMIN" ||
      (req.user?.permissions ?? []).includes("manage_payments");

    const [enrollments, receipts, progress, quizResults, comments, likesCount, reviews] = await Promise.all([
      prisma.enrollment.findMany({
        where: { studentId, tenantId },
        include: {
          course: {
            select: {
              id: true,
              title: true,
              thumbnailUrl: true,
              modules: {
                where: { deletedAt: null },
                select: { lessons: { where: { deletedAt: null }, select: { id: true } } },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.paymentReceipt.findMany({
        where: { studentId, tenantId },
        include: {
          course: { select: { id: true, title: true } },
          lesson: { select: { id: true, title: true, price: true } },
          coupon: {
            select: {
              id: true,
              code: true,
              discountType: true,
              discountValue: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.lessonProgress.findMany({
        where: { studentId, tenantId, lesson: { deletedAt: null } },
        include: {
          lesson: { select: { id: true, title: true, order: true, module: { select: { courseId: true } } } },
        },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.quizResult.findMany({
        where: { studentId, tenantId },
        include: { quiz: { select: { title: true, lesson: { select: { title: true } } } } },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.lessonComment.findMany({
        where: { userId: studentId, tenantId },
        include: { lesson: { select: { id: true, title: true } } },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      prisma.lessonLike.count({ where: { userId: studentId, tenantId } }),
      prisma.courseReview.findMany({
        where: { studentId, tenantId },
        include: { course: { select: { id: true, title: true } } },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
    ]);

    type CourseProgress = {
      id: string;
      title: string;
      thumbnailUrl: string | null;
      status: string;
      enrolledAt: Date;
      coupon?: {
        code: string;
        discountType: string;
        discountValue: number;
        isFree: boolean;
      } | null;
      totalLessons: number;
      completedLessons: number;
      watchSeconds: number;
      lastActivityAt: Date | null;
      lessons: {
        id: string;
        title: string;
        watchedSeconds: number;
        completed: boolean;
        completedAt: Date | null;
        lastActivityAt: Date;
        order: number;
      }[];
    };

    const courseMap = new Map<string, CourseProgress>();
    for (const enrollment of enrollments) {
      const totalLessons = enrollment.course.modules.reduce((sum, m) => sum + m.lessons.length, 0);
      const receiptForCourse = receipts.find(
        (r) => r.courseId === enrollment.course.id && r.status === "APPROVED" && r.coupon
      );
      const couponInfo = receiptForCourse?.coupon
        ? {
            code: receiptForCourse.coupon.code,
            discountType: receiptForCourse.coupon.discountType,
            discountValue: Number(receiptForCourse.coupon.discountValue),
            isFree:
              Number(receiptForCourse.amount) === 0 ||
              (receiptForCourse.coupon.discountType === "PERCENTAGE" &&
                Number(receiptForCourse.coupon.discountValue) === 100),
          }
        : null;

      courseMap.set(enrollment.course.id, {
        id: enrollment.course.id,
        title: enrollment.course.title,
        thumbnailUrl: enrollment.course.thumbnailUrl,
        status: enrollment.status,
        enrolledAt: enrollment.createdAt,
        coupon: couponInfo,
        totalLessons,
        completedLessons: 0,
        watchSeconds: 0,
        lastActivityAt: null,
        lessons: [],
      });
    }

    for (const item of progress) {
      const courseId = item.lesson.module?.courseId;
      const entry = courseId ? courseMap.get(courseId) : undefined;
      if (!entry) continue;
      if (item.completed) entry.completedLessons += 1;
      entry.watchSeconds += item.watchedSeconds;
      if (!entry.lastActivityAt || item.updatedAt > entry.lastActivityAt) entry.lastActivityAt = item.updatedAt;
      entry.lessons.push({
        id: item.lesson.id,
        title: item.lesson.title,
        watchedSeconds: item.watchedSeconds,
        completed: item.completed,
        completedAt: item.completedAt,
        lastActivityAt: item.updatedAt,
        order: item.lesson.order,
      });
    }

    const courses = [...courseMap.values()].map((course) => ({
      ...course,
      progressPercent: course.totalLessons > 0 ? Math.round((course.completedLessons / course.totalLessons) * 100) : 0,
      lessons: course.lessons.sort((a, b) => a.order - b.order),
    }));

    const approvedReceipts = receipts.filter((r) => r.status === "APPROVED");
    const totalPaid = approvedReceipts.reduce((sum, r) => sum + Number(r.amount || 0), 0);
    const completedLessons = progress.filter((p) => p.completed).length;
    const totalWatchSeconds = progress.reduce((sum, p) => sum + p.watchedSeconds, 0);
    const quizAverage =
      quizResults.length > 0
        ? Math.round(quizResults.reduce((sum, r) => sum + r.score, 0) / quizResults.length)
        : null;

    const lastActivityAt = [
      ...progress.map((p) => p.updatedAt),
      ...quizResults.map((r) => r.createdAt),
      ...comments.map((c) => c.createdAt),
      student.createdAt,
    ].reduce((latest, d) => (d > latest ? d : latest), student.createdAt);

    // Payment data (amounts, sender numbers, receipt images) is only exposed to
    // staff holding the manage_payments permission.
    const payments = canViewPayments
      ? await Promise.all(receipts.map((receipt) => withPresignedReceipt(receipt)))
      : receipts.map((receipt) => ({
          id: receipt.id,
          courseId: receipt.courseId,
          course: receipt.course,
          lessonId: receipt.lessonId,
          lesson: (receipt as any).lesson,
          coupon: receipt.coupon,
          status: receipt.status,
          createdAt: receipt.createdAt,
          reviewedAt: receipt.reviewedAt,
          receiptImageUrl: null,
          amount: null,
          senderPhone: null,
          referenceNumber: null,
        }));

    res.json({
      canViewPayments,
      profile: {
        student: {
          id: student.id,
          studentCode: student.studentCode,
          firstName: student.firstName,
          lastName: student.lastName,
          email: student.email,
          phone: student.phone,
          avatarUrl: student.avatarUrl,
          isSuspended: student.isSuspended,
          isDeleted: !!student.deletedAt,
          joinedAt: student.createdAt,
        },
        overview: {
          coursesCount: enrollments.length,
          activeCourses: enrollments.filter((e) => e.status === "ACTIVE").length,
          totalPaid: canViewPayments ? totalPaid : null,
          pendingReceipts: receipts.filter((r) => r.status === "PENDING").length,
          approvedReceipts: approvedReceipts.length,
          completedLessons,
          totalWatchSeconds,
          quizAverage,
          quizCount: quizResults.length,
          lastActivityAt,
        },
        courses,
        payments,
        quizzes: quizResults.map((r) => ({
          id: r.id,
          title: r.quiz.title,
          lessonTitle: r.quiz.lesson?.title || null,
          score: r.score,
          passed: r.passed,
          needsGrading: r.needsGrading,
          earnedPoints: r.earnedPoints,
          totalPoints: r.totalPoints,
          createdAt: r.createdAt,
        })),
        interactions: {
          likesCount,
          comments: comments.map((c) => ({
            id: c.id,
            content: c.content,
            isReply: c.isReply,
            lessonTitle: c.lesson?.title || null,
            createdAt: c.createdAt,
          })),
          reviews: reviews.map((r) => ({
            id: r.id,
            rating: r.rating,
            comment: r.comment,
            courseTitle: r.course?.title || null,
            createdAt: r.createdAt,
          })),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const toggleStudentStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const studentId = getParam(req, "studentId");
    const tenantId = getTenantId(req);

    if (!studentId || !tenantId) {
      res.status(400).json({ error: "Student id and tenant context are required" });
      return;
    }

    // Atomic operation: verify ownership and mutate inside the same transaction.
    const result = await prisma.$transaction(async (tx) => {
      const student = await tx.user.findFirst({
        where: { id: studentId, tenantId, role: "STUDENT" },
        select: { id: true, isSuspended: true },
      });
      if (!student) return null;

      const newIsSuspended = !student.isSuspended;

      await tx.user.update({
        where: { id: student.id },
        data: { isSuspended: newIsSuspended },
      });
      await tx.enrollment.updateMany({
        where: { studentId, tenantId },
        data: { status: newIsSuspended ? "SUSPENDED" : "ACTIVE" },
      });

      return { newIsSuspended };
    });

    if (!result) {
      res.status(404).json({ error: "Student not found" });
      return;
    }

    cacheDelete(`user:${studentId}`);

    audit("STUDENT_STATUS_TOGGLE", { req, actorId: req.user?.id, actorRole: req.user?.role, tenantId }, {
      studentId,
      newIsSuspended: result.newIsSuspended,
    });

    res.json({ message: "Student status updated", isSuspended: result.newIsSuspended });
  } catch (error) {
    next(error);
  }
};

export const updateStudent = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const studentId = getParam(req, "studentId");
    const { firstName, lastName, phone } = req.body;
    const tenantId = getTenantId(req);

    if (!studentId || !tenantId) {
      res.status(400).json({ error: "Student id and tenant context are required" });
      return;
    }

    if (
      (firstName !== undefined && isNonEmptyString(firstName) && !isWithinMaxLength(firstName, LENGTH_LIMITS.firstName)) ||
      (lastName !== undefined && isNonEmptyString(lastName) && !isWithinMaxLength(lastName, LENGTH_LIMITS.lastName)) ||
      (phone !== undefined && phone && !isWithinMaxLength(phone, LENGTH_LIMITS.phone))
    ) {
      res.status(400).json({ error: "Input exceeds the maximum allowed length." });
      return;
    }

    // Atomic update that verifies ownership and mutates inside the same transaction.
    const updated = await prisma.$transaction(async (tx) => {
      const student = await tx.user.findFirst({
        where: { id: studentId, tenantId, role: "STUDENT" },
        select: { id: true },
      });
      if (!student) return null;

      return tx.user.update({
        where: { id: student.id },
        data: {
          ...(isNonEmptyString(firstName) && { firstName: firstName.trim() }),
          ...(isNonEmptyString(lastName) && { lastName: lastName.trim() }),
          ...(phone !== undefined && { phone: phone ? phone.trim() : null }),
        },
        select: safeStudentSelect,
      });
    });

    if (!updated) {
      res.status(404).json({ error: "Student not found" });
      return;
    }

    audit("STUDENT_UPDATE", { req, actorId: req.user?.id, actorRole: req.user?.role, tenantId }, {
      studentId: updated.id,
      firstName: updated.firstName,
      lastName: updated.lastName,
    });

    cacheDelete(`user:${studentId}`);

    res.json({ message: "Student updated successfully", student: updated });
  } catch (error) {
    next(error);
  }
};

export const deleteStudent = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const studentId = getParam(req, "studentId");
    const tenantId = getTenantId(req);

    if (!studentId || !tenantId) {
      res.status(400).json({ error: "Student id and tenant context are required" });
      return;
    }

    // Use deleteMany for the user mutation as well so tenantId (and role) are part
    // of the mutation condition itself, preventing a race between read and delete.
    const result = await prisma.$transaction(async (tx) => {
      const student = await tx.user.findFirst({
        where: { id: studentId, tenantId, role: "STUDENT", deletedAt: null },
        select: { id: true },
      });
      if (!student) return null;

      await tx.enrollment.updateMany({
        where: { studentId, tenantId },
        data: { status: "SUSPENDED" },
      });
      // Do not delete payment receipts or reviews to preserve financial and historical data.
      await tx.user.updateMany({
        where: { id: studentId, tenantId, role: "STUDENT" },
        data: { deletedAt: new Date(), isSuspended: true },
      });
      await tx.refreshToken.deleteMany({
        where: { userId: studentId },
      });

      return { deleted: true };
    });

    if (!result) {
      res.status(404).json({ error: "Student not found" });
      return;
    }

    cacheDelete(`user:${studentId}`);

    audit("STUDENT_DELETE", { req, actorId: req.user?.id, actorRole: req.user?.role, tenantId }, {
      studentId,
    });

    res.json({ message: "Student deleted successfully" });
  } catch (error) {
    next(error);
  }
};

export const getMyRequests = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tenantId = getTenantId(req);
    const studentId = req.user?.id;

    if (!tenantId || !studentId) {
      res.status(403).json({ error: "Unauthorized" });
      return;
    }

    const { page, limit, offset } = getPagination(req, 20, 50);

    const [requests, total] = await Promise.all([
      prisma.paymentReceipt.findMany({
        where: {
          tenantId,
          studentId,
        },
        include: {
          course: {
            select: {
              id: true,
              title: true,
              thumbnailUrl: true,
              price: true,
              description: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip: offset,
        take: limit,
      }),
      prisma.paymentReceipt.count({
        where: { tenantId, studentId },
      }),
    ]);

    const presignedRequests = await Promise.all(requests.map((request) => withPresignedReceipt(request)));
    res.json({ requests: presignedRequests, meta: paginationMeta(page, limit, total) });
  } catch (error) {
    next(error);
  }
};
