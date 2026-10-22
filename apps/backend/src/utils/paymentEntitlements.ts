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
  if (receipt.lessonId) {
    const otherApproved = await tx.paymentReceipt.findFirst({
      where: { ...scope, lessonId: receipt.lessonId, status: "APPROVED" },
      select: { id: true },
    });
    if (!otherApproved) {
      await tx.lessonEnrollment.deleteMany({
        where: { ...scope, lessonId: receipt.lessonId },
      });
    }
  } else if (receipt.moduleId) {
    const otherApproved = await tx.paymentReceipt.findFirst({where:{...scope,moduleId:receipt.moduleId,status:"APPROVED"},select:{id:true}});
    if (!otherApproved) await tx.moduleEnrollment.updateMany({where:{...scope,moduleId:receipt.moduleId},data:{status:"SUSPENDED"}});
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
