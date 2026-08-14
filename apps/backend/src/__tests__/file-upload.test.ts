import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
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
      .post("/api/v1/uploads/presigned-url")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ fileName: "receipt.gif", fileType: "image/gif", fileSize: 1024 });
    assert.equal(res.status, 400);
  });

  it("rejects extension/type mismatch for receipt", async () => {
    const agent = await asStudent();
    const res = await agent
      .post("/api/v1/uploads/presigned-url")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ fileName: "receipt.exe", fileType: "image/jpeg", fileSize: 1024 });
    assert.equal(res.status, 400);
  });

  it("rejects oversized receipt", async () => {
    const agent = await asStudent();
    const res = await agent
      .post("/api/v1/uploads/presigned-url")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ fileName: "receipt.pdf", fileType: "application/pdf", fileSize: 15 * 1024 * 1024 });
    assert.equal(res.status, 400);
  });

  it("rejects receipt upload without fileSize", async () => {
    const agent = await asStudent();
    const res = await agent
      .post("/api/v1/uploads/presigned-url")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ fileName: "receipt.pdf", fileType: "application/pdf" });
    assert.equal(res.status, 400);
  });

  it("rejects invalid MIME type for video", async () => {
    const agent = await asAdmin();
    const res = await agent
      .post("/api/v1/uploads/presigned-video-url")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ courseId: data.courseA.id, fileName: "lesson.avi", fileType: "video/x-msvideo", fileSize: 1024 });
    assert.equal(res.status, 400);
  });

  it("rejects video upload by INSTRUCTOR role", async () => {
    const agent = await asInstructor();
    const res = await agent
      .post("/api/v1/uploads/presigned-video-url")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ courseId: data.courseA.id, fileName: "lesson.mp4", fileType: "video/mp4", fileSize: 1024 });
    assert.equal(res.status, 403);
  });

  it("rejects video upload for course in another tenant", async () => {
    const agent = createAgent();
    await login(agent, data.tenantAdminA.email, data.tenantAdminA.password, data.tenantA.subdomain);
    const res = await agent
      .post("/api/v1/uploads/presigned-video-url")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ courseId: data.courseB.id, fileName: "lesson.mp4", fileType: "video/mp4", fileSize: 1024 });
    assert.equal(res.status, 404);
  });

  it("rejects cross-tenant receipt image key in payment submission", async () => {
    const agent = await asStudent();
    const res = await agent
      .post("/api/v1/payments/receipts")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        courseId: data.courseA.id,
        amount: data.courseA.price,
        receiptImageUrl: `tenants/${data.tenantB.id}/receipts/test.pdf`,
        idempotencyKey: "fu-cross-tenant",
      });
    assert.equal(res.status, 400);
  });

  it("rejects cross-tenant video URL in lesson update", async () => {
    const agent = await asAdmin();
    const res = await agent
      .put(`/api/v1/courses/modules/lessons/${data.lessonA.id}`)
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ videoUrl: `tenants/${data.tenantB.id}/courses/course/video.mp4` });
    assert.equal(res.status, 400);
  });

  it("rejects javascript: URL as thumbnail", async () => {
    const agent = await asAdmin();
    const res = await agent
      .put(`/api/v1/courses/${data.courseA.id}`)
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ thumbnailUrl: "javascript:alert(1)" });
    assert.equal(res.status, 400);
  });

  it("rejects data: URL as thumbnail", async () => {
    const agent = await asAdmin();
    const res = await agent
      .put(`/api/v1/courses/${data.courseA.id}`)
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ thumbnailUrl: "data:text/html,<script>alert(1)</script>" });
    assert.equal(res.status, 400);
  });
});

