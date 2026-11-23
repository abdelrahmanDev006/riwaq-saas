import "./env";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { prisma, resetDatabase, seedTestData, createAgent, login } from "./setup";

describe("Content soft-delete & payment guards", () => {
  it("REGRESSION: deleting a lesson preserves student progress and hides the lesson", async () => {
    await resetDatabase();
    const seed = await seedTestData();

    await prisma.lessonProgress.create({
      data: {
        studentId: seed.studentA.id,
        lessonId: seed.lessonA.id,
        tenantId: seed.tenantA.id,
        completed: true,
        watchedSeconds: 120,
      },
    });

    const adminAgent = createAgent();
    await login(adminAgent, seed.tenantAdminA.email, seed.tenantAdminA.password, seed.tenantA.subdomain);

    const res = await adminAgent
      .delete(`/api/v1/courses/modules/lessons/${seed.lessonA.id}`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain);
    assert.equal(res.status, 200);

    const lesson = await prisma.lesson.findUnique({ where: { id: seed.lessonA.id } });
    assert.ok(lesson?.deletedAt, "the lesson must be soft-deleted, not removed");

    const progress = await prisma.lessonProgress.findFirst({ where: { lessonId: seed.lessonA.id } });
    assert.ok(progress, "student progress must survive lesson deletion");

    const details = await adminAgent
      .get(`/api/v1/courses/${seed.courseA.id}`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain);
    assert.equal(details.status, 200);
    const moduleA = (details.body.course.modules as Array<{ id: string; lessons: Array<{ id: string }> }>).find(
      (m) => m.id === seed.moduleA.id
    );
    assert.ok(moduleA, "the surviving module is still listed");
    assert.ok(
      !(moduleA.lessons ?? []).some((lesson) => lesson.id === seed.lessonA.id),
      "the deleted lesson must not be listed"
    );
  });

  it("REGRESSION: archiving a module leaves its lessons and progress available to existing buyers", async () => {
    await resetDatabase();
    const seed = await seedTestData();

    await prisma.lessonProgress.create({
      data: {
        studentId: seed.studentA.id,
        lessonId: seed.lessonA.id,
        tenantId: seed.tenantA.id,
        completed: true,
        watchedSeconds: 60,
      },
    });

    const adminAgent = createAgent();
    await login(adminAgent, seed.tenantAdminA.email, seed.tenantAdminA.password, seed.tenantA.subdomain);

    const res = await adminAgent
      .delete(`/api/v1/courses/modules/${seed.moduleA.id}`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain);
    assert.equal(res.status, 200);

    const [moduleRecord, lessonRecord] = await Promise.all([
      prisma.module.findUnique({ where: { id: seed.moduleA.id } }),
      prisma.lesson.findUnique({ where: { id: seed.lessonA.id } }),
    ]);
    assert.ok(moduleRecord?.deletedAt, "module must be soft-deleted");
    assert.equal(lessonRecord?.deletedAt, null, "archiving the module must preserve its lesson records for buyers");

    const progress = await prisma.lessonProgress.findFirst({ where: { lessonId: seed.lessonA.id } });
    assert.ok(progress, "student progress must survive module deletion");

    const details = await adminAgent
      .get(`/api/v1/courses/${seed.courseA.id}`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain);
    assert.equal(details.status, 200);
    assert.ok(
      !(details.body.course.modules as Array<{ id: string }>).some((m) => m.id === seed.moduleA.id),
      "the deleted module must not be listed"
    );
  });

  it("REGRESSION: the same receipt image cannot be reused for another purchase", async () => {
    await resetDatabase();
    const seed = await seedTestData();

    const secondCourse = await prisma.course.create({
      data: {
        title: "Second Course",
        price: 200,
        isPublished: true,
        tenantId: seed.tenantA.id,
      },
    });

    const studentAgent = createAgent();
    await login(studentAgent, seed.studentA.email, seed.studentA.password, seed.tenantA.subdomain);

    const sharedImage = `tenants/${seed.tenantA.id}/receipts/shared-proof.png`;

    const first = await studentAgent
      .post("/api/v1/payments/receipts")
      .set("x-tenant-subdomain", seed.tenantA.subdomain)
      .send({
        courseId: seed.courseA.id,
        amount: seed.courseA.price,
        receiptImageUrl: sharedImage,
        paymentMethod: "VODAFONE_CASH",
        idempotencyKey: "soft-delete-shared-image-1",
      });
    assert.equal(first.status, 201);

    const second = await studentAgent
      .post("/api/v1/payments/receipts")
      .set("x-tenant-subdomain", seed.tenantA.subdomain)
      .send({
        courseId: secondCourse.id,
        amount: 200,
        receiptImageUrl: sharedImage,
        paymentMethod: "VODAFONE_CASH",
        idempotencyKey: "soft-delete-shared-image-2",
      });
    assert.equal(second.status, 409, "reusing the same receipt image must be rejected");
  });

  it("REGRESSION: a historical receipt reversal keeps access when another receipt covers it", async () => {
    await resetDatabase();
    const seed = await seedTestData();

    await prisma.enrollment.create({
      data: {
        studentId: seed.studentA.id,
        courseId: seed.courseA.id,
        tenantId: seed.tenantA.id,
        status: "ACTIVE",
      },
    });

    const [receiptOne, receiptTwo] = await Promise.all([
      prisma.paymentReceipt.create({
        data: {
          studentId: seed.studentA.id,
          courseId: seed.courseA.id,
          tenantId: seed.tenantA.id,
          amount: 100,
          receiptImageUrl: `tenants/${seed.tenantA.id}/receipts/first.png`,
          status: "APPROVED",
        },
      }),
      prisma.paymentReceipt.create({
        data: {
          studentId: seed.studentA.id,
          courseId: seed.courseA.id,
          tenantId: seed.tenantA.id,
          amount: 100,
          receiptImageUrl: `tenants/${seed.tenantA.id}/receipts/second.png`,
          status: "APPROVED",
        },
      }),
    ]);

    const { revokeRefundedReceiptAccess } = await import("../utils/paymentEntitlements");
    await prisma.$transaction(async (tx) => {
      const refunded = await tx.paymentReceipt.update({ where: { id: receiptOne.id }, data: { status: "REFUNDED" } });
      await revokeRefundedReceiptAccess(tx, refunded);
    });

    const enrollmentAfterFirst = await prisma.enrollment.findFirst({
      where: { studentId: seed.studentA.id, courseId: seed.courseA.id, tenantId: seed.tenantA.id },
    });
    assert.equal(
      enrollmentAfterFirst?.status,
      "ACTIVE",
      "enrollment must stay active while another approved receipt exists"
    );

    await prisma.$transaction(async (tx) => {
      const refunded = await tx.paymentReceipt.update({ where: { id: receiptTwo.id }, data: { status: "REFUNDED" } });
      await revokeRefundedReceiptAccess(tx, refunded);
    });

    const enrollmentAfterSecond = await prisma.enrollment.findFirst({
      where: { studentId: seed.studentA.id, courseId: seed.courseA.id, tenantId: seed.tenantA.id },
    });
    assert.equal(
      enrollmentAfterSecond?.status,
      "SUSPENDED",
      "the last refund must suspend the enrollment"
    );
  });
});
