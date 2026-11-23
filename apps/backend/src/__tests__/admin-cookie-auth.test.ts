import "./env";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { app } from "../app";
import { env } from "../config/env";
import { prisma, resetDatabase, createAgent, createSuperAdmin } from "./setup";
import request from "supertest";

describe("Admin HttpOnly Cookie Authentication & Refresh", () => {
  const adminEmail = "cookie-admin@riwaq.test";
  const adminPassword = "SuperSecurePassword123!";

  it("sets httpOnly cookies on superadmin login and authenticates purely via cookies without Authorization header", async () => {
    await resetDatabase();
    await createSuperAdmin(adminEmail, adminPassword);

    const agent = createAgent();
    const loginRes = await agent
      .post("/api/v1/admin/login")
      .send({ email: adminEmail, password: adminPassword, pin: env.ADMIN_SECURITY_PIN });

    assert.equal(loginRes.status, 200);

    assert.equal(loginRes.body.token, undefined);
    assert.equal(loginRes.body.refreshToken, undefined);

    // Verify Set-Cookie headers contain riwaq_admin_token and riwaq_admin_refresh with HttpOnly
    const cookies = loginRes.headers["set-cookie"] as string[] | string | undefined;
    const cookieArray = Array.isArray(cookies) ? cookies : cookies ? [cookies] : [];

    const adminTokenCookie = cookieArray.find((c) => c.startsWith("riwaq_admin_token="));
    const adminRefreshCookie = cookieArray.find((c) => c.startsWith("riwaq_admin_refresh="));

    assert.ok(adminTokenCookie, "Must set riwaq_admin_token cookie");
    assert.ok(adminRefreshCookie, "Must set riwaq_admin_refresh cookie");
    assert.match(adminTokenCookie, /HttpOnly/i, "riwaq_admin_token must be HttpOnly");
    assert.match(adminRefreshCookie, /HttpOnly/i, "riwaq_admin_refresh must be HttpOnly");

    // Extract the token value from the cookie
    const tokenVal = adminTokenCookie.split(";")[0].split("=")[1];

    // Make an admin request using supertest raw request with ONLY Cookie header (NO Authorization header)
    const metricsRes = await request(app)
      .get("/api/v1/admin/metrics")
      .set("Cookie", `riwaq_admin_token=${tokenVal}`);

    assert.equal(metricsRes.status, 200, "Should authenticate via riwaq_admin_token cookie alone");
    assert.ok(metricsRes.body.metrics, "Should return metrics");
  });

  it("rotates refresh token and issues new access token using httpOnly cookie alone", async () => {
    await resetDatabase();
    await createSuperAdmin(adminEmail, adminPassword);

    const agent = createAgent();
    const loginRes = await agent
      .post("/api/v1/admin/login")
      .send({ email: adminEmail, password: adminPassword, pin: env.ADMIN_SECURITY_PIN });

    assert.equal(loginRes.status, 200);

    const cookies = loginRes.headers["set-cookie"] as string[] | string | undefined;
    const cookieArray = Array.isArray(cookies) ? cookies : cookies ? [cookies] : [];
    const adminRefreshCookie = cookieArray.find((c) => c.startsWith("riwaq_admin_refresh="));
    assert.ok(adminRefreshCookie, "Must set riwaq_admin_refresh cookie");

    const refreshVal = adminRefreshCookie.split(";")[0].split("=")[1];

    // Refresh using ONLY the cookie without sending refreshToken in body
    const refreshRes = await request(app)
      .post("/api/v1/admin/refresh")
      .set("Cookie", `riwaq_admin_refresh=${refreshVal}`)
      .send({});

    assert.equal(refreshRes.status, 200, "Refresh via cookie alone must succeed");
    assert.equal(refreshRes.body.token, undefined);
    assert.equal(refreshRes.body.refreshToken, undefined);

    // Verify new rotated cookies are set
    const newCookies = refreshRes.headers["set-cookie"] as string[] | string | undefined;
    const newCookieArray = Array.isArray(newCookies) ? newCookies : newCookies ? [newCookies] : [];
    assert.ok(
      newCookieArray.some((c) => c.startsWith("riwaq_admin_token=")),
      "Must re-issue riwaq_admin_token cookie"
    );
  });

  it("clears admin auth cookies on logout", async () => {
    await resetDatabase();
    await createSuperAdmin(adminEmail, adminPassword);

    const agent = createAgent();
    const login = await agent
      .post("/api/v1/admin/login")
      .send({ email: adminEmail, password: adminPassword, pin: env.ADMIN_SECURITY_PIN });

    const accessCookie = (login.headers["set-cookie"] as unknown as string[])
      .find(cookie => cookie.startsWith("riwaq_admin_token="))!.split(";")[0];
    const logoutRes = await agent.post("/api/v1/admin/logout").send({});
    assert.equal(logoutRes.status, 200);

    const oldSession = await request(app).get("/api/v1/admin/profile").set("Cookie", accessCookie);
    assert.equal(oldSession.status, 401, "Logout invalidates the session immediately");

    const cookies = logoutRes.headers["set-cookie"] as string[] | string | undefined;
    const cookieArray = Array.isArray(cookies) ? cookies : cookies ? [cookies] : [];

    // Check that cookies are cleared (max-age=0 or expires in past)
    const clearedToken = cookieArray.find((c) => c.startsWith("riwaq_admin_token="));
    const clearedRefresh = cookieArray.find((c) => c.startsWith("riwaq_admin_refresh="));
    assert.ok(clearedToken && (clearedToken.includes("Max-Age=0") || clearedToken.includes("1970")), "Must clear riwaq_admin_token");
    assert.ok(clearedRefresh && (clearedRefresh.includes("Max-Age=0") || clearedRefresh.includes("1970")), "Must clear riwaq_admin_refresh");
  });

  it("signs out when only the refresh cookie remains", async () => {
    await resetDatabase();
    await createSuperAdmin(adminEmail, adminPassword);
    const login = await createAgent().post("/api/v1/admin/login")
      .send({ email: adminEmail, password: adminPassword, pin: env.ADMIN_SECURITY_PIN });
    assert.equal(login.status, 200);
    const refreshCookie = (login.headers["set-cookie"] as unknown as string[])
      .find(cookie => cookie.startsWith("riwaq_admin_refresh="))!.split(";")[0];
    assert.equal((await request(app).post("/api/v1/admin/logout").set("Cookie", refreshCookie).send({})).status, 200);
    assert.equal((await request(app).post("/api/v1/admin/refresh").set("Cookie", refreshCookie).send({})).status, 401);
  });

  it("safely rejects login when wrong PIN is provided and when PIN is unconfigured", async () => {
    await resetDatabase();
    await createSuperAdmin(adminEmail, adminPassword);

    const agent = createAgent();
    // Wrong PIN -> 401 Unauthorized
    const wrongPinRes = await agent
      .post("/api/v1/admin/login")
      .send({ email: adminEmail, password: adminPassword, pin: "999999" });

    assert.equal(wrongPinRes.status, 401, "Wrong PIN must return 401");
    assert.match(wrongPinRes.body.error, /رمز أمان الإدارة/);

    // Unconfigured PIN -> 403 Forbidden
    const origPin = env.ADMIN_SECURITY_PIN;
    try {
      (env as any).ADMIN_SECURITY_PIN = undefined;
      const unconfiguredRes = await agent
        .post("/api/v1/admin/login")
        .send({ email: adminEmail, password: adminPassword, pin: "123456" });

      assert.equal(unconfiguredRes.status, 403, "Unconfigured PIN must return 403 Forbidden");
      assert.match(unconfiguredRes.body.error, /لم يتم ضبط رمز أمان الإدارة/);
    } finally {
      (env as any).ADMIN_SECURITY_PIN = origPin;
    }
  });

  it("enforces two-step PIN challenge when PIN is omitted from initial login and completes via verify-pin", async () => {
    await resetDatabase();
    await createSuperAdmin(adminEmail, adminPassword);

    const agent = createAgent();
    // Step 1: Login without PIN -> returns challenge token with requiresPin: true
    const challengeRes = await agent
      .post("/api/v1/admin/login")
      .send({ email: adminEmail, password: adminPassword });

    assert.equal(challengeRes.status, 200);
    assert.equal(challengeRes.body.requiresPin, true);
    assert.ok(challengeRes.body.challengeToken, "Must return challenge token");
    assert.equal(challengeRes.body.token, undefined, "Must NOT return session token before PIN");

    const challengeToken = challengeRes.body.challengeToken;

    // Step 2a: verify-pin with WRONG PIN -> 401
    const wrongPinRes = await agent
      .post("/api/v1/admin/verify-pin")
      .send({ challengeToken, pin: "000000" });

    assert.equal(wrongPinRes.status, 401);
    assert.match(wrongPinRes.body.error, /رمز أمان الإدارة/);

    // Step 2b: verify-pin with CORRECT PIN -> 200 with cookies and session
    const correctPinRes = await agent
      .post("/api/v1/admin/verify-pin")
      .send({ challengeToken, pin: env.ADMIN_SECURITY_PIN });

    assert.equal(correctPinRes.status, 200);
    assert.equal(correctPinRes.body.token, undefined);
    assert.ok(correctPinRes.headers["set-cookie"]);
    assert.equal(correctPinRes.body.user.role, "SUPER_ADMIN");
  });

  it("rejects super admin bootstrap when 2FA is disabled and PIN is unconfigured", async () => {
    await resetDatabase();

    const origBootstrap = env.ALLOW_SUPER_ADMIN_BOOTSTRAP;
    const orig2FA = env.REQUIRE_2FA_FOR_SUPER_ADMIN;
    const origPin = env.ADMIN_SECURITY_PIN;
    const origEmail = env.SUPER_ADMIN_EMAIL;
    const origPassword = env.SUPER_ADMIN_PASSWORD;

    try {
      // The bootstrap guard is only reached when credentials are configured.
      // Declare synthetic credentials rather than relying on a developer .env.
      env.SUPER_ADMIN_EMAIL = "bootstrap-cookie@riwaq.test";
      env.SUPER_ADMIN_PASSWORD = "SyntheticBootstrap123!";
      env.ALLOW_SUPER_ADMIN_BOOTSTRAP = true;
      env.REQUIRE_2FA_FOR_SUPER_ADMIN = false;
      (env as any).ADMIN_SECURITY_PIN = undefined;

      const agent = createAgent();
      const bootstrapRes = await agent
        .post("/api/v1/admin/login")
        .send({
          email: env.SUPER_ADMIN_EMAIL,
          password: env.SUPER_ADMIN_PASSWORD,
        });

      assert.equal(bootstrapRes.status, 403, "Must reject bootstrap when unhardened (no 2FA and no PIN)");
      assert.match(bootstrapRes.body.error, /لا يمكن تهيئة حساب المشرف العام/);
      assert.equal(await prisma.user.count({ where: { role: "SUPER_ADMIN" } }), 0);
    } finally {
      env.SUPER_ADMIN_EMAIL = origEmail;
      env.SUPER_ADMIN_PASSWORD = origPassword;
      env.ALLOW_SUPER_ADMIN_BOOTSTRAP = origBootstrap;
      env.REQUIRE_2FA_FOR_SUPER_ADMIN = orig2FA;
      (env as any).ADMIN_SECURITY_PIN = origPin;
    }
  });
});
