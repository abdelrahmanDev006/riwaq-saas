import { Request, Response, NextFunction } from "express";
import { getTenantId } from "../utils/request";

/**
 * CQ-02: Extract repeated `getTenantId(req) → if (!tenantId) → 403` pattern
 * into a reusable middleware.
 *
 * Use this middleware on any route that requires tenant context. It adds
 * `req.tenantId` (a non-null string) for downstream handlers.
 */
export const requireTenant = (req: Request, res: Response, next: NextFunction): void => {
  const tenantId = getTenantId(req);
  if (!tenantId) {
    res.status(403).json({ error: "Missing tenant context" });
    return;
  }
  // Make the tenantId easily accessible downstream without re-parsing
  req.tenantId = tenantId;
  next();
};
