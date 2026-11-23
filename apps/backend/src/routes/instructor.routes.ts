import { tenantRead } from "../middlewares/tenantRead.middleware";
import { Router } from "express";
import {
  getTenantInstructors,
  createTenantInstructor,
  updateTenantInstructor,
  deleteTenantInstructor,
} from "../controllers/instructor.controller";
import { authenticateJWT } from "../middlewares/auth.middleware";
import { enforceTenantAccess, requireRoles, resolveTenant, enforceActiveSubscription } from "../middlewares/tenant.middleware";
import { strictApiRateLimiter } from "../middlewares/rateLimit.middleware";

const router = Router();

router.use(authenticateJWT);
router.use(resolveTenant);
router.use(enforceTenantAccess);

// Only TENANT_ADMIN and SUPER_ADMIN can manage instructors
router.use(requireRoles("TENANT_ADMIN", "SUPER_ADMIN"));

router.get("/", tenantRead(getTenantInstructors));
router.post("/", strictApiRateLimiter, enforceActiveSubscription, createTenantInstructor);
router.put("/:id", strictApiRateLimiter, enforceActiveSubscription, updateTenantInstructor);
router.delete("/:id", strictApiRateLimiter, enforceActiveSubscription, deleteTenantInstructor);

export default router;
