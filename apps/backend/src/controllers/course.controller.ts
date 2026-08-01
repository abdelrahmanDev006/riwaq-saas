import { Request, Response, NextFunction } from "express";
import { prisma, Prisma } from "@riwaq/database";
import { getParam, getPagination, getTenantId, isNonEmptyString, isWithinMaxLength, LENGTH_LIMITS, paginationMeta } from "../utils/request";
import { getPlanLimits } from "../config/plans";
import { isValidThumbnailUrl, validateVideoUrl } from "../utils/storage";
import { audit } from "../utils/audit";

type LessonWithoutVideoUrl = Omit<Prisma.LessonGetPayload<{}>, "videoUrl">;

type ModuleWithPublicLessons = Omit<Prisma.ModuleGetPayload<{}>, "lessons"> & {
  lessons: LessonWithoutVideoUrl[];
};

type CourseWithPublicModules = Omit<Prisma.CourseGetPayload<{}>, "modules" | "tenantId"> & {
  modules: ModuleWithPublicLessons[];
};

const stripPrivateLessonFields = (course: Prisma.CourseGetPayload<{ include: { modules: { include: { lessons: true } } } }>): CourseWithPublicModules => {
  const { tenantId: _tenantId, ...rest } = course;
  const modules: ModuleWithPublicLessons[] = rest.modules.map((moduleItem) => {
    const { lessons, ...moduleRest } = moduleItem as any;
    return {
      ...moduleRest,
      lessons: lessons.map(({ videoUrl: _videoUrl, ...lesson }: any) => lesson),
    };
  });

  return {
    ...rest,
    modules,
  };
};

const courseListSelect = {
  id: true,
  title: true,
  description: true,
  thumbnailUrl: true,
  price: true,
  isPublished: true,
  createdAt: true,
  updatedAt: true,
  modules: {
    orderBy: { order: "asc" as const },
    select: {
      id: true,
      title: true,
      order: true,
      _count: { select: { lessons: true } },
    },
  },
};

export const createCourse = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { title, description, price, thumbnailUrl } = req.body;
    const tenantId = getTenantId(req);
    const parsedPrice = Number(price);

    if (!tenantId || !isNonEmptyString(title) || !Number.isFinite(parsedPrice) || parsedPrice < 0) {
      res.status(400).json({ error: "Course title and a valid non-negative price are required" });
      return;
    }

    if (!isWithinMaxLength(title, LENGTH_LIMITS.title) || (description !== undefined && isNonEmptyString(description) && !isWithinMaxLength(description, LENGTH_LIMITS.description))) {
      res.status(400).json({ error: "Input exceeds the maximum allowed length." });
      return;
    }

    const [tenant, existingCoursesCount] = await Promise.all([
      prisma.tenant.findUnique({ where: { id: tenantId }, select: { plan: true } }),
      prisma.course.count({ where: { tenantId } }),
    ]);

    if (!tenant) {
      res.status(404).json({ error: "Tenant not found" });
      return;
    }

    const limits = getPlanLimits(tenant.plan);
    if (existingCoursesCount >= limits.maxCourses) {
      res.status(403).json({
        error: `لقد وصلت للحد الأقصى لعدد الكورسات المسموح بها في باقتك الحالية (${tenant.plan}: ${limits.maxCourses} كورس). يرجى ترقية الباقة لإنشاء المزيد من الكورسات.`,
        limitReached: true,
        currentPlan: tenant.plan,
        maxCourses: limits.maxCourses,
      });
      return;
    }

    const course = await prisma.course.create({
      data: {
        title: title.trim(),
        description: isNonEmptyString(description) ? description.trim() : null,
        price: parsedPrice,
        thumbnailUrl: isNonEmptyString(thumbnailUrl) ? thumbnailUrl.trim() : null,
        tenantId,
      },
    });

    audit("COURSE_CREATE", { req, actorId: req.user?.id, actorRole: req.user?.role, tenantId }, {
      courseId: course.id,
      title: course.title,
    });

    res.status(201).json({ message: "Course created successfully", course });
  } catch (error) {
    next(error);
  }
};

