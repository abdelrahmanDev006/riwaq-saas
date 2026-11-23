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
import { notifyTeacherNewStudent } from "../utils/email";
import { generateStudentCode } from "../utils/studentCode";
import { acceptsNewEnrollments, calculateSubscriptionLifecycle } from "../utils/subscriptionHealth";
import { getPlanEntitlements } from "../utils/tenantEntitlements";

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

export const formatGoogleAvatar = (url?: string | null): string | null => {
  if (!url || typeof url !== "string") return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.includes("googleusercontent.com")) {
    if (/=s\d+(-c)?/.test(trimmed)) {
      return trimmed.replace(/=s\d+(-c)?/, "=s500-c");
    }
    return `${trimmed}=s500-c`;
  }
  return trimmed;
};

export type GoogleProfile = {
  email: string;
  givenName?: string;
  familyName?: string;
  googleId: string;
  picture?: string;
};

export type ResolveGoogleResult =
  | {
      ok: true;
      user: {
        id: string;
        email: string;
        firstName: string;
        lastName: string;
        role: string;
        isSuspended: boolean;
        tenantId: string | null;
        tenant?: { subdomain: string; status: string } | null;
        passwordHash: string | null;
      };
    }
  | { ok: false; status: number; error: string }
  | { ok: false; needsAcademy: true; email: string; firstName?: string; lastName?: string; avatarUrl?: string };

/**
 * Shared Google user resolution used by both the legacy ID-token endpoint and
 * the server-side OAuth code flow.
 *
 * - Tenant subdomain context  → find/link/create a STUDENT in that academy.
 * - Root domain               → find/link/create a TENANT_ADMIN/INSTRUCTOR,
 *                                creating a new academy when the teacher is new.
 */
