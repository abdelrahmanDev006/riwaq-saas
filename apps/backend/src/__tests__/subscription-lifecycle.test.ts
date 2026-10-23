import "./env";
import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcrypt";
import { resetDatabase, seedTestData, createAgent, login, loginSuperAdmin, createSuperAdmin, prisma } from "./setup";
import { SubscriptionPlan, SubscriptionStatus } from "@riwaq/database";
import { calculateSubscriptionLifecycle } from "../utils/subscriptionHealth";

describe("Subscription Lifecycle, Warning, Grace Period, and Freeze", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("calculates EXPIRING_SOON when within 7 days of expiration", () => {
    const fiveDaysFromNow = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
    const lifecycle = calculateSubscriptionLifecycle({
      plan: SubscriptionPlan.BASIC,
      status: SubscriptionStatus.ACTIVE,
      currentPeriodEnd: fiveDaysFromNow,
    });

    assert.equal(lifecycle.phase, "EXPIRING_SOON");
    assert.equal(lifecycle.isExpiringSoon, true);
    assert.equal(lifecycle.isGracePeriod, false);
    assert.equal(lifecycle.isFrozen, false);
    assert.equal(lifecycle.daysRemaining, 5);
  });

  it("calculates GRACE_PERIOD when 1 day past expiration", () => {
    const oneDayAgo = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000);
    const lifecycle = calculateSubscriptionLifecycle({
      plan: SubscriptionPlan.BASIC,
      status: SubscriptionStatus.ACTIVE,
      currentPeriodEnd: oneDayAgo,
    });

    assert.equal(lifecycle.phase, "GRACE_PERIOD");
    assert.equal(lifecycle.isExpiringSoon, false);
    assert.equal(lifecycle.isGracePeriod, true);
    assert.equal(lifecycle.isFrozen, false);
    assert.ok(lifecycle.graceDaysRemaining > 0);
  });

  it("calculates EXPIRED and isFrozen when 4 days past expiration", () => {
    const fourDaysAgo = new Date(Date.now() - 4 * 24 * 60 * 60 * 1000);
    const lifecycle = calculateSubscriptionLifecycle({
      plan: SubscriptionPlan.BASIC,
      status: SubscriptionStatus.ACTIVE,
      currentPeriodEnd: fourDaysAgo,
    });

    assert.equal(lifecycle.phase, "EXPIRED");
    assert.equal(lifecycle.isExpired, true);
    assert.equal(lifecycle.isFrozen, true);
    assert.equal(lifecycle.graceDaysRemaining, 0);
  });

  it("keeps an enrolled student's video available after the teacher's subscription is frozen", async () => {
    const seed = await seedTestData();
    const agent = createAgent();

    await login(agent, seed.studentA.email, seed.studentA.password, seed.tenantA.subdomain);

    // Use tenant-owned storage, independent of the optional external URL feature.
    await prisma.lesson.update({
      where: { id: seed.lessonA.id },
      data: { videoUrl: `tenants/${seed.tenantA.id}/courses/${seed.courseA.id}/video.mp4` },
    });
    await prisma.enrollment.create({
      data: { studentId: seed.studentA.id, courseId: seed.courseA.id, tenantId: seed.tenantA.id, status: "ACTIVE" },
    });

    // 1. In grace period (1 day ago)
    const oneDayAgo = new Date(Date.now() - 1 * 24 * 60 * 60 * 1000);
    await prisma.tenantSubscription.upsert({
      where: { tenantId: seed.tenantA.id },
      create: {
        tenantId: seed.tenantA.id,
        plan: SubscriptionPlan.BASIC,
        status: SubscriptionStatus.ACTIVE,
        currentPeriodEnd: oneDayAgo,
      },
      update: {
        plan: SubscriptionPlan.BASIC,
        status: SubscriptionStatus.ACTIVE,
        currentPeriodEnd: oneDayAgo,
      },
    });

    // Stream should still be authorized during grace period
    const graceRes = await agent
      .get(`/api/v1/lessons/${seed.lessonA.id}/stream-url`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain);

    assert.equal(graceRes.status, 200);

    // 2. Expired past grace period (5 days ago)
    const fiveDaysAgo = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
    await prisma.tenantSubscription.update({
      where: { tenantId: seed.tenantA.id },
      data: {
        currentPeriodEnd: fiveDaysAgo,
      },
    });

    const expiredRes = await agent
      .get(`/api/v1/lessons/${seed.lessonA.id}/stream-url`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain);

    assert.equal(expiredRes.status, 200);
    assert.ok(expiredRes.body.streamUrl);
  });

  it("stops new student registration during grace while allowing existing students to log in", async () => {
    const seed = await seedTestData();
    await prisma.tenantSubscription.create({
      data: { tenantId: seed.tenantA.id, plan: SubscriptionPlan.PRO, status: SubscriptionStatus.ACTIVE,
        currentPeriodEnd: new Date(Date.now() - 60_000) },
    });

    const registration = await createAgent().post("/api/v1/auth/register")
      .set("x-tenant-subdomain", seed.tenantA.subdomain)
      .send({ phone: "01012345678", email: "new-student@tenant-a.test", firstName: "New", lastName: "Student", password: "SecurePassword123!" });
    assert.equal(registration.status, 403);
    assert.equal(registration.body.code, "ACADEMY_SUBSCRIPTION_EXPIRED");
    assert.equal(await prisma.user.count({ where: { email: "new-student@tenant-a.test" } }), 0);

    const studentAgent = createAgent();
    await login(studentAgent, seed.studentA.email, seed.studentA.password, seed.tenantA.subdomain);
  });

  it("stops new paid checkout and free-course enrollment during grace", async () => {
    const seed = await seedTestData();
    await prisma.tenantSubscription.create({
      data: { tenantId: seed.tenantA.id, plan: SubscriptionPlan.PRO, status: SubscriptionStatus.ACTIVE,
        currentPeriodEnd: new Date(Date.now() - 60_000) },
    });
    const studentAgent = createAgent();
    await login(studentAgent, seed.studentA.email, seed.studentA.password, seed.tenantA.subdomain);

    const checkout = await studentAgent.post("/api/v1/payments/paymob/initiate")
      .set("x-tenant-subdomain", seed.tenantA.subdomain)
      .send({ courseId: seed.courseA.id });
    assert.equal(checkout.status, 403);
    assert.equal(checkout.body.code, "ACADEMY_SUBSCRIPTION_EXPIRED");

    const receipt = await studentAgent.post("/api/v1/payments/receipts")
      .set("x-tenant-subdomain", seed.tenantA.subdomain)
      .send({ courseId: seed.courseA.id, amount: 100, idempotencyKey: "expired-receipt" });
    assert.equal(receipt.status, 403);
    assert.equal(receipt.body.code, "ACADEMY_SUBSCRIPTION_EXPIRED");

    const paidEnrollment = await studentAgent.get(`/api/v1/courses/${seed.courseA.id}/enrollment-status`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain);
    assert.equal(paidEnrollment.body.enrollmentClosed, true);

    await prisma.course.update({ where: { id: seed.courseA.id }, data: { price: 0 } });
    const freeEnrollment = await studentAgent.get(`/api/v1/courses/${seed.courseA.id}/enrollment-status`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain);
    assert.equal(freeEnrollment.status, 200);
    assert.equal(freeEnrollment.body.isEnrolled, false);
    assert.equal(freeEnrollment.body.enrollmentClosed, true);
    assert.equal(await prisma.enrollment.count({ where: { studentId: seed.studentA.id, courseId: seed.courseA.id } }), 0);

    await prisma.lesson.update({ where: { id: seed.lessonA.id }, data: { videoUrl: `tenants/${seed.tenantA.id}/courses/${seed.courseA.id}/video.mp4` } });
    const freeStream = await studentAgent.get(`/api/v1/lessons/${seed.lessonA.id}/stream-url`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain);
    assert.equal(freeStream.status, 403);

    const progress = await studentAgent.post(`/api/v1/progress/lessons/${seed.lessonA.id}/complete`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain).send({ watchedSeconds: 30 });
    assert.equal(progress.status, 403);

    await prisma.enrollment.create({
      data: { studentId: seed.studentA.id, courseId: seed.courseA.id, tenantId: seed.tenantA.id, status: "ACTIVE" },
    });
    const enrolledFreeStream = await studentAgent.get(`/api/v1/lessons/${seed.lessonA.id}/stream-url`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain);
    assert.equal(enrolledFreeStream.status, 200);
    const enrolledProgress = await studentAgent.post(`/api/v1/progress/lessons/${seed.lessonA.id}/complete`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain).send({ watchedSeconds: 30 });
    assert.equal(enrolledProgress.status, 200);
  });

  it("allows staff to approve a payment receipt submitted before the subscription expired", async () => {
    const seed = await seedTestData();
    const receipt = await prisma.paymentReceipt.create({
      data: { tenantId: seed.tenantA.id, studentId: seed.studentA.id, courseId: seed.courseA.id,
        amount: 100, priceAtPurchase: 100, receiptImageUrl: "previously-submitted" },
    });
    await prisma.tenantSubscription.create({
      data: { tenantId: seed.tenantA.id, plan: SubscriptionPlan.PRO, status: SubscriptionStatus.EXPIRED,
        currentPeriodEnd: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000) },
    });
    const agent = createAgent();
    await login(agent, seed.tenantAdminA.email, seed.tenantAdminA.password, seed.tenantA.subdomain);
    const approval = await agent.post(`/api/v1/payments/${receipt.id}/approve`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain).send({});
    assert.equal(approval.status, 200);
    assert.equal(await prisma.enrollment.count({ where: { studentId: seed.studentA.id, courseId: seed.courseA.id, status: "ACTIVE" } }), 1);
  });

  it("blocks teacher from creating new courses when academy is frozen", async () => {
    const seed = await seedTestData();
    const agent = createAgent();

    await login(agent, seed.tenantAdminA.email, seed.tenantAdminA.password, seed.tenantA.subdomain);

    // Expired past grace period (5 days ago)
    const fiveDaysAgo = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
    await prisma.tenantSubscription.upsert({
      where: { tenantId: seed.tenantA.id },
      create: {
        tenantId: seed.tenantA.id,
        plan: SubscriptionPlan.BASIC,
        status: SubscriptionStatus.ACTIVE,
        currentPeriodEnd: fiveDaysAgo,
      },
      update: {
        plan: SubscriptionPlan.BASIC,
        status: SubscriptionStatus.ACTIVE,
        currentPeriodEnd: fiveDaysAgo,
      },
    });

    const res = await agent
      .post("/api/v1/courses")
      .set("x-tenant-subdomain", seed.tenantA.subdomain)
      .send({
        title: "كورس جديد بعد التجميد",
        price: 150,
      });

    assert.equal(res.status, 403);
    assert.equal(res.body.code, "ACADEMY_SUBSCRIPTION_EXPIRED");

    // Also verify coupon creation is blocked
    const couponRes = await agent
      .post("/api/v1/coupons")
      .set("x-tenant-subdomain", seed.tenantA.subdomain)
      .send({
        code: "TESTFROZEN",
        discountPercent: 20,
      });

    assert.equal(couponRes.status, 403);
    assert.equal(couponRes.body.code, "ACADEMY_SUBSCRIPTION_EXPIRED");

    // Also verify settings update is blocked
    const settingsRes = await agent
      .put("/api/v1/tenant/settings")
      .set("x-tenant-subdomain", seed.tenantA.subdomain)
      .send({
        name: "تعديل الاسم بعد التجميد",
      });

    assert.equal(settingsRes.status, 403);
    assert.equal(settingsRes.body.code, "ACADEMY_SUBSCRIPTION_EXPIRED");
  });

  it("allows frozen academy to submit renewal payment and unfreezes upon super admin approval", async () => {
    const seed = await seedTestData();
    const teacherAgent = createAgent();
    const adminAgent = createAgent();

    // Login as teacher
    await login(teacherAgent, seed.tenantAdminA.email, seed.tenantAdminA.password, seed.tenantA.subdomain);

    // Freeze the tenant
    const fiveDaysAgo = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
    await prisma.tenantSubscription.upsert({
      where: { tenantId: seed.tenantA.id },
      create: {
        tenantId: seed.tenantA.id,
        plan: SubscriptionPlan.BASIC,
        status: SubscriptionStatus.ACTIVE,
        currentPeriodEnd: fiveDaysAgo,
      },
      update: {
        plan: SubscriptionPlan.BASIC,
        status: SubscriptionStatus.ACTIVE,
        currentPeriodEnd: fiveDaysAgo,
      },
    });

    // 1. Teacher submits renewal payment for BASIC plan (same plan renewal)
    const payRes = await teacherAgent
      .post("/api/v1/subscription/payment")
      .set("x-tenant-subdomain", seed.tenantA.subdomain)
      .send({
        requestedPlan: "BASIC",
        billingCycle: "MONTHLY",
        amount: 499,
        paymentMethod: "VODAFONE_CASH",
        senderPhone: "01012345678",
        receiptImageUrl: `tenants/${seed.tenantA.id}/receipts/receipt.jpg`,
        idempotencyKey: "test-renewal-" + Date.now(),
      });

    assert.equal(payRes.status, 201);
    const paymentId = payRes.body.payment.id;

    // 2. Create Super Admin and approve the renewal payment
    await createSuperAdmin("superadmin@riwaq.test", "SuperAdmin123!");
    await loginSuperAdmin(adminAgent, "superadmin@riwaq.test", "SuperAdmin123!");

    const approveRes = await adminAgent
      .post(`/api/v1/admin/subscriptions/${paymentId}/approve`)
      .send({});

    assert.equal(approveRes.status, 200);

    // 3. Verify the tenant is now unfrozen and teacher can create courses again!
    const createCourseRes = await teacherAgent
      .post("/api/v1/courses")
      .set("x-tenant-subdomain", seed.tenantA.subdomain)
      .send({
        title: "كورس جديد بعد التجديد وفك التجميد",
        price: 200,
      });

    assert.equal(createCourseRes.status, 201);
    assert.equal(createCourseRes.body.course.title, "كورس جديد بعد التجديد وفك التجميد");
  });

  it("freezes FREE trial plan when past 7-day trial and 3-day grace period", () => {
    // 10 days ago (past 7 days trial + 3 days grace)
    const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
    const lifecycle = calculateSubscriptionLifecycle({
      plan: SubscriptionPlan.FREE,
      status: SubscriptionStatus.TRIAL,
      trialEndsAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000), // trial ended 4 days ago
    });

    assert.equal(lifecycle.phase, "EXPIRED");
    assert.equal(lifecycle.isExpired, true);
    assert.equal(lifecycle.isFrozen, true);
  });

  it("strictly freezes FREE plan when status is explicitly EXPIRED in database", () => {
    const lifecycle = calculateSubscriptionLifecycle({
      plan: SubscriptionPlan.FREE,
      status: SubscriptionStatus.EXPIRED,
      trialEndsAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
    });

    assert.equal(lifecycle.phase, "EXPIRED");
    assert.equal(lifecycle.isExpired, true);
    assert.equal(lifecycle.isFrozen, true);
  });

  it("returns lifecycle.isFrozen: true in GET /tenant/stats when academy is frozen", async () => {
    const seed = await seedTestData();
    const agent = createAgent();

    await login(agent, seed.tenantAdminA.email, seed.tenantAdminA.password, seed.tenantA.subdomain);

    // Freeze tenant
    const fiveDaysAgo = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
    await prisma.tenantSubscription.upsert({
      where: { tenantId: seed.tenantA.id },
      create: {
        tenantId: seed.tenantA.id,
        plan: SubscriptionPlan.FREE,
        status: SubscriptionStatus.EXPIRED,
        trialEndsAt: fiveDaysAgo,
      },
      update: {
        plan: SubscriptionPlan.FREE,
        status: SubscriptionStatus.EXPIRED,
        trialEndsAt: fiveDaysAgo,
      },
    });

    const statsRes = await agent
      .get("/api/v1/tenant/stats")
      .set("x-tenant-subdomain", seed.tenantA.subdomain);

    assert.equal(statsRes.status, 200);
    assert.equal(statsRes.body.lifecycle.isFrozen, true);
    assert.equal(statsRes.body.lifecycle.phase, "EXPIRED");
  });
  for (const [cycle, price, previous] of [["MONTHLY", 1499, 1500], ["YEARLY", 14990, 15000]] as const) {
    it(`charges the current ULTRA ${cycle} price and rejects a stale quote`, async () => {
      const seed = await seedTestData();
      const agent = createAgent();
      await login(agent, seed.tenantAdminA.email, seed.tenantAdminA.password, seed.tenantA.subdomain);
      const body = {
        requestedPlan: "ULTRA", billingCycle: cycle, amount: previous,
        paymentMethod: "VODAFONE_CASH", senderPhone: "01012345678",
        receiptImageUrl: `tenants/${seed.tenantA.id}/receipts/ultra-price.jpg`,
        idempotencyKey: `ultra-price-${cycle}`,
      };
      const stale = await agent.post("/api/v1/subscription/payment").set("x-tenant-subdomain", seed.tenantA.subdomain).send(body);
      assert.equal(stale.status, 400);
      const result = await agent.post("/api/v1/subscription/payment").set("x-tenant-subdomain", seed.tenantA.subdomain).send({ ...body, amount: price });
      assert.equal(result.status, 201);
      const saved = await prisma.subscriptionPayment.findUniqueOrThrow({ where: { id: result.body.payment.id } });
      assert.equal(Number(saved.amount), price);
    });
  }

});
