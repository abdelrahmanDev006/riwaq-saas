import "./env";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createAgent, login, prisma, seedTestData } from "./setup";

test("PRO sees an aggregate of active full-course students, without gaining detailed analytics", async () => {
  const seed = await seedTestData();
  const tenantId = seed.tenantA.id;
  const courseId = seed.courseA.id;
  const partialStudent = await prisma.user.create({
    data: { tenantId, email: "partial@tenant-a.test", firstName: "Partial", lastName: "Student" },
  });
  const removedLesson = await prisma.lesson.create({
    data: { tenantId, moduleId: seed.moduleA.id, title: "Removed", deletedAt: new Date() },
  });
  const secondLesson = await prisma.lesson.create({
    data: { tenantId, moduleId: seed.moduleA.id, title: "Second" },
  });
  await prisma.enrollment.createMany({ data: [
    { tenantId, courseId, studentId: seed.studentA.id },
    { tenantId, courseId, studentId: partialStudent.id },
  ], skipDuplicates: true });
  await prisma.lessonProgress.createMany({ data: [
    { tenantId, lessonId: seed.lessonA.id, studentId: seed.studentA.id, completed: true },
    { tenantId, lessonId: secondLesson.id, studentId: seed.studentA.id, completed: true },
    { tenantId, lessonId: seed.lessonA.id, studentId: partialStudent.id, watchedSeconds: 20 },
    { tenantId, lessonId: removedLesson.id, studentId: partialStudent.id, completed: true },
    { tenantId, lessonId: seed.lessonA.id, studentId: seed.studentB.id, completed: true },
  ] });

  const admin = createAgent();
  await login(admin, seed.tenantAdminA.email, seed.tenantAdminA.password, seed.tenantA.subdomain);
  const get = (id: string, suffix = "progress-summary") => admin
    .get(`/api/v1/tenant/courses/${id}/${suffix}`)
    .set("x-tenant-subdomain", seed.tenantA.subdomain);

  const pro = await get(courseId);
  assert.equal(pro.status, 200);
  assert.deepEqual(pro.body, { startedStudents: 2, completedStudents: 1, hasDetailedAnalytics: false });
  assert.equal((await get(courseId, "analytics")).status, 403);
  assert.equal((await get(seed.courseB.id)).status, 404);

  await prisma.enrollment.updateMany({
    where: { tenantId, courseId, studentId: partialStudent.id },
    data: { status: "SUSPENDED" },
  });
  assert.equal((await get(courseId)).body.startedStudents, 1);

  const instructor = createAgent();
  await prisma.user.update({ where: { id: seed.instructorA.id }, data: { permissions: ["manage_courses"] } });
  await login(instructor, seed.instructorA.email, seed.instructorA.password, seed.tenantA.subdomain);
  assert.equal((await instructor.get(`/api/v1/tenant/courses/${courseId}/progress-summary`)
    .set("x-tenant-subdomain", seed.tenantA.subdomain)).status, 403);

  await prisma.tenant.update({ where: { id: tenantId }, data: { plan: "BASIC" } });
  const basic = await get(courseId);
  assert.equal(basic.status, 403);
  assert.equal(basic.body.requiredPlan, "PRO");

  await prisma.tenant.update({ where: { id: tenantId }, data: { plan: "ULTRA" } });
  assert.equal((await get(courseId)).body.hasDetailedAnalytics, true);

  await prisma.tenant.update({ where: { id: tenantId }, data: { plan: "FREE" } });
  const subscription = await prisma.tenantSubscription.upsert({
    where: { tenantId },
    create: { tenantId, status: "TRIAL", trialEndsAt: new Date(Date.now() + 3_600_000) },
    update: { status: "TRIAL", trialEndsAt: new Date(Date.now() + 3_600_000) },
  });
  assert.equal((await get(courseId)).body.hasDetailedAnalytics, true);

  await prisma.tenantSubscription.update({
    where: { id: subscription.id },
    data: { trialEndsAt: new Date(0) },
  });
  assert.equal((await get(courseId)).status, 403);
});
