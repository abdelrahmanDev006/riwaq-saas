import { NextFunction, Request, Response } from "express";
import { prisma } from "@riwaq/database";
import { env } from "../config/env";
import { TwoFactorAudience, createSession, verifyLoginChallenge } from "../utils/authTokens";
import { audit } from "../utils/audit";
import {
  clearAdminAuthCookie,
  setAdminAuthCookie,
  setAdminRefreshCookie,
  setAuthCookie,
  setRefreshCookie,
} from "../utils/authCookies";
import { createHandoffCode } from "../utils/handoff";
import { sendLoginOtpEmail } from "../utils/email";
import {
  LOGIN_OTP_RESEND_COOLDOWN_MS,
  LOGIN_OTP_TTL_MS,
  generateLoginOtp,
  bindLoginOtpHash,
  matchesPendingLoginChallenge,
  maskEmail,
  recordSuperAdminLoginFailure,
  verifyLoginOtpHash,
} from "../utils/loginOtp";

const findSuperAdmin = (userId: string) =>
  prisma.user.findFirst({
    where: { id: userId, role: "SUPER_ADMIN", deletedAt: null },
    include: { tenant: true },
  });

type SessionUser = NonNullable<Awaited<ReturnType<typeof findSuperAdmin>>>;

const issueSession = async (
  res: Response,
  user: SessionUser,
  audience: TwoFactorAudience,
): Promise<{ accessToken: string; refreshToken: string }> => {
  const { accessToken, refreshToken } = await createSession(user, { adminFactorVerified: true });

  if (audience === "admin") {
    setAdminAuthCookie(res, accessToken);
    setAdminRefreshCookie(res, refreshToken);
  } else {
    clearAdminAuthCookie(res);
    setAuthCookie(res, accessToken);
    setRefreshCookie(res, refreshToken);
  }

  return { accessToken, refreshToken };
};

const buildAdminLoginPayload = (accessToken: string, refreshToken: string, user: SessionUser) => ({
  message: "تم تسجيل الدخول كمدير للنظام بنجاح",
  token: accessToken,
  refreshToken,
  user: {
    id: user.id,
    email: user.email,
    name: `${user.firstName || ""} ${user.lastName || ""}`.trim() || "مدير النظام",
    role: user.role,
  },
});

const buildAppLoginPayload = (
  accessToken: string,
  refreshToken: string,
  user: SessionUser,
) => ({
  message: "Login successful",
  token: accessToken,
  refreshToken,
  role: user.role,
  permissions: user.permissions ?? [],
  tenantId: user.tenantId,
  subdomain: user.tenant?.subdomain,
  firstName: user.firstName,
  isSuspended: user.isSuspended,
  handoffCode: createHandoffCode(accessToken, refreshToken, user.role, user.firstName),
});

const buildLoginPayload = (
  audience: TwoFactorAudience,
  accessToken: string,
  refreshToken: string,
  user: SessionUser,
) =>
  audience === "admin"
    ? buildAdminLoginPayload(accessToken, refreshToken, user)
    : buildAppLoginPayload(accessToken, refreshToken, user);

/**
 * Completes a login that was paused for the email second factor. Accepts the
 * current emailed 6-digit code only. Historical backup codes are not accepted.
 */
