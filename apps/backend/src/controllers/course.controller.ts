import { cacheDelete } from "../utils/cache";
import { lockContentTenant, hasProtectedAccess, rightsConflict, archivedCourseScope, protectedCourseIds, protectedCourseContent } from "../utils/courseRights";
import { getTenantEntitlements } from "../utils/tenantEntitlements";
import { Request, Response, NextFunction } from "express";
import { prisma, Prisma } from "@riwaq/database";
import { getParam, getPagination, getTenantId, isNonEmptyString, isWithinMaxLength, LENGTH_LIMITS, paginationMeta } from "../utils/request";
import { isValidThumbnailUrl, validateVideoUrl, isYouTubeUrl } from "../utils/storage";
import { audit } from "../utils/audit";
import { logger } from "../utils/logger";
import { acceptsNewEnrollments, getTenantSubscriptionHealth } from "../utils/subscriptionHealth";

type ModuleWithPublicLessons = Omit<Prisma.ModuleGetPayload<{}>, "lessons"> & {
  lessons: (Omit<Prisma.LessonGetPayload<{}>, "videoUrl" | "tenantId"> & {
    quiz?: { id: string; title: string } | null;
  })[];
};

type CourseWithPublicModules = Omit<Prisma.CourseGetPayload<{}>, "modules" | "tenantId"> & {
  modules: ModuleWithPublicLessons[];
};

export const refreshCourseRating = async (
  tx: Prisma.TransactionClient,
  courseId: string,
  tenantId: string,
): Promise<void> => {
  await lockContentTenant(tx, tenantId);
  const agg = await tx.courseReview.aggregate({
    where: { courseId, tenantId },
    _avg: { rating: true },
    _count: { rating: true },
  });

  // Scope the update by tenantId as defense-in-depth: callers must pass a
  // tenant-verified courseId, but this aggregate write must never touch a
  // course of another tenant even if a future caller forgets to verify.
  await tx.course.updateMany({
    where: { id: courseId, tenantId },
    data: {
      ratingAvg: agg._count.rating > 0 ? Math.round((agg._avg.rating ?? 0) * 10) / 10 : 0,
      ratingCount: agg._count.rating,
    },
  });
};

const courseListSelect = {
  id: true,
  title: true,
  description: true,
  thumbnailUrl: true,
  price: true,
  isPublished: true,
  isArchived: true,
  requireQuizToUnlockNextLesson: true,
  createdAt: true,
  updatedAt: true,
  modules: {
    where: { deletedAt: null },
    orderBy: { order: "asc" as const },
    select: {
      id: true,
      title: true,
      order: true,
      _count: { select: { lessons: { where: { deletedAt: null } } } },
    },
  },
};

