import "./env";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { prisma, resetDatabase, seedTestData, createAgent, createSuperAdmin, loginSuperAdmin } from "./setup";

describe("Admin finance summary & filtered ledgers", () => {
  const adminEmail = "finance-admin@test.local";
  const adminPassword = "FinanceAdmin123!";

  const asAdmin = async () => {
    await createSuperAdmin(adminEmail, adminPassword);
    const agent = createAgent();
    await loginSuperAdmin(agent, adminEmail, adminPassword);
    return agent;
  };

  it("REGRESSION: finance summary separates platform vs academy revenue streams", async () => {
    await resetDatabase();
    const seed = await seedTestData();
    const now = new Date();
    const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 15);

    const subscription = await prisma.tenantSubscription.create({
      data: { tenantId: seed.tenantA.id, plan: "PRO", status: "ACTIVE", billingCycle: "MONTHLY" },
    });

    // Platform stream: 500 this month, 300 last month, 999 pending.
    await prisma.subscriptionPayment.create({
      data: {
        amount: 500,
        receiptImageUrl: "tenants/x/receipts/sub1.png",
        status: "APPROVED",
        requestedPlan: "PRO",
        billingCycle: "MONTHLY",
        subscriptionId: subscription.id,
        tenantId: seed.tenantA.id,
        reviewedAt: now,
      },
    });
    await prisma.subscriptionPayment.create({
      data: {
        amount: 300,
        receiptImageUrl: "tenants/x/receipts/sub2.png",
        status: "APPROVED",
        requestedPlan: "PRO",
        billingCycle: "MONTHLY",
        subscriptionId: subscription.id,
        tenantId: seed.tenantA.id,
        reviewedAt: prevMonth,
      },
    });
    await prisma.subscriptionPayment.create({
      data: {
        amount: 999,
        receiptImageUrl: "tenants/x/receipts/sub3.png",
        status: "PENDING",
        requestedPlan: "PRO",
        billingCycle: "MONTHLY",
        subscriptionId: subscription.id,
        tenantId: seed.tenantA.id,
      },
    });

    // Academy stream: 100 approved this month + 50 legacy (reviewedAt null).
    await prisma.paymentReceipt.create({
      data: {
        studentId: seed.studentA.id,
        courseId: seed.courseA.id,
        tenantId: seed.tenantA.id,
        amount: 100,
        receiptImageUrl: "tenants/x/receipts/a.png",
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
        receiptImageUrl: "tenants/x/receipts/b.png",
        status: "APPROVED",
        reviewedAt: null,
        createdAt: now,
      },
    });

    const res = await (await asAdmin()).get("/api/v1/admin/finance/summary");
    assert.equal(res.status, 200);
    const summary = res.body.summary;

    assert.equal(summary.platform.total, 800, "platform total = approved subscriptions only");
    assert.equal(summary.platform.thisMonth, 500);
    assert.equal(summary.platform.lastMonth, 300);
    assert.equal(summary.platform.pendingCount, 1);
    assert.equal(summary.platform.changePercent, 66.7, "(500-300)/300");

    assert.equal(summary.academies.total, 150, "academy total = approved course receipts only");
    assert.equal(summary.academies.thisMonth, 150, "legacy rows count in their submission month");
    assert.equal(summary.academies.pendingCount, 0);

    assert.equal(summary.months.length, 6, "finance chart always covers 6 months");
  });

  it("REGRESSION: the payments ledger supports status, search and export", async () => {
    await resetDatabase();
    const seed = await seedTestData();

    await prisma.paymentReceipt.create({
      data: {
        studentId: seed.studentA.id,
        courseId: seed.courseA.id,
        tenantId: seed.tenantA.id,
        amount: 100,
        receiptImageUrl: "tenants/x/receipts/approved.png",
        status: "APPROVED",
        senderPhone: "01000000001",
      },
    });
    await prisma.paymentReceipt.create({
      data: {
        studentId: seed.studentB.id,
        courseId: seed.courseB.id,
        tenantId: seed.tenantB.id,
        amount: 200,
        receiptImageUrl: "tenants/x/receipts/rejected.png",
        status: "REJECTED",
        senderPhone: "01000000002",
      },
    });

    const agent = await asAdmin();

    const approved = await agent.get("/api/v1/admin/payments?status=APPROVED");
    assert.equal(approved.status, 200);
    assert.equal(approved.body.receipts.length, 1);
    assert.equal(approved.body.receipts[0].status, "APPROVED");

    const search = await agent.get(`/api/v1/admin/payments?q=${encodeURIComponent(seed.studentA.email)}`);
    assert.equal(search.body.receipts.length, 1);
    assert.equal(search.body.receipts[0].student.email, seed.studentA.email);

    const phoneSearch = await agent.get("/api/v1/admin/payments?q=01000000002");
    assert.equal(phoneSearch.body.receipts.length, 1);
    assert.equal(phoneSearch.body.receipts[0].status, "REJECTED");

    const exported = await agent.get("/api/v1/admin/payments?export=1");
    assert.equal(exported.body.exported, true);
    assert.equal(exported.body.receipts.length, 2, "export returns the full filtered set");

    const ignoredStatus = await agent.get("/api/v1/admin/payments?status=NOT_A_STATUS");
    assert.equal(ignoredStatus.body.receipts.length, 2, "invalid status is ignored, not rejected");
  });

  it("REGRESSION: reports respect the months parameter and expose subscription revenue", async () => {
    await resetDatabase();
    await seedTestData();
    const agent = await asAdmin();

    const threeMonths = await agent.get("/api/v1/admin/reports?months=3");
    assert.equal(threeMonths.status, 200);
    assert.equal(threeMonths.body.reports.months.length, 3);
    assert.ok("subscriptionRevenue" in threeMonths.body.reports.months[0], "monthly subscription revenue exposed");
    assert.equal(typeof threeMonths.body.reports.totalSubscriptionRevenueAllTime, "number");

    const twelveMonths = await agent.get("/api/v1/admin/reports?months=12");
    assert.equal(twelveMonths.body.reports.months.length, 12);

    const invalid = await agent.get("/api/v1/admin/reports?months=99");
    assert.equal(invalid.body.reports.months.length, 6, "invalid range falls back to 6 months");
  });
});
