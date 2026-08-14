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
  originalPrice: number
): Promise<CouponValidationResult> => {
  const cleanCode = String(code).trim().toUpperCase();
  const coupon = await prisma.coupon.findUnique({
    where: { tenantId_code: { tenantId, code: cleanCode } },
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
  if (coupon.courseId && coupon.courseId !== courseId) {
    return { valid: false, error: "كود الخصم هذا غير مخصص لهذه الدورة." };
  }

  let discountAmount = 0;
  const val = Number(coupon.discountValue);
  if (coupon.discountType === "PERCENTAGE") {
    discountAmount = (originalPrice * val) / 100;
  } else {
    discountAmount = Math.min(originalPrice, val);
  }

  const finalAmount = Math.max(0, originalPrice - discountAmount);

  return { valid: true, coupon, discountAmount, finalAmount };
};