export const getCourses = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tenantId = getTenantId(req);
    if (!tenantId) {
      res.status(403).json({ error: "Tenant context is missing" });
      return;
    }

    const studentView = req.user?.role === "STUDENT";
    const { page, limit, offset } = getPagination(req, 50, 100);

    const [courses, total] = await Promise.all([
      prisma.course.findMany({
        where: {
          tenantId,
          ...(studentView ? { isPublished: true } : {}),
        },
        select: courseListSelect,
        orderBy: { createdAt: "desc" },
        skip: offset,
        take: limit,
      }),
      prisma.course.count({
        where: {
          tenantId,
          ...(studentView ? { isPublished: true } : {}),
        },
      }),
    ]);

    res.json({
      courses,
      meta: paginationMeta(page, limit, total),
    });
  } catch (error) {
    next(error);
  }
};

export const createModule = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const courseId = getParam(req, "courseId");
    const { title, order } = req.body;
    const tenantId = getTenantId(req);

    if (!tenantId || !courseId || !isNonEmptyString(title)) {
      res.status(400).json({ error: "Course id, tenant context, and module title are required" });
      return;
    }

    if (!isWithinMaxLength(title, LENGTH_LIMITS.title)) {
      res.status(400).json({ error: "Input exceeds the maximum allowed length." });
      return;
    }

    const course = await prisma.course.findFirst({ where: { id: courseId, tenantId } });
    if (!course) {
      res.status(404).json({ error: "Course not found or unauthorized" });
      return;
    }

    const newModule = await prisma.module.create({
      data: {
        title: title.trim(),
        order: Number.isInteger(Number(order)) ? Number(order) : 0,
        courseId,
        tenantId,
      },
    });

    res.status(201).json({ message: "Module created", module: newModule });
  } catch (error) {
    next(error);
  }
};

export const createLesson = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const moduleId = getParam(req, "moduleId");
    const { title, description, videoUrl, isFreePreview, order } = req.body;
    const tenantId = getTenantId(req);

    if (!tenantId || !moduleId || !isNonEmptyString(title)) {
      res.status(400).json({ error: "Module id, tenant context, and lesson title are required" });
      return;
    }

    if (!isWithinMaxLength(title, LENGTH_LIMITS.title) || (description !== undefined && isNonEmptyString(description) && !isWithinMaxLength(description, LENGTH_LIMITS.description))) {
      res.status(400).json({ error: "Input exceeds the maximum allowed length." });
      return;
    }

    const moduleItem = await prisma.module.findFirst({ where: { id: moduleId, tenantId } });
    if (!moduleItem) {
      res.status(404).json({ error: "Module not found or unauthorized" });
      return;
    }

    const videoValidation = validateVideoUrl(videoUrl, tenantId);
    if (!videoValidation.valid) {
      res.status(400).json({ error: videoValidation.error });
      return;
    }

    const lesson = await prisma.lesson.create({
      data: {
        title: title.trim(),
        description: isNonEmptyString(description) ? description.trim() : null,
        videoUrl: isNonEmptyString(videoUrl) ? videoUrl.trim() : null,
        isFreePreview: isFreePreview === true,
        order: Number.isInteger(Number(order)) ? Number(order) : 0,
        moduleId,
        tenantId,
      },
    });

    audit("LESSON_CREATE", { req, actorId: req.user?.id, actorRole: req.user?.role, tenantId }, {
      courseId: moduleItem.courseId,
      moduleId,
      lessonId: lesson.id,
    });

    res.status(201).json({ message: "Lesson created", lesson });
  } catch (error) {
    next(error);
  }
};

