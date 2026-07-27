import { Request, Response, NextFunction } from "express";
import { PrismaClient } from "@riwaq/database";
import { getParam, getTenantId, isNonEmptyString } from "../utils/request";
import { getPlanLimits } from "../config/plans";

const prisma = new PrismaClient();

const stripPrivateLessonFields = (course: any) => ({
  ...course,
  modules: course.modules?.map((moduleItem: any) => ({
    ...moduleItem,
    lessons: moduleItem.lessons?.map(({ videoUrl: _videoUrl, ...lesson }: any) => lesson),
  })),
});

export const createCourse = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { title, description, price, thumbnailUrl } = req.body;
    const tenantId = getTenantId(req);
    const parsedPrice = Number(price);

    if (!tenantId || !isNonEmptyString(title) || !Number.isFinite(parsedPrice) || parsedPrice < 0) {
      res.status(400).json({ error: "Course title and a valid non-negative price are required" });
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
    const courses = await prisma.course.findMany({
      where: {
        tenantId,
        ...(studentView ? { isPublished: true } : {}),
      },
      include: {
        modules: {
          orderBy: { order: "asc" },
          include: { lessons: { orderBy: { order: "asc" } } },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json({ courses: studentView ? courses.map(stripPrivateLessonFields) : courses });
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

    const moduleItem = await prisma.module.findFirst({ where: { id: moduleId, tenantId } });
    if (!moduleItem) {
      res.status(404).json({ error: "Module not found or unauthorized" });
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

    const course = await prisma.course.findFirst({ where: { id: courseId, tenantId } });
    if (!course) {
      res.status(404).json({ error: "Course not found" });
      return;
    }

    const parsedPrice = price !== undefined ? Number(price) : undefined;
    if (parsedPrice !== undefined && (!Number.isFinite(parsedPrice) || parsedPrice < 0)) {
      res.status(400).json({ error: "Course price must be a valid non-negative number" });
      return;
    }

    const updatedCourse = await prisma.course.update({
      where: { id: course.id },
      data: {
        ...(isNonEmptyString(title) && { title: title.trim() }),
        ...(description !== undefined && { description: isNonEmptyString(description) ? description.trim() : null }),
        ...(thumbnailUrl !== undefined && { thumbnailUrl: isNonEmptyString(thumbnailUrl) ? thumbnailUrl.trim() : null }),
        ...(parsedPrice !== undefined && { price: parsedPrice }),
        ...(typeof isPublished === "boolean" && { isPublished }),
      },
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

    const course = await prisma.course.findFirst({ where: { id: courseId, tenantId } });
    if (!course) {
      res.status(404).json({ error: "Course not found" });
      return;
    }

    await prisma.course.delete({ where: { id: course.id } });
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

    const moduleItem = await prisma.module.findFirst({ where: { id: moduleId, tenantId } });
    if (!moduleItem) {
      res.status(404).json({ error: "Module not found" });
      return;
    }

    const updatedModule = await prisma.module.update({
      where: { id: moduleId },
      data: {
        ...(isNonEmptyString(title) && { title: title.trim() }),
        ...(order !== undefined && Number.isInteger(Number(order)) && { order: Number(order) }),
      },
    });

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

    const lessonItem = await prisma.lesson.findFirst({ where: { id: lessonId, tenantId } });
    if (!lessonItem) {
      res.status(404).json({ error: "Lesson not found" });
      return;
    }

    const updatedLesson = await prisma.lesson.update({
      where: { id: lessonId },
      data: {
        ...(isNonEmptyString(title) && { title: title.trim() }),
        ...(description !== undefined && { description: isNonEmptyString(description) ? description.trim() : null }),
        ...(videoUrl !== undefined && { videoUrl: isNonEmptyString(videoUrl) ? videoUrl.trim() : null }),
        ...(typeof isFreePreview === "boolean" && { isFreePreview }),
        ...(order !== undefined && Number.isInteger(Number(order)) && { order: Number(order) }),
      },
    });

    res.json({ message: "Lesson updated", lesson: updatedLesson });
  } catch (error) {
    next(error);
  }
};

export const checkEnrollmentStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    const courseId = getParam(req, "courseId");
    const tenantId = getTenantId(req);
    const studentId = req.user?.id;

    if (!studentId || !tenantId || !courseId || req.user?.role !== "STUDENT") {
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

    res.json({ isEnrolled: !!enrollment, isSuspended: false });
  } catch {
    res.json({ isEnrolled: false, isSuspended: false });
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

    const reviews = await prisma.courseReview.findMany({
      where: { tenantId },
      include: {
        student: { select: { id: true, firstName: true, lastName: true, email: true, isSuspended: true } },
        course: { select: { id: true, title: true } },
      },
      orderBy: { createdAt: "desc" },
    });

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

    res.json({ reviews: formattedReviews });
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
