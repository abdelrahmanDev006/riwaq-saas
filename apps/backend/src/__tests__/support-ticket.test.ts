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
        description: "كيف يمكنني الدفع فودافون كاش؟",
        category: "FINANCIAL",
        priority: "MEDIUM",
      });

    const ticketId = createRes.body.ticket.id;

    const teacherAgent = await asTeacher();
    const replyRes = await teacherAgent
      .post(`/api/v1/support/tickets/${ticketId}/messages`)
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        message: "أهلاً بك، يمكنك التحويل على رقم فودافون كاش الموضح في صفحة الدفع.",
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

  it("allows ticket creator to rate service after ticket is resolved", async () => {
    const studentAgent = await asStudent();
    const createRes = await studentAgent
      .post("/api/v1/support/tickets")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        subject: "مشكلة تسجيل الدخول",
        description: "نسيت كلمة المرور",
        category: "TECHNICAL",
        priority: "LOW",
      });

    const ticketId = createRes.body.ticket.id;

    const teacherAgent = await asTeacher();
    await teacherAgent
      .patch(`/api/v1/support/tickets/${ticketId}/status`)
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ status: "RESOLVED" });

    const rateRes = await studentAgent
      .post(`/api/v1/support/tickets/${ticketId}/rate`)
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        rating: 5,
        feedback: "شكراً تم حل المشكلة بسرعة واحترافية!",
      });

    assert.equal(rateRes.status, 200);
    assert.equal(rateRes.body.ticket.rating, 5);
  });
});
