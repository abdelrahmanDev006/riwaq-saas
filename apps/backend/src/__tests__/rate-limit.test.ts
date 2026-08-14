import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createAgent, resetDatabase, seedTestData, login, SeedResult } from "./setup";

describe("Rate Limiting", () => {
  let data: SeedResult;

  beforeEach(async () => {
    await resetDatabase();
    data = await seedTestData();
  });

  it("applies auth rate limiter to login", async () => {
    const agent = createAgent();
    let rateLimited = false;
    // Send requests sequentially to avoid overwhelming the test server.
    for (let i = 0; i < 12; i++) {
      const res = await agent
        .post("/api/v1/auth/login")
        .set("x-tenant-subdomain", data.tenantA.subdomain)
        .send({ email: data.studentA.email, password: "wrong" });
      if (res.status === 429) {
        rateLimited = true;
        break;
      }
    }
    assert.ok(rateLimited, "Expected login requests to be rate limited");
  });

  it("applies rate limiter to refresh endpoint", async () => {
    const agent = createAgent();
    await login(agent, data.studentA.email, data.studentA.password, data.tenantA.subdomain);

    let rateLimited = false;
    for (let i = 0; i < 35; i++) {
      const res = await agent.post("/api/v1/auth/refresh");
      if (res.status === 429) {
        rateLimited = true;
        break;
      }
    }
    assert.ok(rateLimited, "Expected refresh requests to be rate limited");
  });

  it("applies rate limiter to receipt submission", async () => {
    const agent = createAgent();
    await login(agent, data.studentA.email, data.studentA.password, data.tenantA.subdomain);

    let rateLimited = false;
    for (let i = 0; i < 12; i++) {
      const res = await agent
        .post("/api/v1/payments/receipts")
        .set("x-tenant-subdomain", data.tenantA.subdomain)
        .send({
          courseId: data.courseA.id,
          amount: data.courseA.price,
          receiptImageUrl: `tenants/${data.tenantA.id}/receipts/test-${i}.pdf`,
          idempotencyKey: `rl-receipt-${i}`,
        });
      if (res.status === 429) {
        rateLimited = true;
        break;
      }
    }
    assert.ok(rateLimited, "Expected receipt submissions to be rate limited");
  });

  it("applies rate limiter to admin tenant creation", async () => {
    const { createSuperAdmin, loginSuperAdmin } = await import("./setup");
    await createSuperAdmin("superadmin@riwaq.test", "SuperAdminPass123!");
    const agent = createAgent();
    await loginSuperAdmin(agent, "superadmin@riwaq.test", "SuperAdminPass123!");

    let rateLimited = false;
    for (let i = 0; i < 35; i++) {
      const res = await agent.post("/api/v1/admin/tenants").send({
        name: "Spam Academy",
        subdomain: `spam-${i}-${Date.now()}`,
        teacherName: "Teacher",
        teacherEmail: `teacher-${i}-${Date.now()}@riwaq.test`,
        teacherPassword: "SecurePass123!",
      });
      if (res.status === 429) {
        rateLimited = true;
        break;
      }
    }
    assert.ok(rateLimited, "Expected admin tenant creation to be rate limited");
  });
});
