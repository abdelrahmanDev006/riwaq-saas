import { Request, Response, NextFunction } from "express";
import { prisma } from "@riwaq/database";
import { getRequestToken } from "../utils/authCookies";
import { verifyAccessToken } from "../utils/authTokens";
import { cacheGet, cacheSet } from "../utils/cache";

// The user row is fetched on EVERY authenticated request to catch suspension
// and role/tenant changes. A 30s TTL keeps revocation timely while removing
// almost all of this fixed per-request DB cost. Only found users are cached.
const USER_CACHE_TTL_MS = 30_000;

type CachedUser = {
  id: string;
  role: string;
  tenantId: string | null;
  isSuspended: boolean;
  permissions: string[];
};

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
  const cacheKey = `user:${payload.id}`;
  let user = cacheGet<CachedUser>(cacheKey);

  if (!user) {
    const found = await prisma.user.findUnique({
      where: { id: payload.id },
      select: { id: true, role: true, tenantId: true, isSuspended: true, permissions: true },
    });

    if (!found) {
      res.status(401).json({ error: "Unauthorized: User no longer exists" });
      return;
    }

    user = {
      id: found.id,
      role: found.role,
      tenantId: found.tenantId,
      isSuspended: found.isSuspended,
      permissions: found.permissions ?? [],
    };
    cacheSet(cacheKey, user, USER_CACHE_TTL_MS);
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
    role: user.role as "STUDENT" | "TENANT_ADMIN" | "INSTRUCTOR" | "SUPER_ADMIN",
    tenantId: user.tenantId ?? null,
    permissions: user.permissions ?? [],
  };

  next();
};

export const optionalAuthenticateJWT = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const token = getRequestToken(req);
  if (!token) return next();

  const payload = verifyAccessToken(token);
  if (!payload) return next();

  const cacheKey = `user:${payload.id}`;
  let user = cacheGet<CachedUser>(cacheKey);

  if (!user) {
    const found = await prisma.user.findUnique({
      where: { id: payload.id },
      select: { id: true, role: true, tenantId: true, isSuspended: true, permissions: true },
    });

    if (found) {
      user = {
        id: found.id,
        role: found.role,
        tenantId: found.tenantId,
        isSuspended: found.isSuspended,
        permissions: found.permissions ?? [],
      };
      cacheSet(cacheKey, user, USER_CACHE_TTL_MS);
    }
  }

  if (user && !user.isSuspended && user.role === payload.role && user.tenantId === payload.tenantId) {
    req.user = {
      id: user.id,
      role: user.role as "STUDENT" | "TENANT_ADMIN" | "INSTRUCTOR" | "SUPER_ADMIN",
      tenantId: user.tenantId ?? null,
      permissions: user.permissions ?? [],
    };
  }

  next();
};
