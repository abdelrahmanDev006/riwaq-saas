import { prisma, type Prisma } from "@riwaq/database";

/** Paid access is granted by a full-course, module-level, or legacy lesson entitlement. */
export async function hasLessonAccess(studentId: string, lessonId: string, tenantId: string): Promise<boolean> {
  const lesson = await prisma.lesson.findFirst({
    where: { id: lessonId, tenantId, deletedAt: null, module: { tenantId, course: { tenantId } } },
    select: { moduleId: true, module: { select: { courseId: true, deletedAt: true } } },
  });
  if (!lesson?.module) return false;

  const archivedAt = lesson.module.deletedAt;
  const [course, module, legacyLesson] = await Promise.all([
    prisma.enrollment.findFirst({
      where: {
        studentId, courseId: lesson.module.courseId, tenantId, status: "ACTIVE",
        ...(archivedAt ? { createdAt: { lte: archivedAt } } : {}),
      },
      select: { id: true },
    }),
    prisma.moduleEnrollment.findFirst({
      where: { studentId, moduleId: lesson.moduleId, tenantId, status: "ACTIVE" },
      select: { id: true },
    }),
    prisma.lessonEnrollment.findFirst({
      where: { studentId, lessonId, tenantId, status: "ACTIVE" },
      select: { id: true },
    }),
  ]);
  return Boolean(course || module || legacyLesson);
}

export async function getCourseEntitlements(studentId: string, courseId: string, tenantId: string) {
  const active = { studentId, tenantId, status: "ACTIVE" as const };
  const [course, modules, lessons] = await Promise.all([
    prisma.enrollment.findFirst({ where: { ...active, courseId }, select: { createdAt: true } }),
    prisma.moduleEnrollment.findMany({
      where: { ...active, module: { courseId, tenantId } },
      select: { moduleId: true },
    }),
    prisma.lessonEnrollment.findMany({
      where: { ...active, lesson: { tenantId, deletedAt: null, module: { courseId, tenantId } } },
      select: { lessonId: true, lesson: { select: { moduleId: true } } },
    }),
  ]);
  return {
    courseEnrolledAt: course?.createdAt ?? null,
    moduleIds: modules.map((row) => row.moduleId),
    lessonIds: lessons.map((row) => row.lessonId),
    lessonModuleIds: lessons.map((row) => row.lesson.moduleId),
  };
}


export function visibleCourseModules(
  tenantId: string,
  access: Awaited<ReturnType<typeof getCourseEntitlements>> | null,
): Prisma.ModuleWhereInput {
  const purchasableOrOwned: Prisma.ModuleWhereInput[] = [{ deletedAt: null }];
  if (access) {
    purchasableOrOwned.push({ id: { in: [...access.moduleIds, ...access.lessonModuleIds] } });
    if (access.courseEnrolledAt) purchasableOrOwned.push({ deletedAt: { gte: access.courseEnrolledAt } });
  }
  return { tenantId, OR: purchasableOrOwned };
}
