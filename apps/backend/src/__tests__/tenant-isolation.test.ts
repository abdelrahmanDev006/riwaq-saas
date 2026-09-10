import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import {
  createAgent,
  resetDatabase,
  seedTestData,
  login,
  SeedResult,
  TestAgent,
} from "./setup";

describe("Multi-Tenant Isolation", () => {
  let data: SeedResult;

  beforeEach(async () => {
    await resetDatabase();
    data = await seedTestData();
  });

  const asTenantAdminA = async (): Promise<TestAgent> => {
    const agent = createAgent();
    await login(agent, data.tenantAdminA.email, data.tenantAdminA.password, data.tenantA.subdomain);
    return agent;
  };

  const asTenantAdminB = async (): Promise<TestAgent> => {
    const agent = createAgent();
    await login(agent, data.tenantAdminB.email, data.tenantAdminB.password, data.tenantB.subdomain);
    return agent;
  };

  it("Tenant A admin cannot read Tenant B courses", async () => {
    const agent = await asTenantAdminA();
    const res = await agent
      .get(`/api/v1/courses/${data.courseB.id}`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(res.status, 404);
  });

  it("Tenant A admin cannot update Tenant B course", async () => {
    const agent = await asTenantAdminA();
    const res = await agent
      .put(`/api/v1/courses/${data.courseB.id}`)
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ title: "Hacked Course" });
    assert.equal(res.status, 404);
  });

  it("Tenant A admin cannot delete Tenant B course", async () => {
    const agent = await asTenantAdminA();
    const res = await agent
      .delete(`/api/v1/courses/${data.courseB.id}`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(res.status, 404);
  });

  it("Tenant A admin cannot update Tenant B students", async () => {
    const agent = await asTenantAdminA();
    const res = await agent
      .put(`/api/v1/students/${data.studentB.id}`)
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ firstName: "Hacked" });
    assert.equal(res.status, 404);
  });

  it("Tenant A admin cannot toggle Tenant B student status", async () => {
    const agent = await asTenantAdminA();
    const res = await agent
      .post(`/api/v1/students/${data.studentB.id}/toggle-status`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(res.status, 404);
  });

  it("Tenant A admin cannot access lessons under another tenant header", async () => {
    const agent = await asTenantAdminA();
    const res = await agent
      .get(`/api/v1/lessons/${data.lessonA.id}/stream-url`)
      .set("x-tenant-subdomain", data.tenantB.subdomain);
    // stream-url is intentionally optional-auth (guests stream free previews), so
    // the tenant-scoped lookup rejects the foreign lesson with 404 instead of
    // leaking its existence via a 403.
    assert.equal(res.status, 404);
  });

  it("Tenant A admin cannot stream Tenant B paid lesson even with Tenant B header", async () => {
    const { prisma } = await import("./setup");
    const moduleB = await prisma.module.create({
      data: { title: "Module B Stream", order: 0, courseId: data.courseB.id, tenantId: data.tenantB.id },
    });
    const lessonB = await prisma.lesson.create({
      data: {
        title: "Paid Lesson B",
        isFreePreview: false,
        videoUrl: `tenants/${data.tenantB.id}/videos/test.mp4`,
        moduleId: moduleB.id,
        tenantId: data.tenantB.id,
      },
    });

    const agent = await asTenantAdminA();
    const res = await agent
      .get(`/api/v1/lessons/${lessonB.id}/stream-url`)
      .set("x-tenant-subdomain", data.tenantB.subdomain);
    assert.equal(res.status, 403);
  });

  it("Tenant A admin cannot update Tenant B module", async () => {
    const { prisma } = await import("./setup");
    const courseB2 = await prisma.course.create({
      data: { title: "Course B2", price: 50, isPublished: true, tenantId: data.tenantB.id },
    });
    const moduleB = await prisma.module.create({
      data: { title: "Module B", order: 0, courseId: courseB2.id, tenantId: data.tenantB.id },
    });

    const agent = await asTenantAdminA();
    const res = await agent
      .put(`/api/v1/courses/modules/${moduleB.id}`)
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ title: "Hacked Module" });
    assert.equal(res.status, 404);
  });

  it("Tenant A admin cannot update Tenant B lesson", async () => {
    const { prisma } = await import("./setup");
    const courseB2 = await prisma.course.create({
      data: { title: "Course B2", price: 50, isPublished: true, tenantId: data.tenantB.id },
    });
    const moduleB = await prisma.module.create({
      data: { title: "Module B", order: 0, courseId: courseB2.id, tenantId: data.tenantB.id },
    });
    const lessonB = await prisma.lesson.create({
      data: { title: "Lesson B", moduleId: moduleB.id, tenantId: data.tenantB.id },
    });

    const agent = await asTenantAdminA();
    const res = await agent
      .put(`/api/v1/courses/modules/lessons/${lessonB.id}`)
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ title: "Hacked Lesson" });
    assert.equal(res.status, 404);
  });

  it("Tenant A student cannot access Tenant B course enrollment status", async () => {
    const agent = createAgent();
    await login(agent, data.studentA.email, data.studentA.password, data.tenantA.subdomain);
    const res = await agent
      .get(`/api/v1/courses/${data.courseB.id}/enrollment-status`)
      .set("x-tenant-subdomain", data.tenantB.subdomain);
    // Tenant context mismatch is rejected before the course lookup.
    assert.equal(res.status, 403);
  });

  it("Tenant A student cannot submit receipt for Tenant B course", async () => {
    const agent = createAgent();
    await login(agent, data.studentA.email, data.studentA.password, data.tenantA.subdomain);
    const res = await agent
      .post("/api/v1/payments/receipts")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        courseId: data.courseB.id,
        amount: data.courseB.price,
        receiptImageUrl: `tenants/${data.tenantA.id}/receipts/test.pdf`,
        idempotencyKey: "ti-cross-tenant",
      });
    assert.equal(res.status, 404);
  });

  it("Tenant A admin cannot approve Tenant B payment receipt", async () => {
    const { prisma } = await import("./setup");
    const receipt = await prisma.paymentReceipt.create({
      data: {
        studentId: data.studentB.id,
        courseId: data.courseB.id,
        amount: data.courseB.price,
        receiptImageUrl: `tenants/${data.tenantB.id}/receipts/test.pdf`,
        tenantId: data.tenantB.id,
        status: "PENDING",
      },
    });

    const agent = await asTenantAdminA();
    const res = await agent
      .post(`/api/v1/payments/${receipt.id}/approve`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(res.status, 404);
  });

  it("Manipulating tenant subdomain header does not bypass isolation", async () => {
    const agent = await asTenantAdminA();
    // Authenticated as Tenant A, but request Tenant B resource with Tenant B header.
    const res = await agent
      .get(`/api/v1/courses/${data.courseB.id}`)
      .set("x-tenant-subdomain", data.tenantB.subdomain);
    // The user belongs to Tenant A, so enforceTenantAccess should reject Tenant B context.
    assert.equal(res.status, 403);
  });
});
