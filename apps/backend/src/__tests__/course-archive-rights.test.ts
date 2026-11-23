import "./env";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  prisma,
  resetDatabase,
  seedTestData,
  createAgent,
  login,
  activateTenantPlan,
} from "./setup";

describe("Course archival rights", () => {
  it("archives protected content and retains buyer detail access while blocking deletion", async () => {
    await resetDatabase();
    const s = await seedTestData();
    await prisma.enrollment.create({
      data: {
        tenantId: s.tenantA.id,
        courseId: s.courseA.id,
        studentId: s.studentA.id,
        status: "ACTIVE",
      },
    });
    const staff = createAgent();
    await login(
      staff,
      s.tenantAdminA.email,
      s.tenantAdminA.password,
      s.tenantA.subdomain,
    );
    const deletion = await staff
      .delete(`/api/v1/courses/${s.courseA.id}`)
      .set("x-tenant-subdomain", s.tenantA.subdomain);
    assert.equal(deletion.status, 409);
    assert.equal(deletion.body.code, "CONTENT_HAS_ACTIVE_RIGHTS");
    const archived = await staff
      .post(`/api/v1/courses/${s.courseA.id}/archive`)
      .set("x-tenant-subdomain", s.tenantA.subdomain);
    assert.equal(archived.status, 200);
    assert.equal(archived.body.course.isArchived, true);
    assert.equal(archived.body.course.isPublished, false);
    const buyer = createAgent();
    await login(
      buyer,
      s.studentA.email,
      s.studentA.password,
      s.tenantA.subdomain,
    );
    const detail = await buyer
      .get(`/api/v1/courses/${s.courseA.id}`)
      .set("x-tenant-subdomain", s.tenantA.subdomain);
    assert.equal(detail.status, 200);
  });
  it("permits drafts at sale quota but serializes concurrent publication", async () => {
    await resetDatabase();
    const s = await seedTestData();
    await prisma.tenant.update({
      where: { id: s.tenantA.id },
      data: { plan: "FREE" },
    });
    await activateTenantPlan(s.tenantA.id);
    const staff = createAgent();
    await login(
      staff,
      s.tenantAdminA.email,
      s.tenantAdminA.password,
      s.tenantA.subdomain,
    );
    const draft = await staff
      .post("/api/v1/courses")
      .set("x-tenant-subdomain", s.tenantA.subdomain)
      .send({ title: "Draft", price: 100 });
    assert.equal(draft.status, 201);
    const published = await staff
      .put(`/api/v1/courses/${draft.body.course.id}`)
      .set("x-tenant-subdomain", s.tenantA.subdomain)
      .send({ isPublished: true });
    assert.equal(published.status, 403);
    assert.equal(published.body.limitReached, true);
  });
});

it("includes archived individual lesson purchases in student dashboard with exact scope", async () => {
  await resetDatabase();
  const s = await seedTestData();
  await prisma.lessonEnrollment.create({
    data: {
      tenantId: s.tenantA.id,
      studentId: s.studentA.id,
      lessonId: s.lessonA.id,
    },
  });
  await prisma.course.update({
    where: { id: s.courseA.id },
    data: { isArchived: true, isPublished: false },
  });
  const student = createAgent();
  await login(
    student,
    s.studentA.email,
    s.studentA.password,
    s.tenantA.subdomain,
  );
  const dashboard = await student
    .get("/api/v1/progress/dashboard")
    .set("x-tenant-subdomain", s.tenantA.subdomain);
  assert.equal(dashboard.status, 200);
  assert.equal(dashboard.body.courses[0]?.id, s.courseA.id);
  assert.equal(dashboard.body.courses[0]?.isArchived, true);
});

