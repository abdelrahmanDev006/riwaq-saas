import { Router } from "express";
import { createCourse, getCourses, createModule, createLesson, updateCourse } from "../controllers/course.controller";
import { resolveTenant } from "../middlewares/tenant.middleware";
import { authenticateJWT } from "../middlewares/auth.middleware";

const router = Router();

router.use(resolveTenant);
router.use(authenticateJWT);

router.get("/", getCourses);
router.post("/", createCourse);
router.put("/:courseId", updateCourse);

// Nested routes for Hierarchy
router.post("/:courseId/modules", createModule);
router.post("/modules/:moduleId/lessons", createLesson);

export default router;
