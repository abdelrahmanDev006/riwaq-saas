"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import RiwaqLogo from "./RiwaqLogo";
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
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);

  useEffect(() => {
    fetchTenantPlan();
  }, []);

  const fetchTenantPlan = async () => {
    try {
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
    } catch (error) {
      console.error("Failed to load tenant plan in sidebar", error);
    }
  };

  const isPendingActive = pathname === "/dashboard" || pathname === `/${tenant}/dashboard`;
  const isCoursesActive = pathname.includes("/courses");
  const isStudentsActive = pathname.includes("/students");

  const getPlanBadge = (plan: string) => {
    switch (plan) {
      case "PRO":
        return { label: "باقة PRO 💎", color: "bg-purple-100 text-purple-800 border-purple-300" };
      case "BASIC":
        return { label: "باقة أساسية ⚡", color: "bg-sky-100 text-sky-800 border-sky-300" };
      case "ENTERPRISE":
        return { label: "باقة ذهبية 👑", color: "bg-amber-100 text-amber-900 border-amber-300" };
      default:
        return { label: "الباقة المجانية 🌱", color: "bg-slate-100 text-slate-700 border-slate-300" };
    }
  };

  const badge = planInfo ? getPlanBadge(planInfo.plan) : getPlanBadge("FREE");
  const isCoursesMaxed = planInfo ? planInfo.coursesUsed >= planInfo.coursesLimit && planInfo.coursesLimit < 999 : false;

  return (
    <aside className="w-72 bg-white/80 backdrop-blur-3xl border-e border-slate-200/80 shadow-[8px_0_30px_rgb(0,0,0,0.03)] flex flex-col justify-between h-screen sticky top-0 z-30 transition-all">
      <div>
        {/* Brand Header */}
        <div className="p-6 border-b border-slate-100">
          <div className="flex items-center gap-3.5">
            <RiwaqLogo className="w-11 h-11" />
            <div>
              <h2 className="text-xl font-black text-slate-900 tracking-tight leading-tight">منصة رِواق</h2>
              <span className="inline-block mt-1 text-[11px] font-bold px-2.5 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200/60 rounded-md">بوابة المعلم</span>
            </div>
          </div>
        </div>

        {/* Navigation Menu */}
        <nav className="p-4 space-y-2">
          <div className="px-3 py-2 text-[11px] font-black text-slate-400 uppercase tracking-wider">القائمة الرئيسية</div>

          <Link
            href="/dashboard"
            className={`flex items-center gap-3.5 px-4 py-3.5 rounded-2xl font-bold transition-all ${
              isPendingActive
                ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg shadow-emerald-600/20 font-black"
                : "text-slate-600 hover:bg-slate-50 hover:text-emerald-700"
            }`}
          >
            <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
            </svg>
            <span>الطلبات المعلقة</span>
          </Link>

          <Link
            href="/dashboard/courses"
            className={`flex items-center gap-3.5 px-4 py-3.5 rounded-2xl font-bold transition-all ${
              isCoursesActive
                ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg shadow-emerald-600/20 font-black"
                : "text-slate-600 hover:bg-slate-50 hover:text-emerald-700"
            }`}
          >
            <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
            <span>إدارة المحاضرات</span>
          </Link>

          <Link
            href="/dashboard/students"
            className={`flex items-center gap-3.5 px-4 py-3.5 rounded-2xl font-bold transition-all ${
              isStudentsActive
                ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg shadow-emerald-600/20 font-black"
                : "text-slate-600 hover:bg-slate-50 hover:text-emerald-700"
            }`}
          >
            <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
            <span>إدارة الطلاب</span>
          </Link>
        </nav>
      </div>

      {/* Plan Usage & Upgrade Section */}
      <div className="p-4 space-y-3 border-t border-slate-100">
        {planInfo && (
          <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className={`text-[11px] font-black px-2.5 py-0.5 rounded-full border ${badge.color}`}>
                {badge.label}
              </span>
              <button
                onClick={() => setShowUpgradeModal(true)}
                className="text-[10px] font-black text-emerald-700 hover:underline"
              >
                ترقية 🚀
              </button>
            </div>

            {/* Courses Limit Progress */}
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] font-bold text-slate-600">
                <span>الكورسات:</span>
                <span className={isCoursesMaxed ? "text-rose-600 font-black" : "text-slate-800"}>
                  {planInfo.coursesUsed} من {planInfo.coursesLimit >= 999 ? "∞" : planInfo.coursesLimit}
                </span>
              </div>
              <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                <div
                  className={`h-1.5 rounded-full transition-all ${isCoursesMaxed ? "bg-rose-500" : "bg-emerald-500"}`}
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
          className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-slate-900 to-slate-800 text-white rounded-2xl font-bold hover:shadow-lg transition-all text-xs group"
        >
          <div className="flex items-center gap-2.5">
            <svg className="w-4 h-4 text-emerald-400 group-hover:scale-110 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
            <span>معاينة منصة الطلاب</span>
          </div>
          <span className="text-[10px] text-emerald-400 font-mono">↖</span>
        </Link>
      </div>

      {/* Upgrade Plan Modal */}
      {showUpgradeModal && typeof window !== "undefined" && createPortal(
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-md flex items-center justify-center p-6 animate-in fade-in">
          <div className="bg-white border border-slate-200 rounded-[2.5rem] p-8 max-w-lg w-full shadow-2xl space-y-6 text-slate-800 dir-rtl" dir="rtl">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-2xl font-black text-slate-900">ترقية باقة الأكاديمية 🚀</h3>
                <p className="text-xs text-slate-500 font-medium mt-1">احصل على عدد لا محدود من الكورسات والطلاب في منصتك</p>
              </div>
              <button
                onClick={() => setShowUpgradeModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <div className="p-4 bg-sky-50 border border-sky-200 rounded-2xl">
                <div className="flex justify-between font-black text-sky-900">
                  <span>الباقة الأساسية (BASIC)</span>
                  <span>5 كورسات / 250 طالب</span>
                </div>
              </div>
              <div className="p-4 bg-purple-50 border border-purple-200 rounded-2xl">
                <div className="flex justify-between font-black text-purple-900">
                  <span>الباقة الاحترافية (PRO)</span>
                  <span>20 كورس / 2000 طالب</span>
                </div>
              </div>
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl">
                <div className="flex justify-between font-black text-amber-900">
                  <span>الباقة الذهبية (ENTERPRISE)</span>
                  <span>غير محدود بالكامل 👑</span>
                </div>
              </div>
            </div>

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl text-center space-y-2">
              <p className="text-xs font-bold text-slate-600">للترقية الفورية لباقة أعلى، يرجى التواصل مع إدارة منصة رِواق:</p>
              <p className="text-sm font-black text-emerald-700 font-sans" dir="ltr">support@riwaq.com</p>
            </div>

            <button
              onClick={() => setShowUpgradeModal(false)}
              className="w-full py-3.5 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-xl font-black text-sm shadow-md"
            >
              فهمت ذلك
            </button>
          </div>
        </div>,
        document.body
      )}
    </aside>
  );
}
