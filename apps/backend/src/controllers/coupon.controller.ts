import { Request, Response, NextFunction } from "express";
import { prisma } from "@riwaq/database";
import { audit } from "../utils/audit";
import { validateAndCalculateCoupon } from "../utils/coupon";
import { getTenantId, getParam, isNonEmptyString, getPagination, paginationMeta } from "../utils/request";
import { getTenantEntitlements } from "../utils/tenantEntitlements";

const COUPON_PLAN_GATE = "ميزة كوبونات الخصم غير متاحة في باقتك الحالية. قم بالترقية إلى الباقة الأساسية على الأقل لتفعيلها.";

export const getCoupons = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tenantId = getTenantId(req);
    if (!tenantId) {
      res.status(400).json({ error: "Tenant context missing." });
      return;
    }

    if (!(await getTenantEntitlements(tenantId)).limits.allowCoupons) {
      res.status(403).json({ error: COUPON_PLAN_GATE });
      return;
    }

    const { page, limit, offset } = getPagination(req, 20, 50);

    const query = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 100).toUpperCase() : "";
    const where = { tenantId, ...(query ? { code: { contains: query.replace(/[\\%_]/g, "\\$&") } } : {}) };

    const [coupons, total] = await Promise.all([
      prisma.coupon.findMany({
        where,
        include: {
          course: { select: { id: true, title: true } },
          module: { select: { id: true, title: true } },
          lesson: { select: { id: true, title: true } },
        },
        orderBy: { createdAt: "desc" },
        skip: offset,
        take: limit,
      }),
      prisma.coupon.count({ where }),
    ]);

    res.json({ coupons, meta: paginationMeta(page, limit, total) });
  } catch (error) {
    next(error);
  }
};

export const createCoupon = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tenantId = getTenantId(req);
    const { code, discountType, discountValue, maxUses, expiresAt, courseId, lessonId, moduleId } = req.body;

    if (!tenantId) {
      res.status(400).json({ error: "Tenant context missing." });
      return;
    }

    if (!(await getTenantEntitlements(tenantId)).limits.allowCoupons) {
      res.status(403).json({ error: COUPON_PLAN_GATE });
      return;
    }

    if (!isNonEmptyString(code)) {
      res.status(400).json({ error: "كود الخصم مطلوب." });
      return;
    }

    const cleanCode = code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    if (!cleanCode) {
      res.status(400).json({ error: "كود الخصم غير صالح. استخدم حروف وأرقام إنجليزية فقط." });
      return;
    }

    const numValue = Number(discountValue);
    if (isNaN(numValue) || numValue <= 0) {
      res.status(400).json({ error: "قيمة الخصم يجب أن تكون رقماً أكبر من صفر." });
      return;
    }

    if (discountType === "PERCENTAGE" && numValue > 100) {
      res.status(400).json({ error: "نسبة الخصم لا يمكن أن تتجاوز 100%." });
      return;
    }

    const existing = await prisma.coupon.findUnique({
      where: { tenantId_code: { tenantId, code: cleanCode } },
    });
    if (existing) {
      res.status(400).json({ error: "كود الخصم هذا مستخدم مسبقاً في أكاديميتك." });
      return;
    }

    // A coupon may only be bound to a course/module/lesson of the SAME tenant.
    let targetLessonId: string | null = null;
    let targetModuleId: string | null = null;
    let targetCourseId: string | null = courseId || null;

    if (lessonId && isNonEmptyString(lessonId)) {
      const ownedLesson = await prisma.lesson.findFirst({
        where: { id: lessonId.trim(), tenantId, deletedAt: null },
        include: { module: { select: { id: true, courseId: true } } },
      });
      if (!ownedLesson) {
        res.status(404).json({ error: "الحصة المرتبطة بالكوبون غير موجودة في أكاديميتك." });
        return;
      }
      targetLessonId = ownedLesson.id;
      if (targetCourseId && targetCourseId !== ownedLesson.module.courseId) {
        res.status(400).json({ error: "الحصة المحددة لا تنتمي إلى الكورس المختار." });
        return;
      }
      targetCourseId = ownedLesson.module.courseId;
      if (moduleId && isNonEmptyString(moduleId) && moduleId.trim() !== ownedLesson.module.id) {
        res.status(400).json({ error: "الحصة المحددة لا تنتمي إلى الوحدة المختارة." });
        return;
      }
    } else if (moduleId && isNonEmptyString(moduleId)) {
      const ownedModule = await prisma.module.findFirst({
        where: { id: moduleId.trim(), tenantId, deletedAt: null },
        select: { id: true, courseId: true },
      });
      if (!ownedModule) {
        res.status(404).json({ error: "الوحدة المرتبطة بالكوبون غير موجودة في أكاديميتك." });
        return;
      }
      targetModuleId = ownedModule.id;
      if (targetCourseId && targetCourseId !== ownedModule.courseId) {
        res.status(400).json({ error: "الوحدة المحددة لا تنتمي إلى الكورس المختار." });
        return;
      }
      targetCourseId = ownedModule.courseId;
    } else if (targetCourseId) {
      const ownedCourse = await prisma.course.findFirst({
        where: { id: targetCourseId, tenantId, deletedAt: null },
        select: { id: true },
      });
      if (!ownedCourse) {
        res.status(404).json({ error: "الكورس المرتبط بالكوبون غير موجود في أكاديميتك." });
        return;
      }
    }

    const coupon = await prisma.coupon.create({
      data: {
        code: cleanCode,
        discountType: discountType === "FIXED" ? "FIXED" : "PERCENTAGE",
        discountValue: numValue,
        maxUses: Number(maxUses) > 0 ? Number(maxUses) : 100,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
        courseId: targetCourseId,
        moduleId: targetModuleId,
        lessonId: targetLessonId,
        tenantId,
      },
      include: {
        course: { select: { id: true, title: true } },
        module: { select: { id: true, title: true } },
        lesson: { select: { id: true, title: true } },
      },
    });

    audit("COUPON_CREATE", { req, actorId: req.user?.id, tenantId }, { couponId: coupon.id, code: cleanCode, lessonId: targetLessonId, moduleId: targetModuleId });

    res.status(201).json({ message: "تم إنشاء كود الخصم بنجاح 🎉", coupon });
  } catch (error) {
    next(error);
  }
};

