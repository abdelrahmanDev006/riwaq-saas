import {normalizePhone,isValidPhone,requiresProfileCompletion} from "../utils/studentProfile";
import { getTenantEntitlements } from "../utils/tenantEntitlements";
import { Request, Response, NextFunction } from "express";
import crypto from "crypto";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { prisma } from "@riwaq/database";
import { env } from "../config/env";
import { normalizeTenantSubdomain } from "../middlewares/tenant.middleware";
import { isNonEmptyString, isWithinMaxLength, LENGTH_LIMITS, normalizeEmail } from "../utils/request";
import { clearAdminAuthCookie, clearAuthCookie, getCookie, getImpersonationRefreshJtiCookie, getRefreshToken, REFRESH_COOKIE_NAME, setAuthCookie, setImpersonationRefreshJtiCookie, setRefreshCookie } from "../utils/authCookies";
import { sendEmailVerificationCode, sendResetPasswordEmail } from "../utils/email";
import { notifyTeacherNewStudent } from "../utils/email";
import { notifyTenantStaff } from "../utils/notification";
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
} from "../utils/authTokens";
import { TRIAL_DAYS } from "../config/plans";
import { audit } from "../utils/audit";
import { issueSuperAdminLoginChallenge, recordSuperAdminLoginFailure } from "../utils/loginOtp";
import { redeemHandoffCode, createHandoffCode } from "../utils/handoff";
import { generateStudentCode } from "../utils/studentCode";
import { acceptsNewEnrollments, calculateSubscriptionLifecycle } from "../utils/subscriptionHealth";

const SELF_SERVICE_PLANS = new Set(["FREE", "BASIC", "PRO", "ULTRA"]);
const MIN_PASSWORD_LENGTH = 12;
const EMAIL_VERIFY_TTL_MS = 15 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const OTP_LOCKOUT_MS = 30 * 60 * 1000; // 30 minutes

// SEC-05: Account lockout after repeated failed login attempts.
// Mitigates distributed brute-force attacks across multiple IPs.
const MAX_LOGIN_ATTEMPTS = 10;
const LOGIN_LOCKOUT_MS = 30 * 60 * 1000; // 30 minutes

const generateEmailVerifyCode = (): string =>
  String(crypto.randomInt(100_000, 1_000_000));

// OTPs are stored as a purpose-bound SHA-256 hash: a database read (or backup
// leak) cannot be replayed into an account takeover. The email is part of the
// hash input so the same code for different accounts produces different hashes.
const hashEmailVerifyCode = (email: string, code: string): string =>
  crypto.createHash("sha256").update(`email-verify:${email.toLowerCase().trim()}:${code}`).digest("hex");

const timingSafeEqualHex = (a: string, b: string): boolean => {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
};

const isTestEnv = (): boolean => process.env.NODE_ENV === "test";

