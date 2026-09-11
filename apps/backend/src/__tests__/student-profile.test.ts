import "./env";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { prisma, resetDatabase, seedTestData, createAgent, login } from "./setup";

describe("Student 360 profile endpoint", () => {
  it("REGRESSION: aggregates payments, progress and quiz accuracy for the student", async () => {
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
    await prisma.paymentReceipt.create({
      data: {
        studentId: seed.studentA.id,
        courseId: seed.courseA.id,
        tenantId: seed.tenantA.id,
        amount: 120,
        receiptImageUrl: `tenants/${seed.tenantA.id}/receipts/paid.png`,
        status: "APPROVED",
      },
    });
    await prisma.paymentReceipt.create({
      data: {
        studentId: seed.studentA.id,
        courseId: seed.courseA.id,
        tenantId: seed.tenantA.id,
        amount: 80,
        receiptImageUrl: `tenants/${seed.tenantA.id}/receipts/pending.png`,
        status: "PENDING",
      },
    });
    await prisma.lessonProgress.create({
      data: {
        studentId: seed.studentA.id,
        lessonId: seed.lessonA.id,
        tenantId: seed.tenantA.id,
        completed: true,
        completedAt: new Date(),
        watchedSeconds: 3600,
      },
    });
    const quiz = await prisma.quiz.create({
      data: { lessonId: seed.lessonA.id, tenantId: seed.tenantA.id, title: "Quiz A" },
    });
    await prisma.quizResult.create({
      data: {
        quizId: quiz.id,
        studentId: seed.studentA.id,
        tenantId: seed.tenantA.id,
        score: 80,
        passed: true,
        totalPoints: 5,
        earnedPoints: 4,
      },
    });

    const agent = createAgent();
    await login(agent, seed.tenantAdminA.email, seed.tenantAdminA.password, seed.tenantA.subdomain);

    const res = await agent
      .get(`/api/v1/students/${seed.studentA.id}/profile`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain);

    assert.equal(res.status, 200);
    assert.equal(res.body.canViewPayments, true, "tenant admin always sees payment data");

    const { overview, courses, payments, quizzes } = res.body.profile;
    assert.equal(overview.coursesCount, 1);
    assert.equal(overview.totalPaid, 120, "only APPROVED receipts count toward totalPaid");
    assert.equal(overview.pendingReceipts, 1);
    assert.equal(overview.completedLessons, 1);
    assert.equal(overview.totalWatchSeconds, 3600);
    assert.equal(overview.quizAverage, 80);
    assert.equal(overview.quizCount, 1);

    assert.equal(courses.length, 1);
    assert.equal(courses[0].completedLessons, 1);
    assert.equal(courses[0].totalLessons, 1);
    assert.equal(courses[0].progressPercent, 100);

    assert.equal(payments.length, 2);
    const approvedPayment = payments.find((p: { status: string }) => p.status === "APPROVED");
    const pendingPayment = payments.find((p: { status: string }) => p.status === "PENDING");
    assert.equal(Number(approvedPayment?.amount), 120, "amounts are exposed to privileged staff");
    assert.equal(Number(pendingPayment?.amount), 80);

    assert.equal(quizzes.length, 1);
    assert.equal(quizzes[0].score, 80);
  });

  it("REGRESSION: profile is tenant-isolated", async () => {
    await resetDatabase();
    const seed = await seedTestData();

    const agent = createAgent();
    await login(agent, seed.tenantAdminA.email, seed.tenantAdminA.password, seed.tenantA.subdomain);

    const res = await agent
      .get(`/api/v1/students/${seed.studentB.id}/profile`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain);

    assert.equal(res.status, 404, "a student from another academy must not be readable");
  });

  it("REGRESSION: an instructor without view_students is rejected", async () => {
    await resetDatabase();
    const seed = await seedTestData();

    await prisma.user.update({ where: { id: seed.instructorA.id }, data: { permissions: [] } });

    const agent = createAgent();
    await login(agent, seed.instructorA.email, seed.instructorA.password, seed.tenantA.subdomain);

    const res = await agent
      .get(`/api/v1/students/${seed.studentA.id}/profile`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain);

    assert.equal(res.status, 403);
  });

  it("REGRESSION: payment amounts are hidden without manage_payments", async () => {
    await resetDatabase();
    const seed = await seedTestData();

    await prisma.paymentReceipt.create({
      data: {
        studentId: seed.studentA.id,
        courseId: seed.courseA.id,
        tenantId: seed.tenantA.id,
        amount: 250,
        receiptImageUrl: `tenants/${seed.tenantA.id}/receipts/secret.png`,
        status: "APPROVED",
        senderPhone: "01000000000",
      },
    });

    // Viewing students is allowed, managing payments is not.
    await prisma.user.update({
      where: { id: seed.instructorA.id },
      data: { permissions: ["view_students"] },
    });

    const agent = createAgent();
    await login(agent, seed.instructorA.email, seed.instructorA.password, seed.tenantA.subdomain);

    const res = await agent
      .get(`/api/v1/students/${seed.studentA.id}/profile`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain);

    assert.equal(res.status, 200);
    assert.equal(res.body.canViewPayments, false);
    assert.equal(res.body.profile.overview.totalPaid, null, "totalPaid must be masked");
    assert.equal(res.body.profile.payments[0].amount, null, "amount must be masked");
    assert.equal(res.body.profile.payments[0].senderPhone, null, "sender phone must be masked");
    assert.equal(res.body.profile.payments[0].receiptImageUrl, null, "receipt image must be masked");
  });
});
