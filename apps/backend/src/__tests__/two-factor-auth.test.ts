import "./env";
import { afterEach, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { createAgent, createSuperAdmin, login, prisma, resetDatabase, seedTestData } from "./setup";
import { env } from "../config/env";
import { totpCode } from "../utils/totp";
import { decryptSecret } from "../utils/twoFactorSecrets";

const ADMIN_EMAIL = "two-factor-admin@test.local";
const ADMIN_PASSWORD = "TwoFactorAdmin123!";

const loginAdmin = (agent: ReturnType<typeof createAgent>, body: Record<string, unknown>) =>
  agent.post("/api/v1/admin/login").send(body);

const logInAsAdmin = async (agent: ReturnType<typeof createAgent>) => {
  const res = await loginAdmin(agent, { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
  assert.equal(res.status, 200, res.body?.error || "admin login failed");
  return res;
};

const startSetup = async (agent: ReturnType<typeof createAgent>) => {
  const res = await agent.post("/api/v1/admin/2fa/setup").send({ password: ADMIN_PASSWORD });
  assert.equal(res.status, 200, res.body?.error || "2FA setup failed");
  return res.body as { secret: string; otpauthUrl: string; qrDataUrl: string };
};

const enableTwoFactor = async (agent: ReturnType<typeof createAgent>) => {
  const setup = await startSetup(agent);
  const code = totpCode(setup.secret);
  const res = await agent.post("/api/v1/admin/2fa/enable").send({ code });
  assert.equal(res.status, 200, res.body?.error || "admin login failed");
  return { setup, code, backupCodes: res.body.backupCodes as string[] };
};

describe("Two-factor authentication for the super admin", () => {
  beforeEach(async () => {
    await resetDatabase();
    await createSuperAdmin(ADMIN_EMAIL, ADMIN_PASSWORD);
  });

  afterEach(() => {
    env.REQUIRE_2FA_FOR_SUPER_ADMIN = false;
  });

  it("keeps the classic password-only login working while 2FA is disabled", async () => {
    const agent = createAgent();
    const res = await logInAsAdmin(agent);

    assert.equal(res.body.requires2FA, undefined);
    assert.ok(res.body.token);
    assert.equal((await agent.get("/api/v1/admin/metrics")).status, 200);
  });

  it("returns a scannable QR code and stores the encrypted secret during setup", async () => {
    const agent = createAgent();
    await logInAsAdmin(agent);

    const setup = await startSetup(agent);
    assert.match(setup.secret, /^[A-Z2-7]+$/);
    assert.match(setup.otpauthUrl, /^otpauth:\/\/totp\//);
    assert.match(setup.qrDataUrl, /^data:image\/png;base64,/);

    const code = totpCode(setup.secret);
    const enableRes = await agent.post("/api/v1/admin/2fa/enable").send({ code });
    assert.equal(enableRes.status, 200, enableRes.body.error);
    assert.equal(enableRes.body.backupCodes.length, 8);

    const stored = await prisma.user.findFirstOrThrow({ where: { email: ADMIN_EMAIL } });
    assert.equal(stored.totpEnabled, true);
    assert.ok(stored.totpEnabledAt);
    assert.equal(stored.totpBackupCodes.length, 8);
    assert.notEqual(stored.totpSecret, setup.secret, "the raw secret must never be stored");
    assert.equal(decryptSecret(stored.totpSecret!), setup.secret);

    const status = await agent.get("/api/v1/admin/2fa/status");
    assert.equal(status.status, 200);
    assert.equal(status.body.enabled, true);
    assert.equal(status.body.backupCodesRemaining, 8);
  });

  it("requires a valid TOTP code on login once enabled", async () => {
    const setupAgent = createAgent();
    await logInAsAdmin(setupAgent);
    const { setup } = await enableTwoFactor(setupAgent);

    const agent = createAgent();
    const loginRes = await loginAdmin(agent, { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.body.requires2FA, true);
    assert.ok(loginRes.body.challengeToken);
    assert.equal(loginRes.body.token, undefined, "no session may be issued before the second factor");

    const wrong = await agent
      .post("/api/v1/auth/2fa/verify")
      .send({ challengeToken: loginRes.body.challengeToken, code: "000000" });
    assert.equal(wrong.status, 401);

    const good = await agent
      .post("/api/v1/auth/2fa/verify")
      .send({ challengeToken: loginRes.body.challengeToken, code: totpCode(setup.secret) });
    assert.equal(good.status, 200, good.body.error);
    assert.ok(good.body.token);
    assert.equal(good.body.user.role, "SUPER_ADMIN");
    assert.equal((await agent.get("/api/v1/admin/metrics")).status, 200);
  });

  it("rejects replaying a TOTP code that was already used", async () => {
    const setupAgent = createAgent();
    await logInAsAdmin(setupAgent);
    const { setup } = await enableTwoFactor(setupAgent);

    const code = totpCode(setup.secret);
    const firstAgent = createAgent();
    const firstLogin = await loginAdmin(firstAgent, { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
    const firstVerify = await firstAgent
      .post("/api/v1/auth/2fa/verify")
      .send({ challengeToken: firstLogin.body.challengeToken, code });
    assert.equal(firstVerify.status, 200, firstVerify.body.error);

    const secondAgent = createAgent();
    const secondLogin = await loginAdmin(secondAgent, { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
    const replayed = await secondAgent
      .post("/api/v1/auth/2fa/verify")
      .send({ challengeToken: secondLogin.body.challengeToken, code });
    assert.equal(replayed.status, 401, "a used code must not be accepted again");
  });

  it("accepts a backup code once, removes it, and rejects its reuse", async () => {
    const setupAgent = createAgent();
    await logInAsAdmin(setupAgent);
    const { backupCodes } = await enableTwoFactor(setupAgent);
    const backupCode = backupCodes[0];

    const agent = createAgent();
    const loginRes = await loginAdmin(agent, { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
    const verified = await agent
      .post("/api/v1/auth/2fa/verify")
      .send({ challengeToken: loginRes.body.challengeToken, code: backupCode });
    assert.equal(verified.status, 200, verified.body.error);

    const status = await agent.get("/api/v1/admin/2fa/status");
    assert.equal(status.body.backupCodesRemaining, 7);

    const reuseAgent = createAgent();
    const reuseLogin = await loginAdmin(reuseAgent, { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
    const reused = await reuseAgent
      .post("/api/v1/auth/2fa/verify")
      .send({ challengeToken: reuseLogin.body.challengeToken, code: backupCode });
    assert.equal(reused.status, 401, "a consumed backup code must not work again");
  });

  it("locks the account after repeated wrong second-factor attempts", async () => {
    const setupAgent = createAgent();
    await logInAsAdmin(setupAgent);
    await enableTwoFactor(setupAgent);

    const agent = createAgent();
    const loginRes = await loginAdmin(agent, { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });

    for (let attempt = 1; attempt <= 10; attempt++) {
      await agent
        .post("/api/v1/auth/2fa/verify")
        .send({ challengeToken: loginRes.body.challengeToken, code: "000000" });
    }

    const locked = await loginAdmin(createAgent(), { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
    assert.equal(locked.status, 429, "brute-forcing the second factor must lock the account");
  });

  it("disables 2FA only with the correct password and code", async () => {
    const agent = createAgent();
    await logInAsAdmin(agent);
    const { setup } = await enableTwoFactor(agent);

    const wrongPassword = await agent
      .post("/api/v1/admin/2fa/disable")
      .send({ password: "WrongPassword123!", code: totpCode(setup.secret) });
    assert.equal(wrongPassword.status, 401);

    const wrongCode = await agent
      .post("/api/v1/admin/2fa/disable")
      .send({ password: ADMIN_PASSWORD, code: "000000" });
    assert.equal(wrongCode.status, 401);

    const disabled = await agent
      .post("/api/v1/admin/2fa/disable")
      .send({ password: ADMIN_PASSWORD, code: totpCode(setup.secret) });
    assert.equal(disabled.status, 200, disabled.body.error);

    const stored = await prisma.user.findFirstOrThrow({ where: { email: ADMIN_EMAIL } });
    assert.equal(stored.totpEnabled, false);
    assert.equal(stored.totpSecret, null);
    assert.deepEqual(stored.totpBackupCodes, []);

    const plainLogin = await loginAdmin(createAgent(), { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
    assert.equal(plainLogin.status, 200);
    assert.equal(plainLogin.body.requires2FA, undefined);
  });

  it("regenerates backup codes and invalidates the previous set", async () => {
    const agent = createAgent();
    await logInAsAdmin(agent);
    const { setup, backupCodes: oldCodes } = await enableTwoFactor(agent);

    const regen = await agent
      .post("/api/v1/admin/2fa/backup-codes")
      .send({ password: ADMIN_PASSWORD, code: totpCode(setup.secret) });
    assert.equal(regen.status, 200, regen.body.error);
    assert.equal(regen.body.backupCodes.length, 8);
    assert.equal(regen.body.backupCodes.some((code: string) => oldCodes.includes(code)), false);

    const staleAgent = createAgent();
    const staleLogin = await loginAdmin(staleAgent, { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
    const stale = await staleAgent
      .post("/api/v1/auth/2fa/verify")
      .send({ challengeToken: staleLogin.body.challengeToken, code: oldCodes[0] });
    assert.equal(stale.status, 401, "codes from the previous set must stop working");

    const freshAgent = createAgent();
    const freshLogin = await loginAdmin(freshAgent, { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
    const fresh = await freshAgent
      .post("/api/v1/auth/2fa/verify")
      .send({ challengeToken: freshLogin.body.challengeToken, code: regen.body.backupCodes[0] });
    assert.equal(fresh.status, 200, fresh.body.error);
  });

  it("rejects challenge tokens used for the wrong purpose", async () => {
    const setupAgent = createAgent();
    await logInAsAdmin(setupAgent);
    await enableTwoFactor(setupAgent);

    const agent = createAgent();
    const loginRes = await loginAdmin(agent, { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });

    const misuse = await agent
      .post("/api/v1/auth/2fa/setup")
      .send({ setupToken: loginRes.body.challengeToken });
    assert.equal(misuse.status, 401, "a verify-purpose token must not authorize setup");

    const garbage = await agent
      .post("/api/v1/auth/2fa/verify")
      .send({ challengeToken: "not.a.real.token", code: "123456" });
    assert.equal(garbage.status, 401);
  });

  it("requires the account password to start setup from a session", async () => {
    const agent = createAgent();
    await logInAsAdmin(agent);

    const missing = await agent.post("/api/v1/admin/2fa/setup").send({});
    assert.equal(missing.status, 401, "silent setup without the password must be rejected");

    const wrong = await agent.post("/api/v1/admin/2fa/setup").send({ password: "WrongPassword123!" });
    assert.equal(wrong.status, 401);

    const stored = await prisma.user.findFirstOrThrow({ where: { email: ADMIN_EMAIL } });
    assert.equal(stored.totpSecret, null, "no pending secret may be created without the password");

    const ok = await agent.post("/api/v1/admin/2fa/setup").send({ password: ADMIN_PASSWORD });
    assert.equal(ok.status, 200, ok.body?.error);
  });

  it("refuses to start a new setup while 2FA is already enabled", async () => {
    const agent = createAgent();
    await logInAsAdmin(agent);
    await enableTwoFactor(agent);

    const res = await agent.post("/api/v1/admin/2fa/setup");
    assert.equal(res.status, 409);
  });

  it("forces setup at login when REQUIRE_2FA_FOR_SUPER_ADMIN is enabled", async () => {
    env.REQUIRE_2FA_FOR_SUPER_ADMIN = true;

    const agent = createAgent();
    const loginRes = await loginAdmin(agent, { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.body.requires2FASetup, true);
    assert.ok(loginRes.body.setupToken);
    assert.equal(loginRes.body.token, undefined);

    const setupRes = await agent
      .post("/api/v1/auth/2fa/setup")
      .send({ setupToken: loginRes.body.setupToken });
    assert.equal(setupRes.status, 200, setupRes.body.error);

    const enableRes = await agent
      .post("/api/v1/auth/2fa/enable")
      .send({ setupToken: loginRes.body.setupToken, code: totpCode(setupRes.body.secret) });
    assert.equal(enableRes.status, 200, enableRes.body.error);
    assert.ok(enableRes.body.token);
    assert.equal(enableRes.body.user.role, "SUPER_ADMIN");
    assert.equal(enableRes.body.backupCodes.length, 8);
    assert.equal((await agent.get("/api/v1/admin/metrics")).status, 200);
  });

  it("also challenges SUPER_ADMIN on the regular login endpoint", async () => {
    const setupAgent = createAgent();
    await logInAsAdmin(setupAgent);
    const { setup } = await enableTwoFactor(setupAgent);

    const agent = createAgent();
    const res = await agent
      .post("/api/v1/auth/login")
      .set("x-no-tenant", "")
      .send({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD });

    assert.equal(res.status, 200);
    assert.equal(res.body.requires2FA, true);

    const verified = await agent
      .post("/api/v1/auth/2fa/verify")
      .send({ challengeToken: res.body.challengeToken, code: totpCode(setup.secret) });
    assert.equal(verified.status, 200, verified.body.error);
    assert.equal(verified.body.role, "SUPER_ADMIN");
  });

  it("does not affect regular tenant users", async () => {
    const seed = await seedTestData();
    const agent = createAgent();
    await login(agent, seed.tenantAdminA.email, seed.tenantAdminA.password, seed.tenantA.subdomain);

    const res = await agent.get("/api/v1/auth/me");
    assert.equal(res.status, 200);
    assert.equal(res.body.user?.role ?? res.body.role, "TENANT_ADMIN");
  });
});
