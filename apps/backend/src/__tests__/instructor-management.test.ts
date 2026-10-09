import "./env";
import { test, describe, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { activateTenantPlan, prisma, resetDatabase, seedTestData, createAgent, login } from "./setup";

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

    await activateTenantPlan(data.tenantA.id);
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

    await activateTenantPlan(data.tenantA.id);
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

  test("Granular permissions: Instructor with only manage_courses cannot manage coupons", async () => {
    const data = await seedTestData();

    await prisma.tenant.update({
      where: { id: data.tenantA.id },
      data: { plan: "BASIC" },
    });

    const adminAgent = createAgent();
    await login(adminAgent, data.tenantAdminA.email, TEST_PASSWORD, data.tenantA.subdomain);

    // Create instructor with ONLY manage_courses permission
    const createRes = await adminAgent
      .post("/api/v1/tenant/instructors")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        firstName: "كريم",
        lastName: "مساعد",
        email: "karim_courses_only@test.com",
        password: "Password123!",
        permissions: ["manage_courses"],
      });

    assert.equal(createRes.status, 201);
    assert.deepEqual(createRes.body.instructor.permissions, ["manage_courses"]);

    const instructorAgent = createAgent();
    await login(instructorAgent, "karim_courses_only@test.com", "Password123!");

    // Can create a course
    const courseRes = await instructorAgent
      .post("/api/v1/courses")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ title: "كورس جديد بواسطة المساعد", price: 100 });

    assert.equal(courseRes.status, 201);

    // Cannot create a coupon because manage_coupons is missing
    const couponRes = await instructorAgent
      .post("/api/v1/coupons")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ code: "DISCOUNT50", discountType: "PERCENTAGE", discountValue: 50 });

    assert.equal(couponRes.status, 403);
    assert.equal(couponRes.body.code, "INSUFFICIENT_INSTRUCTOR_PERMISSION");

    // Admin updates instructor to grant manage_coupons
    const updateRes = await adminAgent
      .put(`/api/v1/tenant/instructors/${createRes.body.instructor.id}`)
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ permissions: ["manage_courses", "manage_coupons"] });

    assert.equal(updateRes.status, 200);
    assert.deepEqual(updateRes.body.instructor.permissions, ["manage_courses", "manage_coupons"]);

    // Now instructor can create a coupon
    const allowedCouponRes = await instructorAgent
      .post("/api/v1/coupons")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ code: "DISCOUNT50", discountType: "PERCENTAGE", discountValue: 50 });

    assert.equal(allowedCouponRes.status, 201);
  });

  test("Instructor cannot change or reset own password; only tenant admin can update it", async () => {
    const data = await seedTestData();

    await prisma.tenant.update({
      where: { id: data.tenantA.id },
      data: { plan: "BASIC" },
    });

    const adminAgent = createAgent();
    await login(adminAgent, data.tenantAdminA.email, TEST_PASSWORD, data.tenantA.subdomain);

    const createRes = await adminAgent
      .post("/api/v1/tenant/instructors")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        firstName: "هاني",
        lastName: "مساعد",
        email: "hani_assistant@test.com",
        password: "InitialPassword123!",
      });

    assert.equal(createRes.status, 201);
    const instructorId = createRes.body.instructor.id;

    const instructorAgent = createAgent();
    await login(instructorAgent, "hani_assistant@test.com", "InitialPassword123!");

    // 1. Instructor attempts to change password via /auth/me/password -> MUST FAIL 403
    const changeRes = await instructorAgent
      .post("/api/v1/auth/me/password")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        currentPassword: "InitialPassword123!",
        newPassword: "NewHackerPassword123!",
      });

    assert.equal(changeRes.status, 403);
    assert.equal(changeRes.body.code, "INSTRUCTOR_PASSWORD_CHANGE_FORBIDDEN");

    // 2. Tenant admin updates instructor password via /tenant/instructors/:id -> MUST SUCCEED
    const adminUpdatePassRes = await adminAgent
      .put(`/api/v1/tenant/instructors/${instructorId}`)
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        password: "TeacherAssignedPassword999!",
      });

    assert.equal(adminUpdatePassRes.status, 200);

    // 3. Instructor can now log in with the new password assigned by the teacher
    const newLoginAgent = createAgent();
    await login(newLoginAgent, "hani_assistant@test.com", "TeacherAssignedPassword999!");
    const meRes = await newLoginAgent.get("/api/v1/auth/me");
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.user.email, "hani_assistant@test.com");
  });
});

