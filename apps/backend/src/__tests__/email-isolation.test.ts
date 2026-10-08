import { test, beforeEach, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import { prisma, resetDatabase } from "./setup";
import { enqueueEmail, processEmailQueue, setTestEmailDelivery } from "../utils/email";
import nodemailer from "nodemailer";

beforeEach(resetDatabase);
afterEach(() => { mock.restoreAll(); setTestEmailDelivery(); });

test("test mode never constructs providers even with copied credentials", async () => {
  const saved = { key: process.env.RESEND_API_KEY, host: process.env.SMTP_HOST, user: process.env.SMTP_USER };
  process.env.RESEND_API_KEY = "re_copied_test_credential";
  process.env.SMTP_HOST = "example.invalid";
  process.env.SMTP_USER = "copied";
  let calls = 0;
  mock.method(globalThis, "fetch", async () => { calls++; throw new Error("provider network blocked by test"); });
  mock.method(nodemailer, "createTransport", () => { calls++; throw new Error("unexpected SMTP construction"); });
  try {
    await prisma.emailJob.create({ data: { to: "safe@example.test", subject: "subject", html: "html" } });
    await processEmailQueue();
    assert.equal(calls, 0);
    assert.equal((await prisma.emailJob.findFirst())?.status, "SENT");
  } finally {
    for (const [name, value] of Object.entries({RESEND_API_KEY:saved.key, SMTP_HOST:saved.host, SMTP_USER:saved.user})) {
      if(value === undefined) delete process.env[name]; else process.env[name]=value;
    }
  }
});

test("test enqueue stays pending until explicitly processed and survives reset without background delivery", async () => {
  await enqueueEmail("safe@example.test", "subject", "html");
  await new Promise(resolve => setTimeout(resolve, 30));
  assert.equal((await prisma.emailJob.findFirst())?.status, "PENDING");
  await resetDatabase();
  await new Promise(resolve => setTimeout(resolve, 30));
  assert.equal(await prisma.emailJob.count(), 0);
});

test("explicit delivery mock exercises queue refusal, backoff and success", async () => {
  const delivered: string[] = [];
  setTestEmailDelivery(async to => { delivered.push(to); return false; });
  await enqueueEmail("safe@example.test", "subject", "html");
  assert.equal(await processEmailQueue(), 1);
  const retry = await prisma.emailJob.findFirstOrThrow();
  assert.equal(retry.status, "PENDING");
  assert.equal(retry.attempts, 1);
  assert.ok(retry.nextAttemptAt.getTime() > Date.now());
  await prisma.emailJob.update({where: {id: retry.id}, data: {nextAttemptAt: new Date(0)}});
  setTestEmailDelivery(async to => { delivered.push(to); return true; });
  assert.equal(await processEmailQueue(), 1);
  assert.equal((await prisma.emailJob.findFirst())?.status, "SENT");
  assert.equal(delivered.length, 2);
});
