import { prisma } from "@riwaq/database";

/** Paid access is granted by a full-course, module-level, or legacy lesson entitlement. */
export async function hasLessonAccess(studentId: string, lessonId: string, tenantId: string): Promise<boolean> {
  const lesson = await prisma.lesson.findFirst({
    where: {
      id: lessonId, tenantId, deletedAt: null,
      module: { tenantId, deletedAt: null, course: { tenantId, deletedAt: null } },
    },
    select: { moduleId: true, module: { select: { courseId: true } } },
  });
  if (!lesson?.module) return false;

  const [course, module, legacyLesson] = await Promise.all([
    prisma.enrollment.findFirst({
      where: { studentId, courseId: lesson.module.courseId, tenantId, status: "ACTIVE" },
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
