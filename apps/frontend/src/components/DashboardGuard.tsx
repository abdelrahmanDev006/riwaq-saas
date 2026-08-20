"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import api from "@/lib/api";
import { getTenantUrl } from "@/lib/tenantUrl";
import SubscriptionLifecycleBanner from "./SubscriptionLifecycleBanner";
import ProfileCompletionBanner from "./ProfileCompletionBanner";

type SubscriptionLifecycle = {
  phase: "ACTIVE" | "EXPIRING_SOON" | "GRACE_PERIOD" | "EXPIRED";
  plan: string;
  status: string;
  daysRemaining: number;
  graceDaysRemaining: number;
  isExpiringSoon: boolean;
  isGracePeriod: boolean;
  isExpired: boolean;
  isFrozen: boolean;
  message: string | null;
};

type UserMe = {
  id: string;
  role: string;
  subdomain: string | null;
  firstName: string;
  lastName: string;
};

export default function DashboardGuard({ children }: { children: React.ReactNode }) {
  const [lifecycle, setLifecycle] = useState<SubscriptionLifecycle | null>(null);
  const [user, setUser] = useState<UserMe | null>(null);
  const [unauthorizedTenant, setUnauthorizedTenant] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const pathname = usePathname();

  useEffect(() => {
    let currentSubdomain = "";
    if (typeof window !== "undefined") {
      const hostname = window.location.hostname;
      if (hostname.endsWith(".localhost")) {
        currentSubdomain = hostname.slice(0, hostname.indexOf(".localhost"));
      } else {
        const parts = hostname.split(".");
        if (parts.length >= 3 && parts[0] !== "www" && parts[0] !== "api" && parts[0] !== "admin") {
          currentSubdomain = parts[0];
        }
      }
    }

    Promise.all([
      api.get("/auth/me").catch(() => null),
      api.get("/subscription").catch(() => null),
    ])
      .then(([meRes, subRes]) => {
        const u = meRes?.data?.user;
        if (!u) {
          window.location.href = "/login";
          return;
        }

        if (u.role !== "TENANT_ADMIN" && u.role !== "INSTRUCTOR" && u.role !== "SUPER_ADMIN") {
          window.location.href = "/";
          return;
        }

        // Multi-tenant check: Is this teacher accessing another teacher's academy dashboard?
        if (u.role !== "SUPER_ADMIN" && u.subdomain && currentSubdomain && u.subdomain !== currentSubdomain) {
          setUser(u);
          setUnauthorizedTenant(u.subdomain);
          setLoading(false);
          return;
        }

        setUser(u);
        if (subRes?.data?.lifecycle) {
          setLifecycle(subRes.data.lifecycle);
        }
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
      });
  }, [pathname]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="w-12 h-12 border-4 border-primary-500/30 border-t-primary-600 rounded-full animate-spin"></div>
      </div>
    );
  }

  // If a teacher from another academy tries to access this dashboard
  if (unauthorizedTenant && user) {
    return (
      <div className="w-full max-w-2xl mx-auto my-12 p-8 md:p-12 rounded-[2.5rem] bg-surface glass-panel border border-border-ui shadow-2xl text-center flex flex-col items-center">
        <div className="w-20 h-20 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-600 flex items-center justify-center text-3xl mb-6 shadow-inner">
          🔒
        </div>
        <h1 className="text-2xl md:text-3xl font-black text-foreground mb-3">
          أنت لست مسؤولاً عن هذه الأكاديمية
        </h1>
        <p className="text-muted text-sm md:text-base max-w-lg leading-relaxed mb-8">
          أنت مسجل كمعلم في أكاديمية أخرى ({unauthorizedTenant}). لا تملك صلاحيات إدارة أو تعديل بيانات هذه الأكاديمية.
        </p>
        <a
          href={getTenantUrl(unauthorizedTenant, "/dashboard")}
          className="px-8 py-4 gradient-primary text-white font-black text-sm md:text-base rounded-2xl shadow-xl shadow-primary-600/30 hover:scale-105 transition-all flex items-center gap-2"
        >
          <span>الانتقال إلى لوحة تحكم أكاديميتك</span>
          <span>←</span>
        </a>
      </div>
    );
  }

  const isSubscriptionPage = pathname === "/dashboard/subscription";

  // If frozen and trying to access any dashboard page other than /dashboard/subscription
  if (!loading && lifecycle?.isFrozen && !isSubscriptionPage) {
    return (
      <div className="space-y-6">
        <SubscriptionLifecycleBanner />

        <div className="w-full max-w-4xl mx-auto my-8 p-8 md:p-12 rounded-[2.5rem] bg-gradient-to-b from-card to-background border-2 border-red-500/30 shadow-2xl text-center flex flex-col items-center relative overflow-hidden">
          <div className="absolute inset-0 bg-red-500/5 mix-blend-overlay pointer-events-none"></div>

          {/* Animated Lock Icon */}
          <div className="w-24 h-24 rounded-full bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 flex items-center justify-center text-4xl mb-6 shadow-inner animate-bounce">
            🔒
          </div>

          <h1 className="text-3xl md:text-4xl font-black text-foreground tracking-tight mb-3">
            لوحة تحكم الأكاديمية مغلقة ومجمدة
          </h1>

          <p className="text-muted-foreground text-sm md:text-base max-w-2xl leading-relaxed mb-8">
            انتهت فترة اشتراك باقتك وانقضت مهلة السماح المحددة بـ 3 أيام. تم قفل التعديلات وإضافة الدروس وإدارة الطلاب
            وتشغيل الفيديوهات مؤقتاً حتى يتم سداد رسوم التجديد.
          </p>

          {/* Status grid */}
          <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl mb-8 text-right">
            <div className="p-4 rounded-2xl bg-red-500/5 border border-red-500/20 flex items-center gap-3">
              <span className="text-red-500 font-bold text-lg">🚫</span>
              <div className="text-xs md:text-sm font-bold text-foreground">
                إضافة أو تعديل الكورسات والدروس (معطل)
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-red-500/5 border border-red-500/20 flex items-center gap-3">
              <span className="text-red-500 font-bold text-lg">🚫</span>
              <div className="text-xs md:text-sm font-bold text-foreground">
                بث ومشاهدة الفيديوهات للطلاب (معطل)
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-red-500/5 border border-red-500/20 flex items-center gap-3">
              <span className="text-red-500 font-bold text-lg">🚫</span>
              <div className="text-xs md:text-sm font-bold text-foreground">
                استقبال إيصالات شراء الطلاب الجدد (معطل)
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center gap-3">
              <span className="text-emerald-500 font-bold text-lg">✅</span>
              <div className="text-xs md:text-sm font-bold text-emerald-700 dark:text-emerald-300">
                جميع بياناتك وكورساتك وطلابك محفوظة 100%
              </div>
            </div>
          </div>

          {/* Action button */}
          <Link
            href="/dashboard/subscription"
            className="px-8 py-4 bg-red-600 hover:bg-red-700 text-white font-black text-sm md:text-base rounded-2xl shadow-xl shadow-red-600/30 hover:scale-105 active:scale-95 transition-all flex items-center gap-2"
          >
            <span>تجديد الاشتراك وفك التجميد الآن</span>
            <span>🚀</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <SubscriptionLifecycleBanner />
      <ProfileCompletionBanner href="/dashboard/settings" />
      {children}
    </div>
  );
}
