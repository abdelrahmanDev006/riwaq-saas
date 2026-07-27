import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import { PrismaClient } from "@riwaq/database";
import { env } from "../config/env";
import { normalizeTenantSubdomain } from "../middlewares/tenant.middleware";
import { isNonEmptyString, normalizeEmail } from "../utils/request";
import { clearAuthCookie, setAuthCookie } from "../utils/authCookies";
import { getPlanLimits } from "../config/plans";

const prisma = new PrismaClient();
const SELF_SERVICE_PLANS = new Set(["FREE", "BASIC", "PRO"]);

const signUserToken = (user: { id: string; role: string; tenantId: string | null }) => {
  return jwt.sign(
    { id: user.id, role: user.role, tenantId: user.tenantId },
    env.JWT_SECRET,
    { expiresIn: "7d", algorithm: "HS256" },
  );
};

export const register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const email = normalizeEmail(req.body.email);
    const { firstName, lastName, phone } = req.body;
    const password = req.body.password;
    const tenantSubdomain = normalizeTenantSubdomain(req.headers["x-tenant-subdomain"] as string | undefined);

    if (!email || !isNonEmptyString(password) || !isNonEmptyString(firstName) || !isNonEmptyString(lastName)) {
      res.status(400).json({ error: "الاسم والبريد الإلكتروني وكلمة المرور مطلوبة وبصيغة صحيحة." });
      return;
    }

    if (password.length < 8) {
      res.status(400).json({ error: "كلمة المرور يجب ألا تقل عن 8 أحرف." });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    let user;

    if (tenantSubdomain) {
      const tenant = await prisma.tenant.findUnique({ where: { subdomain: tenantSubdomain } });
      if (!tenant || tenant.status !== "ACTIVE") {
        res.status(404).json({ error: "Academy not found or inactive." });
        return;
      }

      const existingUser = await prisma.user.findFirst({
        where: { email, tenantId: tenant.id },
      });

      if (existingUser) {
        res.status(400).json({ error: "هذا البريد الإلكتروني مسجل بالفعل في هذه الأكاديمية. يرجى تسجيل الدخول بدلاً من ذلك." });
        return;
      }

      const currentStudentsCount = await prisma.user.count({
        where: { tenantId: tenant.id, role: "STUDENT" },
      });

      const limits = getPlanLimits(tenant.plan);
      if (currentStudentsCount >= limits.maxStudents) {
        res.status(403).json({
          error: `وصلت هذه الأكاديمية للحد الأقصى المسموح به من الطلاب (${limits.maxStudents} طالب). يرجى التواصل مع إدارة الأكاديمية.`,
        });
        return;
      }

      user = await prisma.user.create({
        data: {
          email,
          passwordHash,
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          phone: isNonEmptyString(phone) ? phone.trim() : null,
          role: "STUDENT",
          tenantId: tenant.id,
        },
      });
    } else {
      const subdomain = normalizeTenantSubdomain(typeof req.body.subdomain === "string" ? req.body.subdomain : undefined);
      if (!subdomain) {
        res.status(400).json({ error: "Subdomain is required and must be a valid DNS label." });
        return;
      }

      const existingTenant = await prisma.tenant.findUnique({ where: { subdomain } });
      if (existingTenant) {
        res.status(400).json({ error: "Academy subdomain is already taken." });
        return;
      }

      const existingRootUser = await prisma.user.findFirst({ where: { email } });
      if (existingRootUser) {
        res.status(400).json({ error: "هذا البريد الإلكتروني مستخدم مسبقاً. الرجاء استخدام بريد آخر." });
        return;
      }

      const requestedPlan = typeof req.body.plan === "string" && SELF_SERVICE_PLANS.has(req.body.plan)
        ? (req.body.plan as any)
        : "FREE";

      user = await prisma.$transaction(async (tx) => {
        const newTenant = await tx.tenant.create({
          data: {
            name: `أكاديمية ${firstName.trim()}`,
            subdomain,
            plan: requestedPlan,
          },
        });

        return tx.user.create({
          data: {
            email,
            passwordHash,
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            phone: isNonEmptyString(phone) ? phone.trim() : null,
            role: "TENANT_ADMIN",
            tenantId: newTenant.id,
          },
        });
      });
    }

    const token = signUserToken(user);
    setAuthCookie(res, token);
    res.status(201).json({ message: "Registration successful", role: user.role, firstName: user.firstName });
  } catch (error) {
    next(error);
  }
};

export const login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const email = normalizeEmail(req.body.email);
    const password = req.body.password;
    const tenantSubdomain = normalizeTenantSubdomain(req.headers["x-tenant-subdomain"] as string | undefined);

    if (!email || !isNonEmptyString(password)) {
      res.status(400).json({ error: "البريد الإلكتروني وكلمة المرور مطلوبان." });
      return;
    }

    const user = tenantSubdomain
      ? await prisma.user.findFirst({
          where: { email, tenant: { subdomain: tenantSubdomain, status: "ACTIVE" } },
          include: { tenant: true },
        })
      : await prisma.user.findFirst({
          where: { email, role: { in: ["SUPER_ADMIN", "TENANT_ADMIN", "INSTRUCTOR"] } },
          include: { tenant: true },
        });

    if (!user) {
      res.status(401).json({ error: "البريد الإلكتروني أو كلمة المرور غير صحيحة." });
      return;
    }

    if (user.tenant && user.tenant.status !== "ACTIVE") {
      res.status(403).json({ error: "هذه الأكاديمية غير نشطة حالياً." });
      return;
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      res.status(401).json({ error: "البريد الإلكتروني أو كلمة المرور غير صحيحة." });
      return;
    }

    if (user.isSuspended && user.role === "STUDENT") {
      res.status(403).json({ error: "حسابك موقوف مؤقتاً في هذه الأكاديمية. يرجى التواصل مع الدعم الفني." });
      return;
    }

    const token = signUserToken(user);
    setAuthCookie(res, token);
    res.json({
      message: "Login successful",
      role: user.role,
      tenantId: user.tenantId,
      subdomain: user.tenant?.subdomain,
      firstName: user.firstName,
      isSuspended: user.isSuspended,
    });
  } catch (error) {
    next(error);
  }
};

export const logout = async (_req: Request, res: Response): Promise<void> => {
  clearAuthCookie(res);
  res.json({ message: "Logged out successfully" });
};

export const getMe = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        isSuspended: true,
        tenantId: true,
      },
    });

    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    res.json({ user });
  } catch (error) {
    next(error);
  }
};
