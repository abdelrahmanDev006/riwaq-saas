import { Request, Response, NextFunction } from "express";
import { prisma } from "@riwaq/database";
import { getRequestToken } from "../utils/authCookies";
import { verifyAccessToken } from "../utils/authTokens";

export const authenticateJWT = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const token = getRequestToken(req);
  if (!token) {
    res.status(401).json({ error: "Unauthorized: Token missing" });
    return;
  }

  const payload = verifyAccessToken(token);
  if (!payload) {
    res.status(401).json({ error: "Unauthorized: Invalid or expired token" });
    return;
  }

  // Verify the user still exists and has not been suspended. This prevents
  // stale tokens from being used after an account is deleted or suspended.
  const user = await prisma.user.findUnique({
    where: { id: payload.id },
    select: { id: true, role: true, tenantId: true, isSuspended: true },
  });

  if (!user) {
    res.status(401).json({ error: "Unauthorized: User no longer exists" });
    return;
  }

    if (user.isSuspended) {
      res.status(403).json({ error: "Account suspended" });
      return;
    }

  // Reject tokens where the role or tenant has changed since issuance.
  if (user.role !== payload.role || user.tenantId !== payload.tenantId) {
    res.status(401).json({ error: "Unauthorized: Token context is no longer valid" });
    return;
  }

  req.user = {
    id: user.id,
    role: user.role,
    tenantId: user.tenantId ?? null,
  };

  next();
};
