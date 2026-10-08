import "./env";
import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { activateTenantPlan, resetDatabase, seedTestData, createAgent, login, prisma } from "./setup";
import { SubscriptionPlan } from "@riwaq/database";

describe("YouTube Plan Gating (ULTRA Only)", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("blocks FREE/BASIC tenant from creating a lesson with a YouTube URL", async () => {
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
      .post(`/api/v1/courses/modules/${seed.moduleA.id}/lessons`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain)
      .send({
        title: "درس تجربة يوتيوب",
        videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      });

    assert.equal(res.status, 403);
    assert.equal(res.body.code, "PLAN_UPGRADE_REQUIRED");
  });

  it("blocks FREE/BASIC tenant from updating an existing lesson with a YouTube URL", async () => {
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
      .put(`/api/v1/courses/modules/lessons/${seed.lessonA.id}`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain)
      .send({
        videoUrl: "https://youtu.be/dQw4w9WgXcQ",
      });

    assert.equal(res.status, 403);
    assert.equal(res.body.code, "PLAN_UPGRADE_REQUIRED");
  });

  it("blocks PRO tenant from updating an existing lesson with a YouTube URL", async () => {
    const seed = await seedTestData();
    const agent = createAgent();

    await prisma.tenant.update({
      where: { id: seed.tenantA.id },
      data: { plan: SubscriptionPlan.PRO },
    });

    await activateTenantPlan(seed.tenantA.id);
    await login(agent, seed.tenantAdminA.email, seed.tenantAdminA.password, seed.tenantA.subdomain);

    const res = await agent
      .put(`/api/v1/courses/modules/lessons/${seed.lessonA.id}`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain)
      .send({
        videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      });

    assert.equal(res.status, 403);
    assert.equal(res.body.code, "PLAN_UPGRADE_REQUIRED");
  });

  it("allows ULTRA tenant to create and update lessons with YouTube URLs", async () => {
    const seed = await seedTestData();
    const agent = createAgent();

    // Upgrade tenantA to ULTRA plan
    await prisma.tenant.update({
      where: { id: seed.tenantA.id },
      data: { plan: SubscriptionPlan.ULTRA },
    });

    await activateTenantPlan(seed.tenantA.id);
    await login(agent, seed.tenantAdminA.email, seed.tenantAdminA.password, seed.tenantA.subdomain);

    const res = await agent
      .put(`/api/v1/courses/modules/lessons/${seed.lessonA.id}`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain)
      .send({
        videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.lesson.videoUrl, "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  });
});