export const createCourse = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { title, description, price, thumbnailUrl, requireQuizToUnlockNextLesson, metaTitle, metaDescription } = req.body;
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

    if (metaTitle !== undefined && isNonEmptyString(metaTitle) && metaTitle.trim().length > 70) {
      res.status(400).json({ error: "عنوان محركات البحث (SEO Title) يجب ألا يتجاوز 70 حرفاً." });
      return;
    }
    if (metaDescription !== undefined && isNonEmptyString(metaDescription) && metaDescription.trim().length > 200) {
      res.status(400).json({ error: "وصف محركات البحث (SEO Description) يجب ألا يتجاوز 200 حرف." });
      return;
    }

    const thumbnail = isNonEmptyString(thumbnailUrl) ? thumbnailUrl.trim() : null;
    const thumbnailCheck = isValidThumbnailUrl(thumbnail, tenantId);
    if (!thumbnailCheck.valid) {
      res.status(400).json({ error: thumbnailCheck.error });
      return;
    }

    const health = await getTenantSubscriptionHealth(tenantId);
    if (health.isFrozen) {
      res.status(403).json({
        error: "انتهى اشتراك باقتك وانقضت مهلة السماح. يرجى تجديد الاشتراك لتتمكن من إنشاء كورسات جديدة.",
        code: "ACADEMY_SUBSCRIPTION_EXPIRED",
      });
      return;
    }

    const course = await prisma.course.create({
      data: {
        title: title.trim(),
        description: isNonEmptyString(description) ? description.trim() : null,
        price: parsedPrice,
        thumbnailUrl: thumbnail,
        requireQuizToUnlockNextLesson: Boolean(requireQuizToUnlockNextLesson),
        metaTitle: isNonEmptyString(metaTitle) ? metaTitle.trim() : null,
        metaDescription: isNonEmptyString(metaDescription) ? metaDescription.trim() : null,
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
          deletedAt: null,
          ...(studentView ? { OR:[{isPublished:true,isArchived:false},{isArchived:true,OR:[{enrollments:{some:{studentId:req.user!.id,status:"ACTIVE"}}},{modules:{some:{deletedAt:null,OR:[{moduleEnrollments:{some:{studentId:req.user!.id,tenantId,status:"ACTIVE"}}},{lessons:{some:{deletedAt:null,lessonEnrollments:{some:{studentId:req.user!.id,status:"ACTIVE"}}}}}]}}}]}] } : {}),
        },
        select: courseListSelect,
        orderBy: { createdAt: "desc" },
        skip: offset,
        take: limit,
      }),
      prisma.course.count({
        where: {
          tenantId,
          deletedAt: null,
          ...(studentView ? { OR:[{isPublished:true,isArchived:false},{isArchived:true,OR:[{enrollments:{some:{studentId:req.user!.id,status:"ACTIVE"}}},{modules:{some:{deletedAt:null,OR:[{moduleEnrollments:{some:{studentId:req.user!.id,tenantId,status:"ACTIVE"}}},{lessons:{some:{deletedAt:null,lessonEnrollments:{some:{studentId:req.user!.id,status:"ACTIVE"}}}}}]}}}]}] } : {}),
        },
      }),
    ]);

    const protectedIds=studentView ? new Set<string>() : await protectedCourseIds(prisma,tenantId,courses.map(c=>c.id));
    res.json({
      courses: studentView ? courses : courses.map(c=>({...c,hasProtectedAccess:protectedIds.has(c.id)})),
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

    const course = await prisma.course.findFirst({ where: { id: courseId, tenantId, deletedAt: null } });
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

    res.status(201).json({
      message: "Module created",
      module: {
        ...newModule,
        // A new module has no children; only whole-course rights protect it.
        hasProtectedAccess: await hasProtectedAccess(prisma, tenantId, courseId, []),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const createLesson = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const moduleId = getParam(req, "moduleId");
    const { title, description, videoUrl, isFreePreview, order, price, isAvailableIndividually } = req.body;
    const tenantId = getTenantId(req);

    if (!tenantId || !moduleId || !isNonEmptyString(title)) {
      res.status(400).json({ error: "Module id, tenant context, and lesson title are required" });
      return;
    }

    if (!isWithinMaxLength(title, LENGTH_LIMITS.title) || (description !== undefined && isNonEmptyString(description) && !isWithinMaxLength(description, LENGTH_LIMITS.description))) {
      res.status(400).json({ error: "Input exceeds the maximum allowed length." });
      return;
    }

    const health = await getTenantSubscriptionHealth(tenantId);
    if (health.isFrozen) {
      res.status(403).json({
        error: "انتهى اشتراك باقتك وانقضت مهلة السماح. يرجى تجديد الاشتراك لتتمكن من إضافة دروس جديدة.",
        code: "ACADEMY_SUBSCRIPTION_EXPIRED",
      });
      return;
    }

    const moduleItem = await prisma.module.findFirst({ where: { id: moduleId, tenantId, deletedAt: null } });
    if (!moduleItem) {
      res.status(404).json({ error: "Module not found or unauthorized" });
      return;
    }

    const videoValidation = validateVideoUrl(videoUrl, tenantId);
    if (!videoValidation.valid) {
      res.status(400).json({ error: videoValidation.error });
      return;
    }

    if (isNonEmptyString(videoUrl) && isYouTubeUrl(videoUrl.trim())) {
      const tenant = await prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { plan: true },
      });
      if (!tenant || !(await getTenantEntitlements(tenantId)).limits.allowYouTubeVideos) {
        res.status(403).json({
          error: "ميزة تضمين ورفع فيديوهات يوتيوب متاحة فقط في باقة ULTRA. يرجى ترقية باقتك للاستفادة منها.",
          code: "PLAN_UPGRADE_REQUIRED",
        });
        return;
      }
    }

    let parsedPrice: number | null = null;
    if (isAvailableIndividually === true || (price !== undefined && price !== null && Number(price) > 0)) {
      const tenant = await prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { plan: true },
      });
      if (!tenant || !(await getTenantEntitlements(tenantId)).limits.allowPerLessonSales) {
        res.status(403).json({
          error: "ميزة بيع الكورس بالحصة متاحة فقط في باقة ULTRA. يرجى ترقية باقتك للاستفادة منها.",
          code: "PLAN_UPGRADE_REQUIRED",
          requiredPlan: "ULTRA",
        });
        return;
      }
      if (price !== undefined && price !== null) {
        const num = Number(price);
        if (isNaN(num) || num < 0) {
          res.status(400).json({ error: "يرجى تحديد سعر صالح للحصة." });
          return;
        }
        parsedPrice = num;
      }
    }

    const lesson = await prisma.lesson.create({
      data: {
        title: title.trim(),
        description: isNonEmptyString(description) ? description.trim() : null,
        videoUrl: isNonEmptyString(videoUrl) ? videoUrl.trim() : null,
        isFreePreview: isFreePreview === true,
        price: parsedPrice !== null ? parsedPrice : null,
        isAvailableIndividually: isAvailableIndividually === true,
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

    res.status(201).json({
      message: "Lesson created",
      lesson: {
        ...lesson,
        hasProtectedAccess: await hasProtectedAccess(prisma, tenantId, moduleItem.courseId, [lesson.id]),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateCourse = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const courseId = getParam(req, "courseId");
    const { title, description, price, isPublished, thumbnailUrl, requireQuizToUnlockNextLesson, metaTitle, metaDescription } = req.body;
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

    if (metaTitle !== undefined && isNonEmptyString(metaTitle) && metaTitle.trim().length > 70) {
      res.status(400).json({ error: "عنوان محركات البحث (SEO Title) يجب ألا يتجاوز 70 حرفاً." });
      return;
    }
    if (metaDescription !== undefined && isNonEmptyString(metaDescription) && metaDescription.trim().length > 200) {
      res.status(400).json({ error: "وصف محركات البحث (SEO Description) يجب ألا يتجاوز 200 حرف." });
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

    // Legacy platform owners bypass the subscription middleware. Initialize a
    // missing lifecycle row before taking Tenant FOR UPDATE: a separate client
    // cannot insert that FK-backed row while this transaction owns the lock.
    if (isPublished === true) await getTenantSubscriptionHealth(tenantId);

    // Atomic update: verify ownership and mutate inside the same transaction
    // to prevent race conditions where a record could change between read and write.
    const updatedCourse = await prisma.$transaction(async (tx) => {
      await lockContentTenant(tx, tenantId);
      const existing = await tx.course.findFirst({
        where: { id: courseId, tenantId, deletedAt: null },
      });
      if (!existing) return null;
      if ((isPublished === false && !existing.isArchived || requireQuizToUnlockNextLesson === true && !existing.requireQuizToUnlockNextLesson) && await hasProtectedAccess(tx, tenantId, courseId)) { rightsConflict(res); return null; }
      if (isPublished === true && (!existing.isPublished || existing.isArchived)) {
        const limits=(await getTenantEntitlements(tenantId)).limits;
        if (await tx.course.count({where:{tenantId,deletedAt:null,isPublished:true,isArchived:false}}) >= limits.maxCourses) { res.status(403).json({limitReached:true,maxCourses:limits.maxCourses,error:'لقد وصلت للحد الأقصى للكورسات المعروضة للبيع.'}); return null; }
      }
      return tx.course.update({
        where: { id: existing.id },
        data: {
          ...(isNonEmptyString(title) && { title: title.trim() }),
          ...(description !== undefined && { description: isNonEmptyString(description) ? description.trim() : null }),
          ...(thumbnailUrl !== undefined && { thumbnailUrl: isNonEmptyString(thumbnailUrl) ? thumbnailUrl.trim() : null }),
          ...(parsedPrice !== undefined && { price: parsedPrice }),
          ...(typeof isPublished === "boolean" && { isPublished, ...(isPublished ? {isArchived:false} : {}) }),
          ...(typeof requireQuizToUnlockNextLesson === "boolean" && { requireQuizToUnlockNextLesson }),
          ...(metaTitle !== undefined && { metaTitle: isNonEmptyString(metaTitle) ? metaTitle.trim() : null }),
          ...(metaDescription !== undefined && { metaDescription: isNonEmptyString(metaDescription) ? metaDescription.trim() : null }),
        },
      });
    });

    if (res.headersSent) return;
    if (!updatedCourse) {
      res.status(404).json({ error: "Course not found" });
      return;
    }

    await invalidateCourseDiscovery(tenantId);
    audit("COURSE_UPDATE", { req, actorId: req.user?.id, actorRole: req.user?.role, tenantId }, {
      courseId: updatedCourse.id,
      titleChanged: isNonEmptyString(title),
      priceChanged: parsedPrice !== undefined,
      publishChanged: typeof isPublished === "boolean",
    });

    res.json({ message: "Course updated", course: {...updatedCourse,hasProtectedAccess:await hasProtectedAccess(prisma,tenantId,courseId)} });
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

    // Soft delete: enrollments, progress, quiz results and payment receipts
    // must survive so learning/financial history is never destroyed. The
    // tenantId is part of the mutation condition itself (race-safe).
    const count = await prisma.$transaction(async tx => {
      await lockContentTenant(tx,tenantId);
      if (await hasProtectedAccess(tx,tenantId,courseId)) {rightsConflict(res); return 0;}
      return (await tx.course.updateMany({where:{id:courseId,tenantId,deletedAt:null},data:{deletedAt:new Date(),isPublished:false}})).count;
    });
    if (res.headersSent) return;

    if (count === 0) {
      res.status(404).json({ error: "Course not found" });
      return;
    }

    audit("COURSE_DELETE", { req, actorId: req.user?.id, actorRole: req.user?.role, tenantId }, {
      courseId,
      softDeleted: true,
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
        deletedAt: null,
        ...(studentView ? { OR:[{isPublished:true,isArchived:false},{isArchived:true,OR:[{enrollments:{some:{studentId:req.user!.id,status:"ACTIVE"}}},{modules:{some:{deletedAt:null,OR:[{moduleEnrollments:{some:{studentId:req.user!.id,tenantId,status:"ACTIVE"}}},{lessons:{some:{deletedAt:null,lessonEnrollments:{some:{studentId:req.user!.id,status:"ACTIVE"}}}}}]}}}]}] } : {}),
      },
      include: {
        modules: {
          where: { deletedAt: null },
          orderBy: { order: "asc" },
          include: {
            lessons: {
              where: { deletedAt: null },
              orderBy: { order: "asc" },
              ...(studentView
                ? {
                    select: {
                      id: true,
                      title: true,
                      description: true,
                      isFreePreview: true,
                      price: true,
                      isAvailableIndividually: true,
                      order: true,
                      moduleId: true,
                      createdAt: true,
                      updatedAt: true,
                      quiz: {
                        select: { id: true, title: true },
                        where: { deletedAt: null },
                      },
                    },
                  }
                : {
                    include: {
                      quiz: {
                        select: { id: true, title: true },
                        where: { deletedAt: null },
                      },
                    },
                  }),
            },
          },
        },
      },
    });

    if (!course) {
      res.status(404).json({ error: "Course not found" });
      return;
    }

    if (studentView) {
      const scope=course.isArchived ? await archivedCourseScope(tenantId,courseId,req.user!.id) : null;
      if(scope && !scope.full) { for(const module of course.modules) module.lessons=module.lessons.filter(l=>scope.lessonIds.includes(l.id)); }
      const { tenantId: _tenantId, ...rest } = course;
      const modules: ModuleWithPublicLessons[] = rest.modules.map((moduleItem) => {
        const { lessons, ...moduleRest } = moduleItem as any;
        return { ...moduleRest, lessons };
      });
      res.json({ course: { ...rest, modules } });
      return;
    }

    const protection = await protectedCourseContent(prisma, tenantId, courseId);
    res.json({
      course: {
        ...course,
        hasProtectedAccess: protection.hasProtectedAccess,
        modules: course.modules.map((module) => ({
          ...module,
          hasProtectedAccess: protection.fullCourse || protection.moduleIds.has(module.id),
          lessons: module.lessons.map((lesson) => ({
            ...lesson,
            hasProtectedAccess: protection.fullCourse || protection.lessonIds.has(lesson.id),
          })),
        })),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateModule = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const moduleId = getParam(req, "moduleId");
    const { title, order, isIndependentlyPurchasable, price } = req.body;
    const tenantId = getTenantId(req);

    if (!tenantId || !moduleId) {
      res.status(400).json({ error: "Module id and tenant context are required" });
      return;
    }

    if (title !== undefined && isNonEmptyString(title) && !isWithinMaxLength(title, LENGTH_LIMITS.title)) {
      res.status(400).json({ error: "Input exceeds the maximum allowed length." });
      return;
    }

    const changesUnitSale = isIndependentlyPurchasable !== undefined || price !== undefined;
    if (changesUnitSale) {
      if (typeof isIndependentlyPurchasable !== "boolean" ||
          (isIndependentlyPurchasable &&
            (typeof price !== "number" || !Number.isFinite(price) || price < 0 || price > 99999999.99 ||
              Math.abs(price * 100 - Math.round(price * 100)) > 0.000001))) {
        res.status(400).json({ error: "حدد سعر وحدة صالحًا حتى خانتين عشريتين." });
        return;
      }
      if (isIndependentlyPurchasable && !(await getTenantEntitlements(tenantId)).limits.allowPerLessonSales) {
        res.status(403).json({ error: "بيع الوحدات غير متاح في باقة هذه الأكاديمية." });
        return;
      }
    }

    // Atomic update that verifies ownership and mutates inside the same transaction.
    const updatedModule = await prisma.$transaction(async (tx) => {
      await lockContentTenant(tx, tenantId);
      const existing = await tx.module.findFirst({
        where: { id: moduleId, tenantId, deletedAt: null, course: { deletedAt: null } },
        select: { id: true },
      });
      if (!existing) return null;

      return tx.module.update({
        where: { id: existing.id },
        data: {
          ...(isNonEmptyString(title) && { title: title.trim() }),
          ...(changesUnitSale && {
            isIndependentlyPurchasable,
            price: isIndependentlyPurchasable ? price : null,
          }),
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
    const { title, description, videoUrl, isFreePreview, order, price, isAvailableIndividually } = req.body;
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

    if (videoUrl !== undefined && videoUrl !== null && typeof videoUrl !== "string") {
      res.status(400).json({ error: "Video URL must be a string or null." });
      return;
    }
    const parsedVideoUrl = videoUrl === undefined ? undefined : isNonEmptyString(videoUrl) ? videoUrl.trim() : null;

    if (videoUrl !== undefined) {
      const videoValidation = validateVideoUrl(parsedVideoUrl ?? undefined, tenantId);
      if (!videoValidation.valid) {
        res.status(400).json({ error: videoValidation.error });
        return;
      }

      if (parsedVideoUrl && isYouTubeUrl(parsedVideoUrl)) {
        const tenant = await prisma.tenant.findUnique({
          where: { id: tenantId },
          select: { plan: true },
        });
        if (!tenant || !(await getTenantEntitlements(tenantId)).limits.allowYouTubeVideos) {
          res.status(403).json({
            error: "ميزة تضمين ورفع فيديوهات يوتيوب متاحة فقط في باقة ULTRA. يرجى ترقية باقتك للاستفادة منها.",
            code: "PLAN_UPGRADE_REQUIRED",
          });
          return;
        }
      }
    }

    if (isAvailableIndividually === true || (price !== undefined && price !== null && Number(price) > 0)) {
      const tenant = await prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { plan: true },
      });
      if (!tenant || !(await getTenantEntitlements(tenantId)).limits.allowPerLessonSales) {
        res.status(403).json({
          error: "ميزة بيع الكورس بالحصة متاحة فقط في باقة ULTRA. يرجى ترقية باقتك للاستفادة منها.",
          code: "PLAN_UPGRADE_REQUIRED",
          requiredPlan: "ULTRA",
        });
        return;
      }
    }

    // Atomic update that verifies ownership and mutates inside the same transaction.
    const updatedLesson = await prisma.$transaction(async (tx) => {
      await lockContentTenant(tx,tenantId);
      const existing = await tx.lesson.findFirst({
        where: { id: lessonId, tenantId, deletedAt:null },
        include:{module:true},
      });
      if (!existing) return null;

      if (parsedVideoUrl !== undefined && isNonEmptyString(existing.videoUrl) && parsedVideoUrl !== existing.videoUrl.trim() && await hasProtectedAccess(tx,tenantId,existing.module.courseId,[lessonId])) {rightsConflict(res);return null;}
      return tx.lesson.update({
        where: { id: existing.id },
        data: {
          ...(isNonEmptyString(title) && { title: title.trim() }),
          ...(description !== undefined && { description: isNonEmptyString(description) ? description.trim() : null }),
          ...(parsedVideoUrl !== undefined && { videoUrl: parsedVideoUrl }),
          ...(typeof isFreePreview === "boolean" && { isFreePreview }),
          ...(typeof isAvailableIndividually === "boolean" && { isAvailableIndividually }),
          ...(price !== undefined && {
            price: price !== null && !isNaN(Number(price)) && Number(price) >= 0 ? Number(price) : null,
          }),
          ...(order !== undefined && Number.isInteger(Number(order)) && { order: Number(order) }),
        },
      });
    });

    if (res.headersSent) return;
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

export const deleteLesson = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const lessonId = getParam(req, "lessonId");
    const tenantId = getTenantId(req);
    if (!lessonId || !tenantId) {
      res.status(400).json({ error: "Context missing" });
      return;
    }

    // Soft delete: student progress, comments and quiz grades are preserved.
    const count=await prisma.$transaction(async tx=>{
      await lockContentTenant(tx,tenantId);
      const lesson=await tx.lesson.findFirst({where:{id:lessonId,tenantId,deletedAt:null},include:{module:true}});
      if(!lesson) return 0;
      if(await hasProtectedAccess(tx,tenantId,lesson.module.courseId,[lessonId])) {rightsConflict(res);return 0;}
      return (await tx.lesson.updateMany({where:{id:lessonId,tenantId,deletedAt:null},data:{deletedAt:new Date()}})).count;
    });
    if(res.headersSent) return;
    if (count === 0) {
      res.status(404).json({ error: "Lesson not found" });
      return;
    }

    audit("LESSON_DELETE", { req, actorId: req.user?.id, actorRole: req.user?.role, tenantId }, { lessonId });

    res.json({ message: "Lesson deleted successfully" });
  } catch (error) {
    next(error);
  }
};

export const deleteModule = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const moduleId = getParam(req, "moduleId");
    const tenantId = getTenantId(req);
    if (!moduleId || !tenantId) {
      res.status(400).json({ error: "Context missing" });
      return;
    }

    // Soft delete the module and everything under it (lessons + quizzes) so a
    // cascade can never destroy student progress or grades.
    const deleted = await prisma.$transaction(async (tx) => {
      await lockContentTenant(tx,tenantId);
      const module=await tx.module.findFirst({where:{id:moduleId,tenantId,deletedAt:null},include:{lessons:{select:{id:true}}}});
      if(!module) return false;
      if(await hasProtectedAccess(tx,tenantId,module.courseId,module.lessons.map(l=>l.id),moduleId)) {rightsConflict(res);return false;}
      const { count } = await tx.module.updateMany({
        where: { id: moduleId, tenantId, deletedAt: null },
        data: { deletedAt: new Date() },
      });
      if (count === 0) return false;

      await tx.lesson.updateMany({
        where: { moduleId, tenantId, deletedAt: null },
        data: { deletedAt: new Date() },
      });
      await tx.quiz.updateMany({
        where: { tenantId, lesson: { moduleId, tenantId } },
        data: { deletedAt: new Date() },
      });
      return true;
    });

    if (res.headersSent) return;
    if (!deleted) {
      res.status(404).json({ error: "Module not found" });
      return;
    }

    audit("MODULE_DELETE", { req, actorId: req.user?.id, actorRole: req.user?.role, tenantId }, { moduleId });

    res.json({ message: "Module deleted successfully" });
  } catch (error) {
    next(error);
  }
};

export const checkEnrollmentStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    const courseId = getParam(req, "courseId");
    const tenantId = getTenantId(req);
    const studentId = req.user?.id;

    res.setHeader("Cache-Control", "no-store");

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

    // All queries are independent of each other — run them concurrently
    // instead of serially to cut this hot path from sequential round trips to 1.
    const [student, enrollment, pendingReceipts, course, lessonEnrollments, moduleEnrollments] = await Promise.all([
      prisma.user.findFirst({
        where: { id: studentId, tenantId },
        select: { isSuspended: true },
      }),
      prisma.enrollment.findFirst({
        where: {
          studentId,
          courseId,
          tenantId,
          status: "ACTIVE",
        },
      }),
      prisma.paymentReceipt.findMany({
        where: {
          studentId,
          courseId,
          tenantId,
          status: "PENDING",
        },
        select: { moduleId: true, lessonId: true },
      }),
      prisma.course.findFirst({
        where: { id: courseId, tenantId, deletedAt: null },
        select: { price: true, isPublished:true,isArchived:true },
      }),
      prisma.lessonEnrollment.findMany({
        where: {
          studentId,
          tenantId,
          status:"ACTIVE",
          lesson: { deletedAt:null,module: { courseId,deletedAt:null,course:{deletedAt:null} } },
        },
        select: { lessonId: true },
      }),
      prisma.moduleEnrollment.findMany({
        where: {
          studentId,
          tenantId,
          status: "ACTIVE",
          module: { courseId, tenantId, deletedAt: null },
        },
        select: { moduleId: true },
      }),
    ]);
    const isCoursePending = pendingReceipts.some(receipt => !receipt.moduleId && !receipt.lessonId);
    const pendingModuleIds = [...new Set(pendingReceipts.flatMap(receipt => receipt.moduleId ? [receipt.moduleId] : []))];
    const enrolledModuleIds = moduleEnrollments.map(enrollment => enrollment.moduleId);

    if (!course || (!course.isPublished && !course.isArchived)) {res.json({isEnrolled:false,isSuspended:Boolean(student?.isSuspended),enrolledLessonIds:[]});return;}
    if (student?.isSuspended) {
      res.json({ isEnrolled: false, isSuspended: true, enrolledLessonIds: [] });
      return;
    }

    const enrollmentOpen = acceptsNewEnrollments(await getTenantSubscriptionHealth(tenantId));
    const isFreeCourse = Boolean(course && course.isPublished && !course.isArchived && Number(course.price) === 0);
    const freeEnrollmentOpen = isFreeCourse && enrollmentOpen;
    const shouldEnroll = req.method === "POST" && freeEnrollmentOpen;
    if (enrollment || shouldEnroll) {
      if (!enrollment && shouldEnroll) {
        const granted=await prisma.$transaction(async tx=>{
          await lockContentTenant(tx,tenantId);
          if(!await tx.course.findFirst({where:{id:courseId,tenantId,deletedAt:null,isPublished:true,isArchived:false,price:0}})) throw new Error("COURSE_NOT_SELLING");
          return tx.enrollment.upsert({
          where: { studentId_courseId: { studentId, courseId } },
          create: { studentId, courseId, tenantId, status: "ACTIVE" },
          update: { status: "ACTIVE" },
        })
        }).catch((e) => { logger.warn("Failed to auto-enroll student in free course", { error: e.message }); return null; });
        if(!granted){res.json({isEnrolled:false,isSuspended:false,isPending:isCoursePending,pendingModuleIds,enrolledModuleIds,enrollmentClosed:true,enrolledLessonIds:lessonEnrollments.map(l=>l.lessonId)});return;}
      }
      res.json({
        isEnrolled: true,
        isSuspended: false,
        isPending: false,
        isFreeCourse: Number(course?.price) === 0,
        enrollmentClosed: !enrollmentOpen,
        enrolledLessonIds: [],
      });
      return;
    }

    res.json({
      isEnrolled: false,
      isSuspended: false,
      isPending: isCoursePending,
      freeEnrollmentAvailable: freeEnrollmentOpen,
      pendingModuleIds,
      enrolledModuleIds,
      enrollmentClosed: !enrollmentOpen,
      enrolledLessonIds: lessonEnrollments.map((le) => le.lessonId),
    });
  } catch (error) {
    logger.error("Error checking enrollment status:", { error: error instanceof Error ? error.message : String(error) });
    res.status(500).json({ error: "تعذر التحقق من حالة الاشتراك." });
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
      prisma.course.findFirst({ where: { id: courseId, tenantId, isPublished: true, deletedAt: null }, select: { id: true, price: true } }),
      prisma.enrollment.findFirst({ where: { studentId, courseId, tenantId, status: "ACTIVE" }, select: { id: true } }),
    ]);

    // Free courses (price = 0) are open to all non-suspended students — mirror
    // the enrollment/like/stream gates instead of requiring a paid enrollment.
    const isFreeCourse = !!course && Number(course.price) === 0;

    if (!student || !course || (!enrollment && !isFreeCourse)) {
      res.status(403).json({ error: "Only enrolled active students can review this course" });
      return;
    }

    const studentName = `${student.firstName} ${student.lastName}`.trim() || "طالب أكاديمي";
    const review = await prisma.$transaction(async (tx) => {
      await lockContentTenant(tx, tenantId);
      const saved = await tx.courseReview.upsert({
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

      await refreshCourseRating(tx, courseId, tenantId);

      return saved;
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
          student: { select: { id: true, firstName: true, lastName: true, isSuspended: true } },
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

    const { page, limit, offset } = getPagination(req, 20, 50);

    const [reviews, course, total] = await Promise.all([
      prisma.courseReview.findMany({
        where: { courseId, tenantId },
        orderBy: { createdAt: "desc" },
        skip: offset,
        take: limit,
      }),
      // Scoped to the tenant: a foreign courseId must never leak another
      // academy's aggregate rating.
      prisma.course.findFirst({
        where: { id: courseId, tenantId, deletedAt: null },
        select: { ratingAvg: true, ratingCount: true },
      }),
      prisma.courseReview.count({ where: { courseId, tenantId } }),
    ]);

    const formattedReviews = reviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt,
      studentName: r.studentName || "طالب أكاديمي",
    }));

    const userId = req.user?.id;
    const myReview = userId
      ? reviews.find((r) => r.studentId === userId) ?? null
      : null;

    res.json({
      reviews: formattedReviews,
      meta: paginationMeta(page, limit, total),
      totalReviews: course?.ratingCount ?? total,
      avgRating: course ? Number(course.ratingAvg) : 0,
      myReview: myReview ? { id: myReview.id, rating: myReview.rating, comment: myReview.comment } : null,
    });
  } catch (error) {
    next(error);
  }
};

export const archiveCourse = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const tenantId = getTenantId(req);
    const courseId = getParam(req, "courseId");
    if (!tenantId || !courseId) {
      res.status(400).json({ error: "Missing context" });
      return;
    }
    const course = await prisma.$transaction(async (tx) => {
      await lockContentTenant(tx, tenantId);
      const c = await tx.course.findFirst({
        where: { id: courseId, tenantId, deletedAt: null },
      });
      return c
        ? tx.course.update({
            where: { id: c.id },
            data: { isArchived: true, isPublished: false },
          })
        : null;
    });
    if (!course) {
      res.status(404).json({ error: "Course not found" });
      return;
    }
    await invalidateCourseDiscovery(tenantId);
    res.json({
      course: {
        ...course,
        hasProtectedAccess: await hasProtectedAccess(
          prisma,
          tenantId,
          courseId,
        ),
      },
      message: "تمت أرشفة الكورس مع الحفاظ على وصول الطلاب المستحق.",
    });
  } catch (error) {
    next(error);
  }
};
export const restoreCourse = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  req.body = { isPublished: true };
  await updateCourse(req, res, next);
};

async function invalidateCourseDiscovery(tenantId: string) {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { subdomain: true },
  });
  cacheDelete("public:top-rated-teachers");
  cacheDelete("public:sitemap-data");
  if (tenant) cacheDelete(`public:sitemap-data:${tenant.subdomain}`);
}