it("allows exactly one concurrent publication into the remaining sale slot", async () => {
  await resetDatabase();
  const s = await seedTestData();
  await prisma.tenant.update({
    where: { id: s.tenantA.id },
    data: { plan: "FREE" },
  });
  await activateTenantPlan(s.tenantA.id);
  await prisma.course.update({
    where: { id: s.courseA.id },
    data: { isPublished: false, isArchived: true },
  });
  const drafts = await Promise.all(
    ["One", "Two"].map((title) =>
      prisma.course.create({
        data: { tenantId: s.tenantA.id, title, price: 100 },
      }),
    ),
  );
  const staff = createAgent();
  await login(
    staff,
    s.tenantAdminA.email,
    s.tenantAdminA.password,
    s.tenantA.subdomain,
  );
  const results = await Promise.all(
    drafts.map((c) =>
      staff
        .put(`/api/v1/courses/${c.id}`)
        .set("x-tenant-subdomain", s.tenantA.subdomain)
        .send({ isPublished: true }),
    ),
  );
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 403]);
  assert.equal(
    await prisma.course.count({
      where: { tenantId: s.tenantA.id, isPublished: true, isArchived: false },
    }),
    1,
  );
});
it("protects pending lesson receipt scope while allowing unrelated lesson removal", async () => {
  await resetDatabase();
  const s = await seedTestData();
  const other = await prisma.lesson.create({
    data: {
      tenantId: s.tenantA.id,
      moduleId: s.moduleA.id,
      title: "Other",
      videoUrl: "https://www.youtube.com/watch?v=abcdefghijk",
    },
  });
  await prisma.lesson.update({
    where: { id: s.lessonA.id },
    data: {
      videoUrl: `tenants/${s.tenantA.id}/courses/${s.courseA.id}/lessons/owned.mp4`,
    },
  });
  await prisma.paymentReceipt.create({
    data: {
      tenantId: s.tenantA.id,
      studentId: s.studentA.id,
      courseId: s.courseA.id,
      lessonId: s.lessonA.id,
      amount: 100,
      receiptImageUrl: "fixture",
      status: "PENDING",
    },
  });
  const staff = createAgent();
  await login(
    staff,
    s.tenantAdminA.email,
    s.tenantAdminA.password,
    s.tenantA.subdomain,
  );
  for (const path of [
    `/api/v1/courses/${s.courseA.id}`,
    `/api/v1/courses/modules/${s.moduleA.id}`,
    `/api/v1/courses/modules/lessons/${s.lessonA.id}`,
  ]) {
    const r = await staff
      .delete(path)
      .set("x-tenant-subdomain", s.tenantA.subdomain);
    assert.equal(r.status, 409);
    assert.equal(r.body.code, "CONTENT_HAS_ACTIVE_RIGHTS");
  }
  const video = await staff
    .put(`/api/v1/courses/modules/lessons/${s.lessonA.id}`)
    .set("x-tenant-subdomain", s.tenantA.subdomain)
    .send({ videoUrl: null });
  assert.equal(video.status, 409);
  const otherDelete = await staff
    .delete(`/api/v1/courses/modules/lessons/${other.id}`)
    .set("x-tenant-subdomain", s.tenantA.subdomain);
  assert.equal(otherDelete.status, 200);
  const unpublish = await staff
    .put(`/api/v1/courses/${s.courseA.id}`)
    .set("x-tenant-subdomain", s.tenantA.subdomain)
    .send({ isPublished: false });
  assert.equal(unpublish.status, 409);
});
it("archived partial buyers cannot read free preview lessons they did not buy", async () => {
  await resetDatabase();
  const s = await seedTestData();
  const other = await prisma.lesson.create({
    data: {
      tenantId: s.tenantA.id,
      moduleId: s.moduleA.id,
      title: "Free other",
      isFreePreview: true,
      videoUrl: `tenants/${s.tenantA.id}/courses/${s.courseA.id}/lessons/other.mp4`,
    },
  });
  await prisma.lessonEnrollment.create({
    data: {
      tenantId: s.tenantA.id,
      studentId: s.studentA.id,
      lessonId: s.lessonA.id,
    },
  });
  await prisma.course.update({
    where: { id: s.courseA.id },
    data: { isArchived: true, isPublished: false, price: 0 },
  });
  const student = createAgent();
  await login(
    student,
    s.studentA.email,
    s.studentA.password,
    s.tenantA.subdomain,
  );
  const details = await student
    .get(`/api/v1/courses/${s.courseA.id}`)
    .set("x-tenant-subdomain", s.tenantA.subdomain);
  assert.equal(details.status, 200);
  assert.deepEqual(
    details.body.course.modules.flatMap((m: any) =>
      m.lessons.map((l: any) => l.id),
    ),
    [s.lessonA.id],
  );
  const denied = await student
    .get(`/api/v1/lessons/${other.id}/stream-url`)
    .set("x-tenant-subdomain", s.tenantA.subdomain);
  assert.equal(denied.status, 404);
  const status = await student
    .get(`/api/v1/courses/${s.courseA.id}/enrollment-status`)
    .set("x-tenant-subdomain", s.tenantA.subdomain);
  assert.equal(status.body.isEnrolled, false);
  assert.equal(
    await prisma.enrollment.count({ where: { courseId: s.courseA.id } }),
    0,
  );
});
it("settles a pending manual receipt after archival while refusing new receipt submissions", async () => {
  await resetDatabase();
  const s = await seedTestData();
  const receipt = await prisma.paymentReceipt.create({
    data: {
      tenantId: s.tenantA.id,
      studentId: s.studentA.id,
      courseId: s.courseA.id,
      amount: 100,
      receiptImageUrl: "fixture",
      status: "PENDING",
    },
  });
  const staff = createAgent();
  await login(
    staff,
    s.tenantAdminA.email,
    s.tenantAdminA.password,
    s.tenantA.subdomain,
  );
  await staff
    .post(`/api/v1/courses/${s.courseA.id}/archive`)
    .set("x-tenant-subdomain", s.tenantA.subdomain);
  const approved = await staff
    .post(`/api/v1/payments/${receipt.id}/approve`)
    .set("x-tenant-subdomain", s.tenantA.subdomain);
  assert.equal(approved.status, 200);
  assert.equal(
    await prisma.enrollment.count({
      where: { courseId: s.courseA.id, status: "ACTIVE" },
    }),
    1,
  );
  const buyer = createAgent();
  await login(
    buyer,
    s.studentA.email,
    s.studentA.password,
    s.tenantA.subdomain,
  );
  const denied = await buyer
    .post("/api/v1/payments/receipts")
    .set("x-tenant-subdomain", s.tenantA.subdomain)
    .send({
      courseId: s.courseA.id,
      amount: 100,
      receiptImageUrl: `tenants/${s.tenantA.id}/receipts/new.pdf`,
      idempotencyKey: "new-archived",
    });
  assert.equal(denied.status, 404);
});
it("serializes new receipt submission with course deletion and archival", async () => {
  for (const action of ["delete", "archive"] as const) {
    await resetDatabase();
    const s = await seedTestData();
    const student = createAgent(),
      staff = createAgent();
    await login(
      student,
      s.studentA.email,
      s.studentA.password,
      s.tenantA.subdomain,
    );
    await login(
      staff,
      s.tenantAdminA.email,
      s.tenantAdminA.password,
      s.tenantA.subdomain,
    );
    const sale = student
      .post("/api/v1/payments/receipts")
      .set("x-tenant-subdomain", s.tenantA.subdomain)
      .send({
        courseId: s.courseA.id,
        amount: 100,
        receiptImageUrl: `tenants/${s.tenantA.id}/receipts/concurrency.pdf`,
        idempotencyKey: `race-${action}`,
      });
    const mutation =
      action === "delete"
        ? staff.delete(`/api/v1/courses/${s.courseA.id}`)
        : staff.post(`/api/v1/courses/${s.courseA.id}/archive`);
    const [purchase, change] = await Promise.all([
      sale,
      mutation.set("x-tenant-subdomain", s.tenantA.subdomain),
    ]);
    assert.ok(
      [201, 404, 409].includes(purchase.status),
      `purchase ${purchase.status}`,
    );
    const course = await prisma.course.findUniqueOrThrow({
      where: { id: s.courseA.id },
    });
    const receipts = await prisma.paymentReceipt.count({
      where: { courseId: s.courseA.id },
    });
    if (action === "delete") {
      assert.ok([200, 409].includes(change.status));
      if (receipts) assert.equal(course.deletedAt, null);
    } else {
      assert.equal(change.status, 200);
      assert.equal(course.isArchived, true);
      assert.equal(course.isPublished, false);
    }
  }
});

