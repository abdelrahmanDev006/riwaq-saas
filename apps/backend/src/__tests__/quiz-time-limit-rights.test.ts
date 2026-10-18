import "./env";
import assert from "node:assert/strict";
import { it } from "node:test";
import { createAgent, login, prisma, seedTestData } from "./setup";

for (const right of ["course", "lesson", "pending-receipt"] as const) {
  it(`lets staff change only the timer on a protected quiz (${right})`, async () => {
    const s = await seedTestData();
    if (right === "course") {
      await prisma.enrollment.create({
        data: { tenantId: s.tenantA.id, courseId: s.courseA.id, studentId: s.studentA.id },
      });
    } else if (right === "lesson") {
      await prisma.lessonEnrollment.create({
        data: { tenantId: s.tenantA.id, lessonId: s.lessonA.id, studentId: s.studentA.id },
      });
    } else {
      await prisma.paymentReceipt.create({
        data: {
          tenantId: s.tenantA.id,
          studentId: s.studentA.id,
          courseId: s.courseA.id,
          lessonId: s.lessonA.id,
          amount: 100,
          receiptImageUrl: "test/quiz-time-receipt.png",
          status: "PENDING",
        },
      });
    }

    const quiz = await prisma.quiz.create({
      data: {
        tenantId: s.tenantA.id,
        lessonId: s.lessonA.id,
        title: "Existing quiz",
        passingScore: 65,
        timeLimitMinutes: 15,
        questions: {
          create: {
            questionText: "Original question",
            points: 3,
            type: "MCQ",
            options: {
              create: [
                { optionText: "Correct", isCorrect: true },
                { optionText: "Incorrect", isCorrect: false },
              ],
            },
          },
        },
      },
      include: { questions: { include: { options: true } } },
    });
    const question = quiz.questions[0];
    await prisma.quizResult.create({
      data: {
        tenantId: s.tenantA.id,
        studentId: s.studentA.id,
        quizId: quiz.id,
        score: 100,
        passed: true,
        totalPoints: 3,
        earnedPoints: 3,
        answers: { [question.id]: question.options[0].id },
      },
    });

    const staff = createAgent();
    await login(staff, s.tenantAdminA.email, s.tenantAdminA.password, s.tenantA.subdomain);
    const changed = await staff
      .patch(`/api/v1/lessons/${s.lessonA.id}/quiz/time-limit`)
      .set("x-tenant-subdomain", s.tenantA.subdomain)
      .send({ timeLimitMinutes: 45 });

    assert.equal(changed.status, 200);
    assert.equal(changed.body.quiz.timeLimitMinutes, 45);

    const afterTimer = await prisma.quiz.findUniqueOrThrow({
      where: { id: quiz.id },
      include: { questions: { include: { options: true } }, results: true },
    });
    assert.equal(afterTimer.title, "Existing quiz");
    assert.equal(afterTimer.passingScore, 65);
    assert.equal(afterTimer.questions.length, 1);
    assert.equal(afterTimer.questions[0].id, question.id);
    assert.equal(afterTimer.questions[0].questionText, "Original question");
    assert.deepEqual(
      afterTimer.questions[0].options.map(({ id, optionText, isCorrect }) => ({ id, optionText, isCorrect })),
      question.options.map(({ id, optionText, isCorrect }) => ({ id, optionText, isCorrect })),
    );
    assert.equal(afterTimer.results.length, 1);
    assert.equal(afterTimer.results[0].score, 100);

    const structuralEdit = await staff
      .post(`/api/v1/lessons/${s.lessonA.id}/quiz`)
      .set("x-tenant-subdomain", s.tenantA.subdomain)
      .send({
        title: "Existing quiz",
        passingScore: 65,
        timeLimitMinutes: 45,
        questions: [{
          id: question.id,
          questionText: "Changed question",
          type: "MCQ",
          points: 3,
          options: question.options.map(({ id, optionText, isCorrect }) => ({ id, optionText, isCorrect })),
        }],
      });
    assert.equal(structuralEdit.status, 409);
    assert.equal(structuralEdit.body.code, "CONTENT_HAS_ACTIVE_RIGHTS");

    const deletion = await staff
      .delete(`/api/v1/lessons/${s.lessonA.id}/quiz`)
      .set("x-tenant-subdomain", s.tenantA.subdomain);
    assert.equal(deletion.status, 409);
    assert.equal(deletion.body.code, "CONTENT_HAS_ACTIVE_RIGHTS");
  });
}