export const register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const email = normalizeEmail(req.body.email);
    const { firstName, lastName, phone, academyName } = req.body;
    const password = req.body.password;
    if (!isValidPhone(phone)) { res.status(400).json({error:"رقم الموبايل مطلوب وبصيغة صحيحة."}); return; }
    const tenantSubdomain = normalizeTenantSubdomain(req.headers["x-tenant-subdomain"] as string | undefined);

    if (!email || !isNonEmptyString(password) || !isNonEmptyString(firstName) || !isNonEmptyString(lastName)) {
      res.status(400).json({ error: "الاسم والبريد الإلكتروني وكلمة المرور مطلوبة وبصيغة صحيحة." });
      return;
    }

    if (!isWithinMaxLength(email, LENGTH_LIMITS.email) || !isWithinMaxLength(firstName, LENGTH_LIMITS.firstName) || !isWithinMaxLength(lastName, LENGTH_LIMITS.lastName)) {
      res.status(400).json({ error: "Input exceeds the maximum allowed length." });
      return;
    }

    if (phone !== undefined && !isNonEmptyString(phone) && phone !== null) {
      res.status(400).json({ error: "Phone number is invalid." });
      return;
    }
    if (isNonEmptyString(phone) && !isWithinMaxLength(phone, LENGTH_LIMITS.phone)) {
      res.status(400).json({ error: "Phone number exceeds the maximum allowed length." });
      return;
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      res.status(400).json({ error: `كلمة المرور يجب ألا تقل عن ${MIN_PASSWORD_LENGTH} حرف.` });
      return;
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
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
        if (env.REQUIRE_EMAIL_VERIFICATION && !existingUser.emailVerifiedAt) {
          const code = generateEmailVerifyCode();
          await prisma.user.update({
            where: { id: existingUser.id },
            data: {
              emailVerifyCode: hashEmailVerifyCode(email, code),
              emailVerifyExpiry: new Date(Date.now() + EMAIL_VERIFY_TTL_MS),
              emailVerifyAttempts: 0,
              emailVerifyLockedUntil: null,
            },
          });
          sendEmailVerificationCode(email, code);

          res.status(200).json({
            needsVerification: true,
            email,
            message: "حسابك مسجل بالفعل ولكن لم يتم تفعيله بعد. تم إرسال كود التحقق مجدداً إلى بريدك.",
          });
          return;
        }

        res.status(400).json({ error: "هذا البريد الإلكتروني مسجل بالفعل في هذه الأكاديمية. يرجى تسجيل الدخول بدلاً من ذلك." });
        return;
      }

      const limits = (await getTenantEntitlements(tenant.id)).limits;
      try {
        user = await prisma.$transaction(async (tx) => {
          const existingUserInTx = await tx.user.findFirst({
            where: { email, tenantId: tenant.id },
          });
          if (existingUserInTx) {
            throw new Error("STUDENT_EXISTS");
          }

          // Lock the tenant row to prevent concurrent limit race conditions
          await tx.$queryRaw`SELECT id FROM "Tenant" WHERE id = ${tenant.id} FOR UPDATE`;

          const subscription = await tx.tenantSubscription.findUnique({ where: { tenantId: tenant.id } });
          if (!acceptsNewEnrollments(calculateSubscriptionLifecycle(subscription, tenant.createdAt))) {
            throw new Error("ACADEMY_SUBSCRIPTION_EXPIRED");
          }

          const currentStudentsCount = await tx.user.count({
            where: { tenantId: tenant.id, role: "STUDENT", deletedAt: null },
          });
          if (currentStudentsCount >= limits.maxStudents) {
            throw new Error("PLAN_LIMIT_REACHED");
          }

          const studentCode = await generateStudentCode(tx);
          return tx.user.create({
            data: {
              email,
              passwordHash,
              firstName: firstName.trim(),
              lastName: lastName.trim(),
              phone: normalizePhone(phone),
              role: "STUDENT",
              tenantId: tenant.id,
              studentCode,
              ...(!env.REQUIRE_EMAIL_VERIFICATION ? { emailVerifiedAt: new Date() } : {}),
            },
          });
        }, { isolationLevel: "Serializable" });
      } catch (error: any) {
        if (error?.message === "ACADEMY_SUBSCRIPTION_EXPIRED") {
          res.status(403).json({ error: "انتهى اشتراك الأكاديمية وتوقف تسجيل الطلاب الجدد مؤقتاً.", code: "ACADEMY_SUBSCRIPTION_EXPIRED" });
          return;
        }
        if (error?.message === "STUDENT_EXISTS" || error?.code === "P2002") {
          res.status(400).json({ error: "هذا البريد الإلكتروني مسجل بالفعل في هذه الأكاديمية. يرجى تسجيل الدخول بدلاً من ذلك." });
          return;
        }
        if (error?.message === "PLAN_LIMIT_REACHED") {
          res.status(403).json({
            error: `وصلت هذه الأكاديمية للحد الأقصى المسموح به من الطلاب (${limits.maxStudents} طالب). يرجى التواصل مع إدارة الأكاديمية.`,
          });
          return;
        }
        throw error;
      }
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

      const existingTeacher = await prisma.user.findFirst({
        where: { email, role: { in: ["TENANT_ADMIN", "INSTRUCTOR", "SUPER_ADMIN"] } },
      });
      if (existingTeacher) {
        res.status(400).json({ error: "هذا البريد الإلكتروني مسجل بالفعل كمعلم أو مسؤول. الرجاء تسجيل الدخول أو استخدام بريد آخر." });
        return;
      }

      // All new academies start on the FREE plan.
      // Teachers upgrade by paying through their dashboard subscription page.

      user = await prisma.$transaction(async (tx) => {
        const newTenant = await tx.tenant.create({
          data: {
            name: isNonEmptyString(academyName) ? academyName.trim() : `أكاديمية ${firstName.trim()}`,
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
            passwordHash,
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            phone: normalizePhone(phone),
            role: "TENANT_ADMIN",
            tenantId: newTenant.id,
            ...(!env.REQUIRE_EMAIL_VERIFICATION ? { emailVerifiedAt: new Date() } : {}),
          },
        });
      });
    }

    if (env.REQUIRE_EMAIL_VERIFICATION && !isTestEnv()) {
      const code = generateEmailVerifyCode();
      await prisma.user.update({
        where: { id: user.id },
        data: {
          emailVerifyCode: hashEmailVerifyCode(user.email, code),
          emailVerifyExpiry: new Date(Date.now() + EMAIL_VERIFY_TTL_MS),
          emailVerifyAttempts: 0,
          emailVerifyLockedUntil: null,
        },
      });
      sendEmailVerificationCode(user.email, code);

      audit("AUTH_REGISTER_PENDING_VERIFICATION", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
        tenantSubdomain,
      });

      res.status(201).json({
        needsVerification: true,
        email: user.email,
      });
    } else {
      if (!user.emailVerifiedAt) {
        await prisma.user.update({ where: { id: user.id }, data: { emailVerifiedAt: new Date() } });
      }

      const { accessToken, refreshToken } = await createSession(user);
      // Any regular login supersedes a lingering super-admin session on this
      // browser, so admin cookies never survive a lower-privileged login.
      clearAdminAuthCookie(res);
      setAuthCookie(res, accessToken);
      setRefreshCookie(res, refreshToken);

      audit("AUTH_LOGIN_SUCCESS", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
        method: "register",
        tenantSubdomain,
      });

      const resolvedSubdomain = tenantSubdomain || (typeof req.body.subdomain === "string" ? normalizeTenantSubdomain(req.body.subdomain) : undefined);

      res.status(201).json({ 
        message: "Registration successful", 
        role: user.role, 
        firstName: user.firstName,
        token: accessToken,
        refreshToken,
        subdomain: resolvedSubdomain,
        handoffCode: createHandoffCode(accessToken, refreshToken, user.role, user.firstName, resolvedSubdomain),
      });
    }

    // Notify teacher of new student (fire-and-forget)
    if (tenantSubdomain && user.role === "STUDENT" && user.tenantId) {
      notifyTenantStaff(user.tenantId, {
        type: "STUDENT_REGISTERED",
        title: "طالب جديد في الأكاديمية",
        message: `انضم الطالب ${user.firstName} ${user.lastName} إلى منصتك.`,
        link: "/dashboard/students",
      }).catch(() => {});

      const tenant = await prisma.tenant.findUnique({
        where: { subdomain: tenantSubdomain },
        include: { users: { where: { role: "TENANT_ADMIN" }, select: { email: true, firstName: true }, take: 1 } },
      });
      const adminEmail = tenant?.users[0]?.email;
      if (adminEmail) {
        notifyTeacherNewStudent(adminEmail, tenant.name, `${user.firstName} ${user.lastName}`);
      }
    }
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
      : // Root-domain login allows SUPER_ADMIN and teachers (TENANT_ADMIN / INSTRUCTOR) to sign in.
        await prisma.user.findFirst({
          where: {
            email,
            OR: [
              { role: "SUPER_ADMIN" },
              { role: { in: ["TENANT_ADMIN", "INSTRUCTOR"] }, tenant: { status: "ACTIVE" } },
            ],
          },
          include: { tenant: true },
        });

    if (!user) {
      audit("AUTH_LOGIN_FAILURE", { req }, { reason: "user_not_found", email: email ?? null, tenantSubdomain });
      res.status(401).json({ error: "البريد الإلكتروني أو كلمة المرور غير صحيحة." });
      return;
    }

    if (user.tenant && user.tenant.status !== "ACTIVE") {
      audit("AUTH_LOGIN_FAILURE", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
        reason: "tenant_inactive",
      });
      res.status(403).json({ error: "هذه الأكاديمية غير نشطة حالياً." });
      return;
    }

    // SEC-05: Check account lockout BEFORE bcrypt to fail fast and avoid
    // wasting CPU on locked accounts.
    if (user.loginLockedUntil && user.loginLockedUntil > new Date()) {
      const remainingMs = user.loginLockedUntil.getTime() - Date.now();
      const remainingMin = Math.ceil(remainingMs / 60_000);
      audit("AUTH_LOGIN_FAILURE", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
        reason: "account_locked",
        lockedUntil: user.loginLockedUntil.toISOString(),
      });
      res.status(429).json({
        error: `تم تعليق تسجيل الدخول مؤقتاً بسبب محاولات فاشلة متكررة. يرجى المحاولة بعد ${remainingMin} دقيقة.`,
      });
      return;
    }

    if (user.deletedAt) {
      audit("AUTH_LOGIN_FAILURE", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
        reason: "account_deleted",
      });
      res.status(401).json({ error: "البريد الإلكتروني أو كلمة المرور غير صحيحة." });
      return;
    }

    // Check suspension before bcrypt to avoid timing side-channels while preserving security.
    if (user.isSuspended) {
      audit("AUTH_LOGIN_FAILURE", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
        reason: "account_suspended",
      });
      res.status(403).json({ error: "حسابك موقوف مؤقتاً في هذه الأكاديمية. يرجى التواصل مع الدعم الفني." });
      return;
    }

    // Google-only users don't have a password — guide them to Google Sign-In
    // without disclosing that the account exists or how it was created.
    if (!user.passwordHash) {
      audit("AUTH_LOGIN_FAILURE", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
        reason: "google_only_account",
      });
      res.status(401).json({ error: "البريد الإلكتروني أو كلمة المرور غير صحيحة." });
      return;
    }

    if (env.REQUIRE_EMAIL_VERIFICATION && !isTestEnv() && !user.emailVerifiedAt) {
      audit("AUTH_LOGIN_FAILURE", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
        reason: "email_not_verified",
      });
      res.status(403).json({
        code: "EMAIL_NOT_VERIFIED",
        error: "يرجى تأكيد بريدك الإلكتروني أولاً. أدخل الكود الذي أرسلناه إليك.",
      });
      return;
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      if (user.role === "SUPER_ADMIN") {
        const failure = await recordSuperAdminLoginFailure(user.id);
        if (failure.status !== "recorded") {
          res.status(failure.status === "locked" ? 429 : 401).json({ error: "البريد الإلكتروني أو كلمة المرور غير صحيحة أو تم تعليق تسجيل الدخول مؤقتاً." });
          return;
        }
        audit("AUTH_LOGIN_FAILURE", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
          reason: failure.attempts >= MAX_LOGIN_ATTEMPTS ? "account_locked_threshold" : "invalid_password",
          attempts: failure.attempts,
        });
        res.status(401).json({ error: "البريد الإلكتروني أو كلمة المرور غير صحيحة." });
        return;
      }
      // SEC-05: Increment failed attempts counter and lock if threshold reached.
      const newAttempts = (user.loginFailedAttempts || 0) + 1;
      const updateData: Record<string, unknown> = {
        loginFailedAttempts: newAttempts,
        lastLoginAttempt: new Date(),
      };
      if (newAttempts >= MAX_LOGIN_ATTEMPTS) {
        updateData.loginLockedUntil = new Date(Date.now() + LOGIN_LOCKOUT_MS);
        audit("AUTH_LOGIN_FAILURE", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
          reason: "account_locked_threshold",
          attempts: newAttempts,
        });
      } else {
        audit("AUTH_LOGIN_FAILURE", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
          reason: "invalid_password",
          attempts: newAttempts,
        });
      }
      await prisma.user.update({ where: { id: user.id }, data: updateData });
      res.status(401).json({ error: "البريد الإلكتروني أو كلمة المرور غير صحيحة." });
      return;
    }

    // SEC-05: Reset lockout counter on successful login.
    if (user.role !== "SUPER_ADMIN" && (user.loginFailedAttempts > 0 || user.loginLockedUntil)) {
      await prisma.user.update({
        where: { id: user.id },
        data: { loginFailedAttempts: 0, loginLockedUntil: null, lastLoginAttempt: null },
      });
    }

    // Privileged accounts must clear the email second factor before a session exists.
    if (user.role === "SUPER_ADMIN" && user.adminPasskeysEnabled) {
      res.status(403).json({ code: "ADMIN_PASSKEY_REQUIRED", error: "Use your administrator passkey to sign in." });
      return;
    }

    if (user.role === "SUPER_ADMIN") {
      const gate = await issueSuperAdminLoginChallenge(user, "app");
      if (gate) {
        audit("AUTH_2FA_CODE_SENT", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
          method: "email",
        });
        res.json(gate);
        return;
      }
      res.status(403).json({ code: "ADMIN_LOGIN_REQUIRED", error: "يرجى تسجيل الدخول من صفحة الإدارة لاستكمال رمز الأمان." });
      return;
    }

    const { accessToken, refreshToken } = await createSession(user);
    // Any regular login supersedes a lingering super-admin session on this
    // browser, so admin cookies never survive a lower-privileged login.
    clearAdminAuthCookie(res);
    setAuthCookie(res, accessToken);
    setRefreshCookie(res, refreshToken);

    audit("AUTH_LOGIN_SUCCESS", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
      method: "login",
      tenantSubdomain,
    });

    res.json({
      message: "Login successful",
      token: accessToken,
      refreshToken,
      role: user.role,
      permissions: user.permissions ?? [],
      tenantId: user.tenantId,
      subdomain: user.tenant?.subdomain,
      firstName: user.firstName,
      isSuspended: user.isSuspended,
      handoffCode: createHandoffCode(accessToken, refreshToken, user.role, user.firstName, user.tenant?.subdomain),
    });
  } catch (error) {
    next(error);
  }
};