it("protects attachments, quiz replacement and new sequential locks for suspended buyers", async () => {
  await resetDatabase();
  const s = await seedTestData();
  const attachment = await prisma.attachment.create({
    data: {
      tenantId: s.tenantA.id,
      lessonId: s.lessonA.id,
      title: "Paid handout",
      fileUrl: `tenants/${s.tenantA.id}/attachments/paid.pdf`,
    },
  });
  const quiz = await prisma.quiz.create({
    data: {
      tenantId: s.tenantA.id,
      lessonId: s.lessonA.id,
      title: "Paid quiz",
      questions: { create: { questionText: "Explain.", type: "ESSAY", sampleAnswer: "Fixture answer." } },
    },
    include: { questions: true },
  });
  await prisma.enrollment.create({
    data: {
      tenantId: s.tenantA.id,
      courseId: s.courseA.id,
      studentId: s.studentA.id,
    },
  });
  await prisma.user.update({
    where: { id: s.studentA.id },
    data: { isSuspended: true },
  });
  const staff = createAgent();
  await login(
    staff,
    s.tenantAdminA.email,
    s.tenantAdminA.password,
    s.tenantA.subdomain,
  );
  for (const path of [
    `/api/v1/lessons/attachments/${attachment.id}`,
    `/api/v1/lessons/${s.lessonA.id}/quiz`,
  ]) {
    const deletion = await staff
      .delete(path)
      .set("x-tenant-subdomain", s.tenantA.subdomain);
    assert.equal(deletion.status, 409);
    assert.equal(deletion.body.code, "CONTENT_HAS_ACTIVE_RIGHTS");
  }
  const lock = await staff
    .put(`/api/v1/courses/${s.courseA.id}`)
    .set("x-tenant-subdomain", s.tenantA.subdomain)
    .send({ requireQuizToUnlockNextLesson: true });
  assert.equal(lock.status, 409);
  const replacement = await staff
    .post(`/api/v1/lessons/${s.lessonA.id}/quiz`)
    .set("x-tenant-subdomain", s.tenantA.subdomain)
    .send({
      title: "Replacement",
      questions: [
        {
          questionText: "Which?",
          type: "MCQ",
          points: 1,
          options: [
            { optionText: "Yes", isCorrect: true },
            { optionText: "No", isCorrect: false },
          ],
        },
      ],
    });
  assert.equal(replacement.status, 409);
  const timingUpdate = await staff
    .post(`/api/v1/lessons/${s.lessonA.id}/quiz`)
    .set("x-tenant-subdomain", s.tenantA.subdomain)
    .send({ title: quiz.title, passingScore: quiz.passingScore, timeLimitMinutes: 15, questions: quiz.questions });
  assert.equal(timingUpdate.status, 200, JSON.stringify(timingUpdate.body));
  assert.equal(timingUpdate.body.quiz.timeLimitMinutes, 15);
  assert.equal(timingUpdate.body.quiz.questions[0].id, quiz.questions[0].id);
  const metadata = await staff
    .put(`/api/v1/courses/${s.courseA.id}`)
    .set("x-tenant-subdomain", s.tenantA.subdomain)
    .send({ title: "Corrected title" });
  assert.equal(metadata.status, 200);
});
it("cancelled rights and refunded receipts permit soft deletion while preserving finance records", async () => {
  await resetDatabase();
  const s = await seedTestData();
  await prisma.enrollment.create({
    data: {
      tenantId: s.tenantA.id,
      courseId: s.courseA.id,
      studentId: s.studentA.id,
      status: "CANCELLED",
    },
  });
  const receipt = await prisma.paymentReceipt.create({
    data: {
      tenantId: s.tenantA.id,
      courseId: s.courseA.id,
      studentId: s.studentA.id,
      amount: 100,
      receiptImageUrl: "fixture",
      status: "REFUNDED",
    },
  });
  const staff = createAgent();
  await login(
    staff,
    s.tenantAdminA.email,
    s.tenantAdminA.password,
    s.tenantA.subdomain,
  );
  const deletion = await staff
    .delete(`/api/v1/courses/${s.courseA.id}`)
    .set("x-tenant-subdomain", s.tenantA.subdomain);
  assert.equal(deletion.status, 200);
  assert.ok(
    await prisma.paymentReceipt.findUnique({ where: { id: receipt.id } }),
  );
});