export const updateCourse = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const courseId = getParam(req, "courseId");
    const { title, description, price, isPublished, thumbnailUrl } = req.body;
    const tenantId = getTenantId(req);

    if (!tenantId || !courseId) {
      res.status(400).json({ error: "Course id and tenant context are required" });
      return;
    }

    if ((title !== undefined && isNonEmptyString(title) && !isWithinMaxLength(title, LENGTH_LIMITS.title)) ||
        (description !== undefined && isNonEmptyString(description) && !isWithinMaxLength(description, LENGTH_LIMITS.description))) {
      res.status(400).json({ error: "Input exceeds the maximum allowed length." });
      return;
    }

    const parsedPrice = price !== undefined ? Number(price) : undefined;
    if (parsedPrice !== undefined && (!Number.isFinite(parsedPrice) || parsedPrice < 0)) {
      res.status(400).json({ error: "Course price must be a valid non-negative number" });
      return;
    }

    if (thumbnailUrl !== undefined) {
      const thumbnailValidation = isValidThumbnailUrl(thumbnailUrl, tenantId);
      if (!thumbnailValidation.valid) {
        res.status(400).json({ error: thumbnailValidation.error });
        return;
      }
    }

    // Atomic update: verify ownership and mutate inside the same transaction
    // to prevent race conditions where a record could change between read and write.
    const updatedCourse = await prisma.$transaction(async (tx) => {
      const existing = await tx.course.findFirst({
        where: { id: courseId, tenantId },
        select: { id: true },
      });
      if (!existing) return null;

      return tx.course.update({
        where: { id: existing.id },
        data: {
          ...(isNonEmptyString(title) && { title: title.trim() }),
          ...(description !== undefined && { description: isNonEmptyString(description) ? description.trim() : null }),
          ...(thumbnailUrl !== undefined && { thumbnailUrl: isNonEmptyString(thumbnailUrl) ? thumbnailUrl.trim() : null }),
          ...(parsedPrice !== undefined && { price: parsedPrice }),
          ...(typeof isPublished === "boolean" && { isPublished }),
        },
      });
    });

    if (!updatedCourse) {
      res.status(404).json({ error: "Course not found" });
      return;
    }

    audit("COURSE_UPDATE", { req, actorId: req.user?.id, actorRole: req.user?.role, tenantId }, {
      courseId: updatedCourse.id,
      titleChanged: isNonEmptyString(title),
      priceChanged: parsedPrice !== undefined,
      publishChanged: typeof isPublished === "boolean",
    });

    res.json({ message: "Course updated", course: updatedCourse });
  } catch (error) {
    next(error);
  }
};

export const deleteCourse = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const courseId = getParam(req, "courseId");
    const tenantId = getTenantId(req);

    if (!tenantId || !courseId) {
      res.status(400).json({ error: "Course id and tenant context are required" });
      return;
    }

    // Use deleteMany so the tenantId is part of the mutation condition itself.
    // This prevents a race condition where the record could change between
    // the read and the delete, and avoids relying on the prior findFirst result.
    const { count } = await prisma.course.deleteMany({
      where: { id: courseId, tenantId },
    });

    if (count === 0) {
      res.status(404).json({ error: "Course not found" });
      return;
    }

    audit("COURSE_DELETE", { req, actorId: req.user?.id, actorRole: req.user?.role, tenantId }, {
      courseId,
    });

    res.json({ message: "Course deleted successfully" });
  } catch (error) {
    next(error);
  }
};

export const getCourseById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const courseId = getParam(req, "courseId");
    const tenantId = getTenantId(req);

    if (!tenantId || !courseId) {
      res.status(400).json({ error: "Course id and tenant context are required" });
      return;
    }

    const studentView = req.user?.role === "STUDENT";
    const course = await prisma.course.findFirst({
      where: {
        id: courseId,
        tenantId,
        ...(studentView ? { isPublished: true } : {}),
      },
      include: {
        modules: {
          orderBy: { order: "asc" },
          include: { lessons: { orderBy: { order: "asc" } } },
        },
      },
    });

    if (!course) {
      res.status(404).json({ error: "Course not found" });
      return;
    }

    res.json({ course: studentView ? stripPrivateLessonFields(course) : course });
  } catch (error) {
    next(error);
  }
};

