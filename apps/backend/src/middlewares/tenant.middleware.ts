import { Request, Response, NextFunction } from "express";
import { prisma, UserRole } from "@riwaq/database";
import { cacheGet, cacheSet } from "../utils/cache";
import { getTenantSubscriptionHealth } from "../utils/subscriptionHealth";

const SUBDOMAIN_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

// Tenants are looked up on EVERY API request; they change rarely (creation,
// status flips). A 60s TTL removes nearly all of that load. Only ACTIVE rows
// are cached, so newly created tenants are never hidden by a stale miss.
const TENANT_CACHE_TTL_MS = 60_000;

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

type CachedTenant = {
  id: string;
  subdomain: string;
  status: string;
};

export const resolveTenant = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const subdomain = normalizeTenantSubdomain(req.headers["x-tenant-subdomain"]);

    if (!subdomain) {
      res.status(400).json({ error: "Tenant subdomain missing or invalid in request header" });
      return;
    }

    const cacheKey = `tenant:subdomain:${subdomain}`;
    const cached = cacheGet<CachedTenant>(cacheKey);

    let tenant: CachedTenant | null = cached ?? null;
    if (!tenant) {
      const found = await prisma.tenant.findUnique({
        where: { subdomain },
        select: { id: true, subdomain: true, status: true },
      });
      if (found && found.status === "ACTIVE") {
        tenant = { id: found.id, subdomain: found.subdomain, status: found.status };
        cacheSet(cacheKey, tenant, TENANT_CACHE_TTL_MS);
      } else if (found && found.status === "SUSPENDED") {
        res.status(403).json({ error: "هذه الأكاديمية معلقة حالياً.", isSuspended: true });
        return;
      }
    }

    if (!tenant || tenant.status !== "ACTIVE") {
      res.status(403).json({ error: "Tenant not found or inactive" });
      return;
    }

    req.tenant = {
      id: tenant.id,
      subdomain: tenant.subdomain,
      status: tenant.status,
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

export const enforceActiveSubscription = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!req.tenant?.id || req.user?.role === "SUPER_ADMIN") {
      next();
      return;
    }

    const health = await getTenantSubscriptionHealth(req.tenant.id);
    if (health.isFrozen) {
      res.status(403).json({
        error: "أكاديميتك مجمدة لانتهاء الاشتراك وانقضاء مهلة السماح. تم قفل التعديل والتحكم حتى يتم تجديد الاشتراك.",
        code: "ACADEMY_SUBSCRIPTION_EXPIRED",
        isFrozen: true,
      });
      return;
    }

    next();
  } catch (error) {
    next(error);
  }
};

export const requireRoles = (...roles: UserRole[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({ error: "عفواً، لا تملك الصلاحية الكافية لتنفيذ هذا الإجراء." });
      return;
    }

    next();
  };
};

export const requireStaffWithPermission = (permission: string) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    // Super Admin and Tenant Admin always have full authority
    if (req.user.role === "SUPER_ADMIN" || req.user.role === "TENANT_ADMIN") {
      next();
      return;
    }

    // Instructors must hold the requested permission.
    if (req.user.role === "INSTRUCTOR") {
      const perms = req.user.permissions ?? [];
      if (perms.includes(permission)) {
        next();
        return;
      }

      res.status(403).json({
        error: "عفواً، لا تملك الصلاحية الكافية لتنفيذ هذا الإجراء.",
        code: "INSUFFICIENT_INSTRUCTOR_PERMISSION",
        requiredPermission: permission,
      });
      return;
    }

    res.status(403).json({ error: "عفواً، لا تملك الصلاحية الكافية لتنفيذ هذا الإجراء." });
  };
};

/** Student learning and own-account actions remain available when staff edits freeze. */
export const enforceActiveStaffSubscription = (req: Request, res: Response, next: NextFunction): void => {
  if (req.user?.role === "STUDENT") {
    next();
    return;
  }
  void enforceActiveSubscription(req, res, next);
};