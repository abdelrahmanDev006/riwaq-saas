import "./env";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { prisma, resetDatabase, seedTestData, createAgent, login } from "./setup";

const describeLearning = describe;

describeLearning("Learning Domain Hardening", () => {
  it("REGRESSION: student quiz endpoint never exposes the essay answer key", async () => {
    await resetDatabase();
    const seed = await seedTestData();

    await prisma.quiz.create({
      data: {
        lessonId: seed.lessonA.id,
        tenantId: seed.tenantA.id,
        title: "Essay Quiz",
        questions: {
          create: [
            {
              questionText: "اشرح مفهوم العزل",
              type: "ESSAY",
              points: 5,
              sampleAnswer: "الإجابة-النموذجية-السرية-123",
            },
          ],
        },
      },
    });

    await prisma.enrollment.create({
      data: {
        studentId: seed.studentA.id,
        courseId: seed.courseA.id,
        tenantId: seed.tenantA.id,
        status: "ACTIVE",
      },
    });

    const studentAgent = createAgent();
    await login(studentAgent, seed.studentA.email, seed.studentA.password, seed.tenantA.subdomain);

    const res = await studentAgent
      .get(`/api/v1/lessons/${seed.lessonA.id}/quiz`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain);

    assert.equal(res.status, 200);
    assert.equal(res.body.quiz.questions[0].sampleAnswer, undefined);
    assert.ok(
      !JSON.stringify(res.body).includes("الإجابة-النموذجية-السرية-123"),
      "the answer key must never reach the student client"
    );
  });

  it("REGRESSION: student cannot open a quiz for a course they are not enrolled in", async () => {
    await resetDatabase();
    const seed = await seedTestData();

    await prisma.quiz.create({
      data: {
        lessonId: seed.lessonA.id,
        tenantId: seed.tenantA.id,
        title: "Paid Quiz",
        questions: {
          create: [{ questionText: "سؤال", type: "MCQ", points: 1, options: { create: [{ optionText: "أ", isCorrect: true }, { optionText: "ب" }] } }],
        },
      },
    });

    const studentAgent = createAgent();
    await login(studentAgent, seed.studentA.email, seed.studentA.password, seed.tenantA.subdomain);

    const res = await studentAgent
      .get(`/api/v1/lessons/${seed.lessonA.id}/quiz`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain);

    assert.equal(res.status, 403);
  });

  it("REGRESSION: deleting a course soft-deletes it and preserves learning history", async () => {
    await resetDatabase();
    const seed = await seedTestData();

    await prisma.lesson.update({
      where: { id: seed.lessonA.id },
      data: { videoUrl: `tenants/${seed.tenantA.id}/courses/${seed.courseA.id}/lessons/video.mp4` },
    });

    await prisma.enrollment.create({
      data: {
        studentId: seed.studentA.id,
        courseId: seed.courseA.id,
        tenantId: seed.tenantA.id,
        status: "ACTIVE",
      },
    });

    const studentAgent = createAgent();
    await login(studentAgent, seed.studentA.email, seed.studentA.password, seed.tenantA.subdomain);

    // Streaming works before deletion.
    const beforeStream = await studentAgent
      .get(`/api/v1/lessons/${seed.lessonA.id}/stream-url`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain);
    assert.equal(beforeStream.status, 200);

    const adminAgent = createAgent();
    await login(adminAgent, seed.tenantAdminA.email, seed.tenantAdminA.password, seed.tenantA.subdomain);
    const deleteRes = await adminAgent
      .delete(`/api/v1/courses/${seed.courseA.id}`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain);
    assert.equal(deleteRes.status, 200);

    const softDeleted = await prisma.course.findUnique({ where: { id: seed.courseA.id } });
    assert.ok(softDeleted?.deletedAt, "course must be soft-deleted, not removed");
    assert.equal(softDeleted?.isPublished, false);

    // Learning/financial history survives.
    const enrollment = await prisma.enrollment.findFirst({
      where: { studentId: seed.studentA.id, courseId: seed.courseA.id },
    });
    assert.ok(enrollment, "enrollment history must be preserved");

    // Students no longer see or stream the deleted course.
    const listRes = await studentAgent
      .get("/api/v1/courses")
      .set("x-tenant-subdomain", seed.tenantA.subdomain);
    assert.equal(listRes.status, 200);
    assert.ok(!listRes.body.courses.some((c: { id: string }) => c.id === seed.courseA.id));

    const afterStream = await studentAgent
      .get(`/api/v1/lessons/${seed.lessonA.id}/stream-url`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain);
    assert.equal(afterStream.status, 404);
  });

  it("REGRESSION: analytics demand the view_students permission", async () => {
    await resetDatabase();
    const seed = await seedTestData();

    await prisma.user.update({
      where: { id: seed.instructorA.id },
      data: { permissions: [] },
    });

    const instructorAgent = createAgent();
    await login(instructorAgent, seed.instructorA.email, seed.instructorA.password, seed.tenantA.subdomain);

    const res = await instructorAgent
      .get("/api/v1/tenant/analytics")
      .set("x-tenant-subdomain", seed.tenantA.subdomain);

    assert.equal(res.status, 403, "instructor without view_students must not read analytics");
  });

  it("REGRESSION: after a plan downgrade YouTube lessons stop streaming", async () => {
    await resetDatabase();
    const seed = await seedTestData();

    await prisma.tenant.update({ where: { id: seed.tenantA.id }, data: { plan: "PRO" } });
    await prisma.lesson.update({
      where: { id: seed.lessonA.id },
      data: { videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ", isFreePreview: true },
    });

    // Downgrade the academy.
    await prisma.tenant.update({ where: { id: seed.tenantA.id }, data: { plan: "BASIC" } });

    const studentAgent = createAgent();
    await login(studentAgent, seed.studentA.email, seed.studentA.password, seed.tenantA.subdomain);

    const res = await studentAgent
      .get(`/api/v1/lessons/${seed.lessonA.id}/stream-url`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain);

    assert.equal(res.status, 403);
  });

  it("REGRESSION: watch endpoint automatically marks lesson completed when threshold >= 90% is reached", async () => {
    await resetDatabase();
    const seed = await seedTestData();

    await prisma.enrollment.create({
      data: {
        studentId: seed.studentA.id,
        courseId: seed.courseA.id,
        tenantId: seed.tenantA.id,
        status: "ACTIVE",
      },
    });

    const studentAgent = createAgent();
    await login(studentAgent, seed.studentA.email, seed.studentA.password, seed.tenantA.subdomain);

    // Watch progress with duration=100 and watchedSeconds=50 (50%, not completed)
    const midRes = await studentAgent
      .post(`/api/v1/progress/lessons/${seed.lessonA.id}/watch`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain)
      .send({ watchedSeconds: 50, duration: 100 });
    assert.equal(midRes.status, 200);
    assert.equal(midRes.body.progress.completed, false);

    // Watch progress reaching 92% (threshold met)
    const completeRes = await studentAgent
      .post(`/api/v1/progress/lessons/${seed.lessonA.id}/watch`)
      .set("x-tenant-subdomain", seed.tenantA.subdomain)
      .send({ watchedSeconds: 92, duration: 100 });
    assert.equal(completeRes.status, 200);
    assert.equal(completeRes.body.progress.completed, true);
    assert.ok(completeRes.body.progress.completedAt);

    // Verify persisted in DB
    const dbRecord = await prisma.lessonProgress.findUnique({
      where: { studentId_lessonId: { studentId: seed.studentA.id, lessonId: seed.lessonA.id } },
    });
    assert.equal(dbRecord?.completed, true);
    assert.ok(dbRecord?.completedAt);
  });
});