export const toggleCouponStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const couponId = getParam(req, "couponId");
    const tenantId = getTenantId(req);

    if (!couponId || !tenantId) {
      res.status(400).json({ error: "Coupon ID and tenant context required." });
      return;
    }

    if (!(await getTenantEntitlements(tenantId)).limits.allowCoupons) {
      res.status(403).json({ error: COUPON_PLAN_GATE });
      return;
    }

    const existing = await prisma.coupon.findFirst({
      where: { id: couponId, tenantId },
    });

    if (!existing) {
      res.status(404).json({ error: "كود الخصم غير موجود." });
      return;
    }

    const updated = await prisma.coupon.update({
      where: { id: couponId },
      data: { isActive: !existing.isActive },
    });

    res.json({
      message: updated.isActive ? "تم تفعيل كود الخصم بنجاح ⚡" : "تم إيقاف كود الخصم مؤقتاً ⏸️",
      coupon: updated,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteCoupon = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const couponId = getParam(req, "couponId");
    const tenantId = getTenantId(req);

    if (!couponId || !tenantId) {
      res.status(400).json({ error: "Coupon ID and tenant context required." });
      return;
    }

    if (!(await getTenantEntitlements(tenantId)).limits.allowCoupons) {
      res.status(403).json({ error: COUPON_PLAN_GATE });
      return;
    }

    const existing = await prisma.coupon.findFirst({
      where: { id: couponId, tenantId },
    });

    if (!existing) {
      res.status(404).json({ error: "كود الخصم غير موجود." });
      return;
    }

    await prisma.coupon.delete({ where: { id: couponId } });

    audit("COUPON_DELETE", { req, actorId: req.user?.id, tenantId }, { couponId });

    res.json({ message: "تم حذف كود الخصم بنجاح" });
  } catch (error) {
    next(error);
  }
};

