import { Request, Response, NextFunction } from "express";
import { OAuth2Client } from "google-auth-library";
import { prisma } from "@riwaq/database";
import { env } from "../config/env";
import { normalizeTenantSubdomain } from "../middlewares/tenant.middleware";
import { isNonEmptyString } from "../utils/request";
import { setAuthCookie, setRefreshCookie } from "../utils/authCookies";
import { createSession } from "../utils/authTokens";
import { getPlanLimits, TRIAL_DAYS } from "../config/plans";
import { audit } from "../utils/audit";
import { createHandoffCode } from "../utils/handoff";

const googleClient = new OAuth2Client(env.GOOGLE_CLIENT_ID);

interface GooglePayload {
  email: string;
  given_name?: string;
  family_name?: string;
  sub: string; // Google user ID
  picture?: string;
  email_verified?: boolean;
}

async function verifyGoogleToken(idToken: string): Promise<GooglePayload | null> {
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    if (!payload || !payload.email || !payload.email_verified) {
      return null;
    }
    return {
      email: payload.email.toLowerCase().trim(),
      given_name: payload.given_name,
      family_name: payload.family_name,
      sub: payload.sub,
      picture: payload.picture,
      email_verified: payload.email_verified,
    };
  } catch {
    return null;
  }
}

/**
 * POST /auth/google
 *
 * Handles both registration and login via Google Sign-In for teachers.
 *
 * - If the user already exists (matched by email or googleId), log them in.
 * - If the user is new, create a new tenant + TENANT_ADMIN user.
 *
 * Body: { idToken, subdomain?, academyName? }
 */
