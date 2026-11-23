import { grantModuleReceipt, INVALID_MODULE_RECEIPT } from "../utils/paymentEntitlements";
import {lockContentTenant,hasProtectedAccess,rightsConflict} from '../utils/courseRights';
import crypto from "crypto";
import { Request, Response, NextFunction } from "express";
import { prisma } from "@riwaq/database";
import bcrypt from "bcrypt";
import { env } from "../config/env";
import { normalizeTenantSubdomain } from "../middlewares/tenant.middleware";
import { TRIAL_DAYS } from "../config/plans";
import { getPagination, getParam, isNonEmptyString, isWithinMaxLength, LENGTH_LIMITS, normalizeEmail, paginationMeta } from "../utils/request";
import { cacheGet, cacheSet, cacheDelete } from "../utils/cache";
import {
  clearAdminAuthCookie,
  clearImpersonationCookies,
  getImpersonationRefreshJtiCookie,
  getRefreshToken,
  setAdminAuthCookie,
  setAdminRefreshCookie,
  setImpersonationCookie,
  setImpersonationRefreshCookie,
  setImpersonationRefreshJtiCookie,
} from "../utils/authCookies";
import {
  BCRYPT_ROUNDS,
  compareRefreshToken,
  createSession,
  hasSessionAssurance,
  generateRefreshToken,
  getRefreshTokenExpiryDate,
  hashRefreshToken,
  parseRefreshToken,
  signAccessToken,
  signLoginChallenge,
  verifyLoginChallenge,
} from "../utils/authTokens";
import { audit } from "../utils/audit";
import { createLoginChallengeNonce, issueSuperAdminLoginChallenge, LOGIN_OTP_TTL_MS, matchesPendingLoginChallenge, recordSuperAdminLoginFailure } from "../utils/loginOtp";
import { withPresignedReceipt } from "../utils/presign";
import { notifyTeacherSubscriptionApproved, notifyTeacherSubscriptionRejected } from "../utils/email";
import { createHandoffCode } from "../utils/handoff";

