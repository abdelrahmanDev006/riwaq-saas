import "./env";
import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { activateTenantPlan, resetDatabase, seedTestData, createAgent, login, createSuperAdmin, loginSuperAdmin, prisma } from "./setup";
import { SubscriptionPlan } from "@riwaq/database";

describe("Course Watch Analytics Plan Gating (ULTRA Only)", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("blocks FREE tenant from accessing course watch analytics", async () => {
    const seed = await seedTestData();
    const agent = createAgent();

    // Ensure tenantA is on FREE plan
    await prisma.tenant.update({
      where: { id: seed.tenantA.id },
      data: { plan: SubscriptionPlan.FREE },
    });

    await activateTenantPlan(seed.tenantA.id);
    await login(agent, seed.tenantAdminA.email, seed.tenantAdminA.password, seed.tenantA.subdomain);

    const res = await agent
      .get(`/api/v1/tenant/courses/${seed.courseA.id}/analytics`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain);

    assert.equal(res.status, 403);
    assert.equal(res.body.code, "PLAN_UPGRADE_REQUIRED");
    assert.equal(res.body.requiredPlan, "ULTRA");
  });

  it("blocks BASIC tenant from accessing course watch analytics", async () => {
    const seed = await seedTestData();
    const agent = createAgent();

    // Ensure tenantA is on BASIC plan
    await prisma.tenant.update({
      where: { id: seed.tenantA.id },
      data: { plan: SubscriptionPlan.BASIC },
    });

    await activateTenantPlan(seed.tenantA.id);
    await login(agent, seed.tenantAdminA.email, seed.tenantAdminA.password, seed.tenantA.subdomain);

    const res = await agent
      .get(`/api/v1/tenant/courses/${seed.courseA.id}/analytics`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain);

    assert.equal(res.status, 403);
    assert.equal(res.body.code, "PLAN_UPGRADE_REQUIRED");
    assert.equal(res.body.requiredPlan, "ULTRA");
  });

  it("blocks PRO tenant from accessing course watch analytics", async () => {
    const seed = await seedTestData();
    const agent = createAgent();

    await prisma.tenant.update({
      where: { id: seed.tenantA.id },
      data: { plan: SubscriptionPlan.PRO },
    });

    await activateTenantPlan(seed.tenantA.id);
    await login(agent, seed.tenantAdminA.email, seed.tenantAdminA.password, seed.tenantA.subdomain);

    const res = await agent
      .get(`/api/v1/tenant/courses/${seed.courseA.id}/analytics`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain);

    assert.equal(res.status, 403);
    assert.equal(res.body.code, "PLAN_UPGRADE_REQUIRED");
    assert.equal(res.body.requiredPlan, "ULTRA");
  });

  it("allows ULTRA tenant to access course watch analytics", async () => {
    const seed = await seedTestData();
    const agent = createAgent();

    // Ensure tenantA is on ULTRA plan
    await prisma.tenant.update({
      where: { id: seed.tenantA.id },
      data: { plan: SubscriptionPlan.ULTRA },
    });

    await activateTenantPlan(seed.tenantA.id);
    await login(agent, seed.tenantAdminA.email, seed.tenantAdminA.password, seed.tenantA.subdomain);

    const res = await agent
      .get(`/api/v1/tenant/courses/${seed.courseA.id}/analytics`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain);

    assert.equal(res.status, 200);
    assert.ok(res.body.summary);
    assert.ok(Array.isArray(res.body.lessons));
    assert.ok(Array.isArray(res.body.students));
  });

  it("REGRESSION: the discontinued ENTERPRISE plan is rejected by the admin API", async () => {
    const seed = await seedTestData();
    const adminEmail = "plan-removal-admin@test.local";
    const adminPassword = "PlanRemovalAdmin123!";
    await createSuperAdmin(adminEmail, adminPassword);
    const adminAgent = createAgent();
    await loginSuperAdmin(adminAgent, adminEmail, adminPassword);

    const res = await adminAgent
      .post(`/api/v1/admin/tenants/${seed.tenantA.id}/plan`)
      .send({ plan: "ENTERPRISE" });

    assert.equal(res.status, 400, "ENTERPRISE must no longer be assignable");

    const tenant = await prisma.tenant.findUnique({ where: { id: seed.tenantA.id } });
    assert.notEqual(tenant?.plan, "ENTERPRISE");
  });

  it("accepts the new ULTRA plan via the admin API", async () => {
    const seed = await seedTestData();
    const adminEmail = "ultra-admin@test.local";
    const adminPassword = "UltraAdmin123!";
    await createSuperAdmin(adminEmail, adminPassword);
    const adminAgent = createAgent();
    await loginSuperAdmin(adminAgent, adminEmail, adminPassword);

    const res = await adminAgent
      .post(`/api/v1/admin/tenants/${seed.tenantA.id}/plan`)
      .send({ plan: "ULTRA" });

    assert.equal(res.status, 200, "ULTRA must be assignable");
    const tenant = await prisma.tenant.findUnique({ where: { id: seed.tenantA.id } });
    assert.equal(tenant?.plan, "ULTRA");
  });
});