it("retains archived buyer stream access after billing expiry and hides guests", async () => {
  await resetDatabase();
  const s = await seedTestData();
  await prisma.lesson.update({
    where: { id: s.lessonA.id },
    data: {
      videoUrl: `tenants/${s.tenantA.id}/courses/${s.courseA.id}/lessons/retained.mp4`,
      isFreePreview: true,
    },
  });
  await prisma.enrollment.create({
    data: {
      tenantId: s.tenantA.id,
      courseId: s.courseA.id,
      studentId: s.studentA.id,
    },
  });
  const staff = createAgent(),
    student = createAgent(),
    guest = createAgent();
  await login(
    staff,
    s.tenantAdminA.email,
    s.tenantAdminA.password,
    s.tenantA.subdomain,
  );
  await login(
    student,
    s.studentA.email,
    s.studentA.password,
    s.tenantA.subdomain,
  );
  await staff
    .post(`/api/v1/courses/${s.courseA.id}/archive`)
    .set("x-tenant-subdomain", s.tenantA.subdomain);
  await prisma.tenantSubscription.update({
    where: { tenantId: s.tenantA.id },
    data: {
      status: "EXPIRED",
      currentPeriodEnd: new Date(Date.now() - 7 * 86400000),
    },
  });
  const path = `/api/v1/lessons/${s.lessonA.id}/stream-url`;
  assert.equal(
    (await student.get(path).set("x-tenant-subdomain", s.tenantA.subdomain))
      .status,
    200,
  );
  assert.equal(
    (await guest.get(path).set("x-tenant-subdomain", s.tenantA.subdomain))
      .status,
    404,
  );
});