describe("Local Direct Upload Hardening", () => {
  let data: SeedResult;

  beforeEach(async () => {
    await resetDatabase();
    data = await seedTestData();
  });

  const sign = (key: string, maxBytes: number, expires: number): string =>
    crypto
      .createHmac("sha256", process.env.JWT_SECRET || "test-jwt-secret-do-not-use-in-production")
      .update(`${key}:${maxBytes}:${expires}`)
      .digest("base64");

  const signedQuery = (key: string, maxBytes: number, expires: number): string => {
    const sig = sign(key, maxBytes, expires);
    return `key=${encodeURIComponent(key)}&maxBytes=${maxBytes}&expires=${expires}&signature=${encodeURIComponent(sig)}`;
  };

  it("rejects uploads without a signature", async () => {
    const agent = createAgent();
    const res = await agent
      .put(`/api/v1/uploads/local-direct-upload?key=${encodeURIComponent("tenants/a/receipts/x.pdf")}`)
      .send("hello");
    assert.equal(res.status, 401);
  });

  it("rejects a forged signature", async () => {
    const agent = createAgent();
    const res = await agent
      .put(`/api/v1/uploads/local-direct-upload?key=${encodeURIComponent("tenants/a/receipts/x.pdf")}&maxBytes=1024&expires=${Math.floor(Date.now() / 1000) + 300}&signature=forged`)
      .send("hello");
    assert.equal(res.status, 401);
  });

  it("rejects an expired signed link", async () => {
    const agent = createAgent();
    const res = await agent
      .put(`/api/v1/uploads/local-direct-upload?${signedQuery("tenants/a/receipts/x.pdf", 1024, Math.floor(Date.now() / 1000) - 10)}`)
      .send("hello");
    assert.equal(res.status, 401);
  });

  it("rejects a signed link declaring an oversized file", async () => {
    const agent = createAgent();
    const res = await agent
      .put(`/api/v1/uploads/local-direct-upload?${signedQuery("tenants/a/receipts/x.pdf", 3 * 1024 * 1024 * 1024, Math.floor(Date.now() / 1000) + 300)}`)
      .send("hello");
    assert.equal(res.status, 401);
  });

  it("rejects directory traversal even with a valid signature", async () => {
    const agent = createAgent();
    const res = await agent
      .put(`/api/v1/uploads/local-direct-upload?${signedQuery("../../etc/passwd", 1024, Math.floor(Date.now() / 1000) + 300)}`)
      .send("hello");
    assert.equal(res.status, 400);
  });

  it("rejects keys outside the tenants/ prefix even with a valid signature", async () => {
    const agent = createAgent();
    const res = await agent
      .put(`/api/v1/uploads/local-direct-upload?${signedQuery("arbitrary.txt", 1024, Math.floor(Date.now() / 1000) + 300)}`)
      .send("hello");
    assert.equal(res.status, 400);
  });

  it("rejects a body larger than the signed size", async () => {
    const agent = createAgent();
    const res = await agent
      .put(`/api/v1/uploads/local-direct-upload?${signedQuery("tenants/a/receipts/x.pdf", 100, Math.floor(Date.now() / 1000) + 300)}`)
      .set("Content-Type", "application/pdf")
      .send("x".repeat(200));
    assert.equal(res.status, 413);
  });

  it("accepts a valid signed upload and writes the file", async () => {
    const agent = createAgent();
    await login(agent, data.studentA.email, data.studentA.password, data.tenantA.subdomain);
    const presign = await agent
      .post("/api/v1/uploads/presigned-url")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ fileName: "receipt.pdf", fileType: "application/pdf", fileSize: 512 });

    assert.equal(presign.status, 200);
    const uploadUrl = new URL(presign.body.uploadUrl);
    const key = presign.body.key;
    const put = await agent
      .put(`/api/v1/uploads/local-direct-upload?${uploadUrl.searchParams.toString()}`)
      .set("Content-Type", "application/pdf")
      .send(Buffer.from("%PDF-test-content"));

    assert.equal(put.status, 200);
    const filePath = path.join(process.cwd(), "uploads", key);
    assert.equal(fs.existsSync(filePath), true);
    fs.unlinkSync(filePath);
  });
});
