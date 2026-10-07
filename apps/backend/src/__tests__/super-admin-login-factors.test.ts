import "./env";
import { afterEach, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import type { Request } from "express";
import { createAgent, createSuperAdmin, prisma, resetDatabase, seedTestData } from "./setup";
import { env } from "../config/env";
import { resolveGoogleUser } from "../controllers/google.controller";

const email = "factor-admin@test.local";
const password = "FactorAdminPassword123!";
const pin = "739251";
const originalPin = env.ADMIN_SECURITY_PIN;
const originalEmailFactor = env.REQUIRE_2FA_FOR_SUPER_ADMIN;
const start = () => createAgent().post("/api/v1/admin/login").send({ email, password });
const verifyPin = (challengeToken: string) => createAgent().post("/api/v1/admin/verify-pin").send({ challengeToken, pin });
const verifyEmail = (challengeToken: string, code: string) => createAgent().post("/api/v1/auth/2fa/verify").send({ challengeToken, code });
const latestOtp = async () => {
  const job = await prisma.emailJob.findFirstOrThrow({ where: { to: email, subject: { contains: "الدخول" } }, orderBy: { createdAt: "desc" } });
  return job.html.match(/>(\d{6})</)![1];
};
const assertNoSession = async (response: { body: Record<string, unknown>; headers: Record<string, unknown> }) => {
  assert.equal(Boolean(response.body.token), false, "no access token is issued");
  assert.equal(Boolean(response.body.refreshToken), false, "no refresh token is issued");
  assert.equal(response.body.handoffCode, undefined);
  assert.equal(response.headers["set-cookie"], undefined);
  assert.equal(await prisma.refreshToken.count(), 0);
};

describe("Super-admin login factor boundaries", () => {
  beforeEach(async () => {
    await resetDatabase();
    await createSuperAdmin(email, password);
    env.ADMIN_SECURITY_PIN = pin;
    env.REQUIRE_2FA_FOR_SUPER_ADMIN = false;
  });
  afterEach(() => {
    env.ADMIN_SECURITY_PIN = originalPin;
    env.REQUIRE_2FA_FOR_SUPER_ADMIN = originalEmailFactor;
  });

  it("requires dedicated admin login instead of issuing a generic password-only session", async () => {
    const agent = createAgent();
    const response = await agent.post("/api/v1/auth/login").send({ email, password });
    await assertNoSession(response);
    assert.equal(response.status, 403);
    assert.equal((await agent.get("/api/v1/admin/metrics")).status, 401);
  });

  it("fails closed when no strong factor is configured", async () => {
    env.ADMIN_SECURITY_PIN = "123";
    const response = await createAgent().post("/api/v1/admin/login").send({ email, password, pin: "123" });
    await assertNoSession(response);
    assert.equal(response.status, 403);
  });

  it("rejects saving a short PIN and accepts login with a newly configured strong PIN", async () => {
    const agent = createAgent();
    const login = await agent.post("/api/v1/admin/login").send({ email, password, pin });
    assert.equal(login.status, 200);

    const shortPin = await agent.put("/api/v1/admin/pin").send({ newPin: "12345" });
    assert.equal(shortPin.status, 400);
    const updatedPin = "852964";
    const saved = await agent.put("/api/v1/admin/pin").send({ newPin: updatedPin });
    assert.equal(saved.status, 200);

    const oldPin = await createAgent().post("/api/v1/admin/login").send({ email, password, pin });
    assert.equal(oldPin.status, 401);
    assert.equal(oldPin.body.token, undefined);
    const validPin = await createAgent().post("/api/v1/admin/login").send({ email, password, pin: updatedPin });
    assert.equal(validPin.status, 200);
    assert.ok(validPin.body.token);
    assert.ok(validPin.body.refreshToken);
    assert.equal(validPin.body.requires2FA, undefined);
  });

  it("rejects an email challenge at the PIN endpoint even with the correct PIN", async () => {
    env.REQUIRE_2FA_FOR_SUPER_ADMIN = true;
    const challenge = await start();
    const response = await verifyPin(challenge.body.challengeToken);
    assert.equal(response.status, 401);
    await assertNoSession(response);
  });

  it("rejects unbound legacy challenges and expired pending PIN challenges", async () => {
    const admin = await prisma.user.findFirstOrThrow({ where: { email } });
    const legacy = jwt.sign({ sub: admin.id, aud: "2fa:admin" }, env.JWT_SECRET, { expiresIn: "10m" });
    assert.equal((await verifyPin(legacy)).status, 401);
    const challenge = await start();
    await prisma.user.update({ where: { id: admin.id }, data: { loginOtpExpiresAt: new Date(Date.now() - 1000) } });
    assert.equal((await verifyPin(challenge.body.challengeToken)).status, 401);
    assert.equal(await prisma.refreshToken.count(), 0);
  });

  it("does not issue a PIN login session for suspended or deleted super-admin accounts", async () => {
    for (const changes of [{ isSuspended: true }, { isSuspended: false, deletedAt: new Date() }]) {
      await prisma.user.updateMany({ where: { email }, data: changes });
      const response = await createAgent().post("/api/v1/admin/login").send({ email, password, pin });
      await assertNoSession(response);
      assert.equal(response.status, 401);
    }
  });

  it("preserves email factor failure counts when password login changes channels", async () => {
    env.REQUIRE_2FA_FOR_SUPER_ADMIN = true;
    const first = await start();
    const firstCode = await latestOtp();
    const wrongCode = firstCode === "000000" ? "999999" : "000000";
    for (let i = 0; i < 5; i++) {
      assert.equal((await verifyEmail(first.body.challengeToken, wrongCode)).status, 401);
    }

    const generic = await createAgent().post("/api/v1/auth/login").send({ email, password });
    assert.equal(generic.status, 200);
    assert.equal(generic.body.requires2FA, true);
    await assertNoSession(generic);
    assert.equal((await prisma.user.findFirstOrThrow({ where: { email } })).loginFailedAttempts, 5);

    const secondCode = await latestOtp();
    const secondWrongCode = secondCode === "000000" ? "999999" : "000000";
    for (let i = 0; i < 5; i++) {
      assert.equal((await verifyEmail(generic.body.challengeToken, secondWrongCode)).status, 401);
    }
    assert.equal((await start()).status, 429);
    assert.equal((await createAgent().post("/api/v1/auth/login").send({ email, password })).status, 429);
    assert.equal(await prisma.refreshToken.count(), 0);
  });

  it("rejects a pending PIN challenge after email protection is enabled", async () => {
    const challenge = await start();
    env.REQUIRE_2FA_FOR_SUPER_ADMIN = true;
    const response = await verifyPin(challenge.body.challengeToken);
    assert.equal(response.status, 401);
    await assertNoSession(response);
  });

  it("rejects PIN challenges at the email verification and resend endpoints", async () => {
    const challenge = await start();
    env.REQUIRE_2FA_FOR_SUPER_ADMIN = true;
    const response = await createAgent().post("/api/v1/auth/2fa/resend").send({ challengeToken: challenge.body.challengeToken });
    assert.equal(response.status, 401);
    assert.equal((await verifyEmail(challenge.body.challengeToken, "000000")).status, 401);
    assert.equal(await prisma.emailJob.count({ where: { to: email } }), 0);
  });

  it("accepts a PIN challenge once and rejects its replay", async () => {
    const challenge = await start();
    assert.equal(challenge.body.requiresPin, true);
    const response = await verifyPin(challenge.body.challengeToken);
    assert.equal(response.status, 200);
    assert.ok(response.body.token);
    const replay = await verifyPin(challenge.body.challengeToken);
    assert.equal(replay.status, 401);
    assert.equal(replay.body.token, undefined);
    assert.equal(await prisma.refreshToken.count(), 1);
  });

  it("supersedes an earlier PIN challenge when password login starts again", async () => {
    const first = await start();
    const second = await start();
    const stale = await verifyPin(first.body.challengeToken);
    assert.equal(stale.status, 401);
    await assertNoSession(stale);
    assert.equal((await verifyPin(second.body.challengeToken)).status, 200);
  });

  it("allows only one concurrent completion of a PIN challenge", async () => {
    const challenge = await start();
    const responses = await Promise.all([verifyPin(challenge.body.challengeToken), verifyPin(challenge.body.challengeToken)]);
    assert.deepEqual(responses.map(r => r.status).sort(), [200, 401]);
    assert.equal(await prisma.refreshToken.count(), 1);
  });

  it("rejects an older email challenge with the latest emailed code", async () => {
    env.REQUIRE_2FA_FOR_SUPER_ADMIN = true;
    const first = await start();
    const second = await start();
    const code = await latestOtp();
    assert.equal((await verifyEmail(first.body.challengeToken, code)).status, 401);
    assert.equal((await verifyEmail(second.body.challengeToken, code)).status, 200);
  });

  it("cannot reuse a completed email challenge with an unused backup code or resend", async () => {
    env.REQUIRE_2FA_FOR_SUPER_ADMIN = true;
    const challenge = await start();
    const first = await verifyEmail(challenge.body.challengeToken, await latestOtp());
    assert.equal(first.status, 200);
    const replay = await verifyEmail(challenge.body.challengeToken, first.body.backupCodes[0]);
    assert.equal(replay.status, 401);
    const resend = await createAgent().post("/api/v1/auth/2fa/resend").send({ challengeToken: challenge.body.challengeToken });
    assert.equal(resend.status, 401);
    assert.equal(await prisma.refreshToken.count(), 1);
  });

  it("allows only one concurrent email factor completion", async () => {
    env.REQUIRE_2FA_FOR_SUPER_ADMIN = true;
    const challenge = await start();
    const code = await latestOtp();
    const responses = await Promise.all([verifyEmail(challenge.body.challengeToken, code), verifyEmail(challenge.body.challengeToken, code)]);
    assert.deepEqual(responses.map(r => r.status).sort(), [200, 401]);
    assert.equal(await prisma.refreshToken.count(), 1);
  });

  it("cannot issue a super-admin session through academy email confirmation", async () => {
    const seed = await seedTestData();
    const admin = await createSuperAdmin(email, password);
    const code = "739261";
    await prisma.user.update({ where: { id: admin.id }, data: { tenantId: seed.tenantA.id, emailVerifyCode: crypto.createHash("sha256").update(`email-verify:${email}:${code}`).digest("hex"), emailVerifyExpiry: new Date(Date.now() + 60_000) } });
    const response = await createAgent().post("/api/v1/auth/verify-email").set("x-tenant-subdomain", seed.tenantA.subdomain).send({ email, code });
    await assertNoSession(response);
    assert.equal(response.status, 403);
  });

  it("rejects super-admin identity resolution through academy Google login", async () => {
    const seed = await seedTestData();
    const admin = await createSuperAdmin(email, password);
    await prisma.user.update({ where: { id: admin.id }, data: { tenantId: seed.tenantA.id } });
    const result = await resolveGoogleUser({ email, googleId: "disposable-admin-google-id" }, { headers: {} } as Request, { tenantSubdomain: seed.tenantA.subdomain });
    assert.equal(result.ok, false);
    assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: admin.id } })).googleId, null);
  });

  it("preserves ordinary student and teacher sessions while email protection is enabled", async () => {
    const seed = await seedTestData();
    env.REQUIRE_2FA_FOR_SUPER_ADMIN = true;
    for (const [user, subdomain] of [[seed.studentA, seed.tenantA.subdomain], [seed.instructorA, ""], [seed.tenantAdminA, ""]] as const) {
      const response = await createAgent().post("/api/v1/auth/login").set("x-tenant-subdomain", subdomain).send({ email: user.email, password: user.password });
      assert.equal(response.status, 200);
      assert.ok(response.body.token);
      assert.ok(response.body.refreshToken);
      assert.equal(response.body.requires2FA, undefined);
    }
  });
});