export const verifyEmail = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const email = normalizeEmail(req.body.email);
    const code = typeof req.body.code === "string" ? req.body.code.trim() : "";
    const tenantSubdomain = normalizeTenantSubdomain(req.headers["x-tenant-subdomain"] as string | undefined);

    if (!email || !isNonEmptyString(code)) {
      res.status(400).json({ error: "البريد الإلكتروني وكود التأكيد مطلوبان." });
      return;
    }

    const user = tenantSubdomain
      ? await prisma.user.findFirst({
          where: { email, tenant: { subdomain: tenantSubdomain, status: "ACTIVE" } },
          include: { tenant: true },
        })
      : await prisma.user.findFirst({
          where: { email, role: { in: ["TENANT_ADMIN", "INSTRUCTOR"] }, tenant: { status: "ACTIVE" } },
          include: { tenant: true },
        });

    if (!user) {
      // Generic error: avoids revealing whether the address exists.
      res.status(400).json({ error: "الكود غير صحيح أو منتهي الصلاحية. اطلب كوداً جديداً." });
      return;
    }

    if (user.role === "SUPER_ADMIN") {
      res.status(403).json({ code: "ADMIN_LOGIN_REQUIRED", error: "يرجى تسجيل الدخول من صفحة الإدارة." });
      return;
    }

    // SEC-05: Check lockout before allowing OTP verification
    if (user.emailVerifyLockedUntil && new Date() < user.emailVerifyLockedUntil) {
      const remainingMs = user.emailVerifyLockedUntil.getTime() - Date.now();
      const remainingMin = Math.ceil(remainingMs / 60_000);
      res.status(429).json({ error: `تم تجاوز عدد المحاولات المسموح بها. حاول مرة أخرى بعد ${remainingMin} دقيقة.` });
      return;
    }

    if (
      !user.emailVerifyCode ||
      !user.emailVerifyExpiry ||
      !timingSafeEqualHex(user.emailVerifyCode, hashEmailVerifyCode(user.email, code))
    ) {
      // SEC-05: Increment failed attempts and lock if threshold reached
      const newAttempts = (user.emailVerifyAttempts ?? 0) + 1;
      const lockout = newAttempts >= OTP_MAX_ATTEMPTS
        ? { emailVerifyLockedUntil: new Date(Date.now() + OTP_LOCKOUT_MS), emailVerifyAttempts: 0 }
        : { emailVerifyAttempts: newAttempts };
      await prisma.user.update({ where: { id: user.id }, data: lockout });

      if (newAttempts >= OTP_MAX_ATTEMPTS) {
        res.status(429).json({ error: "تم تجاوز عدد المحاولات المسموح بها. حاول مرة أخرى بعد 30 دقيقة." });
      } else {
        res.status(400).json({ error: `الكود غير صحيح. لديك ${OTP_MAX_ATTEMPTS - newAttempts} محاولات متبقية.` });
      }
      return;
    }

    if (new Date() > user.emailVerifyExpiry) {
      res.status(400).json({ error: "انتهت صلاحية الكود. اطلب كوداً جديداً." });
      return;
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerifiedAt: new Date(),
        emailVerifyCode: null,
        emailVerifyExpiry: null,
        emailVerifyAttempts: 0,
        emailVerifyLockedUntil: null,
      },
    });

    const { accessToken, refreshToken } = await createSession(user);
    clearAdminAuthCookie(res);
    setAuthCookie(res, accessToken);
    setRefreshCookie(res, refreshToken);

    audit("AUTH_EMAIL_VERIFIED", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {});

    res.json({
      message: "تم تأكيد بريدك الإلكتروني بنجاح",
      token: accessToken,
      refreshToken,
      role: user.role,
      tenantId: user.tenantId,
      subdomain: user.tenant?.subdomain,
      firstName: user.firstName,
      isSuspended: user.isSuspended,
      handoffCode: createHandoffCode(accessToken, refreshToken, user.role, user.firstName, user.tenant?.subdomain),
    });
  } catch (error) {
    next(error);
  }
};

