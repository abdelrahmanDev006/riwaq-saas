import "./env";
import { test, describe, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { prisma, resetDatabase, seedTestData, createAgent, login } from "./setup";

const TEST_PASSWORD = "SecurePassword123!";

describe("Instructor Management & Plan Gating", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  after(async () => {
    await prisma.$disconnect();
  });

  test("FREE plan tenant cannot create instructors (returns 403 FEATURE_LOCKED)", async () => {
    const data = await seedTestData();

    // Set Tenant A to FREE plan
    await prisma.tenant.update({
      where: { id: data.tenantA.id },
      data: { plan: "FREE" },
    });

    const agent = createAgent();
    await login(agent, data.tenantAdminA.email, TEST_PASSWORD, data.tenantA.subdomain);

    const res = await agent
      .post("/api/v1/tenant/instructors")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        firstName: "أحمد",
        lastName: "مدرس",
        email: "instructor_free@test.com",
        password: "Password123!",
        phone: "01011112222",
      });

    assert.equal(res.status, 403);
    assert.equal(res.body.code, "FEATURE_LOCKED");
    assert.equal(res.body.requiredPlan, "BASIC");
  });

  test("BASIC plan tenant can create, list, update, and delete instructors", async () => {
    const data = await seedTestData();

    // Set Tenant A to BASIC plan
    await prisma.tenant.update({
      where: { id: data.tenantA.id },
      data: { plan: "BASIC" },
    });

    const agent = createAgent();
    await login(agent, data.tenantAdminA.email, TEST_PASSWORD, data.tenantA.subdomain);

    // 1. Create Instructor
    const createRes = await agent
      .post("/api/v1/tenant/instructors")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        firstName: "محمد",
        lastName: "حسام",
        email: "instructor_basic@test.com",
        password: "SecurePassword123!",
        phone: "01099887766",
      });

    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.instructor.firstName, "محمد");
    assert.equal(createRes.body.instructor.email, "instructor_basic@test.com");
    const instructorId = createRes.body.instructor.id;

    // 2. List Instructors
    const listRes = await agent
      .get("/api/v1/tenant/instructors")
      .set("x-tenant-subdomain", data.tenantA.subdomain);

    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.total, 2); // 1 from seedTestData (instructorA) + 1 newly created
    assert.equal(listRes.body.isAllowed, true);

    // 3. Update Instructor
    const updateRes = await agent
      .put(`/api/v1/tenant/instructors/${instructorId}`)
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        firstName: "محمد (محدث)",
        isSuspended: true,
      });

    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.body.instructor.firstName, "محمد (محدث)");
    assert.equal(updateRes.body.instructor.isSuspended, true);

    // 4. Delete Instructor
    const deleteRes = await agent
      .delete(`/api/v1/tenant/instructors/${instructorId}`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);

    assert.equal(deleteRes.status, 200);

    // Verify instructor is deleted from list
    const afterDeleteRes = await agent
      .get("/api/v1/tenant/instructors")
      .set("x-tenant-subdomain", data.tenantA.subdomain);

    assert.equal(afterDeleteRes.body.total, 1);
    assert.ok(!afterDeleteRes.body.instructors.some((i: any) => i.id === instructorId));
  });

  test("Tenant B cannot see or manipulate Tenant A instructors", async () => {
    const data = await seedTestData();

    await prisma.tenant.update({
      where: { id: data.tenantA.id },
      data: { plan: "BASIC" },
    });
    await prisma.tenant.update({
      where: { id: data.tenantB.id },
      data: { plan: "BASIC" },
    });

    const agentA = createAgent();
    await login(agentA, data.tenantAdminA.email, TEST_PASSWORD, data.tenantA.subdomain);

    const agentB = createAgent();
    await login(agentB, data.tenantAdminB.email, TEST_PASSWORD, data.tenantB.subdomain);

    // Create instructor in Tenant A
    const createRes = await agentA
      .post("/api/v1/tenant/instructors")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        firstName: "أحمد",
        lastName: "سامي",
        email: "ahmed_tenant_a@test.com",
        password: "SecurePassword123!",
      });
    const instructorId = createRes.body.instructor.id;

    // Tenant B attempts to update Tenant A instructor
    const updateRes = await agentB
      .put(`/api/v1/tenant/instructors/${instructorId}`)
      .set("x-tenant-subdomain", data.tenantB.subdomain)
      .send({ firstName: "اختراق" });

    assert.equal(updateRes.status, 404);

    // Tenant B list should not include Tenant A's instructor
    const listRes = await agentB
      .get("/api/v1/tenant/instructors")
      .set("x-tenant-subdomain", data.tenantB.subdomain);

    assert.ok(!listRes.body.instructors.some((i: any) => i.id === instructorId));
  });

  test("Instructor can log in and has INSTRUCTOR role", async () => {
    const data = await seedTestData();

    await prisma.tenant.update({
      where: { id: data.tenantA.id },
      data: { plan: "BASIC" },
    });

    const adminAgent = createAgent();
    await login(adminAgent, data.tenantAdminA.email, TEST_PASSWORD, data.tenantA.subdomain);

    await adminAgent
      .post("/api/v1/tenant/instructors")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        firstName: "سعيد",
        lastName: "طارق",
        email: "saeed_instructor@test.com",
        password: "TeacherPassword123!",
      });

    // Instructor logs in from main landing login
    const instructorAgent = createAgent();
    await login(instructorAgent, "saeed_instructor@test.com", "TeacherPassword123!");

    // Instructor cannot modify tenant settings (only TENANT_ADMIN and SUPER_ADMIN can)
    const settingsRes = await instructorAgent
      .put("/api/v1/tenant/settings")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ name: "اسم جديد مسروق" });

    assert.equal(settingsRes.status, 403);
  });
});
