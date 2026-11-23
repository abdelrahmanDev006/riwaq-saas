import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createAgent, createSuperAdmin, login, prisma, seedTestData } from "./setup";
import { env } from "../config/env";

async function fixture() {
  const s = await seedTestData();
  const tenantId = s.tenantA.id;
  const studentId = s.studentA.id;
  const courseId = s.courseA.id;
  const moduleId = s.moduleA.id;
  const scope = { tenantId, studentId };
  const teacher = createAgent();
  const student = createAgent();
  await login(teacher, s.tenantAdminA.email, s.tenantAdminA.password, s.tenantA.subdomain);
  await login(student, s.studentA.email, s.studentA.password, s.tenantA.subdomain);
  const receipt = (unit: string | null = moduleId, status: "PENDING" | "APPROVED" = "PENDING") =>
    prisma.paymentReceipt.create({ data: {
      ...scope, courseId, moduleId: unit, amount: 100, status, receiptImageUrl: "fixture",
    } });
  const refund = async (id: string) => {
    const request = await student.post(`/api/v1/payments/${id}/refund`)
      .set("x-tenant-subdomain", s.tenantA.subdomain).send({ reason: "Refund fixture" });
    assert.equal(request.status, 201, JSON.stringify(request.body));
    const result = await teacher.post(`/api/v1/payments/refunds/${request.body.refund.id}/approve`)
      .set("x-tenant-subdomain", s.tenantA.subdomain);
    assert.equal(result.status, 200, JSON.stringify(result.body));
  };
  const grant = () => prisma.moduleEnrollment.findUnique({
    where: { studentId_moduleId: { studentId, moduleId } },
  });
  const courseGrant = () => prisma.enrollment.findUnique({
    where: { studentId_courseId: { studentId, courseId } },
  });
  return { s, scope, courseId, moduleId, teacher, receipt, refund, grant, courseGrant };
}

describe("module receipt approval and refund", () => {
  for (const reviewer of ["platform", "academy"] as const) {
    it(`${reviewer} approval grants the unit only and refund revokes the unit`, async () => {
      const f = await fixture();
      const receipt = await f.receipt();
      if (reviewer === "platform") {
        const admin = createAgent();
        const email = "module-reviewer@riwaq.test";
        const password = "OnlyForReceiptTests12!";
        await createSuperAdmin(email, password);
        const loginRes = await admin.post("/api/v1/admin/login")
          .send({ email, password, pin: env.ADMIN_SECURITY_PIN });
        assert.equal(loginRes.status, 200, JSON.stringify(loginRes.body));
        const result = await admin.post(`/api/v1/admin/payments/${receipt.id}/status`).send({ status: "APPROVED" });
        assert.equal(result.status, 200, JSON.stringify(result.body));
      } else {
        const result = await f.teacher.post(`/api/v1/payments/${receipt.id}/approve`)
          .set("x-tenant-subdomain", f.s.tenantA.subdomain);
        assert.equal(result.status, 200, JSON.stringify(result.body));
      }
      assert.equal(await f.courseGrant(), null, "a module receipt must not grant full-course access");
      assert.equal((await f.grant())?.status, "ACTIVE");
      await f.refund(receipt.id);
      assert.equal((await f.grant())?.status, "SUSPENDED");
    });
  }

  it("an invalid module and course pairing leaves the payment pending", async () => {
    const f = await fixture();
    const otherCourse = await prisma.course.create({
      data: { tenantId: f.scope.tenantId, title: "Another course", price: 200, isPublished: true },
    });
    const wrongCourseModule = await prisma.module.create({
      data: { tenantId: f.scope.tenantId, courseId: otherCourse.id, title: "Another unit" },
    });
    const receipt = await f.receipt(wrongCourseModule.id);
    const result = await f.teacher.post(`/api/v1/payments/${receipt.id}/approve`)
      .set("x-tenant-subdomain", f.s.tenantA.subdomain);
    assert.equal(result.status, 404);
    assert.equal((await prisma.paymentReceipt.findUniqueOrThrow({ where: { id: receipt.id } })).status, "PENDING");
    assert.equal(await f.courseGrant(), null);
    assert.equal(await prisma.moduleEnrollment.count({ where: f.scope }), 0);
  });

  it("refund preserves a separate course grant and another approved module receipt", async () => {
    const f = await fixture();
    const [first, second] = await Promise.all([
      f.receipt(f.moduleId, "APPROVED"),
      f.receipt(f.moduleId, "APPROVED"),
      f.receipt(null, "APPROVED"),
    ]);
    await prisma.enrollment.create({ data: { ...f.scope, courseId: f.courseId, status: "ACTIVE" } });
    await prisma.moduleEnrollment.create({ data: { ...f.scope, moduleId: f.moduleId, status: "ACTIVE" } });
    await f.refund(first.id);
    assert.equal((await f.grant())?.status, "ACTIVE");
    await f.refund(second.id);
    assert.equal((await f.grant())?.status, "SUSPENDED");
    assert.equal((await f.courseGrant())?.status, "ACTIVE");
  });

  it("a course refund preserves module access but never counts it as a second course purchase", async () => {
    const f = await fixture();
    const [course] = await Promise.all([f.receipt(null, "APPROVED"), f.receipt(f.moduleId, "APPROVED")]);
    await prisma.enrollment.create({ data: { ...f.scope, courseId: f.courseId, status: "ACTIVE" } });
    await prisma.moduleEnrollment.create({ data: { ...f.scope, moduleId: f.moduleId, status: "ACTIVE" } });
    await f.refund(course.id);
    assert.equal((await f.courseGrant())?.status, "SUSPENDED");
    assert.equal((await f.grant())?.status, "ACTIVE");
  });
});
