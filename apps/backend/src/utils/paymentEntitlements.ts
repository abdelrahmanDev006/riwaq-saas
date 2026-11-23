import { Prisma, type PaymentReceipt } from "@riwaq/database";

export async function approvePendingReceipt(
  tx: Prisma.TransactionClient,
  id: string,
  reviewerId: string | null,
  academyId?: string,
) {
  const receipt = await tx.paymentReceipt.findFirst({
    where: { id, tenantId: academyId, status: "PENDING" },
    select: {
      id: true,
      studentId: true,
      courseId: true,
      lessonId: true,
      moduleId: true,
      tenantId: true,
      couponId: true,
      priceAtPurchase: true,
    },
  });

  if (!receipt) return null;
  if (!receipt.courseId || (receipt.lessonId && receipt.moduleId)) {
    throw new Error("Pending receipt not found or invalid course");
  }
  const { tenantId } = receipt;

  const [studentUser, course, lesson, module] = await Promise.all([
    tx.user.findFirst({
      where: { id: receipt.studentId, tenantId, role: "STUDENT", deletedAt: null },
      select: { isSuspended: true },
    }),
    tx.course.findFirst({
      where: { id: receipt.courseId, tenantId, isPublished: true },
      select: { price: true, title: true },
    }),
    receipt.lessonId
      ? tx.lesson.findFirst({
          where: { id: receipt.lessonId, tenantId, deletedAt: null, module: { tenantId, courseId: receipt.courseId } },
          select: { id: true, title: true, price: true },
        })
      : Promise.resolve(null),
    receipt.moduleId
      ? tx.module.findFirst({ where: { id: receipt.moduleId, tenantId, courseId: receipt.courseId }, select: { id: true, title: true, price: true } })
      : Promise.resolve(null),
  ]);

  if (!studentUser || studentUser.isSuspended) {
    throw new Error("Receipt student does not belong to this tenant or is suspended");
  }

  if (!course) {
    throw new Error("Course is not published or does not belong to this tenant");
  }

  if (receipt.lessonId) {
    if (!lesson) {
      throw new Error("Lesson not found or does not belong to this tenant");
    }
    if (receipt.priceAtPurchase !== null && Number(receipt.priceAtPurchase) !== Number(lesson.price)) {
      throw new Error("سعر الحصة قد تغير بعد تقديم الإيصال. برجاء رفض الإيصال وطلب إعادة الشراء بالسعر الجديد.");
    }
  } else if (receipt.moduleId) {
    if (!module) throw new Error("Module not found or does not belong to this tenant and course");
    if (receipt.priceAtPurchase !== null && Number(receipt.priceAtPurchase) !== Number(module.price)) {
      throw new Error("سعر الوحدة قد تغير بعد تقديم الإيصال. برجاء رفض الإيصال وطلب إعادة الشراء بالسعر الجديد.");
    }
  } else {
    if (receipt.priceAtPurchase !== null && Number(receipt.priceAtPurchase) !== Number(course.price)) {
      throw new Error("سعر الكورس قد تغير بعد تقديم الإيصال. برجاء رفض الإيصال وطلب إعادة الشراء بالسعر الجديد.");
    }
  }

  // The student already paid the discounted price validated at submission;
  // approval must never be blocked by a coupon whose limit raced to zero
  // afterwards. Increment unconditionally so the usage ledger stays truthful.
  if (receipt.couponId) {
    await tx.coupon.updateMany({
      where: { id: receipt.couponId, tenantId },
      data: { usedCount: { increment: 1 } },
    });
  }

  const { count } = await tx.paymentReceipt.updateMany({
    where: { id, tenantId, status: "PENDING" },
    data: {
      status: "APPROVED",
      reviewedBy: reviewerId,
      reviewedAt: new Date(),
    },
  });

  if (count === 0) {
    throw new Error("Pending receipt is no longer available");
  }

  const updatedReceipt = await tx.paymentReceipt.findUniqueOrThrow({ where: { id } });

  let enrollment = null;
  let lessonEnrollment = null;
  let moduleEnrollment = null;

  if (receipt.lessonId) {
    lessonEnrollment = await tx.lessonEnrollment.upsert({
      where: {
        studentId_lessonId: {
          studentId: receipt.studentId,
          lessonId: receipt.lessonId,
        },
      },
      create: {
        studentId: receipt.studentId,
        lessonId: receipt.lessonId,
        tenantId,
      },
      update: { status: "ACTIVE" },
    });
  } else if (receipt.moduleId) {
    moduleEnrollment = await tx.moduleEnrollment.upsert({
      where: { studentId_moduleId: { studentId: receipt.studentId, moduleId: receipt.moduleId } },
      create: { studentId: receipt.studentId, moduleId: receipt.moduleId, tenantId, status: "ACTIVE" },
      update: { status: "ACTIVE" },
    });
  } else {
    enrollment = await tx.enrollment.upsert({
      where: {
        studentId_courseId: {
          studentId: receipt.studentId,
          courseId: receipt.courseId,
        },
      },
      create: {
        studentId: receipt.studentId,
        courseId: receipt.courseId,
        tenantId,
        status: "ACTIVE",
      },
      update: { status: "ACTIVE" },
    });
  }

  return {
    updatedReceipt,
    enrollment,
    lessonEnrollment,
    moduleEnrollment,
    lessonTitle: lesson?.title,
    moduleTitle: module?.title,
    courseTitle: course.title,
  };
}

export async function revokeRefundedReceiptAccess(
  tx: Prisma.TransactionClient,
  receipt: PaymentReceipt,
) {
  const { id, studentId, tenantId, courseId, moduleId, lessonId, couponId } = receipt;
  if (couponId) {
    await tx.coupon.updateMany({
      where: { id: couponId, tenantId, usedCount: { gt: 0 } },
      data: { usedCount: { decrement: 1 } },
    });
  }

  if (!lessonId && !moduleId && !courseId) return;
  const scope = lessonId ? { lessonId, moduleId: null }
    : moduleId ? { moduleId, lessonId: null }
    : { courseId, moduleId: null, lessonId: null };
  const remainingReceipt = await tx.paymentReceipt.findFirst({
    where: { ...scope, studentId, tenantId, status: "APPROVED", id: { not: id } },
    select: { id: true },
  });
  if (remainingReceipt) return;

  const data = { status: "SUSPENDED" as const };
  if (lessonId) {
    await tx.lessonEnrollment.updateMany({ where: { studentId, tenantId, lessonId }, data });
  } else if (moduleId) {
    await tx.moduleEnrollment.updateMany({ where: { studentId, tenantId, moduleId }, data });
  } else if (courseId) {
    await tx.enrollment.updateMany({ where: { studentId, tenantId, courseId }, data });
  }
}
