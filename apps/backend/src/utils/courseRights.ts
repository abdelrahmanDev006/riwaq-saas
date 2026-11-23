import { prisma, Prisma } from "@riwaq/database";
import { Response } from "express";

export async function lockContentTenant(
  tx: Prisma.TransactionClient,
  tenantId: string,
) {
  await tx.$queryRaw`SELECT id FROM "Tenant" WHERE id=${tenantId} FOR UPDATE`;
}
export async function hasProtectedAccess(
  tx: Prisma.TransactionClient,
  tenantId: string,
  courseId: string,
  lessonIds?: string[],
  moduleId?: string,
) {
  const moduleScope = {
    tenantId,
    courseId,
    ...(moduleId ? { id: moduleId } : lessonIds ? { lessons: { some: { id: { in: lessonIds } } } } : {}),
  };
  const [course, lessons, modules, receipts] = await Promise.all([
    tx.enrollment.count({ where: { tenantId, courseId, status: "ACTIVE" } }),
    tx.lessonEnrollment.count({
      where: {
        tenantId,
        status: "ACTIVE",
        lesson: {
          module: { courseId },
          ...(lessonIds ? { id: { in: lessonIds } } : {}),
        },
      },
    }),
    tx.moduleEnrollment.count({ where: { tenantId, status: "ACTIVE", module: moduleScope } }),
    tx.paymentReceipt.count({
      where: {
        tenantId,
        status: { in: ["APPROVED", "PENDING"] },
        OR: [
          { courseId, lessonId: null, moduleId: null },
          { courseId, module: moduleScope },
          {
            lesson: {
              module: { courseId },
              ...(lessonIds ? { id: { in: lessonIds } } : {}),
            },
          },
        ],
      },
    }),
  ]);
  return Boolean(course || lessons || modules || receipts);
}

/** Staff detail policy flags, using three queries regardless of lesson count. */
export async function protectedCourseContent(
  tx: Prisma.TransactionClient,
  tenantId: string,
  courseId: string,
) {
  const [enrollments, receipts, lessons, modules] = await Promise.all([
    tx.enrollment.count({ where: { tenantId, courseId, status: "ACTIVE" } }),
    tx.paymentReceipt.count({
      where: {
        tenantId,
        courseId,
        lessonId: null,
        moduleId: null,
        status: { in: ["APPROVED", "PENDING"] },
      },
    }),
    // Include deleted children: deleteModule checks rights on every child lesson.
    tx.$queryRaw<{ lessonId: string; moduleId: string }[]>(Prisma.sql`
      SELECT l.id AS "lessonId", l."moduleId" FROM "LessonEnrollment" e
      JOIN "Lesson" l ON l.id=e."lessonId" JOIN "Module" m ON m.id=l."moduleId"
      WHERE e."tenantId"=${tenantId} AND e.status='ACTIVE' AND m."courseId"=${courseId}
      UNION
      SELECT l.id AS "lessonId", l."moduleId" FROM "PaymentReceipt" p
      JOIN "Lesson" l ON l.id=p."lessonId" JOIN "Module" m ON m.id=l."moduleId"
      WHERE p."tenantId"=${tenantId} AND p.status IN ('PENDING','APPROVED') AND m."courseId"=${courseId}
    `),
    tx.module.findMany({
      where: {
        tenantId, courseId,
        OR: [
          { moduleEnrollments: { some: { tenantId, status: "ACTIVE" } } },
          { payments: { some: { tenantId, status: { in: ["PENDING", "APPROVED"] } } } },
        ],
      },
      select: { id: true, lessons: { select: { id: true } } },
    }),
  ]);
  const fullCourse = Boolean(enrollments || receipts);
  return {
    fullCourse,
    hasProtectedAccess: fullCourse || lessons.length > 0 || modules.length > 0,
    moduleIds: new Set([...lessons.map(lesson => lesson.moduleId), ...modules.map(module => module.id)]),
    lessonIds: new Set([...lessons.map(lesson => lesson.lessonId), ...modules.flatMap(module => module.lessons.map(lesson => lesson.id))]),
  };
}
export function rightsConflict(res: Response) {
  res.status(409).json({
    code: "CONTENT_HAS_ACTIVE_RIGHTS",
    error:
      "هذا المحتوى مرتبط بحقوق طلاب أو إيصالات قيد المراجعة. يمكنك أرشفة الكورس للحفاظ على وصول الطلاب.",
  });
}
export async function archivedCourseScope(
  tenantId: string,
  courseId: string,
  studentId: string,
) {
  const [course, lessons, moduleLessons] = await Promise.all([
    prisma.enrollment.findFirst({
      where: { tenantId, courseId, studentId, status: "ACTIVE" },
      select: { id: true },
    }),
    prisma.lessonEnrollment.findMany({
      where: {
        tenantId,
        studentId,
        status: "ACTIVE",
        lesson: { deletedAt: null, module: { courseId, deletedAt: null } },
      },
      select: { lessonId: true },
    }),
    prisma.lesson.findMany({
      where: {
        tenantId,
        deletedAt: null,
        module: {
          courseId, tenantId, deletedAt: null,
          moduleEnrollments: { some: { tenantId, studentId, status: "ACTIVE" } },
        },
      },
      select: { id: true },
    }),
  ]);
  return { full: Boolean(course), lessonIds: [...new Set([
    ...lessons.map(lesson => lesson.lessonId), ...moduleLessons.map(lesson => lesson.id),
  ])] };
}

