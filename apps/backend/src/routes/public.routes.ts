import { Router } from "express";
import { getPublicCourse, getPublicTenant } from "../controllers/public.controller";

const router = Router();

router.get("/tenants/:subdomain", getPublicTenant);
router.get("/tenants/:subdomain/courses/:courseId", getPublicCourse);

export default router;
