import "./env";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import bcrypt from "bcrypt";
import { prisma } from "@riwaq/database";
import { app } from "../app";
import {
  createAgent,
  login,
  resetDatabase,
  seedTestData,
} from "./setup";

describe("Security Hardening Regression Tests", () => {
  it("REGRESSION: instructor cannot change academy payment settings (payment redirection)", async () => {
    await resetDatabase();
    const data = await seedTestData();

    const instructorAgent = createAgent();
    await login(instructorAgent, data.instructorA.email, data.instructorA.password, data.tenantA.subdomain);

    const res = await instructorAgent
      .put("/api/v1/tenant/settings")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        vodafoneCashNumber: "01000000000",
        instaPayId: "steal@payments.test",
        paymentInstructions: "هوّشت الأموال",
      });

    assert.equal(res.status, 403, "INSTRUCTOR must be forbidden from updating tenant payment settings");

    const tenant = await prisma.tenant.findUnique({ where: { id: data.tenantA.id } });
    assert.equal(tenant?.vodafoneCashNumber, null, "Payment number must not have changed");
    assert.equal(tenant?.instaPayId, null, "InstaPay id must not have changed");
  });

  it("REGRESSION: password change without the current password is rejected", async () => {
    await resetDatabase();
    const data = await seedTestData();

    const adminAgent = createAgent();
    await login(adminAgent, data.tenantAdminA.email, data.tenantAdminA.password, data.tenantA.subdomain);

    const res = await adminAgent
      .put("/api/v1/tenant/settings")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ newPassword: "TotallyNewPassword123!" });

    assert.equal(res.status, 400, "Password change without currentPassword must fail");

    const admin = await prisma.user.findUnique({ where: { id: data.tenantAdminA.id } });
    // The stored hash must still match the original password.
    assert.equal(
      await bcrypt.compare(data.tenantAdminA.password, admin!.passwordHash!),
      true,
      "Original password must still be valid"
    );
  });

  it("REGRESSION: tenant A instructor cannot overwrite tenant B quiz questions", async () => {
    await resetDatabase();
    const data = await seedTestData();

    // Build a quiz with one question inside tenant B.
    const tenantBModule = await prisma.module.create({
      data: { title: "Module B", order: 0, courseId: data.courseB.id, tenantId: data.tenantB.id },
    });
    const tenantBLesson = await prisma.lesson.create({
      data: {
        title: "Lesson B",
        moduleId: tenantBModule.id,
        tenantId: data.tenantB.id,
        order: 0,
      },
    });
    const tenantBQuiz = await prisma.quiz.create({
      data: {
        title: "Quiz B",
        lessonId: tenantBLesson.id,
        tenantId: data.tenantB.id,
        questions: {
          create: [
            {
              questionText: "Tenant B question",
              type: "MCQ",
              options: { create: [{ optionText: "A", isCorrect: true }, { optionText: "B", isCorrect: false }] },
            },
          ],
        },
      },
      include: { questions: true },
    });
    const tenantBQuestionId = tenantBQuiz.questions[0].id;

    // Tenant A instructor tries to save a quiz on THEIR lesson while re-using
    // tenant B's question ID.
    const instructorAgent = createAgent();
    await login(instructorAgent, data.instructorA.email, data.instructorA.password, data.tenantA.subdomain);

    const res = await instructorAgent
      .post(`/api/v1/lessons/${data.lessonA.id}/quiz`)
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({
        title: "Pwned quiz",
        passingScore: 70,
        questions: [
          {
            id: tenantBQuestionId,
            questionText: "Overwritten by tenant A!",
            type: "MCQ",
            points: 1,
            options: [{ optionText: "X", isCorrect: true }, { optionText: "Y", isCorrect: false }],
          },
        ],
      });

    assert.equal(res.status, 400, "Cross-tenant quiz question update must be rejected");

    const question = await prisma.quizQuestion.findUnique({ where: { id: tenantBQuestionId } });
    assert.equal(question?.questionText, "Tenant B question", "Tenant B question text must be unchanged");
  });

  it("REGRESSION: idempotency key is scoped to the tenant", async () => {
    await resetDatabase();
    const data = await seedTestData();

    // A receipt with a known idempotency key exists in tenant A.
    await prisma.paymentReceipt.create({
      data: {
        studentId: data.studentA.id,
        courseId: data.courseA.id,
        amount: data.courseA.price,
        receiptImageUrl: `tenants/${data.tenantA.id}/receipts/existing.pdf`,
        tenantId: data.tenantA.id,
        status: "PENDING",
        idempotencyKey: "shared-key-123",
      },
    });

    // A tenant B student submits the same key for their own course.
    const studentBAgent = createAgent();
    await login(studentBAgent, data.studentB.email, data.studentB.password, data.tenantB.subdomain);

    const res = await studentBAgent
      .post("/api/v1/payments/receipts")
      .set("x-tenant-subdomain", data.tenantB.subdomain)
      .send({
        courseId: data.courseB.id,
        amount: data.courseB.price,
        receiptImageUrl: `tenants/${data.tenantB.id}/receipts/new.pdf`,
        paymentMethod: "VODAFONE_CASH",
        idempotencyKey: "shared-key-123",
      });

    assert.equal(res.status, 201, "Tenant B must not be short-circuited by tenant A's idempotency key");

    const tenantBDuplicate = await prisma.paymentReceipt.findFirst({
      where: { tenantId: data.tenantB.id, idempotencyKey: "shared-key-123" },
    });
    assert.ok(tenantBDuplicate, "Tenant B's own receipt should be created");
  });

  it("REGRESSION: email OTPs are stored hashed, never in plaintext", async () => {
    await resetDatabase();
    const data = await seedTestData();

    const res = await createAgent()
      .post("/api/v1/auth/resend-verification")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ email: data.tenantAdminA.email });
    assert.equal(res.status, 200);

    const stored = await prisma.user.findUnique({
      where: { id: data.tenantAdminA.id },
      select: { emailVerifyCode: true },
    });
    assert.ok(stored?.emailVerifyCode, "a verification code should have been generated");
    assert.match(stored!.emailVerifyCode!, /^[a-f0-9]{64}$/, "code must be stored as a sha256 hash");
  });

  it("REGRESSION: resend-verification cannot clear the OTP lockout", async () => {
    await resetDatabase();
    const data = await seedTestData();

    await prisma.user.update({
      where: { id: data.tenantAdminA.id },
      data: {
        emailVerifyLockedUntil: new Date(Date.now() + 10 * 60 * 1000),
        emailVerifyAttempts: 5,
      },
    });

    const res = await createAgent()
      .post("/api/v1/auth/resend-verification")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ email: data.tenantAdminA.email });
    assert.equal(res.status, 429, "locked accounts must not receive a new code");

    const after = await prisma.user.findUnique({
      where: { id: data.tenantAdminA.id },
      select: { emailVerifyLockedUntil: true, emailVerifyAttempts: true },
    });
    assert.equal(after?.emailVerifyAttempts, 5, "attempt counter must be preserved");
    assert.ok(after?.emailVerifyLockedUntil, "lockout must be preserved");
  });

  it("REGRESSION: verify-email does not reveal whether an email exists", async () => {
    await resetDatabase();

    const res = await createAgent()
      .post("/api/v1/auth/verify-email")
      .send({ email: "nobody@example.com", code: "123456" });

    assert.equal(res.status, 400);
    assert.equal(res.body.error, "الكود غير صحيح أو منتهي الصلاحية. اطلب كوداً جديداً.");
  });
});