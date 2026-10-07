import { NextFunction, Request, Response } from "express";
import bcrypt from "bcrypt";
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
  LOGIN_OTP_MAX_ATTEMPTS,
  LOGIN_OTP_RESEND_COOLDOWN_MS,
  LOGIN_OTP_TTL_MS,
  generateBackupCodes,
  generateLoginOtp,
  hashBackupCode,
  bindLoginOtpHash,
  matchesPendingLoginChallenge,
  maskEmail,
  verifyAndConsumeBackupCode,
  verifyLoginOtpHash,
} from "../utils/loginOtp";

const MAX_2FA_ACCOUNT_ATTEMPTS = 10;
const ACCOUNT_LOCKOUT_MS = 30 * 60 * 1000; // 30 minutes

const findSuperAdmin = (userId: string) =>
  prisma.user.findFirst({
    where: { id: userId, role: "SUPER_ADMIN", deletedAt: null },
    include: { tenant: true },
  });

type SessionUser = NonNullable<Awaited<ReturnType<typeof findSuperAdmin>>>;

const issueSession = async (
  res: Response,
  user: { id: string; role: string; tenantId: string | null },
  audience: TwoFactorAudience,
): Promise<{ accessToken: string; refreshToken: string }> => {
  const { accessToken, refreshToken } = await createSession(user);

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
 * emailed 6-digit code or a saved backup code (single use).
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
    if (!user || user.isSuspended || !matchesPendingLoginChallenge(payload, user)) {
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

    let consumedBackupCodes: string[] | null = null;
    if (!codeOk) {
      const backup = verifyAndConsumeBackupCode(user.loginOtpBackupCodes, code);
      if (backup.matched) consumedBackupCodes = backup.remainingHashes;
    }

    if (!codeOk && !consumedBackupCodes) {
      const otpAttempts = (user.loginOtpAttempts || 0) + 1;
      const accountAttempts = (user.loginFailedAttempts || 0) + 1;
      const invalidateCode = otpAttempts >= LOGIN_OTP_MAX_ATTEMPTS;

      const updateData: Record<string, unknown> = {
        loginOtpAttempts: invalidateCode ? 0 : otpAttempts,
        loginFailedAttempts: accountAttempts,
        lastLoginAttempt: new Date(),
        ...(invalidateCode ? { loginOtpCodeHash: null, loginOtpExpiresAt: null } : {}),
      };

      if (accountAttempts >= MAX_2FA_ACCOUNT_ATTEMPTS) {
        updateData.loginLockedUntil = new Date(Date.now() + ACCOUNT_LOCKOUT_MS);
      }

      await prisma.user.update({ where: { id: user.id }, data: updateData });

      audit("AUTH_2FA_FAILURE", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
        reason: invalidateCode ? "code_invalidated_after_attempts" : "invalid_code",
        attempts: accountAttempts,
      });

      res.status(401).json({
        error: "الكود غير صحيح أو منتهي الصلاحية. يمكنك طلب كود جديد.",
        code: "LOGIN_OTP_INVALID",
      });
      return;
    }

    let backupCodes = consumedBackupCodes ?? user.loginOtpBackupCodes;
    let newBackupCodes: string[] | null = null;

    if (backupCodes.length === 0) {
      newBackupCodes = generateBackupCodes();
      backupCodes = newBackupCodes.map(hashBackupCode);
    }

    const consumed = await prisma.user.updateMany({
      where: { id: user.id, loginOtpCodeHash: user.loginOtpCodeHash, loginOtpExpiresAt: { gt: new Date() }, deletedAt: null, isSuspended: false },
      data: {
        loginOtpCodeHash: null,
        loginOtpExpiresAt: null,
        loginOtpAttempts: 0,
        loginOtpBackupCodes: backupCodes,
        loginFailedAttempts: 0,
        loginLockedUntil: null,
        lastLoginAttempt: null,
      },
    });

    if (consumed.count !== 1) {
      res.status(401).json({ error: "انتهت صلاحية جلسة التحقق. يرجى تسجيل الدخول من جديد." });
      return;
    }

    if (newBackupCodes) {
      audit("AUTH_2FA_BACKUP_CODES_ISSUED", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
        count: newBackupCodes.length,
      });
    }

    audit("AUTH_2FA_SUCCESS", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
      method: consumedBackupCodes ? "backup_code" : "email",
    });

    const { accessToken, refreshToken } = await issueSession(res, user, payload.audience);

    res.json({
      ...buildLoginPayload(payload.audience, accessToken, refreshToken, user),
      ...(newBackupCodes ? { backupCodes: newBackupCodes } : {}),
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
    if (!user || user.isSuspended || !matchesPendingLoginChallenge(payload, user)) {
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
      where: { id: user.id, loginOtpCodeHash: user.loginOtpCodeHash, loginOtpExpiresAt: { gt: new Date() }, deletedAt: null, isSuspended: false },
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

/**
 * Generates a fresh set of one-time backup codes for the authenticated admin.
 * Requires the account password, so a hijacked session alone cannot replace
 * (or invalidate) the recovery codes.
 */
export const generateBackupCodesForSession = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const password = typeof req.body?.password === "string" ? req.body.password : "";

    if (!password) {
      res.status(400).json({ error: "كلمة المرور مطلوبة." });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { id: true, role: true, tenantId: true, passwordHash: true },
    });

    if (!user) {
      res.status(404).json({ error: "المستخدم غير موجود." });
      return;
    }

    const passwordOk = user.passwordHash ? await bcrypt.compare(password, user.passwordHash) : false;

    if (!passwordOk) {
      audit("AUTH_2FA_FAILURE", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
        reason: "invalid_password_backup_codes",
      });
      res.status(401).json({ error: "كلمة المرور غير صحيحة." });
      return;
    }

    const backupCodes = generateBackupCodes();

    await prisma.user.update({
      where: { id: user.id },
      data: { loginOtpBackupCodes: backupCodes.map(hashBackupCode) },
    });

    audit("AUTH_2FA_BACKUP_CODES_ISSUED", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
      count: backupCodes.length,
      context: "settings",
    });

    res.json({
      message: "تم توليد أكواد احتياطية جديدة. الأكواد السابقة لم تعد صالحة.",
      backupCodes,
    });
  } catch (error) {
    next(error);
  }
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
      backupCodesRemaining: user.loginOtpBackupCodes.length,
    });
  } catch (error) {
    next(error);
  }
};
