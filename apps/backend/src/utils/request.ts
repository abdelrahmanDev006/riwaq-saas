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
