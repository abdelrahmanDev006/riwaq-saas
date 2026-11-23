import { lockContentTenant } from "./courseRights";
import { prisma, Prisma, PaymentReceipt } from "@riwaq/database";

/** Coverage decisions must serialize across DIFFERENT receipts too. Updating a
 * single receipt/request only protects duplicate reviews, not coverage write skew.
 */
export const withRefundTransaction = async <T>(
  action: (tx: Prisma.TransactionClient) => Promise<T>,
  tenantId: string,
): Promise<T> => {
  for (let attempt = 0; ; attempt++) {
    try {
      return await prisma.$transaction(
        async (tx) => {
          await lockContentTenant(tx, tenantId);
          return action(tx);
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (
        !(error instanceof Prisma.PrismaClientKnownRequestError) ||
        error.code !== "P2034" ||
        attempt >= 4
      )
        throw error;
    }
  }
};

export const INVALID_MODULE_RECEIPT = "Receipt does not identify an eligible module purchase";

export async function grantModuleReceipt(
  tx: Prisma.TransactionClient,
  receipt: Pick<PaymentReceipt, "tenantId" | "studentId" | "courseId" | "lessonId" | "moduleId">,
) {
  const { tenantId, studentId, courseId, lessonId, moduleId } = receipt;
  if (!courseId || !moduleId || lessonId) throw new Error(INVALID_MODULE_RECEIPT);

  const [module, student] = await Promise.all([
    tx.module.findFirst({
      where: {
        id: moduleId,
        courseId,
        tenantId,
        deletedAt: null,
        course: { tenantId, deletedAt: null, OR: [{ isPublished: true }, { isArchived: true }] },
      },
      select: { title: true },
    }),
    tx.user.findFirst({
      where: { id: studentId, tenantId, role: "STUDENT", deletedAt: null, isSuspended: false },
      select: { id: true },
    }),
  ]);
  if (!module || !student) throw new Error(INVALID_MODULE_RECEIPT);

  const moduleEnrollment = await tx.moduleEnrollment.upsert({
    where: { studentId_moduleId: { studentId, moduleId } },
    create: { tenantId, studentId, moduleId, status: "ACTIVE" },
    update: { status: "ACTIVE" },
  });
  return { moduleEnrollment, moduleTitle: module.title };
}

/** Reverse only this purchase. A course receipt never derives coverage from a
 * lesson receipt; independent course/lesson entitlements remain untouched.
 * Call inside withRefundTransaction so the transition and coverage are atomic.
 */
export const reversePaymentEntitlements = async (
  tx: Prisma.TransactionClient,
  receipt: Pick<
    PaymentReceipt,
    "id" | "tenantId" | "studentId" | "courseId" | "lessonId" | "moduleId" | "couponId"
  >,
  review: Pick<
    Prisma.PaymentReceiptUpdateManyMutationInput,
    "reviewedBy" | "reviewedAt" | "notes" | "paymobTransactionId"
  > = {},
): Promise<boolean> => {
  await lockContentTenant(tx, receipt.tenantId);
  const { count } = await tx.paymentReceipt.updateMany({
    where: { id: receipt.id, tenantId: receipt.tenantId, status: "APPROVED" },
    data: { ...review, status: "REFUNDED" },
  });
  if (count === 0) return false;

  if (receipt.couponId) {
    await tx.coupon.updateMany({
      where: {
        id: receipt.couponId,
        tenantId: receipt.tenantId,
        usedCount: { gt: 0 },
      },
      data: { usedCount: { decrement: 1 } },
    });
  }

  const scope = { studentId: receipt.studentId, tenantId: receipt.tenantId };
  if (receipt.moduleId) {
    const where = { ...scope, moduleId: receipt.moduleId };
    const otherApproved = await tx.paymentReceipt.findFirst({
      where: { ...where, lessonId: null, status: "APPROVED" },
      select: { id: true },
    });
    if (!otherApproved) {
      await tx.moduleEnrollment.updateMany({
        where: { ...where, status: "ACTIVE" },
        data: { status: "SUSPENDED" },
      });
    }
  } else if (receipt.lessonId) {
    const otherApproved = await tx.paymentReceipt.findFirst({
      where: { ...scope, lessonId: receipt.lessonId, status: "APPROVED" },
      select: { id: true },
    });
    if (!otherApproved) {
      await tx.lessonEnrollment.deleteMany({
        where: { ...scope, lessonId: receipt.lessonId },
      });
    }
  } else if (receipt.courseId) {
    const otherApproved = await tx.paymentReceipt.findFirst({
      where: {
        ...scope,
        courseId: receipt.courseId,
        lessonId: null,
        moduleId: null,
        status: "APPROVED",
      },
      select: { id: true },
    });
    if (!otherApproved) {
      await tx.enrollment.updateMany({
        where: { ...scope, courseId: receipt.courseId },
        data: { status: "SUSPENDED" },
      });
    }
  }
  return true;
};
