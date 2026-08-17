"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import RiwaqLogo from "./RiwaqLogo";
import { ThemeToggle } from "./ThemeToggle";
import api, { clearLocalSession } from "@/lib/api";
import {
  LayoutDashboard,
  BookOpen,
  Users,
  FileQuestion,
  Tag,
  BarChart3,
  CreditCard,
  Settings,
  LogOut,
  ExternalLink,
  Lock,
  ChevronLeft,
  Menu,
} from "lucide-react";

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
        return { label: "باقة PRO الاحترافية", color: "gradient-gold text-white border-accent-400/40 shadow-sm" };
      case "BASIC":
        return { label: "الباقة الأساسية", color: "bg-primary-50 dark:bg-primary-500/15 text-primary-700 dark:text-primary-300 border-primary-200 dark:border-primary-500/20" };
      case "ENTERPRISE":
        return { label: "باقة المؤسسات VIP", color: "gradient-academic text-white border-primary-400/40 shadow-sm" };
      default:
        return { label: "الباقة التجريبية", color: "bg-surface-hover text-muted border-border-ui" };
    }
  };

  const badge = planInfo ? getPlanBadge(planInfo.plan) : getPlanBadge("FREE");
  const isCoursesMaxed = planInfo ? planInfo.coursesUsed >= planInfo.coursesLimit && planInfo.coursesLimit < 999 : false;

  const lockBadge = (label: string) => (
    <span className="ms-auto inline-flex items-center gap-1" title="غير متاحة في باقتك الحالية">
      <Lock className="w-3 h-3 text-accent-500" />
      <span className="text-[9px] font-black bg-accent-50 dark:bg-accent-500/10 text-accent-700 dark:text-accent-300 border border-accent-200 dark:border-accent-500/20 px-1.5 py-0.5 rounded-md">
        {label}
      </span>
    </span>
  );

  const sectionLabel = (text: string) => (
    <div className="px-3.5 pt-4 pb-1.5 text-[10px] font-black uppercase tracking-widest text-muted/60">
      {text}
    </div>
  );

  const linkCls = (active: boolean) =>
    `relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all ${
      active
        ? "gradient-primary text-white font-black shadow-md shadow-primary-700/25 scale-[1.01]"
        : "text-muted hover:bg-surface-hover hover:text-foreground"
    }`;

  const navContent = (
    <div className="flex flex-col justify-between h-full">
      <div className="flex-1 overflow-y-auto sidebar-scroll">
        {/* Brand Header */}
        <div className="px-5 pt-5 pb-4 border-b border-border-ui flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <RiwaqLogo className="w-9 h-9 shrink-0 shadow-md shadow-primary-700/25" />
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-black text-foreground tracking-tight leading-tight truncate">منصة رِواق</h2>
              <p className="text-[10px] font-bold text-accent-600 dark:text-accent-400 truncate">بوابة إدارة المعلم</p>
            </div>
          </Link>
          <ThemeToggle />
        </div>

        {/* Navigation Menu */}
        <nav className="px-3 py-2 space-y-1">
          {sectionLabel("الرئيسية")}

          <Link href="/dashboard" className={linkCls(isDashboardActive)}>
            <LayoutDashboard className="w-4 h-4 shrink-0" />
            <span className="truncate">لوحة المؤشرات</span>
          </Link>

          {sectionLabel("المحتوى والطلاب")}

          <Link href="/dashboard/courses" className={linkCls(isCoursesActive)}>
            <BookOpen className="w-4 h-4 shrink-0" />
            <span className="truncate">المحاضرات والدورات</span>
          </Link>

          <Link href="/dashboard/students" className={linkCls(isStudentsActive)}>
            <Users className="w-4 h-4 shrink-0" />
            <span className="truncate">شؤون الطلاب</span>
          </Link>

          <Link href="/dashboard/quizzes" className={linkCls(isQuizzesActive)}>
            <FileQuestion className="w-4 h-4 shrink-0" />
            <span className="truncate">الاختبارات التفاعلية</span>
            {planInfo?.allowQuizzes === false && lockBadge("PRO")}
          </Link>

          <Link href="/dashboard/coupons" className={linkCls(isCouponsActive)}>
            <Tag className="w-4 h-4 shrink-0" />
            <span className="truncate">كوبونات الخصم</span>
            {planInfo?.allowCoupons === false && lockBadge("BASIC")}
          </Link>

          {sectionLabel("النمو والاشتراك")}

          <Link href="/dashboard/analytics" className={linkCls(isAnalyticsActive)}>
            <BarChart3 className="w-4 h-4 shrink-0" />
            <span className="truncate">التقارير المتقدمة</span>
            {planInfo?.allowAdvancedAnalytics === false && lockBadge("PRO")}
          </Link>

          <Link href="/dashboard/subscription" className={linkCls(isSubscriptionActive)}>
            <CreditCard className="w-4 h-4 shrink-0" />
            <span className="truncate">الاشتراك والترقية</span>
          </Link>

          <Link href="/dashboard/settings" className={linkCls(isSettingsActive)}>
            <Settings className="w-4 h-4 shrink-0" />
            <span className="truncate">إعدادات الأكاديمية</span>
          </Link>

          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-colors text-danger-600 dark:text-danger-400 hover:bg-danger-50 dark:hover:bg-danger-500/10"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>تسجيل الخروج</span>
          </button>
        </nav>
      </div>

      {/* Plan Usage & Upgrade Footer */}
      <div className="p-3 space-y-2.5 border-t border-border-ui bg-surface/50">
        {profile && (
          <Link
            href="/dashboard/settings"
            className="flex items-center gap-3 px-2.5 py-2 rounded-xl hover:bg-surface-hover transition-colors group"
          >
            {profile.avatarUrl ? (
              <img
                src={profile.avatarUrl.startsWith("http") ? profile.avatarUrl : `${storageBaseUrl}/${profile.avatarUrl}`}
                alt={`${profile.firstName} ${profile.lastName}`}
                className="w-8 h-8 rounded-xl object-cover border-2 border-border-ui shrink-0 shadow-sm"
              />
            ) : (
              <span className="w-8 h-8 rounded-xl gradient-primary text-white flex items-center justify-center shrink-0 shadow-sm font-black text-xs">
                {`${profile.firstName} ${profile.lastName}`.trim().charAt(0) || "م"}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-black text-foreground truncate">{`${profile.firstName} ${profile.lastName}`.trim() || "المعلم"}</p>
              <p className="text-[10px] font-bold text-muted group-hover:text-primary-600 transition-colors">إعدادات الحساب</p>
            </div>
            <ChevronLeft className="w-3.5 h-3.5 text-muted shrink-0" />
          </Link>
        )}

        {planInfo && (
          <div className="p-3 bg-surface-hover rounded-2xl border border-border-ui space-y-2 shadow-sm">
            <div className="flex items-center justify-between">
              <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full border ${badge.color}`}>
                {badge.label}
              </span>
              <button
                onClick={() => router.push("/dashboard/subscription")}
                className="text-[10px] font-black text-primary-700 dark:text-primary-300 hover:text-accent-600 transition-colors"
              >
                ترقية الباقة
              </button>
            </div>

            {/* Courses Limit Progress */}
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] font-bold text-muted">
                <span>استهلاك الكورسات:</span>
                <span className={isCoursesMaxed ? "text-danger-500 font-black" : "text-foreground font-black"}>
                  {planInfo.coursesUsed} من {planInfo.coursesLimit >= 999 ? "∞" : planInfo.coursesLimit}
                </span>
              </div>
              <div className="w-full bg-border-ui/60 rounded-full h-1.5 overflow-hidden">
                <div
                  className={`h-1.5 rounded-full transition-all ${
                    isCoursesMaxed ? "bg-danger-500" : "gradient-primary"
                  }`}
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
          className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-border-ui bg-surface text-foreground/80 hover:bg-surface-hover hover:text-primary-600 transition-colors text-xs font-bold shadow-sm group"
        >
          <div className="flex items-center gap-2">
            <ExternalLink className="w-3.5 h-3.5 text-accent-500 group-hover:scale-110 transition-transform" />
            <span>معاينة متجر الطلاب</span>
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
          <RiwaqLogo className="w-8 h-8 shadow-sm" />
          <span className="font-black text-sm text-foreground">منصة رِواق</span>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            onClick={() => setMobileOpen(true)}
            className="w-9 h-9 rounded-xl bg-surface-hover border border-border-ui text-foreground flex items-center justify-center active:scale-95 transition-all"
            aria-label="فتح القائمة"
          >
            <Menu className="w-5 h-5" />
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
      <aside className="hidden lg:flex w-72 bg-surface/95 backdrop-blur-2xl border-e border-border-ui shadow-sm flex-col h-screen sticky top-0 z-30 transition-all">
        {navContent}
      </aside>
    </>
  );
}