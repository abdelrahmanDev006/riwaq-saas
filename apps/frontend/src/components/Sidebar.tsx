"use client";

import { useEffect, useState } from "react";

import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import RiwaqLogo from "./RiwaqLogo";
import { ThemeToggle } from "./ThemeToggle";
import api, { clearLocalSession } from "@/lib/api";

const storageBaseUrl = process.env.NEXT_PUBLIC_STORAGE_BASE_URL || "http://localhost:4000/uploads";

interface PlanInfo {
  plan: string;
  coursesUsed: number;
  coursesLimit: number;
  studentsUsed: number;
  studentsLimit: number;
  allowQuizzes?: boolean;
  allowCoupons?: boolean;
  allowAdvancedAnalytics?: boolean;
}

export default function Sidebar() {
  const params = useParams();
  const pathname = usePathname() || "";
  const tenant = (params?.tenant as string) || "";

  const [planInfo, setPlanInfo] = useState<PlanInfo | null>(null);
  const [profile, setProfile] = useState<{ firstName: string; lastName: string; avatarUrl: string | null } | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const router = useRouter();

  const handleLogout = async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      // Ignore network errors
    }
    clearLocalSession();
    window.location.href = "/login";
  };

  useEffect(() => {
    fetchTenantPlan();
    api.get("/auth/me").then((res) => {
      const u = res.data?.user;
      if (u && u.role !== "SUPER_ADMIN") {
        setProfile({ firstName: u.firstName || "", lastName: u.lastName || "", avatarUrl: u.avatarUrl || null });
      }
    }).catch(() => {});
    const interval = setInterval(fetchTenantPlan, 30000);
    const onPlanUpdated = () => fetchTenantPlan();
    const onVisible = () => {
      if (document.visibilityState === "visible") fetchTenantPlan();
    };
    window.addEventListener("riwaq:planUpdated", onPlanUpdated);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(interval);
      window.removeEventListener("riwaq:planUpdated", onPlanUpdated);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    fetchTenantPlan();
  }, [pathname]);

  const fetchTenantPlan = async () => {
    try {
      const meRes = await api.get("/auth/me");
      const role = meRes.data?.user?.role;
      if (role !== "TENANT_ADMIN" && role !== "INSTRUCTOR" && role !== "SUPER_ADMIN") {
        return;
      }
      const res = await api.get("/tenant/stats");
      if (res.data?.tenant && res.data?.usage) {
        setPlanInfo({
          plan: res.data.tenant.plan || "FREE",
          coursesUsed: res.data.usage.coursesUsed || 0,
          coursesLimit: res.data.usage.coursesLimit || 1,
          studentsUsed: res.data.usage.studentsUsed || 0,
          studentsLimit: res.data.usage.studentsLimit || 20,
          allowQuizzes: res.data.planLimits?.allowQuizzes ?? false,
          allowCoupons: res.data.planLimits?.allowCoupons ?? false,
          allowAdvancedAnalytics: res.data.planLimits?.allowAdvancedAnalytics ?? false,
        });
      }
    } catch (err: any) {
      if (err?.response?.status !== 401) {
        console.error("Failed to load tenant plan in sidebar");
      }
    }
  };

  const isDashboardActive = pathname === "/dashboard" || pathname === `/${tenant}/dashboard`;
  const isCoursesActive = pathname.includes("/courses");
  const isStudentsActive = pathname.includes("/students");
  const isQuizzesActive = pathname.includes("/quizzes");
  const isCouponsActive = pathname.includes("/coupons");
  const isSubscriptionActive = pathname.includes("/subscription");
  const isAnalyticsActive = pathname.includes("/analytics");
  const isSettingsActive = pathname.includes("/settings");

  const getPlanBadge = (plan: string) => {
    switch (plan) {
      case "PRO":
        return { label: "باقة PRO", color: "bg-primary-100 text-primary-800 border-primary-300" };
      case "BASIC":
        return { label: "باقة أساسية", color: "bg-secondary-100 text-secondary-800 border-secondary-300" };
      case "ENTERPRISE":
        return { label: "باقة ذهبية", color: "bg-accent-100 text-accent-900 border-accent-300" };
      default:
        return { label: "الباقة المجانية", color: "bg-surface-hover text-muted border-border-ui" };
    }
  };

  const badge = planInfo ? getPlanBadge(planInfo.plan) : getPlanBadge("FREE");
  const isCoursesMaxed = planInfo ? planInfo.coursesUsed >= planInfo.coursesLimit && planInfo.coursesLimit < 999 : false;

  const lockBadge = (label: string) => (
    <span className="ms-auto inline-flex items-center gap-1.5" title="غير متاحة في باقتك الحالية">
      <svg className="w-3.5 h-3.5 text-warning-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
      </svg>
      <span className="text-[9px] font-black bg-warning-500/10 text-warning-600 border border-warning-500/20 px-1.5 py-0.5 rounded-md">{label}</span>
    </span>
  );

  const sectionLabel = (text: string) => (
    <div className="px-3.5 pt-4 pb-1 text-[10px] font-black uppercase tracking-widest text-muted/40">{text}</div>
  );

  const linkCls = (active: boolean) =>
    `relative flex items-center gap-3 px-3.5 py-2 rounded-xl text-sm font-bold transition-colors ${
      active
        ? "bg-primary-500/10 text-primary-700 dark:text-primary-300 font-black shadow-sm"
        : "text-muted hover:bg-surface-hover hover:text-foreground"
    }`;

  const activeBar = (active: boolean) => (
    <span
      className={`absolute start-0 inset-y-1.5 w-[3px] rounded-full bg-primary-500 transition-opacity ${
        active ? "opacity-100" : "opacity-0"
      }`}
    />
  );

  const navContent = (
    <div className="flex flex-col justify-between h-full">
      <div className="flex-1 overflow-y-auto sidebar-scroll">
        {/* Brand Header */}
        <div className="px-5 pt-5 pb-4 border-b border-border-ui flex items-center gap-3">
          <RiwaqLogo className="w-9 h-9 shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 className="text-[15px] font-black text-foreground tracking-tight leading-tight truncate">منصة رِواق</h2>
            <p className="text-[10px] font-bold text-muted truncate">بوابة المعلم</p>
          </div>
          <ThemeToggle />
        </div>

        {/* Navigation Menu */}
        <nav className="px-2.5 py-1 space-y-0.5">
          {sectionLabel("الرئيسية")}

          <Link href="/dashboard" className={linkCls(isDashboardActive)}>
            {activeBar(isDashboardActive)}
            <svg className="w-5 h-5 shrink-0 [stroke-width:1.8]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l9-9 9 9M5 10v10a1 1 0 001 1h4v-6h4v6h4a1 1 0 001-1V10" />
            </svg>
            <span className="truncate">لوحة التحكم</span>
          </Link>

          {sectionLabel("الإدارة")}

          <Link href="/dashboard/courses" className={linkCls(isCoursesActive)}>
            {activeBar(isCoursesActive)}
            <svg className="w-5 h-5 shrink-0 [stroke-width:1.8]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
            <span className="truncate">المحاضرات</span>
          </Link>

          <Link href="/dashboard/students" className={linkCls(isStudentsActive)}>
            {activeBar(isStudentsActive)}
            <svg className="w-5 h-5 shrink-0 [stroke-width:1.8]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
            <span className="truncate">الطلاب</span>
          </Link>

          <Link href="/dashboard/quizzes" className={linkCls(isQuizzesActive)}>
            {activeBar(isQuizzesActive)}
            <svg className="w-5 h-5 shrink-0 [stroke-width:1.8]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
            </svg>
            <span className="truncate">نتائج الاختبارات</span>
            {planInfo?.allowQuizzes === false && lockBadge("PRO")}
          </Link>

          <Link href="/dashboard/coupons" className={linkCls(isCouponsActive)}>
            {activeBar(isCouponsActive)}
            <svg className="w-5 h-5 shrink-0 [stroke-width:1.8]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M7 7h10M7 12h10m-7 5h7M5 3h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2z" />
            </svg>
            <span className="truncate">كوبونات الخصم</span>
            {planInfo?.allowCoupons === false && lockBadge("BASIC")}
          </Link>

          {sectionLabel("التقارير والاشتراك")}

          <Link href="/dashboard/analytics" className={linkCls(isAnalyticsActive)}>
            {activeBar(isAnalyticsActive)}
            <svg className="w-5 h-5 shrink-0 [stroke-width:1.8]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
            <span className="truncate">التقارير المتقدمة</span>
            {planInfo?.allowAdvancedAnalytics === false && lockBadge("PRO")}
          </Link>

          <Link href="/dashboard/subscription" className={linkCls(isSubscriptionActive)}>
            {activeBar(isSubscriptionActive)}
            <svg className="w-5 h-5 shrink-0 [stroke-width:1.8]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
            </svg>
            <span className="truncate">الاشتراك والترقية</span>
          </Link>

          <Link href="/dashboard/settings" className={linkCls(isSettingsActive)}>
            {activeBar(isSettingsActive)}
            <svg className="w-5 h-5 shrink-0 [stroke-width:1.8]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 001.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <span className="truncate">الإعدادات</span>
          </Link>

          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold transition-colors text-danger-500 hover:bg-danger-500/10 hover:text-danger-600"
          >
            <svg className="w-5 h-5 shrink-0 [stroke-width:1.8]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            <span>تسجيل الخروج</span>
          </button>
        </nav>
      </div>

      {/* Plan Usage & Upgrade Section */}
      <div className="p-3 space-y-2.5 border-t border-border-ui">
        {profile && (
          <Link
            href="/dashboard/settings"
            className="flex items-center gap-3 px-2.5 py-2 rounded-xl hover:bg-surface-hover transition-colors group"
          >
            {profile.avatarUrl ? (
              <img
                src={profile.avatarUrl.startsWith("http") ? profile.avatarUrl : `${storageBaseUrl}/${profile.avatarUrl}`}
                alt={`${profile.firstName} ${profile.lastName}`}
                className="w-9 h-9 rounded-full object-cover border-2 border-border-ui shrink-0"
              />
            ) : (
              <span className="w-9 h-9 rounded-full bg-primary-100 dark:bg-primary-500/15 border-2 border-border-ui flex items-center justify-center shrink-0">
                <span className="text-sm font-black text-primary-700 dark:text-primary-400">{`${profile.firstName} ${profile.lastName}`.trim().charAt(0) || "م"}</span>
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-black text-foreground truncate">{`${profile.firstName} ${profile.lastName}`.trim() || "المعلم"}</p>
              <p className="text-[10px] font-bold text-muted group-hover:text-primary-600 transition-colors">الملف الشخصي والإعدادات</p>
            </div>
            <svg className="w-3.5 h-3.5 text-muted shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" /></svg>
          </Link>
        )}

        {planInfo && (
          <div className="p-3 bg-surface-hover rounded-xl border border-border-ui space-y-2">
            <div className="flex items-center justify-between">
              <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${badge.color}`}>
                {badge.label}
              </span>
              <button
                onClick={() => router.push("/dashboard/subscription")}
                className="text-[10px] font-black text-primary-700 hover:underline"
              >
                ترقية الباقة
              </button>
            </div>

            {/* Courses Limit Progress */}
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] font-bold text-muted">
                <span>الكورسات:</span>
                <span className={isCoursesMaxed ? "text-danger-500 font-black" : "text-foreground font-black"}>
                  {planInfo.coursesUsed} من {planInfo.coursesLimit >= 999 ? "∞" : planInfo.coursesLimit}
                </span>
              </div>
              <div className="w-full bg-border-ui rounded-full h-1.5 overflow-hidden">
                <div
                  className={`h-1.5 rounded-full transition-all ${isCoursesMaxed ? "bg-danger-500/100" : "bg-primary-500"}`}
                  style={{
                    width: `${Math.min(100, (planInfo.coursesUsed / (planInfo.coursesLimit || 1)) * 100)}%`,
                  }}
                ></div>
              </div>
            </div>
          </div>
        )}

        <Link
          href="/"
          target="_blank"
          className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-border-ui text-foreground/80 hover:bg-surface-hover hover:text-primary-600 transition-colors text-xs font-bold group"
        >
          <div className="flex items-center gap-2.5">
            <svg className="w-4 h-4 text-primary-600 group-hover:scale-110 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
            <span>معاينة منصة الطلاب</span>
          </div>
          <span className="text-[10px] text-muted font-mono">↖</span>
        </Link>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Top Bar */}
      <header className="lg:hidden fixed top-0 inset-x-0 z-40 flex items-center justify-between px-4 py-3 bg-surface/90 backdrop-blur-2xl border-b border-border-ui">
        <div className="flex items-center gap-3">
          <RiwaqLogo className="w-9 h-9" />
          <span className="font-black text-sm text-foreground">منصة رِواق</span>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            onClick={() => setMobileOpen(true)}
            className="w-10 h-10 rounded-xl bg-surface-hover border border-border-ui text-foreground flex items-center justify-center active:scale-95 transition-all"
            aria-label="فتح القائمة"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16"></path>
            </svg>
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setMobileOpen(false)}></div>
          <aside className="absolute inset-y-0 start-0 w-80 max-w-[85vw] bg-surface border-e border-border-ui shadow-2xl overflow-y-auto">
            {navContent}
          </aside>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-72 bg-surface/90 backdrop-blur-2xl border-e border-border-ui shadow-sm flex-col h-screen sticky top-0 z-30 transition-all">
        {navContent}
      </aside>
    </>
  );
}