export const resendEmailVerification = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const email = normalizeEmail(req.body.email);
    const tenantSubdomain = normalizeTenantSubdomain(req.headers["x-tenant-subdomain"] as string | undefined);

    if (!email) {
      res.status(400).json({ error: "البريد الإلكتروني مطلوب." });
      return;
    }

    const user = tenantSubdomain
      ? await prisma.user.findFirst({ where: { email, tenant: { subdomain: tenantSubdomain, status: "ACTIVE" } } })
      : await prisma.user.findFirst({
          where: { email, role: { in: ["TENANT_ADMIN", "INSTRUCTOR"] }, tenant: { status: "ACTIVE" } },
        });

    if (!user) {
      // Generic response: do not reveal whether the address is registered.
      res.json({ message: "إذا كان الحساب موجوداً وغير مؤكد، فقد أرسلنا كوداً جديداً." });
      return;
    }

    if (user.emailVerifiedAt) {
      res.json({ message: "إذا كان الحساب موجوداً وغير مؤكد، فقد أرسلنا كوداً جديداً." });
      return;
    }

    // OTP lockout survives a resend: otherwise an attacker who exhausted the
    // attempt budget could clear the lockout by requesting a fresh code.
    if (user.emailVerifyLockedUntil && new Date() < user.emailVerifyLockedUntil) {
      const remainingMin = Math.ceil((user.emailVerifyLockedUntil.getTime() - Date.now()) / 60_000);
      res.status(429).json({ error: `تم تجاوز عدد المحاولات المسموح بها. حاول مرة أخرى بعد ${remainingMin} دقيقة.` });
      return;
    }

    const code = generateEmailVerifyCode();
    await prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerifyCode: hashEmailVerifyCode(user.email, code),
        emailVerifyExpiry: new Date(Date.now() + EMAIL_VERIFY_TTL_MS),
        // emailVerifyAttempts/emailVerifyLockedUntil are intentionally preserved.
      },
    });
    sendEmailVerificationCode(user.email, code);

    audit("AUTH_EMAIL_VERIFICATION_RESENT", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {});

    res.json({
      message: "تم إرسال كود جديد إلى بريدك الإلكتروني.",
    });
  } catch (error) {
    next(error);
  }
};

