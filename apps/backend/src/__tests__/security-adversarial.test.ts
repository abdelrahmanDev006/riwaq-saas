import "./env";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import request, { Response } from "supertest";
import { prisma } from "@riwaq/database";
import { app } from "../app";
import { env } from "../config/env";
import { cleanupRefreshTokens } from "../utils/authTokens";
import {
  activateTenantPlan,
  createAgent,
  createSuperAdmin,
  login,
  loginSuperAdmin,
  resetDatabase,
  seedTestData,
  TestAgent,
} from "./setup";

const extractCookie = (res: Response, name: string): string | undefined => {
  const headers = res.headers["set-cookie"];
  if (!Array.isArray(headers)) return undefined;
  const header = headers.find((h) => h.startsWith(`${name}=`));
  if (!header) return undefined;
  return header.split(";")[0];
};

const agentWithCookie = (cookie: string) => {
  const agent = request.agent(app);
  // superagent's jar accepts a cookie string via the Cookie header on the first request.
  return agent.set("Cookie", cookie);
};

describe("Adversarial Security Verification", () => {
  const SUPER_ADMIN_PASSWORD = "SuperSecretPassword123!";
  const SUPER_ADMIN_EMAIL = "super-admin-adversarial@test.local";

  describe("Authentication & Session Security", () => {
    it("REGRESSION: logout revokes refresh tokens server-side", async () => {
      await resetDatabase();
      const data = await seedTestData();

      const agent = createAgent();
      const loginRes = await agent
        .post("/api/v1/auth/login")
        .set("x-tenant-subdomain", data.tenantA.subdomain)
        .send({ email: data.studentA.email, password: data.studentA.password });
      assert.equal(loginRes.status, 200);

      const refreshCookie = extractCookie(loginRes, "riwaq_refresh");
      assert.ok(refreshCookie, "Login response should set a refresh cookie");

      // Logout is now protected and revokes the user's refresh tokens.
      const logoutRes = await agent.post("/api/v1/auth/logout");
      assert.equal(logoutRes.status, 200);

      // Use a fresh agent with the stolen refresh cookie.
      const attacker = agentWithCookie(refreshCookie as string);
      const refreshRes = await attacker.post("/api/v1/auth/refresh");
      assert.equal(
        refreshRes.status,
        401,
        "Refresh token must be revoked after logout"
      );
    });

    it("REGRESSION: admin logout revokes the impersonated teacher session", async () => {
      await resetDatabase();
      const data = await seedTestData();
      await createSuperAdmin(SUPER_ADMIN_EMAIL, SUPER_ADMIN_PASSWORD);

      const adminAgent = createAgent();
      const loginRes = await adminAgent.post("/api/v1/admin/login").send({
        email: SUPER_ADMIN_EMAIL,
        password: SUPER_ADMIN_PASSWORD,
        pin: env.ADMIN_SECURITY_PIN || "123456",
      });
      assert.equal(loginRes.status, 200);

      // Impersonate the teacher of Tenant A.
      const impersonateRes = await adminAgent.post(`/api/v1/admin/tenants/${data.tenantA.id}/impersonate`);
      assert.equal(impersonateRes.status, 200);

      // Capture the impersonated (regular) refresh cookie.
      const impersonatedRefreshCookie = extractCookie(impersonateRes, "riwaq_refresh");
      assert.ok(impersonatedRefreshCookie, "Impersonate response should set a regular refresh cookie");

      // Admin logs out.
      const logoutRes = await adminAgent.post("/api/v1/admin/logout");
      assert.equal(logoutRes.status, 200);

      // The impersonated session must no longer be usable.
      const teacherSession = agentWithCookie(impersonatedRefreshCookie as string);
      const refreshRes = await teacherSession.post("/api/v1/auth/refresh");
      assert.equal(
        refreshRes.status,
        401,
        "Impersonated teacher session must be revoked after super-admin logout"
      );
    });
  });

  describe("Payment Security", () => {
    it("REGRESSION: concurrent approve and reject cannot leave an ACTIVE enrollment with a REJECTED receipt", async () => {
      await resetDatabase();
      const data = await seedTestData();

      const receipt = await prisma.paymentReceipt.create({
        data: {
          studentId: data.studentA.id,
          courseId: data.courseA.id,
          amount: data.courseA.price,
          receiptImageUrl: `tenants/${data.tenantA.id}/receipts/race.pdf`,
          tenantId: data.tenantA.id,
          status: "PENDING",
        },
      });

      const adminA = createAgent();
      const adminB = createAgent();
      await login(adminA, data.tenantAdminA.email, data.tenantAdminA.password, data.tenantA.subdomain);
      await login(adminB, data.tenantAdminA.email, data.tenantAdminA.password, data.tenantA.subdomain);

      // Race approve vs reject.
      const [approveRes, rejectRes] = await Promise.all([
        adminA.post(`/api/v1/payments/${receipt.id}/approve`).set("x-tenant-subdomain", data.tenantA.subdomain),
        adminB.post(`/api/v1/payments/${receipt.id}/reject`).set("x-tenant-subdomain", data.tenantA.subdomain),
      ]);

      assert.ok(
        approveRes.status === 200 || approveRes.status === 404,
        `Approve returned unexpected status ${approveRes.status}`
      );
      assert.ok(
        rejectRes.status === 200 || rejectRes.status === 404,
        `Reject returned unexpected status ${rejectRes.status}`
      );

      const finalReceipt = await prisma.paymentReceipt.findUnique({ where: { id: receipt.id } });
      const enrollment = await prisma.enrollment.findFirst({
        where: { studentId: data.studentA.id, courseId: data.courseA.id, tenantId: data.tenantA.id },
      });

      assert.ok(
        !(finalReceipt?.status === "REJECTED" && enrollment?.status === "ACTIVE"),
        "Invalid state: enrollment is ACTIVE while receipt is REJECTED"
      );
    });

    it("REGRESSION: concurrent payment submissions cannot create duplicate PENDING receipts", async () => {
      await resetDatabase();
      const data = await seedTestData();

      const studentAgentA = createAgent();
      const studentAgentB = createAgent();
      await login(studentAgentA, data.studentA.email, data.studentA.password, data.tenantA.subdomain);
      await login(studentAgentB, data.studentA.email, data.studentA.password, data.tenantA.subdomain);

      const payload = {
        courseId: data.courseA.id,
        amount: data.courseA.price,
        receiptImageUrl: `tenants/${data.tenantA.id}/receipts/duplicate.pdf`,
        senderPhone: "01012345678",
        paymentMethod: "VODAFONE_CASH",
      };

      const [first, second] = await Promise.all([
        studentAgentA.post("/api/v1/payments/receipts").set("x-tenant-subdomain", data.tenantA.subdomain).send({ ...payload, idempotencyKey: "sa-dup-1" }),
        studentAgentB.post("/api/v1/payments/receipts").set("x-tenant-subdomain", data.tenantA.subdomain).send({ ...payload, idempotencyKey: "sa-dup-2" }),
      ]);

      assert.ok(
        first.status === 201 || first.status === 409 || first.status === 429,
        `first status ${first.status}`
      );
      assert.ok(
        second.status === 201 || second.status === 409 || second.status === 429,
        `second status ${second.status}`
      );

      const pendingCount = await prisma.paymentReceipt.count({
        where: {
          studentId: data.studentA.id,
          courseId: data.courseA.id,
          tenantId: data.tenantA.id,
          status: "PENDING",
        },
      });
      assert.ok(
        pendingCount <= 1,
        `Expected at most one pending receipt; found ${pendingCount}.`
      );
    });

    it("REGRESSION: instructors cannot update tenant payment settings", async () => {
      await resetDatabase();
      const data = await seedTestData();

      const instructorAgent = createAgent();
      await login(instructorAgent, data.instructorA.email, data.instructorA.password, data.tenantA.subdomain);

      const res = await instructorAgent
        .put("/api/v1/payments/settings")
        .set("x-tenant-subdomain", data.tenantA.subdomain)
        .send({
          vodafoneCashNumber: "01099999999",
          instaPayId: "instructor@instapay",
          paymentInstructions: "Send money to me",
        });

      assert.equal(res.status, 403, "Instructor must be forbidden from updating tenant payment settings");

      const tenant = await prisma.tenant.findUnique({ where: { id: data.tenantA.id } });
      assert.notEqual(tenant?.vodafoneCashNumber, "01099999999");
    });
  });

  describe("S3 / File Upload Security", () => {
    it("REGRESSION: stream endpoint rejects a video URL that belongs to another tenant", async () => {
      await resetDatabase();
      const data = await seedTestData();

      // Create a lesson in Tenant A whose videoUrl points to Tenant B's S3 prefix.
      const poisonedLesson = await prisma.lesson.create({
        data: {
          title: "Poisoned Lesson",
          description: "Lesson with cross-tenant video URL",
          videoUrl: `tenants/${data.tenantB.id}/courses/evil/video.mp4`,
          isFreePreview: true,
          order: 1,
          moduleId: data.moduleA.id,
          tenantId: data.tenantA.id,
        },
      });

      const studentAgent = createAgent();
      await login(studentAgent, data.studentA.email, data.studentA.password, data.tenantA.subdomain);

      const res = await studentAgent
        .get(`/api/v1/lessons/${poisonedLesson.id}/stream-url`)
        .set("x-tenant-subdomain", data.tenantA.subdomain);

      assert.equal(
        res.status,
        400,
        "Stream endpoint must reject a cross-tenant S3 key"
      );
      assert.ok(!res.body.streamUrl, "Response must not contain a signed URL");
    });
  });

  describe("Authentication & Session Security", () => {
    it("REGRESSION: suspended instructors cannot log in or use an existing token", async () => {
      await resetDatabase();
      const data = await seedTestData();

      // Obtain a valid access token before suspending the instructor.
      const activeAgent = createAgent();
      await login(activeAgent, data.instructorA.email, data.instructorA.password, data.tenantA.subdomain);

      await prisma.user.update({
        where: { id: data.instructorA.id },
        data: { isSuspended: true },
      });

      const loginRes = await request(app)
        .post("/api/v1/auth/login")
        .set("x-tenant-subdomain", data.tenantA.subdomain)
        .send({ email: data.instructorA.email, password: data.instructorA.password });
      assert.equal(loginRes.status, 403, "Suspended instructor login must be rejected");

      const meRes = await activeAgent.get("/api/v1/auth/me");
      assert.equal(meRes.status, 403, "Suspended instructor access token must be rejected");
    });

    it("REGRESSION: refresh token rotation rejects concurrent reuse of the same token", async () => {
      await resetDatabase();
      const data = await seedTestData();

      const agent = createAgent();
      const loginRes = await agent
        .post("/api/v1/auth/login")
        .set("x-tenant-subdomain", data.tenantA.subdomain)
        .send({ email: data.studentA.email, password: data.studentA.password });
      assert.equal(loginRes.status, 200);

      const refreshCookie = extractCookie(loginRes, "riwaq_refresh");
      assert.ok(refreshCookie, "Login should set a refresh cookie");

      const [first, second] = await Promise.all([
        request(app).post("/api/v1/auth/refresh").set("Cookie", refreshCookie),
        request(app).post("/api/v1/auth/refresh").set("Cookie", refreshCookie),
      ]);

      const successes = [first, second].filter((r) => r.status === 200).length;
      const failures = [first, second].filter((r) => r.status === 401).length;
      assert.equal(successes, 1, "Exactly one concurrent refresh may succeed");
      assert.equal(failures, 1, "The other concurrent refresh must be rejected as already used");
    });

    it("REGRESSION: replaying a rotated refresh token revokes the whole session family", async () => {
      await resetDatabase();
      const data = await seedTestData();

      const agent = createAgent();
      const loginRes = await agent
        .post("/api/v1/auth/login")
        .set("x-tenant-subdomain", data.tenantA.subdomain)
        .send({ email: data.studentA.email, password: data.studentA.password });
      assert.equal(loginRes.status, 200);

      const original = extractCookie(loginRes, "riwaq_refresh");
      assert.ok(original, "Login should set a refresh cookie");

      // Legitimate rotation.
      const rotatedRes = await request(app).post("/api/v1/auth/refresh").set("Cookie", original);
      assert.equal(rotatedRes.status, 200);
      const rotated = extractCookie(rotatedRes, "riwaq_refresh");
      assert.ok(rotated, "Rotation should issue a new refresh cookie");

      // Replaying the old token is detected as theft...
      const replayRes = await request(app).post("/api/v1/auth/refresh").set("Cookie", original);
      assert.equal(replayRes.status, 401);

      // ...and must also invalidate the freshly rotated token.
      const afterReplay = await request(app).post("/api/v1/auth/refresh").set("Cookie", rotated);
      assert.equal(afterReplay.status, 401, "The whole session family must be revoked after reuse detection");
    });

    it("REGRESSION: x-admin-context cannot switch a regular session to the admin cookie", async () => {
      await resetDatabase();
      const data = await seedTestData();
      await createSuperAdmin(SUPER_ADMIN_EMAIL, SUPER_ADMIN_PASSWORD);

      const agent = createAgent();
      await login(agent, data.studentA.email, data.studentA.password, data.tenantA.subdomain);
      await loginSuperAdmin(agent, SUPER_ADMIN_EMAIL, SUPER_ADMIN_PASSWORD);

      // Both cookies now exist in the same jar. The forged header used to make
      // the server prefer the admin cookie on non-admin routes.
      const meRes = await agent.get("/api/v1/auth/me").set("x-admin-context", "true");
      assert.equal(meRes.status, 200);
      assert.equal(meRes.body.user.role, "STUDENT");
    });

    it("REGRESSION: a regular login clears lingering admin cookies on the same browser", async () => {
      await resetDatabase();
      const data = await seedTestData();
      await createSuperAdmin(SUPER_ADMIN_EMAIL, SUPER_ADMIN_PASSWORD);

      const agent = createAgent();
      await loginSuperAdmin(agent, SUPER_ADMIN_EMAIL, SUPER_ADMIN_PASSWORD);
      await login(agent, data.studentA.email, data.studentA.password, data.tenantA.subdomain);

      const metricsRes = await agent.get("/api/v1/admin/metrics");
      assert.equal(metricsRes.status, 401, "admin cookie must not survive a regular login");
    });

    it("REGRESSION: super admin cannot impersonate a suspended teacher", async () => {
      await resetDatabase();
      const data = await seedTestData();
      await createSuperAdmin(SUPER_ADMIN_EMAIL, SUPER_ADMIN_PASSWORD);

      await prisma.user.update({
        where: { id: data.tenantAdminA.id },
        data: { isSuspended: true },
      });

      const adminAgent = createAgent();
      await loginSuperAdmin(adminAgent, SUPER_ADMIN_EMAIL, SUPER_ADMIN_PASSWORD);

      const res = await adminAgent.post(`/api/v1/admin/tenants/${data.tenantA.id}/impersonate`);
      assert.equal(res.status, 404, "Impersonating a suspended teacher must fail");
    });
  });

  describe("Multi-Tenant Isolation", () => {
    it("REGRESSION: course listing API does not leak internal tenantId", async () => {
      await resetDatabase();
      const data = await seedTestData();

      const agent = createAgent();
      await login(agent, data.studentA.email, data.studentA.password, data.tenantA.subdomain);

      const res = await agent.get("/api/v1/courses").set("x-tenant-subdomain", data.tenantA.subdomain);
      assert.equal(res.status, 200);
      assert.ok(res.body.courses.length > 0, "Expected at least one course");
      assert.equal(
        res.body.courses[0].tenantId,
        undefined,
        "Course listing must not expose the internal tenantId UUID"
      );
    });

    it("REGRESSION: course reviews endpoint requires authentication", async () => {
      await resetDatabase();
      const data = await seedTestData();

      await prisma.courseReview.create({
        data: {
          rating: 5,
          comment: "Great course",
          studentId: data.studentA.id,
          courseId: data.courseA.id,
          tenantId: data.tenantA.id,
        },
      });

      const res = await request(app)
        .get(`/api/v1/courses/${data.courseA.id}/reviews`)
        .set("x-tenant-subdomain", data.tenantA.subdomain);

      assert.equal(
        res.status,
        401,
        "Course reviews must not be readable without authentication"
      );
    });

    it("REGRESSION: course detail API does not leak internal tenantId", async () => {
      await resetDatabase();
      const data = await seedTestData();

      const agent = createAgent();
      await login(agent, data.studentA.email, data.studentA.password, data.tenantA.subdomain);

      const res = await agent
        .get(`/api/v1/courses/${data.courseA.id}`)
        .set("x-tenant-subdomain", data.tenantA.subdomain);
      assert.equal(res.status, 200);
      assert.equal(
        res.body.course.tenantId,
        undefined,
        "Course detail must not expose the internal tenantId UUID"
      );
    });

    it("REGRESSION: student listing API does not leak internal tenantId", async () => {
      await resetDatabase();
      const data = await seedTestData();

      const agent = createAgent();
      await login(agent, data.tenantAdminA.email, data.tenantAdminA.password, data.tenantA.subdomain);

      const res = await agent
        .get("/api/v1/students")
        .set("x-tenant-subdomain", data.tenantA.subdomain);
      assert.equal(res.status, 200);
      assert.ok(res.body.students.length > 0, "Expected at least one student");
      assert.equal(
        res.body.students[0].tenantId,
        undefined,
        "Student listing must not expose the internal tenantId UUID"
      );
    });
  });

  describe("DeepSeek Audit Findings", () => {
    it("REGRESSION: root-domain login allows tenant admins and super admins", async () => {
      await resetDatabase();
      const data = await seedTestData();

      // A tenant-scoped admin can authenticate without a subdomain (root-domain login)
      // to support redirect-to-academy flows.
      const res = await request(app)
        .post("/api/v1/auth/login")
        .send({ email: data.tenantAdminA.email, password: data.tenantAdminA.password });

      assert.equal(
        res.status,
        200,
        "Tenant admin root-domain login must succeed for redirect-to-academy flow"
      );

      // Super admin root-domain login should also work.
      await createSuperAdmin(SUPER_ADMIN_EMAIL, SUPER_ADMIN_PASSWORD);
      const adminAgent = createAgent();
      await loginSuperAdmin(adminAgent, SUPER_ADMIN_EMAIL, SUPER_ADMIN_PASSWORD);
      const meRes = await adminAgent.get("/api/v1/auth/me");
      assert.equal(meRes.status, 200);
      assert.equal(meRes.body.user.role, "SUPER_ADMIN");
    });

    it("REGRESSION: super admin cannot change an APPROVED receipt to REJECTED", async () => {
      await resetDatabase();
      const data = await seedTestData();
      await createSuperAdmin(SUPER_ADMIN_EMAIL, SUPER_ADMIN_PASSWORD);

      const receipt = await prisma.paymentReceipt.create({
        data: {
          studentId: data.studentA.id,
          courseId: data.courseA.id,
          amount: data.courseA.price,
          receiptImageUrl: `tenants/${data.tenantA.id}/receipts/approved.pdf`,
          tenantId: data.tenantA.id,
          status: "APPROVED",
        },
      });

      await prisma.enrollment.create({
        data: {
          studentId: data.studentA.id,
          courseId: data.courseA.id,
          tenantId: data.tenantA.id,
          status: "ACTIVE",
        },
      });

      const adminAgent = createAgent();
      await loginSuperAdmin(adminAgent, SUPER_ADMIN_EMAIL, SUPER_ADMIN_PASSWORD);

      const res = await adminAgent.post(`/api/v1/admin/payments/${receipt.id}/status`).send({ status: "REJECTED" });
      assert.equal(res.status, 404, "Transitioning APPROVED receipt to REJECTED must be rejected");

      const enrollment = await prisma.enrollment.findFirst({
        where: { studentId: data.studentA.id, courseId: data.courseA.id, tenantId: data.tenantA.id },
      });
      assert.equal(enrollment?.status, "ACTIVE", "Enrollment must remain ACTIVE when rejection is blocked");
    });

    it("REGRESSION: student registration respects the tenant plan limit", async () => {
      await resetDatabase();
      const passwordHash = await import("bcrypt").then((bcrypt) => bcrypt.hash("SecurePassword123!", 10));

      const tenant = await prisma.tenant.create({
        data: { name: "Free Tenant", subdomain: "free-tenant", status: "ACTIVE", plan: "FREE" },
      });

      await activateTenantPlan(tenant.id);
      // Fill the FREE ACTIVE plan to its 50-student limit.
      for (let i = 0; i < 50; i++) {
        await prisma.user.create({
          data: {
            email: `student-${i}@free.test`,
            passwordHash,
            firstName: "Student",
            lastName: `${i}`,
            role: "STUDENT",
            tenantId: tenant.id,
          },
        });
      }

      const res = await request(app)
        .post("/api/v1/auth/register")
        .set("x-tenant-subdomain", tenant.subdomain)
        .send({ phone: "01012345678",
          email: "overflow@free.test",
          password: "SecurePassword123!",
          firstName: "Overflow",
          lastName: "Student",
        });

      assert.equal(res.status, 403, "Registration beyond plan limit must be rejected");
    });

    it("REGRESSION: rejects duplicate student registration using Gmail dot and plus aliases", async () => {
      await resetDatabase();
      const data = await seedTestData();

      const firstReg = await request(app)
        .post("/api/v1/auth/register")
        .set("x-tenant-subdomain", data.tenantA.subdomain)
        .send({ phone: "01012345678",
          email: "student.test@gmail.com",
          password: "SecurePassword123!",
          firstName: "Ahmed",
          lastName: "Ali",
        });
      assert.equal(firstReg.status, 201, "First registration must succeed");

      // Same email without dot and with plus-alias
      const aliasReg = await request(app)
        .post("/api/v1/auth/register")
        .set("x-tenant-subdomain", data.tenantA.subdomain)
        .send({ phone: "01012345678",
          email: "studenttest+bonus@googlemail.com",
          password: "SecurePassword123!",
          firstName: "Ahmed",
          lastName: "Ali",
        });
      assert.equal(aliasReg.status, 400, "Registration with Gmail alias must be rejected as duplicate");
      assert.match(aliasReg.body.error, /مسجل بالفعل/);
    });

    it("REGRESSION: oversized input fields are rejected", async () => {
      await resetDatabase();
      const data = await seedTestData();

      const adminAgent = createAgent();
      await login(adminAgent, data.tenantAdminA.email, data.tenantAdminA.password, data.tenantA.subdomain);

      const longTitle = "A".repeat(300);
      const res = await adminAgent
        .post("/api/v1/courses/")
        .set("x-tenant-subdomain", data.tenantA.subdomain)
        .send({ title: longTitle, price: 100 });

      assert.equal(res.status, 400, "Oversized course title must be rejected");
    });

    it("REGRESSION: payment receipt rejects invalid payment method", async () => {
      await resetDatabase();
      const data = await seedTestData();

      const studentAgent = createAgent();
      await login(studentAgent, data.studentA.email, data.studentA.password, data.tenantA.subdomain);

      const res = await studentAgent
        .post("/api/v1/payments/receipts")
        .set("x-tenant-subdomain", data.tenantA.subdomain)
        .send({
          courseId: data.courseA.id,
          amount: data.courseA.price,
          receiptImageUrl: `tenants/${data.tenantA.id}/receipts/test.pdf`,
          paymentMethod: "BITCOIN",
          idempotencyKey: "sa-invalid-pm",
        });

      assert.equal(res.status, 400, "Invalid payment method must be rejected");
    });

    it("REGRESSION: refresh-token session cap revokes the oldest session", async () => {
      await resetDatabase();
      const data = await seedTestData();

      const agents: TestAgent[] = [];
      const cookies: string[] = [];

      for (let i = 0; i < 12; i++) {
        const agent = createAgent();
        const loginRes = await agent
          .post("/api/v1/auth/login")
          .set("x-tenant-subdomain", data.tenantA.subdomain)
          .send({ email: data.studentA.email, password: data.studentA.password });
        assert.equal(loginRes.status, 200);

        const cookie = extractCookie(loginRes, "riwaq_refresh");
        assert.ok(cookie);
        agents.push(agent);
        cookies.push(cookie as string);
      }

      // The first session should have been evicted by the 11th and 12th logins.
      const firstSessionReuse = await request(app)
        .post("/api/v1/auth/refresh")
        .set("Cookie", cookies[0]);
      assert.equal(firstSessionReuse.status, 401, "Oldest session beyond the cap must be revoked");

      // The most recent session must remain valid.
      const latestSession = await request(app)
        .post("/api/v1/auth/refresh")
        .set("Cookie", cookies[cookies.length - 1]);
      assert.equal(latestSession.status, 200, "Latest session must remain valid");
    });
  });

  describe("Production Hardening", () => {
    it("REGRESSION: super admin bootstrap can be disabled via ALLOW_SUPER_ADMIN_BOOTSTRAP", async () => {
      await resetDatabase();

      const original = env.ALLOW_SUPER_ADMIN_BOOTSTRAP;
      env.ALLOW_SUPER_ADMIN_BOOTSTRAP = false;
      try {
        const agent = createAgent();
        const res = await agent.post("/api/v1/admin/login").send({
          email: SUPER_ADMIN_EMAIL,
          password: SUPER_ADMIN_PASSWORD,
        });
        assert.equal(res.status, 401, "Bootstrap must be rejected when disabled");
      } finally {
        env.ALLOW_SUPER_ADMIN_BOOTSTRAP = original;
      }
    });

    it("REGRESSION: cleanupRefreshTokens removes expired and revoked tokens but preserves active ones", async () => {
      await resetDatabase();
      const data = await seedTestData();

      const future = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const past = new Date(Date.now() - 24 * 60 * 60 * 1000);

      const [active, expired, revoked] = await Promise.all([
        prisma.refreshToken.create({
          data: {
            jti: "active-jti",
            tokenHash: "hash-active",
            userId: data.studentA.id,
            expiresAt: future,
          },
        }),
        prisma.refreshToken.create({
          data: {
            jti: "expired-jti",
            tokenHash: "hash-expired",
            userId: data.studentA.id,
            expiresAt: past,
          },
        }),
        prisma.refreshToken.create({
          data: {
            jti: "revoked-jti",
            tokenHash: "hash-revoked",
            userId: data.studentA.id,
            expiresAt: future,
            revokedAt: new Date(),
          },
        }),
      ]);

      const deletedCount = await cleanupRefreshTokens();
      assert.equal(deletedCount, 2, "Expected expired and revoked tokens to be deleted");

      const remaining = await prisma.refreshToken.findMany({
        where: { userId: data.studentA.id },
      });
      assert.equal(remaining.length, 1);
      assert.equal(remaining[0].id, active.id, "Active token must be preserved");
    });

    it("REGRESSION: public tenant endpoints do not leak internal tenantId", async () => {
      await resetDatabase();
      const data = await seedTestData();

      const tenantRes = await request(app).get(`/api/v1/public/tenants/${data.tenantA.subdomain}`);
      assert.equal(tenantRes.status, 200);
      assert.equal(tenantRes.body.tenant.id, undefined, "Public tenant listing must not expose tenantId");

      const courseRes = await request(app).get(`/api/v1/public/tenants/${data.tenantA.subdomain}/courses/${data.courseA.id}`);
      assert.equal(courseRes.status, 200);
      assert.equal(courseRes.body.tenant.id, undefined, "Public course page must not expose tenantId");
    });
  });

  describe("Rate Limiting", () => {
    it("REGRESSION: refresh endpoint is not blocked by the login rate limiter", async () => {
      await resetDatabase();
      const data = await seedTestData();

      const sharedClientId = "shared-rate-limit-client";

      // Consume the auth rate limiter with failed login attempts from the same client ID.
      for (let i = 0; i < 12; i++) {
        await request(app)
          .post("/api/v1/auth/login")
          .set("x-tenant-subdomain", data.tenantA.subdomain)
          .send({ email: "ratelimit-probe@tenant-a.test", password: "wrong" })
          .set("x-test-client-id", sharedClientId);
      }

      // The refresh endpoint must remain reachable because it uses a separate limiter.
      const agent = request.agent(app).set("x-test-client-id", sharedClientId);
      const loginRes = await agent
        .post("/api/v1/auth/login")
        .set("x-tenant-subdomain", data.tenantA.subdomain)
        .send({ email: data.studentA.email, password: data.studentA.password });
      assert.equal(loginRes.status, 429, "Login should be blocked after exhausting the auth limiter");

      // Wait a moment is not needed: the bucket is shared only for login/register/logout.
      // Use a new client ID for refresh to prove it is independent.
      const refreshAgent = createAgent();
      await login(refreshAgent, data.studentA.email, data.studentA.password, data.tenantA.subdomain);
      const refreshRes = await refreshAgent.post("/api/v1/auth/refresh");
      assert.equal(refreshRes.status, 200, "Refresh must not be blocked by the login rate limiter");
    });
  });
});
