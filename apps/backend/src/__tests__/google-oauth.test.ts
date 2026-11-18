import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createAgent, resetDatabase, seedTestData, SeedResult, TestAgent, prisma } from "./setup";
import { sanitizeRedirectTo } from "../controllers/google-oauth.controller";
import { resolveGoogleUser } from "../controllers/google.controller";
import { SubscriptionPlan, SubscriptionStatus } from "@riwaq/database";

const reqStub = { headers: {} } as any;

describe("Google OAuth redirect flow", () => {
  let data: SeedResult;

  beforeEach(async () => {
    await resetDatabase();
    data = await seedTestData();
  });

  describe("sanitizeRedirectTo", () => {
    it("accepts the exact frontend host", () => {
      assert.equal(sanitizeRedirectTo("https://riwaq.com/login", "https://riwaq.com"), "https://riwaq.com/login");
    });

    it("accepts subdomains of the frontend host", () => {
      assert.equal(
        sanitizeRedirectTo("https://altfaowk.riwaq.com/login", "https://riwaq.com"),
        "https://altfaowk.riwaq.com/login",
      );
    });

    it("accepts localhost during development", () => {
      assert.equal(sanitizeRedirectTo("http://localhost:3000/login", "http://localhost:3000"), "http://localhost:3000/login");
      assert.equal(
        sanitizeRedirectTo("http://altfaowk.localhost:3000/login", "http://localhost:3000"),
        "http://altfaowk.localhost:3000/login",
      );
    });

    it("rejects foreign hosts (open redirect)", () => {
      assert.equal(sanitizeRedirectTo("https://evil.com/phish", "http://localhost:3000"), "http://localhost:3000");
      assert.equal(sanitizeRedirectTo("https://evil.nip.io/phish", "http://localhost:3000"), "http://localhost:3000");
      assert.equal(sanitizeRedirectTo("https://riwaq.com.evil.com/phish", "http://localhost:3000"), "http://localhost:3000");
      assert.equal(sanitizeRedirectTo("//evil.com/phish", "http://localhost:3000"), "http://localhost:3000");
      assert.equal(sanitizeRedirectTo("javascript:alert(1)", "http://localhost:3000"), "http://localhost:3000");
      assert.equal(sanitizeRedirectTo("", "http://localhost:3000"), "http://localhost:3000");
      assert.equal(sanitizeRedirectTo("a".repeat(600) + ".com", "http://localhost:3000"), "http://localhost:3000");
    });
  });

  describe("GET /auth/google/start", () => {
    it("fails closed (503) when Google is not configured, otherwise redirects to Google", async () => {
      const agent = createAgent();
      const res = await agent.get("/api/v1/auth/google/start?redirect_to=http://localhost:3000/login");

      if (!process.env.GOOGLE_CLIENT_SECRET) {
        assert.equal(res.status, 503);
        assert.match(res.body.error, /not configured/i);
      } else {
        assert.equal(res.status, 302);
        assert.match(res.headers.location, /^https:\/\/accounts\.google\.com\//);
        assert.match(res.headers.location, /state=/);
      }
    });
  });

  describe("GET /auth/google/callback", () => {
    it("redirects with google_denied when Google passes an error param", async () => {
      const agent = createAgent();
      const res = await agent.get("/api/v1/auth/google/callback?error=access_denied&state=x");
      assert.equal(res.status, 302);
      assert.match(res.headers.location, /error=google_denied/);
    });

    it("redirects with invalid_google_state on tampered/missing state", async () => {
      const agent = createAgent();
      const bad = await agent.get("/api/v1/auth/google/callback?code=x&state=tampered");
      assert.equal(bad.status, 302);
      assert.match(bad.headers.location, /error=invalid_google_state/);

      const missing = await agent.get("/api/v1/auth/google/callback?code=x");
      assert.equal(missing.status, 302);
      assert.match(missing.headers.location, /error=invalid_google_state/);
    });

    it("rejects a login attempt that redirects to a foreign host", async () => {
      const jwt = require("jsonwebtoken");
      const state = jwt.sign({ r: "https://evil.com/phish" }, process.env.JWT_SECRET!, { expiresIn: 300 });
      const agent = createAgent();
      const res = await agent.get(`/api/v1/auth/google/callback?code=x&state=${state}`);
      assert.equal(res.status, 302);
      // falls back to the platform URL rather than the attacker's host
      assert.match(res.headers.location, /^http:\/\/localhost:3000/);
      assert.match(res.headers.location, /error=/);
    });
  });
});

describe("resolveGoogleUser", () => {
  let data: SeedResult;

  beforeEach(async () => {
    await resetDatabase();
    data = await seedTestData();
  });

  const teacherProfile = {
    email: "new.teacher@gmail.com",
    givenName: "أحمد",
    familyName: "محمود",
    googleId: "google-111",
    picture: "https://example.com/avatar.png",
  };

  it("creates a student in the academy on first login", async () => {
    const result = await resolveGoogleUser(
      { email: "new.student@gmail.com", googleId: "google-222", givenName: "سارة" },
      reqStub,
      { tenantSubdomain: data.tenantA.subdomain },
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.user.role, "STUDENT");
    assert.equal(result.user.tenantId, data.tenantA.id);
    assert.equal(result.user.passwordHash, null);

    const user = await prisma.user.findUnique({ where: { id: result.user.id } });
    assert.equal(user?.googleId, "google-222");
  });

  it("blocks a new Google student after subscription expiry but lets an existing student sign in", async () => {
    await prisma.tenantSubscription.create({
      data: { tenantId: data.tenantA.id, plan: SubscriptionPlan.PRO, status: SubscriptionStatus.ACTIVE,
        currentPeriodEnd: new Date(Date.now() - 60_000) },
    });
    const newcomer = await resolveGoogleUser(
      { email: "new.student@gmail.com", googleId: "google-new" }, reqStub,
      { tenantSubdomain: data.tenantA.subdomain },
    );
    assert.equal(newcomer.ok, false);
    if (!newcomer.ok && "status" in newcomer) assert.equal(newcomer.status, 403);
    assert.equal(await prisma.user.count({ where: { email: "new.student@gmail.com" } }), 0);

    const existing = await resolveGoogleUser(
      { email: data.studentA.email, googleId: "google-existing" }, reqStub,
      { tenantSubdomain: data.tenantA.subdomain },
    );
    assert.equal(existing.ok, true);
  });

  it("links googleId to an existing student account", async () => {
    const result = await resolveGoogleUser(
      { email: data.studentA.email, googleId: "google-333", givenName: "عمر" },
      reqStub,
      { tenantSubdomain: data.tenantA.subdomain },
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.user.id, data.studentA.id);
    assert.equal(result.user.email, data.studentA.email);

    const user = await prisma.user.findUnique({ where: { id: data.studentA.id } });
    assert.equal(user?.googleId, "google-333");
  });

  it("returns an error for a suspended student", async () => {
    await prisma.user.update({ where: { id: data.studentA.id }, data: { isSuspended: true } });
    const result = await resolveGoogleUser(
      { email: data.studentA.email, googleId: "google-444" },
      reqStub,
      { tenantSubdomain: data.tenantA.subdomain },
    );
    assert.equal(result.ok, false);
    if ("needsAcademy" in result) return;
    assert.equal(result.status, 403);
    assert.match(result.error, /موقوف/);
  });

  it("asks for academy info when a brand-new teacher has no subdomain", async () => {
    const result = await resolveGoogleUser(teacherProfile, reqStub);
    assert.equal(result.ok, false);
    if ("needsAcademy" in result) {
      assert.equal(result.needsAcademy, true);
      assert.equal(result.email, teacherProfile.email);
      assert.equal(result.firstName, "أحمد");
    } else {
      assert.fail("expected needsAcademy result");
    }
  });

  it("creates a tenant + TRIAL subscription + TENANT_ADMIN for a new teacher", async () => {
    const result = await resolveGoogleUser(teacherProfile, reqStub, {
      subdomain: "google-academy-1",
      academyName: "أكاديمية جوجل ١",
    });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.user.role, "TENANT_ADMIN");
    assert.ok(result.user.tenantId);

    const tenant = await prisma.tenant.findUnique({
      where: { id: result.user.tenantId! },
      include: { subscription: true },
    });
    assert.equal(tenant?.name, "أكاديمية جوجل ١");
    assert.equal(tenant?.subdomain, "google-academy-1");
    assert.equal(tenant?.plan, "FREE");
    assert.equal(tenant?.subscription?.status, "TRIAL");
    assert.ok(tenant?.subscription?.trialEndsAt);

    const user = await prisma.user.findUnique({ where: { id: result.user.id } });
    assert.equal(user?.googleId, "google-111");
  });

  it("rejects a duplicate academy subdomain", async () => {
    const result = await resolveGoogleUser(teacherProfile, reqStub, {
      subdomain: data.tenantA.subdomain,
      academyName: "أكاديمية مكررة",
    });
    assert.equal(result.ok, false);
    if ("needsAcademy" in result) return;
    assert.equal(result.status, 400);
    assert.match(result.error, /مستخدم بالفعل/);
  });

  it("allows a student from another academy to register as a new teacher with their own academy", async () => {
    const result = await resolveGoogleUser(
      { email: data.studentA.email, googleId: "google-999" },
      reqStub,
      { subdomain: "unique-sub-1", academyName: "أكاديمية جديدة" },
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.user.role, "TENANT_ADMIN");
    assert.equal(result.user.tenant?.subdomain, "unique-sub-1");
  });

  it("links googleId to an existing ACTIVE teacher", async () => {
    const result = await resolveGoogleUser(
      { email: data.instructorA.email, googleId: "google-555", givenName: "مدرس" },
      reqStub,
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.user.id, data.instructorA.id);
    assert.equal(result.user.tenant?.subdomain, data.tenantA.subdomain);
  });
});
