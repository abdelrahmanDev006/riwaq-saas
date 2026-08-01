import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createAgent, resetDatabase, seedTestData, login, SeedResult, TestAgent } from "./setup";

describe("File Upload Security", () => {
  let data: SeedResult;

  beforeEach(async () => {
    await resetDatabase();
    data = await seedTestData();
  });

  const asStudent = async (): Promise<TestAgent> => {
    const agent = createAgent();
    await login(agent, data.studentA.email, data.studentA.password, data.tenantA.subdomain);
    return agent;
  };

  const asAdmin = async (): Promise<TestAgent> => {
    const agent = createAgent();
    await login(agent, data.tenantAdminA.email, data.tenantAdminA.password, data.tenantA.subdomain);
    return agent;
  };

  const asInstructor = async (): Promise<TestAgent> => {
    const agent = createAgent();
    await login(agent, data.instructorA.email, data.instructorA.password, data.tenantA.subdomain);
    return agent;
  };

  it("rejects invalid MIME type for receipt", async () => {
    const agent = await asStudent();
    const res = await agent
      .post("/api/uploads/presigned-url")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ fileName: "receipt.gif", fileType: "image/gif", fileSize: 1024 });
    assert.equal(res.status, 400);
  });

  it("rejects extension/type mismatch for receipt", async () => {
    const agent = await asStudent();
    const res = await agent
      .post("/api/uploads/presigned-url")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ fileName: "receipt.exe", fileType: "image/jpeg", fileSize: 1024 });
    assert.equal(res.status, 400);
  });

  it("rejects oversized receipt", async () => {
    const agent = await asStudent();
    const res = await agent
      .post("/api/uploads/presigned-url")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ fileName: "receipt.pdf", fileType: "application/pdf", fileSize: 15 * 1024 * 1024 });
    assert.equal(res.status, 400);
  });

  it("rejects receipt upload without fileSize", async () => {
    const agent = await asStudent();
    const res = await agent
      .post("/api/uploads/presigned-url")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ fileName: "receipt.pdf", fileType: "application/pdf" });
    assert.equal(res.status, 400);
  });

  it("rejects invalid MIME type for video", async () => {
    const agent = await asAdmin();
    const res = await agent
      .post("/api/uploads/presigned-video-url")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ courseId: data.courseA.id, fileName: "lesson.avi", fileType: "video/x-msvideo", fileSize: 1024 });
    assert.equal(res.status, 400);
  });

  it("rejects video upload by INSTRUCTOR role", async () => {
    const agent = await asInstructor();
    const res = await agent
      .post("/api/uploads/presigned-video-url")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ courseId: data.courseA.id, fileName: "lesson.mp4", fileType: "video/mp4", fileSize: 1024 });
    assert.equal(res.status, 403);
  });

  it("rejects video upload for course in another tenant", async () => {
    const agent = createAgent();
    await login(agent, data.tenantAdminA.email, data.tenantAdminA.password, data.tenantA.subdomain);
    const res = await agent
      .post("/api/uploads/presigned-video-url")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ courseId: data.courseB.id, fileName: "lesson.mp4", fileType: "video/mp4", fileSize: 1024 });
    assert.equal(res.status, 404);
  });

  it("rejects cross-tenant receipt image key in payment submission", async () => {
    const agent = await asStudent();
    const res = await agent
      .post("/api/payments/receipts")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        courseId: data.courseA.id,
        amount: data.courseA.price,
        receiptImageUrl: `tenants/${data.tenantB.id}/receipts/test.pdf`,
      });
    assert.equal(res.status, 400);
  });

  it("rejects cross-tenant video URL in lesson update", async () => {
    const agent = await asAdmin();
    const res = await agent
      .put(`/api/courses/modules/lessons/${data.lessonA.id}`)
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ videoUrl: `tenants/${data.tenantB.id}/courses/course/video.mp4` });
    assert.equal(res.status, 400);
  });

  it("rejects javascript: URL as thumbnail", async () => {
    const agent = await asAdmin();
    const res = await agent
      .put(`/api/courses/${data.courseA.id}`)
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ thumbnailUrl: "javascript:alert(1)" });
    assert.equal(res.status, 400);
  });

  it("rejects data: URL as thumbnail", async () => {
    const agent = await asAdmin();
    const res = await agent
      .put(`/api/courses/${data.courseA.id}`)
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ thumbnailUrl: "data:text/html,<script>alert(1)</script>" });
    assert.equal(res.status, 400);
  });
});