export const logout = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userId = req.user?.id;
    const userRole = req.user?.role;
    const tenantId = req.user?.tenantId;

    if (userId) {
      await prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      audit("AUTH_LOGOUT", { req, actorId: userId, actorRole: userRole, tenantId });
    }

    const rawRefreshToken = req.cookies?.riwaq_refresh || getCookie(req, REFRESH_COOKIE_NAME);
    if (rawRefreshToken && typeof rawRefreshToken === "string") {
      const parsed = parseRefreshToken(rawRefreshToken);
      if (parsed?.jti) {
        await prisma.refreshToken.updateMany({
          where: { jti: parsed.jti, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
    }
  } catch (error) {
    // Ignore database errors on logout
  } finally {
    clearAuthCookie(res);
    res.json({ message: "Logged out successfully" });
  }
};

export const refreshAccessToken = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const rawRefreshToken = getRefreshToken(req);
    if (!rawRefreshToken || typeof rawRefreshToken !== "string") {
      res.status(401).json({ error: "Unauthorized: Refresh token missing" });
      return;
    }

    const parsed = parseRefreshToken(rawRefreshToken);
    if (!parsed) {
      audit("AUTH_REFRESH_FAILURE", { req }, { reason: "malformed_token" });
      res.status(401).json({ error: "Unauthorized: Invalid refresh token" });
      return;
    }

    const { jti, secret } = parsed;

    // O(1) indexed lookup by JTI, then verify the secret hash.
    const tokenRecord = await prisma.refreshToken.findUnique({
      where: { jti },
      include: { user: true },
    });

    if (!tokenRecord || tokenRecord.revokedAt || tokenRecord.expiresAt <= new Date()) {
      // A token that was consumed by rotation and is being presented again is
      // proof of theft: revoke the whole family. Tokens revoked by the session
      // cap / logout / password change have no successor and are merely invalid.
      const reuseOfRotatedToken = !!tokenRecord?.replacedByJti;
      if (reuseOfRotatedToken) {
        await prisma.refreshToken.updateMany({
          where: { userId: tokenRecord!.userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      audit("AUTH_REFRESH_FAILURE", { req }, {
        reason: tokenRecord
          ? tokenRecord.revokedAt
            ? reuseOfRotatedToken
              ? "reuse_of_rotated_token"
              : "revoked"
            : "expired"
          : "jti_not_found",
        familyRevoked: reuseOfRotatedToken,
      });
      res.status(401).json({ error: "Unauthorized: Invalid refresh token" });
      return;
    }

    const isValid = await compareRefreshToken(secret, tokenRecord.tokenHash);
    if (!isValid) {
      audit("AUTH_REFRESH_FAILURE", { req, actorId: tokenRecord.user.id, actorRole: tokenRecord.user.role, tenantId: tokenRecord.user.tenantId }, {
        reason: "hash_mismatch",
      });
      res.status(401).json({ error: "Unauthorized: Invalid refresh token" });
      return;
    }

    const user = tokenRecord.user;
    if (user.isSuspended) {
      audit("AUTH_REFRESH_FAILURE", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
        reason: "account_suspended",
      });
      res.status(403).json({ error: "Account suspended" });
      return;
    }

    // Rotate the refresh token: only the first concurrent request wins. The
    // conditional update guarantees the token is not already revoked/replayed.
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
      audit("AUTH_REFRESH_FAILURE", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, { reason: "session_context_or_factor_invalid" });
      res.status(401).json({ error: "Unauthorized: Session context or required factor is no longer valid" });
      return;
    }

    if ("replayed" in rotationResult) {
      // Refresh-token reuse means the token was stolen: revoke the entire
      // session family so neither the attacker nor the victim keeps access
      // with a token that may have been issued to the attacker.
      await prisma.refreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      audit("AUTH_REFRESH_FAILURE", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId }, {
        reason: "concurrent_reuse",
        familyRevoked: true,
      });
      res.status(401).json({ error: "Unauthorized: Refresh token has already been used" });
      return;
    }

    const { accessToken, refreshToken: newRefreshToken } = rotationResult;

    // If this session was created via super-admin impersonation, keep tracking
    // the rotated refresh token so admin logout can still terminate it.
    const impersonatedJti = getImpersonationRefreshJtiCookie(req);
    if (impersonatedJti && impersonatedJti === tokenRecord.jti) {
      const newJti = parseRefreshToken(newRefreshToken)?.jti;
      if (newJti) {
        setImpersonationRefreshJtiCookie(res, newJti);
      }
    }

    setAuthCookie(res, accessToken);
    setRefreshCookie(res, newRefreshToken);

    audit("AUTH_REFRESH", { req, actorId: user.id, actorRole: user.role, tenantId: user.tenantId });

    res.json({
      message: "Token refreshed successfully",
      token: accessToken,
      refreshToken: newRefreshToken,
      role: user.role,
      tenantId: user.tenantId,
      firstName: user.firstName,
    });
  } catch (error) {
    next(error);
  }
};

export const getMe = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    let user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        studentCode: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        avatarUrl: true,
        role: true,
        platformAdminRole: true,
        adminPasskeysEnabled: true,
        permissions: true,
        isSuspended: true,
        tenantId: true,
        passwordHash: true,
        tenant: { select: { subdomain: true } },
      },
    });

    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    if (user.role === "STUDENT" && !user.studentCode) {
      const newCode = await generateStudentCode();
      await prisma.user.update({
        where: { id: user.id },
        data: { studentCode: newCode },
      });
      user.studentCode = newCode;
    }

    const { passwordHash, ...safeUser } = user;
    res.json({
      user: {
        ...safeUser,
        requiresProfileCompletion: requiresProfileCompletion(user),
        platformAdminRole: user.role === "SUPER_ADMIN" ? user.platformAdminRole ?? "OWNER" : null,
        permissions: user.permissions ?? [],
        hasPassword: !!passwordHash,
        subdomain: user.tenant?.subdomain ?? null,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateMe = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const firstName = isNonEmptyString(req.body.firstName) ? req.body.firstName.trim() : undefined;
    const lastName = isNonEmptyString(req.body.lastName) ? req.body.lastName.trim() : undefined;
    const phone = req.body.phone !== undefined ? normalizePhone(req.body.phone) : undefined;
    if (req.user?.role === "STUDENT" && (
      (req.body.phone !== undefined && !isValidPhone(req.body.phone)) ||
      (req.body.firstName !== undefined && (!firstName || firstName === "مستخدم")) ||
      (req.body.lastName !== undefined && (!lastName || lastName === "جوجل"))
    )) {res.status(400).json({error:"أدخل اسمك ورقم موبايل صحيح لإكمال بياناتك."}); return;}
    
    let avatarUrlUpdate: string | null | undefined = undefined;
    if (req.body.avatarUrl === null || req.body.avatarUrl === "") {
      avatarUrlUpdate = null;
    } else if (typeof req.body.avatarUrl === "string" && req.body.avatarUrl.trim().length > 0) {
      avatarUrlUpdate = req.body.avatarUrl.trim();
    }

    if (firstName !== undefined) {
      if (!isWithinMaxLength(firstName, LENGTH_LIMITS.firstName)) {
        res.status(400).json({ error: "الاسم الأول يتجاوز الحد الأقصى للطول." });
        return;
      }
    }
    if (lastName !== undefined) {
      if (!isWithinMaxLength(lastName, LENGTH_LIMITS.lastName)) {
        res.status(400).json({ error: "اسم العائلة يتجاوز الحد الأقصى للطول." });
        return;
      }
    }
    if (phone !== undefined && !isWithinMaxLength(phone, LENGTH_LIMITS.phone)) {
      res.status(400).json({ error: "رقم الهاتف يتجاوز الحد الأقصى للطول." });
      return;
    }

    if (
      firstName === undefined &&
      lastName === undefined &&
      phone === undefined &&
      avatarUrlUpdate === undefined
    ) {
      res.status(400).json({ error: "لا توجد بيانات صالحة للتحديث." });
      return;
    }

    const user = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(firstName !== undefined ? { firstName } : {}),
        ...(lastName !== undefined ? { lastName } : {}),
        ...(phone !== undefined ? { phone } : {}),
        ...(avatarUrlUpdate !== undefined ? { avatarUrl: avatarUrlUpdate } : {}),
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        avatarUrl: true,
        role: true,
        isSuspended: true,
        tenantId: true,
      },
    });

    audit("PROFILE_UPDATE", { req, actorId: userId, actorRole: req.user?.role, tenantId: req.user?.tenantId }, {});

    res.json({ message: "تم تحديث البيانات بنجاح.", user });
  } catch (error) {
    next(error);
  }
};

