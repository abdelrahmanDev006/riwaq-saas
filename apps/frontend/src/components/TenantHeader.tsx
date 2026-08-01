"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import RiwaqLogo from "./RiwaqLogo";
import { ThemeToggle } from "./ThemeToggle";

export default function TenantHeader({ tenantName }: { tenantName: string }) {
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

  const handleLogout = async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      // Ignore network errors on logout
    }
    
    localStorage.removeItem("riwaq_role");
    localStorage.removeItem("riwaq_name");
    localStorage.removeItem("riwaq_token");
    localStorage.removeItem("riwaq_refresh_token");

    setIsLoggedIn(false);
    setRole(null);
    setName(null);
    setIsSuspended(false);
    
    // Force a hard reload to ensure all states and client caches are completely wiped
    window.location.href = "/";
  };

  return (
    <>
      <div className="w-full sticky top-0 z-50 bg-surface/95 backdrop-blur-xl border-b border-border-ui shadow-sm">
        <header className="max-w-7xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between">
          {/* Logo & Academy Name */}
          <Link href="/" className="flex items-center gap-3.5 group">
            <div className="p-2 rounded-2xl bg-surface-hover border border-border-ui/60 shadow-sm group-hover:scale-105 transition-transform duration-300">
              <RiwaqLogo />
            </div>
            <div className="flex flex-col">
              <span className="text-lg font-black text-foreground group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors tracking-tight">
                {tenantName}
              </span>
              <span className="text-xs font-black text-primary-600 dark:text-primary-400 uppercase tracking-wider font-mono flex items-center gap-1.5 mt-0.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                أكاديمية تعليمية
              </span>
            </div>
          </Link>

          {/* Center Links */}
          <div className="hidden md:flex items-center gap-1.5 bg-surface-hover p-1.5 rounded-full border border-border-ui text-sm font-black text-foreground shadow-inner">
            <Link href="/" className="px-5 py-2 rounded-full hover:bg-surface hover:text-primary-600 dark:hover:text-primary-400 transition-all">
              الرئيسية
            </Link>
            <a href="#courses" className="px-5 py-2 rounded-full hover:bg-surface hover:text-primary-600 dark:hover:text-primary-400 transition-all">
              المحاضرات المتاحة
            </a>
          </div>

          {/* User Auth Action Pills */}
          <nav className="flex items-center gap-3">
            <ThemeToggle />
            {isLoggedIn ? (
              <div className="flex items-center gap-3">
                {name && (
                  <div className="hidden sm:flex items-center gap-2.5 bg-surface-hover border border-border-ui px-4 py-2 rounded-full shadow-sm">
                    <div className="w-7 h-7 rounded-full gradient-primary text-white font-black text-xs flex items-center justify-center shadow-md shadow-primary-500/20">
                      {name.charAt(0)}
                    </div>
                    <span className="font-black text-sm text-foreground">{name}</span>
                  </div>
                )}
                
                {role === "TENANT_ADMIN" && (
                  <Link href={`/dashboard`} className="inline-flex items-center gap-2 px-5 py-2.5 gradient-primary hover:gradient-primary-hover text-white rounded-full font-black text-sm transition-all shadow-md shadow-primary-500/20 hover:scale-105">
                    <span>لوحة المعلم</span>
                    <svg className="w-4 h-4 rtl:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
                  </Link>
                )}

                {role === "STUDENT" && (
                  <Link href={`/requests`} className="inline-flex items-center gap-2 px-5 py-2.5 bg-surface-hover hover:bg-surface text-foreground border border-border-ui rounded-full font-black text-sm transition-all shadow-sm">
                    <svg className="w-4 h-4 text-primary-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
                    <span>طلباتي</span>
                  </Link>
                )}

                <button 
                  onClick={handleLogout} 
                  className="font-black text-sm text-muted hover:text-danger-500 hover:bg-danger-500/10 border border-transparent hover:border-danger-500/20 px-4 py-2 rounded-full transition-all"
                >
                  تسجيل الخروج
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link href="/login" className="font-black text-sm text-foreground hover:bg-surface-hover px-5 py-2.5 rounded-full transition-all border border-transparent hover:border-border-ui">
                  تسجيل الدخول
                </Link>
                <Link href="/register" className="px-6 py-2.5 gradient-primary hover:gradient-primary-hover text-white rounded-full font-black text-sm shadow-lg shadow-primary-500/25 hover:scale-105 active:scale-95 transition-all">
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
