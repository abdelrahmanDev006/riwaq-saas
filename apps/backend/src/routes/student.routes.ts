import { Router } from "express";
import { getTenantStudents, toggleStudentStatus, updateStudent, deleteStudent, getMyRequests } from "../controllers/student.controller";
import { enforceTenantAccess, requireRoles, resolveTenant } from "../middlewares/tenant.middleware";
import { authenticateJWT } from "../middlewares/auth.middleware";
import { studentMutationRateLimiter } from "../middlewares/rateLimit.middleware";

const router = Router();
const canReadStudents = requireRoles("TENANT_ADMIN", "INSTRUCTOR", "SUPER_ADMIN");
const canManageStudents = requireRoles("TENANT_ADMIN", "SUPER_ADMIN");
const isStudent = requireRoles("STUDENT");

router.use(resolveTenant);
router.use(authenticateJWT);
router.use(enforceTenantAccess);

router.get("/my-requests", isStudent, getMyRequests);
router.get("/", canReadStudents, getTenantStudents);
router.post("/:studentId/toggle-status", studentMutationRateLimiter, canManageStudents, toggleStudentStatus);
router.put("/:studentId", studentMutationRateLimiter, canManageStudents, updateStudent);
router.delete("/:studentId", studentMutationRateLimiter, canManageStudents, deleteStudent);

export default router;
