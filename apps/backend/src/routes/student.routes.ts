import { Router } from "express";
import { getTenantStudents } from "../controllers/student.controller";
import { resolveTenant } from "../middlewares/tenant.middleware";
import { authenticateJWT } from "../middlewares/auth.middleware";

const router = Router();

router.use(resolveTenant);
router.use(authenticateJWT);

router.get("/", getTenantStudents);

export default router;