export const validateCoupon = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tenantId = getTenantId(req);
    // Ignore originalPrice from client for security
    const { code, courseId, lessonId, moduleId } = req.body;

    if (!tenantId || !code || (!courseId && !lessonId && !moduleId)) {
      res.status(400).json({ error: "كود الخصم وسياق الأكاديمية والكورس أو الحصة مطلوبان." });
      return;
    }

    let originalPrice = 0;
    let targetCourseId = courseId;

    if (moduleId && isNonEmptyString(moduleId)) {
      const module = await prisma.module.findFirst({
        where: {
          id: moduleId.trim(), tenantId, courseId, deletedAt: null, isIndependentlyPurchasable: true,
          course: { tenantId, deletedAt: null, isPublished: true, isArchived: false },
        },
        select: { id: true, price: true, courseId: true },
      });
      if (!module || module.price === null) {
        res.status(404).json({ error: "الوحدة غير متاحة للشراء." });
        return;
      }
      originalPrice = Number(module.price);
      targetCourseId = module.courseId;
    } else if (lessonId && isNonEmptyString(lessonId)) {
      const lesson = await prisma.lesson.findFirst({
        where: {
          id: lessonId.trim(), tenantId, deletedAt: null,
          module: { tenantId, courseId, deletedAt: null, course: { tenantId, deletedAt: null, isPublished: true, isArchived: false } },
        },
        include: { module: { select: { courseId: true } } },
      });

      if (!lesson) {
        res.status(404).json({ error: "الحصة غير موجودة." });
        return;
      }

      if (lesson.price === null || lesson.price === undefined) {
        res.status(400).json({ error: "هذه الحصة غير متاحة للشراء بشكل منفرد." });
        return;
      }

      originalPrice = Number(lesson.price);
      if (!targetCourseId) {
        targetCourseId = lesson.module.courseId;
      }
    } else {
      const course = await prisma.course.findFirst({
        where: { id: courseId, tenantId, deletedAt: null, isPublished: true, isArchived: false },
        select: { price: true },
      });

      if (!course) {
        res.status(404).json({ error: "Course not found" });
        return;
      }
      originalPrice = Number(course.price);
    }

    const validation = await validateAndCalculateCoupon(
      code,
      tenantId,
      targetCourseId,
      originalPrice,
      lessonId,
      moduleId
    );

    if (!validation.valid) {
      res.status(400).json({ error: validation.error });
      return;
    }

    res.json({
      valid: true,
      coupon: {
        id: validation.coupon.id,
        code: validation.coupon.code,
        discountType: validation.coupon.discountType,
        discountValue: validation.coupon.discountValue,
      },
      code: validation.coupon.code,
      discountType: validation.coupon.discountType,
      discountValue: validation.coupon.discountValue,
      originalPrice,
      discountAmount: validation.discountAmount,
      finalAmount: validation.finalAmount,
      finalPrice: validation.finalAmount,
    });
  } catch (error) {
    next(error);
  }
};

export const getCouponUsages = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tenantId = getTenantId(req);
    const couponId = getParam(req, "couponId");

    if (!tenantId || !couponId) {
      res.status(400).json({ error: "Missing required parameters." });
      return;
    }

    const coupon = await prisma.coupon.findFirst({
      where: { id: couponId, tenantId },
      select: {
        id: true,
        code: true,
        discountType: true,
        discountValue: true,
        maxUses: true,
        usedCount: true,
        course: { select: { id: true, title: true } },
        module: { select: { id: true, title: true } },
        lesson: { select: { id: true, title: true } },
      },
    });

    if (!coupon) {
      res.status(404).json({ error: "كود الخصم غير موجود." });
      return;
    }

    const permissions = req.user?.permissions ?? [];
    const canViewStudents = req.user?.role !== "INSTRUCTOR" || permissions.includes("view_students");
    const canManagePayments = req.user?.role !== "INSTRUCTOR" || permissions.includes("manage_payments");
    const usages = await prisma.paymentReceipt.findMany({
      where: {
        couponId,
        tenantId,
        status: { in: ["APPROVED", "PENDING"] },
      },
      select: {
        id: true,
        amount: canManagePayments,
        status: true,
        paymentMethod: canManagePayments,
        createdAt: true,
        student: canViewStudents ? {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            studentCode: true,
          },
        } : false,
        course: {
          select: {
            id: true,
            title: true,
          },
        },
        module: {
          select: {
            id: true,
            title: true,
          },
        },
        lesson: {
          select: {
            id: true,
            title: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json({ coupon, usages });
  } catch (error) {
    next(error);
  }
};