export const changeMyPassword = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    if (req.user?.role === "INSTRUCTOR") {
      res.status(403).json({
        error: "غير مصرح للمدرس المساعد بتغيير كلمة المرور. يتم تعيين كلمة المرور حصراً بواسطة إدارة الأكاديمية.",
        code: "INSTRUCTOR_PASSWORD_CHANGE_FORBIDDEN",
      });
      return;
    }

    const currentPassword = req.body.currentPassword;
    const newPassword = req.body.newPassword;

    if (!isNonEmptyString(currentPassword) || !isNonEmptyString(newPassword)) {
      res.status(400).json({ error: "كلمة المرور الحالية والجديدة مطلوبتان." });
      return;
    }

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      res.status(400).json({ error: `كلمة المرور الجديدة يجب ألا تقل عن ${MIN_PASSWORD_LENGTH} أحرف.` });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { passwordHash: true, role: true, adminPasskeysEnabled: true, sessionVersion: true },
    });

    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    if (user.role === 'SUPER_ADMIN' && user.adminPasskeysEnabled) {
      res.status(400).json({ code: 'ADMIN_SECURE_PASSWORD_REQUIRED', error: 'Use the administrator security screen to confirm changing your recovery password with a passkey.' });
      return;
    }

    if (!user.passwordHash) {
      res.status(400).json({ error: "لا يمكن تغيير كلمة المرور للحسابات المرتبطة بتسجيل دخول خارجي." });
      return;
    }

    const matches = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!matches) {
      res.status(400).json({ error: "كلمة المرور الحالية غير صحيحة." });
      return;
    }

    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
      const live = await tx.user.findUnique({ where: { id: userId } });
      if (!live || live.deletedAt || live.isSuspended || live.role !== user.role || live.sessionVersion !== user.sessionVersion || live.passwordHash !== user.passwordHash || (live.role === 'SUPER_ADMIN' && live.adminPasskeysEnabled)) {
        throw Object.assign(new Error('Account changed. Use the administrator security screen for recovery password changes.'), { statusCode: 400 });
      }
      await tx.user.update({ where: { id: userId }, data: { passwordHash, ...(live.role === 'SUPER_ADMIN' ? { sessionVersion: { increment: 1 }, loginOtpCodeHash: null, loginOtpExpiresAt: null, loginOtpAttempts: 0, loginOtpBackupCodes: [] } : {}) } });
      await tx.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
      if (live.role === 'SUPER_ADMIN') {
        await tx.adminWebAuthnChallenge.updateMany({ where: { userId, consumedAt: null }, data: { consumedAt: new Date() } });
        await tx.adminStepUpApproval.deleteMany({ where: { userId } });
        await tx.passwordResetToken.updateMany({ where: { userId, consumedAt: null }, data: { consumedAt: new Date() } });
      }
    });

    audit("PROFILE_PASSWORD_CHANGE", { req, actorId: userId, actorRole: req.user?.role, tenantId: req.user?.tenantId }, {});

    res.json({ message: "تم تغيير كلمة المرور بنجاح." });
  } catch (error) {
    next(error);
  }
};

