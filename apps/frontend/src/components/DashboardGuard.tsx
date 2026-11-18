"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import api from "@/lib/api";
import { getTenantUrl } from "@/lib/tenantUrl";
import SubscriptionLifecycleBanner from "./SubscriptionLifecycleBanner";
import ProfileCompletionBanner from "./ProfileCompletionBanner";
import { ShieldAlert, Lock, ArrowLeft, ShieldCheck, XCircle } from "lucide-react";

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
  tenantStatus?: string | null;
  suspensionReason?: string | null;
};

export default function DashboardGuard({ children }: { children: React.ReactNode }) {
  const [lifecycle, setLifecycle] = useState<SubscriptionLifecycle | null>(null);
  const [user, setUser] = useState<UserMe | null>(null);
  const [unauthorizedTenant, setUnauthorizedTenant] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const pathname = usePathname();
  const router = useRouter();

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

  const isSubscriptionPage = pathname === "/dashboard/subscription" || pathname?.endsWith("/dashboard/subscription");
  const isReceiptReviewPage = pathname === "/dashboard" || pathname?.endsWith("/dashboard");

  // Previously submitted receipts remain reviewable after the admin grace period.
  useEffect(() => {
    if (!loading && lifecycle?.isFrozen && !isSubscriptionPage && !isReceiptReviewPage) {
      router.replace("/dashboard/subscription");
    }
  }, [loading, lifecycle?.isFrozen, isSubscriptionPage, isReceiptReviewPage, router]);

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
      <div className="w-full max-w-2xl mx-auto my-12 p-8 md:p-12 rounded-3xl bg-surface border border-border-ui shadow-xl text-center flex flex-col items-center">
        <div className="w-20 h-20 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-600 flex items-center justify-center mb-6">
          <ShieldAlert className="w-10 h-10" />
        </div>
        <h1 className="text-2xl md:text-3xl font-black text-foreground mb-3">
          أنت لست مسؤولاً عن هذه الأكاديمية
        </h1>
        <p className="text-muted text-sm md:text-base max-w-lg leading-relaxed mb-8">
          أنت مسجل كمعلم في أكاديمية أخرى ({unauthorizedTenant}). لا تملك صلاحيات إدارة أو تعديل بيانات هذه الأكاديمية.
        </p>
        <a
          href={getTenantUrl(unauthorizedTenant, "/dashboard")}
          className="px-8 py-3.5 bg-primary-600 hover:bg-primary-500 text-white font-bold text-sm md:text-base rounded-xl shadow-xs transition-colors flex items-center gap-2"
        >
          <span>الانتقال إلى لوحة تحكم أكاديميتك</span>
          <ArrowLeft className="w-4 h-4" />
        </a>
      </div>
    );
  }

  // If tenant is suspended by superadmin
  if (!loading && user?.role !== "SUPER_ADMIN" && user?.tenantStatus === "SUSPENDED") {
    return (
      <div className="w-full max-w-3xl mx-auto my-12 p-8 md:p-12 rounded-3xl bg-surface border border-amber-300 dark:border-amber-900/60 shadow-xl text-center flex flex-col items-center relative overflow-hidden">
        <div className="w-20 h-20 rounded-2xl bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800 flex items-center justify-center mb-6">
          <ShieldAlert className="w-10 h-10" />
        </div>

        <h1 className="text-2xl md:text-3xl font-black text-foreground tracking-tight mb-3">
          تم تعليق هذه الأكاديمية مؤقتاً
        </h1>

        {user.suspensionReason ? (
          <div className="w-full max-w-xl my-4 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-right">
            <span className="block text-xs font-bold text-muted mb-1">سبب الإيقاف الموضح من الإدارة:</span>
            <p className="text-foreground text-sm font-semibold whitespace-pre-wrap leading-relaxed">
              {user.suspensionReason}
            </p>
          </div>
        ) : (
          <p className="text-muted text-sm md:text-base max-w-xl leading-relaxed mb-6">
            تم إيقاف نشاط الأكاديمية مؤقتاً من قبل إدارة منصة رِواق. يرجى التواصل مع فريق الدعم الفني للاستفسار ومعالجة سبب الإيقاف.
          </p>
        )}

        <div className="flex items-center gap-3 mt-4">
          <a
            href="https://wa.me/201017799101?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7%D9%8B%D8%8C%20%D8%AA%D9%85%20%D8%AA%D8%B9%D9%84%D9%8A%D9%82%20%D8%A3%D9%83%D8%A7%D8%AF%D9%8A%D9%85%D9%8A%D8%AA%D9%8A%20%D9%88%D8%A3%D8%B1%D8%BA%D8%A8%20%D9%81%D9%8A%20%D9%85%D8%B9%D8%B1%D9%81%D8%A9%20%D8%A7%D9%84%D8%AA%D9%81%D8%A7%D8%B5%D9%8A%D9%84%20%D9%88%D8%A5%D8%B9%D8%A7%D8%AF%D8%A9%20%D8%A7%D9%84%D8%AA%D9%81%D8%B9%D9%8A%D9%84"
            target="_blank"
            rel="noreferrer"
            className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm transition-all shadow-sm flex items-center gap-2"
          >
            <span>تواصل مع الدعم الفني عبر واتساب</span>
          </a>
        </div>
      </div>
    );
  }

  // If frozen and trying to access any dashboard page other than /dashboard/subscription
  if (!loading && lifecycle?.isFrozen && !isSubscriptionPage && !isReceiptReviewPage) {
    return (
      <div className="space-y-6">
        <SubscriptionLifecycleBanner />

        <div className="w-full max-w-3xl mx-auto my-8 p-8 md:p-12 rounded-3xl bg-surface border border-danger-300 dark:border-danger-900/60 shadow-xl text-center flex flex-col items-center relative overflow-hidden">
          {/* Lock Icon */}
          <div className="w-20 h-20 rounded-2xl bg-danger-50 dark:bg-danger-950 text-danger-600 dark:text-danger-400 border border-danger-200 dark:border-danger-800 flex items-center justify-center mb-6">
            <Lock className="w-10 h-10" />
          </div>

          <h1 className="text-2xl md:text-3xl font-black text-foreground tracking-tight mb-3">
            لوحة تحكم الأكاديمية مغلقة ومجمدة
          </h1>

          <p className="text-muted text-sm md:text-base max-w-2xl leading-relaxed mb-8">
            انتهت فترة اشتراك باقتك وانقضت مهلة السماح المحددة بـ 3 أيام. تم قفل التعديلات وإضافة الدروس وإدارة الطلاب
            واستقبال التسجيلات والمدفوعات الجديدة حتى يتم سداد رسوم التجديد. الطلاب المسجلون يواصلون الدراسة.
          </p>

          {/* Status grid */}
          <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl mb-8 text-right">
            <div className="p-4 rounded-xl bg-danger-50/50 dark:bg-danger-950/20 border border-danger-200 dark:border-danger-900/40 flex items-center gap-3">
              <XCircle className="w-5 h-5 text-danger-500 shrink-0" />
              <div className="text-xs md:text-sm font-bold text-foreground">
                إضافة أو تعديل الكورسات والدروس (معطل)
              </div>
            </div>
            <div className="p-4 rounded-xl bg-danger-50/50 dark:bg-danger-950/20 border border-danger-200 dark:border-danger-900/40 flex items-center gap-3">
              <XCircle className="w-5 h-5 text-danger-500 shrink-0" />
              <div className="text-xs md:text-sm font-bold text-foreground">
                تسجيل طلاب واشتراكات جديدة (معطل)
              </div>
            </div>
            <div className="p-4 rounded-xl bg-danger-50/50 dark:bg-danger-950/20 border border-danger-200 dark:border-danger-900/40 flex items-center gap-3">
              <XCircle className="w-5 h-5 text-danger-500 shrink-0" />
              <div className="text-xs md:text-sm font-bold text-foreground">
                استقبال مدفوعات جديدة (معطل)
              </div>
            </div>
            <div className="p-4 rounded-xl bg-success-50/50 dark:bg-success-950/20 border border-success-200 dark:border-success-900/40 flex items-center gap-3">
              <ShieldCheck className="w-5 h-5 text-success-600 shrink-0" />
              <div className="text-xs md:text-sm font-bold text-success-700 dark:text-success-300">
                جميع بياناتك وكورساتك وطلابك محفوظة 100%
              </div>
            </div>
          </div>

          {/* Action button */}
          <Link
            href="/dashboard/subscription"
            className="px-8 py-3.5 bg-danger-600 hover:bg-danger-500 text-white font-bold text-sm md:text-base rounded-xl shadow-xs transition-colors flex items-center gap-2"
          >
            <span>تجديد الاشتراك وفك التجميد الآن</span>
            <ArrowLeft className="w-4 h-4" />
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