export const updateModule = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const moduleId = getParam(req, "moduleId");
    const { title, order } = req.body;
    const tenantId = getTenantId(req);

    if (!tenantId || !moduleId) {
      res.status(400).json({ error: "Module id and tenant context are required" });
      return;
    }

    if (title !== undefined && isNonEmptyString(title) && !isWithinMaxLength(title, LENGTH_LIMITS.title)) {
      res.status(400).json({ error: "Input exceeds the maximum allowed length." });
      return;
    }

    // Atomic update that verifies ownership and mutates inside the same transaction.
    const updatedModule = await prisma.$transaction(async (tx) => {
      const existing = await tx.module.findFirst({
        where: { id: moduleId, tenantId },
        select: { id: true },
      });
      if (!existing) return null;

      return tx.module.update({
        where: { id: existing.id },
        data: {
          ...(isNonEmptyString(title) && { title: title.trim() }),
          ...(order !== undefined && Number.isInteger(Number(order)) && { order: Number(order) }),
        },
      });
    });

    if (!updatedModule) {
      res.status(404).json({ error: "Module not found" });
      return;
    }

    res.json({ message: "Module updated", module: updatedModule });
  } catch (error) {
    next(error);
  }
};

export const updateLesson = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const lessonId = getParam(req, "lessonId");
    const { title, description, videoUrl, isFreePreview, order } = req.body;
    const tenantId = getTenantId(req);

    if (!tenantId || !lessonId) {
      res.status(400).json({ error: "Lesson id and tenant context are required" });
      return;
    }

    if ((title !== undefined && isNonEmptyString(title) && !isWithinMaxLength(title, LENGTH_LIMITS.title)) ||
        (description !== undefined && isNonEmptyString(description) && !isWithinMaxLength(description, LENGTH_LIMITS.description))) {
      res.status(400).json({ error: "Input exceeds the maximum allowed length." });
      return;
    }

    if (videoUrl !== undefined) {
      const videoValidation = validateVideoUrl(videoUrl, tenantId);
      if (!videoValidation.valid) {
        res.status(400).json({ error: videoValidation.error });
        return;
      }
    }

    // Atomic update that verifies ownership and mutates inside the same transaction.
    const updatedLesson = await prisma.$transaction(async (tx) => {
      const existing = await tx.lesson.findFirst({
        where: { id: lessonId, tenantId },
        select: { id: true },
      });
      if (!existing) return null;

      return tx.lesson.update({
        where: { id: existing.id },
        data: {
          ...(isNonEmptyString(title) && { title: title.trim() }),
          ...(description !== undefined && { description: isNonEmptyString(description) ? description.trim() : null }),
          ...(videoUrl !== undefined && { videoUrl: isNonEmptyString(videoUrl) ? videoUrl.trim() : null }),
          ...(typeof isFreePreview === "boolean" && { isFreePreview }),
          ...(order !== undefined && Number.isInteger(Number(order)) && { order: Number(order) }),
        },
      });
    });

    if (!updatedLesson) {
      res.status(404).json({ error: "Lesson not found" });
      return;
    }

    audit("LESSON_UPDATE", { req, actorId: req.user?.id, actorRole: req.user?.role, tenantId }, {
      lessonId: updatedLesson.id,
      videoChanged: videoUrl !== undefined,
    });

    res.json({ message: "Lesson updated", lesson: updatedLesson });
  } catch (error) {
    next(error)
  }
};

export const checkEnrollmentStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    const courseId = getParam(req, "courseId");
    const tenantId = getTenantId(req);
    const studentId = req.user?.id;

    if (!studentId || !tenantId || !courseId) {
      res.json({ isEnrolled: false, isSuspended: false });
      return;
    }

    const userRole = req.user?.role;
    if (userRole === "INSTRUCTOR" || userRole === "TENANT_ADMIN" || userRole === "SUPER_ADMIN") {
      res.json({ isEnrolled: true, isSuspended: false, isPending: false });
      return;
    }

    if (userRole !== "STUDENT") {
      res.json({ isEnrolled: false, isSuspended: false });
      return;
    }

    const student = await prisma.user.findFirst({
      where: { id: studentId, tenantId },
      select: { isSuspended: true },
    });

    if (student?.isSuspended) {
      res.json({ isEnrolled: false, isSuspended: true });
      return;
    }

    const enrollment = await prisma.enrollment.findFirst({
      where: {
        studentId,
        courseId,
        tenantId,
        status: "ACTIVE",
      },
    });

    if (enrollment) {
      res.json({ isEnrolled: true, isSuspended: false, isPending: false });
      return;
    }

    const pendingReceipt = await prisma.paymentReceipt.findFirst({
      where: {
        studentId,
        courseId,
        tenantId,
        status: "PENDING",
      },
    });

    res.json({ isEnrolled: false, isSuspended: false, isPending: !!pendingReceipt });
  } catch {
    res.json({ isEnrolled: false, isSuspended: false, isPending: false });
  }
};