export const googleAuth = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (!env.GOOGLE_CLIENT_ID) {
      res.status(503).json({ error: "Google Sign-In is not configured." });
      return;
    }

    const { idToken } = req.body;
    if (!idToken || typeof idToken !== "string") {
      res.status(400).json({ error: "Google ID token is required." });
      return;
    }

    const googlePayload = await verifyGoogleToken(idToken);
    if (!googlePayload) {
      res.status(401).json({ error: "فشل التحقق من حساب جوجل. يرجى المحاولة مرة أخرى." });
      return;
    }

    const { email, given_name, family_name, sub: googleId, picture } = googlePayload;
    const tenantSubdomain = normalizeTenantSubdomain(req.headers["x-tenant-subdomain"] as string | undefined);

    // --- Tenant subdomain context: student login/register on an academy ---
    if (tenantSubdomain) {
      const tenant = await prisma.tenant.findUnique({ where: { subdomain: tenantSubdomain } });
      if (!tenant || tenant.status !== "ACTIVE") {
        res.status(404).json({ error: "الأكاديمية غير موجودة أو غير نشطة." });
        return;
      }

      // Check if user exists in this tenant
      let user = await prisma.user.findFirst({
        where: { email, tenantId: tenant.id },
      });

      if (user) {
        // Existing student — link Google if not linked
        if (!user.googleId) {
          await prisma.user.update({
            where: { id: user.id },
            data: { googleId, avatarUrl: picture || user.avatarUrl },
          });
        }

        if (user.isSuspended) {
          res.status(403).json({ error: "حسابك موقوف مؤقتاً في هذه الأكاديمية." });
          return;
        }
      } else {
        // New student via Google
        const limits = getPlanLimits(tenant.plan);
        try {
          user = await prisma.$transaction(async (tx) => {
            await tx.$queryRaw`SELECT id FROM "Tenant" WHERE id = ${tenant.id} FOR UPDATE`;
            const currentStudentsCount = await tx.user.count({
              where: { tenantId: tenant.id, role: "STUDENT" },
            });
            if (currentStudentsCount >= limits.maxStudents) {
              throw new Error("PLAN_LIMIT_REACHED");
            }
            return tx.user.create({
              data: {
                email,
                firstName: given_name || "مستخدم",
                lastName: family_name || "جوجل",
                googleId,
                avatarUrl: picture,
                role: "STUDENT",
                tenantId: tenant.id,
              },
            });
          }, { isolationLevel: "Serializable" });
        } catch (error: any) {
          if (error?.message === "PLAN_LIMIT_REACHED") {
            res.status(403).json({
              error: `وصلت هذه الأكاديمية للحد الأقصى المسموح به من الطلاب (${limits.maxStudents} طالب).`,
            });
            return;
          }
          throw error;
        }
      }

      const { accessToken, refreshToken } = await createSession(user);
      setAuthCookie(res, accessToken);
      setRefreshCookie(res, refreshToken);

      audit("AUTH_LOGIN_SUCCESS", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
        method: "google",
        tenantSubdomain,
      });

      res.status(200).json({
        message: "Login successful",
        token: accessToken,
        role: user.role,
        firstName: user.firstName,
      });
      return;
    }

    // --- Root domain: teacher login/register ---

    // 1) Try to find existing teacher by googleId
    let user = await prisma.user.findFirst({
      where: { googleId, role: { in: ["TENANT_ADMIN", "INSTRUCTOR"] } },
      include: { tenant: true },
    });

    // 2) If not found by googleId, try by email
    if (!user) {
      user = await prisma.user.findFirst({
        where: { email, role: { in: ["TENANT_ADMIN", "INSTRUCTOR"] }, tenant: { status: "ACTIVE" } },
        include: { tenant: true },
      });
    }

    if (user) {
      // Existing teacher — log them in
      if (user.tenant && user.tenant.status !== "ACTIVE") {
        res.status(403).json({ error: "هذه الأكاديمية غير نشطة حالياً." });
        return;
      }

      if (user.isSuspended) {
        res.status(403).json({ error: "حسابك موقوف مؤقتاً." });
        return;
      }

      // Link Google account if not already linked
      if (!user.googleId) {
        await prisma.user.update({
          where: { id: user.id },
          data: { googleId, avatarUrl: picture || user.avatarUrl },
        });
      }

      const { accessToken, refreshToken } = await createSession(user);
      setAuthCookie(res, accessToken);
      setRefreshCookie(res, refreshToken);

      audit("AUTH_LOGIN_SUCCESS", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
        method: "google",
      });

      res.json({
        message: "Login successful",
        token: accessToken,
        role: user.role,
        tenantId: user.tenantId,
        subdomain: user.tenant?.subdomain,
        firstName: user.firstName,
        handoffCode: createHandoffCode(accessToken, refreshToken, user.role, user.firstName),
      });
      return;
    }

    // 3) New teacher — require subdomain for academy creation
    const subdomain = normalizeTenantSubdomain(typeof req.body.subdomain === "string" ? req.body.subdomain : undefined);
    if (!subdomain) {
      // Signal to the frontend that we need academy info
      res.status(200).json({
        needsAcademy: true,
        email,
        firstName: given_name || "",
        lastName: family_name || "",
        avatarUrl: picture,
      });
      return;
    }

    // Check subdomain availability
    const existingTenant = await prisma.tenant.findUnique({ where: { subdomain } });
    if (existingTenant) {
      res.status(400).json({ error: "رابط الأكاديمية مستخدم بالفعل. اختر رابطًا آخر." });
      return;
    }

    // Check if email is already used at root level
    const existingRootUser = await prisma.user.findFirst({ where: { email } });
    if (existingRootUser) {
      res.status(400).json({ error: "هذا البريد الإلكتروني مستخدم مسبقاً." });
      return;
    }

    // Create tenant + teacher
    const academyName = isNonEmptyString(req.body.academyName)
      ? req.body.academyName.trim()
      : `أكاديمية ${given_name || "جديدة"}`;

    const newUser = await prisma.$transaction(async (tx) => {
      const newTenant = await tx.tenant.create({
        data: {
          name: academyName,
          subdomain,
          plan: "FREE",
        },
      });

      await tx.tenantSubscription.create({
        data: {
          tenantId: newTenant.id,
          plan: "FREE",
          status: "TRIAL",
          billingCycle: "MONTHLY",
          trialEndsAt: new Date(Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000),
        },
      });

      return tx.user.create({
        data: {
          email,
          firstName: (given_name || "مستخدم").trim(),
          lastName: (family_name || "جوجل").trim(),
          googleId,
          avatarUrl: picture,
          role: "TENANT_ADMIN",
          tenantId: newTenant.id,
        },
        include: { tenant: true },
      });
    });

    const { accessToken, refreshToken } = await createSession(newUser);
    setAuthCookie(res, accessToken);
    setRefreshCookie(res, refreshToken);

    audit("AUTH_LOGIN_SUCCESS", { req, actorId: newUser.id, actorRole: newUser.role, tenantId: newUser.tenantId }, {
      method: "google_register",
    });

    res.status(201).json({
      message: "Registration successful",
      token: accessToken,
      role: newUser.role,
      tenantId: newUser.tenantId,
      subdomain: newUser.tenant?.subdomain,
      firstName: newUser.firstName,
      handoffCode: createHandoffCode(accessToken, refreshToken, newUser.role, newUser.firstName),
    });
  } catch (error) {
    next(error);
  }
};
