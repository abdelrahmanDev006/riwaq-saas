import { Router } from "express";
import { authenticateJWT } from "../middlewares/auth.middleware";
import {
  createTicket,
  getTickets,
  getTicketById,
  addMessageToTicket,
  updateTicketStatus,
  rateTicket,
} from "../controllers/support.controller";

const router = Router();

// All support routes require user authentication
router.use(authenticateJWT);

router.post("/tickets", createTicket);
router.get("/tickets", getTickets);
router.get("/tickets/:id", getTicketById);
router.post("/tickets/:id/messages", addMessageToTicket);
router.patch("/tickets/:id/status", updateTicketStatus);
router.put("/tickets/:id/status", updateTicketStatus);
router.post("/tickets/:id/rate", rateTicket);

export default router;
