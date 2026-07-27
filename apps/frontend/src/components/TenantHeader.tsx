"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import RiwaqLogo from "./RiwaqLogo";

export default function TenantHeader({ tenantName }: { tenantName: string, tenantSubdomain: string, darkMode?: boolean }) {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [role, setRole] = useState<string | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [isSuspended, setIsSuspended] = useState(false);
  const router = useRouter();

  useEffect(() => {
    api.get("/auth/me")
      .then((res) => {
        const user = res.data?.user;
        if (!user) return;
        setIsLoggedIn(true);
        setRole(user.role);
        setName(`${user.firstName || ""} ${user.lastName || ""}`.trim() || user.firstName || null);
        setIsSuspended(!!user.isSuspended);
        localStorage.setItem("riwaq_role", user.role);
        localStorage.setItem("riwaq_name", user.firstName || "");
      })
      .catch(() => {
        setIsLoggedIn(false);
        setRole(null);
        setName(null);
        setIsSuspended(false);
      });
  }, []);

  const handleLogout = () => {
    api.post("/auth/logout").catch(() => undefined);
    localStorage.removeItem("riwaq_role");
    localStorage.removeItem("riwaq_name");

    setIsLoggedIn(false);
    setRole(null);
    setName(null);
    setIsSuspended(false);
    router.refresh();
  };

  return (
    <>
      <div className="sticky top-3 md:top-4 z-50 max-w-7xl mx-auto px-4 sm:px-6 pointer-events-auto">
        <header className="w-full bg-white/90 backdrop-blur-2xl border border-slate-200/90 shadow-xl shadow-slate-200/40 rounded-3xl transition-all duration-300 px-6 py-3.5 flex justify-between items-center">
          <Link href={`/`} className="flex items-center gap-3.5 group">
            <RiwaqLogo className="w-10 h-10 transition-transform group-hover:scale-105" />
            <div className="flex flex-col">
              <span className="text-lg md:text-xl font-black text-slate-900 tracking-tight group-hover:text-emerald-600 transition-colors leading-tight">
                {tenantName}
              </span>
              <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest font-mono">
                أكاديمية تعليمية
              </span>
            </div>
          </Link>

          {/* Center Links */}
          <div className="hidden md:flex items-center gap-2 text-xs font-bold text-slate-600">
            <Link href="/" className="px-4 py-2 rounded-xl hover:bg-slate-100/80 hover:text-slate-900 transition-all">
              الرئيسية
            </Link>
            <Link href="#courses" className="px-4 py-2 rounded-xl hover:bg-slate-100/80 hover:text-slate-900 transition-all">
              المحاضرات المتاحة
            </Link>
          </div>

          {/* User Auth Action Pills */}
          <nav className="flex items-center gap-3">
            {isLoggedIn ? (
              <div className="flex items-center gap-3">
                {name && (
                  <div className="hidden sm:flex items-center gap-2 bg-slate-100/80 border border-slate-200/80 px-3.5 py-1.5 rounded-2xl">
                    <div className="w-6 h-6 rounded-full bg-emerald-600 text-white font-black text-xs flex items-center justify-center">
                      {name.charAt(0)}
                    </div>
                    <span className="font-bold text-xs text-slate-800">{name}</span>
                  </div>
                )}
                
                {role === "TENANT_ADMIN" && (
                  <Link href={`/dashboard`} className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/80 rounded-2xl font-bold text-xs transition-all shadow-sm">
                    <span>لوحة المعلم</span>
                    <svg className="w-3.5 h-3.5 rtl:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
                  </Link>
                )}

                <button 
                  onClick={handleLogout} 
                  className="font-bold text-xs text-slate-500 hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-100 px-3.5 py-2 rounded-2xl transition-all"
                >
                  تسجيل الخروج
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link href="/login" className="font-bold text-xs text-slate-700 hover:text-slate-900 hover:bg-slate-100 px-4 py-2 rounded-2xl transition-all">
                  تسجيل الدخول
                </Link>
                <Link href="/register" className="px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-2xl font-bold text-xs shadow-md shadow-emerald-600/20 hover:shadow-emerald-600/30 hover:scale-[1.02] active:scale-95 transition-all">
                  إنشاء حساب
                </Link>
              </div>
            )}
          </nav>
        </header>
      </div>

      {isSuspended && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-2">
          <div className="w-full bg-rose-600 text-white px-6 py-3.5 rounded-2xl shadow-md flex items-center justify-center gap-3 text-center animate-pulse">
            <svg className="w-6 h-6 shrink-0 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
            </svg>
            <span className="font-black text-xs md:text-sm">
              🛑 تنبيه: حسابك موقوف مؤقتاً في هذه الأكاديمية بقرار من الإدارة. يرجى التواصل مع الدعم الفني لإعادة تفعيل الحساب.
            </span>
          </div>
        </div>
      )}
    </>
  );
}
