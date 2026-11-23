import { tenantRead } from "../middlewares/tenantRead.middleware";
import { Router } from "express";
import { getTenantStudents, getStudentProfile, toggleStudentStatus, updateStudent, deleteStudent, getMyRequests } from "../controllers/student.controller";
import { enforceTenantAccess, requireRoles, requireStaffWithPermission, resolveTenant, enforceActiveSubscription } from "../middlewares/tenant.middleware";
import { authenticateJWT } from "../middlewares/auth.middleware";
import { studentMutationRateLimiter } from "../middlewares/rateLimit.middleware";

const router = Router();
const canReadStudents = requireStaffWithPermission("view_students");
const canManageStudents = requireRoles("TENANT_ADMIN", "SUPER_ADMIN");
const isStudent = requireRoles("STUDENT");

router.use(resolveTenant);
router.use(authenticateJWT);
router.use(enforceTenantAccess);

router.get("/my-requests", isStudent, tenantRead(getMyRequests));
router.get("/", canReadStudents, tenantRead(getTenantStudents));
router.get("/:studentId/profile", canReadStudents, tenantRead(getStudentProfile));
router.post("/:studentId/toggle-status", studentMutationRateLimiter, canManageStudents, enforceActiveSubscription, toggleStudentStatus);
router.put("/:studentId", studentMutationRateLimiter, canManageStudents, enforceActiveSubscription, updateStudent);
router.delete("/:studentId", studentMutationRateLimiter, canManageStudents, enforceActiveSubscription, deleteStudent);

export default router;
