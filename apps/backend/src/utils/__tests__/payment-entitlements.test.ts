import "../../__tests__/env";
import { test } from "node:test";
import assert from "node:assert/strict";
import type { PaymentReceipt, Prisma } from "@riwaq/database";
import { approvePendingReceipt, revokeRefundedReceiptAccess } from "../paymentEntitlements";

const moduleReceipt = {
  id: "receipt", studentId: "student", tenantId: "academy",
  courseId: "course", moduleId: "unit", lessonId: null, couponId: null, priceAtPurchase: null,
} as PaymentReceipt;

test("platform and academy approval grant the module entitlement only", async () => {
  for (const academyId of [undefined, moduleReceipt.tenantId]) {
    const tx = {
      paymentReceipt: {
        findFirst: async ({ where }: { where: { tenantId?: string } }) => {
          assert.equal(where.tenantId, academyId);
          return moduleReceipt;
        },
        updateMany: async () => ({ count: 1 }),
        findUniqueOrThrow: async () => moduleReceipt,
      },
      user: { findFirst: async () => ({ isSuspended: false }) },
      course: { findFirst: async () => ({ title: "Course" }) },
      module: { findFirst: async () => ({ title: "Unit" }) },
      moduleEnrollment: {
        upsert: async ({ create }: { create: { moduleId: string } }) => {
          assert.equal(create.moduleId, "unit");
          return { id: "new-unit-entitlement" };
        },
      },
    } as unknown as Prisma.TransactionClient;
    const result = await approvePendingReceipt(tx, moduleReceipt.id, "reviewer", academyId);
    assert.equal(result?.moduleEnrollment?.id, "new-unit-entitlement");
    assert.equal(result?.enrollment, null);
  }
});

test("a course refund disregards approved receipts for its modules and lessons", async () => {
  let revoked = false;
  const tx = {
    paymentReceipt: {
      findFirst: async ({ where }: { where: Prisma.PaymentReceiptWhereInput }) => {
        assert.equal(where.courseId, "course");
        assert.equal(where.moduleId, null);
        assert.equal(where.lessonId, null);
        return null;
      },
    },
    enrollment: {
      updateMany: async ({ data }: { data: { status: string } }) => {
        assert.equal(data.status, "SUSPENDED");
        revoked = true;
      },
    },
  } as unknown as Prisma.TransactionClient;
  await revokeRefundedReceiptAccess(tx, { ...moduleReceipt, moduleId: null });
  assert.equal(revoked, true);
});

test("a legacy lesson refund revokes only the lesson when no other receipt covers it", async () => {
  let revoked = false;
  const tx = {
    paymentReceipt: {
      findFirst: async ({ where }: { where: Prisma.PaymentReceiptWhereInput }) => {
        assert.equal(where.lessonId, "lesson");
        return null;
      },
    },
    lessonEnrollment: {
      updateMany: async ({ where }: { where: Prisma.LessonEnrollmentWhereInput }) => {
        assert.equal(where.lessonId, "lesson");
        revoked = true;
      },
    },
  } as unknown as Prisma.TransactionClient;
  await revokeRefundedReceiptAccess(tx, { ...moduleReceipt, moduleId: null, lessonId: "lesson" });
  assert.equal(revoked, true);
});
