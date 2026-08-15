"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import RiwaqLogo from "./RiwaqLogo";
import { ThemeToggle } from "./ThemeToggle";
import ProfileCompletionBanner from "./ProfileCompletionBanner";

import { clearLocalSession } from "@/lib/api";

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
    
    clearLocalSession();

    setIsLoggedIn(false);
    setRole(null);
    setName(null);
    setIsSuspended(false);
    
    // Force a hard reload to ensure all states and client caches are completely wiped
    window.location.href = "/login";
  };

  return (
    <>
      <div className="w-full sticky top-0 z-50 bg-background/85 backdrop-blur-xl border-b border-border-ui">
        <header className="max-w-7xl mx-auto px-4 sm:px-6 h-16 md:h-18 flex items-center justify-between">
          {/* Logo & Academy Name */}
          <Link href="/" className="flex items-center gap-3 group">
            <div className="p-1 rounded-xl border border-border-ui shadow-sm group-hover:border-primary-400 transition-colors">
              <RiwaqLogo className="w-9 h-9" />
            </div>
            <div className="flex flex-col">
              <span className="text-base md:text-lg font-black text-foreground group-hover:text-primary-500 transition-colors tracking-tight leading-tight">
                {tenantName}
              </span>
              <span className="text-[10px] font-black text-primary-500 dark:text-primary-400 uppercase tracking-wider font-mono flex items-center gap-1.5 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-secondary-500 animate-pulse"></span>
                أكاديمية تعليمية
              </span>
            </div>
          </Link>

          {/* Center Links */}
          <div className="hidden md:flex items-center gap-6 text-sm font-bold text-muted">
            <Link href="/" className="hover:text-primary-500 transition-colors">
              الرئيسية
            </Link>
            <a href="#courses" className="hover:text-primary-500 transition-colors">
              المحاضرات المتاحة
            </a>
            {isLoggedIn && role === "STUDENT" && (
              <Link href="/my-courses" className="hover:text-primary-500 transition-colors">
                دوراتي
              </Link>
            )}
          </div>

          {/* User Auth Actions */}
          <nav className="flex items-center gap-3">
            <ThemeToggle />
            {isLoggedIn ? (
              <div className="flex items-center gap-3">
                {name && (
                  <Link href="/account" className="hidden sm:flex items-center gap-2.5 px-3.5 py-2 rounded-xl border border-border-ui bg-surface shadow-sm hover:border-primary-400 hover:text-primary-500 transition-all">
                    <div className="w-7 h-7 rounded-lg gradient-primary text-white font-black text-xs flex items-center justify-center shadow-md shadow-primary-500/30">
                      {name.charAt(0)}
                    </div>
                    <span className="font-black text-sm text-foreground">{name}</span>
                  </Link>
                )}
                
                {role === "TENANT_ADMIN" && (
                  <Link href={`/dashboard`} className="inline-flex items-center gap-2 px-5 py-2.5 gradient-primary hover:gradient-primary-hover text-white rounded-xl font-black text-sm transition-all shadow-md shadow-primary-500/30 hover:scale-[1.03]">
                    <span>لوحة المعلم</span>
                    <svg className="w-4 h-4 rtl:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
                  </Link>
                )}

                {role === "STUDENT" && (
                  <Link href={`/requests`} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border-ui bg-surface text-foreground font-black text-sm transition-all shadow-sm hover:border-primary-300 hover:text-primary-500">
                    <svg className="w-4 h-4 text-primary-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
                    <span>طلباتي</span>
                  </Link>
                )}

                <button 
                  onClick={handleLogout} 
                  className="font-black text-sm text-muted hover:text-danger-500 hover:bg-danger-500/10 border border-transparent hover:border-danger-500/20 px-3.5 py-2 rounded-xl transition-all"
                >
                  تسجيل الخروج
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link href="/login" className="font-black text-sm text-foreground hover:text-primary-500 px-4 py-2.5 rounded-xl transition-all">
                  تسجيل الدخول
                </Link>
                <Link href="/register" className="px-5 py-2.5 gradient-primary hover:gradient-primary-hover text-white rounded-xl font-black text-sm shadow-lg shadow-primary-500/30 hover:scale-[1.03] active:scale-95 transition-all">
                  إنشاء حساب
                </Link>
              </div>
            )}
          </nav>
        </header>
      </div>

      <ProfileCompletionBanner href="/account" />

      {isSuspended && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-2">
          <div className="w-full bg-danger-600 text-white px-6 py-3.5 rounded-xl shadow-md flex items-center justify-center gap-3 text-center animate-pulse">
            <svg className="w-6 h-6 shrink-0 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
            </svg>
            <span className="font-black text-xs md:text-sm">
              تنبيه: حسابك موقوف مؤقتاً في هذه الأكاديمية بقرار من الإدارة. يرجى التواصل مع الدعم الفني لإعادة تفعيل الحساب.
            </span>
          </div>
        </div>
      )}
    </>
  );
}
