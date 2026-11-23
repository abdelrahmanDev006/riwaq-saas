import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createAgent, resetDatabase, seedTestData, login, prisma, SeedResult } from "./setup";

describe("Authentication", () => {
  let data: SeedResult;

  beforeEach(async () => {
    await resetDatabase();
    data = await seedTestData();
  });

  it("logs in with valid credentials", async () => {
    const agent = createAgent();
    const res = await agent
      .post("/api/v1/auth/login")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ email: data.studentA.email, password: data.studentA.password });

    assert.equal(res.status, 200);
    assert.equal(res.body.role, "STUDENT");
    assert.ok(res.headers["set-cookie"]);
  });

  it("rejects invalid credentials", async () => {
    const agent = createAgent();
    const res = await agent
      .post("/api/v1/auth/login")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ email: data.studentA.email, password: "wrong-password" });

    assert.equal(res.status, 401);
  });

  it("allows separate students on one network to log in together", async () => {
    const { passwordHash } = await prisma.user.findUniqueOrThrow({ where: { id: data.studentA.id } });
    const emails = Array.from({ length: 12 }, (_, i) => `classroom-${i}@tenant-a.test`);
    await prisma.user.createMany({
      data: emails.map((email) => ({
        tenantId: data.tenantA.id, role: "STUDENT", email, passwordHash,
        firstName: "Classroom", lastName: "Student",
      })),
    });
    const responses = await Promise.all(emails.map((email) =>
      createAgent().post("/api/v1/auth/login")
        .set("x-test-client-id", "classroom-shared-network")
        .set("x-tenant-subdomain", data.tenantA.subdomain)
        .send({ email, password: data.studentA.password }),
    ));
    assert.deepEqual(responses.map(({ status }) => status), emails.map(() => 200));
  });

  it("limits repeated attempts for one academy login across networks", async () => {
    for (let attempt = 0; attempt < 11; attempt++) {
      const response = await createAgent().post("/api/v1/auth/login")
        .set("x-tenant-subdomain", data.tenantA.subdomain)
        .send({ email: "classroom-missing@tenant-a.test", password: "local-test-password" });
      assert.equal(response.status, attempt < 10 ? 401 : 429);
    }
  });

  it("rejects non-existent user", async () => {
    const agent = createAgent();
    const res = await agent
      .post("/api/v1/auth/login")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ email: "doesnotexist@example.com", password: "password" });

    assert.equal(res.status, 401);
  });

  it("rejects access with expired/missing token", async () => {
    const agent = createAgent();
    const res = await agent
      .get("/api/v1/auth/me")
      .set("Authorization", "Bearer invalid-token");
    assert.equal(res.status, 401);
  });

  it("refresh token flow issues new access token", async () => {
    const agent = createAgent();
    await login(agent, data.studentA.email, data.studentA.password, data.tenantA.subdomain);

    // Force a refresh by calling the refresh endpoint.
    const refreshRes = await agent.post("/api/v1/auth/refresh");
    assert.equal(refreshRes.status, 200);
    assert.equal(refreshRes.body.role, "STUDENT");
    assert.ok(refreshRes.headers["set-cookie"]);
  });

  it("refresh token rotation detects reuse and revokes the session family", async () => {
    const agent = createAgent();
    const loginRes = await agent
      .post("/api/v1/auth/login")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ email: data.studentA.email, password: data.studentA.password });
    assert.equal(loginRes.status, 200);

    const loginCookies: string[] = Array.isArray(loginRes.headers["set-cookie"])
      ? loginRes.headers["set-cookie"]
      : typeof loginRes.headers["set-cookie"] === "string"
        ? [loginRes.headers["set-cookie"]]
        : [];
    const oldRefreshCookie = loginCookies.find((c) => c.includes("riwaq_refresh"));
    assert.ok(oldRefreshCookie, "Expected a riwaq_refresh cookie after login");

    const firstRefresh = await agent.post("/api/v1/auth/refresh");
    assert.equal(firstRefresh.status, 200);

    // Reusing the old refresh cookie on a fresh agent should fail because it was rotated.
    const freshAgent = createAgent();
    const reuseRes = await freshAgent
      .post("/api/v1/auth/refresh")
      .set("Cookie", oldRefreshCookie);
    assert.equal(reuseRes.status, 401);

    // Presenting a rotated token is treated as theft: the whole session family
    // (including the freshly rotated token) is revoked for everyone.
    const secondRefresh = await agent.post("/api/v1/auth/refresh");
    assert.equal(secondRefresh.status, 401);
  });

  it("invalid refresh token is rejected", async () => {
    const agent = createAgent();
    const res = await agent
      .post("/api/v1/auth/refresh")
      .set("Cookie", "riwaq_refresh=invalid-token");
    assert.equal(res.status, 401);
  });

  it("logout revokes refresh tokens", async () => {
    const agent = createAgent();
    await login(agent, data.studentA.email, data.studentA.password, data.tenantA.subdomain);

    const logoutRes = await agent.post("/api/v1/auth/logout");
    assert.equal(logoutRes.status, 200);

    const refreshRes = await agent.post("/api/v1/auth/refresh");
    assert.equal(refreshRes.status, 401);
  });
});