export const submitCourseReview = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const courseId = getParam(req, "courseId");
    const tenantId = getTenantId(req);
    const studentId = req.user?.id;
    const rating = Number(req.body.rating);
    const comment = isNonEmptyString(req.body.comment) ? req.body.comment.trim() : "";

    if (!tenantId || !studentId || !courseId || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      res.status(400).json({ error: "Valid course, tenant context, and rating between 1 and 5 are required" });
      return;
    }

    if (comment.length > LENGTH_LIMITS.comment) {
      res.status(400).json({ error: "Comment exceeds the maximum allowed length." });
      return;
    }

    const [student, course, enrollment] = await Promise.all([
      prisma.user.findFirst({
        where: { id: studentId, tenantId, role: "STUDENT", isSuspended: false },
        select: { firstName: true, lastName: true },
      }),
      prisma.course.findFirst({ where: { id: courseId, tenantId, isPublished: true }, select: { id: true } }),
      prisma.enrollment.findFirst({ where: { studentId, courseId, tenantId, status: "ACTIVE" }, select: { id: true } }),
    ]);

    if (!student || !course || !enrollment) {
      res.status(403).json({ error: "Only enrolled active students can review this course" });
      return;
    }

    const studentName = `${student.firstName} ${student.lastName}`.trim() || "طالب أكاديمي";
    const review = await prisma.courseReview.upsert({
      where: {
        studentId_courseId: {
          studentId,
          courseId,
        },
      },
      update: {
        rating,
        comment,
        studentName,
      },
      create: {
        rating,
        comment,
        studentName,
        studentId,
        courseId,
        tenantId,
      },
    });

    audit("REVIEW_SUBMIT", { req, actorId: studentId, actorRole: req.user?.role, tenantId }, {
      courseId,
      reviewId: review.id,
      rating,
    });

    res.json({ message: "Review saved successfully", review });
  } catch (error) {
    next(error);
  }
};

export const getTenantReviews = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tenantId = getTenantId(req);
    if (!tenantId) {
      res.status(403).json({ error: "Missing tenant context" });
      return;
    }

    const { page, limit, offset } = getPagination(req, 50, 100);

    const [reviews, total] = await Promise.all([
      prisma.courseReview.findMany({
        where: { tenantId },
        include: {
          student: { select: { id: true, firstName: true, lastName: true, email: true, isSuspended: true } },
          course: { select: { id: true, title: true } },
        },
        orderBy: { createdAt: "desc" },
        skip: offset,
        take: limit,
      }),
      prisma.courseReview.count({ where: { tenantId } }),
    ]);

    const formattedReviews = reviews.map((rev) => ({
      id: rev.id,
      rating: rev.rating,
      comment: rev.comment,
      createdAt: rev.createdAt,
      studentName: rev.studentName || `${rev.student.firstName} ${rev.student.lastName}`.trim() || "طالب أكاديمي",
      isSuspended: rev.student.isSuspended,
      student: rev.student,
      course: rev.course,
    }));

    res.json({ reviews: formattedReviews, meta: paginationMeta(page, limit, total) });
  } catch (error) {
    next(error);
  }
};

export const getCourseReviews = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const courseId = getParam(req, "courseId");
    const tenantId = getTenantId(req);

    if (!tenantId || !courseId) {
      res.status(400).json({ error: "Missing tenant context or course id" });
      return;
    }

    const reviews = await prisma.courseReview.findMany({
      where: { courseId, tenantId },
      orderBy: { createdAt: "desc" },
    });

    const formattedReviews = reviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt,
      studentName: r.studentName || "طالب أكاديمي",
    }));

    const avgRating = reviews.length > 0
      ? Number((reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1))
      : 5.0;

    res.json({ reviews: formattedReviews, totalReviews: reviews.length, avgRating });
  } catch (error) {
    next(error);
  }
};
