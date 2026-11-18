import "./env";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { prisma, resetDatabase, seedTestData, createAgent, createSuperAdmin, loginSuperAdmin } from "./setup";

describe("Admin metrics & reports accuracy", () => {
  const adminEmail = "reports-admin@test.local";
  const adminPassword = "ReportsAdmin123!";

  const asAdmin = async () => {
    await createSuperAdmin(adminEmail, adminPassword);
    const agent = createAgent();
    await loginSuperAdmin(agent, adminEmail, adminPassword);
    return agent;
  };

  it("REGRESSION: metrics exclude soft-deleted users/courses and split revenue sources", async () => {
    await resetDatabase();
    const seed = await seedTestData();

    // Soft-delete one student, one instructor and one course.
    await prisma.user.update({ where: { id: seed.studentA.id }, data: { deletedAt: new Date() } });
    await prisma.user.update({ where: { id: seed.instructorA.id }, data: { deletedAt: new Date() } });
    await prisma.course.update({ where: { id: seed.courseA.id }, data: { deletedAt: new Date() } });

    // One approved course receipt (tenant GMV) + one rejected (ignored).
    await prisma.paymentReceipt.create({
      data: {
        studentId: seed.studentA.id,
        courseId: seed.courseA.id,
        tenantId: seed.tenantA.id,
        amount: 300,
        receiptImageUrl: "tenants/x/receipts/a.png",
        status: "APPROVED",
      },
    });
    await prisma.paymentReceipt.create({
      data: {
        studentId: seed.studentB.id,
        courseId: seed.courseB.id,
        tenantId: seed.tenantB.id,
        amount: 999,
        receiptImageUrl: "tenants/x/receipts/b.png",
        status: "REJECTED",
      },
    });

    // One approved platform subscription (the platform's own revenue).
    const subscription = await prisma.tenantSubscription.create({
      data: {
        tenantId: seed.tenantA.id,
        plan: "PRO",
        status: "ACTIVE",
        billingCycle: "MONTHLY",
      },
    });
    await prisma.subscriptionPayment.create({
      data: {
        amount: 500,
        receiptImageUrl: "tenants/x/receipts/sub.png",
        status: "APPROVED",
        requestedPlan: "PRO",
        billingCycle: "MONTHLY",
        subscriptionId: subscription.id,
        tenantId: seed.tenantA.id,
      },
    });

    const agent = await asAdmin();
    const res = await agent.get("/api/v1/admin/metrics");
    assert.equal(res.status, 200);
    const m = res.body.metrics;

    assert.equal(m.totalStudents, 1, "soft-deleted student must not be counted (studentB remains)");
    assert.equal(m.totalTeachers, 2, "soft-deleted instructor excluded; two tenant admins remain");
    assert.equal(m.totalCourses, 1, "soft-deleted course excluded (courseB remains)");
    assert.equal(Number(m.totalRevenue), 300, "course receipts only include APPROVED");
    assert.equal(Number(m.totalSubscriptionRevenue), 500, "subscription revenue exposed separately");

    const recentTenantA = m.recentTenants.find((t: { id: string }) => t.id === seed.tenantA.id);
    assert.ok(recentTenantA);
    assert.equal(recentTenantA._count.users, 0, "recent tenants list must count students only (deleted excluded)");
    assert.equal(recentTenantA._count.courses, 0, "recent tenants list must exclude soft-deleted courses");
  });

  it("REGRESSION: reports use approval month, exact totals, correct student counts and cache bypass", async () => {
    await resetDatabase();
    const seed = await seedTestData();
    const now = new Date();

    await prisma.paymentReceipt.create({
      data: {
        studentId: seed.studentA.id,
        courseId: seed.courseA.id,
        tenantId: seed.tenantA.id,
        amount: 100,
        receiptImageUrl: "tenants/x/receipts/1.png",
        status: "APPROVED",
        reviewedAt: now,
      },
    });
    await prisma.paymentReceipt.create({
      data: {
        studentId: seed.studentA.id,
        courseId: seed.courseA.id,
        tenantId: seed.tenantA.id,
        amount: 50,
        receiptImageUrl: "tenants/x/receipts/2.png",
        status: "APPROVED",
        reviewedAt: null, // legacy approval: counted in its submission month
        createdAt: now,
      },
    });
    await prisma.paymentReceipt.create({
      data: {
        studentId: seed.studentA.id,
        courseId: seed.courseA.id,
        tenantId: seed.tenantA.id,
        amount: 999,
        receiptImageUrl: "tenants/x/receipts/3.png",
        status: "REJECTED",
      },
    });

    const agent = await asAdmin();
    const res = await agent.get("/api/v1/admin/reports");
    assert.equal(res.status, 200);
    const reports = res.body.reports;
    const currentMonth = reports.months[reports.months.length - 1];
    assert.equal(currentMonth.revenue, 150, "both approved receipts land in the current month");
    assert.equal(reports.totalRevenue, 150, "the 6-month total matches the monthly series");
    assert.equal(reports.totalRevenueAllTime, 150, "all-time total exposed separately");

    const topAcademy = reports.topAcademies.find((t: { id: string }) => t.id === seed.tenantA.id);
    assert.ok(topAcademy);
    assert.equal(topAcademy.students, 1, "top academies must count students, not all users");

    // Cache bypass via ?fresh=1 (used by the dashboard refresh button).
    await prisma.paymentReceipt.create({
      data: {
        studentId: seed.studentA.id,
        courseId: seed.courseA.id,
        tenantId: seed.tenantA.id,
        amount: 25,
        receiptImageUrl: "tenants/x/receipts/4.png",
        status: "APPROVED",
        reviewedAt: now,
      },
    });

    // The in-memory cache is disabled in test mode, so both calls see the new
    // receipt; ?fresh=1 (used by the dashboard refresh button) must work too.
    const freshRes = await agent.get("/api/v1/admin/reports?fresh=1");
    assert.equal(freshRes.body.reports.totalRevenue, 175, "?fresh=1 must return up-to-date totals");
  });
});