const timingSafeStringCompare = (a: string, b: string): boolean => {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

const maskSecret = (val: string | null | undefined): string | null => {
  if (!val) return null;
  if (val.length <= 8) return "••••••••";
  return `${val.slice(0, 4)}••••••••${val.slice(-4)}`;
};

const sanitizeTenantSecrets = <T extends Record<string, any>>(tenant: T): Omit<T, "paymobApiKey" | "paymobSecretKey" | "paymobHmacSecret"> => {
  if (!tenant) return tenant;
  const { paymobApiKey, paymobSecretKey, paymobHmacSecret, ...rest } = tenant;
  return rest;
};

export const enforceSuperAdmin = (req: Request, res: Response, next: NextFunction): void => {
  if (req.user?.role !== "SUPER_ADMIN") {
    res.status(403).json({ error: "Access Denied. Super Admin privileges required." });
    return;
  }
  next();
};

export const loginSuperAdmin = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const email = normalizeEmail(req.body.email);
    const password = req.body.password;

    if (!email || !isNonEmptyString(password)) {
      res.status(400).json({ error: "الرجاء إدخال البريد الإلكتروني وكلمة المرور" });
      return;
    }

    let admin = await prisma.user.findFirst({
      where: { email, role: "SUPER_ADMIN" },
    });

    const bootstrapEmail = env.SUPER_ADMIN_EMAIL ? normalizeEmail(env.SUPER_ADMIN_EMAIL) : null;
    const bootstrapPassword = env.SUPER_ADMIN_PASSWORD;
    const canBootstrap = env.ALLOW_SUPER_ADMIN_BOOTSTRAP && bootstrapEmail && bootstrapPassword;

    if (!admin && canBootstrap && email === bootstrapEmail && timingSafeStringCompare(password, bootstrapPassword)) {
      // SEC: Do not bootstrap an admin account without 2FA or a configured PIN
      const hasConfiguredPin = Boolean(env.ADMIN_SECURITY_PIN && env.ADMIN_SECURITY_PIN.trim().length >= 6);
      if (!env.REQUIRE_2FA_FOR_SUPER_ADMIN && !hasConfiguredPin) {
        audit("ADMIN_BOOTSTRAP", { req }, { success: false, reason: "missing_2fa_and_pin" });
        res.status(403).json({
          error: "لا يمكن تهيئة حساب المشرف العام بدون تفعيل التحقق بخطوتين (REQUIRE_2FA_FOR_SUPER_ADMIN) أو ضبط رمز الأمان (ADMIN_SECURITY_PIN بطول 6 خانات على الأقل).",
        });
        return;
      }

      admin = await prisma.user.create({
        data: {
          email,
          passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS),
          firstName: env.SUPER_ADMIN_FIRST_NAME,
          lastName: env.SUPER_ADMIN_LAST_NAME,
          role: "SUPER_ADMIN",
          adminSecurityPinHash: hasConfiguredPin ? await bcrypt.hash(env.ADMIN_SECURITY_PIN.trim(), BCRYPT_ROUNDS) : null,
        },
      });
      // Auto-close the bootstrap window in this process after the first
      // successful creation so the flag can never be replayed to create
      // additional super admins or extend the credential's lifetime.
      env.ALLOW_SUPER_ADMIN_BOOTSTRAP = false;
    }

    if (!admin || admin.isSuspended || admin.deletedAt) {
      audit("ADMIN_LOGIN", { req }, { success: false, reason: "admin_unavailable" });
      res.status(401).json({ error: "بيانات الدخول غير صحيحة أو ليس لديك صلاحية مدير النظام" });
      return;
    }

    if (!admin.passwordHash) {
      audit("ADMIN_LOGIN", { req, actorId: admin.id, actorRole: admin.role }, { success: false, reason: "no_password" });
      res.status(401).json({ error: "بيانات الدخول غير صحيحة أو ليس لديك صلاحية مدير النظام" });
      return;
    }

    if (admin.adminPasskeysEnabled) {
      res.status(403).json({ code: "ADMIN_PASSKEY_REQUIRED", error: "Use your administrator passkey to sign in." });
      return;
    }

    // SEC-05: Check account lockout before bcrypt.
    if (admin.loginLockedUntil && admin.loginLockedUntil > new Date()) {
      const remainingMs = admin.loginLockedUntil.getTime() - Date.now();
      const remainingMin = Math.ceil(remainingMs / 60_000);
      audit("ADMIN_LOGIN", { req, actorId: admin.id, actorRole: admin.role }, {
        success: false,
        reason: "account_locked",
        lockedUntil: admin.loginLockedUntil.toISOString(),
      });
      res.status(429).json({
        error: `تم تعليق تسجيل الدخول مؤقتاً بسبب محاولات فاشلة متكررة. يرجى المحاولة بعد ${remainingMin} دقيقة.`,
      });
      return;
    }

    const isMatch = await bcrypt.compare(password, admin.passwordHash);
    if (!isMatch) {
      const failure = await recordSuperAdminLoginFailure(admin.id);
      if (failure.status !== "recorded") {
        res.status(failure.status === "locked" ? 429 : 401).json({ error: "بيانات الدخول غير صحيحة أو تم تعليق تسجيل الدخول مؤقتاً." });
        return;
      }
      audit("ADMIN_LOGIN", { req, actorId: admin.id, actorRole: admin.role }, {
        success: false,
        reason: failure.attempts >= 10 ? "account_locked_threshold" : "invalid_password",
        attempts: failure.attempts,
      });
      res.status(401).json({ error: "بيانات الدخول غير صحيحة أو ليس لديك صلاحية مدير النظام" });
      return;
    }

    // Privileged accounts must clear the email second factor before a session exists.
    if (env.REQUIRE_2FA_FOR_SUPER_ADMIN) {
      const gate = await issueSuperAdminLoginChallenge(admin, "admin");
      if (gate) {
        audit("AUTH_2FA_CODE_SENT", { req, actorId: admin.id, actorRole: admin.role }, {
          method: "email",
        });
        res.json(gate);
        return;
      }
    }

    // Check if a PIN was passed directly in the login body
    const providedPin = typeof req.body.pin === "string" ? req.body.pin.trim() : null;

    // Safe failure if no PIN is configured in either DB (adminSecurityPinHash) or ENV (ADMIN_SECURITY_PIN)
    const hasConfiguredPin = Boolean(admin.adminSecurityPinHash) || Boolean(env.ADMIN_SECURITY_PIN && env.ADMIN_SECURITY_PIN.trim().length >= 6);

    if (!hasConfiguredPin) {
      audit("ADMIN_LOGIN", { req, actorId: admin.id, actorRole: admin.role }, {
        success: false,
        reason: "pin_not_configured",
      });
      res.status(403).json({
        error: "لم يتم ضبط رمز أمان الإدارة السري (Security PIN). يرجى ضبط المتغير ADMIN_SECURITY_PIN أو تهيئة الرمز في النظام.",
      });
      return;
    }

    if (!providedPin) {
      // Issue challenge token and require PIN as step 2
      const nonce = createLoginChallengeNonce();
      await prisma.user.update({
        where: { id: admin.id },
        data: { loginOtpCodeHash: `${nonce}:pin`, loginOtpExpiresAt: new Date(Date.now() + LOGIN_OTP_TTL_MS), loginOtpAttempts: 0 },
      });
      const challengeToken = signLoginChallenge(admin.id, "admin", "pin", nonce);
      res.json({
        requiresPin: true,
        challengeToken,
        emailMasked: admin.email,
        message: "يرجى إدخال رمز أمان الإدارة السري (Security PIN)",
      });
      return;
    }

    // Verify provided PIN directly
    let isPinValid = false;
    if (providedPin && admin.adminSecurityPinHash) {
      isPinValid = await bcrypt.compare(providedPin, admin.adminSecurityPinHash);
    } else if (providedPin && env.ADMIN_SECURITY_PIN && env.ADMIN_SECURITY_PIN.trim().length > 0) {
      isPinValid = providedPin === env.ADMIN_SECURITY_PIN.trim();
    }

    if (!isPinValid || providedPin.length < 6) {
      const failure = await recordSuperAdminLoginFailure(admin.id);
      if (failure.status !== "recorded") {
        res.status(failure.status === "locked" ? 429 : 401).json({
          error: failure.status === "locked" ? "تم تعليق تسجيل الدخول مؤقتاً بسبب محاولات فاشلة متكررة." : "انتهت صلاحية جلسة التحقق. يرجى إعادة تسجيل الدخول.",
        });
        return;
      }

      audit("ADMIN_LOGIN", { req, actorId: admin.id, actorRole: admin.role }, {
        success: false,
        reason: "invalid_security_pin",
        attempts: failure.attempts,
      });
      res.status(401).json({ error: "رمز أمان الإدارة السري (Security PIN) غير صحيح." });
      return;
    }

    const completed = await prisma.user.updateMany({
      where: { id: admin.id, role: "SUPER_ADMIN", adminPasskeysEnabled: false, deletedAt: null, isSuspended: false,
        OR: [{ loginLockedUntil: null }, { loginLockedUntil: { lte: new Date() } }] },
      data: { loginOtpCodeHash: null, loginOtpExpiresAt: null, loginOtpAttempts: 0, loginFailedAttempts: 0, loginLockedUntil: null, lastLoginAttempt: null },
    });
    if (completed.count !== 1) {
      res.status(401).json({ error: "تعذر إتمام تسجيل الدخول. يرجى إعادة المحاولة." });
      return;
    }
    const { accessToken, refreshToken } = await createSession(admin, { adminFactorVerified: true });
    setAdminAuthCookie(res, accessToken);
    setAdminRefreshCookie(res, refreshToken);

    audit("ADMIN_LOGIN", { req, actorId: admin.id, actorRole: admin.role }, { success: true, method: "security_pin" });

    res.json({
      message: "تم تسجيل الدخول كمدير للنظام بنجاح",
      token: accessToken,
      refreshToken,
      user: {
        id: admin.id,
        email: admin.email,
        name: `${admin.firstName || ""} ${admin.lastName || ""}`.trim() || "مدير النظام",
        role: admin.role,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const verifySuperAdminPin = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { challengeToken, pin } = req.body;
    if (!challengeToken || typeof challengeToken !== "string" || !pin || typeof pin !== "string") {
      res.status(400).json({ error: "رمز التحقق ورمز أمان الإدارة مطلوبان." });
      return;
    }

    const payload = verifyLoginChallenge(challengeToken);
    if (!payload || payload.audience !== "admin" || payload.purpose !== "pin" || env.REQUIRE_2FA_FOR_SUPER_ADMIN) {
      res.status(401).json({ error: "انتهت صلاحية جلسة التحقق. يرجى إعادة تسجيل الدخول." });
      return;
    }

    const admin = await prisma.user.findUnique({
      where: { id: payload.userId },
    });

    if (!admin || admin.role !== "SUPER_ADMIN" || admin.isSuspended || admin.deletedAt) {
      res.status(403).json({ error: "غير مصرح لك بالوصول." });
      return;
    }

    if (admin.adminPasskeysEnabled || !matchesPendingLoginChallenge(payload, admin)) {
      res.status(401).json({ error: "انتهت صلاحية جلسة التحقق. يرجى إعادة تسجيل الدخول." });
      return;
    }

    if (admin.loginLockedUntil && admin.loginLockedUntil > new Date()) {
      const remainingMs = admin.loginLockedUntil.getTime() - Date.now();
      const remainingMin = Math.ceil(remainingMs / 60_000);
      res.status(429).json({
        error: `تم تعليق تسجيل الدخول مؤقتاً بسبب محاولات فاشلة متكررة. يرجى المحاولة بعد ${remainingMin} دقيقة.`,
      });
      return;
    }

    const cleanPin = pin.trim();
    const hasConfiguredPin = Boolean(admin.adminSecurityPinHash) || Boolean(env.ADMIN_SECURITY_PIN && env.ADMIN_SECURITY_PIN.trim().length >= 6);

    if (!hasConfiguredPin) {
      audit("ADMIN_LOGIN", { req, actorId: admin.id, actorRole: admin.role }, {
        success: false,
        reason: "pin_not_configured",
      });
      res.status(403).json({
        error: "لم يتم ضبط رمز أمان الإدارة السري (Security PIN). يرجى ضبط المتغير ADMIN_SECURITY_PIN أو تهيئة الرمز في النظام.",
      });
      return;
    }

    let isPinValid = false;
    if (admin.adminSecurityPinHash) {
      isPinValid = await bcrypt.compare(cleanPin, admin.adminSecurityPinHash);
    } else if (env.ADMIN_SECURITY_PIN && env.ADMIN_SECURITY_PIN.trim().length > 0) {
      isPinValid = cleanPin === env.ADMIN_SECURITY_PIN.trim();
    }

    if (!isPinValid || cleanPin.length < 6) {
      const failure = await recordSuperAdminLoginFailure(admin.id, { hash: admin.loginOtpCodeHash!, email: false });
      if (failure.status !== "recorded") {
        res.status(failure.status === "locked" ? 429 : 401).json({
          error: failure.status === "locked" ? "تم تعليق تسجيل الدخول مؤقتاً بسبب محاولات فاشلة متكررة." : "انتهت صلاحية جلسة التحقق. يرجى إعادة تسجيل الدخول.",
        });
        return;
      }

      audit("ADMIN_LOGIN", { req, actorId: admin.id, actorRole: admin.role }, {
        success: false,
        reason: "invalid_security_pin",
        attempts: failure.attempts,
      });
      res.status(401).json({ error: "رمز أمان الإدارة السري (Security PIN) غير صحيح." });
      return;
    }

    const consumed = await prisma.user.updateMany({
      where: { id: admin.id, role: "SUPER_ADMIN", adminPasskeysEnabled: false, loginOtpCodeHash: admin.loginOtpCodeHash, loginOtpExpiresAt: { gt: new Date() }, deletedAt: null, isSuspended: false,
        OR: [{ loginLockedUntil: null }, { loginLockedUntil: { lte: new Date() } }] },
      data: { loginOtpCodeHash: null, loginOtpExpiresAt: null, loginOtpAttempts: 0, loginFailedAttempts: 0, loginLockedUntil: null, lastLoginAttempt: null },
    });
    if (consumed.count !== 1) {
      res.status(401).json({ error: "انتهت صلاحية جلسة التحقق. يرجى إعادة تسجيل الدخول." });
      return;
    }

    const { accessToken, refreshToken } = await createSession(admin, { adminFactorVerified: true });
    setAdminAuthCookie(res, accessToken);
    setAdminRefreshCookie(res, refreshToken);

    audit("ADMIN_LOGIN", { req, actorId: admin.id, actorRole: admin.role }, { success: true, method: "security_pin" });

    res.json({
      message: "تم تسجيل الدخول كمدير للنظام بنجاح",
      token: accessToken,
      refreshToken,
      user: {
        id: admin.id,
        email: admin.email,
        name: `${admin.firstName || ""} ${admin.lastName || ""}`.trim() || "مدير النظام",
        role: admin.role,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateSuperAdminPin = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const adminUser = req.user;
    if (!adminUser || adminUser.role !== "SUPER_ADMIN") {
      res.status(403).json({ error: "غير مصرح لك بتعديل رمز الأمان." });
      return;
    }

    const { newPin } = req.body;
    if (!newPin) {
      res.status(400).json({ error: "رمز الأمان الجديد مطلوب." });
      return;
    }

    const cleanPin = String(newPin).trim();
    if (cleanPin.length < 6 || cleanPin.length > 32) {
      res.status(400).json({ error: "رمز الأمان يجب أن يتكون من 6 إلى 32 خانة." });
      return;
    }

    const admin = await prisma.user.findUnique({
      where: { id: adminUser.id },
    });

    if (!admin) {
      res.status(404).json({ error: "تعذر العثور على حساب المدير." });
      return;
    }

    const newPinHash = await bcrypt.hash(cleanPin, BCRYPT_ROUNDS);
    await prisma.user.update({
      where: { id: admin.id },
      data: { adminSecurityPinHash: newPinHash },
    });

    audit("ADMIN_PIN_UPDATED", { req, actorId: admin.id, actorRole: admin.role }, { success: true });

    res.json({ message: "تم تحديث رمز أمان الإدارة السري بنجاح." });
  } catch (error) {
    next(error);
  }
};

export const getSuperAdminPinStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const adminUser = req.user;
    if (!adminUser || adminUser.role !== "SUPER_ADMIN") {
      res.status(403).json({ error: "غير مصرح." });
      return;
    }
    const admin = await prisma.user.findUnique({
      where: { id: adminUser.id },
      select: { adminSecurityPinHash: true },
    });
    res.json({
      isCustomPinSet: Boolean(admin?.adminSecurityPinHash),
    });
  } catch (error) {
    next(error);
  }
};

export const refreshAdminAccessToken = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const rawRefreshToken = getRefreshToken(req);
    if (!rawRefreshToken || typeof rawRefreshToken !== "string") {
      res.status(401).json({ error: "Unauthorized: Admin refresh token missing" });
      return;
    }

    const parsed = parseRefreshToken(rawRefreshToken);
    if (!parsed) {
      audit("ADMIN_REFRESH_FAILURE", { req }, { reason: "malformed_token" });
      res.status(401).json({ error: "Unauthorized: Invalid admin refresh token" });
      return;
    }

    const { jti, secret } = parsed;

    const tokenRecord = await prisma.refreshToken.findUnique({
      where: { jti },
      include: { user: true },
    });

    if (!tokenRecord || tokenRecord.revokedAt || tokenRecord.expiresAt <= new Date() || tokenRecord.user.role !== "SUPER_ADMIN") {
      const reuseOfRotatedToken = !!tokenRecord?.replacedByJti;
      const isWithinGraceWindow = Boolean(
        tokenRecord?.revokedAt &&
        (Date.now() - new Date(tokenRecord.revokedAt).getTime() < 30_000)
      );

      // Only revoke family if an old rotated token is being reused AFTER the grace window (genuine replay attack)
      if (reuseOfRotatedToken && !isWithinGraceWindow) {
        await prisma.refreshToken.updateMany({
          where: { userId: tokenRecord!.userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      // If within grace window, serve the replacement session so concurrent requests/tabs succeed
      if (reuseOfRotatedToken && isWithinGraceWindow && tokenRecord?.replacedByJti) {
        const replacement = await prisma.refreshToken.findUnique({
          where: { jti: tokenRecord.replacedByJti },
        });
        if (replacement && !replacement.revokedAt && replacement.expiresAt > new Date()) {
          const accessToken = signAccessToken({
            id: tokenRecord.user.id,
            role: tokenRecord.user.role as any,
            tenantId: tokenRecord.user.tenantId,
            sessionVersion: tokenRecord.user.sessionVersion,
            adminFactorVersion: 1,
          });
          setAdminAuthCookie(res, accessToken);
          res.json({
            message: "Admin token refreshed",
            token: accessToken,
            refreshToken: rawRefreshToken,
            role: tokenRecord.user.role,
            firstName: tokenRecord.user.firstName,
          });
          return;
        }
      }

      audit("ADMIN_REFRESH_FAILURE", { req }, {
        reason: tokenRecord
          ? tokenRecord.revokedAt
            ? reuseOfRotatedToken
              ? "reuse_of_rotated_token"
              : "revoked"
            : tokenRecord.expiresAt <= new Date()
              ? "expired"
              : "role_not_super_admin"
          : "jti_not_found",
        familyRevoked: reuseOfRotatedToken && !isWithinGraceWindow,
      });
      res.status(401).json({ error: "Unauthorized: Invalid admin refresh token" });
      return;
    }

    const isValid = await compareRefreshToken(secret, tokenRecord.tokenHash);
    if (!isValid) {
      audit("ADMIN_REFRESH_FAILURE", { req, actorId: tokenRecord.user.id, actorRole: tokenRecord.user.role }, {
        reason: "hash_mismatch",
      });
      res.status(401).json({ error: "Unauthorized: Invalid admin refresh token" });
      return;
    }

    const user = tokenRecord.user;
    const rotationResult = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${user.id} FOR UPDATE`;
      const live = await tx.user.findUnique({ where: { id: user.id } });
      if (!live || live.deletedAt || live.isSuspended || live.role !== user.role || live.tenantId !== user.tenantId ||
          !hasSessionAssurance(live, tokenRecord)) return { invalidContext: true };
      const assurance = { sessionVersion: live.sessionVersion, adminFactorVersion: tokenRecord.adminFactorVersion ?? undefined };
      const { jti: newJti, secret: newSecret, token: newRefreshToken } = generateRefreshToken();
      const { count } = await tx.refreshToken.updateMany({
        where: { id: tokenRecord.id, revokedAt: null },
        data: { revokedAt: new Date(), replacedByJti: newJti },
      });
      if (count === 0) {
        return { replayed: true };
      }

      const newRefreshTokenHash = await hashRefreshToken(newSecret);

      await tx.refreshToken.create({
        data: {
          jti: newJti,
          tokenHash: newRefreshTokenHash,
          userId: user.id,
          expiresAt: getRefreshTokenExpiryDate(),
          ...assurance,
        },
      });

      const accessToken = signAccessToken({
        id: user.id,
        role: user.role,
        tenantId: user.tenantId,
        ...assurance,
      });

      return { accessToken, refreshToken: newRefreshToken };
    });

    if ("invalidContext" in rotationResult) {
      audit("ADMIN_REFRESH_FAILURE", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, { reason: "session_context_or_factor_invalid" });
      res.status(401).json({ error: "Unauthorized: Session context or required factor is no longer valid" });
      return;
    }

    if ("replayed" in rotationResult) {
      // Reuse of an admin refresh token indicates theft: revoke the whole
      // session family for this super admin.
      await prisma.refreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      audit("ADMIN_REFRESH_FAILURE", { req, actorId: user.id, actorRole: user.role }, {
        reason: "concurrent_reuse",
        familyRevoked: true,
      });
      res.status(401).json({ error: "Unauthorized: Refresh token has already been used" });
      return;
    }

    const { accessToken, refreshToken: newRefreshToken } = rotationResult;

    setAdminAuthCookie(res, accessToken);
    setAdminRefreshCookie(res, newRefreshToken);

    audit("ADMIN_REFRESH", { req, actorId: user.id, actorRole: user.role });

    res.json({
      message: "Admin token refreshed",
      token: accessToken,
      refreshToken: newRefreshToken,
      role: user.role,
      firstName: user.firstName,
    });
  } catch (error) {
    next(error);
  }
};

export const logoutSuperAdmin = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userId = req.user?.id;
    const userRole = req.user?.role;
    if (userId) {
      await prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    // If the admin was impersonating a teacher, revoke the specific impersonated
    // refresh token so the impersonated session cannot outlive the admin session.
    const impersonatedJti = getImpersonationRefreshJtiCookie(req);
    if (impersonatedJti) {
      await prisma.refreshToken.updateMany({
        where: { jti: impersonatedJti, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    audit("AUTH_LOGOUT", { req, actorId: userId, actorRole: userRole });
    clearAdminAuthCookie(res);
    clearImpersonationCookies(req, res);
    res.json({ message: "تم تسجيل خروج مدير النظام بنجاح" });
  } catch (error) {
    next(error);
  }
};

export const getPlatformMetrics = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const [
      totalTenants,
      activeTenants,
      suspendedTenants,
      totalStudents,
      totalTeachers,
      totalCourses,
      totalLessons,
      approvedPayments,
      approvedSubscriptionPayments,
      pendingReceiptsCount,
      pendingSubscriptionsCount,
      openSupportTicketsCount,
      planCountsRaw,
      recentTenants,
    ] = await Promise.all([
      prisma.tenant.count(),
      prisma.tenant.count({ where: { status: "ACTIVE" } }),
      prisma.tenant.count({ where: { status: "SUSPENDED" } }),
      prisma.user.count({ where: { role: "STUDENT", deletedAt: null } }),
      prisma.user.count({ where: { role: { in: ["TENANT_ADMIN", "INSTRUCTOR"] }, deletedAt: null } }),
      prisma.course.count({ where: { deletedAt: null } }),
      prisma.lesson.count({ where: { deletedAt: null } }),
      prisma.paymentReceipt.aggregate({
        where: { status: "APPROVED" },
        _sum: { amount: true },
      }),
      prisma.subscriptionPayment.aggregate({
        where: { status: "APPROVED" },
        _sum: { amount: true },
      }),
      prisma.paymentReceipt.count({ where: { status: "PENDING" } }),
      prisma.subscriptionPayment.count({ where: { status: "PENDING" } }),
      prisma.supportTicket.count({ where: { status: "OPEN" } }),
      prisma.tenant.groupBy({
        by: ["plan"],
        _count: { _all: true },
      }),
      prisma.tenant.findMany({
        take: 6,
        orderBy: { createdAt: "desc" },
        include: {
          users: {
            where: { role: "TENANT_ADMIN" },
            select: { firstName: true, lastName: true, email: true, avatarUrl: true },
          },
          _count: {
            select: {
              users: { where: { role: "STUDENT", deletedAt: null } },
              courses: { where: { deletedAt: null } },
            },
          },
        },
      }),
    ]);

    const planCounts: Record<string, number> = {
      FREE: 0,
      BASIC: 0,
      PRO: 0,
      ULTRA: 0,
    };
    for (const item of planCountsRaw) {
      if (item.plan) {
        planCounts[item.plan] = (planCounts[item.plan] || 0) + item._count._all;
      }
    }

    res.json({
      metrics: {
        totalTenants,
        activeTenants,
        suspendedTenants,
        totalStudents,
        totalTeachers,
        totalCourses,
        totalLessons,
        totalRevenue: Number(approvedPayments._sum.amount) || 0,
        totalSubscriptionRevenue: Number(approvedSubscriptionPayments._sum.amount) || 0,
        pendingReceiptsCount,
        pendingSubscriptionsCount,
        openSupportTicketsCount,
        planCounts,
        recentTenants: recentTenants.map(sanitizeTenantSecrets),
      },
    });
  } catch (error) {
    next(error);
  }
};

const RECEIPT_STATUSES = ["PENDING", "APPROVED", "REJECTED", "REFUNDED"] as const;

const parseDateBound = (value: unknown, endOfDay = false): Date | undefined => {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const date = new Date(value.trim());
  if (Number.isNaN(date.getTime())) return undefined;
  if (endOfDay) date.setHours(23, 59, 59, 999);
  return date;
};

const percentChange = (current: number, previous: number): number | null => {
  if (previous === 0) return current === 0 ? 0 : null;
  return Number((((current - previous) / previous) * 100).toFixed(1));
};

const ARABIC_MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

const buildMonthRanges = (count: number): { label: string; start: Date; end: Date }[] => {
  const now = new Date();
  const ranges: { label: string; start: Date; end: Date }[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
    ranges.push({ label: ARABIC_MONTHS[start.getMonth()], start, end });
  }
  return ranges;
};

export const getFinanceSummary = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const now = new Date();
    const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const nextMonthStart = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const prevMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const months = buildMonthRanges(6);

    const approvedInRange = (start: Date, end: Date) => ({
      status: "APPROVED" as const,
      OR: [
        { reviewedAt: { gte: start, lt: end } },
        { reviewedAt: null, createdAt: { gte: start, lt: end } },
      ],
    });

    const [
      platformTotal,
      platformThisMonth,
      platformPrevMonth,
      academiesTotal,
      academiesThisMonth,
      academiesPrevMonth,
      studentPending,
      subPending,
      studentRejected,
      subRejected,
      studentApproved,
      subApproved,
      studentMonthly,
      subMonthly,
    ] = await Promise.all([
      prisma.subscriptionPayment.aggregate({ where: { status: "APPROVED" }, _sum: { amount: true } }),
      prisma.subscriptionPayment.aggregate({ where: approvedInRange(thisMonthStart, nextMonthStart), _sum: { amount: true } }),
      prisma.subscriptionPayment.aggregate({ where: approvedInRange(prevMonthStart, thisMonthStart), _sum: { amount: true } }),
      prisma.paymentReceipt.aggregate({ where: { status: "APPROVED" }, _sum: { amount: true } }),
      prisma.paymentReceipt.aggregate({ where: approvedInRange(thisMonthStart, nextMonthStart), _sum: { amount: true } }),
      prisma.paymentReceipt.aggregate({ where: approvedInRange(prevMonthStart, thisMonthStart), _sum: { amount: true } }),
      prisma.paymentReceipt.count({ where: { status: "PENDING" } }),
      prisma.subscriptionPayment.count({ where: { status: "PENDING" } }),
      prisma.paymentReceipt.count({ where: { status: "REJECTED" } }),
      prisma.subscriptionPayment.count({ where: { status: "REJECTED" } }),
      prisma.paymentReceipt.count({ where: { status: "APPROVED" } }),
      prisma.subscriptionPayment.count({ where: { status: "APPROVED" } }),
      Promise.all(months.map((m) => prisma.paymentReceipt.aggregate({ where: approvedInRange(m.start, m.end), _sum: { amount: true } }))),
      Promise.all(months.map((m) => prisma.subscriptionPayment.aggregate({ where: approvedInRange(m.start, m.end), _sum: { amount: true } }))),
    ]);

    const amountOf = (row: { _sum: { amount: unknown } }) => Number(row._sum.amount || 0);
    const platformThis = amountOf(platformThisMonth);
    const platformPrev = amountOf(platformPrevMonth);
    const academiesThis = amountOf(academiesThisMonth);
    const academiesPrev = amountOf(academiesPrevMonth);

    res.json({
      summary: {
        platform: {
          total: amountOf(platformTotal),
          thisMonth: platformThis,
          lastMonth: platformPrev,
          changePercent: percentChange(platformThis, platformPrev),
          approvedCount: subApproved,
          pendingCount: subPending,
          rejectedCount: subRejected,
        },
        academies: {
          total: amountOf(academiesTotal),
          thisMonth: academiesThis,
          lastMonth: academiesPrev,
          changePercent: percentChange(academiesThis, academiesPrev),
          approvedCount: studentApproved,
          pendingCount: studentPending,
          rejectedCount: studentRejected,
        },
        months: months.map((m, i) => ({
          label: m.label,
          platform: amountOf(subMonthly[i]),
          academies: amountOf(studentMonthly[i]),
        })),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getPlatformReports = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const monthsCount = [3, 6, 12].includes(Number(req.query.months)) ? Number(req.query.months) : 6;
    const cacheKey = `admin:platform-reports:${monthsCount}`;
    // The dashboard refresh button appends ?fresh=1 to bypass the cache.
    if (String(req.query.fresh || "") === "1") {
      cacheDelete(cacheKey);
    }
    const cached = cacheGet<any>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const months = buildMonthRanges(monthsCount);

    const [
      revenueByMonth,
      subscriptionByMonth,
      studentsByMonth,
      teachersByMonth,
      tenantsByMonth,
      plansDistribution,
      receiptsByStatus,
      subscriptionPaymentsByStatus,
      approvedByTenant,
    ] = await Promise.all([
      Promise.all(months.map((m) =>
        prisma.paymentReceipt.aggregate({
          where: {
            status: "APPROVED",
            // Recognise revenue in the month the receipt was approved; receipts
            // approved before reviewedAt existed fall back to their submission date.
            OR: [
              { reviewedAt: { gte: m.start, lt: m.end } },
              { reviewedAt: null, createdAt: { gte: m.start, lt: m.end } },
            ],
          },
          _sum: { amount: true },
        })
      )),
      Promise.all(months.map((m) =>
        prisma.subscriptionPayment.aggregate({
          where: {
            status: "APPROVED",
            OR: [
              { reviewedAt: { gte: m.start, lt: m.end } },
              { reviewedAt: null, createdAt: { gte: m.start, lt: m.end } },
            ],
          },
          _sum: { amount: true },
        })
      )),
      Promise.all(months.map((m) =>
        prisma.user.count({ where: { role: "STUDENT", deletedAt: null, createdAt: { gte: m.start, lt: m.end } } })
      )),
      Promise.all(months.map((m) =>
        prisma.user.count({
          where: { role: { in: ["TENANT_ADMIN", "INSTRUCTOR"] }, deletedAt: null, createdAt: { gte: m.start, lt: m.end } },
        })
      )),
      Promise.all(months.map((m) =>
        prisma.tenant.count({ where: { createdAt: { gte: m.start, lt: m.end } } })
      )),
      prisma.tenant.groupBy({ by: ["plan"], _count: { _all: true } }),
      prisma.paymentReceipt.groupBy({ by: ["status"], _count: { _all: true }, _sum: { amount: true } }),
      prisma.subscriptionPayment.groupBy({ by: ["status"], _count: { _all: true }, _sum: { amount: true } }),
      prisma.paymentReceipt.groupBy({ by: ["tenantId"], where: { status: "APPROVED" }, _sum: { amount: true } }),
    ]);

    const tenantRevenue = new Map(approvedByTenant.map((t) => [t.tenantId, Number(t._sum.amount || 0)]));
    const topTenantIds = [...tenantRevenue.entries()]
      .filter(([, rev]) => rev > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([id]) => id);

    const topTenants = topTenantIds.length
      ? await prisma.tenant.findMany({
          where: { id: { in: topTenantIds } },
          select: {
            id: true,
            name: true,
            subdomain: true,
            plan: true,
            status: true,
            _count: { select: { users: { where: { role: "STUDENT", deletedAt: null } } } },
          },
        })
      : [];

    // The summary chip is labelled "last 6 months", so report that exact window
    // and expose the all-time figure separately.
    const totalRevenue = revenueByMonth.reduce((sum, row) => sum + Number(row._sum.amount || 0), 0);
    const totalRevenueAllTime = (await prisma.paymentReceipt.aggregate({
      where: { status: "APPROVED" },
      _sum: { amount: true },
    }))._sum.amount || 0;

    // Platform subscription revenue (paid by academies to the platform).
    const totalSubscriptionRevenue = subscriptionByMonth.reduce(
      (sum, row) => sum + Number(row._sum.amount || 0),
      0
    );
    const totalSubscriptionRevenueAllTime = (await prisma.subscriptionPayment.aggregate({
      where: { status: "APPROVED" },
      _sum: { amount: true },
    }))._sum.amount || 0;

    const toStatusMap = <T extends { status: string; _count: { _all: number }; _sum: { amount: unknown } | null }>(
      rows: T[]
    ) =>
      Object.fromEntries(rows.map((r) => [r.status, { count: r._count._all, amount: Number(r._sum?.amount || 0) }]));

    const result = {
      reports: {
        months: months.map((m, i) => ({
          label: m.label,
          revenue: Number(revenueByMonth[i]._sum.amount || 0),
          subscriptionRevenue: Number(subscriptionByMonth[i]._sum.amount || 0),
          students: studentsByMonth[i],
          teachers: teachersByMonth[i],
          tenants: tenantsByMonth[i],
        })),
        totalRevenue: Number(totalRevenue),
        totalRevenueAllTime: Number(totalRevenueAllTime),
        totalSubscriptionRevenue: Number(totalSubscriptionRevenue),
        totalSubscriptionRevenueAllTime: Number(totalSubscriptionRevenueAllTime),
        plansDistribution: Object.fromEntries(
          plansDistribution.map((p) => [p.plan, p._count._all])
        ),
        transferSummary: {
          studentTransfers: toStatusMap(receiptsByStatus),
          academySubscriptions: toStatusMap(subscriptionPaymentsByStatus),
        },
        topAcademies: topTenants
          .map((t) => ({
            id: t.id,
            name: t.name,
            subdomain: t.subdomain,
            plan: t.plan,
            status: t.status,
            students: t._count.users,
            revenue: tenantRevenue.get(t.id) || 0,
          }))
          .sort((a, b) => b.revenue - a.revenue || b.students - a.students),
      },
    };

    cacheSet(cacheKey, result, 180_000); // 3 minutes
    res.json(result);
  } catch (error) {
    next(error);
  }
};

export const getAllTenants = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { page, limit, offset } = getPagination(req, 50, 100);

    const [tenants, total] = await Promise.all([
      prisma.tenant.findMany({
        orderBy: { createdAt: "desc" },
        skip: offset,
        take: limit,
        include: {
          users: {
            where: { role: "TENANT_ADMIN" },
            select: { firstName: true, lastName: true, email: true, phone: true, avatarUrl: true },
          },
          _count: {
            select: {
              users: { where: { role: "STUDENT", deletedAt: null } },
              courses: { where: { deletedAt: null } },
            },
          },
        },
      }),
      prisma.tenant.count(),
    ]);

    res.json({ tenants: tenants.map(sanitizeTenantSecrets), meta: paginationMeta(page, limit, total) });
  } catch (error) {
    next(error);
  }
};

export const createTenantByAdmin = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { name, subdomain, teacherEmail, teacherPassword, teacherName, teacherPhone, plan } = req.body;
    const cleanSubdomain = isNonEmptyString(subdomain) ? subdomain.trim().toLowerCase() : undefined;
    const email = normalizeEmail(teacherEmail);
    const validPlans = ["FREE", "BASIC", "PRO", "ULTRA"];
    if (plan && !validPlans.includes(plan)) {
      res.status(400).json({ error: "الخطة المحددة غير صالحة. الخطط المتاحة: FREE, BASIC, PRO, ULTRA" });
      return;
    }
    const selectedPlan = plan || "FREE";

    if (!isNonEmptyString(name) || !cleanSubdomain || !email || !isNonEmptyString(teacherPassword)) {
      res.status(400).json({ error: "جميع الحقول متطلبة ويجب أن يكون النطاق الفرعي والبريد صالحين" });
      return;
    }

    if (!isWithinMaxLength(name, LENGTH_LIMITS.title) || !isWithinMaxLength(email, LENGTH_LIMITS.email) ||
        (teacherName !== undefined && isNonEmptyString(teacherName) && !isWithinMaxLength(teacherName, LENGTH_LIMITS.firstName)) ||
        (teacherPhone !== undefined && isNonEmptyString(teacherPhone) && !isWithinMaxLength(teacherPhone, LENGTH_LIMITS.phone))) {
      res.status(400).json({ error: "Input exceeds the maximum allowed length." });
      return;
    }

    if (teacherPassword.length < 12) {
      res.status(400).json({ error: "كلمة مرور المعلم يجب ألا تقل عن 12 حرفًا" });
      return;
    }

    const existingTenant = await prisma.tenant.findUnique({ where: { subdomain: cleanSubdomain } });
    if (existingTenant) {
      res.status(400).json({ error: "النطاق الفرعي (Subdomain) مستخدم بالفعل لأكاديمية أخرى" });
      return;
    }

    const existingUser = await prisma.user.findFirst({ where: { email } });
    if (existingUser) {
      res.status(400).json({ error: "البريد الإلكتروني للمعلم مستخدم بالفعل" });
      return;
    }

    const hashedPassword = await bcrypt.hash(teacherPassword, BCRYPT_ROUNDS);
    const [firstName, ...lastNameParts] = (isNonEmptyString(teacherName) ? teacherName : "المعلم").trim().split(" ");
    const lastName = lastNameParts.join(" ");

    const result = await prisma.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({
        data: {
          name: name.trim(),
          subdomain: cleanSubdomain,
          status: "ACTIVE",
          plan: selectedPlan,
        },
      });

      const user = await tx.user.create({
        data: {
          email,
          passwordHash: hashedPassword,
          firstName,
          lastName,
          phone: isNonEmptyString(teacherPhone) ? teacherPhone.trim() : null,
          role: "TENANT_ADMIN",
          tenantId: tenant.id,
          emailVerifiedAt: new Date(),
        },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          phone: true,
          role: true,
          tenantId: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      const nextMonth = new Date();
      nextMonth.setMonth(nextMonth.getMonth() + 1);

      await tx.tenantSubscription.create({
        data: {
          tenantId: tenant.id,
          plan: selectedPlan,
          status: "ACTIVE",
          billingCycle: "MONTHLY",
          currentPeriodStart: new Date(),
          currentPeriodEnd: nextMonth,
        },
      });

      return { tenant, user };
    });

    audit("ADMIN_TENANT_CREATE", { req, actorId: req.user?.id, actorRole: req.user?.role }, {
      tenantId: result.tenant.id,
      tenantSubdomain: result.tenant.subdomain,
      adminUserId: result.user.id,
    });

    res.status(201).json({ message: "تم إنشاء الأكاديمية وحساب المعلم بنجاح", ...result });
  } catch (error) {
    next(error);
  }
};

export const toggleTenantStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = getParam(req, "id");
    const { status } = req.body;

    if (!id || (status !== "ACTIVE" && status !== "SUSPENDED")) {
      res.status(400).json({ error: "Invalid tenant id or status provided." });
      return;
    }

    const tenant = await prisma.tenant.update({
      where: { id },
      data: { status },
    });

    cacheDelete(`tenant:subdomain:${tenant.subdomain}`);

    audit("ADMIN_TENANT_TOGGLE_STATUS", { req, actorId: req.user?.id, actorRole: req.user?.role }, {
      tenantId: tenant.id,
      tenantSubdomain: tenant.subdomain,
      newStatus: status,
    });

    res.json({ message: `Academy successfully marked as ${status}`, tenant });
  } catch (error) {
    next(error);
  }
};

export const updateTenantPlan = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = getParam(req, "id");
    const { plan } = req.body;

    const validPlans = ["FREE", "BASIC", "PRO", "ULTRA"];
    if (!id || !validPlans.includes(plan)) {
      res.status(400).json({ error: "Invalid tenant id or plan provided." });
      return;
    }

    const tenant = await prisma.$transaction(async (tx) => {
      const updatedTenant = await tx.tenant.update({
        where: { id },
        data: { plan },
      });

      const existingSubscription = await tx.tenantSubscription.findUnique({
        where: { tenantId: id }
      });

      if (existingSubscription) {
        const now = new Date();
        if (plan === "FREE") {
          await tx.tenantSubscription.update({
            where: { tenantId: id },
            data: {
              plan,
              status: "TRIAL",
              trialEndsAt: new Date(now.getTime() + TRIAL_DAYS * 24 * 60 * 60 * 1000),
              currentPeriodStart: null,
              currentPeriodEnd: null,
            },
          });
        } else {
          const periodStart = new Date();
          const periodEnd = new Date(periodStart);
          periodEnd.setDate(periodEnd.getDate() + 30);
          await tx.tenantSubscription.update({
            where: { tenantId: id },
            data: {
              plan,
              status: "ACTIVE",
              trialEndsAt: null,
              currentPeriodStart: periodStart,
              currentPeriodEnd: periodEnd,
            },
          });
        }
      } else {
        await tx.tenantSubscription.create({
          data: {
            tenantId: id,
            plan: plan,
            status: "ACTIVE",
            billingCycle: "MONTHLY",
            currentPeriodStart: new Date(),
            currentPeriodEnd: new Date(new Date().setMonth(new Date().getMonth() + 1))
          }
        });
      }

      return updatedTenant;
    });

    cacheDelete(`tenant:subdomain:${tenant.subdomain}`);

    audit("ADMIN_TENANT_UPDATE_PLAN", { req, actorId: req.user?.id, actorRole: req.user?.role }, {
      tenantId: tenant.id,
      tenantSubdomain: tenant.subdomain,
      newPlan: plan,
    });

    res.json({ message: `تم تحديث باقة الأكاديمية بنجاح إلى ${plan}`, tenant });
  } catch (error) {
    next(error);
  }
};

export const deleteTenantByAdmin = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = getParam(req, "id");
    if (!id) {
      res.status(400).json({ error: "Tenant id is required" });
      return;
    }

    const deleted=await prisma.$transaction(async tx=>{
      await lockContentTenant(tx,id);
      const courses=await tx.course.findMany({where:{tenantId:id},select:{id:true}});
      for(const c of courses) if(await hasProtectedAccess(tx,id,c.id)) {rightsConflict(res);return;}
    const tenant = await tx.tenant.findUnique({ where: { id } });
    if (!tenant) {
      res.status(404).json({ error: "الأكاديمية غير موجودة" });
      return;
    }

    // Financial records must never be destroyed. If the academy has processed
    // money, deletion is refused and the admin is directed to suspend instead.
    const [paidReceipts, paidSubscriptions] = await Promise.all([
      tx.paymentReceipt.count({
        where: { tenantId: id, status: { in: ["APPROVED", "REFUNDED"] } },
      }),
      tx.subscriptionPayment.count({
        where: { tenantId: id, status: "APPROVED" },
      }),
    ]);

    if (paidReceipts > 0 || paidSubscriptions > 0) {
      res.status(409).json({
        error:
          "لا يمكن حذف أكاديمية لديها سجل مالي (دفعات معتمدة أو مدفوعات اشتراك). يمكنك تعليق الأكاديمية بدلاً من حذفها للحفاظ على السجلات المالية.",
        code: "TENANT_HAS_FINANCIAL_HISTORY",
      });
      return;
    }

    await Promise.all([
      tx.supportMessage.deleteMany({ where: { ticket: { tenantId: id } } }),
      tx.supportTicket.deleteMany({ where: { tenantId: id } }),
      tx.notification.deleteMany({ where: { tenantId: id } }),
      tx.lessonProgress.deleteMany({ where: { tenantId: id } }),
      tx.refundRequest.deleteMany({ where: { tenantId: id } }),
      tx.coupon.deleteMany({ where: { tenantId: id } }),
      tx.quizResult.deleteMany({ where: { tenantId: id } }),
      tx.quiz.deleteMany({ where: { tenantId: id } }),
      tx.attachment.deleteMany({ where: { tenantId: id } }),
      tx.lessonComment.deleteMany({ where: { tenantId: id } }),
      tx.lessonLike.deleteMany({ where: { tenantId: id } }),
      tx.enrollment.deleteMany({ where: { tenantId: id } }),
      tx.courseReview.deleteMany({ where: { tenantId: id } }),
      tx.paymentReceipt.deleteMany({ where: { tenantId: id } }),
      tx.lesson.deleteMany({ where: { tenantId: id } }),
      tx.module.deleteMany({ where: { tenantId: id } }),
      tx.course.deleteMany({ where: { tenantId: id } }),
      tx.subscriptionPayment.deleteMany({ where: { tenantId: id } }),
      tx.user.deleteMany({ where: { tenantId: id } }),
      tx.tenantSubscription.deleteMany({ where: { tenantId: id } }),
      tx.tenant.delete({ where: { id } }),
    ]);

    cacheDelete(`tenant:subdomain:${tenant.subdomain}`);

    audit("ADMIN_TENANT_DELETE", { req, actorId: req.user?.id, actorRole: req.user?.role }, {
      tenantId: id,
      tenantSubdomain: tenant.subdomain,
    });

    return true;
    });
    if(deleted) res.json({ message: "تم حذف الأكاديمية وكافة بياناتها بنجاح" });
  } catch (error) {
    next(error);
  }
};

export const impersonateTeacher = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = getParam(req, "id");
    if (!id) {
      res.status(400).json({ error: "Tenant id is required" });
      return;
    }

    const [tenant, teacher] = await Promise.all([
      prisma.tenant.findUnique({ where: { id }, select: { subdomain: true } }),
      prisma.user.findFirst({
        where: { tenantId: id, role: "TENANT_ADMIN", isSuspended: false },
        select: { id: true, email: true, firstName: true, lastName: true, role: true, tenantId: true },
      }),
    ]);

    if (!teacher || !tenant) {
      res.status(404).json({ error: "لم يتم العثور على المعلم صاحب الأكاديمية" });
      return;
    }

    const { accessToken, refreshToken } = await createSession({
      id: teacher.id,
      role: teacher.role,
      tenantId: teacher.tenantId,
    });
    const parsedRefresh = parseRefreshToken(refreshToken);
    setImpersonationCookie(res, accessToken);
    setImpersonationRefreshCookie(res, refreshToken);
    if (parsedRefresh) {
      setImpersonationRefreshJtiCookie(res, parsedRefresh.jti);
    }

    const handoffCode = createHandoffCode(
      accessToken,
      refreshToken,
      teacher.role,
      teacher.firstName || "المعلم",
      tenant.subdomain,
      true
    );

    audit("ADMIN_IMPERSONATE", { req, actorId: req.user?.id, actorRole: req.user?.role }, {
      targetUserId: teacher.id,
      targetTenantId: teacher.tenantId,
      targetTenantSubdomain: tenant.subdomain,
    });

    res.json({
      message: "تم إنشاء التوكن والدخول لحساب المعلم بنجاح",
      token: accessToken,
      refreshToken,
      handoffCode,
      user: {
        id: teacher.id,
        email: teacher.email,
        name: `${teacher.firstName || ""} ${teacher.lastName || ""}`.trim() || "المعلم",
        role: teacher.role,
        tenantId: teacher.tenantId,
      },
      subdomain: tenant.subdomain,
    });
  } catch (error) {
    next(error);
  }
};

export const getAllPlatformPayments = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { page, limit, offset } = getPagination(req, 50, 100);
    const status = typeof req.query.status === "string" ? req.query.status : "";
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const from = parseDateBound(req.query.from);
    const to = parseDateBound(req.query.to, true);
    const isExport = String(req.query.export || "") === "1";

    const where: Record<string, unknown> = {};
    if (status && (RECEIPT_STATUSES as readonly string[]).includes(status)) where.status = status;
    if (from || to) where.createdAt = { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) };
    if (q) {
      where.OR = [
        { student: { firstName: { contains: q, mode: "insensitive" } } },
        { student: { lastName: { contains: q, mode: "insensitive" } } },
        { student: { email: { contains: q, mode: "insensitive" } } },
        { tenant: { name: { contains: q, mode: "insensitive" } } },
        { tenant: { subdomain: { contains: q, mode: "insensitive" } } },
        { course: { title: { contains: q, mode: "insensitive" } } },
        { senderPhone: { contains: q } },
        { referenceNumber: { contains: q } },
      ];
    }

    const EXPORT_CAP = 2000;
    const [receipts, total] = await Promise.all([
      prisma.paymentReceipt.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: isExport ? 0 : offset,
        take: isExport ? EXPORT_CAP : limit,
        include: {
          student: { select: { id: true, firstName: true, lastName: true, email: true } },
          course: { select: { id: true, title: true, price: true } },
          lesson: { select: { id: true, title: true, price: true } },
          tenant: { select: { id: true, name: true, subdomain: true } },
        },
      }),
      prisma.paymentReceipt.count({ where }),
    ]);

    const presignedReceipts = await Promise.all(receipts.map((receipt) => withPresignedReceipt(receipt)));
    res.json({ receipts: presignedReceipts, meta: paginationMeta(page, limit, total), exported: isExport });
  } catch (error) {
    next(error);
  }
};

export const updatePlatformPaymentStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = getParam(req, "id");
    const { status } = req.body;

    if (!id || (status !== "APPROVED" && status !== "REJECTED")) {
      res.status(400).json({ error: "الحالة غير صالحة" });
      return;
    }

    const result = await prisma.$transaction(async (tx) => {
      const scope = await tx.paymentReceipt.findUnique({ where: { id }, select: { tenantId: true } });
      if (!scope) return null;
      await lockContentTenant(tx, scope.tenantId);
      // Only allow a single transition from PENDING to APPROVED/REJECTED.
      const { count } = await tx.paymentReceipt.updateMany({
        where: { id, status: "PENDING" },
        data: { status, reviewedBy: req.user?.id || null, reviewedAt: new Date() },
      });
      if (count === 0) {
        return null;
      }

      const receipt = await tx.paymentReceipt.findUniqueOrThrow({ where: { id } });

      // Coupon usage is consumed on approval and restored on refund — never on
      // rejection, otherwise submit -> reject loops reset an exhausted coupon.
      if (status === "APPROVED" && receipt.couponId) {
        await tx.coupon.updateMany({
          where: { id: receipt.couponId, tenantId: receipt.tenantId },
          data: { usedCount: { increment: 1 } },
        });
      }

      if (status !== "APPROVED") {
        return { receipt, enrollment: null, lessonEnrollment: null, moduleEnrollment: null };
      }

      if (receipt.moduleId) {
        const { moduleEnrollment } = await grantModuleReceipt(tx, receipt);
        return { receipt, enrollment: null, lessonEnrollment: null, moduleEnrollment };
      }

      if (receipt.lessonId) {
        const lesson = await tx.lesson.findFirst({
          where: { id: receipt.lessonId, tenantId: receipt.tenantId,deletedAt:null,module:{deletedAt:null,course:{deletedAt:null}} },
          select: { id: true },
        });

        if (!lesson) {
          throw new Error("Lesson not found or does not belong to the receipt tenant");
        }

        const lessonEnrollment = await tx.lessonEnrollment.upsert({
          where: {
            studentId_lessonId: {
              studentId: receipt.studentId,
              lessonId: receipt.lessonId,
            },
          },
          update: {},
          create: {
            studentId: receipt.studentId,
            lessonId: receipt.lessonId,
            tenantId: receipt.tenantId,
          },
        });

        return { receipt, enrollment: null, lessonEnrollment, moduleEnrollment: null };
      }

      if (!receipt.courseId) {
        return { receipt, enrollment: null, lessonEnrollment: null, moduleEnrollment: null };
      }

      const course = await tx.course.findFirst({
        where: { id: receipt.courseId, tenantId: receipt.tenantId, deletedAt:null,OR:[{isPublished:true},{isArchived:true}] },
        select: { id: true },
      });

      if (!course) {
        throw new Error("Course is not published or does not belong to the receipt tenant");
      }

      const enrollment = await tx.enrollment.upsert({
        where: {
          studentId_courseId: {
            studentId: receipt.studentId,
            courseId: receipt.courseId,
          },
        },
        update: { status: "ACTIVE" },
        create: {
          studentId: receipt.studentId,
          courseId: receipt.courseId,
          tenantId: receipt.tenantId,
          status: "ACTIVE",
        },
      });

      return { receipt, enrollment, lessonEnrollment: null, moduleEnrollment: null };
    });

    if (!result) {
      res.status(404).json({ error: "Pending receipt not found" });
      return;
    }

    audit("ADMIN_PAYMENT_UPDATE_STATUS", { req, actorId: req.user?.id, actorRole: req.user?.role, tenantId: result.receipt.tenantId }, {
      receiptId: result.receipt.id,
      studentId: result.receipt.studentId,
      courseId: result.receipt.courseId,
      lessonId: result.receipt.lessonId,
      moduleId: result.receipt.moduleId,
      newStatus: status,
      enrollmentId: result.enrollment?.id ?? null,
      lessonEnrollmentId: result.lessonEnrollment?.id ?? null,
      moduleEnrollmentId: result.moduleEnrollment?.id ?? null,
    });

    res.json({
      message: `تم تحديث حالة التحويل إلى ${status === "APPROVED" ? "مقبول" : "مرفوض"}`,
      ...result,
    });
  } catch (error: any) {
    if (
      error.message === "Course is not published or does not belong to the receipt tenant" ||
      error.message === "Lesson not found or does not belong to the receipt tenant" ||
      error.message === INVALID_MODULE_RECEIPT
    ) {
      res.status(400).json({ error: error.message });
      return;
    }
    next(error);
  }
};

export const getPendingSubscriptions = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { page, limit, offset } = getPagination(req, 50, 100);
    const status = typeof req.query.status === "string" ? req.query.status : "";
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const from = parseDateBound(req.query.from);
    const to = parseDateBound(req.query.to, true);
    const isExport = String(req.query.export || "") === "1";

    const where: Record<string, unknown> = {};
    if (status && (RECEIPT_STATUSES as readonly string[]).includes(status)) where.status = status;
    if (from || to) where.createdAt = { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) };
    if (q) {
      where.OR = [
        { subscription: { tenant: { name: { contains: q, mode: "insensitive" } } } },
        { subscription: { tenant: { subdomain: { contains: q, mode: "insensitive" } } } },
        { senderPhone: { contains: q } },
      ];
    }

    const EXPORT_CAP = 2000;
    const [subscriptions, total] = await Promise.all([
      prisma.subscriptionPayment.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: isExport ? 0 : offset,
        take: isExport ? EXPORT_CAP : limit,
        include: {
          subscription: {
            select: { id: true, plan: true, status: true, tenant: { select: { id: true, name: true, subdomain: true, plan: true } } }
          }
        }
      }),
      prisma.subscriptionPayment.count({ where })
    ]);

    const presignedSubscriptions = await Promise.all(subscriptions.map((subscription) => withPresignedReceipt(subscription)));
    res.json({ subscriptions: presignedSubscriptions, meta: paginationMeta(page, limit, total), exported: isExport });
  } catch (error) {
    next(error);
  }
};

export const approveSubscriptionPayment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = getParam(req, "id");
    if (!id) {
      res.status(400).json({ error: "Payment id is required" });
      return;
    }

    const adminId = req.user?.id;

    const result = await prisma.$transaction(async (tx) => {
      const scope = await tx.subscriptionPayment.findUnique({ where: { id }, select: { tenantId: true } });
      if (!scope) throw new Error("Pending payment not found or already processed");
      await lockContentTenant(tx, scope.tenantId);
      const { count } = await tx.subscriptionPayment.updateMany({
        where: { id, status: "PENDING" },
        data: { 
          status: "APPROVED",
          reviewedAt: new Date(),
          reviewedBy: adminId || "SYSTEM"
        }
      });

      if (count === 0) {
        throw new Error("Pending payment not found or already processed");
      }

      const payment = await tx.subscriptionPayment.findUniqueOrThrow({
        where: { id }
      });

      const subscription = await tx.tenantSubscription.findUniqueOrThrow({
        where: { id: payment.subscriptionId },
        select: { currentPeriodEnd: true },
      });

      const now = new Date();
      // Early renewal must extend the current paid period, not discard the
      // remaining days the tenant already paid for.
      const base =
        subscription.currentPeriodEnd && subscription.currentPeriodEnd > now
          ? new Date(subscription.currentPeriodEnd)
          : now;
      const end = new Date(base);
      if (payment.billingCycle === "YEARLY") {
        end.setDate(end.getDate() + 365);
      } else {
        end.setDate(end.getDate() + 30);
      }

      const updatedSubscription = await tx.tenantSubscription.update({
        where: { id: payment.subscriptionId },
        data: {
          plan: payment.requestedPlan,
          status: "ACTIVE",
          currentPeriodStart: now,
          currentPeriodEnd: end,
          billingCycle: payment.billingCycle
        }
      });

      const updatedTenant = await tx.tenant.update({
        where: { id: payment.tenantId },
        data: { plan: payment.requestedPlan }
      });

      return { payment, updatedSubscription, updatedTenant };
    }, { isolationLevel: "Serializable" });

    audit("ADMIN_APPROVE_SUBSCRIPTION", { req, actorId: adminId, actorRole: req.user?.role }, {
      paymentId: id,
      tenantId: result.updatedTenant.id,
      plan: result.updatedSubscription.plan
    });

    res.json({ message: "تم الموافقة على الدفع وتحديث الباقة بنجاح", data: result });

    // Fire-and-forget: notify teacher of approval
    prisma.user.findFirst({
      where: { tenantId: result.updatedTenant.id, role: "TENANT_ADMIN" },
      select: { email: true },
    }).then((teacher) => {
      if (teacher?.email) {
        notifyTeacherSubscriptionApproved(
          teacher.email,
          result.updatedTenant.name,
          result.updatedSubscription.plan,
          result.updatedSubscription.billingCycle
        );
      }
    }).catch(() => {});
  } catch (error: any) {
    if (error.message === "Pending payment not found or already processed") {
      res.status(404).json({ error: error.message });
      return;
    }
    next(error);
  }
};

export const rejectSubscriptionPayment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const id = getParam(req, "id");
    const { reason } = req.body;
    
    if (!id) {
      res.status(400).json({ error: "Payment id is required" });
      return;
    }

    const adminId = req.user?.id;

    const result = await prisma.$transaction(async (tx) => {
      const { count } = await tx.subscriptionPayment.updateMany({
        where: { id, status: "PENDING" },
        data: { 
          status: "REJECTED",
          rejectionReason: typeof reason === "string" ? reason.trim() : null,
          reviewedAt: new Date(),
          reviewedBy: adminId || "SYSTEM"
        }
      });

      if (count === 0) {
        throw new Error("Pending payment not found or already processed");
      }

      return await tx.subscriptionPayment.findUniqueOrThrow({
        where: { id },
        include: { subscription: { include: { tenant: true } } },
      });
    });

    audit("ADMIN_REJECT_SUBSCRIPTION", { req, actorId: adminId, actorRole: req.user?.role }, {
      paymentId: id,
      tenantId: result.tenantId
    });

    res.json({ message: "تم رفض الدفع", data: result });

    // Fire-and-forget: notify teacher of rejection
    prisma.user.findFirst({
      where: { tenantId: result.tenantId, role: "TENANT_ADMIN" },
      select: { email: true },
    }).then((teacher) => {
      if (teacher?.email) {
        notifyTeacherSubscriptionRejected(
          teacher.email,
          result.subscription.tenant.name || "الأكاديمية",
          result.requestedPlan,
          typeof reason === "string" ? reason.trim() : undefined
        );
      }
    }).catch(() => {});
  } catch (error: any) {
    if (error.message === "Pending payment not found or already processed") {
      res.status(404).json({ error: error.message });
      return;
    }
    next(error);
  }
};

// ── Platform Settings ──────────────────────────────────────────────────────────

export const getPlatformSettings = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    let settings;
    try {
      settings = await prisma.platformSettings.findUnique({ where: { id: "singleton" } });
      if (!settings) {
        settings = await prisma.platformSettings.create({
          data: { id: "singleton" },
        });
      }
    } catch {
      settings = {
        id: "singleton",
        vodafoneCashNumber: "",
        instaPayId: "",
        paymentInstructions: "",
      };
    }
    const maskedSettings = settings
      ? {
          ...settings,
          paymobApiKey: maskSecret((settings as any).paymobApiKey),
          paymobSecretKey: maskSecret((settings as any).paymobSecretKey),
          paymobHmacSecret: maskSecret((settings as any).paymobHmacSecret),
        }
      : settings;
    res.json({ settings: maskedSettings });
  } catch (error) {
    next(error);
  }
};

export const updatePlatformSettings = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { vodafoneCashNumber, instaPayId, paymentInstructions } = req.body;

    const settings = await prisma.platformSettings.upsert({
      where: { id: "singleton" },
      update: {
        vodafoneCashNumber: isNonEmptyString(vodafoneCashNumber) ? vodafoneCashNumber.trim() : null,
        instaPayId: isNonEmptyString(instaPayId) ? instaPayId.trim() : null,
        paymentInstructions: isNonEmptyString(paymentInstructions) ? paymentInstructions.trim() : null,
      },
      create: {
        id: "singleton",
        vodafoneCashNumber: isNonEmptyString(vodafoneCashNumber) ? vodafoneCashNumber.trim() : null,
        instaPayId: isNonEmptyString(instaPayId) ? instaPayId.trim() : null,
        paymentInstructions: isNonEmptyString(paymentInstructions) ? paymentInstructions.trim() : null,
      },
    });

    audit("ADMIN_UPDATE_PLATFORM_SETTINGS", { req, actorId: req.user?.id, actorRole: req.user?.role }, {});

    const maskedSettings = settings
      ? {
          ...settings,
          paymobApiKey: maskSecret((settings as any).paymobApiKey),
          paymobSecretKey: maskSecret((settings as any).paymobSecretKey),
          paymobHmacSecret: maskSecret((settings as any).paymobHmacSecret),
        }
      : settings;

    res.json({ message: "تم تحديث إعدادات الدفع بنجاح", settings: maskedSettings });
  } catch (error) {
    next(error);
  }
};

export const getSuperAdminProfile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const adminId = req.user?.id;
    if (!adminId) {
      res.status(401).json({ error: "غير مصرح" });
      return;
    }

    const admin = await prisma.user.findUnique({
      where: { id: adminId },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        platformAdminRole: true,
      },
    });

    if (!admin) {
      res.status(404).json({ error: "الحساب غير موجود" });
      return;
    }

    res.json({ user: admin });
  } catch (error) {
    next(error);
  }
};

export const updateSuperAdminProfile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const adminId = req.user?.id;
    const { firstName, lastName, email } = req.body;

    if (!adminId) {
      res.status(401).json({ error: "غير مصرح" });
      return;
    }

    const currentAdmin = await prisma.user.findUnique({
      where: { id: adminId },
      select: { email: true, passwordHash: true },
    });

    if (!currentAdmin) {
      res.status(404).json({ error: "الحساب غير موجود" });
      return;
    }

    const normalizedEmail = email ? normalizeEmail(email) : null;
    if (normalizedEmail && normalizedEmail !== currentAdmin.email) {
      const { currentPassword } = req.body;
      if (!isNonEmptyString(currentPassword)) {
        res.status(400).json({ error: "كلمة المرور الحالية مطلوبة لتعديل البريد الإلكتروني" });
        return;
      }
      if (!currentAdmin.passwordHash) {
        res.status(400).json({ error: "لا يمكن تعديل البريد الإلكتروني للحسابات المرتبطة بتسجيل دخول خارجي" });
        return;
      }
      const match = await bcrypt.compare(currentPassword, currentAdmin.passwordHash);
      if (!match) {
        res.status(400).json({ error: "كلمة المرور الحالية غير صحيحة" });
        return;
      }
      const existing = await prisma.user.findFirst({
        where: { email: normalizedEmail, id: { not: adminId } },
      });
      if (existing) {
        res.status(400).json({ error: "البريد الإلكتروني مستخدم بالفعل لحساب آخر" });
        return;
      }
    }

    const updated = await prisma.user.update({
      where: { id: adminId },
      data: {
        ...(isNonEmptyString(firstName) ? { firstName: firstName.trim() } : {}),
        ...(isNonEmptyString(lastName) ? { lastName: lastName.trim() } : {}),
        ...(normalizedEmail ? { email: normalizedEmail } : {}),
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
      },
    });

    await cacheDelete(`user:${adminId}`);

    audit("PROFILE_UPDATE", { req, actorId: adminId, actorRole: "SUPER_ADMIN" }, {});

    res.json({ message: "تم تحديث البيانات بنجاح", user: updated });
  } catch (error) {
    next(error);
  }
};

export const updateSuperAdminPassword = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const adminId = req.user?.id;
    const { currentPassword, newPassword } = req.body;

    if (!adminId) {
      res.status(401).json({ error: "غير مصرح" });
      return;
    }

    if (!isNonEmptyString(currentPassword) || !isNonEmptyString(newPassword)) {
      res.status(400).json({ error: "كلمة المرور الحالية والجديدة مطلوبتان" });
      return;
    }

    if (newPassword.length < 12) {
      res.status(400).json({ error: "يجب ألا تقل كلمة المرور الجديدة عن 12 حرفاً" });
      return;
    }

    const admin = await prisma.user.findUnique({
      where: { id: adminId },
      select: { id: true, passwordHash: true, adminPasskeysEnabled: true, sessionVersion: true },
    });

    if (admin?.adminPasskeysEnabled) {
      res.status(400).json({ code: 'ADMIN_SECURE_PASSWORD_REQUIRED', error: 'Use the administrator security screen to confirm changing your recovery password with a passkey.' });
      return;
    }

    if (!admin || !admin.passwordHash) {
      res.status(404).json({ error: "الحساب غير موجود" });
      return;
    }

    const isMatch = await bcrypt.compare(currentPassword, admin.passwordHash);
    if (!isMatch) {
      res.status(400).json({ error: "كلمة المرور الحالية غير صحيحة" });
      return;
    }

    const newHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);

    await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${adminId} FOR UPDATE`;
      const live = await tx.user.findUnique({ where: { id: adminId } });
      if (!live || live.role !== 'SUPER_ADMIN' || live.tenantId || live.isSuspended || live.deletedAt || live.adminPasskeysEnabled || live.sessionVersion !== admin.sessionVersion || live.passwordHash !== admin.passwordHash) {
        throw Object.assign(new Error('Use the administrator security screen to change your recovery password.'), { statusCode: 400 });
      }
      await tx.user.update({ where: { id: adminId }, data: { passwordHash: newHash, sessionVersion: { increment: 1 }, loginOtpCodeHash: null, loginOtpExpiresAt: null, loginOtpAttempts: 0, loginOtpBackupCodes: [] } });
      await tx.refreshToken.updateMany({ where: { userId: adminId, revokedAt: null }, data: { revokedAt: new Date() } });
      await tx.adminWebAuthnChallenge.updateMany({ where: { userId: adminId, consumedAt: null }, data: { consumedAt: new Date() } });
      await tx.adminStepUpApproval.deleteMany({ where: { userId: adminId } });
      await tx.passwordResetToken.updateMany({ where: { userId: adminId, consumedAt: null }, data: { consumedAt: new Date() } });
    });

    await cacheDelete(`user:${adminId}`);

    audit("PROFILE_PASSWORD_CHANGE", { req, actorId: adminId, actorRole: "SUPER_ADMIN" }, {});

    res.json({ message: "تم تغيير كلمة المرور بنجاح" });
  } catch (error) {
    next(error);
  }
};
