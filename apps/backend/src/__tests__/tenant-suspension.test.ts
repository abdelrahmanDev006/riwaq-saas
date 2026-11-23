import "./env";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { env } from "../config/env";
import { prisma, resetDatabase, createAgent, createSuperAdmin } from "./setup";
import bcrypt from "bcrypt";
import { BCRYPT_ROUNDS } from "../utils/authTokens";

describe("Tenant Suspension with Reason & Notification", () => {
  const adminEmail = "superadmin-suspend@riwaq.test";
  const adminPassword = "SuperAdminPassword123!";

  it("allows superadmin to suspend tenant with custom reason and displays it to teacher", async () => {
    await resetDatabase();
    await createSuperAdmin(adminEmail, adminPassword);

    // Create a tenant and teacher
    const tenant = await prisma.tenant.create({
      data: {
        name: "أكاديمية النجاح",
        subdomain: "alnajah-test",
        status: "ACTIVE",
      },
    });

    const teacherPassword = "TeacherPassword123!";
    const teacher = await prisma.user.create({
      data: {
        email: "teacher@alnajah.test",
        passwordHash: await bcrypt.hash(teacherPassword, BCRYPT_ROUNDS),
        firstName: "أحمد",
        lastName: "محمود",
        role: "TENANT_ADMIN",
        tenantId: tenant.id,
      },
    });

    const studentPassword = "StudentPassword123!";
    const student = await prisma.user.create({
      data: {
        email: "student@alnajah.test",
        passwordHash: await bcrypt.hash(studentPassword, BCRYPT_ROUNDS),
        firstName: "علي",
        lastName: "سعيد",
        role: "STUDENT",
        tenantId: tenant.id,
      },
    });

    // 1. Super Admin logs in
    const adminAgent = createAgent();
    const loginRes = await adminAgent
      .post("/api/v1/admin/login")
      .send({ email: adminEmail, password: adminPassword, pin: env.ADMIN_SECURITY_PIN });
    assert.equal(loginRes.status, 200);

    // 2. Super Admin suspends the tenant with a custom reason
    const customReason = "يرجى التواصل مع الإدارة لمراجعة خطة الاشتراك وسداد الرسوم المتأخرة.";
    const suspendRes = await adminAgent
      .post(`/api/v1/admin/tenants/${tenant.id}/toggle-status`)
      .send({ status: "SUSPENDED", reason: customReason });

    assert.equal(suspendRes.status, 200);
    assert.equal(suspendRes.body.tenant.status, "SUSPENDED");
    assert.equal(suspendRes.body.tenant.suspensionReason, customReason);

    // Check DB record
    const updatedTenant = await prisma.tenant.findUnique({ where: { id: tenant.id } });
    assert.equal(updatedTenant?.status, "SUSPENDED");
    assert.equal(updatedTenant?.suspensionReason, customReason);

    // 3. Teacher attempts login (via subdomain header)
    const teacherAgent = createAgent();
    const teacherLoginRes = await teacherAgent
      .post("/api/v1/auth/login")
      .set("x-tenant-subdomain", tenant.subdomain)
      .send({ email: teacher.email, password: teacherPassword });

    assert.equal(teacherLoginRes.status, 403);
    assert.equal(teacherLoginRes.body.isSuspendedTenant, true);
    assert.equal(teacherLoginRes.body.suspensionReason, customReason);

    // 4. Teacher attempts root-domain login (without subdomain header)
    const teacherRootLoginRes = await createAgent()
      .post("/api/v1/auth/login")
      .send({ email: teacher.email, password: teacherPassword });

    assert.equal(teacherRootLoginRes.status, 403);
    assert.equal(teacherRootLoginRes.body.isSuspendedTenant, true);
    assert.equal(teacherRootLoginRes.body.suspensionReason, customReason);

    // 5. Student attempts login to suspended tenant
    const studentAgent = createAgent();
    const studentLoginRes = await studentAgent
      .post("/api/v1/auth/login")
      .set("x-tenant-subdomain", tenant.subdomain)
      .send({ email: student.email, password: studentPassword });

    assert.equal(studentLoginRes.status, 403);
    assert.equal(studentLoginRes.body.isSuspendedTenant, true);
    // Student must NOT receive administrative internal dispute reason
    assert.equal(studentLoginRes.body.suspensionReason, undefined);

    // 6. Public visitor checks tenant info
    const publicRes = await createAgent().get(`/api/v1/public/tenants/${tenant.subdomain}`);
    assert.equal(publicRes.status, 403);
    assert.equal(publicRes.body.isSuspended, true);
    assert.equal(publicRes.body.suspensionReason, undefined);

    // 7. Super Admin re-activates the tenant
    const reactivateRes = await adminAgent
      .post(`/api/v1/admin/tenants/${tenant.id}/toggle-status`)
      .send({ status: "ACTIVE" });

    assert.equal(reactivateRes.status, 200);
    assert.equal(reactivateRes.body.tenant.status, "ACTIVE");
    assert.equal(reactivateRes.body.tenant.suspensionReason, null);

    // Check DB record cleared
    const reactivatedTenant = await prisma.tenant.findUnique({ where: { id: tenant.id } });
    assert.equal(reactivatedTenant?.status, "ACTIVE");
    assert.equal(reactivatedTenant?.suspensionReason, null);

    // 8. Teacher logs in successfully after reactivation
    const teacherSuccessRes = await teacherAgent
      .post("/api/v1/auth/login")
      .set("x-tenant-subdomain", tenant.subdomain)
      .send({ email: teacher.email, password: teacherPassword });

    assert.equal(teacherSuccessRes.status, 200);
    assert.equal(teacherSuccessRes.body.role, "TENANT_ADMIN");
    assert.ok(teacherSuccessRes.body.token);
  });
});
