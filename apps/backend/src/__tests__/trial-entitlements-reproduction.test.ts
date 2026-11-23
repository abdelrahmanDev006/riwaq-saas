import assert from "node:assert/strict";
import { it } from "node:test";
import type { Request } from "express";
import { createAgent, login, prisma, seedTestData } from "./setup";
import { resolveGoogleUser } from "../controllers/google.controller";

const DAY = 86_400_000;

async function setupTrial() {
  const data = await seedTestData();
  const tenantId = data.tenantA.id;
  await prisma.tenant.update({ where: { id: tenantId }, data: { plan: "FREE" } });
  await prisma.tenantSubscription.create({
    data: { tenantId, plan: "FREE", status: "TRIAL", trialEndsAt: new Date(Date.now() + DAY) },
  });
  return data;
}

for (const method of ["email", "google"] as const) {
  it(`registers the 51st active student during a FREE trial via ${method}, then closes new registration`, async () => {
    const data = await setupTrial();
    const { id: tenantId, subdomain } = data.tenantA;
    await prisma.user.createMany({
      data: Array.from({ length: 50 }, (_, i) => ({
        tenantId, role: "STUDENT", firstName: "Fixture", lastName: "Student",
        email: `student-${i}@fixture.test`, deletedAt: i === 49 ? new Date() : null,
      })),
    });
    const register = async (suffix: string) => {
      const email = `${method}-${suffix}@fixture.test`;
      if (method === "google") {
        const result = await resolveGoogleUser(
          { email, googleId: `fixture-${suffix}` }, { headers: {} } as Request, { tenantSubdomain: subdomain },
        );
        return result.ok ? 201 : "status" in result ? result.status : null;
      }
      const response = await createAgent().post("/api/v1/auth/register").set("x-tenant-subdomain", subdomain).send({
        email, password: "TrialFixturePassword123!", firstName: "Fixture", lastName: "Student",
      });
      return response.status;
    };

    assert.equal(await prisma.user.count({ where: { tenantId, role: "STUDENT", deletedAt: null } }), 50);
    assert.equal(await register("during"), 201);
    await prisma.tenantSubscription.update({ where: { tenantId }, data: { trialEndsAt: new Date(Date.now() - 1_000) } });
    assert.equal(await register("expired"), 403);
  });
}

it("excludes deleted students from the active FREE cap for Google registration", async () => {
  const data = await setupTrial();
  const { id: tenantId, subdomain } = data.tenantA;
  await prisma.tenantSubscription.update({
    where: { tenantId }, data: { status: "ACTIVE", trialEndsAt: null, currentPeriodEnd: null },
  });
  await prisma.user.createMany({
    data: Array.from({ length: 49 }, (_, i) => ({
      tenantId, role: "STUDENT", firstName: "Fixture", lastName: "Student",
      email: `free-${i}@fixture.test`, deletedAt: i === 48 ? new Date() : null,
    })),
  });
  const register = (i: number) => resolveGoogleUser(
    { email: `google-free-${i}@fixture.test`, googleId: `free-${i}` },
    { headers: {} } as Request, { tenantSubdomain: subdomain },
  );
  assert.equal((await register(1)).ok, true);
  const capped = await register(2);
  assert.equal(capped.ok, false);
  if (!capped.ok && "status" in capped) assert.equal(capped.status, 403);
});

it("allows trial quizzes and coupons, then keeps purchased lessons and quizzes available after expiry", async () => {
  const data = await setupTrial();
  const { id: tenantId, subdomain } = data.tenantA;
  const staff = createAgent();
  await login(staff, data.tenantAdminA.email, data.tenantAdminA.password, subdomain);
  const quizPath = `/api/v1/lessons/${data.lessonA.id}/quiz`;
  const quiz = { title: "Trial quiz", questions: [{ questionText: "Explain", type: "ESSAY" }] };
  const makeQuiz = () => staff.post(quizPath).set("x-tenant-subdomain", subdomain).send(quiz);
  const makeCoupon = (code: string) => staff.post("/api/v1/coupons").set("x-tenant-subdomain", subdomain)
    .send({ code, discountType: "PERCENTAGE", discountValue: 10 });

  const saved = await makeQuiz();
  assert.equal(saved.status, 200, JSON.stringify(saved.body));
  const coupon = await makeCoupon("TRIALSAVE");
  assert.equal(coupon.status, 201, JSON.stringify(coupon.body));
  await prisma.enrollment.create({
    data: { tenantId, studentId: data.studentA.id, courseId: data.courseA.id, status: "ACTIVE" },
  });
  await prisma.lesson.update({
    where: { id: data.lessonA.id }, data: { videoUrl: `tenants/${tenantId}/courses/trial-fixture.mp4` },
  });
  await prisma.tenantSubscription.update({ where: { tenantId }, data: { trialEndsAt: new Date(Date.now() - DAY) } });
  assert.equal((await makeQuiz()).status, 403);
  assert.equal((await makeCoupon("TRIALOVER")).status, 403);

  const student = createAgent();
  await login(student, data.studentA.email, data.studentA.password, subdomain);
  const view = await student.get(quizPath).set("x-tenant-subdomain", subdomain);
  assert.equal(view.status, 200);
  assert.equal(view.body.quiz.id, saved.body.quiz.id);
  assert.equal((await student.get(`/api/v1/lessons/${data.lessonA.id}/stream-url`).set("x-tenant-subdomain", subdomain)).status, 200);
});
