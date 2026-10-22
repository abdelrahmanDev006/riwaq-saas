import "./env";
import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { resetDatabase, seedTestData, createAgent, login } from "./setup";
import { prisma } from "./setup";

describe("Student Code Feature", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("generates a student code upon registration", async () => {
    const seed = await seedTestData();
    const agent = createAgent();

    const res = await agent
      .post("/api/v1/auth/register")
      .set("x-tenant-subdomain", seed.tenantA.subdomain)
      .send({ phone: "01012345678",
        email: "newstudentcode@tenant-a.test",
        password: "SecurePassword123!",
        firstName: "كود",
        lastName: "طالب",
      });

    assert.equal(res.status, 201);

    const user = await prisma.user.findFirst({
      where: { email: "newstudentcode@tenant-a.test" },
    });

    assert.ok(user);
    assert.ok(user.studentCode);
    assert.match(user.studentCode, /^STU-[A-Z0-9]{8,10}$/);
  });

  it("returns studentCode in /auth/me for students", async () => {
    const seed = await seedTestData();
    const agent = createAgent();

    await login(agent, seed.studentA.email, seed.studentA.password, seed.tenantA.subdomain);

    const meRes = await agent.get("/api/v1/auth/me");
    assert.equal(meRes.status, 200);
    assert.ok(meRes.body.user.studentCode);
    assert.match(meRes.body.user.studentCode, /^STU-[A-Z0-9]{8,10}$/);
  });

  it("allows searching students by studentCode in getTenantStudents", async () => {
    const seed = await seedTestData();
    const agent = createAgent();

    await login(agent, seed.tenantAdminA.email, seed.tenantAdminA.password, seed.tenantA.subdomain);

    const studentUser = await prisma.user.findUnique({ where: { id: seed.studentA.id } });
    assert.ok(studentUser?.studentCode);

    const res = await agent
      .get(`/api/v1/students?q=${studentUser.studentCode}`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain);

    assert.equal(res.status, 200);
    assert.equal(res.body.students.length, 1);
    assert.equal(res.body.students[0].id, seed.studentA.id);
  });

  it("allows teacher to delete a student and excludes deleted student from list and login", async () => {
    const seed = await seedTestData();
    const agent = createAgent();

    await login(agent, seed.tenantAdminA.email, seed.tenantAdminA.password, seed.tenantA.subdomain);

    // List before delete
    const beforeRes = await agent
      .get("/api/v1/students")
      .set("x-tenant-subdomain", seed.tenantA.subdomain);
    assert.equal(beforeRes.status, 200);
    assert.equal(beforeRes.body.students.some((s: any) => s.id === seed.studentA.id), true);

    // Delete student
    const deleteRes = await agent
      .delete(`/api/v1/students/${seed.studentA.id}`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain);
    assert.equal(deleteRes.status, 200);
    assert.equal(deleteRes.body.message, "Student deleted successfully");

    // List after delete
    const afterRes = await agent
      .get("/api/v1/students")
      .set("x-tenant-subdomain", seed.tenantA.subdomain);
    assert.equal(afterRes.status, 200);
    assert.equal(afterRes.body.students.some((s: any) => s.id === seed.studentA.id), false);

    // Verify student cannot login
    const studentAgent = createAgent();
    const loginRes = await studentAgent
      .post("/api/v1/auth/login")
      .set("x-tenant-subdomain", seed.tenantA.subdomain)
      .send({ email: seed.studentA.email, password: seed.studentA.password });
    assert.equal(loginRes.status, 401);
  });
});
