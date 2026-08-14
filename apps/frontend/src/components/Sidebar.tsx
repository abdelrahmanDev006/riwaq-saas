"use client";

import { useEffect, useState } from "react";

import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import RiwaqLogo from "./RiwaqLogo";
import { ThemeToggle } from "./ThemeToggle";
import api from "@/lib/api";

interface PlanInfo {
  plan: string;
  coursesUsed: number;
  coursesLimit: number;
  studentsUsed: number;
  studentsLimit: number;
}

export default function Sidebar() {
  const params = useParams();
  const pathname = usePathname() || "";
  const tenant = (params?.tenant as string) || "";

  const [planInfo, setPlanInfo] = useState<PlanInfo | null>(null);
  const router = useRouter();

  useEffect(() => {
    fetchTenantPlan();
  }, []);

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
        });
      }
    } catch (err: any) {
      if (err?.response?.status !== 401) {
        console.error("Failed to load tenant plan in sidebar");
      }
    }
  };

  const isPendingActive = pathname === "/dashboard" || pathname === `/${tenant}/dashboard`;
  const isCoursesActive = pathname.includes("/courses");
  const isStudentsActive = pathname.includes("/students");
  const isQuizzesActive = pathname.includes("/quizzes");
  const isCouponsActive = pathname.includes("/coupons");
  const isSubscriptionActive = pathname.includes("/subscription");
  const isAnalyticsActive = pathname.includes("/analytics");
  const isSettingsActive = pathname.includes("/settings");
  const isAccountActive = pathname.includes("/account");

  const getPlanBadge = (plan: string) => {
    switch (plan) {
      case "PRO":
        return { label: "باقة PRO 💎", color: "bg-primary-100 text-primary-800 border-primary-300" };
      case "BASIC":
        return { label: "باقة أساسية ⚡", color: "bg-secondary-100 text-secondary-800 border-secondary-300" };
      case "ENTERPRISE":
        return { label: "باقة ذهبية 👑", color: "bg-accent-100 text-accent-900 border-accent-300" };
      default:
        return { label: "الباقة المجانية 🌱", color: "bg-surface-hover text-muted border-border-ui" };
    }
  };

  const badge = planInfo ? getPlanBadge(planInfo.plan) : getPlanBadge("FREE");
  const isCoursesMaxed = planInfo ? planInfo.coursesUsed >= planInfo.coursesLimit && planInfo.coursesLimit < 999 : false;

  return (
    <aside className="w-72 bg-surface/90 backdrop-blur-2xl border-e border-border-ui shadow-sm flex flex-col justify-between h-screen sticky top-0 z-30 transition-all glass-panel">
      <div>
        {/* Brand Header */}
        <div className="p-6 border-b border-border-ui">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3.5">
              <RiwaqLogo className="w-11 h-11" />
              <div>
                <h2 className="text-lg font-black text-foreground tracking-tight leading-tight">منصة رِواق التعليمية</h2>
                <span className="inline-block mt-1 text-[11px] font-bold px-2.5 py-0.5 bg-primary-50 dark:bg-primary-500/10 text-primary-700 dark:text-primary-400 border border-primary-200/60 dark:border-primary-500/30 rounded-md">بوابة المعلم</span>
              </div>
            </div>
            <ThemeToggle />
          </div>
        </div>

        {/* Navigation Menu */}
        <nav className="p-4 space-y-2">
          <div className="px-3 py-2 text-[11px] font-black text-muted uppercase tracking-wider">القائمة الرئيسية</div>

          <Link
            href="/dashboard"
            className={`flex items-center gap-3.5 px-4 py-3.5 rounded-[2rem] font-bold transition-all ${
              isPendingActive
                ? "bg-gradient-to-r from-primary-600 to-primary-500 text-white shadow-md shadow-primary-600/20 font-black"
                : "text-muted hover:bg-surface-hover hover:text-primary-600"
            }`}
          >
            <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
            </svg>
            <span>الطلبات المعلقة</span>
          </Link>

          <Link
            href="/dashboard/courses"
            className={`flex items-center gap-3.5 px-4 py-3.5 rounded-[2rem] font-bold transition-all ${
              isCoursesActive
                ? "bg-gradient-to-r from-primary-600 to-primary-500 text-white shadow-md shadow-primary-600/20 font-black"
                : "text-muted hover:bg-surface-hover hover:text-primary-600"
            }`}
          >
            <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
            <span>إدارة المحاضرات</span>
          </Link>

          <Link
            href="/dashboard/students"
            className={`flex items-center gap-3.5 px-4 py-3.5 rounded-[2rem] font-bold transition-all ${
              isStudentsActive
                ? "bg-gradient-to-r from-primary-600 to-primary-500 text-white shadow-md shadow-primary-600/20 font-black"
                : "text-muted hover:bg-surface-hover hover:text-primary-600"
            }`}
          >
            <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
            <span>إدارة الطلاب</span>
          </Link>

          <Link
            href="/dashboard/quizzes"
            className={`flex items-center gap-3.5 px-4 py-3.5 rounded-[2rem] font-bold transition-all ${
              isQuizzesActive
                ? "bg-gradient-to-r from-primary-600 to-primary-500 text-white shadow-md shadow-primary-600/20 font-black"
                : "text-muted hover:bg-surface-hover hover:text-primary-600"
            }`}
          >
            <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
            </svg>
            <span>نتائج الاختبارات</span>
          </Link>

          <Link
            href="/dashboard/coupons"
            className={`flex items-center gap-3.5 px-4 py-3.5 rounded-[2rem] font-bold transition-all ${
              isCouponsActive
                ? "bg-gradient-to-r from-primary-600 to-primary-500 text-white shadow-md shadow-primary-600/20 font-black"
                : "text-muted hover:bg-surface-hover hover:text-primary-600"
            }`}
          >
            <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 7h10M7 12h10m-7 5h7M5 3h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2z" />
            </svg>
            <span>كوبونات الخصم</span>
          </Link>

          <Link
            href="/dashboard/subscription"
            className={`flex items-center gap-3.5 px-4 py-3.5 rounded-[2rem] font-bold transition-all ${
              isSubscriptionActive
                ? "bg-gradient-to-r from-primary-600 to-primary-500 text-white shadow-md shadow-primary-600/20 font-black"
                : "text-muted hover:bg-surface-hover hover:text-primary-600"
            }`}
          >
            <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
            </svg>
            <span>الاشتراك</span>
          </Link>

          <Link
            href="/dashboard/analytics"
            className={`flex items-center gap-3.5 px-4 py-3.5 rounded-[2rem] font-bold transition-all ${
              isAnalyticsActive
                ? "bg-gradient-to-r from-primary-600 to-primary-500 text-white shadow-md shadow-primary-600/20 font-black"
                : "text-muted hover:bg-surface-hover hover:text-primary-600"
            }`}
          >
            <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
            <span>التحليلات</span>
          </Link>

          <Link
            href="/dashboard/settings"
            className={`flex items-center gap-3.5 px-4 py-3.5 rounded-[2rem] font-bold transition-all ${
              isSettingsActive
                ? "bg-gradient-to-r from-primary-600 to-primary-500 text-white shadow-md shadow-primary-600/20 font-black"
                : "text-muted hover:bg-surface-hover hover:text-primary-600"
            }`}
          >
<svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 001.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <span>الإعدادات</span>
          </Link>

          <Link
            href="/account"
            className={`flex items-center gap-3.5 px-4 py-3.5 rounded-[2rem] font-bold transition-all ${
              isAccountActive
                ? "bg-gradient-to-r from-primary-600 to-primary-500 text-white shadow-md shadow-primary-600/20 font-black"
                : "text-muted hover:bg-surface-hover hover:text-primary-600"
            }`}
          >
<svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
            <span>حسابي</span>
          </Link>
        </nav>
      </div>

      {/* Plan Usage & Upgrade Section */}
      <div className="p-4 space-y-3 border-t border-border-ui">
        {planInfo && (
          <div className="p-3.5 bg-surface-hover rounded-[2rem] border border-border-ui space-y-2.5 glass-panel">
            <div className="flex items-center justify-between">
              <span className={`text-[11px] font-black px-2.5 py-0.5 rounded-full border ${badge.color}`}>
                {badge.label}
              </span>
              <button
                onClick={() => router.push("/dashboard/subscription")}
                className="text-[10px] font-black text-primary-700 hover:underline"
              >
                ترقية 🚀
              </button>
            </div>

            {/* Courses Limit Progress */}
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] font-bold text-muted">
                <span>الكورسات:</span>
                <span className={isCoursesMaxed ? "text-danger font-black" : "text-foreground font-black"}>
                  {planInfo.coursesUsed} من {planInfo.coursesLimit >= 999 ? "∞" : planInfo.coursesLimit}
                </span>
              </div>
              <div className="w-full bg-border-ui rounded-full h-1.5 overflow-hidden">
                <div
                  className={`h-1.5 rounded-full transition-all ${isCoursesMaxed ? "bg-danger/100" : "bg-primary-500"}`}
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
          className="flex items-center justify-between px-4 py-3 gradient-vibrant text-white rounded-[2rem] font-bold hover:shadow-lg hover:glow-fuchsia transition-all text-xs group"
        >
          <div className="flex items-center gap-2.5">
            <svg className="w-4 h-4 text-primary-400 group-hover:scale-110 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
            <span>معاينة منصة الطلاب</span>
          </div>
          <span className="text-[10px] text-primary-400 font-mono">↖</span>
        </Link>
      </div>
    </aside>
  );
}
