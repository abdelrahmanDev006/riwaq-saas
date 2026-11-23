import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcrypt";
import { activateTenantPlan, createAgent, resetDatabase, seedTestData, login, SeedResult, TestAgent, prisma } from "./setup";

const QUIZ_GATE_MESSAGE =
  "ميزة الاختبارات التفاعلية غير متاحة في باقتك الحالية. قم بالترقية إلى الباقة الاحترافية على الأقل لتفعيلها.";
const FREE_PASSWORD = "SecurePassword123!";

const createFreeTenantWithQuiz = async () => {
  const passwordHash = await bcrypt.hash(FREE_PASSWORD, 10);

  const tenant = await prisma.tenant.create({
    data: { name: "Tenant Free", subdomain: "tenant-free", status: "ACTIVE", plan: "FREE" },
  });

  await activateTenantPlan(tenant.id);

  const admin = await prisma.user.create({
    data: {
      email: "admin@tenant-free.test",
      passwordHash,
      firstName: "Admin",
      lastName: "Free",
      role: "TENANT_ADMIN",
      tenantId: tenant.id,
    },
  });

  const student = await prisma.user.create({
    data: {
      email: "student@tenant-free.test",
      passwordHash,
      firstName: "Student",
      lastName: "Free",
      role: "STUDENT",
      tenantId: tenant.id,
    },
  });

  const course = await prisma.course.create({
    data: { title: "Free Tenant Course", description: "desc", price: 0, isPublished: true, tenantId: tenant.id },
  });

  const module = await prisma.module.create({
    data: { title: "Module", order: 0, courseId: course.id, tenantId: tenant.id },
  });

  const lesson = await prisma.lesson.create({
    data: {
      title: "Lesson",
      description: "desc",
      videoUrl: null,
      isFreePreview: false,
      order: 0,
      moduleId: module.id,
      tenantId: tenant.id,
    },
  });

  // Create the quiz directly so the tenant is in a "has quizzes but was
  // downgraded / bypassed" state — creation gates stay closed, learning survives.
  const quiz = await prisma.quiz.create({
    data: {
      title: "Existing Quiz",
      passingScore: 70,
      lessonId: lesson.id,
      tenantId: tenant.id,
      questions: {
        create: [
          {
            questionText: "What is 2+2?",
            type: "MCQ",
            points: 1,
            options: {
              create: [
                { optionText: "4", isCorrect: true },
                { optionText: "5", isCorrect: false },
              ],
            },
          },
          { questionText: "Explain your answer", type: "ESSAY", points: 1, sampleAnswer: "Math" },
        ],
      },
    },
  });

  return { tenant, admin, student, lesson, quiz };
};

