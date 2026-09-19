import { Request } from "express";

export const getParam = (req: Request, name: string): string | undefined => {
  const value = req.params[name];
  if (Array.isArray(value)) return value[0];
  return value;
};

export const getTenantId = (req: Request): string | undefined => req.tenant?.id;

export const normalizeEmail = (email: unknown): string | undefined => {
  if (typeof email !== "string") return undefined;
  const trimmed = email.trim().toLowerCase();
  if (!trimmed.includes("@")) return undefined;

  const atIndex = trimmed.lastIndexOf("@");
  let localPart = trimmed.slice(0, atIndex);
  let domain = trimmed.slice(atIndex + 1);

  if (!localPart || !domain) return undefined;

  // Normalize Gmail and Googlemail addresses:
  // - Google ignores dots in the username (e.g. user.name@gmail.com -> username@gmail.com)
  // - Google ignores plus suffixes (e.g. user+tag@gmail.com -> user@gmail.com)
  // - googlemail.com is an alias for gmail.com
  if (domain === "gmail.com" || domain === "googlemail.com") {
    domain = "gmail.com";
    localPart = localPart.split("+")[0].replace(/\./g, "");
    if (!localPart) return undefined;
  }

  return `${localPart}@${domain}`;
};

export const isNonEmptyString = (value: unknown): value is string => {
  return typeof value === "string" && value.trim().length > 0;
};

export const LENGTH_LIMITS = {
  email: 254,
  firstName: 100,
  lastName: 100,
  phone: 20,
  title: 200,
  description: 5000,
  paymentInstructions: 2000,
  comment: 2000,
  senderPhone: 20,
} as const;

export const isWithinMaxLength = (
  value: string,
  max: number
): boolean => {
  return value.length <= max;
};

export interface PaginationParams {
  page: number;
  limit: number;
  offset: number;
}

export const getPagination = (
  req: Request,
  defaultLimit: number = 50,
  maxLimit: number = 100
): PaginationParams => {
  const rawPage = parseInt(req.query.page as string, 10);
  const rawLimit = parseInt(req.query.limit as string, 10);

  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  let limit = Number.isFinite(rawLimit) && rawLimit > 0 ? rawLimit : defaultLimit;
  if (limit > maxLimit) limit = maxLimit;

  return { page, limit, offset: (page - 1) * limit };
};

export const paginationMeta = (page: number, limit: number, total: number) => ({
  page,
  limit,
  total,
  totalPages: Math.ceil(total / limit),
});
