"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import api, { clearLocalSession } from "@/lib/api";
import RiwaqLogo from "./RiwaqLogo";
import { ThemeToggle } from "./ThemeToggle";
import ProfileCompletionBanner from "./ProfileCompletionBanner";
import { ArrowLeft, BookOpen, GraduationCap, ShieldAlert } from "lucide-react";

export default function TenantHeader({ tenantName }: { tenantName: string }) {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [role, setRole] = useState<string | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [isSuspended, setIsSuspended] = useState(false);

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
    
    window.location.href = "/login";
  };

  return (
    <>
      <div className="w-full sticky top-0 z-50 bg-background/90 backdrop-blur-xl border-b border-border-ui">
        <header className="max-w-7xl mx-auto px-4 sm:px-6 h-18 flex items-center justify-between">
          {/* Logo & Academy Name */}
          <Link href="/" className="flex items-center gap-3.5 group">
            <RiwaqLogo className="w-10 h-10 shadow-md shadow-primary-700/25" />
            <div className="flex flex-col">
              <span className="text-base md:text-lg font-black text-foreground group-hover:text-primary-600 transition-colors tracking-tight leading-tight">
                {tenantName}
              </span>
              <span className="text-[10px] font-black text-accent-600 dark:text-accent-400 uppercase tracking-wider font-mono flex items-center gap-1.5 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-accent-500 animate-pulse"></span>
                صرح تعليمي معتمد
              </span>
            </div>
          </Link>

          {/* Center Links */}
          <div className="hidden md:flex items-center gap-7 text-sm font-bold text-muted">
            <Link href="/" className="hover:text-primary-600 transition-colors">
              الرئيسية
            </Link>
            <a href="#courses" className="hover:text-primary-600 transition-colors flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-primary-500" />
              المحاضرات والدورات
            </a>
            {isLoggedIn && role === "STUDENT" && (
              <Link href="/my-courses" className="hover:text-primary-600 transition-colors flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4 text-accent-500" />
                دوراتي المسجلة
              </Link>
            )}
          </div>

          {/* User Auth Actions */}
          <nav className="flex items-center gap-3">
            <ThemeToggle />
            {isLoggedIn ? (
              <div className="flex items-center gap-2.5">
                {name && (
                  <Link
                    href="/account"
                    className="hidden sm:flex items-center gap-2.5 px-3.5 py-2 rounded-xl border border-border-ui bg-surface shadow-sm hover:border-primary-400 hover:text-primary-600 transition-all"
                  >
                    <div className="w-7 h-7 rounded-lg gradient-primary text-white font-black text-xs flex items-center justify-center shadow-sm">
                      {name.charAt(0)}
                    </div>
                    <span className="font-black text-xs text-foreground">{name}</span>
                  </Link>
                )}
                
                {role === "TENANT_ADMIN" && (
                  <Link
                    href={`/dashboard`}
                    className="inline-flex items-center gap-2 px-5 py-2.5 gradient-primary hover:gradient-primary-hover text-white rounded-xl font-black text-xs transition-all shadow-md shadow-primary-700/25 hover:scale-[1.02]"
                  >
                    <span>لوحة المعلم</span>
                    <ArrowLeft className="w-4 h-4 rtl:rotate-0" />
                  </Link>
                )}

                {role === "STUDENT" && (
                  <Link
                    href={`/requests`}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-border-ui bg-surface text-foreground font-black text-xs transition-all shadow-sm hover:border-primary-400 hover:text-primary-600"
                  >
                    <span>طلباتي</span>
                  </Link>
                )}

                <button 
                  onClick={handleLogout} 
                  className="font-bold text-xs text-muted hover:text-danger-600 hover:bg-danger-50 dark:hover:bg-danger-500/10 border border-transparent hover:border-danger-200 px-3 py-2 rounded-xl transition-all"
                >
                  خروج
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  className="font-black text-xs text-foreground hover:text-primary-600 px-4 py-2.5 rounded-xl transition-all"
                >
                  تسجيل الدخول
                </Link>
                <Link
                  href="/register"
                  className="px-5 py-2.5 gradient-primary hover:gradient-primary-hover text-white rounded-xl font-black text-xs shadow-md shadow-primary-700/25 hover:scale-[1.02] active:scale-95 transition-all"
                >
                  إنشاء حساب
                </Link>
              </div>
            )}
          </nav>
        </header>
      </div>

      <ProfileCompletionBanner href="/account" />

      {isSuspended && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-3">
          <div className="w-full bg-danger-600 text-white px-6 py-3.5 rounded-2xl shadow-lg flex items-center justify-center gap-3 text-center animate-pulse">
            <ShieldAlert className="w-5 h-5 shrink-0 text-white" />
            <span className="font-black text-xs md:text-sm">
              تنبيه: حسابك موقوف مؤقتاً في هذه الأكاديمية. يرجى التواصل مع إدارة المعلم لإعادة التفعيل.
            </span>
          </div>
        </div>
      )}
    </>
  );
}
