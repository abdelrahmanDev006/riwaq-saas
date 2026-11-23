import { Request, Response, NextFunction } from "express";
import { prisma } from "@riwaq/database";
import { getRequestToken } from "../utils/authCookies";
import { hasSessionAssurance, verifyRequestAccessToken, type AccessTokenPayload } from "../utils/authTokens";
import { restrictedAdminRouteAllowed } from "../utils/adminPolicy";
// Session authorization always reads authoritative context. Caching these fields
// could retain a privileged role or version after an owner changes the account.
const findSessionUser = (id: string) => prisma.user.findUnique({
  where: { id },
  select: { id: true, role: true, tenantId: true, sessionVersion: true, isSuspended: true, deletedAt: true, permissions: true, platformAdminRole: true, adminPasskeysEnabled: true },
});

async function hasActiveAdminSession(payload: AccessTokenPayload): Promise<boolean> {
  if (payload.role !== "SUPER_ADMIN") return true;
  if (!payload.adminRefreshJti) return false;
  const session = await prisma.refreshToken.findUnique({
    where: { jti: payload.adminRefreshJti },
    select: { userId: true, revokedAt: true, expiresAt: true, sessionVersion: true, adminFactorVersion: true },
  });
  return Boolean(session && session.userId === payload.id && !session.revokedAt &&
    session.expiresAt > new Date() && session.sessionVersion === payload.sessionVersion &&
    session.adminFactorVersion === payload.adminFactorVersion);
}

export const authenticateJWT = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  delete req.user;
  const token = getRequestToken(req);
  if (!token) {
    res.status(401).json({ error: "Unauthorized: Token missing" });
    return;
  }

  const payload = verifyRequestAccessToken(req);
  if (!payload) {
    res.status(401).json({ error: "Unauthorized: Invalid or expired token" });
    return;
  }

  const user = await findSessionUser(payload.id);
  if (!user || user.deletedAt) {
    res.status(401).json({ error: "Unauthorized: User no longer exists" });
    return;
  }

  if (user.isSuspended) {
    res.status(403).json({ error: "Account suspended" });
    return;
  }

  // Reject tokens where the role or tenant has changed since issuance.
  if (user.role !== payload.role || user.tenantId !== payload.tenantId || !hasSessionAssurance(user, payload) || !(await hasActiveAdminSession(payload))) {
    res.status(401).json({ error: "Unauthorized: Token context is no longer valid" });
    return;
  }

  if (!restrictedAdminRouteAllowed(user, req.method, req.originalUrl, req.body)) {
    res.status(403).json({error: "Platform administrator permission required"});
    return;
  }

  req.user = {
    id: user.id,
    role: user.role as "STUDENT" | "TENANT_ADMIN" | "INSTRUCTOR" | "SUPER_ADMIN",
    tenantId: user.tenantId ?? null,
    permissions: user.permissions ?? [],
    platformAdminRole: user.platformAdminRole,
    adminPasskeysEnabled: user.adminPasskeysEnabled,
  };

  next();
};

export const optionalAuthenticateJWT = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  delete req.user;
  const token = getRequestToken(req);
  if (!token) return next();

  const payload = verifyRequestAccessToken(req);
  if (!payload) return next();

  const user = await findSessionUser(payload.id);
  if (user && !user.deletedAt && !user.isSuspended && user.role === payload.role && user.tenantId === payload.tenantId && hasSessionAssurance(user, payload) && await hasActiveAdminSession(payload)) {
    if (!restrictedAdminRouteAllowed(user, req.method, req.originalUrl, req.body)) {
    res.status(403).json({error: "Platform administrator permission required"});
    return;
  }
    req.user = {
      id: user.id,
      role: user.role as "STUDENT" | "TENANT_ADMIN" | "INSTRUCTOR" | "SUPER_ADMIN",
      tenantId: user.tenantId ?? null,
      permissions: user.permissions ?? [],
      platformAdminRole: user.platformAdminRole,
      adminPasskeysEnabled: user.adminPasskeysEnabled,
    };
  }

  next();
};
