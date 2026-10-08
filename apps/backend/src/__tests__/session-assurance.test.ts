import "./env";
import { afterEach, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { createAgent, createSuperAdmin, prisma, resetDatabase, seedTestData } from "./setup";
import { env } from "../config/env";
import { createSession, generateRefreshToken, hashRefreshToken } from "../utils/authTokens";
import { cacheClear } from "../utils/cache";
import express from "express";
import request from "supertest";
import { optionalAuthenticateJWT } from "../middlewares/auth.middleware";

const email = "assurance@test.local", password = "AssurancePassword123!";
const oldSession = async (user: { id: string; role: string; tenantId: string | null }) => {
  const refresh = generateRefreshToken();
  await prisma.refreshToken.create({ data: { userId: user.id, jti: refresh.jti, tokenHash: await hashRefreshToken(refresh.secret), expiresAt: new Date(Date.now() + 86400000) } });
  return { token: jwt.sign({ id: user.id, role: user.role, tenantId: user.tenantId }, env.JWT_SECRET, { expiresIn: "15m" }), refreshToken: refresh.token };
};
const loginAdmin = () => createAgent().post("/api/v1/admin/login").send({ email, password, pin: env.ADMIN_SECURITY_PIN });
const refreshAt = (path: string, refreshToken: string) => createAgent().post(path).send({ refreshToken });
const me = (token: string) => createAgent().get("/api/v1/auth/me").set("Authorization", `Bearer ${token}`);

describe("Privileged session rollout assurance", () => {
  beforeEach(resetDatabase);
  const originalEmailFactor = env.REQUIRE_2FA_FOR_SUPER_ADMIN;
  afterEach(() => { env.REQUIRE_2FA_FOR_SUPER_ADMIN = originalEmailFactor; });
  it("rejects pre-remediation privileged access tokens automatically", async () => {
    const admin = await createSuperAdmin(email, password);
    const legacy = await oldSession(admin);
    assert.equal((await me(legacy.token)).status, 401);
  });
  for (const path of ["/api/v1/auth/refresh", "/api/v1/admin/refresh"]) {
    it(`rejects pre-remediation privileged refresh credentials at ${path}`, async () => {
      const admin = await createSuperAdmin(email, password);
      const legacy = await oldSession(admin);
      const response = await refreshAt(path, legacy.refreshToken);
      assert.equal(response.status, 401);
      assert.equal(response.body.token, undefined);
      assert.equal(response.headers["set-cookie"], undefined);
      assert.equal(await prisma.refreshToken.count(), 1, "no replacement created");
    });
    it(`retains factor assurance across repeated legitimate rotations at ${path}`, async () => {
      await createSuperAdmin(email, password);
      const login = await loginAdmin();
      assert.equal(login.status, 200);
      const first = await refreshAt(path, login.body.refreshToken);
      assert.equal(first.status, 200);
      const second = await refreshAt(path, first.body.refreshToken);
      assert.equal(second.status, 200);
      assert.equal((await me(second.body.token)).status, 200);
    });
  }
  it("preserves unchanged legacy student and teacher access/refresh sessions", async () => {
    const seed = await seedTestData();
    for (const id of [seed.studentA.id, seed.tenantAdminA.id]) {
      const user = await prisma.user.findUniqueOrThrow({ where: { id } });
      const legacy = await oldSession(user);
      assert.equal((await me(legacy.token)).status, 200);
      const renewed = await refreshAt("/api/v1/auth/refresh", legacy.refreshToken);
      assert.equal(renewed.status, 200);
      assert.equal((await me(renewed.body.token)).status, 200);
    }
  });
  it("never promotes an ordinary legacy refresh credential into admin authority", async () => {
    const user = await prisma.user.create({ data: { email, firstName: "Ordinary", lastName: "User", role: "STUDENT" } });
    const legacy = await oldSession(user);
    await prisma.user.update({ where: { id: user.id }, data: { role: "SUPER_ADMIN" } });
    for (const path of ["/api/v1/auth/refresh", "/api/v1/admin/refresh"]) assert.equal((await refreshAt(path, legacy.refreshToken)).status, 401);
  });
  it("invalidates assured credentials when the live role changes and changes back", async () => {
    const admin = await createSuperAdmin(email, password);
    const login = await loginAdmin();
    assert.equal((await me(login.body.token)).status, 200, "prime existing user cache");
    await prisma.user.update({ where: { id: admin.id }, data: { role: "STUDENT" } });
    assert.equal((await me(login.body.token)).status, 401, "live role must win over cached role");
    await prisma.user.update({ where: { id: admin.id }, data: { role: "SUPER_ADMIN" } });
    cacheClear();
    assert.equal((await me(login.body.token)).status, 401);
    for (const path of ["/api/v1/auth/refresh", "/api/v1/admin/refresh"]) assert.equal((await refreshAt(path, login.body.refreshToken)).status, 401);
    const fresh = await loginAdmin();
    assert.equal(fresh.status, 200);
    assert.equal((await me(fresh.body.token)).status, 200);
  });
  it("session primitive refuses an admin without explicitly verified factor", async () => {
    const admin = await createSuperAdmin(email, password);
    await assert.rejects(createSession(admin));
    assert.equal(await prisma.refreshToken.count(), 0);
  });
  it("session primitive refuses a stale ordinary role snapshot after promotion", async () => {
    const user = await prisma.user.create({ data: { email, firstName: "Ordinary", lastName: "User", role: "STUDENT" } });
    await prisma.user.update({ where: { id: user.id }, data: { role: "SUPER_ADMIN" } });
    await assert.rejects(createSession(user));
    assert.equal(await prisma.refreshToken.count(), 0);
  });
  it("optional authentication withholds legacy privileged identity and honors live context", async () => {
    const admin = await createSuperAdmin(email, password);
    const legacy = await oldSession(admin);
    const app = express();
    app.get("/optional", optionalAuthenticateJWT, (req, res) => { res.json({ role: req.user?.role ?? null }); });
    assert.equal((await request(app).get("/optional").set("Authorization", `Bearer ${legacy.token}`)).body.role, null);
    const verified = await loginAdmin();
    assert.equal((await request(app).get("/optional").set("Authorization", `Bearer ${verified.body.token}`)).body.role, "SUPER_ADMIN");
    await prisma.user.update({ where: { id: admin.id }, data: { role: "STUDENT" } });
    assert.equal((await request(app).get("/optional").set("Authorization", `Bearer ${verified.body.token}`)).body.role, null);
  });
  it("context changes invalidate ordinary sessions even after role or tenant is restored", async () => {
    const seed = await seedTestData();
    const user = await prisma.user.findUniqueOrThrow({ where: { id: seed.studentA.id } });
    const legacy = await oldSession(user);
    const current = await createSession(user);
    await prisma.user.update({ where: { id: user.id }, data: { tenantId: seed.tenantB.id } });
    await prisma.user.update({ where: { id: user.id }, data: { tenantId: seed.tenantA.id } });
    assert.equal((await me(legacy.token)).status, 401);
    assert.equal((await me(current.accessToken)).status, 401);
    assert.equal((await refreshAt("/api/v1/auth/refresh", legacy.refreshToken)).status, 401);
    assert.equal((await refreshAt("/api/v1/auth/refresh", current.refreshToken)).status, 401);
  });
  for (const method of ["email", "backup"] as const) it(`${method}-verified sessions retain assurance at both refresh endpoints`, async () => {
    await createSuperAdmin(email, password);
    env.REQUIRE_2FA_FOR_SUPER_ADMIN = true;
    const { hashBackupCode } = await import("../utils/loginOtp");
    if (method === "backup") await prisma.user.updateMany({ where: { email }, data: { loginOtpBackupCodes: [hashBackupCode("ABCD-EFGH")] } });
    const gate = await loginAdmin();
    assert.equal(gate.body.requires2FA, true);
    let code = "ABCD-EFGH";
    if (method === "email") {
      const job = await prisma.emailJob.findFirstOrThrow({ where: { to: email }, orderBy: { createdAt: "desc" } });
      code = job.html.match(/>(\d{6})</)![1];
    }
    const verified = await createAgent().post("/api/v1/auth/2fa/verify").send({ challengeToken: gate.body.challengeToken, code });
    assert.equal(verified.status, 200);
    let refreshToken = verified.body.refreshToken;
    for (const path of ["/api/v1/admin/refresh", "/api/v1/auth/refresh"]) {
      const rotated = await refreshAt(path, refreshToken);
      assert.equal(rotated.status, 200);
      assert.equal((await me(rotated.body.token)).status, 200);
      refreshToken = rotated.body.refreshToken;
    }
  });

  it("accepts a configured longer PIN as one complete factor", async () => {
    const admin = await createSuperAdmin(email, password);
    const { default: bcrypt } = await import("bcrypt");
    const pin = "Longer-PIN_987!";
    await prisma.user.update({ where: { id: admin.id }, data: { adminSecurityPinHash: await bcrypt.hash(pin, 10) } });
    const gate = await createAgent().post("/api/v1/admin/login").send({ email, password });
    assert.equal(gate.body.requiresPin, true);
    const response = await createAgent().post("/api/v1/admin/verify-pin").send({ challengeToken: gate.body.challengeToken, pin });
    assert.equal(response.status, 200);
    assert.equal((await me(response.body.token)).status, 200);
  });

});
