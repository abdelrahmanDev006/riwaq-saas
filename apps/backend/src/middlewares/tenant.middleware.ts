import { Request, Response, NextFunction } from "express";
import { PrismaClient, UserRole } from "@riwaq/database";

const prisma = new PrismaClient();
const SUBDOMAIN_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

const readHeaderValue = (value: string | string[] | undefined): string | undefined => {
  if (Array.isArray(value)) return value[0];
  return value;
};

export const normalizeTenantSubdomain = (value: string | string[] | undefined): string | undefined => {
  const rawValue = readHeaderValue(value);
  const normalized = rawValue?.trim().toLowerCase().split(".")[0];
  if (!normalized || !SUBDOMAIN_PATTERN.test(normalized)) return undefined;
  return normalized;
};

export const resolveTenant = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const subdomain = normalizeTenantSubdomain(req.headers["x-tenant-subdomain"]);

    if (!subdomain) {
      res.status(400).json({ error: "Tenant subdomain missing or invalid in request header" });
      return;
    }

    const tenant = await prisma.tenant.findUnique({
      where: { subdomain },
    });

    if (!tenant || tenant.status !== "ACTIVE") {
      res.status(403).json({ error: "Tenant not found or inactive" });
      return;
    }

    req.tenant = {
      id: tenant.id,
      subdomain: tenant.subdomain,
    };

    next();
  } catch (error) {
    next(error);
  }
};

export const enforceTenantAccess = (req: Request, res: Response, next: NextFunction): void => {
  if (!req.user || !req.tenant) {
    res.status(403).json({ error: "Missing authenticated tenant context" });
    return;
  }

  if (req.user.role === "SUPER_ADMIN") {
    next();
    return;
  }

  if (!req.user.tenantId || req.user.tenantId !== req.tenant.id) {
    res.status(403).json({ error: "Tenant access denied" });
    return;
  }

  next();
};

export const requireRoles = (...roles: UserRole[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({ error: "Insufficient permissions" });
      return;
    }

    next();
  };
};
