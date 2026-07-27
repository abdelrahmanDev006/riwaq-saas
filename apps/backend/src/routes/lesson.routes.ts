import { Router } from "express";
import { getLessonStreamUrl } from "../controllers/lesson.controller";
import { enforceTenantAccess, resolveTenant } from "../middlewares/tenant.middleware";
import { authenticateJWT } from "../middlewares/auth.middleware";

const router = Router();

// Enforce strict multi-tenancy and authentication globally on these routes
router.use(resolveTenant);
router.use(authenticateJWT);
router.use(enforceTenantAccess);

router.get("/:lessonId/stream-url", getLessonStreamUrl);

export default router;
