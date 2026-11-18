import { prisma } from "@riwaq/database";

export interface CouponValidationResult {
  valid: boolean;
  error?: string;
  coupon?: any;
  discountAmount?: number;
  finalAmount?: number;
}

export const validateAndCalculateCoupon = async (
  code: string,
  tenantId: string,
  courseId: string,
  originalPrice: number,
  lessonId?: string,
  moduleId?: string
): Promise<CouponValidationResult> => {
  const cleanCode = String(code).trim().toUpperCase();
  const coupon = await prisma.coupon.findUnique({
    where: { tenantId_code: { tenantId, code: cleanCode } },
    include: {
      lesson: { select: { id: true, title: true } },
      module: { select: { id: true, title: true } },
    },
  });

  if (!coupon || !coupon.isActive) {
    return { valid: false, error: "كود الخصم غير صالح أو ملغي." };
  }
  if (coupon.expiresAt && new Date() > new Date(coupon.expiresAt)) {
    return { valid: false, error: "عذراً، كود الخصم هذا منتهي الصلاحية." };
  }
  if (coupon.usedCount >= coupon.maxUses) {
    return { valid: false, error: "عذراً، تم استنفاد الحد الأقصى لاستخدام كود الخصم هذا." };
  }

  // If coupon is specifically targeted to a lesson:
  if (coupon.lessonId) {
    if (!lessonId || coupon.lessonId !== lessonId) {
      return {
        valid: false,
        error: coupon.lesson?.title
          ? `كود الخصم هذا مخصص لحصة "${coupon.lesson.title}" فقط.`
          : "كود الخصم هذا مخصص لحصة محددة فقط.",
      };
    }
  } else if (coupon.moduleId) {
    if (!moduleId || coupon.moduleId !== moduleId) {
      return {
        valid: false,
        error: coupon.module?.title
          ? `كود الخصم هذا مخصص لوحدة "${coupon.module.title}" فقط.`
          : "كود الخصم هذا مخصص لوحدة محددة فقط.",
      };
    }
  } else if (coupon.courseId && coupon.courseId !== courseId) {
    return { valid: false, error: "كود الخصم هذا غير مخصص لهذه الدورة." };
  }

  // Integer-cent arithmetic avoids floating-point drift (e.g. 33% of 499.99)
  // and guarantees the discounted amount matches what the payment flow stores.
  const priceCents = Math.round(originalPrice * 100);
  const val = Number(coupon.discountValue);
  let discountCents: number;
  if (coupon.discountType === "PERCENTAGE") {
    const safePercent = Math.min(Math.max(Number.isFinite(val) ? val : 0, 0), 100);
    discountCents = Math.round((priceCents * safePercent) / 100);
  } else {
    discountCents = Math.round((Number.isFinite(val) ? val : 0) * 100);
  }
  discountCents = Math.min(Math.max(discountCents, 0), priceCents);

  const finalCents = priceCents - discountCents;

  return {
    valid: true,
    coupon,
    discountAmount: discountCents / 100,
    finalAmount: finalCents / 100,
  };
};
