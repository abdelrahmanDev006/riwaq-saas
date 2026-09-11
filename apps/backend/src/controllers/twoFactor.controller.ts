import { NextFunction, Request, Response } from "express";
import bcrypt from "bcrypt";
import QRCode from "qrcode";
import { prisma } from "@riwaq/database";
import { TwoFactorAudience, createSession, verifyTwoFactorChallenge } from "../utils/authTokens";
import { audit } from "../utils/audit";
import {
  clearAdminAuthCookie,
  setAdminAuthCookie,
  setAdminRefreshCookie,
  setAuthCookie,
  setRefreshCookie,
} from "../utils/authCookies";
import { createHandoffCode } from "../utils/handoff";
import {
  buildOtpauthUrl,
  generateBackupCodes,
  generateTotpSecret,
  verifyTotp,
} from "../utils/totp";
import {
  decryptSecret,
  encryptSecret,
  hashBackupCode,
  verifyAndConsumeBackupCode,
} from "../utils/twoFactorSecrets";

const TWO_FACTOR_ISSUER = "Riwaq";
const MAX_2FA_ATTEMPTS = 10;
const TWO_FACTOR_LOCKOUT_MS = 30 * 60 * 1000; // 30 minutes

const findSuperAdmin = (userId: string) =>
  prisma.user.findFirst({
    where: { id: userId, role: "SUPER_ADMIN", deletedAt: null },
    include: { tenant: true },
  });

interface TwoFactorActor {
  user: NonNullable<Awaited<ReturnType<typeof findSuperAdmin>>>;
  audience: TwoFactorAudience;
  /** True when the request authenticated with a short-lived challenge token. */
  fromToken: boolean;
}

/**
 * Resolves the account performing a setup/enable action. Accepts either an
 * authenticated SUPER_ADMIN session (settings page) or a setup-purpose
 * challenge token issued by a forced setup at login.
 */
const resolveSetupActor = async (req: Request): Promise<TwoFactorActor | null> => {
  const rawToken = typeof req.body?.setupToken === "string" ? req.body.setupToken.trim() : "";

  if (rawToken) {
    const payload = verifyTwoFactorChallenge(rawToken);
    if (!payload || payload.purpose !== "setup") return null;

    const user = await findSuperAdmin(payload.userId);
    if (!user || user.isSuspended) return null;

    return { user, audience: payload.audience, fromToken: true };
  }

  if (req.user?.role === "SUPER_ADMIN") {
    const user = await findSuperAdmin(req.user.id);
    if (!user) return null;
    return { user, audience: "admin", fromToken: false };
  }

  return null;
};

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

type SessionUser = NonNullable<Awaited<ReturnType<typeof findSuperAdmin>>>;

