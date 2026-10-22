import "./env";
import { afterEach, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { createAgent, createSuperAdmin, login, prisma, resetDatabase, seedTestData } from "./setup";
import { env } from "../config/env";
import {hashBackupCode} from "../utils/loginOtp";

const ADMIN_EMAIL = "email-otp-admin@test.local";
const ADMIN_PASSWORD = "EmailOtpAdmin123!";

type Agent = ReturnType<typeof createAgent>;

const loginAdmin = (agent: Agent, body: Record<string, unknown>) =>
  agent.post("/api/v1/admin/login").send({ pin: env.ADMIN_SECURITY_PIN || "123456", ...body });

const getLatestLoginOtp = async (email: string): Promise<string> => {
  const job = await prisma.emailJob.findFirst({
    where: { to: email, subject: { contains: "الدخول" } },
    orderBy: { createdAt: "desc" },
  });

  assert.ok(job, "a login code email must have been queued");
  const match = job!.html.match(/>(\d{6})</);
  assert.ok(match, "the email must contain a 6-digit code");
  return match![1];
};

const startChallenge = async (agent: Agent) => {
  const res = await loginAdmin(agent, { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
  assert.equal(res.status, 200, res.body?.error);
  assert.equal(res.body.requires2FA, true);
  assert.equal(res.body.method, "email");
  assert.equal(res.body.token, undefined, "no session may be issued before the code is verified");
  return res.body as { challengeToken: string; emailMasked: string; cooldownSeconds: number };
};

const verify = async (agent: Agent, challengeToken: string, code: string) =>
  agent.post("/api/v1/auth/2fa/verify").send({ challengeToken, code });

const enableEmailOtp = () => {
  env.REQUIRE_2FA_FOR_SUPER_ADMIN = true;
};

describe("Email OTP second factor for the super admin", () => {
  beforeEach(async () => {
    await resetDatabase();
    await createSuperAdmin(ADMIN_EMAIL, ADMIN_PASSWORD);
    enableEmailOtp();
  });

  afterEach(() => {
    env.REQUIRE_2FA_FOR_SUPER_ADMIN = false;
  });

  it("enforces PIN when email 2FA is disabled, without requiring email OTP", async () => {
    env.REQUIRE_2FA_FOR_SUPER_ADMIN = false;

    // Without PIN -> returns requiresPin challenge
    const challengeRes = await createAgent()
      .post("/api/v1/admin/login")
      .send({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
    assert.equal(challengeRes.status, 200);
    assert.equal(challengeRes.body.requiresPin, true);
    assert.equal(challengeRes.body.requires2FA, undefined);
    assert.equal(challengeRes.body.token, undefined);

    // With PIN -> succeeds without email OTP
    const res = await loginAdmin(createAgent(), { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
    assert.equal(res.status, 200);
    assert.equal(res.body.requires2FA, undefined);
    assert.ok(res.body.token);
  });

  it("emails a code after the password and only issues a session after it is verified", async () => {
    const agent = createAgent();
    const challenge = await startChallenge(agent);

    assert.match(challenge.emailMasked, /^e\*\*\*n@test\.local$/);
    assert.ok(challenge.cooldownSeconds >= 1);

    const code = await getLatestLoginOtp(ADMIN_EMAIL);
    const res = await verify(agent, challenge.challengeToken, code);

    assert.equal(res.status, 200, res.body?.error);
    assert.ok(res.body.token);
    assert.equal(res.body.user.role, "SUPER_ADMIN");
    assert.equal(res.body.backupCodes, undefined, "email login must not issue backup codes");
    assert.equal((await agent.get("/api/v1/admin/metrics")).status, 200);

    const stored = await prisma.user.findFirstOrThrow({ where: { email: ADMIN_EMAIL } });
    assert.equal(stored.loginOtpCodeHash, null, "the used code must be cleared");
    assert.equal(stored.loginOtpBackupCodes.length, 0);
  });

  it("rejects wrong codes and invalidates the code after repeated failures", async () => {
    const agent = createAgent();
    const challenge = await startChallenge(agent);
    const realCode = await getLatestLoginOtp(ADMIN_EMAIL);

    const wrong = await verify(agent, challenge.challengeToken, "000000");
    assert.equal(wrong.status, 401);

    for (let i = 0; i < 4; i++) {
      await verify(agent, challenge.challengeToken, "999999");
    }

    const afterLockout = await verify(agent, challenge.challengeToken, realCode);
    assert.equal(afterLockout.status, 401, "the code must be invalidated after repeated failures");

    const stored = await prisma.user.findFirstOrThrow({ where: { email: ADMIN_EMAIL } });
    assert.equal(stored.loginOtpCodeHash, null);
  });

  it("locks the account after ten failed verification attempts", async () => {
    const agent = createAgent();
    // A challenge expires after five failures. Start another password-verified
    // challenge to exercise ten genuine factor failures across login attempts.
    for (let challengeIndex = 0; challengeIndex < 2; challengeIndex++) {
      const challenge = await startChallenge(agent);
      const code = await getLatestLoginOtp(ADMIN_EMAIL);
      const wrongCode = code === "000000" ? "999999" : "000000";
      for (let i = 0; i < 5; i++) {
        assert.equal((await verify(agent, challenge.challengeToken, wrongCode)).status, 401);
      }
    }

    const locked = await loginAdmin(createAgent(), { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
    assert.equal(locked.status, 429);
  });

  it("rejects an expired code", async () => {
    const agent = createAgent();
    const challenge = await startChallenge(agent);
    const code = await getLatestLoginOtp(ADMIN_EMAIL);

    await prisma.user.updateMany({
      where: { email: ADMIN_EMAIL },
      data: { loginOtpExpiresAt: new Date(Date.now() - 1000) },
    });

    const res = await verify(agent, challenge.challengeToken, code);
    assert.equal(res.status, 401);
  });

  it("does not allow the same code to be replayed", async () => {
    const agent = createAgent();
    const challenge = await startChallenge(agent);
    const code = await getLatestLoginOtp(ADMIN_EMAIL);

    assert.equal((await verify(agent, challenge.challengeToken, code)).status, 200);

    const replayAgent = createAgent();
    const replayChallenge = await startChallenge(replayAgent);
    const replay = await verify(replayAgent, replayChallenge.challengeToken, code);
    assert.equal(replay.status, 401, "a used code must not be accepted again");
  });

  it("resends a fresh code after the cooldown and invalidates the previous one", async () => {
    const agent = createAgent();
    const challenge = await startChallenge(agent);
    const firstCode = await getLatestLoginOtp(ADMIN_EMAIL);

    const tooSoon = await agent
      .post("/api/v1/auth/2fa/resend")
      .send({ challengeToken: challenge.challengeToken });
    assert.equal(tooSoon.status, 429, "resend must respect the 60s cooldown");

    await prisma.user.updateMany({
      where: { email: ADMIN_EMAIL },
      data: { loginOtpLastSentAt: new Date(Date.now() - 61_000) },
    });

    const resent = await agent
      .post("/api/v1/auth/2fa/resend")
      .send({ challengeToken: challenge.challengeToken });
    assert.equal(resent.status, 200, resent.body?.error);

    const secondCode = await getLatestLoginOtp(ADMIN_EMAIL);
    assert.notEqual(secondCode, firstCode);

    assert.equal((await verify(agent, challenge.challengeToken, firstCode)).status, 401);
    assert.equal((await verify(agent, challenge.challengeToken, secondCode)).status, 200);
  });

  it("rejects existing backup codes and never issues a session with them", async () => {
    await prisma.user.updateMany({where:{email:ADMIN_EMAIL},data:{loginOtpBackupCodes:[hashBackupCode("ABCD-EFGH")]}});
    const agent=createAgent();const challenge=await startChallenge(agent);
    const result=await verify(agent,challenge.challengeToken,"ABCD-EFGH");
    assert.equal(result.status,401);assert.equal(result.body.token,undefined);
    assert.equal((await agent.get("/api/v1/admin/metrics")).status,401);
  });
  it("disables the backup-code generation endpoint", async () => {
    const agent=createAgent();const challenge=await startChallenge(agent);
    await verify(agent,challenge.challengeToken,await getLatestLoginOtp(ADMIN_EMAIL));
    const result=await agent.post("/api/v1/admin/2fa/backup-codes").send({password:ADMIN_PASSWORD});
    assert.equal(result.status,410);assert.equal(result.body.backupCodes,undefined);
  });
  it("accepts only the email OTP even when historical backup hashes exist", async () => {
    await prisma.user.updateMany({where:{email:ADMIN_EMAIL},data:{loginOtpBackupCodes:[hashBackupCode("ABCD-EFGH")]}});
    const agent=createAgent();const challenge=await startChallenge(agent);
    const result=await verify(agent,challenge.challengeToken,await getLatestLoginOtp(ADMIN_EMAIL));
    assert.equal(result.status,200);assert.equal(result.body.backupCodes,undefined);
    const user=await prisma.user.findFirstOrThrow({where:{email:ADMIN_EMAIL}});
    assert.deepEqual(user.loginOtpBackupCodes,[]);
  });

  it("reports the protection status for the settings page", async () => {
    const agent = createAgent();
    const challenge = await startChallenge(agent);
    const code = await getLatestLoginOtp(ADMIN_EMAIL);
    await verify(agent, challenge.challengeToken, code);

    const status = await agent.get("/api/v1/admin/2fa/status");
    assert.equal(status.status, 200);
    assert.equal(status.body.enabled, true);
    assert.equal(status.body.method, "email");
    assert.equal(status.body.email, ADMIN_EMAIL);
    assert.equal(status.body.backupCodesRemaining, 0);
    assert.equal(status.body.backupCodesEnabled,false);
  });

  it("rejects tampered challenge tokens", async () => {
    const agent = createAgent();
    const res = await agent
      .post("/api/v1/auth/2fa/verify")
      .send({ challengeToken: "not.a.real.token", code: "123456" });
    assert.equal(res.status, 401);

    const resend = await agent
      .post("/api/v1/auth/2fa/resend")
      .send({ challengeToken: "not.a.real.token" });
    assert.equal(resend.status, 401);
  });

  it("also challenges SUPER_ADMIN on the regular login endpoint", async () => {
    const agent = createAgent();
    const res = await agent
      .post("/api/v1/auth/login")
      .set("x-no-tenant", "")
      .send({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD });

    assert.equal(res.status, 200);
    assert.equal(res.body.requires2FA, true);

    const code = await getLatestLoginOtp(ADMIN_EMAIL);
    const verified = await verify(agent, res.body.challengeToken, code);
    assert.equal(verified.status, 200, verified.body?.error);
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
