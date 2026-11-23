import "./env";
import assert from "node:assert/strict";
import { it } from "node:test";
import { prisma, seedTestData, createAgent, login } from "./setup";

for (const kind of ["lesson-grant", "lesson-pending", "lesson-approved", "course-grant", "course-pending", "course-approved", "deleted-child", "inactive", "foreign-tenant"] as const) {
  it(`staff content flags follow exact protection scope: ${kind}`, async () => {
    const s = await seedTestData();
    const siblingModule = await prisma.module.create({
      data: { tenantId: s.tenantA.id, courseId: s.courseA.id, title: "Sibling module", order: 1 },
    });
    const sameModuleLesson = await prisma.lesson.create({
      data: { tenantId: s.tenantA.id, moduleId: s.moduleA.id, title: "Unbought sibling", order: 1 },
    });
    const siblingLesson = await prisma.lesson.create({
      data: { tenantId: s.tenantA.id, moduleId: siblingModule.id, title: "Other module lesson", order: 0 },
    });
    const full = kind.startsWith("course-");
    const protectedLesson = kind !== "inactive" && kind !== "foreign-tenant";
    if (kind.endsWith("grant") || kind === "deleted-child" || kind === "inactive") {
      if (full) {
        await prisma.enrollment.create({ data: { tenantId: s.tenantA.id, courseId: s.courseA.id, studentId: s.studentA.id } });
      } else {
        await prisma.lessonEnrollment.create({ data: { tenantId: s.tenantA.id, lessonId: s.lessonA.id, studentId: s.studentA.id, status: kind === "inactive" ? "CANCELLED" : "ACTIVE" } });
      }
    } else {
      await prisma.paymentReceipt.create({ data: {
        tenantId: kind === "foreign-tenant" ? s.tenantB.id : s.tenantA.id,
        studentId: kind === "foreign-tenant" ? s.studentB.id : s.studentA.id,
        courseId: s.courseA.id,
        lessonId: full ? null : s.lessonA.id,
        amount: 100, receiptImageUrl: "test/receipt.png",
        status: kind.endsWith("approved") ? "APPROVED" : "PENDING",
      } });
    }
    if (kind === "deleted-child") {
      await prisma.lesson.update({ where: { id: s.lessonA.id }, data: { deletedAt: new Date() } });
    }
    const staff = createAgent();
    await login(staff, s.tenantAdminA.email, s.tenantAdminA.password, s.tenantA.subdomain);
    const detail = await staff.get(`/api/v1/courses/${s.courseA.id}`).set("x-tenant-subdomain", s.tenantA.subdomain);
    assert.equal(detail.status, 200);
    const course = detail.body.course;
    assert.equal(course.hasProtectedAccess, protectedLesson);
    const boughtModule = course.modules.find((m: any) => m.id === s.moduleA.id);
    const otherModule = course.modules.find((m: any) => m.id === siblingModule.id);
    assert.equal(boughtModule.hasProtectedAccess, protectedLesson);
    assert.equal(otherModule.hasProtectedAccess, full);
    assert.equal(boughtModule.lessons.find((l: any) => l.id === sameModuleLesson.id).hasProtectedAccess, full);
    assert.equal(otherModule.lessons.find((l: any) => l.id === siblingLesson.id).hasProtectedAccess, full);
    if (kind === "deleted-child") {
      assert.equal(boughtModule.lessons.some((l: any) => l.id === s.lessonA.id), false);
      const deletion = await staff.delete(`/api/v1/courses/modules/${s.moduleA.id}`).set("x-tenant-subdomain", s.tenantA.subdomain);
      assert.equal(deletion.status, 409);
    } else {
      assert.equal(boughtModule.lessons.find((l: any) => l.id === s.lessonA.id).hasProtectedAccess, protectedLesson);
    }
    if (kind === "lesson-grant") {
      const protectedDeletion = await staff.delete(`/api/v1/courses/modules/lessons/${s.lessonA.id}`).set("x-tenant-subdomain", s.tenantA.subdomain);
      assert.equal(protectedDeletion.status, 409);
      const siblingDeletion = await staff.delete(`/api/v1/courses/modules/lessons/${sameModuleLesson.id}`).set("x-tenant-subdomain", s.tenantA.subdomain);
      assert.equal(siblingDeletion.status, 200);
      const moduleDeletion = await staff.delete(`/api/v1/courses/modules/${siblingModule.id}`).set("x-tenant-subdomain", s.tenantA.subdomain);
      assert.equal(moduleDeletion.status, 200);
    }
    const student = createAgent();
    await login(student, s.studentA.email, s.studentA.password, s.tenantA.subdomain);
    const publicDetail = await student.get(`/api/v1/courses/${s.courseA.id}`).set("x-tenant-subdomain", s.tenantA.subdomain);
    assert.equal(publicDetail.status, 200);
    assert.equal("hasProtectedAccess" in publicDetail.body.course, false);
    for (const module of publicDetail.body.course.modules) {
      assert.equal("hasProtectedAccess" in module, false);
      for (const lesson of module.lessons) assert.equal("hasProtectedAccess" in lesson, false);
    }
    const foreign = await staff.get(`/api/v1/courses/${s.courseB.id}`).set("x-tenant-subdomain", s.tenantA.subdomain);
    assert.equal(foreign.status, 404);
  });
}

for (const scope of ["lesson-grant", "course-grant", "lesson-pending", "course-pending"] as const) {
  for (const child of ["module", "lesson"] as const) {
    it(`creation returns precise ${child} rights for ${scope}`, async () => {
      const s = await seedTestData();
      const fullCourse = scope.startsWith("course-");
      if (scope.endsWith("pending")) {
        await prisma.paymentReceipt.create({
          data: {
            tenantId: s.tenantA.id,
            studentId: s.studentA.id,
            courseId: s.courseA.id,
            lessonId: fullCourse ? null : s.lessonA.id,
            amount: 100,
            receiptImageUrl: "test/creation-receipt.png",
            status: "PENDING",
          },
        });
      } else if (fullCourse) {
        await prisma.enrollment.create({
          data: { tenantId: s.tenantA.id, courseId: s.courseA.id, studentId: s.studentA.id },
        });
      } else {
        await prisma.lessonEnrollment.create({
          data: { tenantId: s.tenantA.id, lessonId: s.lessonA.id, studentId: s.studentA.id },
        });
      }
      const staff = createAgent();
      await login(staff, s.tenantAdminA.email, s.tenantAdminA.password, s.tenantA.subdomain);
      const creationPath = child === "module"
        ? `/api/v1/courses/${s.courseA.id}/modules`
        : `/api/v1/courses/modules/${s.moduleA.id}/lessons`;
      const created = await staff.post(creationPath)
        .set("x-tenant-subdomain", s.tenantA.subdomain)
        .send({ title: "New unbought content", order: 1 });
      assert.equal(created.status, 201);
      assert.equal(created.body[child].hasProtectedAccess, fullCourse);
      const childId = created.body[child].id;
      const deletionPath = child === "module"
        ? `/api/v1/courses/modules/${childId}`
        : `/api/v1/courses/modules/lessons/${childId}`;
      const deleted = await staff.delete(deletionPath)
        .set("x-tenant-subdomain", s.tenantA.subdomain);
      assert.equal(deleted.status, fullCourse ? 409 : 200);
      if (fullCourse) assert.equal(deleted.body.code, "CONTENT_HAS_ACTIVE_RIGHTS");
    });
  }
}
