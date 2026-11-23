import type { Request, Response, NextFunction } from "express";
import { withTenantReader } from "@riwaq/database";

type ReadHandler = (req: Request, res: Response, next: NextFunction) => Promise<unknown>;

// Mount only after tenant resolution and the endpoint's permission checks.
export const tenantRead = (handler: ReadHandler) =>
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (process.env.RIWAQ_TENANT_READ_RLS !== "true") {
      await handler(req, res, next);
      return;
    }
    const tenantId = req.tenant?.id;
    if (!tenantId) {
      res.status(403).json({ error: "Tenant context missing" });
      return;
    }
    try {
      await withTenantReader(tenantId, () => handler(req, res, next));
    } catch (error) {
      next(error);
    }
  };
