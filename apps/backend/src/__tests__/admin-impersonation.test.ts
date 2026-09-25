import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createAgent, createSuperAdmin, resetDatabase, seedTestData, loginSuperAdmin, SeedResult, TestAgent } from "./setup";

describe("Admin Impersonation", { concurrency: 1 }, () => {
  let data: SeedResult;
  const superAdminEmail = "superadmin@riwaq.test";
  const superAdminPassword = "SuperAdminPass123!";

  beforeEach(async () => {
    data = await seedTestData();
    await createSuperAdmin(superAdminEmail, superAdminPassword);
  });

  const asSuperAdmin = async (): Promise<TestAgent> => {
    const agent = createAgent();
    await loginSuperAdmin(agent, superAdminEmail, superAdminPassword);
    return agent;
  };

  it("allows super admin to impersonate a tenant admin", async () => {
    const agent = await asSuperAdmin();
    const res = await agent
      .post(`/api/v1/admin/tenants/${data.tenantA.id}/impersonate`)
      .send({});
    assert.equal(res.status, 200);
    assert.equal(res.body.user.role, "TENANT_ADMIN");
    assert.equal(res.body.user.tenantId, data.tenantA.id);
  });

  it("rejects impersonation by tenant admin", async () => {
    const agent = createAgent();
    await agent
      .post("/api/v1/auth/login")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ email: data.tenantAdminA.email, password: data.tenantAdminA.password });

    const res = await agent
      .post(`/api/v1/admin/tenants/${data.tenantA.id}/impersonate`)
      .send({});
    assert.equal(res.status, 401);
  });

  it("impersonated session stays within the tenant", async () => {
    const agent = await asSuperAdmin();
    const impersonateRes = await agent
      .post(`/api/v1/admin/tenants/${data.tenantA.id}/impersonate`)
      .send({});
    assert.equal(impersonateRes.status, 200);

    // The impersonated user should be able to access tenant A resources.
    const res = await agent
      .get(`/api/v1/courses/${data.courseA.id}`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(res.status, 200);

    // But not tenant B resources.
    const crossTenantRes = await agent
      .get(`/api/v1/courses/${data.courseB.id}`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(crossTenantRes.status, 404);
  });

  it("refresh endpoint works for impersonated session", async () => {
    const agent = await asSuperAdmin();
    const impersonateRes = await agent
      .post(`/api/v1/admin/tenants/${data.tenantA.id}/impersonate`)
      .send({});
    assert.equal(impersonateRes.status, 200);

    // The impersonation uses the regular auth cookie, so /auth/refresh should work.
    const refreshRes = await agent.post("/api/v1/auth/refresh");
    assert.equal(refreshRes.status, 200);
    assert.equal(refreshRes.body.role, "TENANT_ADMIN");
  });

  it("logout from impersonated session removes cookies", async () => {
    const agent = await asSuperAdmin();
    const impersonateRes = await agent
      .post(`/api/v1/admin/tenants/${data.tenantA.id}/impersonate`)
      .send({});
    assert.equal(impersonateRes.status, 200);

    const logoutRes = await agent.post("/api/v1/auth/logout");
    assert.equal(logoutRes.status, 200);

    const refreshRes = await agent.post("/api/v1/auth/refresh");
    assert.equal(refreshRes.status, 401);
  });

  it("preserves multi-tenant isolation when switching or impersonating multiple academies simultaneously", async () => {
    const adminAgent = await asSuperAdmin();

    // 1. Super Admin impersonates Tenant A
    const resA = await adminAgent
      .post(`/api/v1/admin/tenants/${data.tenantA.id}/impersonate`)
      .send({});
    assert.equal(resA.status, 200);
    assert.ok(resA.body.handoffCode, "should return handoffCode for Tenant A");
    assert.ok(resA.body.token, "should return token for Tenant A");
    const handoffCodeA = resA.body.handoffCode;

    // 2. Super Admin impersonates Tenant B
    const resB = await adminAgent
      .post(`/api/v1/admin/tenants/${data.tenantB.id}/impersonate`)
      .send({});
    assert.equal(resB.status, 200);
    assert.ok(resB.body.handoffCode, "should return handoffCode for Tenant B");
    assert.ok(resB.body.token, "should return token for Tenant B");
    const handoffCodeB = resB.body.handoffCode;

    // 3. Tab A (Tenant A) redeems handoff code A
    const tabA = createAgent();
    const redeemResA = await tabA
      .post("/api/v1/auth/handoff")
      .send({ code: handoffCodeA });
    assert.equal(redeemResA.status, 200);
    assert.equal(redeemResA.body.subdomain, data.tenantA.subdomain);
    const tokenA = redeemResA.body.token;
    const refreshTokenA = redeemResA.body.refreshToken;

    // 4. Tab B (Tenant B) redeems handoff code B
    const tabB = createAgent();
    const redeemResB = await tabB
      .post("/api/v1/auth/handoff")
      .send({ code: handoffCodeB });
    assert.equal(redeemResB.status, 200);
    assert.equal(redeemResB.body.subdomain, data.tenantB.subdomain);
    const tokenB = redeemResB.body.token;
    const refreshTokenB = redeemResB.body.refreshToken;

    // 5. Verify /auth/me for Tab A (Tenant A)
    const meA = await tabA
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${tokenA}`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(meA.status, 200);
    assert.equal(meA.body.user.subdomain, data.tenantA.subdomain, "Tab A user must belong to Tenant A");
    assert.equal(meA.body.user.tenantId, data.tenantA.id);

    // 6. Verify /auth/me for Tab B (Tenant B)
    const meB = await tabB
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${tokenB}`)
      .set("x-tenant-subdomain", data.tenantB.subdomain);
    assert.equal(meB.status, 200);
    assert.equal(meB.body.user.subdomain, data.tenantB.subdomain, "Tab B user must belong to Tenant B");
    assert.equal(meB.body.user.tenantId, data.tenantB.id);

    // 7. Tab A accesses Tenant A resource (courseA) -> 200
    const courseResA = await tabA
      .get(`/api/v1/courses/${data.courseA.id}`)
      .set("Authorization", `Bearer ${tokenA}`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(courseResA.status, 200);

    // 8. Tab A tries to access Tenant B resource (courseB) -> 404
    const crossResA = await tabA
      .get(`/api/v1/courses/${data.courseB.id}`)
      .set("Authorization", `Bearer ${tokenA}`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(crossResA.status, 404);

    // 9. Tab B accesses Tenant B resource (courseB) -> 200
    const courseResB = await tabB
      .get(`/api/v1/courses/${data.courseB.id}`)
      .set("Authorization", `Bearer ${tokenB}`)
      .set("x-tenant-subdomain", data.tenantB.subdomain);
    assert.equal(courseResB.status, 200);

    // 10. Tab B tries to access Tenant A resource (courseA) -> 404
    const crossResB = await tabB
      .get(`/api/v1/courses/${data.courseA.id}`)
      .set("Authorization", `Bearer ${tokenB}`)
      .set("x-tenant-subdomain", data.tenantB.subdomain);
    assert.equal(crossResB.status, 404);

    // 11. Tab A refresh rotates Tenant A's session without impacting Tenant B
    const refreshResA = await tabA
      .post("/api/v1/auth/refresh")
      .set("x-refresh-token", refreshTokenA)
      .send({ refreshToken: refreshTokenA });
    assert.equal(refreshResA.status, 200);
    assert.equal(refreshResA.body.tenantId, data.tenantA.id);

    // 12. Tab B refresh rotates Tenant B's session without impacting Tenant A
    const refreshResB = await tabB
      .post("/api/v1/auth/refresh")
      .set("x-refresh-token", refreshTokenB)
      .send({ refreshToken: refreshTokenB });
    assert.equal(refreshResB.status, 200);
    assert.equal(refreshResB.body.tenantId, data.tenantB.id);

    // 13. Super Admin is still authenticated and can access admin endpoints
    const adminCheck = await adminAgent.get("/api/v1/admin/tenants");
    assert.equal(adminCheck.status, 200, "Super admin session must remain intact");
  });
});