describe("Quiz feature plan gates", () => {
  let data: SeedResult;

  beforeEach(async () => {
    await resetDatabase();
    data = await seedTestData();
  });

  describe("FREE plan (quizzes locked)", () => {
    let free: Awaited<ReturnType<typeof createFreeTenantWithQuiz>>;
    let adminAgent: TestAgent;
    let studentAgent: TestAgent;

    beforeEach(async () => {
      free = await createFreeTenantWithQuiz();
      adminAgent = createAgent();
      await login(adminAgent, free.admin.email, FREE_PASSWORD, free.tenant.subdomain);
      studentAgent = createAgent();
      await login(studentAgent, free.student.email, FREE_PASSWORD, free.tenant.subdomain);
    });

    it("blocks creating a quiz", async () => {
      const res = await adminAgent
        .post(`/api/v1/lessons/${free.lesson.id}/quiz`)
        .set("x-tenant-subdomain", free.tenant.subdomain)
        .send({ title: "New Quiz", passingScore: 70, questions: [] });
      assert.equal(res.status, 403);
      assert.equal(res.body.error, QUIZ_GATE_MESSAGE);
    });

    it("blocks deleting a quiz", async () => {
      const res = await adminAgent
        .delete(`/api/v1/lessons/${free.lesson.id}/quiz`)
        .set("x-tenant-subdomain", free.tenant.subdomain);
      assert.equal(res.status, 403);
    });

    it("blocks the teacher from viewing a quiz (admin view)", async () => {
      const res = await adminAgent
        .get(`/api/v1/lessons/${free.lesson.id}/quiz/admin`)
        .set("x-tenant-subdomain", free.tenant.subdomain);
      assert.equal(res.status, 403);
      assert.equal(res.body.error, QUIZ_GATE_MESSAGE);
    });

    it("blocks the teacher from listing quiz submissions", async () => {
      const res = await adminAgent
        .get("/api/v1/lessons/quizzes/submissions")
        .set("x-tenant-subdomain", free.tenant.subdomain);
      assert.equal(res.status, 403);
      assert.equal(res.body.error, QUIZ_GATE_MESSAGE);
    });

    it("blocks the teacher from grading a submission", async () => {
      const res = await adminAgent
        .patch("/api/v1/lessons/quizzes/submissions/does-not-exist/grade")
        .set("x-tenant-subdomain", free.tenant.subdomain)
        .send({ earnedPoints: 2 });
      assert.equal(res.status, 403);
      assert.equal(res.body.error, QUIZ_GATE_MESSAGE);
    });

    it("allows students to view an existing quiz after downgrade", async () => {
      const res = await studentAgent
        .get(`/api/v1/lessons/${free.lesson.id}/quiz`)
        .set("x-tenant-subdomain", free.tenant.subdomain);
      assert.equal(res.status, 200);
    });

    it("allows students to submit an existing quiz after downgrade", async () => {
      const res = await studentAgent
        .post(`/api/v1/lessons/${free.lesson.id}/quiz/submit`)
        .set("x-tenant-subdomain", free.tenant.subdomain)
        .send({ answers: {} });
      assert.equal(res.status, 200);
    });
  });

  describe("PRO plan (quizzes allowed)", () => {
    it("full quiz flow works end-to-end", async () => {
      const adminAgent = createAgent();
      await login(adminAgent, data.tenantAdminA.email, data.tenantAdminA.password, data.tenantA.subdomain);

      const save = await adminAgent
        .post(`/api/v1/lessons/${data.lessonA.id}/quiz`)
        .set("x-tenant-subdomain", data.tenantA.subdomain)
        .send({
          title: "Pro Quiz",
          passingScore: 70,
          questions: [
            {
              questionText: "What is 2+2?",
              type: "MCQ",
              points: 1,
              options: [
                { optionText: "4", isCorrect: true },
                { optionText: "5", isCorrect: false },
              ],
            },
            { questionText: "Explain your answer", type: "ESSAY", points: 1, sampleAnswer: "Detailed geometric proof" },
          ],
        });
      assert.equal(save.status, 200);
      const quiz = save.body.quiz;
      const mcq = quiz.questions.find((q: any) => q.type === "MCQ");
      const essay = quiz.questions.find((q: any) => q.type === "ESSAY");
      const correctOption = mcq.options.find((o: any) => o.isCorrect);

      await prisma.enrollment.create({
        data: {
          studentId: data.studentA.id,
          courseId: data.courseA.id,
          tenantId: data.tenantA.id,
          status: "ACTIVE",
        },
      });

      const studentAgent = createAgent();
      await login(studentAgent, data.studentA.email, data.studentA.password, data.tenantA.subdomain);

      const view = await studentAgent
        .get(`/api/v1/lessons/${data.lessonA.id}/quiz`)
        .set("x-tenant-subdomain", data.tenantA.subdomain);
      assert.equal(view.status, 200);
      assert.equal(view.body.quiz.questions.length, 2);
      assert.equal(view.body.quiz.questions[0].options[0].isCorrect, undefined);

      const submit = await studentAgent
        .post(`/api/v1/lessons/${data.lessonA.id}/quiz/submit`)
        .set("x-tenant-subdomain", data.tenantA.subdomain)
        .send({ answers: { [mcq.id]: correctOption.id, [essay.id]: "Because math" } });
      assert.equal(submit.status, 200);
      assert.equal(submit.body.result.needsGrading, true);

      const submissions = await adminAgent
        .get("/api/v1/lessons/quizzes/submissions")
        .set("x-tenant-subdomain", data.tenantA.subdomain);
      assert.equal(submissions.status, 200);
      assert.equal(submissions.body.submissions.length, 1);

      const submissionId = submissions.body.submissions[0].id;
      const grade = await adminAgent
        .patch(`/api/v1/lessons/quizzes/submissions/${submissionId}/grade`)
        .set("x-tenant-subdomain", data.tenantA.subdomain)
        .send({ earnedPoints: 2 });
      assert.equal(grade.status, 200);
      assert.equal(grade.body.result.score, 100);
      assert.equal(grade.body.result.passed, true);
    });

    it("handles question image attachment, validation, and retrieval", async () => {
      const adminAgent = createAgent();
      await login(adminAgent, data.tenantAdminA.email, data.tenantAdminA.password, data.tenantA.subdomain);

      // Rejects invalid image from another tenant
      const badSave = await adminAgent
        .post(`/api/v1/lessons/${data.lessonA.id}/quiz`)
        .set("x-tenant-subdomain", data.tenantA.subdomain)
        .send({
          title: "Quiz with Foreign Image",
          passingScore: 70,
          questions: [
            {
              questionText: "What is this shape?",
              imageUrl: "tenants/other-tenant-id/quizzes/diagram.png",
              type: "MCQ",
              points: 1,
              options: [
                { optionText: "Triangle", isCorrect: true },
                { optionText: "Square", isCorrect: false },
              ],
            },
          ],
        });
      assert.equal(badSave.status, 400);

      // Saves valid image
      const validKey = `tenants/${data.tenantA.id}/quizzes/diagram.png`;
      const save = await adminAgent
        .post(`/api/v1/lessons/${data.lessonA.id}/quiz`)
        .set("x-tenant-subdomain", data.tenantA.subdomain)
        .send({
          title: "Quiz with Image",
          passingScore: 70,
          questions: [
            {
              questionText: "What is this shape?",
              imageUrl: validKey,
              type: "MCQ",
              points: 1,
              options: [
                { optionText: "Triangle", isCorrect: true },
                { optionText: "Square", isCorrect: false },
              ],
            },
          ],
        });
      assert.equal(save.status, 200);
      assert.equal(save.body.quiz.questions[0].imageUrl, validKey);

      await prisma.enrollment.create({
        data: {
          studentId: data.studentA.id,
          courseId: data.courseA.id,
          tenantId: data.tenantA.id,
          status: "ACTIVE",
        },
      });

      // Student views quiz with imageUrl
      const studentAgent = createAgent();
      await login(studentAgent, data.studentA.email, data.studentA.password, data.tenantA.subdomain);

      const view = await studentAgent
        .get(`/api/v1/lessons/${data.lessonA.id}/quiz`)
        .set("x-tenant-subdomain", data.tenantA.subdomain);
      assert.equal(view.status, 200);
      assert.equal(new URL(view.body.quiz.questions[0].imageUrl).pathname, `/uploads/${validKey}`);
    });
  });
});