export const verifyTwoFactorLogin = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const challengeToken = typeof req.body?.challengeToken === "string" ? req.body.challengeToken.trim() : "";
    const code = typeof req.body?.code === "string" ? req.body.code.trim() : "";

    if (!challengeToken || !code) {
      res.status(400).json({ error: "رمز التحدي وكود التحقق مطلوبان." });
      return;
    }

    const payload = verifyLoginChallenge(challengeToken);
    if (!payload || payload.purpose !== "email" || !env.REQUIRE_2FA_FOR_SUPER_ADMIN) {
      res.status(401).json({ error: "انتهت صلاحية جلسة التحقق. يرجى تسجيل الدخول من جديد." });
      return;
    }

    const user = await findSuperAdmin(payload.userId);
    if (!user || user.adminPasskeysEnabled || user.isSuspended || !matchesPendingLoginChallenge(payload, user)) {
      res.status(401).json({ error: "انتهت صلاحية جلسة التحقق. يرجى تسجيل الدخول من جديد." });
      return;
    }

    if (user.loginLockedUntil && user.loginLockedUntil > new Date()) {
      const remainingMin = Math.ceil((user.loginLockedUntil.getTime() - Date.now()) / 60_000);
      res.status(429).json({
        error: `تم تعليق تسجيل الدخول مؤقتاً بسبب محاولات فاشلة متكررة. يرجى المحاولة بعد ${remainingMin} دقيقة.`,
      });
      return;
    }

    const codeUsable =
      Boolean(user.loginOtpCodeHash) &&
      Boolean(user.loginOtpExpiresAt) &&
      user.loginOtpExpiresAt! > new Date();

    const codeOk = codeUsable && verifyLoginOtpHash(user.id, user.loginOtpCodeHash, code);

    if (!codeOk) {
      const failure = await recordSuperAdminLoginFailure(user.id, { hash: user.loginOtpCodeHash!, email: true });
      if (failure.status !== "recorded") {
        res.status(failure.status === "locked" ? 429 : 401).json({
          error: failure.status === "locked" ? "تم تعليق تسجيل الدخول مؤقتاً بسبب محاولات فاشلة متكررة." : "انتهت صلاحية جلسة التحقق. يرجى تسجيل الدخول من جديد.",
        });
        return;
      }

      audit("AUTH_2FA_FAILURE", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
        reason: failure.invalidateCode ? "code_invalidated_after_attempts" : "invalid_code",
        attempts: failure.attempts,
      });

      res.status(401).json({
        error: "الكود غير صحيح أو منتهي الصلاحية. يمكنك طلب كود جديد.",
        code: "LOGIN_OTP_INVALID",
      });
      return;
    }

    const consumed = await prisma.user.updateMany({
      where: { id: user.id, role: "SUPER_ADMIN", adminPasskeysEnabled: false, loginOtpCodeHash: user.loginOtpCodeHash, loginOtpExpiresAt: { gt: new Date() }, deletedAt: null, isSuspended: false,
        OR: [{ loginLockedUntil: null }, { loginLockedUntil: { lte: new Date() } }] },
      data: {
        loginOtpCodeHash: null,
        loginOtpExpiresAt: null,
        loginOtpAttempts: 0,
        loginOtpBackupCodes: [],
        loginFailedAttempts: 0,
        loginLockedUntil: null,
        lastLoginAttempt: null,
      },
    });

    if (consumed.count !== 1) {
      res.status(401).json({ error: "انتهت صلاحية جلسة التحقق. يرجى تسجيل الدخول من جديد." });
      return;
    }

    audit("AUTH_2FA_SUCCESS", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
      method: "email",
    });

    const { accessToken, refreshToken } = await issueSession(res, user, payload.audience);

    res.json({
      ...buildLoginPayload(payload.audience, accessToken, refreshToken, user),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Sends a fresh login code to the account email. Enforces the per-account
 * cooldown (the route adds a per-IP rate limit on top).
 */
export const resendLoginOtp = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const challengeToken = typeof req.body?.challengeToken === "string" ? req.body.challengeToken.trim() : "";

    if (!challengeToken) {
      res.status(400).json({ error: "رمز التحدي مطلوب." });
      return;
    }

    const payload = verifyLoginChallenge(challengeToken);
    if (!payload || payload.purpose !== "email" || !env.REQUIRE_2FA_FOR_SUPER_ADMIN) {
      res.status(401).json({ error: "انتهت صلاحية جلسة التحقق. يرجى تسجيل الدخول من جديد." });
      return;
    }

    const user = await findSuperAdmin(payload.userId);
    if (!user || user.adminPasskeysEnabled || user.isSuspended || !matchesPendingLoginChallenge(payload, user)) {
      res.status(401).json({ error: "انتهت صلاحية جلسة التحقق. يرجى تسجيل الدخول من جديد." });
      return;
    }

    if (user.loginLockedUntil && user.loginLockedUntil > new Date()) {
      const remainingMin = Math.ceil((user.loginLockedUntil.getTime() - Date.now()) / 60_000);
      res.status(429).json({
        error: `تم تعليق تسجيل الدخول مؤقتاً بسبب محاولات فاشلة متكررة. يرجى المحاولة بعد ${remainingMin} دقيقة.`,
      });
      return;
    }

    const lastSentAt = user.loginOtpLastSentAt?.getTime() ?? 0;
    const elapsed = Date.now() - lastSentAt;

    if (elapsed < LOGIN_OTP_RESEND_COOLDOWN_MS) {
      res.status(429).json({
        error: "انتظر قليلاً قبل طلب كود جديد.",
        retryAfterSeconds: Math.ceil((LOGIN_OTP_RESEND_COOLDOWN_MS - elapsed) / 1000),
      });
      return;
    }

    const code = generateLoginOtp();

    const resent = await prisma.user.updateMany({
      where: { id: user.id, role: "SUPER_ADMIN", adminPasskeysEnabled: false, loginOtpCodeHash: user.loginOtpCodeHash, loginOtpExpiresAt: { gt: new Date() }, deletedAt: null, isSuspended: false,
        OR: [{ loginLockedUntil: null }, { loginLockedUntil: { lte: new Date() } }] },
      data: {
        loginOtpCodeHash: bindLoginOtpHash(payload.nonce, user.id, code),
        loginOtpExpiresAt: new Date(Date.now() + LOGIN_OTP_TTL_MS),
        loginOtpAttempts: 0,
        loginOtpLastSentAt: new Date(),
      },
    });

    if (resent.count !== 1) {
      res.status(401).json({ error: "انتهت صلاحية جلسة التحقق. يرجى تسجيل الدخول من جديد." });
      return;
    }

    await sendLoginOtpEmail(user.email, code, user.firstName ?? undefined);

    audit("AUTH_2FA_CODE_RESENT", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
      method: "email",
    });

    res.json({
      message: "تم إرسال كود جديد إلى بريدك الإلكتروني.",
      emailMasked: maskEmail(user.email),
      cooldownSeconds: Math.ceil(LOGIN_OTP_RESEND_COOLDOWN_MS / 1000),
    });
  } catch (error) {
    next(error);
  }
};

/** Email authentication no longer supports generating recovery codes. */
export const generateBackupCodesForSession = async (_req: Request, res: Response): Promise<void> => {
  res.status(410).json({code:"BACKUP_CODES_DISABLED",error:"تم إلغاء أكواد الاسترداد. استخدم كود البريد لتسجيل الدخول."});
};

export const getTwoFactorStatus = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { email: true, loginOtpBackupCodes: true },
    });

    if (!user) {
      res.status(404).json({ error: "المستخدم غير موجود." });
      return;
    }

    res.json({
      enabled: env.REQUIRE_2FA_FOR_SUPER_ADMIN,
      method: "email",
      email: user.email,
      backupCodesRemaining: 0,
      backupCodesEnabled: false,
    });
  } catch (error) {
    next(error);
  }
};
