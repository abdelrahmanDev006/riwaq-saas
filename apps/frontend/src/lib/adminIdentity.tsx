"use client";
import { createContext, useContext } from "react";
export type AdminRole = "OWNER" | "SUPPORT" | "FINANCE" | "ACADEMY";
// Supplied only by the layout after validating the current server session.
export const AdminRoleContext = createContext<AdminRole | null>(null);
export const useAdminRole = () => useContext(AdminRoleContext);
export function adminLanding(role?: string | null) {
  return role === "SUPPORT" ? "/admin/support" : role === "FINANCE" ? "/admin/finance" : "/admin";
}
