import { Request } from "express";
import { prisma, Prisma } from "@riwaq/database";
import { logger } from "./logger";

type AuditAction =
  | "AUTH_LOGIN_ATTEMPT"
  | "AUTH_LOGIN_SUCCESS"
  | "AUTH_LOGIN_FAILURE"
  | "AUTH_LOGOUT"
  | "AUTH_EMAIL_VERIFIED"
  | "AUTH_EMAIL_VERIFICATION_RESENT"
  | "AUTH_REGISTER_PENDING_VERIFICATION"
  | "AUTH_REFRESH"
  | "AUTH_REFRESH_FAILURE"
  | "AUTH_2FA_CODE_SENT"
  | "AUTH_2FA_CODE_RESENT"
  | "AUTH_2FA_BACKUP_CODES_ISSUED"
  | "AUTH_2FA_SUCCESS"
  | "AUTH_2FA_FAILURE"
  | "ADMIN_LOGIN"
  | "ADMIN_BOOTSTRAP"
  | "ADMIN_PIN_UPDATED"
  | "ADMIN_IMPERSONATE"
  | "ADMIN_REFRESH"
  | "ADMIN_REFRESH_FAILURE"
  | "ADMIN_TENANT_CREATE"
  | "ADMIN_TENANT_DELETE"
  | "ADMIN_TENANT_TOGGLE_STATUS"
  | "ADMIN_TENANT_UPDATE_PLAN"
  | "ADMIN_PAYMENT_UPDATE_STATUS"
  | "PAYMENT_RECEIPT_SUBMIT"
  | "PAYMENT_RECEIPT_AUTO_APPROVE"
  | "PAYMENT_APPROVE"
  | "PAYMENT_REJECT"
  | "PAYMENT_SETTINGS_UPDATE"
  | "PAYMOB_CHECKOUT_INITIATED"
  | "PAYMOB_PAYMENT_SUCCESS"
  | "SUBSCRIPTION_PAYMENT_SUBMIT"
  | "ADMIN_APPROVE_SUBSCRIPTION"
  | "LESSON_LIKE"
  | "LESSON_UNLIKE"
  | "REFUND_REQUEST"
  | "REFUND_APPROVE"
  | "REFUND_REJECT"
  | "ADMIN_REJECT_SUBSCRIPTION"
  | "STUDENT_STATUS_TOGGLE"
  | "STUDENT_UPDATE"
  | "STUDENT_DELETE"
  | "COURSE_CREATE"
  | "COURSE_UPDATE"
  | "COURSE_DELETE"
  | "COURSE_PUBLISH"
  | "LESSON_CREATE"
  | "LESSON_UPDATE"
  | "LESSON_DELETE"
  | "MODULE_CREATE"
  | "MODULE_UPDATE"
  | "MODULE_DELETE"
  | "ENROLLMENT_CREATED"
  | "REVIEW_SUBMIT"
  | "PROFILE_UPDATE"
  | "PROFILE_PASSWORD_CHANGE"
  | "COUPON_CREATE"
  | "COUPON_DELETE"
  | "QUIZ_SAVE"
  | "QUIZ_TIME_LIMIT_UPDATE"
  | "QUIZ_DELETE"
  | "QUIZ_SUBMIT"
  | "LESSON_COMMENT_ADD"
  | "LESSON_COMMENT_DELETE"
  | "INSTRUCTOR_CREATE"
  | "INSTRUCTOR_UPDATE"
  | "INSTRUCTOR_DELETE"
  | "ADMIN_UPDATE_PLATFORM_SETTINGS";

interface AuditContext {
  req?: Request;
  actorId?: string;
  actorRole?: string;
  tenantId?: string | null;
  ip?: string;
  userAgent?: string;
}

const getRequestContext = (req?: Request): Partial<AuditContext> => {
  if (!req) return {};
  return {
    ip: req.ip || req.socket?.remoteAddress || undefined,
    userAgent: req.headers["user-agent"],
    actorId: req.user?.id,
    actorRole: req.user?.role,
    tenantId: req.tenant?.id,
  };
};

export const audit = (
  action: AuditAction,
  context: AuditContext,
  meta?: Record<string, unknown>
) => {
  const requestContext = getRequestContext(context.req);
  const actorId = context.actorId ?? requestContext.actorId ?? "anonymous";
  const actorRole = context.actorRole ?? requestContext.actorRole ?? "unknown";
  const tenantId = context.tenantId ?? requestContext.tenantId ?? null;
  const ip = context.ip ?? requestContext.ip ?? "unknown";
  const userAgent = context.userAgent ?? requestContext.userAgent ?? "unknown";

  const sanitizedMeta = meta ? sanitizeAuditMeta(meta) : undefined;

  logger.info("AUDIT", {
    action,
    actorId,
    actorRole,
    tenantId,
    ip,
    userAgent,
    ...(sanitizedMeta || {}),
  });

  // Durable append-only trail: stdout alone is lost on log rotation, and a
  // missing audit record makes payment/tenant decisions unprovable. Persistence
  // is fire-and-forget so audit logging never blocks or breaks the request.
  const entityId =
    sanitizedMeta && typeof sanitizedMeta.entityId === "string" ? sanitizedMeta.entityId : null;

  void prisma.auditLog
    .create({
      data: {
        action,
        actorId: actorId === "anonymous" ? null : actorId,
        actorRole,
        tenantId,
        entityId,
        ...(sanitizedMeta ? { metadata: sanitizedMeta as Prisma.InputJsonValue } : {}),
        ip,
        userAgent,
      },
    })
    .catch((error: unknown) => {
      logger.error("Failed to persist audit log", {
        action,
        error: error instanceof Error ? error.message : String(error),
      });
    });
};

const SENSITIVE_AUDIT_KEYS = new Set([
  "password",
  "passwordHash",
  "currentPassword",
  "newPassword",
  "token",
  "refreshToken",
  "accessToken",
  "jwt",
  "secret",
  "apiKey",
  "apiSecret",
  "creditCard",
  "cardNumber",
  "cvv",
  "receiptImageUrl",
  "senderPhone",
  "vodafoneCashNumber",
  "instaPayId",
  "paymentInstructions",
  "paymobApiKey",
  "paymobSecretKey",
  "paymobPublicKey",
  "paymobHmacSecret",
]);

const sanitizeAuditMeta = (meta: Record<string, unknown>): Record<string, unknown> => {
  const sanitized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (SENSITIVE_AUDIT_KEYS.has(key)) {
      sanitized[key] = "[REDACTED]";
    } else if (Array.isArray(value)) {
      // Recurse into arrays as well: secrets can be nested inside list values.
      sanitized[key] = value.map((item) =>
        typeof item === "object" && item !== null
          ? sanitizeAuditMeta(item as Record<string, unknown>)
          : item
      );
    } else if (typeof value === "object" && value !== null) {
      sanitized[key] = sanitizeAuditMeta(value as Record<string, unknown>);
    } else {
      sanitized[key] = value;
    }
  }
  return sanitized;
};
