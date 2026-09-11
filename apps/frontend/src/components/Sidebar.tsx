"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import RiwaqLogo from "./RiwaqLogo";
import { ThemeToggle } from "./ThemeToggle";
import NotificationBell from "./NotificationBell";
import api, { clearLocalSession } from "@/lib/api";
import {
  LayoutDashboard,
  BookOpen,
  Users,
  GraduationCap,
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
  X,
  Headphones,
} from "lucide-react";
import { resolveStorageUrl } from "@/lib/storage";

interface PlanInfo {
  plan: string;
  coursesUsed: number;
  coursesLimit: number;
  studentsUsed: number;
  studentsLimit: number;
  allowQuizzes?: boolean;
  allowCoupons?: boolean;
  allowAdvancedAnalytics?: boolean;
  allowInstructors?: boolean;
}

export default function Sidebar() {
  const params = useParams();
  const pathname = usePathname() || "";
  const tenant = (params?.tenant as string) || "";

  const [planInfo, setPlanInfo] = useState<PlanInfo>({
    plan: "FREE",
    coursesUsed: 0,
    coursesLimit: 1,
    studentsUsed: 0,
    studentsLimit: 50,
    allowQuizzes: false,
    allowCoupons: false,
    allowAdvancedAnalytics: false,
    allowInstructors: false,
  });
  const [profile, setProfile] = useState<{
    firstName: string;
    lastName: string;
    avatarUrl: string | null;
    role?: string;
    permissions?: string[];
  } | null>(null);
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

  const hasPermission = (perm: string) => {
    if (!profile) return true;
    if (profile.role !== "INSTRUCTOR") return true;
    const perms = profile.permissions || [];
    return perms.includes(perm);
  };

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

    const loadUserProfile = () => {
      api.get("/auth/me").then((res) => {
        const u = res.data?.user;
        if (u && u.role !== "SUPER_ADMIN") {
          if (u.subdomain && currentSubdomain && u.subdomain !== currentSubdomain) {
            return;
          }
          setProfile({
            firstName: u.firstName || "",
            lastName: u.lastName || "",
            avatarUrl: u.avatarUrl || null,
            role: u.role,
            permissions: u.permissions || [],
          });
          fetchTenantPlan();
        }
      }).catch(() => {});
    };

    loadUserProfile();

    const interval = setInterval(() => {
      fetchTenantPlan();
    }, 60000);
    const onPlanUpdated = () => fetchTenantPlan();
    const onProfileUpdated = () => loadUserProfile();
    const onVisible = () => {
      if (document.visibilityState === "visible") fetchTenantPlan();
    };
    window.addEventListener("riwaq:planUpdated", onPlanUpdated);
    window.addEventListener("riwaq_profile_updated", onProfileUpdated);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(interval);
      window.removeEventListener("riwaq:planUpdated", onPlanUpdated);
      window.removeEventListener("riwaq_profile_updated", onProfileUpdated);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const fetchTenantPlan = async () => {
    try {
      const res = await api.get("/tenant/stats");
      if (res.data?.tenant && res.data?.usage) {
        setPlanInfo({
          plan: res.data.tenant.plan || "FREE",
          coursesUsed: res.data.usage.coursesUsed || 0,
          coursesLimit: res.data.usage.coursesLimit || 1,
          studentsUsed: res.data.usage.studentsUsed || 0,
          studentsLimit: res.data.usage.studentsLimit || 50,
          allowQuizzes: res.data.planLimits?.allowQuizzes ?? false,
          allowCoupons: res.data.planLimits?.allowCoupons ?? false,
          allowAdvancedAnalytics: res.data.planLimits?.allowAdvancedAnalytics ?? false,
          allowInstructors: res.data.planLimits?.allowInstructors ?? false,
        });
      }
    } catch (err: any) {
      if (err?.response?.status !== 401 && err?.response?.status !== 403) {
        console.error("Failed to load tenant plan in sidebar");
      }
    }
  };

  const isDashboardActive = pathname === "/dashboard" || pathname === `/${tenant}/dashboard`;
  const isCoursesActive = pathname.includes("/courses");
  const isStudentsActive = pathname.includes("/students");
  const isInstructorsActive = pathname.includes("/instructors");
  const isQuizzesActive = pathname.includes("/quizzes");
  const isCouponsActive = pathname.includes("/coupons");
  const isSubscriptionActive = pathname.includes("/subscription");
  const isAnalyticsActive = pathname.includes("/analytics");
  const isSupportActive = pathname.includes("/support");
  const isSettingsActive = pathname.includes("/settings");

  const getPlanBadge = (plan: string) => {
    switch (plan) {
      case "PRO":
        return { label: "باقة PRO الاحترافية", color: "bg-primary-50 dark:bg-primary-500/10 text-primary-700 dark:text-primary-300 border-primary-200 dark:border-primary-500/20" };
      case "BASIC":
        return { label: "الباقة الأساسية", color: "bg-secondary-100 dark:bg-secondary-800 text-secondary-800 dark:text-secondary-200 border-secondary-200" };
      case "ULTRA":
        return { label: "باقة ULTRA", color: "bg-warning-50 dark:bg-warning-500/10 text-warning-700 dark:text-warning-300 border-warning-200 dark:border-warning-500/20" };
      default:
        return { label: "الباقة التجريبية", color: "bg-surface-hover text-muted border-border-ui" };
    }
  };

  const badge = planInfo ? getPlanBadge(planInfo.plan) : getPlanBadge("FREE");
  const isCoursesMaxed = planInfo ? planInfo.coursesUsed >= planInfo.coursesLimit && planInfo.coursesLimit < 999 : false;

  const lockBadge = (label: string) => (
    <span className="ms-auto inline-flex items-center gap-1" title="غير متاحة في باقتك الحالية">
      <Lock className="w-3 h-3 text-muted" />
      <span className="text-[9px] font-bold bg-surface-hover text-muted border border-border-ui px-1.5 py-0.5 rounded">
        {label}
      </span>
    </span>
  );

  const sectionLabel = (text: string) => (
    <div className="px-3.5 pt-4 pb-1 text-[10px] font-bold uppercase tracking-wider text-muted/60">
      {text}
    </div>
  );

  const linkCls = (active: boolean) =>
    `relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-colors ${
      active
        ? "bg-primary-600 text-white font-bold shadow-sm"
        : "text-muted hover:bg-surface-hover hover:text-foreground"
    }`;

  const navContent = (
    <div className="flex flex-col justify-between h-full">
      {/* Brand Header */}
      <div className="px-5 pt-5 pb-4 border-b border-border-ui flex items-center justify-between shrink-0 relative z-30">
        <Link href="/" className="flex items-center gap-3">
          <RiwaqLogo className="w-9 h-9 shrink-0 shadow-sm" />
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-black text-foreground tracking-tight leading-tight truncate">منصة رِواق</h2>
            <p className="text-[10px] font-bold text-muted truncate">بوابة إدارة المعلم</p>
          </div>
        </Link>
        <div className="flex items-center gap-1.5">
          <NotificationBell align="start" />
          <ThemeToggle />
          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden w-8 h-8 rounded-lg text-muted hover:text-foreground hover:bg-surface-hover flex items-center justify-center transition-all"
            aria-label="إغلاق القائمة"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto sidebar-scroll">
        {/* Navigation Menu */}
        <nav className="px-3 py-2 space-y-1">
          {sectionLabel("الرئيسية")}

          <Link href="/dashboard" className={linkCls(isDashboardActive)}>
            <LayoutDashboard className="w-4 h-4 shrink-0" />
            <span className="truncate">لوحة المؤشرات</span>
          </Link>

          {sectionLabel("المحتوى والطلاب")}

          {hasPermission("manage_courses") && (
            <Link href="/dashboard/courses" className={linkCls(isCoursesActive)}>
              <BookOpen className="w-4 h-4 shrink-0" />
              <span className="truncate">المحاضرات والدورات</span>
            </Link>
          )}

          {hasPermission("view_students") && (
            <Link href="/dashboard/students" className={linkCls(isStudentsActive)}>
              <Users className="w-4 h-4 shrink-0" />
              <span className="truncate">شؤون الطلاب</span>
            </Link>
          )}

          {profile?.role !== "INSTRUCTOR" && (
            <Link href="/dashboard/instructors" className={linkCls(isInstructorsActive)}>
              <GraduationCap className="w-4 h-4 shrink-0" />
              <span className="truncate">المدرسين المساعدين</span>
              {planInfo?.allowInstructors === false && lockBadge("BASIC")}
            </Link>
          )}

          {hasPermission("manage_quizzes") && (
            <Link href="/dashboard/quizzes" className={linkCls(isQuizzesActive)}>
              <FileQuestion className="w-4 h-4 shrink-0" />
              <span className="truncate">الاختبارات التفاعلية</span>
              {planInfo?.allowQuizzes === false && lockBadge("PRO")}
            </Link>
          )}

          {hasPermission("manage_coupons") && (
            <Link href="/dashboard/coupons" className={linkCls(isCouponsActive)}>
              <Tag className="w-4 h-4 shrink-0" />
              <span className="truncate">كوبونات الخصم</span>
              {planInfo?.allowCoupons === false && lockBadge("BASIC")}
            </Link>
          )}

          {sectionLabel("التقارير والاشتراك")}

          <Link href="/dashboard/analytics" className={linkCls(isAnalyticsActive)}>
            <BarChart3 className="w-4 h-4 shrink-0" />
            <span className="truncate">التقارير المتقدمة</span>
            {planInfo?.allowAdvancedAnalytics === false && lockBadge("ULTRA")}
          </Link>

          {profile?.role !== "INSTRUCTOR" && (
            <Link href="/dashboard/subscription" className={linkCls(isSubscriptionActive)}>
              <CreditCard className="w-4 h-4 shrink-0" />
              <span className="truncate">الاشتراك والترقية</span>
            </Link>
          )}

          <Link href="/dashboard/support" className={linkCls(isSupportActive)}>
            <Headphones className="w-4 h-4 shrink-0" />
            <span className="truncate">الدعم الفني</span>
          </Link>

          {profile?.role !== "INSTRUCTOR" && (
            <Link href="/dashboard/settings" className={linkCls(isSettingsActive)}>
              <Settings className="w-4 h-4 shrink-0" />
              <span className="truncate">إعدادات الأكاديمية</span>
            </Link>
          )}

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
      <div className="p-3 space-y-2 border-t border-border-ui bg-surface">
        {profile && (
          profile.role === "INSTRUCTOR" ? (
            <div className="flex items-center gap-3 px-2.5 py-2 rounded-xl bg-surface-hover/30">
              {profile.avatarUrl ? (
                <img
                  src={resolveStorageUrl(profile.avatarUrl)!}
                  alt={`${profile.firstName} ${profile.lastName}`}
                  className="w-8 h-8 rounded-full object-cover border border-border-ui shrink-0 shadow-sm"
                />
              ) : (
                <span className="w-8 h-8 rounded-full bg-primary-600 text-white flex items-center justify-center shrink-0 shadow-sm font-black text-xs">
                  {`${profile.firstName} ${profile.lastName}`.trim().charAt(0) || "م"}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-foreground truncate">{`${profile.firstName} ${profile.lastName}`.trim() || "المساعد"}</p>
                <p className="text-[10px] text-primary-600 dark:text-primary-400 font-bold">مدرس مساعد</p>
              </div>
            </div>
          ) : (
            <Link
              href="/dashboard/settings"
              className="flex items-center gap-3 px-2.5 py-2 rounded-xl hover:bg-surface-hover transition-colors group"
            >
              {profile.avatarUrl ? (
                <img
                  src={resolveStorageUrl(profile.avatarUrl)!}
                  alt={`${profile.firstName} ${profile.lastName}`}
                  className="w-8 h-8 rounded-full object-cover border border-border-ui shrink-0 shadow-sm"
                />
              ) : (
                <span className="w-8 h-8 rounded-full bg-primary-600 text-white flex items-center justify-center shrink-0 shadow-sm font-black text-xs">
                  {`${profile.firstName} ${profile.lastName}`.trim().charAt(0) || "م"}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-foreground truncate">{`${profile.firstName} ${profile.lastName}`.trim() || "المعلم"}</p>
                <p className="text-[10px] text-muted group-hover:text-primary-600 transition-colors">إعدادات الحساب</p>
              </div>
              <ChevronLeft className="w-3.5 h-3.5 text-muted shrink-0" />
            </Link>
          )
        )}

        {planInfo && profile?.role !== "INSTRUCTOR" && (
          <div className="p-3 bg-surface-hover rounded-xl border border-border-ui space-y-2">
            <div className="flex items-center justify-between">
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${badge.color}`}>
                {badge.label}
              </span>
              <button
                onClick={() => router.push("/dashboard/subscription")}
                className="text-[10px] font-bold text-primary-600 hover:underline"
              >
                ترقية الباقة
              </button>
            </div>

            {/* Courses Limit Progress */}
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] font-bold text-muted">
                <span>استهلاك الكورسات:</span>
                <span className={isCoursesMaxed ? "text-danger-500 font-black" : "text-foreground font-bold"}>
                  {planInfo.coursesUsed} من {planInfo.coursesLimit >= 999 ? "∞" : planInfo.coursesLimit}
                </span>
              </div>
              <div className="w-full bg-border-ui rounded-full h-1.5 overflow-hidden">
                <div
                  className={`h-1.5 rounded-full transition-all ${
                    isCoursesMaxed ? "bg-danger-500" : "bg-primary-600"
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
          className="flex items-center justify-between px-3 py-2 rounded-xl border border-border-ui bg-background text-foreground/80 hover:bg-surface-hover hover:text-primary-600 transition-colors text-xs font-bold group"
        >
          <div className="flex items-center gap-2">
            <ExternalLink className="w-3.5 h-3.5 text-primary-600 group-hover:scale-105 transition-transform" />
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
          <span className="font-bold text-sm text-foreground">منصة رِواق</span>
        </div>
        <div className="flex items-center gap-2">
          <NotificationBell align="end" />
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
      <aside className="hidden lg:flex w-72 bg-surface border-e border-border-ui shadow-sm flex-col h-screen sticky top-0 z-30 transition-all">
        {navContent}
      </aside>
    </>
  );
}