it("staff course pages show mixed protected flags without changing student projections", async () => {
  await resetDatabase();
  const s = await seedTestData();
  const draft = await prisma.course.create({
    data: { tenantId: s.tenantA.id, title: "Unprotected draft", price: 100 },
  });
  await prisma.lessonEnrollment.create({
    data: {
      tenantId: s.tenantA.id,
      studentId: s.studentA.id,
      lessonId: s.lessonA.id,
    },
  });
  const staff = createAgent(),
    student = createAgent();
  await login(
    staff,
    s.tenantAdminA.email,
    s.tenantAdminA.password,
    s.tenantA.subdomain,
  );
  await login(
    student,
    s.studentA.email,
    s.studentA.password,
    s.tenantA.subdomain,
  );
  const list = await staff
    .get("/api/v1/courses")
    .set("x-tenant-subdomain", s.tenantA.subdomain);
  assert.equal(list.status, 200);
  assert.equal(
    list.body.courses.find((c: any) => c.id === s.courseA.id)
      .hasProtectedAccess,
    true,
  );
  assert.equal(
    list.body.courses.find((c: any) => c.id === draft.id).hasProtectedAccess,
    false,
  );
  const studentList = await student
    .get("/api/v1/courses")
    .set("x-tenant-subdomain", s.tenantA.subdomain);
  assert.equal(studentList.status, 200);
  assert.equal("hasProtectedAccess" in studentList.body.courses[0], false);
});
it("coupon validation refuses archived courses and their lessons", async () => {
  await resetDatabase();
  const s = await seedTestData();
  await prisma.tenant.update({
    where: { id: s.tenantA.id },
    data: { plan: "ULTRA" },
  });
  await activateTenantPlan(s.tenantA.id);
  await prisma.lesson.update({
    where: { id: s.lessonA.id },
    data: { price: 100, isAvailableIndividually: true },
  });
  await prisma.coupon.create({
    data: {
      tenantId: s.tenantA.id,
      code: "ARCHIVE",
      discountType: "PERCENTAGE",
      discountValue: 10,
      maxUses: 100,
    },
  });
  const guest = createAgent();
  const body = { code: "ARCHIVE", courseId: s.courseA.id };
  assert.equal(
    (
      await guest
        .post("/api/v1/coupons/validate")
        .set("x-tenant-subdomain", s.tenantA.subdomain)
        .send(body)
    ).status,
    200,
  );
  await prisma.course.update({
    where: { id: s.courseA.id },
    data: { isArchived: true, isPublished: false },
  });
  for (const purchase of [body, { ...body, lessonId: s.lessonA.id }])
    assert.equal(
      (
        await guest
          .post("/api/v1/coupons/validate")
          .set("x-tenant-subdomain", s.tenantA.subdomain)
          .send(purchase)
      ).status,
      404,
    );
});

