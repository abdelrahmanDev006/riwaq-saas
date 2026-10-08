"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import RiwaqLogo from "./RiwaqLogo";
import { ThemeToggle } from "./ThemeToggle";
import NotificationBell from "./NotificationBell";
import api, { clearLocalSession } from "@/lib/api";
import {
  LogOut,
  ExternalLink,
  Lock,
  ChevronLeft,
  Menu,
  X,
  ShieldCheck,
} from "lucide-react";
import { resolveStorageUrl } from "@/lib/storage";
import { tenantNavigationSections } from "./dashboard/navigation";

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
  const [lifecycle, setLifecycle] = useState<{ isFrozen?: boolean; phase?: string; message?: string | null } | null>(null);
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
        if (res.data?.lifecycle) {
          setLifecycle(res.data.lifecycle);
        }
      }
    } catch (err: any) {
      if (err?.response?.status !== 401 && err?.response?.status !== 403) {
        console.error("Failed to load tenant plan in sidebar");
      }
    }
  };

  const getPlanBadge = (plan: string) => {
    switch (plan) {
      case "PRO":
        return { label: "باقة PRO", color: "bg-primary-50 text-primary-700 border-primary-200 dark:bg-primary-950 dark:text-primary-300 dark:border-primary-800" };
      case "BASIC":
        return { label: "الباقة الأساسية", color: "bg-secondary-100 text-secondary-700 border-secondary-200 dark:bg-secondary-800 dark:text-secondary-300 dark:border-secondary-700" };
      case "ULTRA":
        return { label: "باقة ULTRA", color: "bg-primary-900 text-primary-100 border-primary-700 dark:bg-primary-950 dark:text-primary-200 dark:border-primary-700" };
      default:
        return { label: "الباقة المجانية", color: "bg-secondary-100 text-secondary-600 border-border-ui dark:bg-secondary-800 dark:text-secondary-400" };
    }
  };

  const badge = lifecycle?.isFrozen
    ? { label: "الاشتراك منتهي ومجمد", color: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950 dark:text-rose-300 dark:border-rose-800 font-black animate-pulse" }
    : planInfo ? getPlanBadge(planInfo.plan) : getPlanBadge("FREE");
  const isCoursesMaxed = planInfo ? planInfo.coursesUsed >= planInfo.coursesLimit && planInfo.coursesLimit < 999 : false;

  const PLAN_ARABIC: Record<string, string> = {
    ULTRA: "ألترا",
    PRO: "برو",
    BASIC: "أساسية",
  };

  const lockBadge = (label: string) => (
    <span className="ms-auto inline-flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity" title="غير متاحة في باقتك الحالية">
      <Lock className="w-3 h-3 text-muted" />
      <span className="text-[10px] font-bold bg-secondary-100 dark:bg-secondary-800 text-secondary-600 dark:text-secondary-400 border border-border-ui px-1.5 py-0.5 rounded-md">
        {PLAN_ARABIC[label] || label}
      </span>
    </span>
  );

  const sectionLabel = (text: string) => (
    <div className="px-3 pt-4 pb-1.5 text-[10px] font-black uppercase tracking-wider text-muted flex items-center gap-2 select-none">
      <span>{text}</span>
      <div className="flex-1 h-px bg-border-ui" />
    </div>
  );

  const navContent = (
    <div className="flex flex-col justify-between h-full bg-surface">
      {/* Brand Header */}
      <div className="px-4 py-3.5 border-b border-border-ui flex items-center justify-between shrink-0 bg-surface gap-2">
        <Link href="/dashboard" className="flex items-center gap-2 shrink-0 min-w-0" aria-label="رِواق - لوحة تحكم الإدارة">
          <RiwaqLogo size="sm" className="w-16 shrink-0" />
          <span className="text-xs font-black text-foreground tracking-tight whitespace-nowrap">
            {profile?.role === "INSTRUCTOR" ? "لوحة المساعد" : "لوحة تحكم الإدارة"}
          </span>
        </Link>
        <div className="flex items-center gap-1 shrink-0">
          <NotificationBell align="start" />
          <ThemeToggle />
          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden w-8 h-8 rounded-lg text-muted hover:text-foreground hover:bg-surface-hover flex items-center justify-center transition-colors"
            aria-label="إغلاق القائمة"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-0.5 sidebar-scroll">
        {/* Navigation Menu */}
        <nav className="space-y-0.5">
          {lifecycle?.isFrozen && (
            <div className="mx-1 mb-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs flex flex-col gap-2 shadow-xs">
              <div className="flex items-center gap-2 font-black text-rose-700 dark:text-rose-300">
                <Lock className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
                <span>التسجيل والتعديل متوقفان</span>
              </div>
              <p className="text-[11px] leading-relaxed text-muted">
                انتهى الاشتراك ومهلة السماح. يمكنك مراجعة الإيصالات القديمة وتجديد الباقة، ويواصل الطلاب المسجلون الدراسة.
              </p>
              <button
                onClick={() => router.push("/dashboard/subscription")}
                className="w-full py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-center text-xs font-black transition-colors shadow-xs cursor-pointer"
              >
                تجديد وفك التجميد الآن
              </button>
            </div>
          )}

          {tenantNavigationSections.map((sec) => {
            const visibleItems = sec.items.filter((item) => {
              if (item.instructorHidden && profile?.role === "INSTRUCTOR") return false;
              if (item.permission && !hasPermission(item.permission)) return false;
              return true;
            });
            if (visibleItems.length === 0) return null;

            return (
              <div key={sec.title}>
                {sectionLabel(sec.title)}
                {visibleItems.map((item) => {
                  const active = item.active(pathname, tenant);
                  const Icon = item.icon;
                  const isPlanLocked = item.planGateKey ? planInfo?.[item.planGateKey] === false : false;
                  const isAllowedDuringFreeze = item.href === "/dashboard/subscription" || item.href === "/dashboard" || item.href === "/dashboard#pending-receipts" || item.href === "/dashboard/receipts" || item.href === "/dashboard/refunds" || item.href === "/dashboard/support" || item.href === "/dashboard/settings";
                  const isLockedByFreeze = lifecycle?.isFrozen && !isAllowedDuringFreeze;

                  return (
                    <Link
                      key={item.href}
                      href={isLockedByFreeze ? "/dashboard/subscription" : item.href}
                      onClick={(e) => {
                        if (isLockedByFreeze) {
                          e.preventDefault();
                          router.push("/dashboard/subscription");
                        }
                      }}
                      className={`min-h-11 flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs select-none transition-colors group ${
                        active
                          ? "bg-primary-50 text-primary-700 dark:bg-primary-950/60 dark:text-primary-300 font-bold"
                          : isLockedByFreeze
                          ? "text-secondary-400 dark:text-secondary-500 opacity-60 hover:bg-rose-50/20 cursor-not-allowed"
                          : "text-secondary-600 dark:text-secondary-400 hover:text-foreground hover:bg-surface-hover font-medium"
                      }`}
                      title={isLockedByFreeze ? "هذه القائمة مقفولة لانتهاء الاشتراك. اضغط لتجديد الباقة فوراً." : undefined}
                    >
                      <Icon
                        className={`w-4.5 h-4.5 shrink-0 stroke-[2] ${
                          active
                            ? "text-primary-600 dark:text-primary-400"
                            : isLockedByFreeze
                            ? "text-secondary-400"
                            : "text-muted"
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                      {isLockedByFreeze ? (
                        <span className="ms-auto inline-flex items-center gap-1 text-[10px] font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/60 px-1.5 py-0.5 rounded-md">
                          <Lock className="w-2.5 h-2.5" />
                          <span>مغلق</span>
                        </span>
                      ) : (
                        isPlanLocked && item.minimumPlan && lockBadge(item.minimumPlan)
                      )}
                    </Link>
                  );
                })}
              </div>
            );
          })}

          <div className="pt-2">
            <button
              onClick={handleLogout}
              className="w-full min-h-11 flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-colors text-muted hover:text-danger-600 dark:hover:text-danger-400 hover:bg-danger-50/50 dark:hover:bg-danger-950/20"
            >
              <LogOut className="w-4.5 h-4.5 shrink-0 stroke-[2]" />
              <span>تسجيل الخروج</span>
            </button>
          </div>
        </nav>
      </div>

      {/* Plan Usage & Upgrade Footer */}
      <div className="p-3 space-y-2 border-t border-border-ui bg-surface">
        {planInfo && profile?.role !== "INSTRUCTOR" && (
          <div className="p-3 bg-surface-hover rounded-xl border border-border-ui space-y-2">
            <div className="flex items-center justify-between">
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${badge.color}`}>
                {badge.label}
              </span>
              <button
                onClick={() => router.push("/dashboard/subscription")}
                className={`text-[10px] font-bold hover:underline cursor-pointer ${
                  lifecycle?.isFrozen ? "text-rose-600 dark:text-rose-400 font-black" : "text-primary-600 dark:text-primary-400"
                }`}
              >
                {lifecycle?.isFrozen ? "فك التجميد الآن" : "ترقية الباقة"}
              </button>
            </div>

            {/* Courses Limit Progress */}
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] font-bold text-muted">
                <span>الكورسات:</span>
                <span className={isCoursesMaxed ? "text-danger-600 font-bold" : "text-foreground font-bold"}>
                  {planInfo.coursesUsed} من {planInfo.coursesLimit >= 999 ? "∞" : planInfo.coursesLimit}
                </span>
              </div>
              <div className="w-full bg-border-ui rounded-full h-1.5 overflow-hidden">
                <div
                  className={`h-1.5 rounded-full transition-all ${
                    isCoursesMaxed ? "bg-danger-600" : "bg-primary-600"
                  }`}
                  style={{
                    width: `${Math.min(100, (planInfo.coursesUsed / (planInfo.coursesLimit || 1)) * 100)}%`,
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {/* User profile & preview */}
        {profile && (
          profile.role === "INSTRUCTOR" ? (
            <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-surface-hover border border-border-ui">
              {profile.avatarUrl ? (
                <img
                  src={resolveStorageUrl(profile.avatarUrl)!}
                  alt={`${profile.firstName} ${profile.lastName}`}
                  className="w-8 h-8 rounded-full object-cover border border-border-ui shrink-0"
                />
              ) : (
                <span className="w-8 h-8 rounded-full bg-primary-600 text-white flex items-center justify-center shrink-0 font-bold text-xs">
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
              className="flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-surface-hover transition-colors group border border-transparent"
            >
              {profile.avatarUrl ? (
                <img
                  src={resolveStorageUrl(profile.avatarUrl)!}
                  alt={`${profile.firstName} ${profile.lastName}`}
                  className="w-8 h-8 rounded-full object-cover border border-border-ui shrink-0"
                />
              ) : (
                <span className="w-8 h-8 rounded-full bg-primary-600 text-white flex items-center justify-center shrink-0 font-bold text-xs">
                  {`${profile.firstName} ${profile.lastName}`.trim().charAt(0) || "م"}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1">
                  <p className="text-xs font-bold text-foreground truncate">{`${profile.firstName} ${profile.lastName}`.trim() || "المعلم"}</p>
                  <ShieldCheck className="w-3.5 h-3.5 text-primary-600 shrink-0" />
                </div>
                <p className="text-[10px] text-muted group-hover:text-primary-600 transition-colors">إعدادات الأكاديمية</p>
              </div>
              <ChevronLeft className="w-3.5 h-3.5 text-muted group-hover:text-primary-600 shrink-0 transition-transform" />
            </Link>
          )
        )}

        <Link
          href="/"
          target="_blank"
          className="min-h-11 flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-border-ui bg-surface hover:bg-surface-hover text-secondary-700 dark:text-secondary-300 transition-colors text-xs font-bold group"
        >
          <div className="flex items-center gap-2">
            <ExternalLink className="w-4 h-4 text-primary-600" />
            <span>معاينة واجهة الطلاب</span>
          </div>
          <span className="text-[10px] text-muted font-mono rtl:rotate-180">↗</span>
        </Link>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Top Bar */}
      <header className="lg:hidden fixed top-0 inset-x-0 z-40 flex items-center justify-between px-4 py-3 bg-surface/95 border-b border-border-ui">
        <Link href="/dashboard" className="flex items-center gap-2" aria-label="رِواق - لوحة تحكم الإدارة">
          <RiwaqLogo size="sm" className="w-16 shrink-0" />
          <span className="font-bold text-xs text-foreground whitespace-nowrap">
            {profile?.role === "INSTRUCTOR" ? "لوحة المساعد" : "لوحة تحكم الإدارة"}
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <NotificationBell align="start" />
          <ThemeToggle />
          <button
            onClick={() => setMobileOpen(true)}
            className="min-h-11 min-w-11 rounded-xl bg-surface-hover border border-border-ui text-foreground flex items-center justify-center transition-colors"
            aria-label="فتح القائمة"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-secondary-950/40 backdrop-blur-[2px]" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 start-0 w-72 max-w-[85vw] bg-surface border-e border-border-ui shadow-xl overflow-y-auto">
            {navContent}
          </aside>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-72 bg-surface border-e border-border-ui flex-col h-screen sticky top-0 z-30 transition-all shrink-0">
        {navContent}
      </aside>
    </>
  );
}
