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
      .send({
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
    assert.equal(res.body.students[0].studentCode, studentUser.studentCode);
  });
});