/** Check sale eligibility after acquiring the tenant lock, using a fresh snapshot. */
export async function assertSellingContent(
  tx: Prisma.TransactionClient,
  tenantId: string,
  courseId: string,
  lessonId?: string,
) {
  const course = await tx.course.findFirst({
    where: {
      id: courseId,
      tenantId,
      isPublished: true,
      isArchived: false,
      deletedAt: null,
    },
    select: { id: true },
  });
  const lesson = lessonId
    ? await tx.lesson.findFirst({
        where: {
          id: lessonId,
          tenantId,
          deletedAt: null,
          module: { courseId, tenantId, deletedAt: null },
        },
        select: { id: true },
      })
    : true;
  if (!course || !lesson) throw new Error("COURSE_NOT_SELLING");
}

/** A page of staff courses uses one bounded query for its rights flags. */
export async function protectedCourseIds(
  tx: Prisma.TransactionClient,
  tenantId: string,
  courseIds: string[],
) {
  if (!courseIds.length) return new Set<string>();
  const ids = Prisma.join(courseIds);
  const rows = await tx.$queryRaw<{ courseId: string }[]>(Prisma.sql`
    SELECT e."courseId" FROM "Enrollment" e
    WHERE e."tenantId"=${tenantId} AND e.status='ACTIVE' AND e."courseId" IN (${ids})
    UNION
    SELECT m."courseId" FROM "LessonEnrollment" e
    JOIN "Lesson" l ON l.id=e."lessonId" JOIN "Module" m ON m.id=l."moduleId"
    WHERE e."tenantId"=${tenantId} AND e.status='ACTIVE' AND m."courseId" IN (${ids})
    UNION
    SELECT m."courseId" FROM "ModuleEnrollment" e
    JOIN "Module" m ON m.id=e."moduleId"
    WHERE e."tenantId"=${tenantId} AND e.status='ACTIVE' AND m."courseId" IN (${ids})
    UNION
    SELECT (CASE WHEN p."lessonId" IS NULL THEN p."courseId" ELSE m."courseId" END) AS "courseId" FROM "PaymentReceipt" p
    LEFT JOIN "Lesson" l ON l.id=p."lessonId" LEFT JOIN "Module" m ON m.id=l."moduleId"
    WHERE p."tenantId"=${tenantId} AND p.status IN ('PENDING','APPROVED')
      AND (CASE WHEN p."lessonId" IS NULL THEN p."courseId" ELSE m."courseId" END) IN (${ids})
  `);
  return new Set(rows.map((row) => row.courseId));
}
