import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { UserRole } from "@riwaq/database";
import { env } from "../config/env";
import { getRequestToken } from "../utils/authCookies";

type TokenPayload = {
  id?: string;
  userId?: string;
  role?: UserRole;
  tenantId?: string | null;
};

export const authenticateJWT = (req: Request, res: Response, next: NextFunction): void => {
  const token = getRequestToken(req);
  if (!token) {
    console.warn(`[AUTH] Missing token. Path: ${req.path}`);
    res.status(401).json({ error: "Unauthorized: Token missing" });
    return;
  }
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] }) as TokenPayload;
    const userId = decoded.id || decoded.userId;

    if (!userId || !decoded.role) {
      res.status(401).json({ error: "Unauthorized: Invalid token payload" });
      return;
    }

    req.user = {
      id: userId,
      role: decoded.role,
      tenantId: decoded.tenantId ?? null,
    };
    next();
  } catch (err) {
    console.warn(`[AUTH] Invalid token. Path: ${req.path}`);
    res.status(401).json({ error: "Unauthorized: Invalid token" });
    return;
  }
};
