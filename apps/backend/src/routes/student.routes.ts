import { Router } from "express";
import { getTenantStudents, toggleStudentStatus, updateStudent, deleteStudent } from "../controllers/student.controller";
import { enforceTenantAccess, requireRoles, resolveTenant } from "../middlewares/tenant.middleware";
import { authenticateJWT } from "../middlewares/auth.middleware";

const router = Router();
const canReadStudents = requireRoles("TENANT_ADMIN", "INSTRUCTOR", "SUPER_ADMIN");
const canManageStudents = requireRoles("TENANT_ADMIN", "SUPER_ADMIN");

router.use(resolveTenant);
router.use(authenticateJWT);
router.use(enforceTenantAccess);

router.get("/", canReadStudents, getTenantStudents);
router.post("/:studentId/toggle-status", canManageStudents, toggleStudentStatus);
router.put("/:studentId", canManageStudents, updateStudent);
router.delete("/:studentId", canManageStudents, deleteStudent);

export default router;
