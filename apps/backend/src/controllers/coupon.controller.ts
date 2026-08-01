import { Request, Response, NextFunction } from "express";
import { prisma } from "@riwaq/database";
import { getParam, getTenantId, isNonEmptyString } from "../utils/request";
import { audit } from "../utils/audit";

export const getCoupons = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tenantId = getTenantId(req);
    if (!tenantId) {
      res.status(400).json({ error: "Tenant context missing." });
      return;
    }

    const coupons = await prisma.coupon.findMany({
      where: { tenantId },
      include: {
        course: { select: { id: true, title: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json({ coupons });
  } catch (error) {
    next(error);
  }
};

export const createCoupon = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const tenantId = getTenantId(req);
    const { code, discountType, discountValue, maxUses, expiresAt, courseId } = req.body;

    if (!tenantId) {
      res.status(400).json({ error: "Tenant context missing." });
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

    const coupon = await prisma.coupon.create({
      data: {
        code: cleanCode,
        discountType: discountType === "FIXED" ? "FIXED" : "PERCENTAGE",
        discountValue: numValue,
        maxUses: Number(maxUses) > 0 ? Number(maxUses) : 100,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
        courseId: courseId || null,
        tenantId,
      },
    });

    audit("COUPON_CREATE", { req, actorId: req.user?.id, tenantId }, { couponId: coupon.id, code: cleanCode });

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
    const { code, courseId, originalPrice } = req.body;

    if (!tenantId || !code) {
      res.status(400).json({ error: "كود الخصم وسياق الأكاديمية مطلوبان." });
      return;
    }

    const cleanCode = String(code).trim().toUpperCase();
    const coupon = await prisma.coupon.findUnique({
      where: { tenantId_code: { tenantId, code: cleanCode } },
    });

    if (!coupon || !coupon.isActive) {
      res.status(404).json({ error: "كود الخصم غير صالح أو ملغي." });
      return;
    }

    if (coupon.expiresAt && new Date() > new Date(coupon.expiresAt)) {
      res.status(400).json({ error: "عذراً، كود الخصم هذا منتهي الصلاحية." });
      return;
    }

    if (coupon.usedCount >= coupon.maxUses) {
      res.status(400).json({ error: "عذراً، تم استنفاد الحد الأقصى لاستخدام كود الخصم هذا." });
      return;
    }

    if (coupon.courseId && courseId && coupon.courseId !== courseId) {
      res.status(400).json({ error: "كود الخصم هذا غير مخصص لهذه الدورة." });
      return;
    }

    const price = Number(originalPrice) || 0;
    let discountAmount = 0;
    const val = Number(coupon.discountValue);

    if (coupon.discountType === "PERCENTAGE") {
      discountAmount = (price * val) / 100;
    } else {
      discountAmount = Math.min(price, val);
    }

    const finalPrice = Math.max(0, price - discountAmount);

    res.json({
      valid: true,
      code: coupon.code,
      discountType: coupon.discountType,
      discountValue: val,
      discountAmount: Number(discountAmount.toFixed(2)),
      finalPrice: Number(finalPrice.toFixed(2)),
    });
  } catch (error) {
    next(error);
  }
};
