import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createAgent, resetDatabase, seedTestData, login, SeedResult, TestAgent } from "./setup";

describe("Payment Workflow", () => {
  let data: SeedResult;

  beforeEach(async () => {
    await resetDatabase();
    data = await seedTestData();
  });

  const asStudent = async (email: string, password: string, subdomain: string): Promise<TestAgent> => {
    const agent = createAgent();
    await login(agent, email, password, subdomain);
    return agent;
  };

  const asAdmin = async (): Promise<TestAgent> => {
    const agent = createAgent();
    await login(agent, data.tenantAdminA.email, data.tenantAdminA.password, data.tenantA.subdomain);
    return agent;
  };

  it("full flow: student submits receipt → admin approves → enrollment is created", async () => {
    const studentAgent = await asStudent(data.studentA.email, data.studentA.password, data.tenantA.subdomain);
    const adminAgent = await asAdmin();

    const receiptRes = await studentAgent
      .post("/api/v1/payments/receipts")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        courseId: data.courseA.id,
        amount: data.courseA.price,
        receiptImageUrl: `tenants/${data.tenantA.id}/receipts/test.pdf`,
        idempotencyKey: "pw-full-flow",
      });
    assert.equal(receiptRes.status, 201);
    assert.equal(receiptRes.body.receipt.status, "PENDING");

    const approveRes = await adminAgent
      .post(`/api/v1/payments/${receiptRes.body.receipt.id}/approve`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.body.data.updatedReceipt.status, "APPROVED");
    assert.equal(approveRes.body.data.enrollment.status, "ACTIVE");

    const enrollmentCheck = await studentAgent
      .get(`/api/v1/courses/${data.courseA.id}/enrollment-status`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(enrollmentCheck.status, 200);
    assert.equal(enrollmentCheck.body.isEnrolled, true);
  });

  it("rejects duplicate pending receipt for the same course", async () => {
    const studentAgent = await asStudent(data.studentA.email, data.studentA.password, data.tenantA.subdomain);

    const firstRes = await studentAgent
      .post("/api/v1/payments/receipts")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        courseId: data.courseA.id,
        amount: data.courseA.price,
        receiptImageUrl: `tenants/${data.tenantA.id}/receipts/test.pdf`,
        idempotencyKey: "pw-dup-1",
      });
    assert.equal(firstRes.status, 201);

    const secondRes = await studentAgent
      .post("/api/v1/payments/receipts")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        courseId: data.courseA.id,
        amount: data.courseA.price,
        receiptImageUrl: `tenants/${data.tenantA.id}/receipts/test2.pdf`,
        idempotencyKey: "pw-dup-2",
      });
    assert.equal(secondRes.status, 409);
  });

  it("rejects receipt submission when already enrolled", async () => {
    const { prisma } = await import("./setup");
    await prisma.enrollment.create({
      data: {
        studentId: data.studentA.id,
        courseId: data.courseA.id,
        tenantId: data.tenantA.id,
        status: "ACTIVE",
      },
    });

    const studentAgent = await asStudent(data.studentA.email, data.studentA.password, data.tenantA.subdomain);
    const res = await studentAgent
      .post("/api/v1/payments/receipts")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        courseId: data.courseA.id,
        amount: data.courseA.price,
        receiptImageUrl: `tenants/${data.tenantA.id}/receipts/test.pdf`,
        idempotencyKey: "pw-enrolled",
      });
    assert.equal(res.status, 409);
  });

  it("rejects approval of receipt for unpublished course and rolls back the transaction", async () => {
    const { prisma } = await import("./setup");
    const unpublishedCourse = await prisma.course.create({
      data: {
        title: "Unpublished",
        price: 100,
        isPublished: false,
        tenantId: data.tenantA.id,
      },
    });

    const receipt = await prisma.paymentReceipt.create({
      data: {
        studentId: data.studentA.id,
        courseId: unpublishedCourse.id,
        amount: 100,
        receiptImageUrl: `tenants/${data.tenantA.id}/receipts/test.pdf`,
        tenantId: data.tenantA.id,
        status: "PENDING",
      },
    });

    const adminAgent = await asAdmin();
    const res = await adminAgent
      .post(`/api/v1/payments/${receipt.id}/approve`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(res.status, 404);

    // Transaction rollback: receipt must remain PENDING and no enrollment should be created.
    const updatedReceipt = await prisma.paymentReceipt.findUnique({
      where: { id: receipt.id },
    });
    assert.equal(updatedReceipt?.status, "PENDING");

    const enrollment = await prisma.enrollment.findFirst({
      where: { studentId: data.studentA.id, courseId: unpublishedCourse.id, tenantId: data.tenantA.id },
    });
    assert.equal(enrollment, null);
  });

  it("rejects approval of receipt by student", async () => {
    const { prisma } = await import("./setup");
    const receipt = await prisma.paymentReceipt.create({
      data: {
        studentId: data.studentA.id,
        courseId: data.courseA.id,
        amount: data.courseA.price,
        receiptImageUrl: `tenants/${data.tenantA.id}/receipts/test.pdf`,
        tenantId: data.tenantA.id,
        status: "PENDING",
      },
    });

    const studentAgent = await asStudent(data.studentA.email, data.studentA.password, data.tenantA.subdomain);
    const res = await studentAgent
      .post(`/api/v1/payments/${receipt.id}/approve`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(res.status, 403);
  });

  it("rejects double approval of the same receipt", async () => {
    const { prisma } = await import("./setup");
    const receipt = await prisma.paymentReceipt.create({
      data: {
        studentId: data.studentA.id,
        courseId: data.courseA.id,
        amount: data.courseA.price,
        receiptImageUrl: `tenants/${data.tenantA.id}/receipts/test.pdf`,
        tenantId: data.tenantA.id,
        status: "PENDING",
      },
    });

    const adminAgent = await asAdmin();
    const firstRes = await adminAgent
      .post(`/api/v1/payments/${receipt.id}/approve`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(firstRes.status, 200);

    const secondRes = await adminAgent
      .post(`/api/v1/payments/${receipt.id}/approve`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(secondRes.status, 404);
  });

  it("rejection flow leaves receipt rejected and no enrollment", async () => {
    const { prisma } = await import("./setup");
    const receipt = await prisma.paymentReceipt.create({
      data: {
        studentId: data.studentA.id,
        courseId: data.courseA.id,
        amount: data.courseA.price,
        receiptImageUrl: `tenants/${data.tenantA.id}/receipts/test.pdf`,
        tenantId: data.tenantA.id,
        status: "PENDING",
      },
    });

    const adminAgent = await asAdmin();
    const res = await adminAgent
      .post(`/api/v1/payments/${receipt.id}/reject`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.status, "REJECTED");

    const enrollment = await prisma.enrollment.findFirst({
      where: { studentId: data.studentA.id, courseId: data.courseA.id },
    });
    assert.equal(enrollment, null);
  });

  it("rejecting a pending receipt never resets an exhausted coupon counter", async () => {
    const { prisma } = await import("./setup");
    const coupon = await prisma.coupon.create({
      data: {
        code: "EXHAUSTED",
        discountType: "FIXED",
        discountValue: 10,
        maxUses: 1,
        usedCount: 1,
        tenantId: data.tenantA.id,
      },
    });

    const receipt = await prisma.paymentReceipt.create({
      data: {
        studentId: data.studentA.id,
        courseId: data.courseA.id,
        amount: 90,
        receiptImageUrl: `tenants/${data.tenantA.id}/receipts/test.pdf`,
        tenantId: data.tenantA.id,
        status: "PENDING",
        couponId: coupon.id,
      },
    });

    const adminAgent = await asAdmin();
    const res = await adminAgent
      .post(`/api/v1/payments/${receipt.id}/reject`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(res.status, 200);

    const after = await prisma.coupon.findUnique({ where: { id: coupon.id } });
    assert.equal(after?.usedCount, 1, "rejecting a PENDING receipt must not decrement coupon usage");
  });

  it("rejects a manual receipt that declares the PAYMOB gateway method", async () => {
    const studentAgent = await asStudent(data.studentA.email, data.studentA.password, data.tenantA.subdomain);
    const res = await studentAgent
      .post("/api/v1/payments/receipts")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        courseId: data.courseA.id,
        amount: data.courseA.price,
        receiptImageUrl: `tenants/${data.tenantA.id}/receipts/test.pdf`,
        paymentMethod: "PAYMOB",
        idempotencyKey: "manual-paymob-1",
      });
    assert.equal(res.status, 400);
  });

  it("refund approval marks the receipt REFUNDED, suspends enrollment, and restores the coupon", async () => {
    const { prisma } = await import("./setup");
    const coupon = await prisma.coupon.create({
      data: {
        code: "REFUND10",
        discountType: "FIXED",
        discountValue: 10,
        maxUses: 5,
        usedCount: 0,
        tenantId: data.tenantA.id,
      },
    });

    const studentAgent = await asStudent(data.studentA.email, data.studentA.password, data.tenantA.subdomain);

    const submitRes = await studentAgent
      .post("/api/v1/payments/receipts")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        courseId: data.courseA.id,
        amount: 90,
        couponCode: "REFUND10",
        receiptImageUrl: `tenants/${data.tenantA.id}/receipts/refund.pdf`,
        idempotencyKey: "refund-flow-1",
      });
    assert.equal(submitRes.status, 201);
    const receiptId = submitRes.body.receipt.id as string;

    const adminAgent = await asAdmin();
    const approveRes = await adminAgent
      .post(`/api/v1/payments/${receiptId}/approve`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(approveRes.status, 200);

    const couponAfterApprove = await prisma.coupon.findUnique({ where: { id: coupon.id } });
    assert.equal(couponAfterApprove?.usedCount, 1);

    const refundReqRes = await studentAgent
      .post(`/api/v1/payments/${receiptId}/refund`)
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ reason: "لم يعجبني الكورس" });
    assert.equal(refundReqRes.status, 201);
    const refundId = refundReqRes.body.refund.id as string;

    const approveRefundRes = await adminAgent
      .post(`/api/v1/payments/refunds/${refundId}/approve`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(approveRefundRes.status, 200);

    const finalReceipt = await prisma.paymentReceipt.findUnique({ where: { id: receiptId } });
    assert.equal(finalReceipt?.status, "REFUNDED");

    const enrollment = await prisma.enrollment.findFirst({
      where: { studentId: data.studentA.id, courseId: data.courseA.id },
    });
    assert.equal(enrollment?.status, "SUSPENDED");

    const couponAfterRefund = await prisma.coupon.findUnique({ where: { id: coupon.id } });
    assert.equal(couponAfterRefund?.usedCount, 0);
  });

  it("allows a rejected refund request to be re-opened by the student", async () => {
    const { prisma } = await import("./setup");
    const receipt = await prisma.paymentReceipt.create({
      data: {
        studentId: data.studentA.id,
        courseId: data.courseA.id,
        amount: 100,
        receiptImageUrl: `tenants/${data.tenantA.id}/receipts/test.pdf`,
        tenantId: data.tenantA.id,
        status: "APPROVED",
      },
    });

    const studentAgent = await asStudent(data.studentA.email, data.studentA.password, data.tenantA.subdomain);
    const adminAgent = await asAdmin();

    const first = await studentAgent
      .post(`/api/v1/payments/${receipt.id}/refund`)
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ reason: "first" });
    assert.equal(first.status, 201);

    const rejectRes = await adminAgent
      .post(`/api/v1/payments/refunds/${first.body.refund.id}/reject`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(rejectRes.status, 200);

    const second = await studentAgent
      .post(`/api/v1/payments/${receipt.id}/refund`)
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ reason: "second" });
    assert.equal(second.status, 201);

    const refund = await prisma.refundRequest.findUnique({ where: { receiptId: receipt.id } });
    assert.equal(refund?.status, "PENDING");
  });

  it("rejects cross-tenant payment access", async () => {
    const { prisma } = await import("./setup");
    const receipt = await prisma.paymentReceipt.create({
      data: {
        studentId: data.studentB.id,
        courseId: data.courseB.id,
        amount: data.courseB.price,
        receiptImageUrl: `tenants/${data.tenantB.id}/receipts/test.pdf`,
        tenantId: data.tenantB.id,
        status: "PENDING",
      },
    });

    const adminAgent = await asAdmin();
    const res = await adminAgent
      .post(`/api/v1/payments/${receipt.id}/approve`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(res.status, 404);
  });

  it("handles concurrent approval requests safely", async () => {
    const { prisma } = await import("./setup");
    const receipt = await prisma.paymentReceipt.create({
      data: {
        studentId: data.studentA.id,
        courseId: data.courseA.id,
        amount: data.courseA.price,
        receiptImageUrl: `tenants/${data.tenantA.id}/receipts/test.pdf`,
        tenantId: data.tenantA.id,
        status: "PENDING",
      },
    });

    const adminAgent = await asAdmin();

    // Fire two approval requests concurrently for the same pending receipt.
    const [first, second] = await Promise.all([
      adminAgent
        .post(`/api/v1/payments/${receipt.id}/approve`)
        .set("x-tenant-subdomain", data.tenantA.subdomain),
      adminAgent
        .post(`/api/v1/payments/${receipt.id}/approve`)
        .set("x-tenant-subdomain", data.tenantA.subdomain),
    ]);

    // The application may return 200 for one or both requests (idempotent update)
    // but must never crash or create duplicate enrollments.
    const statuses = [first.status, second.status].sort();
    assert.ok(
      statuses.every((s) => s === 200 || s === 404),
      `Expected 200 or 404 statuses, got ${statuses.join(", ")}`
    );
    assert.ok(
      first.status === 200 || second.status === 200,
      "At least one concurrent approval should succeed"
    );

    const updatedReceipt = await prisma.paymentReceipt.findUnique({
      where: { id: receipt.id },
    });
    assert.equal(updatedReceipt?.status, "APPROVED");

    const enrollments = await prisma.enrollment.findMany({
      where: { studentId: data.studentA.id, courseId: data.courseA.id, tenantId: data.tenantA.id },
    });
    assert.equal(enrollments.length, 1);
    assert.equal(enrollments[0].status, "ACTIVE");
  });

  it("lesson-specific coupon: validates only for target lesson and applies correct discount", async () => {
    const { prisma } = await import("./setup");

    // Upgrade tenant to ULTRA to allow per-lesson sales
    await prisma.tenant.update({
      where: { id: data.tenantA.id },
      data: { plan: "ULTRA" },
    });

    // Set lesson price and individual sale
    await prisma.lesson.update({
      where: { id: data.lessonA.id },
      data: { price: 50, isAvailableIndividually: true },
    });

    const adminAgent = await asAdmin();
    const studentAgent = await asStudent(data.studentA.email, data.studentA.password, data.tenantA.subdomain);

    // 1. Admin creates coupon targeted specifically to lessonA
    const createRes = await adminAgent
      .post("/api/v1/coupons")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        code: "LESSON50OFF",
        discountType: "PERCENTAGE",
        discountValue: 50,
        courseId: data.courseA.id,
        lessonId: data.lessonA.id,
      });
    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.coupon.lessonId, data.lessonA.id);

    // 2. Validate coupon on whole course without lessonId -> must fail
    const validateCourseRes = await studentAgent
      .post("/api/v1/coupons/validate")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        code: "LESSON50OFF",
        courseId: data.courseA.id,
      });
    assert.equal(validateCourseRes.status, 400);

    // 3. Validate coupon on correct lesson -> must succeed (50% of 50 = 25 discount, 25 final)
    const validateLessonRes = await studentAgent
      .post("/api/v1/coupons/validate")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        code: "LESSON50OFF",
        courseId: data.courseA.id,
        lessonId: data.lessonA.id,
      });
    assert.equal(validateLessonRes.status, 200);
    assert.equal(validateLessonRes.body.valid, true);
    assert.equal(validateLessonRes.body.originalPrice, 50);
    assert.equal(validateLessonRes.body.discountAmount, 25);
    assert.equal(validateLessonRes.body.finalAmount, 25);

    // 4. Submit receipt with discounted price 25 for the lesson
    const receiptRes = await studentAgent
      .post("/api/v1/payments/receipts")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        courseId: data.courseA.id,
        lessonId: data.lessonA.id,
        amount: 25,
        couponCode: "LESSON50OFF",
        receiptImageUrl: `tenants/${data.tenantA.id}/receipts/lesson-test.pdf`,
        idempotencyKey: "lesson-coupon-flow-1",
      });
    assert.equal(receiptRes.status, 201);
    assert.equal(receiptRes.body.receipt.lessonId, data.lessonA.id);
    assert.equal(receiptRes.body.receipt.couponId, createRes.body.coupon.id);
  });
});