export const resolveGoogleUser = async (
  profile: GoogleProfile,
  req: Request,
  opts: { tenantSubdomain?: string; subdomain?: string; academyName?: string } = {},
): Promise<ResolveGoogleResult> => {
  const tenantSubdomain = normalizeTenantSubdomain(
    opts.tenantSubdomain ?? (req.headers["x-tenant-subdomain"] as string | undefined),
  );

  // --- Academy context: student login/register ---
  if (tenantSubdomain) {
    const tenant = await prisma.tenant.findUnique({ where: { subdomain: tenantSubdomain } });
    if (!tenant || tenant.status !== "ACTIVE") {
      return { ok: false, status: 404, error: "الأكاديمية غير موجودة أو غير نشطة." };
    }

    let user = await prisma.user.findFirst({
      where: { email: profile.email, tenantId: tenant.id },
      include: { tenant: true },
    });

    if (user) {
      const highResPicture = formatGoogleAvatar(profile.picture);
      const shouldUpdateAvatar =
        highResPicture &&
        (!user.avatarUrl || user.avatarUrl.includes("googleusercontent.com"));
      const shouldUpdateGoogleId = !user.googleId;
      const shouldVerifyEmail = !user.emailVerifiedAt;

      if (shouldUpdateGoogleId || shouldUpdateAvatar || shouldVerifyEmail) {
        user = await prisma.user.update({
          where: { id: user.id },
          data: {
            ...(shouldUpdateGoogleId ? { googleId: profile.googleId } : {}),
            ...(shouldUpdateAvatar ? { avatarUrl: highResPicture } : {}),
            ...(shouldVerifyEmail ? { emailVerifiedAt: new Date() } : {}),
          },
          include: { tenant: true },
        });
      }
      if (user.isSuspended) {
        return { ok: false, status: 403, error: "حسابك موقوف مؤقتاً في هذه الأكاديمية." };
      }
    } else {
      let maxStudents = getPlanLimits(tenant.plan).maxStudents;
      try {
        user = await prisma.$transaction(async (tx) => {
          await tx.$queryRaw`SELECT id FROM "Tenant" WHERE id = ${tenant.id} FOR UPDATE`;
          const subscription = await tx.tenantSubscription.findUnique({ where: { tenantId: tenant.id } });
          if (!acceptsNewEnrollments(calculateSubscriptionLifecycle(subscription, tenant.createdAt))) {
            throw new Error("ACADEMY_SUBSCRIPTION_EXPIRED");
          }
          const currentTenant = await tx.tenant.findUniqueOrThrow({ where: { id: tenant.id }, select: { plan: true } });
          maxStudents = getPlanEntitlements(currentTenant.plan, subscription).limits.maxStudents;
          const currentStudentsCount = await tx.user.count({
            where: { tenantId: tenant.id, role: "STUDENT", deletedAt: null },
          });
          if (currentStudentsCount >= maxStudents) {
            throw new Error("PLAN_LIMIT_REACHED");
          }
          const studentCode = await generateStudentCode(tx);
          return tx.user.create({
            data: {
              email: profile.email,
              firstName: profile.givenName || "مستخدم",
              lastName: profile.familyName || "جوجل",
              googleId: profile.googleId,
              avatarUrl: formatGoogleAvatar(profile.picture),
              role: "STUDENT",
              tenantId: tenant.id,
              studentCode,
              emailVerifiedAt: new Date(),
            },
            include: { tenant: true },
          });
        }, { isolationLevel: "Serializable" });
      } catch (error: any) {
        if (error?.message === "ACADEMY_SUBSCRIPTION_EXPIRED") {
          return { ok: false, status: 403, error: "انتهى اشتراك الأكاديمية وتوقف تسجيل الطلاب الجدد مؤقتاً." };
        }
        if (error?.message === "PLAN_LIMIT_REACHED" || error?.code === "P2034") {
          return {
            ok: false,
            status: 403,
            error: `وصلت هذه الأكاديمية للحد الأقصى المسموح به من الطلاب (${maxStudents} طالب).`,
          };
        }
        throw error;
      }

      // Asynchronously notify tenant admin of new student registration
      prisma.user.findFirst({
        where: { tenantId: tenant.id, role: "TENANT_ADMIN" },
        select: { email: true },
      }).then((admin) => {
        if (admin?.email && user) {
          notifyTeacherNewStudent(admin.email, tenant.name, `${user.firstName} ${user.lastName}`.trim());
        }
      }).catch(() => {});
    }

    if (!user) {
      return { ok: false, status: 500, error: "فشل إنشاء الحساب." };
    }

    return { ok: true, user };
  }

  // --- Root domain: teacher login/register ---
  let user = await prisma.user.findFirst({
    where: { googleId: profile.googleId, role: { in: ["TENANT_ADMIN", "INSTRUCTOR"] } },
    include: { tenant: true },
  });

  if (!user) {
    user = await prisma.user.findFirst({
      where: { email: profile.email, role: { in: ["TENANT_ADMIN", "INSTRUCTOR"] } },
      include: { tenant: true },
    });
  }

  if (user) {
    if (user.tenant && user.tenant.status !== "ACTIVE") {
      return { ok: false, status: 403, error: "هذه الأكاديمية غير نشطة حالياً." };
    }
    if (user.isSuspended) {
      return { ok: false, status: 403, error: "حسابك موقوف مؤقتاً." };
    }
    const highResPicture = formatGoogleAvatar(profile.picture);
    const shouldUpdateAvatar =
      highResPicture &&
      (!user.avatarUrl || user.avatarUrl.includes("googleusercontent.com"));
    const shouldUpdateGoogleId = !user.googleId;
    const shouldVerifyEmail = !user.emailVerifiedAt;

    if (shouldUpdateGoogleId || shouldUpdateAvatar || shouldVerifyEmail) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          ...(shouldUpdateGoogleId ? { googleId: profile.googleId } : {}),
          ...(shouldUpdateAvatar ? { avatarUrl: highResPicture } : {}),
          ...(shouldVerifyEmail ? { emailVerifiedAt: new Date() } : {}),
        },
        include: { tenant: true },
      });
    }
    return { ok: true, user };
  }

  // New teacher — require subdomain for academy creation
  const subdomain = normalizeTenantSubdomain(typeof opts.subdomain === "string" ? opts.subdomain : undefined);
  if (!subdomain) {
    return {
      ok: false,
      needsAcademy: true,
      email: profile.email,
      firstName: profile.givenName,
      lastName: profile.familyName,
      avatarUrl: profile.picture,
    };
  }

  const existingTenant = await prisma.tenant.findUnique({ where: { subdomain } });
  if (existingTenant) {
    return { ok: false, status: 400, error: "رابط الأكاديمية مستخدم بالفعل. اختر رابطًا آخر." };
  }

  const existingTeacher = await prisma.user.findFirst({
    where: { email: profile.email, role: { in: ["TENANT_ADMIN", "INSTRUCTOR", "SUPER_ADMIN"] } },
  });
  if (existingTeacher) {
    return { ok: false, status: 400, error: "هذا البريد الإلكتروني مسجل بالفعل كمعلم أو مسؤول. يرجى تسجيل الدخول بدلاً من إنشاء حساب جديد." };
  }

  const academyName = isNonEmptyString(opts.academyName)
    ? opts.academyName!.trim()
    : `أكاديمية ${profile.givenName || "جديدة"}`;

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
        email: profile.email,
        firstName: (profile.givenName || "مستخدم").trim(),
        lastName: (profile.familyName || "جوجل").trim(),
        googleId: profile.googleId,
        avatarUrl: formatGoogleAvatar(profile.picture),
        role: "TENANT_ADMIN",
        tenantId: newTenant.id,
        emailVerifiedAt: new Date(),
      },
      include: { tenant: true },
    });
  });

  return { ok: true, user: newUser };
};

/**
 * POST /auth/google
 *
 * Legacy Google Sign-In (GSI ID-token) endpoint.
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

    const result = await resolveGoogleUser(
      {
        email: googlePayload.email,
        givenName: googlePayload.given_name,
        familyName: googlePayload.family_name,
        googleId: googlePayload.sub,
        picture: googlePayload.picture,
      },
      req,
      { subdomain: req.body.subdomain, academyName: req.body.academyName },
    );

    if (!result.ok) {
      if (!("needsAcademy" in result)) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.status(200).json({
        needsAcademy: true,
        email: result.email,
        firstName: result.firstName || "",
        lastName: result.lastName || "",
        avatarUrl: result.avatarUrl,
      });
      return;
    }

    const { user } = result;
    const { accessToken, refreshToken } = await createSession(user);
    setAuthCookie(res, accessToken);
    setRefreshCookie(res, refreshToken);

    audit("AUTH_LOGIN_SUCCESS", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
      method: "google",
    });

    if (user.tenant?.subdomain) {
      res.json({
        message: "Login successful",
        token: accessToken,
        role: user.role,
        tenantId: user.tenantId,
        subdomain: user.tenant.subdomain,
        firstName: user.firstName,
        handoffCode: createHandoffCode(accessToken, refreshToken, user.role, user.firstName),
      });
      return;
    }

    res.status(200).json({
      message: "Login successful",
      token: accessToken,
      role: user.role,
      firstName: user.firstName,
    });
  } catch (error) {
    next(error);
  }
};
