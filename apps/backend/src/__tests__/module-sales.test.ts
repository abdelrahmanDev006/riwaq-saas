import "./env";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createAgent, login, prisma, seedTestData } from "./setup";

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
    const activePro = { plan: "PRO" as const, status: "ACTIVE" as const, currentPeriodEnd: new Date(Date.now() + 86400000) };
    await prisma.tenantSubscription.upsert({
      where: { tenantId: seed.tenantA.id },
      create: { tenantId: seed.tenantA.id, ...activePro },
      update: activePro,
    });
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
    assert.equal(archivedModule.status, 200);
    const archivedCourse = await teacher.delete(`/api/v1/courses/${seed.courseA.id}`).set("x-tenant-subdomain", seed.tenantA.subdomain);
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

  it("searches coupon codes literally within the academy and paginates only matches", async () => {
    const seed = await seedTestData();
    const teacher = createAgent();
    await login(teacher, seed.tenantAdminA.email, seed.tenantAdminA.password, seed.tenantA.subdomain);
    await prisma.coupon.createMany({
      data: [
        { tenantId: seed.tenantA.id, code: "CLASS_25" },
        { tenantId: seed.tenantA.id, code: "CLASSX25" },
        { tenantId: seed.tenantB.id, code: "CLASS_50" },
      ].map((item) => ({ ...item, discountType: "PERCENTAGE", discountValue: 25, maxUses: 5 })),
    });
    const response = await teacher.get("/api/v1/coupons?q=class_&limit=1")
      .set("x-tenant-subdomain", seed.tenantA.subdomain);
    assert.equal(response.status, 200);
    assert.equal(response.body.meta.total, 1);
    assert.deepEqual(response.body.coupons.map((item: { code: string }) => item.code), ["CLASS_25"]);
  });

  it("supports module-specific coupons and validates scope during checkout", async () => {
    const seed = await seedTestData();
    await prisma.tenant.update({ where: { id: seed.tenantA.id }, data: { plan: "ULTRA" } });
    const teacher = createAgent();
    await login(teacher, seed.tenantAdminA.email, seed.tenantAdminA.password, seed.tenantA.subdomain);

    // Make module independently purchasable at 100 EGP
    await teacher
      .put(`/api/v1/courses/modules/${seed.moduleA.id}`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain)
      .send({ isIndependentlyPurchasable: true, price: 100 });

    // Create another module in courseA
    const otherModule = await prisma.module.create({
      data: {
        title: "Other Module",
        courseId: seed.courseA.id,
        tenantId: seed.tenantA.id,
        isIndependentlyPurchasable: true,
        price: 80,
      },
    });

    // 1. Create a module-specific coupon (30% discount on moduleA)
    const createRes = await teacher
      .post("/api/v1/coupons")
      .set("x-tenant-subdomain", seed.tenantA.subdomain)
      .send({
        code: "MOD30OFF",
        discountType: "PERCENTAGE",
        discountValue: 30,
        courseId: seed.courseA.id,
        moduleId: seed.moduleA.id,
      });

    assert.equal(createRes.status, 201, JSON.stringify(createRes.body));
    assert.equal(createRes.body.coupon.moduleId, seed.moduleA.id);
    assert.equal(createRes.body.coupon.module.id, seed.moduleA.id);

    // 2. Validate student
    const student = createAgent();
    await login(student, seed.studentA.email, seed.studentA.password, seed.tenantA.subdomain);

    // Should succeed on target module
    const validateTarget = await student
      .post("/api/v1/coupons/validate")
      .set("x-tenant-subdomain", seed.tenantA.subdomain)
      .send({
        code: "MOD30OFF",
        courseId: seed.courseA.id,
        moduleId: seed.moduleA.id,
      });

    assert.equal(validateTarget.status, 200, JSON.stringify(validateTarget.body));
    assert.equal(validateTarget.body.valid, true);
    assert.equal(validateTarget.body.originalPrice, 100);
    assert.equal(validateTarget.body.discountAmount, 30);
    assert.equal(validateTarget.body.finalAmount, 70);

    // Should fail on other module
    const validateOtherMod = await student
      .post("/api/v1/coupons/validate")
      .set("x-tenant-subdomain", seed.tenantA.subdomain)
      .send({
        code: "MOD30OFF",
        courseId: seed.courseA.id,
        moduleId: otherModule.id,
      });

    assert.equal(validateOtherMod.status, 400);

    // Should fail on full course
    const validateFullCourse = await student
      .post("/api/v1/coupons/validate")
      .set("x-tenant-subdomain", seed.tenantA.subdomain)
      .send({
        code: "MOD30OFF",
        courseId: seed.courseA.id,
      });

    assert.equal(validateFullCourse.status, 400);

    // 3. Receipt checkout with the module coupon
    const receipt = await student
      .post("/api/v1/payments/receipts")
      .set("x-tenant-subdomain", seed.tenantA.subdomain)
      .send({
        courseId: seed.courseA.id,
        moduleId: seed.moduleA.id,
        amount: 70,
        couponCode: "MOD30OFF",
        receiptImageUrl: `tenants/${seed.tenantA.id}/receipts/module-coupon.png`,
        paymentMethod: "VODAFONE_CASH",
        idempotencyKey: "module-coupon-receipt-1",
      });

    assert.equal(receipt.status, 201, JSON.stringify(receipt.body));
    assert.equal(receipt.body.receipt.moduleId, seed.moduleA.id);
    assert.equal(receipt.body.receipt.couponId, createRes.body.coupon.id);
  });
});
