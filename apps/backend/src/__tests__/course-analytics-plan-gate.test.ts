import "./env";
import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { resetDatabase, seedTestData, createAgent, login, prisma } from "./setup";
import { SubscriptionPlan } from "@riwaq/database";

describe("Course Watch Analytics Plan Gating (PRO Only)", () => {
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

    await login(agent, seed.tenantAdminA.email, seed.tenantAdminA.password, seed.tenantA.subdomain);

    const res = await agent
      .get(`/api/v1/tenant/courses/${seed.courseA.id}/analytics`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain);

    assert.equal(res.status, 403);
    assert.equal(res.body.code, "PLAN_UPGRADE_REQUIRED");
    assert.equal(res.body.requiredPlan, "PRO");
  });

  it("blocks BASIC tenant from accessing course watch analytics", async () => {
    const seed = await seedTestData();
    const agent = createAgent();

    // Ensure tenantA is on BASIC plan
    await prisma.tenant.update({
      where: { id: seed.tenantA.id },
      data: { plan: SubscriptionPlan.BASIC },
    });

    await login(agent, seed.tenantAdminA.email, seed.tenantAdminA.password, seed.tenantA.subdomain);

    const res = await agent
      .get(`/api/v1/tenant/courses/${seed.courseA.id}/analytics`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain);

    assert.equal(res.status, 403);
    assert.equal(res.body.code, "PLAN_UPGRADE_REQUIRED");
    assert.equal(res.body.requiredPlan, "PRO");
  });

  it("allows PRO tenant to access course watch analytics", async () => {
    const seed = await seedTestData();
    const agent = createAgent();

    // Ensure tenantA is on PRO plan
    await prisma.tenant.update({
      where: { id: seed.tenantA.id },
      data: { plan: SubscriptionPlan.PRO },
    });

    await login(agent, seed.tenantAdminA.email, seed.tenantAdminA.password, seed.tenantA.subdomain);

    const res = await agent
      .get(`/api/v1/tenant/courses/${seed.courseA.id}/analytics`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain);

    assert.equal(res.status, 200);
    assert.ok(res.body.summary);
    assert.ok(Array.isArray(res.body.lessons));
    assert.ok(Array.isArray(res.body.students));
  });

  it("allows ENTERPRISE tenant to access course watch analytics", async () => {
    const seed = await seedTestData();
    const agent = createAgent();

    // Ensure tenantA is on ENTERPRISE plan
    await prisma.tenant.update({
      where: { id: seed.tenantA.id },
      data: { plan: SubscriptionPlan.ENTERPRISE },
    });

    await login(agent, seed.tenantAdminA.email, seed.tenantAdminA.password, seed.tenantA.subdomain);

    const res = await agent
      .get(`/api/v1/tenant/courses/${seed.courseA.id}/analytics`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain);

    assert.equal(res.status, 200);
    assert.ok(res.body.summary);
    assert.ok(Array.isArray(res.body.lessons));
    assert.ok(Array.isArray(res.body.students));
  });
});
