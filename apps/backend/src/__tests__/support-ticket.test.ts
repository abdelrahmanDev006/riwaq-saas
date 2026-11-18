import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import {
  createAgent,
  createSuperAdmin,
  resetDatabase,
  seedTestData,
  loginSuperAdmin,
  SeedResult,
  TestAgent,
} from "./setup";

describe("Support & Ticketing System", () => {
  let data: SeedResult;
  const superAdminEmail = "superadmin@riwaq.test";
  const superAdminPassword = "SuperAdminPass123!";

  beforeEach(async () => {
    await resetDatabase();
    data = await seedTestData();
    await createSuperAdmin(superAdminEmail, superAdminPassword);
  });

  const asSuperAdmin = async (): Promise<TestAgent> => {
    const agent = createAgent();
    await loginSuperAdmin(agent, superAdminEmail, superAdminPassword);
    return agent;
  };

  const asStudent = async (): Promise<TestAgent> => {
    const agent = createAgent();
    await agent
      .post("/api/v1/auth/login")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ email: data.studentA.email, password: data.studentA.password });
    return agent;
  };

  const asTeacher = async (): Promise<TestAgent> => {
    const agent = createAgent();
    await agent
      .post("/api/v1/auth/login")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ email: data.tenantAdminA.email, password: data.tenantAdminA.password });
    return agent;
  };

  it("allows student to create a ticket with valid subject & description", async () => {
    const studentAgent = await asStudent();
    const res = await studentAgent
      .post("/api/v1/support/tickets")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        subject: "مشكلة في تشغيل الفيديو",
        description: "الفيديو يتوقف عند الدقيقة الثانية",
        category: "TECHNICAL",
        priority: "HIGH",
      });

    assert.equal(res.status, 201);
    assert.ok(res.body.ticket.id);
    assert.ok(res.body.ticket.ticketNumber.startsWith("TCK-"));
    assert.equal(res.body.ticket.status, "OPEN");
  });

  it("allows teacher to list tickets for their academy", async () => {
    const studentAgent = await asStudent();
    await studentAgent
      .post("/api/v1/support/tickets")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        subject: "سؤال عن الامتحان",
        description: "هل الامتحان اختياري؟",
        category: "ACADEMIC",
        priority: "MEDIUM",
      });

    const teacherAgent = await asTeacher();
    const res = await teacherAgent
      .get("/api/v1/support/tickets")
      .set("x-tenant-subdomain", data.tenantA.subdomain);

    assert.equal(res.status, 200);
    assert.equal(res.body.tickets.length, 1);
    assert.equal(res.body.tickets[0].subject, "سؤال عن الامتحان");
  });

  it("allows teacher to reply to student ticket and marks it as staff reply", async () => {
    const studentAgent = await asStudent();
    const createRes = await studentAgent
      .post("/api/v1/support/tickets")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        subject: "استفسار عن الاشتراك",
        description: "كيف يمكنني الدفع عبر المحفظة الإلكترونية؟",
        category: "FINANCIAL",
        priority: "MEDIUM",
      });

    const ticketId = createRes.body.ticket.id;

    const teacherAgent = await asTeacher();
    const replyRes = await teacherAgent
      .post(`/api/v1/support/tickets/${ticketId}/messages`)
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        message: "أهلاً بك، يمكنك التحويل على رقم المحفظة الإلكترونية الموضح في صفحة الدفع.",
      });

    assert.equal(replyRes.status, 201);
    assert.equal(replyRes.body.reply.isStaffReply, true);
    assert.equal(replyRes.body.status, "IN_PROGRESS");
  });

  it("allows super admin to reply from admin panel and marks it as staff reply", async () => {
    const teacherAgent = await asTeacher();
    const createRes = await teacherAgent
      .post("/api/v1/support/tickets")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        subject: "طلب ترقية الخطة",
        description: "أريد ترقية الأكاديمية لخطة المحترفين",
        category: "FINANCIAL",
        priority: "HIGH",
      });

    const ticketId = createRes.body.ticket.id;

    const adminAgent = await asSuperAdmin();
    const replyRes = await adminAgent
      .post(`/api/v1/support/tickets/${ticketId}/messages`)
      .set("x-admin-context", "true")
      .send({
        message: "تم استلام طلب الترقية وسنتواصل معك فوراً.",
      });

    assert.equal(replyRes.status, 201);
    assert.equal(replyRes.body.reply.isStaffReply, true);
  });

  it("separates student tickets and platform tickets when teacher queries with scope", async () => {
    // 1. Student creates a ticket for academy
    const studentAgent = await asStudent();
    await studentAgent
      .post("/api/v1/support/tickets")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        subject: "سؤال عن المحاضرة",
        description: "ملاحظة بخصوص المحاضرة الأولى",
        category: "ACADEMIC",
        priority: "MEDIUM",
      });

    // 2. Teacher creates a ticket directed to the Platform
    const teacherAgent = await asTeacher();
    await teacherAgent
      .post("/api/v1/support/tickets")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        subject: "طلب ترقية سعة التخزين",
        description: "نريد ترقية السعة لمزيد من الفيديوهات",
        category: "FINANCIAL",
        priority: "HIGH",
      });

    // Query students scope
    const studentsRes = await teacherAgent
      .get("/api/v1/support/tickets?scope=students")
      .set("x-tenant-subdomain", data.tenantA.subdomain);

    assert.equal(studentsRes.status, 200);
    assert.equal(studentsRes.body.tickets.length, 1);
    assert.equal(studentsRes.body.tickets[0].subject, "سؤال عن المحاضرة");
    assert.equal(studentsRes.body.meta.studentsCount, 1);
    assert.equal(studentsRes.body.meta.platformCount, 1);

    // Query platform scope
    const platformRes = await teacherAgent
      .get("/api/v1/support/tickets?scope=platform")
      .set("x-tenant-subdomain", data.tenantA.subdomain);

    assert.equal(platformRes.status, 200);
    assert.equal(platformRes.body.tickets.length, 1);
    assert.equal(platformRes.body.tickets[0].subject, "طلب ترقية سعة التخزين");
  });

  it("allows student, teacher, and super admin to generate presigned upload URLs for support screenshots", async () => {
    // 1. Student uploading screenshot
    const studentAgent = await asStudent();
    const studentUploadRes = await studentAgent
      .post("/api/v1/uploads/presigned-attachment-url")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        fileName: "error-screenshot.png",
        fileType: "image/png",
        fileSize: 1024 * 500, // 500 KB
      });

    assert.equal(studentUploadRes.status, 200);
    assert.ok(studentUploadRes.body.uploadUrl);
    assert.ok(studentUploadRes.body.key.includes(`/support/`));

    // 2. Teacher uploading screenshot
    const teacherAgent = await asTeacher();
    const teacherUploadRes = await teacherAgent
      .post("/api/v1/uploads/presigned-attachment-url")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        fileName: "platform-issue.jpg",
        fileType: "image/jpeg",
        fileSize: 1024 * 800,
      });

    assert.equal(teacherUploadRes.status, 200);
    assert.ok(teacherUploadRes.body.uploadUrl);
    assert.ok(teacherUploadRes.body.key.includes(`/support/`));

    // 3. Super Admin uploading screenshot from admin panel without tenant subdomain
    const adminAgent = await asSuperAdmin();
    const adminUploadRes = await adminAgent
      .post("/api/v1/uploads/presigned-attachment-url")
      .set("x-admin-context", "true")
      .send({
        fileName: "admin-solution.png",
        fileType: "image/png",
        fileSize: 1024 * 300,
      });

    assert.equal(adminUploadRes.status, 200);
    assert.ok(adminUploadRes.body.uploadUrl);
    assert.ok(adminUploadRes.body.key.includes(`platform/support/`));
  });

  it("REGRESSION: ticket author cannot change the workflow status", async () => {
    const studentAgent = await asStudent();
    const createRes = await studentAgent
      .post("/api/v1/support/tickets")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        subject: "تغيير الحالة",
        description: "أريد إغلاق تذكرتي بنفسي",
        category: "GENERAL",
        priority: "LOW",
      });
    assert.equal(createRes.status, 201);
    const ticketId = createRes.body.ticket.id;

    const res = await studentAgent
      .patch(`/api/v1/support/tickets/${ticketId}/status`)
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ status: "RESOLVED" });

    assert.equal(res.status, 403, "authors must not resolve/close their own tickets");
  });

  it("REGRESSION: ticket rating is allowed only once after resolution", async () => {
    const studentAgent = await asStudent();
    const createRes = await studentAgent
      .post("/api/v1/support/tickets")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        subject: "تقييم الخدمة",
        description: "أريد تقييم التجربة بعد الحل",
        category: "GENERAL",
        priority: "LOW",
      });
    const ticketId = createRes.body.ticket.id;

    // Rating before resolution is rejected.
    const earlyRate = await studentAgent
      .post(`/api/v1/support/tickets/${ticketId}/rate`)
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ rating: 5 });
    assert.equal(earlyRate.status, 400);

    const teacherAgent = await asTeacher();
    const resolveRes = await teacherAgent
      .patch(`/api/v1/support/tickets/${ticketId}/status`)
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ status: "RESOLVED" });
    assert.equal(resolveRes.status, 200);

    const firstRate = await studentAgent
      .post(`/api/v1/support/tickets/${ticketId}/rate`)
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ rating: 5, feedback: "خدمة ممتازة" });
    assert.equal(firstRate.status, 200);

    const secondRate = await studentAgent
      .post(`/api/v1/support/tickets/${ticketId}/rate`)
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ rating: 1, feedback: "تغيير التقييم" });
    assert.equal(secondRate.status, 409, "tickets can only be rated once");
  });

  it("REGRESSION: cross-tenant support attachment keys are rejected", async () => {
    const studentAgent = await asStudent();
    const res = await studentAgent
      .post("/api/v1/support/tickets")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        subject: "مرفق غير صالح",
        description: "محاولة ربط مرفق أكاديمية أخرى",
        category: "GENERAL",
        priority: "LOW",
        attachmentUrl: `tenants/${data.tenantB.id}/support/foreign.png`,
      });

    assert.equal(res.status, 400);
  });
});
