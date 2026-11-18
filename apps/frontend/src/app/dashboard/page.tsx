"use client";

import { useEffect } from "react";
import api from "@/lib/api";
import { getTenantUrl } from "@/lib/tenantUrl";

export default function RootDashboardRedirect() {
  useEffect(() => {
    const storedSubdomain = localStorage.getItem("riwaq_subdomain");
    const storedRole = localStorage.getItem("riwaq_role");

    if (storedRole === "SUPER_ADMIN") {
      window.location.href = "/admin";
      return;
    }

    if (storedSubdomain && (storedRole === "TENANT_ADMIN" || storedRole === "INSTRUCTOR")) {
      window.location.href = getTenantUrl(storedSubdomain, "/dashboard");
      return;
    }

    api.get("/auth/me")
      .then((res) => {
        const user = res.data?.user;
        if (!user) {
          window.location.href = "/login";
          return;
        }

        if (user.role === "SUPER_ADMIN") {
          window.location.href = "/admin";
          return;
        }

        if (user.subdomain && (user.role === "TENANT_ADMIN" || user.role === "INSTRUCTOR")) {
          window.location.href = getTenantUrl(user.subdomain, "/dashboard");
          return;
        }

        window.location.href = "/login";
      })
      .catch(() => {
        window.location.href = "/login";
      });
  }, []);

  return (
    <div className="flex items-center justify-center min-h-screen bg-background text-foreground">
      <div className="flex flex-col items-center gap-3">
        <div className="w-10 h-10 border-3 border-primary-500/30 border-t-primary-600 rounded-full animate-spin"></div>
        <p className="text-xs font-bold text-muted">جاري التوجيه إلى لوحة التحكم الخاصة بك...</p>
      </div>
    </div>
  );
}