const RESET_TOKEN_EXPIRY = "15m";
const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;
const ROOT_DOMAIN = env.ROOT_DOMAIN || (env.NODE_ENV === "production" ? "riwaq-academy.org" : "localhost:3000");

const hashResetTokenJti = (jti: string): string =>
  crypto.createHash("sha256").update(`password-reset:${jti}`).digest("hex");

export const forgotPassword = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const email = normalizeEmail(req.body.email);
    const tenantSubdomain = normalizeTenantSubdomain(
      req.headers["x-tenant-subdomain"] as string | undefined
    );

    if (!email) {
      res.status(400).json({ error: "البريد الإلكتروني مطلوب." });
      return;
    }

    let user;
    if (tenantSubdomain) {
      // Student or teacher on a specific academy subdomain
      user = await prisma.user.findFirst({
        where: {
          email,
          role: { not: "INSTRUCTOR" },
          tenant: { subdomain: tenantSubdomain, status: "ACTIVE" },
        },
        include: { tenant: true },
      });
    } else {
      // Root-domain: teacher or super admin recovering password
      user = await prisma.user.findFirst({
        where: {
          email,
          OR: [
            { role: "TENANT_ADMIN", tenant: { status: "ACTIVE" } },
            { role: "SUPER_ADMIN" },
          ],
        },
        include: { tenant: true },
      });
    }

    // Always return 200 to avoid email enumeration
    if (!user) {
      res.json({ message: "إذا كان البريد الإلكتروني مسجلاً، ستصل رسالة إعادة التعيين." });
      return;
    }

    // Each reset request issues a single-use token. The JTI is stored hashed so
    // that a database leak alone cannot be replayed into a password reset.
    const jti = crypto.randomUUID();
    const token = jwt.sign(
      { userId: user.id, purpose: "password-reset", jti },
      env.JWT_SECRET,
      { expiresIn: RESET_TOKEN_EXPIRY }
    );

    const now = new Date();
    await prisma.$transaction([
      // Prune stale rows for this user to keep the table bounded.
      prisma.passwordResetToken.deleteMany({
        where: {
          userId: user.id,
          OR: [{ consumedAt: { not: null } }, { expiresAt: { lt: now } }],
        },
      }),
      prisma.passwordResetToken.create({
        data: {
          tokenHash: hashResetTokenJti(jti),
          userId: user.id,
          expiresAt: new Date(now.getTime() + RESET_TOKEN_TTL_MS),
        },
      }),
    ]);

    const academyName = user.tenant?.name || "منصة رِواق";

    const protocol = env.COOKIE_SECURE ? "https" : "http";
    const host = user.tenant
      ? `${user.tenant.subdomain}.${ROOT_DOMAIN}`
      : ROOT_DOMAIN;
    const resetLink = `${protocol}://${host}/reset-password?token=${token}`;

    await sendResetPasswordEmail(user.email, resetLink, academyName);

    res.json({ message: "إذا كان البريد الإلكتروني مسجلاً، ستصل رسالة إعادة التعيين." });
  } catch (error) {
    next(error);
  }
};