it("removing an unprotected attachment reference retains a shared purchased object", async () => {
  await resetDatabase();
  const s = await seedTestData();
  const key = `tenants/${s.tenantA.id}/attachments/shared-paid.pdf`;
  const attachment = await prisma.attachment.create({
    data: {
      tenantId: s.tenantA.id,
      lessonId: s.lessonA.id,
      title: "Unprotected reference",
      fileUrl: key,
    },
  });
  const course = await prisma.course.create({
    data: {
      tenantId: s.tenantA.id,
      title: "Other paid course",
      price: 100,
      isPublished: true,
    },
  });
  const module = await prisma.module.create({
    data: {
      tenantId: s.tenantA.id,
      courseId: course.id,
      title: "Other module",
    },
  });
  const lesson = await prisma.lesson.create({
    data: { tenantId: s.tenantA.id, moduleId: module.id, title: "Paid lesson" },
  });
  await prisma.attachment.create({
    data: {
      tenantId: s.tenantA.id,
      lessonId: lesson.id,
      title: "Purchased reference",
      fileUrl: key,
    },
  });
  await prisma.lessonEnrollment.create({
    data: {
      tenantId: s.tenantA.id,
      lessonId: lesson.id,
      studentId: s.studentA.id,
    },
  });
  // Only the external provider is replaced: deleting the fake stored object has
  // the same irreversible effect as deleting the shared real object.
  const { s3Client } = await import("../config/s3");
  const objects = new Map([[key, "paid bytes"]]);
  const originalSend = s3Client.send;
  s3Client.send = (async (command: any) => {
    if (command.constructor.name === "DeleteObjectCommand") {
      objects.delete(command.input.Key);
      return { $metadata: { httpStatusCode: 204 } };
    }
    throw new Error(
      "Unexpected storage operation in attachment deletion fixture",
    );
  }) as typeof s3Client.send;
  try {
    const staff = createAgent();
    await login(
      staff,
      s.tenantAdminA.email,
      s.tenantAdminA.password,
      s.tenantA.subdomain,
    );
    const removed = await staff
      .delete(`/api/v1/lessons/attachments/${attachment.id}`)
      .set("x-tenant-subdomain", s.tenantA.subdomain);
    assert.equal(removed.status, 200);
    assert.equal(
      await prisma.attachment.count({ where: { id: attachment.id } }),
      0,
    );
    assert.equal(objects.get(key), "paid bytes");
    assert.equal(
      await prisma.attachment.count({ where: { lessonId: lesson.id } }),
      1,
    );
  } finally {
    s3Client.send = originalSend;
  }
});

