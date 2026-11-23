/**
 * Riwaq — End-to-End production-mode journey.
 *
 * Boots the REAL Express app over HTTPS (self-signed) with:
 *   NODE_ENV=production, COOKIE_SECURE=true, signed CSRF double-submit,
 *   Redis-backed rate limiting, and a dedicated e2e database.
 *
 * It exercises the full critical journey end to end:
 *   health → CSRF enforcement → academy registration → course/module/lesson →
 *   student registration → paid receipt → approval → streaming → quiz →
 *   retired refunds → support ticket → super-admin → cookie security attributes.
 *
 * Run:  npm run test:e2e
 * Env:  E2E_DATABASE_URL, E2E_TLS_CERT, E2E_TLS_KEY (optional overrides)
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import https from "node:https";
import { execSync } from "node:child_process";

process.env.NODE_ENV = "production";
process.env.DATABASE_URL =
  process.env.E2E_DATABASE_URL ||
  "postgresql://postgres:postgres@localhost:5432/riwaq_e2e?schema=public";
process.env.JWT_SECRET =
  process.env.E2E_JWT_SECRET || "e2e-jwt-secret-0123456789abcdef0123456789abcdef";
process.env.COOKIE_SECURE = "true";
process.env.COOKIE_SAME_SITE = "lax";

// Check Redis availability: in production mode, Redis is strictly required.
// Memory rate-limiting is permitted ONLY when explicitly requested via ALLOW_MEMORY_RATE_LIMIT=true or --memory.
const allowMemoryMode =
  process.env.ALLOW_MEMORY_RATE_LIMIT === "true" ||
  process.argv.includes("--memory") ||
  process.argv.includes("--allow-memory-rate-limit");

const redisTarget = process.env.REDIS_URL || "redis://localhost:6379";
let redisHost = "127.0.0.1";
let redisPort = 6379;
try {
  const parsed = new URL(redisTarget);
  redisHost = parsed.hostname || "127.0.0.1";
  redisPort = parseInt(parsed.port || "6379", 10);
} catch {
  // fallback to defaults
}

let redisAvailable = false;
try {
  execSync(`nc -z ${redisHost} ${redisPort}`, { timeout: 500, stdio: "ignore" });
  redisAvailable = true;
} catch {
  redisAvailable = false;
}

if (redisAvailable) {
  process.env.REDIS_URL = redisTarget;
  console.log(`[E2E] Verified Redis connection at ${redisTarget}`);
} else if (allowMemoryMode) {
  delete process.env.REDIS_URL;
  process.env.ALLOW_MEMORY_RATE_LIMIT = "true";
  console.log("ℹ [E2E] Running in separate explicit in-memory rate-limiting mode (ALLOW_MEMORY_RATE_LIMIT=true).");
} else {
  console.error("\n❌ [E2E ERROR] Redis is absent or unreachable at " + redisTarget + ".");
  console.error("   Production-mode E2E journeys enforce Redis-backed rate limiting by default.");
  console.error("   To explicitly run in memory-only rate limiting mode, pass ALLOW_MEMORY_RATE_LIMIT=true or --memory.\n");
  process.exit(1);
}

process.env.CORS_ORIGIN = process.env.CORS_ORIGIN || "http://localhost:3000";
process.env.ROOT_DOMAIN = process.env.ROOT_DOMAIN || "localhost:3000";
process.env.AWS_ENDPOINT = process.env.AWS_ENDPOINT || "http://localhost:9000";
process.env.AWS_ACCESS_KEY_ID = process.env.AWS_ACCESS_KEY_ID || "minioadmin";
process.env.AWS_SECRET_ACCESS_KEY = process.env.AWS_SECRET_ACCESS_KEY || "minioadmin";
process.env.AWS_REGION = process.env.AWS_REGION || "us-east-1";
process.env.AWS_S3_BUCKET = process.env.AWS_S3_BUCKET || "riwaq-storage-bucket";
process.env.AWS_FORCE_PATH_STYLE = "true";
process.env.REQUIRE_EMAIL_VERIFICATION = "false";
process.env.ALLOW_SUPER_ADMIN_BOOTSTRAP = "false";
process.env.ALLOW_EXTERNAL_VIDEO_URLS = "false";
process.env.ADMIN_SECURITY_PIN = process.env.ADMIN_SECURITY_PIN || "123456";

const { app } = await import("../apps/backend/src/app");
const { prisma } = await import("@riwaq/database");
const request = (await import("supertest")).default;
const { getRedisClient } = await import("../apps/backend/src/config/redis");
const { s3Client } = await import("../apps/backend/src/config/s3");

// This journey exercises receipt approval without requiring object storage in CI.
let receiptFixtureKey: string | undefined;
let receiptFixtureMetadata: Record<string, string> | undefined;
s3Client.middlewareStack.add(
  (next, context) => async (args) => {
    const input = args.input as { Key?: string };
    if (context.commandName === "HeadObjectCommand" && receiptFixtureKey && input.Key === receiptFixtureKey) {
      return { response: {}, output: { $metadata: {}, ContentType: "application/pdf", ContentLength: 100, Metadata: receiptFixtureMetadata } };
    }
    return next(args);
  },
  { name: "e2eReceiptFixture", step: "initialize" },
);


// Self-signed TLS is required because production cookies are Secure-only and
// will not be sent over plain HTTP.
const CERT_PATH = process.env.E2E_TLS_CERT || "/tmp/opencode/e2e-cert.pem";
const KEY_PATH = process.env.E2E_TLS_KEY || "/tmp/opencode/e2e-key.pem";

function ensureCertificates(): void {
  if (fs.existsSync(CERT_PATH) && fs.existsSync(KEY_PATH)) return;
  console.log("Generating self-signed certificate for the e2e HTTPS server...");
  const dir = path.dirname(CERT_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  execSync(
    `openssl req -x509 -newkey rsa:2048 -nodes -keyout ${KEY_PATH} -out ${CERT_PATH} -days 3 ` +
      `-subj "/CN=127.0.0.1" -addext "subjectAltName=IP:127.0.0.1,DNS:localhost"`,
    { stdio: "ignore" }
  );
}

// superagent must accept the self-signed certificate.
process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

let passed = 0;
const check = (condition: unknown, label: string): void => {
  if (!condition) throw new Error(`FAILED: ${label}`);
  passed++;
  console.log(`  \u2714 ${label}`);
};

type Agent = ReturnType<typeof request.agent>;

const csrfOf = async (agent: Agent): Promise<string> => {
  const res = await agent.get("/api/v1/auth/csrf");
  const token = res.headers["x-csrf-token"];
  if (!token || typeof token !== "string") throw new Error("CSRF token was not issued");
  return token;
};

const post = async (
  agent: Agent,
  path: string,
  body: Record<string, unknown> = {},
  headers: Record<string, string> = {}
) => {
  const token = await csrfOf(agent);
  return agent.post(path).set("x-csrf-token", token).set(headers).send(body);
};

const put = async (
  agent: Agent,
  path: string,
  body: Record<string, unknown> = {},
  headers: Record<string, string> = {}
) => {
  const token = await csrfOf(agent);
  return agent.put(path).set("x-csrf-token", token).set(headers).send(body);
};

async function resetDatabase(): Promise<void> {
  await prisma.$executeRawUnsafe(
    `TRUNCATE TABLE "AuditLog", "PlatformSettings", "Notification", "SupportMessage", "SupportTicket", "RefreshToken", "PasswordResetToken", "EmailJob", "QuizResult", "QuizOption", "QuizQuestion", "Quiz", "LessonProgress", "LessonLike", "LessonComment", "CourseReview", "Enrollment", "RefundRequest", "PaymentReceipt", "SubscriptionPayment", "TenantSubscription", "Coupon", "Attachment", "Lesson", "Module", "Course", "User", "Tenant" RESTART IDENTITY CASCADE`
  );
}

async function flushRateLimits(): Promise<void> {
  // Only ever flush buckets against the dedicated e2e database.
  if (!(process.env.DATABASE_URL || "").includes("riwaq_e2e")) return;
  const redis = getRedisClient();
  if (!redis) return;
  try {
    const keys = await redis.keys("rl:*");
    if (keys.length > 0) await redis.del(...keys);
  } catch {
    // Rate limit buckets are ephemeral; ignore failures.
  }
}

async function main(): Promise<void> {
  ensureCertificates();

  const server = https.createServer(
    { key: fs.readFileSync(KEY_PATH), cert: fs.readFileSync(CERT_PATH) },
    app as unknown as https.RequestListener
  );
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 0;
  const baseUrl = `https://127.0.0.1:${port}`;

  try {
    await resetDatabase();
    await flushRateLimits();

    const stamp = Date.now();
    const subdomain = `e2e-${stamp}`;
    const teacherEmail = `teacher-${stamp}@e2e.test`;
    const studentEmail = `student-${stamp}@e2e.test`;
    const adminEmail = `admin-${stamp}@e2e.test`;
    const password = "SecurePassword123!";

    console.log("\n[1] Health & CSRF");
    const health = await request(baseUrl).get("/health");
    check(health.status === 200 && health.body.services.database === "up", "health endpoint reports database up");

    const noCsrf = await request(baseUrl)
      .post("/api/v1/auth/register")
      .send({ email: "x@e2e.test", password, firstName: "X", lastName: "Y", subdomain: "csrffail" });
    check(noCsrf.status === 403, "state-changing request without CSRF token is rejected");

    const csrfProbe = await request(baseUrl).get("/api/v1/auth/csrf");
    const csrfCookieHeader = (csrfProbe.headers["set-cookie"] || []).join(";");
    check(
      csrfCookieHeader.includes("riwaq_csrf_nonce") &&
        csrfCookieHeader.includes("HttpOnly") &&
        !/domain=/i.test(csrfCookieHeader),
      "CSRF nonce cookie is HttpOnly and host-only"
    );

    console.log("\n[2] Academy registration (teacher)");
    const teacher = request.agent(baseUrl);
    const tenantHeader = { "x-tenant-subdomain": subdomain };
    const regRes = await post(teacher, "/api/v1/auth/register", {
      email: teacherEmail,
      password,
      firstName: "E2E",
      lastName: "Teacher",
      subdomain,
      academyName: "E2E Academy",
    });
    check(regRes.status === 201 && regRes.body.role === "TENANT_ADMIN", "teacher registered with academy");

    const tenant = await prisma.tenant.findUniqueOrThrow({ where: { subdomain } });
    await prisma.tenant.update({ where: { id: tenant.id }, data: { plan: "PRO" } });
    await prisma.tenantSubscription.updateMany({
      where: { tenantId: tenant.id },
      data: { plan: "PRO", status: "ACTIVE", currentPeriodEnd: new Date(Date.now() + 30 * 86_400_000) },
    });

    console.log("\n[3] Course content");
    const courseRes = await post(
      teacher,
      "/api/v1/courses",
      { title: "E2E Course", description: "E2E course", price: 100 },
      tenantHeader
    );
    check(courseRes.status === 201, "course created");
    const courseId = courseRes.body.course.id as string;

    const publishRes = await put(teacher, `/api/v1/courses/${courseId}`, { isPublished: true }, tenantHeader);
    check(publishRes.status === 200, "course published");

    const moduleRes = await post(
      teacher,
      `/api/v1/courses/${courseId}/modules`,
      { title: "Module 1" },
      tenantHeader
    );
    check(moduleRes.status === 201, "module created");
    const moduleId = moduleRes.body.module.id as string;

    const lessonRes = await post(
      teacher,
      `/api/v1/courses/modules/${moduleId}/lessons`,
      {
        title: "Lesson 1",
        videoUrl: `tenants/${tenant.id}/courses/${courseId}/lessons/e2e.mp4`,
        order: 0,
      },
      tenantHeader
    );
    check(lessonRes.status === 201, "lesson created with a tenant-scoped video key");
    const lessonId = lessonRes.body.lesson.id as string;

    console.log("\n[4] Student enrollment & payment");
    const student = request.agent(baseUrl);
    const studentReg = await post(
      student,
      "/api/v1/auth/register",
      { email: studentEmail, password, firstName: "E2E", lastName: "Student" },
      tenantHeader
    );
    check(studentReg.status === 201 && studentReg.body.role === "STUDENT", "student registered on the academy");
    const studentUser = await prisma.user.findFirstOrThrow({
      where: { email: studentEmail, tenantId: tenant.id },
      select: { id: true },
    });

    receiptFixtureKey = `tenants/${tenant.id}/receipts/e2e.pdf`;
    receiptFixtureMetadata = { tenantid: tenant.id, uploadedby: studentUser.id, purpose: "payment-receipt" };
    const receiptRes = await post(
      student,
      "/api/v1/payments/receipts",
      {
        courseId,
        amount: 100,
        receiptImageUrl: receiptFixtureKey,
        paymentMethod: "VODAFONE_CASH",
        idempotencyKey: `e2e-receipt-${stamp}`,
      },
      tenantHeader
    );
    check(receiptRes.status === 201 && receiptRes.body.receipt.status === "PENDING", "student submitted a payment receipt");
    const receiptId = receiptRes.body.receipt.id as string;

    const studentApprove = await post(student, `/api/v1/payments/${receiptId}/approve`, {}, tenantHeader);
    check(studentApprove.status === 403, "student cannot approve their own receipt");

    const teacherApprove = await post(teacher, `/api/v1/payments/${receiptId}/approve`, {}, tenantHeader);
    check(teacherApprove.status === 200 && teacherApprove.body.data.enrollment.status === "ACTIVE", "teacher approval creates an active enrollment");

    const enrollStatus = await student
      .get(`/api/v1/courses/${courseId}/enrollment-status`)
      .set(tenantHeader);
    check(enrollStatus.status === 200 && enrollStatus.body.isEnrolled === true, "student sees an active enrollment");

    console.log("\n[5] Protected streaming & quiz integrity");
    const streamRes = await student.get(`/api/v1/lessons/${lessonId}/stream-url`).set(tenantHeader);
    check(streamRes.status === 200 && typeof streamRes.body.streamUrl === "string", "enrolled student receives a signed stream URL");

    const quizSave = await post(
      teacher,
      `/api/v1/lessons/${lessonId}/quiz`,
      {
        title: "E2E Quiz",
        passingScore: 50,
        questions: [
          {
            questionText: "2+2?",
            type: "MCQ",
            points: 1,
            options: [
              { optionText: "4", isCorrect: true },
              { optionText: "5" },
            ],
          },
          { questionText: "اشرح", type: "ESSAY", points: 1, sampleAnswer: "SECRET-E2E-SAMPLE" },
        ],
      },
      tenantHeader
    );
    check(quizSave.status === 200, "teacher saved a quiz");

    const quizGet = await student.get(`/api/v1/lessons/${lessonId}/quiz`).set(tenantHeader);
    check(
      quizGet.status === 200 && !JSON.stringify(quizGet.body).includes("SECRET-E2E-SAMPLE"),
      "quiz answer key is never exposed to the student"
    );

    const questions = quizGet.body.quiz.questions as Array<{
      id: string;
      type: string;
      options?: Array<{ id: string; optionText: string }>;
    }>;
    const mcq = questions.find((q) => q.type === "MCQ")!;
    const essay = questions.find((q) => q.type === "ESSAY")!;
    const correctOption = mcq.options!.find((o) => o.optionText === "4")!;

    const quizSubmit = await post(
      student,
      `/api/v1/lessons/${lessonId}/quiz/submit`,
      { answers: { [mcq.id]: correctOption.id, [essay.id]: "إجابة الطالب" } },
      tenantHeader
    );
    check(quizSubmit.status === 200 && quizSubmit.body.result.totalPoints === 2, "quiz submission is graded");

    console.log("\n[6] Retired refund route and purchase continuity");
    const retired = await post(student, `/api/v1/payments/${receiptId}/refund`, {}, tenantHeader);
    check(retired.status === 410 && retired.body.code === "REFUND_WORKFLOW_RETIRED", "old refund route is retired");
    const unchangedReceipt = await prisma.paymentReceipt.findUnique({ where: { id: receiptId } });
    const unchangedEnrollment = await prisma.enrollment.findFirst({
      where: { studentId: studentUser.id, courseId },
    });
    check(unchangedReceipt?.status === "APPROVED" && unchangedEnrollment?.status === "ACTIVE", "retired route leaves payment and access intact");

    console.log("\n[7] Support workflow");
    const ticketRes = await post(
      student,
      "/api/v1/support/tickets",
      { subject: "E2E ticket", description: "رحلة اختبار شاملة", category: "GENERAL", priority: "LOW" },
      tenantHeader
    );
    check(ticketRes.status === 201, "student created a support ticket");
    const ticketId = ticketRes.body.ticket.id as string;

    const replyRes = await post(
      teacher,
      `/api/v1/support/tickets/${ticketId}/messages`,
      { message: "تم استلام طلبك" },
      tenantHeader
    );
    check(replyRes.status === 201, "teacher replied to the ticket");

    const studentCloseAttempt = await put(
      student,
      `/api/v1/support/tickets/${ticketId}/status`,
      { status: "CLOSED" },
      tenantHeader
    );
    check(studentCloseAttempt.status === 403, "ticket author cannot change workflow status");

    const resolveRes = await put(
      teacher,
      `/api/v1/support/tickets/${ticketId}/status`,
      { status: "RESOLVED" },
      tenantHeader
    );
    check(resolveRes.status === 200, "teacher resolved the ticket");

    const rateRes = await post(student, `/api/v1/support/tickets/${ticketId}/rate`, { rating: 5 }, tenantHeader);
    const rateAgain = await post(student, `/api/v1/support/tickets/${ticketId}/rate`, { rating: 1 }, tenantHeader);
    check(rateRes.status === 200 && rateAgain.status === 409, "ticket can be rated exactly once after resolution");

    console.log("\n[8] Super admin");
    const bcrypt = (await import("bcrypt")).default;
    await prisma.user.create({
      data: {
        email: adminEmail,
        passwordHash: await bcrypt.hash(password, 4),
        firstName: "Super",
        lastName: "Admin",
        role: "SUPER_ADMIN",
        adminSecurityPinHash: await bcrypt.hash("123456", 4),
      },
    });
    const admin = request.agent(baseUrl);
    const adminLoginChallenge = await post(admin, "/api/v1/admin/login", { email: adminEmail, password });
    check(
      adminLoginChallenge.status === 200 && adminLoginChallenge.body.requiresPin === true,
      "super admin login demands security PIN challenge"
    );
    const adminLogin = await post(admin, "/api/v1/admin/verify-pin", {
      challengeToken: adminLoginChallenge.body.challengeToken,
      pin: "123456",
    });
    check(adminLogin.status === 200 && adminLogin.body.user.role === "SUPER_ADMIN", "super admin logged in with PIN");
    const metrics = await admin.get("/api/v1/admin/metrics");
    check(metrics.status === 200, "super admin can read platform metrics");

    console.log("\n[9] Email login code (super admin second factor)");
    const { env: backendEnv } = await import("../apps/backend/src/config/env");
    backendEnv.REQUIRE_2FA_FOR_SUPER_ADMIN = true;

    try {
      const challenge = await post(admin, "/api/v1/admin/login", { email: adminEmail, password });
      check(
        challenge.status === 200 &&
          challenge.body.requires2FA === true &&
          challenge.body.method === "email" &&
          !challenge.body.token,
        "login now requires the emailed code",
      );

      const otpJob = await prisma.emailJob.findFirst({
        where: { to: adminEmail, subject: { contains: "الدخول" } },
        orderBy: { createdAt: "desc" },
      });
      const otpMatch = otpJob?.html.match(/>(\d{6})</);
      check(Boolean(otpMatch), "a 6-digit login code email was queued");

      const verified = await post(admin, "/api/v1/auth/2fa/verify", {
        challengeToken: challenge.body.challengeToken,
        code: otpMatch?.[1],
      });
      check(verified.status === 200 && verified.body.user?.role === "SUPER_ADMIN", "emailed code accepted");
      check(Array.isArray(verified.body.backupCodes) && verified.body.backupCodes.length === 8, "backup codes issued once");
      check((await admin.get("/api/v1/admin/metrics")).status === 200, "admin session restored with email factor");

      const backupCode = verified.body.backupCodes[0] as string;
      await post(admin, "/api/v1/admin/logout", {});
      const backupChallenge = await post(admin, "/api/v1/admin/login", { email: adminEmail, password });
      const withBackup = await post(admin, "/api/v1/auth/2fa/verify", {
        challengeToken: backupChallenge.body.challengeToken,
        code: backupCode,
      });
      check(withBackup.status === 200 && withBackup.body.user?.role === "SUPER_ADMIN", "backup code accepted once");
    } finally {
      backendEnv.REQUIRE_2FA_FOR_SUPER_ADMIN = false;
    }

    console.log(`\n\u2705 E2E JOURNEY PASSED — ${passed} checks\n`);
  } finally {
    server.close();
    await prisma.$disconnect().catch(() => undefined);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(`\n\u274C E2E JOURNEY FAILED:\n${error instanceof Error ? error.stack : String(error)}\n`);
    process.exit(1);
  });
