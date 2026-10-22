import { archivedCourseScope } from "../utils/courseRights";
import { Request, Response, NextFunction } from "express";
import { prisma } from "@riwaq/database";
import { getParam, getTenantId } from "../utils/request";

/** Apply after tenant resolution and authentication, before learning access checks.
 * Staff may preview their own drafts; public/student requests require publication.
 * Enrollment/preview/price rules remain the responsibility of the existing handlers.
 */
export const requireVisibleLesson = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user) {res.status(401).json({error:"سجل الدخول وأكمل بياناتك لمشاهدة الدرس."});return;}
    const lessonId = getParam(req, "lessonId");
    const tenantId = getTenantId(req);
    const staffPreview =
      req.user?.role === "SUPER_ADMIN" ||
      (req.user?.tenantId === tenantId &&
        (req.user?.role === "TENANT_ADMIN" || req.user?.role === "INSTRUCTOR"));
    const lesson =
      lessonId && tenantId
        ? await prisma.lesson.findFirst({
            where: {
              id: lessonId,
              tenantId,
              deletedAt: null,
              module: {
                tenantId,
                deletedAt: null,
                course: { tenantId, deletedAt: null },
              },
            },
            select: {
              id: true,
              module: {
                select: {
                  courseId: true,
                  course: { select: { isPublished: true, isArchived: true } },
                },
              },
            },
          })
        : null;
    if (!lesson) {
      res.status(404).json({ error: "Lesson not found." });
      return;
    }
    if (!staffPreview && !lesson.module.course.isPublished) {
      const scope =
        req.user?.role === "STUDENT" &&
        req.user.tenantId === tenantId &&
        lesson.module.course.isArchived
          ? await archivedCourseScope(
              tenantId!,
              lesson.module.courseId,
              req.user.id,
            )
          : null;
      if (!scope || (!scope.full && !scope.lessonIds.includes(lesson.id))) {
        res.status(404).json({ error: "Lesson not found." });
        return;
      }
    }
    next();
  } catch (error) {
    next(error);
  }
};
