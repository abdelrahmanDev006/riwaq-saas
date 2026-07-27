import { Router } from "express";
import {
  submitPaymentReceipt,
  approvePayment,
  getPendingPayments,
  rejectPayment,
  getTenantPaymentSettings,
  updateTenantPaymentSettings
} from "../controllers/payment.controller";
import { resolveTenant } from "../middlewares/tenant.middleware";
import { authenticateJWT } from "../middlewares/auth.middleware";
import { enforceTenantAccess, requireRoles } from "../middlewares/tenant.middleware";

const router = Router();
const canManagePayments = requireRoles("TENANT_ADMIN", "INSTRUCTOR", "SUPER_ADMIN");

// Apply Multi-Tenancy and Authentication middlewares globally for payments
router.use(resolveTenant);
router.use(authenticateJWT);
router.use(enforceTenantAccess);

router.get("/settings", getTenantPaymentSettings);
router.put("/settings", canManagePayments, updateTenantPaymentSettings);
router.get("/pending", canManagePayments, getPendingPayments);
router.post("/receipts", requireRoles("STUDENT"), submitPaymentReceipt);
router.post("/:id/approve", canManagePayments, approvePayment);
router.post("/:id/reject", canManagePayments, rejectPayment);

export default router;