export const resetPassword = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { token, password } = req.body;

    if (!token || !isNonEmptyString(password)) {
      res.status(400).json({ error: "الرمز وكلمة المرور الجديدة مطلوبان." });
      return;
    }

    if (password.length < MIN_PASSWORD_LENGTH || password.length > 128) {
      res.status(400).json({ error: `كلمة المرور يجب ألا تقل عن ${MIN_PASSWORD_LENGTH} حرفاً.` });
      return;
    }

    let payload: { userId: string; purpose: string; jti?: string };
    try {
      payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] }) as { userId: string; purpose: string; jti?: string };
    } catch {
      res.status(400).json({ error: "انتهت صلاحية الرابط أو الرمز غير صالح." });
      return;
    }

    if (payload.purpose !== "password-reset" || !payload.userId || !payload.jti) {
      res.status(400).json({ error: "رمز إعادة التعيين غير صالح." });
      return;
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: { role: true },
    });

    if (targetUser?.role === "INSTRUCTOR") {
      res.status(403).json({
        error: "غير مصرح للمدرس المساعد بإعادة تعيين كلمة المرور. يرجى مراجعة إدارة الأكاديمية.",
        code: "INSTRUCTOR_PASSWORD_RESET_FORBIDDEN",
      });
      return;
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const now = new Date();

    // Serialize reset with passkey enrollment and recovery, and claim the
    // reset capability in the same transaction as credential invalidation.
    const changed = await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${payload.userId} FOR UPDATE`;
      const live = await tx.user.findUnique({ where: { id: payload.userId } });
      if (!live || live.deletedAt || live.role === 'INSTRUCTOR') return false;
      const adminAccount = live.role === 'SUPER_ADMIN';
      if (adminAccount && Buffer.byteLength(password, 'utf8') > 72) {
        throw Object.assign(new Error('Recovery password must be at most 72 bytes'), { statusCode: 400 });
      }
      const consumed = await tx.passwordResetToken.updateMany({
        where: { tokenHash: hashResetTokenJti(payload.jti!), userId: payload.userId, consumedAt: null, expiresAt: { gt: now } },
        data: { consumedAt: now },
      });
      if (consumed.count !== 1) return false;
      await tx.user.update({
        where: { id: live.id },
        data: { passwordHash, ...(adminAccount ? { sessionVersion: { increment: 1 }, loginOtpCodeHash: null, loginOtpExpiresAt: null, loginOtpAttempts: 0, loginOtpBackupCodes: [] } : {}) },
      });
      await tx.refreshToken.updateMany({ where: { userId: live.id, revokedAt: null }, data: { revokedAt: now } });
      if (adminAccount) {
        await tx.adminWebAuthnChallenge.updateMany({ where: { userId: live.id, consumedAt: null }, data: { consumedAt: now } });
        await tx.adminStepUpApproval.deleteMany({ where: { userId: live.id } });
        await tx.passwordResetToken.updateMany({ where: { userId: live.id, consumedAt: null }, data: { consumedAt: now } });
        await tx.auditLog.create({ data: { action: 'ADMIN_PASSWORD_RESET', actorId: live.id, actorRole: live.role } });
      }
      return true;
    });

    if (!changed) {
      res.status(400).json({ error: "انتهت صلاحية الرابط أو الرمز غير صالح." });
      return;
    }

    res.json({ message: "تم تغيير كلمة المرور بنجاح. يمكنك تسجيل الدخول الآن." });
  } catch (error) {
    next(error);
  }
};

export const redeemHandoff = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { code } = req.body;

    if (!code || typeof code !== "string") {
      res.status(400).json({ error: "Handoff code is required." });
      return;
    }

    const entry = redeemHandoffCode(code);
    if (!entry) {
      res.status(401).json({ error: "Invalid or expired handoff code." });
      return;
    }

    // Set tokens as httpOnly cookies
    if (!entry.isImpersonation) {
      clearAdminAuthCookie(res);
    }
    setAuthCookie(res, entry.accessToken);
    setRefreshCookie(res, entry.refreshToken);

    res.json({
      token: entry.accessToken,
      refreshToken: entry.refreshToken,
      role: entry.role,
      firstName: entry.firstName,
      subdomain: entry.subdomain,
    });
  } catch (error) {
    next(error);
  }
};
