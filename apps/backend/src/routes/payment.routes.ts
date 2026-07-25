import { Router } from "express";
import { submitPaymentReceipt, approvePayment, getPendingPayments, rejectPayment } from "../controllers/payment.controller";
import { resolveTenant } from "../middlewares/tenant.middleware";
import { authenticateJWT } from "../middlewares/auth.middleware";

const router = Router();

// Apply Multi-Tenancy and Authentication middlewares globally for payments
router.use(resolveTenant);
router.use(authenticateJWT);

router.get("/pending", getPendingPayments);
router.post("/receipts", submitPaymentReceipt);
router.post("/:id/approve", approvePayment);
router.post("/:id/reject", rejectPayment);

export default router;