const buildAdminLoginPayload = (accessToken: string, user: SessionUser) => ({
  message: "تم تسجيل الدخول كمدير للنظام بنجاح",
  token: accessToken,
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
    ? buildAdminLoginPayload(accessToken, user)
    : buildAppLoginPayload(accessToken, refreshToken, user);

const verifySecondFactor = (
  user: { totpSecret: string | null; totpBackupCodes: string[]; totpLastUsedStep: number | null },
  code: string,
): { valid: boolean; step: number | null; remainingBackupCodes: string[] | null } => {
  if (user.totpSecret) {
    try {
      const secret = decryptSecret(user.totpSecret);
      const result = verifyTotp(secret, code, { lastUsedStep: user.totpLastUsedStep });
      if (result.valid) {
        return { valid: true, step: result.step, remainingBackupCodes: null };
      }
    } catch {
      // A corrupted secret must fall through to the backup-code path instead
      // of throwing a 500 — the account owner may still recover.
    }
  }

  const backup = verifyAndConsumeBackupCode(user.totpBackupCodes, code);
  if (backup.matched) {
    return { valid: true, step: null, remainingBackupCodes: backup.remainingHashes };
  }

  return { valid: false, step: null, remainingBackupCodes: null };
};

const verifyPassword = async (passwordHash: string | null, password: string): Promise<boolean> => {
  if (!passwordHash || typeof password !== "string" || !password) return false;
  return bcrypt.compare(password, passwordHash);
};

/**
 * Completes a login that was paused for the second factor (or a forced setup).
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

    const payload = verifyTwoFactorChallenge(challengeToken);
    if (!payload || payload.purpose !== "verify") {
      res.status(401).json({ error: "انتهت صلاحية جلسة التحقق. يرجى تسجيل الدخول من جديد." });
      return;
    }

    const user = await findSuperAdmin(payload.userId);
    if (!user || user.isSuspended) {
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

    if (!user.totpEnabled || !user.totpSecret) {
      res.status(409).json({ error: "لم يتم إعداد التحقق بخطوتين لهذا الحساب بعد." });
      return;
    }

    const result = verifySecondFactor(user, code);

    if (!result.valid) {
      const newAttempts = (user.loginFailedAttempts || 0) + 1;
      const updateData: Record<string, unknown> = {
        loginFailedAttempts: newAttempts,
        lastLoginAttempt: new Date(),
      };

      if (newAttempts >= MAX_2FA_ATTEMPTS) {
        updateData.loginLockedUntil = new Date(Date.now() + TWO_FACTOR_LOCKOUT_MS);
        audit("AUTH_2FA_FAILURE", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
          reason: "account_locked_threshold",
          attempts: newAttempts,
        });
      } else {
        audit("AUTH_2FA_FAILURE", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
          reason: "invalid_code",
          attempts: newAttempts,
        });
      }

      await prisma.user.update({ where: { id: user.id }, data: updateData });
      res.status(401).json({ error: "كود التحقق غير صحيح. حاول مرة أخرى أو استخدم كوداً احتياطياً." });
      return;
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        loginFailedAttempts: 0,
        loginLockedUntil: null,
        lastLoginAttempt: null,
        ...(result.remainingBackupCodes
          ? { totpBackupCodes: result.remainingBackupCodes }
          : {}),
        ...(result.step !== null ? { totpLastUsedStep: result.step } : {}),
      },
    });

    audit("AUTH_2FA_SUCCESS", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
      method: result.remainingBackupCodes ? "backup_code" : "totp",
    });

    const { accessToken, refreshToken } = await issueSession(res, user, payload.audience);
    res.json(buildLoginPayload(payload.audience, accessToken, refreshToken, user));
  } catch (error) {
    next(error);
  }
};

/**
 * Starts (or restarts) TOTP enrollment. The secret is stored encrypted and
 * 2FA stays disabled until the first valid code is confirmed.
 */
export const setupTwoFactor = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const actor = await resolveSetupActor(req);
    if (!actor) {
      res.status(401).json({ error: "جلسة الإعداد غير صالحة أو منتهية. يرجى تسجيل الدخول من جديد." });
      return;
    }

    const { user, fromToken } = actor;

    if (user.totpEnabled) {
      res.status(409).json({ error: "التحقق بخطوتين مفعّل بالفعل. قم بتعطيله أولاً لإعادة الإعداد." });
      return;
    }

    // Starting enrollment from an existing session requires the account
    // password, so a stolen session alone cannot bind a new authenticator.
    // The forced-setup login flow already proved the password via setupToken.
    if (!fromToken) {
      const password = typeof req.body?.password === "string" ? req.body.password : "";
      const passwordOk = password ? await verifyPassword(user.passwordHash, password) : false;

      if (!passwordOk) {
        audit("AUTH_2FA_FAILURE", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
          reason: "invalid_password_setup",
        });
        res.status(401).json({ error: "كلمة المرور غير صحيحة." });
        return;
      }
    }

    const secret = generateTotpSecret();
    const otpauthUrl = buildOtpauthUrl(secret, user.email, TWO_FACTOR_ISSUER);
    const qrDataUrl = await QRCode.toDataURL(otpauthUrl, { margin: 1, width: 240 });

    await prisma.user.update({
      where: { id: user.id },
      data: {
        totpSecret: encryptSecret(secret),
        totpEnabled: false,
        totpEnabledAt: null,
        totpBackupCodes: [],
        totpLastUsedStep: null,
      },
    });

    audit("AUTH_2FA_SETUP_STARTED", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
      method: actor.fromToken ? "login_setup_token" : "session",
    });

    res.json({
      secret,
      otpauthUrl,
      qrDataUrl,
      issuer: TWO_FACTOR_ISSUER,
      account: user.email,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Confirms the pending secret and turns 2FA on. When called with a setup
 * token (forced setup at login) it also completes the login and returns a
 * fresh set of backup codes.
 */
export const enableTwoFactor = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const code = typeof req.body?.code === "string" ? req.body.code.trim() : "";

    if (!code) {
      res.status(400).json({ error: "أدخل كود التحقق المكوّن من 6 أرقام." });
      return;
    }

    const actor = await resolveSetupActor(req);
    if (!actor) {
      res.status(401).json({ error: "جلسة الإعداد غير صالحة أو منتهية. يرجى تسجيل الدخول من جديد." });
      return;
    }

    const { user, audience, fromToken } = actor;

    if (user.totpEnabled) {
      res.status(409).json({ error: "التحقق بخطوتين مفعّل بالفعل." });
      return;
    }

    if (!user.totpSecret) {
      res.status(400).json({ error: "لا توجد عملية إعداد جارية. ابدأ الإعداد أولاً." });
      return;
    }

    let secret: string;
    try {
      secret = decryptSecret(user.totpSecret);
    } catch {
      res.status(400).json({ error: "تعذّر قراءة مفتاح الإعداد. أعد بدء الإعداد من جديد." });
      return;
    }

    const result = verifyTotp(secret, code, { lastUsedStep: null });
    if (!result.valid) {
      audit("AUTH_2FA_FAILURE", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
        reason: "invalid_setup_code",
      });
      res.status(401).json({ error: "كود التحقق غير صحيح. تأكد من ضبط الساعة ثم جرّب الكود الجديد." });
      return;
    }

    const backupCodes = generateBackupCodes();
    const hashes = backupCodes.map(hashBackupCode);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        totpEnabled: true,
        totpEnabledAt: new Date(),
        totpBackupCodes: hashes,
      },
    });

    audit("AUTH_2FA_ENABLED", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
      method: fromToken ? "forced_login_setup" : "settings",
    });

    if (!fromToken) {
      res.json({
        message: "تم تفعيل التحقق بخطوتين بنجاح. احتفظ بالأكواد الاحتياطية في مكان آمن.",
        enabled: true,
        backupCodes,
      });
      return;
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { loginFailedAttempts: 0, loginLockedUntil: null, lastLoginAttempt: null },
    });

    const { accessToken, refreshToken } = await issueSession(res, user, audience);
    res.json({
      ...buildLoginPayload(audience, accessToken, refreshToken, user),
      enabled: true,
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
      select: { totpEnabled: true, totpEnabledAt: true, totpBackupCodes: true },
    });

    if (!user) {
      res.status(404).json({ error: "المستخدم غير موجود." });
      return;
    }

    res.json({
      enabled: user.totpEnabled,
      enabledAt: user.totpEnabledAt,
      backupCodesRemaining: user.totpBackupCodes.length,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Verifies the account password plus a current TOTP code or a backup code.
 * Used by the sensitive management actions (disable / regenerate codes).
 */
const authorizeSensitiveAction = async (
  req: Request,
  res: Response,
): Promise<boolean> => {
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  const code = typeof req.body?.code === "string" ? req.body.code.trim() : "";

  if (!password || !code) {
    res.status(400).json({ error: "كلمة المرور وكود التحقق مطلوبان." });
    return false;
  }

  const user = await findSuperAdmin(req.user!.id);
  if (!user) {
    res.status(401).json({ error: "جلسة غير صالحة." });
    return false;
  }

  if (!user.totpEnabled || !user.totpSecret) {
    res.status(409).json({ error: "التحقق بخطوتين غير مفعّل على هذا الحساب." });
    return false;
  }

  const passwordOk = await verifyPassword(user.passwordHash, password);
  if (!passwordOk) {
    audit("AUTH_2FA_FAILURE", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
      reason: "invalid_password_management_action",
    });
    res.status(401).json({ error: "كلمة المرور غير صحيحة." });
    return false;
  }

  const result = verifySecondFactor(
    { totpSecret: user.totpSecret, totpBackupCodes: user.totpBackupCodes, totpLastUsedStep: null },
    code,
  );

  if (!result.valid) {
    audit("AUTH_2FA_FAILURE", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
      reason: "invalid_code_management_action",
    });
    res.status(401).json({ error: "كود التحقق غير صحيح." });
    return false;
  }

  return true;
};

