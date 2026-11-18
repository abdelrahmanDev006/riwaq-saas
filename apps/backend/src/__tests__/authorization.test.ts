import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createAgent, resetDatabase, seedTestData, login, SeedResult, TestAgent } from "./setup";

describe("Authorization", () => {
  let data: SeedResult;

  beforeEach(async () => {
    await resetDatabase();
    data = await seedTestData();
  });

  const as = async (email: string, password: string, subdomain?: string): Promise<TestAgent> => {
    const agent = createAgent();
    await login(agent, email, password, subdomain);
    return agent;
  };

  it("STUDENT cannot create a course", async () => {
    const agent = await as(data.studentA.email, data.studentA.password, data.tenantA.subdomain);
    const res = await agent
      .post("/api/v1/courses/")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ title: "Hacked Course", price: 100 });
    assert.equal(res.status, 403);
  });

  it("STUDENT cannot update a course", async () => {
    const agent = await as(data.studentA.email, data.studentA.password, data.tenantA.subdomain);
    const res = await agent
      .put(`/api/v1/courses/${data.courseA.id}`)
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ title: "Hacked Course" });
    assert.equal(res.status, 403);
  });

  it("STUDENT cannot delete a course", async () => {
    const agent = await as(data.studentA.email, data.studentA.password, data.tenantA.subdomain);
    const res = await agent
      .delete(`/api/v1/courses/${data.courseA.id}`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(res.status, 403);
  });

  it("STUDENT cannot manage students", async () => {
    const agent = await as(data.studentA.email, data.studentA.password, data.tenantA.subdomain);
    const res = await agent
      .post(`/api/v1/students/${data.studentA.id}/toggle-status`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(res.status, 403);
  });

  it("STUDENT cannot approve payments", async () => {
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

    const agent = await as(data.studentA.email, data.studentA.password, data.tenantA.subdomain);
    const res = await agent
      .post(`/api/v1/payments/${receipt.id}/approve`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(res.status, 403);
  });

  it("TENANT_ADMIN can create, update, and delete courses", async () => {
    const agent = await as(data.tenantAdminA.email, data.tenantAdminA.password, data.tenantA.subdomain);

    const createRes = await agent
      .post("/api/v1/courses/")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ title: "New Course", price: 50 });
    assert.equal(createRes.status, 201);

    const updateRes = await agent
      .put(`/api/v1/courses/${data.courseA.id}`)
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ title: "Updated Course" });
    assert.equal(updateRes.status, 200);

    const deleteRes = await agent
      .delete(`/api/v1/courses/${createRes.body.course.id}`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(deleteRes.status, 200);
  });

  it("TENANT_ADMIN can manage students", async () => {
    const agent = await as(data.tenantAdminA.email, data.tenantAdminA.password, data.tenantA.subdomain);
    const res = await agent
      .post(`/api/v1/students/${data.studentA.id}/toggle-status`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(res.status, 200);
    assert.equal(res.body.isSuspended, true);
  });

  it("TENANT_ADMIN can approve payments", async () => {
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

    const agent = await as(data.tenantAdminA.email, data.tenantAdminA.password, data.tenantA.subdomain);
    const res = await agent
      .post(`/api/v1/payments/${receipt.id}/approve`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.enrollment.status, "ACTIVE");
  });

  it("INSTRUCTOR can create a course (current model allows INSTRUCTOR)", async () => {
    const agent = await as(data.instructorA.email, data.instructorA.password, data.tenantA.subdomain);
    const res = await agent
      .post("/api/v1/courses/")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ title: "Instructor Course", price: 100 });
    assert.equal(res.status, 201);
  });

  it("INSTRUCTOR cannot manage students", async () => {
    const agent = await as(data.instructorA.email, data.instructorA.password, data.tenantA.subdomain);
    const res = await agent
      .post(`/api/v1/students/${data.studentA.id}/toggle-status`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(res.status, 403);
  });

  it("INSTRUCTOR can approve payments (current model allows INSTRUCTOR)", async () => {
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

    const agent = await as(data.instructorA.email, data.instructorA.password, data.tenantA.subdomain);
    const res = await agent
      .post(`/api/v1/payments/${receipt.id}/approve`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.enrollment.status, "ACTIVE");
  });
});
