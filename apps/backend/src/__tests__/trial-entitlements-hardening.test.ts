import "./env";
import { beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { seedTestData, createAgent, login, prisma, SeedResult, TestAgent } from "./setup";

const quizBody = { title: "Trial quiz", questions: [{ questionText: "Explain", type: "ESSAY", points: 1 }] };
const DAY = 86_400_000;

describe("Trial entitlements and frozen tenant edits", () => {
  let seed: SeedResult;
  let admin: TestAgent;
  const requestTenant = () => seed.tenantA.subdomain;
  beforeEach(async () => {
    seed = await seedTestData();
    await prisma.tenant.update({ where: { id: seed.tenantA.id }, data: { plan: "FREE" } });
    await prisma.tenantSubscription.upsert({ where: { tenantId: seed.tenantA.id },
      create: { tenantId: seed.tenantA.id, plan: "FREE", status: "TRIAL", trialEndsAt: new Date(Date.now() + 7 * DAY) },
      update: { plan: "FREE", status: "TRIAL", trialEndsAt: new Date(Date.now() + 7 * DAY) } });
    admin = createAgent();
    await login(admin, seed.tenantAdminA.email, seed.tenantAdminA.password, requestTenant());
  });
  it("exposes every ULTRA capability and cap for a live FREE/TRIAL subscription", async () => {
    for (const path of ["/api/v1/tenant/stats", "/api/v1/subscription"]) {
      const res = await admin.get(path).set("x-tenant-subdomain", requestTenant());
      assert.equal(res.status, 200);
      assert.equal(res.body.planLimits.maxCourses, 20);
      assert.equal(res.body.planLimits.maxStudents, 1000);
      for (const flag of ["allowInstructors", "allowCoupons", "allowQuizzes", "allowAdvancedAnalytics", "allowRefunds", "allowYouTubeVideos", "allowModuleSales"]) assert.equal(res.body.planLimits[flag], true, flag);
      assert.equal(res.body.effectivePlan, "ULTRA");
      assert.equal(res.body.isTrialActive, true);
      assert.equal((res.body.tenant || res.body.subscription).plan, "FREE");
      if (res.body.subscription) assert.equal(res.body.subscription.status, "TRIAL");
    }
    const save = await admin.post(`/api/v1/lessons/${seed.lessonA.id}/quiz`).set("x-tenant-subdomain", requestTenant()).send(quizBody);
    assert.equal(save.status, 200);
    const video = await admin.put(`/api/v1/courses/modules/lessons/${seed.lessonA.id}`).set("x-tenant-subdomain", requestTenant()).send({ videoUrl: "https://youtu.be/dQw4w9WgXcQ" });
    assert.equal(video.status, 200);
    const unit = await admin.put(`/api/v1/courses/modules/${seed.moduleA.id}`).set("x-tenant-subdomain", requestTenant()).send({isIndependentlyPurchasable:true,price:20});
    assert.equal(unit.status,200);
    const course = await admin.post("/api/v1/courses").set("x-tenant-subdomain", requestTenant()).send({ title: "Second course", price: 20 });
    assert.equal(course.status, 201);
  });
  it("allows instructor/coupon/analytics features throughout the live trial", async () => {
    const instructor = await admin.post("/api/v1/tenant/instructors").set("x-tenant-subdomain", requestTenant()).send({ firstName: "Trial", lastName: "Teacher", email: "trial-instructor@test.com", password: "Password123!" });
    assert.equal(instructor.status, 201);
    const coupon = await admin.post("/api/v1/coupons").set("x-tenant-subdomain", requestTenant()).send({ code: "TRIAL10", discountType: "PERCENTAGE", discountValue: 10 });
    assert.equal(coupon.status, 201);
    const analytics = await admin.get(`/api/v1/tenant/courses/${seed.courseA.id}/analytics`).set("x-tenant-subdomain", requestTenant());
    assert.equal(analytics.status, 200);
  });
  it("allows trial registration beyond the ordinary FREE student cap", async () => {
    await prisma.user.createMany({ data: Array.from({ length: 50 }, (_, i) => ({ tenantId: seed.tenantA.id, email: `trial-student-${i}@test.com`, firstName: "Trial", lastName: "Student", role: "STUDENT" as const })) });
    const student = createAgent();
    const registration = await student.post("/api/v1/auth/register").set("x-tenant-subdomain", requestTenant()).send({ phone: "01012345678", firstName: "New", lastName: "Student", email: "trial-over-free-cap@test.com", password: "Password123!" });
    assert.equal(registration.status, 201);
    assert.equal(await prisma.user.count({ where: { tenantId: seed.tenantA.id, role: "STUDENT", deletedAt: null } }), 52);
  });
  it("ends trial capabilities at the exact deadline, before grace ends", async (t) => {
    const deadline = new Date();
    await prisma.tenantSubscription.update({ where: { tenantId: seed.tenantA.id }, data: { trialEndsAt: deadline } });
    t.mock.timers.enable({ apis: ["Date"], now: deadline.getTime() });
    const res = await admin.get("/api/v1/tenant/stats").set("x-tenant-subdomain", requestTenant());
    assert.equal(res.status, 200);
    assert.equal(res.body.lifecycle.isFrozen, false);
    assert.equal(res.body.isTrialActive, false);
    for (const flag of ["allowInstructors", "allowCoupons", "allowQuizzes", "allowAdvancedAnalytics", "allowRefunds", "allowYouTubeVideos", "allowModuleSales"]) assert.equal(res.body.planLimits[flag], false, flag);
    assert.equal(res.body.planLimits.maxCourses, 1);
    const save = await admin.post(`/api/v1/lessons/${seed.lessonA.id}/quiz`).set("x-tenant-subdomain", requestTenant()).send(quizBody);
    assert.equal(save.status, 403);
  });
  it("FREE ACTIVE retains FREE limits instead of trial features", async () => {
    await prisma.tenantSubscription.update({ where: { tenantId: seed.tenantA.id }, data: { status: "ACTIVE", currentPeriodEnd: new Date(Date.now() + 30 * DAY) } });
    const res = await admin.get("/api/v1/subscription").set("x-tenant-subdomain", requestTenant());
    assert.equal(res.body.planLimits.maxStudents, 50);
    assert.equal(res.body.planLimits.allowQuizzes, false);
  });
  it("blocks every content mutation after grace while account/support uploads remain available", async () => {
    await prisma.tenant.update({ where: { id: seed.tenantA.id }, data: { plan: "ULTRA" } });
    await prisma.tenantSubscription.update({ where: { tenantId: seed.tenantA.id }, data: { plan: "ULTRA", status: "ACTIVE", currentPeriodEnd: new Date(Date.now() - 4 * DAY) } });
    const requests = [
      () => admin.post(`/api/v1/lessons/${seed.lessonA.id}/quiz`).send(quizBody),
      () => admin.delete(`/api/v1/lessons/${seed.lessonA.id}/quiz`),
      () => admin.post(`/api/v1/lessons/${seed.lessonA.id}/attachments`).send({ title: "Attachment", url: "bad" }),
      () => admin.delete("/api/v1/lessons/attachments/missing"),
      () => admin.patch("/api/v1/lessons/quizzes/submissions/missing/grade").send({ earnedPoints: 1 }),
      () => admin.post(`/api/v1/lessons/${seed.lessonA.id}/comments`).send({ content: "Staff edit" }),
      () => admin.post(`/api/v1/lessons/${seed.lessonA.id}/like`),
      () => admin.post("/api/v1/uploads/presigned-attachment-url").send({ lessonId: seed.lessonA.id, fileName: "notes.pdf", fileType: "application/pdf", fileSize: 20 }),
      () => admin.post("/api/v1/uploads/presigned-video-url").send({}),
      () => admin.put("/api/v1/tenant/settings").send({ name: "Frozen edit" }),
      () => admin.put(`/api/v1/courses/${seed.courseA.id}`).send({ title: "Frozen edit" }),
    ];
    for (const buildRequest of requests) {
      const res = await buildRequest().set("x-tenant-subdomain", requestTenant());
      assert.equal(res.status, 403, JSON.stringify(res.body));
      assert.equal(res.body.code, "ACADEMY_SUBSCRIPTION_EXPIRED");
    }
    const ownAccount = await admin.put("/api/v1/auth/me").send({ firstName: "Updated" });
    assert.equal(ownAccount.status, 200);
    const supportUpload = await admin.post("/api/v1/uploads/presigned-attachment-url").set("x-tenant-subdomain", requestTenant()).send({ fileName: "support.png", fileType: "image/png", fileSize: 20 });
    assert.equal(supportUpload.status, 200);
  });
  for (const target of ["foreign", "lesson", "module", "course"] as const) {
    it(`denies quiz creation for ${target} ownership/deletion without rows`, async () => {
      await prisma.tenant.update({ where: { id: seed.tenantA.id }, data: { plan: "ULTRA" } });
      await prisma.tenantSubscription.update({ where: { tenantId: seed.tenantA.id }, data: { plan: "ULTRA", status: "ACTIVE", currentPeriodEnd: new Date(Date.now() + 30 * DAY) } });
      let lessonId = seed.lessonA.id;
      if (target === "foreign") {
        const module = await prisma.module.create({ data: { title: "Foreign", order: 0, courseId: seed.courseB.id, tenantId: seed.tenantB.id } });
        const lesson = await prisma.lesson.create({ data: { title: "Foreign", order: 0, moduleId: module.id, tenantId: seed.tenantB.id } });
        lessonId = lesson.id;
      } else if (target === "lesson") await prisma.lesson.update({ where: { id: lessonId }, data: { deletedAt: new Date() } });
      else if (target === "module") await prisma.module.update({ where: { id: seed.moduleA.id }, data: { deletedAt: new Date() } });
      else await prisma.course.update({ where: { id: seed.courseA.id }, data: { deletedAt: new Date() } });
      const res = await admin.post(`/api/v1/lessons/${lessonId}/quiz`).set("x-tenant-subdomain", requestTenant()).send(quizBody);
      assert.equal(res.status, 404);
      assert.equal(await prisma.quiz.count(), 0);
    });
  }
  for (const status of ["ACTIVE", "EXPIRED"] as const) {
    it(`preserves enrolled quiz/video/comments after FREE downgrade with ${status} subscription`, async () => {
      await prisma.enrollment.create({ data: { tenantId: seed.tenantA.id, studentId: seed.studentA.id, courseId: seed.courseA.id, status: "ACTIVE" } });
      const quiz = await prisma.quiz.create({ data: { tenantId: seed.tenantA.id, lessonId: seed.lessonA.id, title: "Purchased quiz", questions: { create: { questionText: "Explain", type: "ESSAY", points: 1 } } } });
      await prisma.lesson.update({ where: { id: seed.lessonA.id }, data: { videoUrl: "https://youtu.be/dQw4w9WgXcQ" } });
      await prisma.tenantSubscription.update({ where: { tenantId: seed.tenantA.id }, data: { status, currentPeriodEnd: new Date(Date.now() + (status === "ACTIVE" ? 30 : -4) * DAY) } });
      const student = createAgent();
      await login(student, seed.studentA.email, seed.studentA.password, requestTenant());
      const view = await student.get(`/api/v1/lessons/${seed.lessonA.id}/quiz`).set("x-tenant-subdomain", requestTenant());
      assert.equal(view.status, 200);
      assert.equal(view.body.quiz.id, quiz.id);
      const submit = await student.post(`/api/v1/lessons/${seed.lessonA.id}/quiz/submit`).set("x-tenant-subdomain", requestTenant()).send({ answers: {} });
      assert.equal(submit.status, 200);
      const video = await student.get(`/api/v1/lessons/${seed.lessonA.id}/stream-url`).set("x-tenant-subdomain", requestTenant());
      assert.equal(video.status, 200);

      const comment = await student.post(`/api/v1/lessons/${seed.lessonA.id}/comments`).set("x-tenant-subdomain", requestTenant()).send({ content: "Learning continues" });
      assert.equal(comment.status, 201);
      // Wait for the asynchronous comment notification before the next destructive reset.
      for (let attempt = 0; attempt < 50; attempt++) {
        if (await prisma.notification.count({ where: { tenantId: seed.tenantA.id, type: "NEW_COMMENT" } })) break;
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
    });
  }
  it("reports student receipts as revenue and excludes the teacher subscription expense", async () => {
    const subscription = await prisma.tenantSubscription.findUniqueOrThrow({ where: { tenantId: seed.tenantA.id } });
    await prisma.paymentReceipt.create({ data: { tenantId: seed.tenantA.id, studentId: seed.studentA.id, courseId: seed.courseA.id, amount: 100, receiptImageUrl: "receipt.png", status: "APPROVED" } });
    await prisma.subscriptionPayment.create({ data: { tenantId: seed.tenantA.id, subscriptionId: subscription.id, amount: 999, receiptImageUrl: "expense.png", requestedPlan: "PRO", status: "APPROVED" } });
    const stats = await admin.get("/api/v1/tenant/stats").set("x-tenant-subdomain", requestTenant());
    assert.equal(stats.status, 200);
    assert.equal(stats.body.stats.totalRevenue, 100);
  });
});
