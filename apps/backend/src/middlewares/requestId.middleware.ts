import { Request, Response, NextFunction } from "express";
import { randomUUID } from "crypto";

declare module "express-serve-static-core" {
  interface Request {
    requestId: string;
  }
}

/**
 * SEC-06: Always generate the request ID server-side.
 *
 * Previously, this middleware accepted a client-provided x-request-id header.
 * An attacker could inject arbitrary values to pollute structured logs and
 * mislead incident investigation.  Server-generated UUIDs eliminate this
 * vector entirely while still providing traceability.
 */
export const requestId = (req: Request, res: Response, next: NextFunction): void => {
  const id = randomUUID();
  req.requestId = id;
  res.setHeader("x-request-id", id);
  next();
};