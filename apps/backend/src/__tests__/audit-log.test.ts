import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createAgent, createSuperAdmin, resetDatabase, seedTestData, login, loginSuperAdmin, SeedResult } from "./setup";

describe("Audit Logging", () => {
  let data: SeedResult;
  let logMessages: string[] = [];
  const originalConsoleLog = console.log;
  const originalConsoleError = console.error;
  const originalConsoleWarn = console.warn;

  beforeEach(async () => {
    await resetDatabase();
    data = await seedTestData();
    logMessages = [];

    const capture = (...args: any[]) => {
      logMessages.push(args.join(" "));
    };
    console.log = capture;
    console.error = capture;
    console.warn = capture;
  });

  afterEach(() => {
    console.log = originalConsoleLog;
    console.error = originalConsoleError;
    console.warn = originalConsoleWarn;
  });

  it("logs login success", async () => {
    const agent = createAgent();
    await agent
      .post("/api/v1/auth/login")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ email: data.studentA.email, password: data.studentA.password });

    const auditLog = logMessages.find((m) => m.includes('"action":"AUTH_LOGIN_SUCCESS"'));
    assert.ok(auditLog, "Expected AUTH_LOGIN_SUCCESS audit log");
    const parsed = JSON.parse(auditLog);
    assert.equal(parsed.actorId, data.studentA.id);
    assert.equal(parsed.actorRole, "STUDENT");
  });

  it("logs login failure without password", async () => {
    const agent = createAgent();
    await agent
      .post("/api/v1/auth/login")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ email: data.studentA.email, password: "wrong-password" });

    const auditLog = logMessages.find((m) => m.includes('"action":"AUTH_LOGIN_FAILURE"'));
    assert.ok(auditLog, "Expected AUTH_LOGIN_FAILURE audit log");
    assert.ok(!auditLog.includes("wrong-password"), "Password must not appear in audit log");
  });

  it("logs logout", async () => {
    const agent = createAgent();
    await login(agent, data.studentA.email, data.studentA.password, data.tenantA.subdomain);
    logMessages = []; // clear login logs
    await agent.post("/api/v1/auth/logout");

    const auditLog = logMessages.find((m) => m.includes('"action":"AUTH_LOGOUT"'));
    assert.ok(auditLog, "Expected AUTH_LOGOUT audit log");
  });

  it("logs payment approval without sensitive data", async () => {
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

    const adminAgent = createAgent();
    await login(adminAgent, data.tenantAdminA.email, data.tenantAdminA.password, data.tenantA.subdomain);
    logMessages = [];
    await adminAgent
      .post(`/api/v1/payments/${receipt.id}/approve`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);

    const auditLog = logMessages.find((m) => m.includes('"action":"PAYMENT_APPROVE"'));
    assert.ok(auditLog, "Expected PAYMENT_APPROVE audit log");
    assert.ok(!auditLog.includes("receiptImageUrl"), "Receipt image URL must not appear in audit log");
  });

  it("logs admin impersonation", async () => {
    await createSuperAdmin("superadmin@riwaq.test", "SuperAdminPass123!");
    const agent = createAgent();
    await loginSuperAdmin(agent, "superadmin@riwaq.test", "SuperAdminPass123!");
    logMessages = [];

    await agent.post(`/api/v1/admin/tenants/${data.tenantA.id}/impersonate`).send({});

    const auditLog = logMessages.find((m) => m.includes('"action":"ADMIN_IMPERSONATE"'));
    assert.ok(auditLog, "Expected ADMIN_IMPERSONATE audit log");
    const parsed = JSON.parse(auditLog);
    assert.equal(parsed.targetUserId, data.tenantAdminA.id);
    assert.equal(parsed.targetTenantId, data.tenantA.id);
  });

  it("logs student status toggle", async () => {
    const agent = createAgent();
    await login(agent, data.tenantAdminA.email, data.tenantAdminA.password, data.tenantA.subdomain);
    logMessages = [];

    await agent
      .post(`/api/v1/students/${data.studentA.id}/toggle-status`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);

    const auditLog = logMessages.find((m) => m.includes('"action":"STUDENT_STATUS_TOGGLE"'));
    assert.ok(auditLog, "Expected STUDENT_STATUS_TOGGLE audit log");
  });
});