for (const scope of ["course", "lesson"] as const) {
  it(`settles submitted ${scope} rights at their historical price after price editing and archive`, async () => {
    await resetDatabase();
    const s = await seedTestData();
    await prisma.tenant.update({
      where: { id: s.tenantA.id },
      data: { plan: "ULTRA" },
    });
    await activateTenantPlan(s.tenantA.id);
    await prisma.lesson.update({
      where: { id: s.lessonA.id },
      data: { price: 25, isAvailableIndividually: true },
    });
    const student = createAgent(),
      staff = createAgent();
    await login(
      student,
      s.studentA.email,
      s.studentA.password,
      s.tenantA.subdomain,
    );
    await login(
      staff,
      s.tenantAdminA.email,
      s.tenantAdminA.password,
      s.tenantA.subdomain,
    );
    const submitted = await student
      .post("/api/v1/payments/receipts")
      .set("x-tenant-subdomain", s.tenantA.subdomain)
      .send({
        courseId: s.courseA.id,
        ...(scope === "lesson" ? { lessonId: s.lessonA.id } : {}),
        amount: scope === "lesson" ? 25 : 100,
        receiptImageUrl: `tenants/${s.tenantA.id}/receipts/historical-${scope}.pdf`,
        idempotencyKey: `historical-${scope}`,
      });
    assert.equal(submitted.status, 201);
    assert.equal(
      Number(submitted.body.receipt.priceAtPurchase),
      scope === "lesson" ? 25 : 100,
    );
    const changed =
      scope === "lesson"
        ? await staff
            .put(`/api/v1/courses/modules/lessons/${s.lessonA.id}`)
            .set("x-tenant-subdomain", s.tenantA.subdomain)
            .send({ price: 50 })
        : await staff
            .put(`/api/v1/courses/${s.courseA.id}`)
            .set("x-tenant-subdomain", s.tenantA.subdomain)
            .send({ price: 200 });
    assert.equal(changed.status, 200);
    assert.equal(
      (
        await staff
          .post(`/api/v1/courses/${s.courseA.id}/archive`)
          .set("x-tenant-subdomain", s.tenantA.subdomain)
      ).status,
      200,
    );
    const approved = await staff
      .post(`/api/v1/payments/${submitted.body.receipt.id}/approve`)
      .set("x-tenant-subdomain", s.tenantA.subdomain);
    assert.equal(approved.status, 200);
    const receipt = await prisma.paymentReceipt.findUniqueOrThrow({
      where: { id: submitted.body.receipt.id },
    });
    assert.equal(receipt.status, "APPROVED");
    assert.equal(Number(receipt.amount), scope === "lesson" ? 25 : 100);
    assert.equal(
      Number(receipt.priceAtPurchase),
      scope === "lesson" ? 25 : 100,
    );
    assert.equal(
      await prisma.enrollment.count({
        where: { courseId: s.courseA.id, status: "ACTIVE" },
      }),
      scope === "course" ? 1 : 0,
    );
    assert.equal(
      await prisma.lessonEnrollment.count({
        where: { lessonId: s.lessonA.id, status: "ACTIVE" },
      }),
      scope === "lesson" ? 1 : 0,
    );
  });
}

it("legacy owner publishes a draft when the academy has no subscription row", async () => {
  await resetDatabase();
  const s = await seedTestData();
  const draft = await prisma.course.create({
    data: { tenantId: s.tenantA.id, title: "Legacy draft", price: 100 },
  });
  const owner = await prisma.user.create({
    data: {
      email: "legacy-owner@archive.test",
      firstName: "Legacy",
      lastName: "Owner",
      role: "SUPER_ADMIN",
    },
  });
  const { signAccessToken } = await import("../utils/authTokens");
  const token = signAccessToken({
    id: owner.id,
    role: owner.role,
    tenantId: null,
    sessionVersion: owner.sessionVersion,
    adminFactorVersion: 1,
  });
  const response = await createAgent()
    .put(`/api/v1/courses/${draft.id}`)
    .set("x-tenant-subdomain", s.tenantA.subdomain)
    .set("Authorization", `Bearer ${token}`)
    .send({ isPublished: true });
  assert.equal(response.status, 200);
  assert.equal(response.body.course.isPublished, true);
  assert.equal(
    await prisma.tenantSubscription.count({
      where: { tenantId: s.tenantA.id },
    }),
    1,
  );
});

