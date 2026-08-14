import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createAgent, createSuperAdmin, resetDatabase, seedTestData, loginSuperAdmin, SeedResult, TestAgent } from "./setup";

describe("Admin Impersonation", () => {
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
});
