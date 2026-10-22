import "./env";
import { protectedCourseContent } from "../utils/courseRights";
import { reversePaymentEntitlements, withRefundTransaction } from "../utils/paymentEntitlements";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createAgent, login, prisma, seedTestData, activateTenantPlan } from "./setup";

describe("Module-level sales", () => {
  it("persists an independently purchasable module price", async () => {
    const seed = await seedTestData();
    await prisma.tenant.update({ where: { id: seed.tenantA.id }, data: { plan: "ULTRA" } });
    const teacher = createAgent();
    await login(teacher, seed.tenantAdminA.email, seed.tenantAdminA.password, seed.tenantA.subdomain);

    const update = await teacher
      .put(`/api/v1/courses/modules/${seed.moduleA.id}`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain)
      .send({ isIndependentlyPurchasable: true, price: 75 });

    assert.equal(update.status, 200);
    assert.equal(update.body.module.isIndependentlyPurchasable, true);
    assert.equal(Number(update.body.module.price), 75);
  });

  it("validates price, plan eligibility, and tenant ownership", async () => {
    const seed = await seedTestData();
    await activateTenantPlan(seed.tenantA.id);
    const teacher = createAgent();
    await login(teacher, seed.tenantAdminA.email, seed.tenantAdminA.password, seed.tenantA.subdomain);

    const blockedByPlan = await teacher.put(`/api/v1/courses/modules/${seed.moduleA.id}`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain)
      .send({ isIndependentlyPurchasable: true, price: 75 });
    assert.equal(blockedByPlan.status, 403);

    await prisma.tenant.update({ where: { id: seed.tenantA.id }, data: { plan: "ULTRA" } });
    for (const invalidPrice of [undefined, 0, -5, "not-a-price"]) {
      const invalid = await teacher.put(`/api/v1/courses/modules/${seed.moduleA.id}`)
        .set("x-tenant-subdomain", seed.tenantA.subdomain)
        .send({ isIndependentlyPurchasable: true, price: invalidPrice });
      assert.equal(invalid.status, 400);
    }

    const foreignModuleRecord = await prisma.module.create({
      data: { title: "Foreign module", courseId: seed.courseB.id, tenantId: seed.tenantB.id },
    });
    const foreignModule = await teacher.put(`/api/v1/courses/modules/${foreignModuleRecord.id}`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain)
      .send({ isIndependentlyPurchasable: true, price: 75 });
    assert.equal(foreignModule.status, 404);

    const individualLessonUpdate = await teacher.put(`/api/v1/courses/modules/lessons/${seed.lessonA.id}`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain)
      .send({ isAvailableIndividually: true, price: 75 });
    assert.equal(individualLessonUpdate.status, 400);
    const individualLessonCreate = await teacher.post(`/api/v1/courses/modules/${seed.moduleA.id}/lessons`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain)
      .send({ title: "Individual sale is retired", isAvailableIndividually: true, price: 75 });
    assert.equal(individualLessonCreate.status, 400);
  });

  it("grants access only after an approved module payment", async () => {
    const seed = await seedTestData();
    await prisma.tenant.update({ where: { id: seed.tenantA.id }, data: { plan: "ULTRA" } });
    const teacher = createAgent();
    await login(teacher, seed.tenantAdminA.email, seed.tenantAdminA.password, seed.tenantA.subdomain);
    const configured = await teacher.put(`/api/v1/courses/modules/${seed.moduleA.id}`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain)
      .send({ isIndependentlyPurchasable: true, price: 75 });
    assert.equal(configured.status, 200);
    const siblingModule = await prisma.module.create({ data: { title: "Sibling", courseId: seed.courseA.id, tenantId: seed.tenantA.id } });
    const siblingLesson = await prisma.lesson.create({ data: { title: "Locked lesson", moduleId: siblingModule.id, tenantId: seed.tenantA.id, videoUrl: `tenants/${seed.tenantA.id}/courses/${seed.courseA.id}/locked.mp4` } });
    await prisma.lesson.update({ where: { id: seed.lessonA.id }, data: { videoUrl: `tenants/${seed.tenantA.id}/courses/${seed.courseA.id}/module.mp4` } });
    const nextModuleLesson = await prisma.lesson.create({
      data: { title: "Next unit lesson", order: 1, moduleId: seed.moduleA.id, tenantId: seed.tenantA.id, videoUrl: `tenants/${seed.tenantA.id}/courses/${seed.courseA.id}/next.mp4` },
    });

    const student = createAgent();
    await login(student, seed.studentA.email, seed.studentA.password, seed.tenantA.subdomain);
    const pending = await student.post("/api/v1/payments/receipts")
      .set("x-tenant-subdomain", seed.tenantA.subdomain)
      .send({
        courseId: seed.courseA.id,
        moduleId: seed.moduleA.id,
        amount: 75,
        receiptImageUrl: `tenants/${seed.tenantA.id}/receipts/module.png`,
        paymentMethod: "VODAFONE_CASH",
        idempotencyKey: "module-sale-payment",
      });

    assert.equal(pending.status, 201, JSON.stringify(pending.body));
    assert.equal(pending.body.receipt.moduleId, seed.moduleA.id);
    assert.equal(await prisma.moduleEnrollment.count({ where: { studentId: seed.studentA.id } }), 0);

    const approved = await teacher.post(`/api/v1/payments/${pending.body.receipt.id}/approve`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain);
    assert.equal(approved.status, 200, JSON.stringify(approved.body));
    assert.equal(await prisma.moduleEnrollment.count({ where: { studentId: seed.studentA.id, moduleId: seed.moduleA.id } }), 1);

    await prisma.paymentReceipt.update({ where: { id: pending.body.receipt.id }, data: { status: "REFUNDED" } });
    await prisma.moduleEnrollment.updateMany({
      where: { studentId: seed.studentA.id, moduleId: seed.moduleA.id },
      data: { status: "SUSPENDED" },
    });
    const repurchase = await student.post("/api/v1/payments/receipts")
      .set("x-tenant-subdomain", seed.tenantA.subdomain)
      .send({
        courseId: seed.courseA.id,
        moduleId: seed.moduleA.id,
        amount: 75,
        receiptImageUrl: `tenants/${seed.tenantA.id}/receipts/module-repurchase.png`,
        paymentMethod: "VODAFONE_CASH",
        idempotencyKey: "module-sale-repurchase",
      });
    assert.equal(repurchase.status, 201, JSON.stringify(repurchase.body));
    const repurchaseApproved = await teacher.post(`/api/v1/payments/${repurchase.body.receipt.id}/approve`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain);
    assert.equal(repurchaseApproved.status, 200, JSON.stringify(repurchaseApproved.body));

    const moduleStream = await student.get(`/api/v1/lessons/${seed.lessonA.id}/stream-url`).set("x-tenant-subdomain", seed.tenantA.subdomain);
    assert.equal(moduleStream.status, 200);
    const firstQuiz = await prisma.quiz.create({ data: { title: "First lesson quiz", lessonId: seed.lessonA.id, tenantId: seed.tenantA.id } });
    await prisma.course.update({ where: { id: seed.courseA.id }, data: { requireQuizToUnlockNextLesson: true } });
    const nextModuleStream = await student.get(`/api/v1/lessons/${nextModuleLesson.id}/stream-url`).set("x-tenant-subdomain", seed.tenantA.subdomain);
    const siblingStream = await student.get(`/api/v1/lessons/${siblingLesson.id}/stream-url`).set("x-tenant-subdomain", seed.tenantA.subdomain);
    assert.equal(nextModuleStream.status, 403);
    assert.equal(nextModuleStream.body.code, "PREVIOUS_QUIZ_REQUIRED");
    assert.equal(siblingStream.status, 403);
    await prisma.quizResult.create({
      data: { score: 100, passed: true, totalPoints: 1, earnedPoints: 1, studentId: seed.studentA.id, quizId: firstQuiz.id, tenantId: seed.tenantA.id },
    });

    const archivedModule = await teacher.delete(`/api/v1/courses/modules/${seed.moduleA.id}`).set("x-tenant-subdomain", seed.tenantA.subdomain);
    assert.equal(archivedModule.status, 409);
    const archivedCourse = await teacher.post(`/api/v1/courses/${seed.courseA.id}/archive`).set("x-tenant-subdomain", seed.tenantA.subdomain);
    assert.equal(archivedCourse.status, 200);
    const afterArchive = await student.get(`/api/v1/lessons/${seed.lessonA.id}/stream-url`).set("x-tenant-subdomain", seed.tenantA.subdomain);
    assert.equal(afterArchive.status, 200);
    const progressAfterArchive = await student.post(`/api/v1/progress/lessons/${seed.lessonA.id}/watch`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain)
      .send({ watchedSeconds: 120 });
    assert.equal(progressAfterArchive.status, 200, JSON.stringify(progressAfterArchive.body));
    const archivedCoursePage = await student.get(`/api/v1/public/tenants/${seed.tenantA.subdomain}/courses/${seed.courseA.id}`);
    assert.equal(archivedCoursePage.status, 200);
    assert.ok((archivedCoursePage.body.course.modules as Array<{ id: string }>).some((item) => item.id === seed.moduleA.id));
  });
  it("protects module content and refunds only its own purchase scope", async () => {
    const seed = await seedTestData();
    await prisma.moduleEnrollment.create({data:{studentId:seed.studentA.id,moduleId:seed.moduleA.id,tenantId:seed.tenantA.id}});
    const protection = await protectedCourseContent(prisma,seed.tenantA.id,seed.courseA.id);
    assert.equal(protection.fullCourse,false);
    assert.ok(protection.moduleIds.has(seed.moduleA.id));
    assert.ok(protection.lessonIds.has(seed.lessonA.id));
    await prisma.enrollment.create({data:{studentId:seed.studentA.id,courseId:seed.courseA.id,tenantId:seed.tenantA.id}});
    const moduleReceipt = await prisma.paymentReceipt.create({data:{studentId:seed.studentA.id,tenantId:seed.tenantA.id,courseId:seed.courseA.id,moduleId:seed.moduleA.id,amount:75,status:"APPROVED",receiptImageUrl:"receipt.jpg"}});
    await withRefundTransaction(tx=>reversePaymentEntitlements(tx,moduleReceipt),seed.tenantA.id);
    assert.equal((await prisma.moduleEnrollment.findFirstOrThrow({where:{studentId:seed.studentA.id}})).status,"SUSPENDED");
    assert.equal((await prisma.enrollment.findFirstOrThrow({where:{studentId:seed.studentA.id}})).status,"ACTIVE");
  });

});