it("module metadata edits and module deletion serialize without a server failure", async () => {
  await resetDatabase();
  const s = await seedTestData();
  const staff = createAgent();
  await login(
    staff,
    s.tenantAdminA.email,
    s.tenantAdminA.password,
    s.tenantA.subdomain,
  );
  const [edited, deleted] = await Promise.all([
    staff
      .put(`/api/v1/courses/modules/${s.moduleA.id}`)
      .set("x-tenant-subdomain", s.tenantA.subdomain)
      .send({ title: "Corrected module" }),
    staff
      .delete(`/api/v1/courses/modules/${s.moduleA.id}`)
      .set("x-tenant-subdomain", s.tenantA.subdomain),
  ]);
  assert.ok([200, 404].includes(edited.status));
  assert.equal(deleted.status, 200);
  assert.ok(
    (await prisma.module.findUniqueOrThrow({ where: { id: s.moduleA.id } }))
      .deletedAt,
  );
});
it("student review ratings and archival serialize without a server failure", async () => {
  await resetDatabase();
  const s = await seedTestData();
  await prisma.course.update({
    where: { id: s.courseA.id },
    data: { price: 0 },
  });
  const student = createAgent(),
    staff = createAgent();
  await login(
    student,
    s.studentA.email,
    s.studentA.password,
    s.tenantA.subdomain,
  );
  await login(
    staff,
    s.tenantAdminA.email,
    s.tenantAdminA.password,
    s.tenantA.subdomain,
  );
  const [reviewed, archived] = await Promise.all([
    student
      .post(`/api/v1/courses/${s.courseA.id}/reviews`)
      .set("x-tenant-subdomain", s.tenantA.subdomain)
      .send({ rating: 4, comment: "Useful course" }),
    staff
      .post(`/api/v1/courses/${s.courseA.id}/archive`)
      .set("x-tenant-subdomain", s.tenantA.subdomain),
  ]);
  assert.ok([200, 403].includes(reviewed.status));
  assert.equal(archived.status, 200);
  const course = await prisma.course.findUniqueOrThrow({
    where: { id: s.courseA.id },
  });
  assert.equal(course.isArchived, true);
  assert.equal(course.isPublished, false);
  assert.equal(course.ratingCount, reviewed.status === 200 ? 1 : 0);
});

for (const existingVideo of [false, true]) {
  it(`additive protected video ${existingVideo ? "canonical no-op" : "first addition"} is allowed`, async () => {
    await resetDatabase();
    const s = await seedTestData();
    const key = `tenants/${s.tenantA.id}/courses/${s.courseA.id}/lessons/additive.mp4`;
    if (existingVideo)
      await prisma.lesson.update({
        where: { id: s.lessonA.id },
        data: { videoUrl: key },
      });
    await prisma.enrollment.create({
      data: {
        tenantId: s.tenantA.id,
        studentId: s.studentA.id,
        courseId: s.courseA.id,
        status: "ACTIVE",
      },
    });
    const staff = createAgent();
    await login(
      staff,
      s.tenantAdminA.email,
      s.tenantAdminA.password,
      s.tenantA.subdomain,
    );
    const updated = await staff
      .put(`/api/v1/courses/modules/lessons/${s.lessonA.id}`)
      .set("x-tenant-subdomain", s.tenantA.subdomain)
      .send({ videoUrl: existingVideo ? `  ${key}  ` : key });
    assert.equal(updated.status, 200);
    assert.equal(
      (await prisma.lesson.findUniqueOrThrow({ where: { id: s.lessonA.id } }))
        .videoUrl,
      key,
    );
  });
}