export const disableTwoFactor = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!(await authorizeSensitiveAction(req, res))) return;

    await prisma.user.update({
      where: { id: req.user!.id },
      data: {
        totpSecret: null,
        totpEnabled: false,
        totpEnabledAt: null,
        totpBackupCodes: [],
        totpLastUsedStep: null,
      },
    });

    audit("AUTH_2FA_DISABLED", { req, actorId: req.user!.id, actorRole: req.user!.role, tenantId: req.user!.tenantId }, {});

    res.json({ message: "تم تعطيل التحقق بخطوتين.", enabled: false });
  } catch (error) {
    next(error);
  }
};

export const regenerateBackupCodes = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!(await authorizeSensitiveAction(req, res))) return;

    const backupCodes = generateBackupCodes();
    const hashes = backupCodes.map(hashBackupCode);

    await prisma.user.update({
      where: { id: req.user!.id },
      data: { totpBackupCodes: hashes },
    });

    audit("AUTH_2FA_BACKUP_CODES_REGENERATED", { req, actorId: req.user!.id, actorRole: req.user!.role, tenantId: req.user!.tenantId }, {});

    res.json({
      message: "تم توليد أكواد احتياطية جديدة. الأكواد السابقة لم تعد صالحة.",
      backupCodes,
    });
  } catch (error) {
    next(error);
  }
};
