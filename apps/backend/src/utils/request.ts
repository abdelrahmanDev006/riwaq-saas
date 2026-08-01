import { Request } from "express";

export const getParam = (req: Request, name: string): string | undefined => {
  const value = req.params[name];
  if (Array.isArray(value)) return value[0];
  return value;
};

export const getTenantId = (req: Request): string | undefined => req.tenant?.id;

export const normalizeEmail = (email: unknown): string | undefined => {
  if (typeof email !== "string") return undefined;
  const normalized = email.trim().toLowerCase();
  return normalized.includes("@") ? normalized : undefined;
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
