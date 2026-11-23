import type { NextFunction, Request, Response } from "express";
import { prisma } from "@riwaq/database";
import { getTenantEntitlements } from "../utils/tenantEntitlements";

export async function getCourseProgressSummary(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const tenantId = req.tenant?.id;
    const courseId = req.params.courseId;
    if (!tenantId || typeof courseId !== "string" || !courseId) {
      res.status(400).json({ error: "بيانات الكورس غير مكتملة." });
      return;
    }

    const { limits } = await getTenantEntitlements(tenantId);
    if (!limits?.allowCourseProgressSummary) {
      res.status(403).json({
        error: "ملخص تقدّم الكورس متاح من الباقة الاحترافية.",
        code: "PLAN_UPGRADE_REQUIRED",
        requiredPlan: "PRO",
      });
      return;
    }

    // Restrict the cohort to active students with full-course enrollment.
    // Count saved lesson completion so the report matches learner progress.
    const [summary] = await prisma.$queryRaw<{ startedStudents: number; completedStudents: number }[]>`
      WITH target_course AS (
        SELECT id FROM "Course"
        WHERE id = ${courseId} AND "tenantId" = ${tenantId} AND "deletedAt" IS NULL
      ), course_lessons AS (
        SELECT lesson.id
        FROM target_course course
        JOIN "Module" module ON module."courseId" = course.id
        JOIN "Lesson" lesson ON lesson."moduleId" = module.id
        WHERE module."tenantId" = ${tenantId} AND module."deletedAt" IS NULL
          AND lesson."tenantId" = ${tenantId} AND lesson."deletedAt" IS NULL
      ), student_progress AS (
        SELECT progress."studentId",
               COUNT(*) FILTER (WHERE progress.completed) AS completed_lessons
        FROM target_course course
        JOIN "Enrollment" enrollment ON enrollment."courseId" = course.id
        JOIN "User" student ON student.id = enrollment."studentId"
        JOIN "LessonProgress" progress ON progress."studentId" = student.id
        JOIN course_lessons lesson ON lesson.id = progress."lessonId"
        WHERE enrollment."tenantId" = ${tenantId} AND enrollment.status = 'ACTIVE'
          AND student."tenantId" = ${tenantId} AND student.role = 'STUDENT'
          AND student."deletedAt" IS NULL AND NOT student."isSuspended"
          AND progress."tenantId" = ${tenantId}
          AND (progress.completed OR progress."watchedSeconds" > 0)
        GROUP BY progress."studentId"
      )
      SELECT (SELECT COUNT(*) FROM student_progress)::integer AS "startedStudents",
             (SELECT COUNT(*) FROM student_progress
              WHERE completed_lessons = (SELECT COUNT(*) FROM course_lessons))::integer AS "completedStudents"
      FROM target_course
    `;

    if (!summary) {
      res.status(404).json({ error: "الكورس غير موجود." });
      return;
    }
    res.json({ ...summary, hasDetailedAnalytics: limits.allowAdvancedAnalytics });
  } catch (error) {
    next(error);
  }
}
