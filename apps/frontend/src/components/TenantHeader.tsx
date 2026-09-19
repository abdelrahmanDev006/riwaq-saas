"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import api, { clearLocalSession } from "@/lib/api";
import RiwaqLogo from "./RiwaqLogo";
import { ThemeToggle } from "./ThemeToggle";
import NotificationBell from "./NotificationBell";
import ProfileCompletionBanner from "./ProfileCompletionBanner";
import { ArrowLeft, BookOpen, GraduationCap, Home, Menu, ShieldAlert, User, LogOut, X, LayoutDashboard, Clock, Headphones } from "lucide-react";
import { resolveStorageUrl } from "@/lib/storage";

export default function TenantHeader({
  tenantName,
  teacherAvatar,
}: {
  tenantName: string;
  teacherAvatar?: string | null;
}) {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [role, setRole] = useState<string | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [studentCode, setStudentCode] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [isSuspended, setIsSuspended] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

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

    const loadUser = () => {
      if (typeof window !== "undefined" && window.location.search.includes("handoffCode")) {
        try {
          const url = new URL(window.location.href);
          url.searchParams.delete("handoffCode");
          const remainingQuery = url.searchParams.toString();
          const cleanPath = url.pathname + (remainingQuery ? `?${remainingQuery}` : "");
          window.history.replaceState({}, document.title, cleanPath);
        } catch {
          // Ignore URL cleanup error
        }
      }

      api.get("/auth/me")
        .then((res) => {
          const user = res.data?.user;
          if (!user || user.role === "SUPER_ADMIN") return;

          // Multi-tenant isolation: If user belongs to another academy, treat as guest here
          if (user.subdomain && currentSubdomain && user.subdomain !== currentSubdomain) {
            setIsLoggedIn(false);
            setRole(null);
            setName(null);
            setStudentCode(null);
            setAvatarUrl(null);
            setIsSuspended(false);
            return;
          }

          setIsLoggedIn(true);
          setRole(user.role);
          setName(`${user.firstName || ""} ${user.lastName || ""}`.trim() || user.firstName || null);
          setStudentCode(user.studentCode || null);
          setAvatarUrl(user.avatarUrl || null);
          setIsSuspended(!!user.isSuspended);
          localStorage.setItem("riwaq_role", user.role);
          localStorage.setItem("riwaq_name", user.firstName || "");
          if (user.subdomain) {
            localStorage.setItem("riwaq_subdomain", user.subdomain);
          }
        })
        .catch(() => {
          setIsLoggedIn(false);
          setRole(null);
          setName(null);
          setStudentCode(null);
          setAvatarUrl(null);
          setIsSuspended(false);
        });
    };

    loadUser();

    window.addEventListener("riwaq_profile_updated", loadUser);
    return () => {
      window.removeEventListener("riwaq_profile_updated", loadUser);
    };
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
    setAvatarUrl(null);
    setIsSuspended(false);
    setMobileOpen(false);
    
    window.location.href = "/login";
  };

  return (
    <>
      <div className="w-full sticky top-0 z-50 bg-surface border-b border-border-ui">
        <header className="max-w-7xl mx-auto px-4 sm:px-6 h-16 md:h-18 flex items-center justify-between">
          {/* Logo & Academy Name */}
          <Link href="/" className="flex items-center gap-2.5 sm:gap-3 group min-w-0 max-w-[65%] sm:max-w-none">
            {teacherAvatar && resolveStorageUrl(teacherAvatar) ? (
              <img
                src={resolveStorageUrl(teacherAvatar)!}
                alt={tenantName}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl object-cover border border-border-ui shrink-0"
              />
            ) : (
              <RiwaqLogo className="w-8 h-8 sm:w-9 sm:h-9 shrink-0" />
            )}
            <div className="flex flex-col min-w-0">
              <span className="text-sm sm:text-base md:text-lg font-bold text-foreground group-hover:text-primary-600 transition-colors tracking-tight leading-tight truncate">
                {tenantName}
              </span>
              <span className="text-[10px] text-muted flex items-center gap-1 mt-0.5">
                <span>مدعوم من</span>
                <span className="font-semibold text-primary-600 dark:text-primary-400">رِواق</span>
              </span>
            </div>
          </Link>

          {/* Center Links (Desktop) */}
          <div className="hidden md:flex items-center gap-7 text-sm font-semibold text-muted">
            <Link href="/" className="hover:text-primary-600 transition-colors">
              الرئيسية
            </Link>
            <a href="#courses" className="hover:text-primary-600 transition-colors flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-primary-600" />
              المحاضرات والدورات
            </a>
            {isLoggedIn && role === "STUDENT" && (
              <Link href="/my-courses" className="hover:text-primary-600 transition-colors flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4 text-primary-600" />
                دوراتي المسجلة
              </Link>
            )}
          </div>

          {/* User Auth Actions & Mobile Toggle */}
          <nav className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle />
            {isLoggedIn && <NotificationBell align="end" />}

            {/* Desktop Auth Actions */}
            {isLoggedIn ? (
              <div className="hidden sm:flex items-center gap-2.5">
                {name && (
                  <Link
                    href="/account"
                    className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-border-ui bg-surface hover:border-primary-400 hover:text-primary-600 transition-colors"
                  >
                    {avatarUrl && resolveStorageUrl(avatarUrl) ? (
                      <img
                        src={resolveStorageUrl(avatarUrl)!}
                        alt={name}
                        className="w-7 h-7 rounded-full object-cover border border-primary-500/30 shrink-0"
                      />
                    ) : (
                      <div className="w-7 h-7 rounded-full bg-primary-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
                        {name.charAt(0)}
                      </div>
                    )}
                    <div className="flex flex-col text-right leading-tight">
                      <span
                        className="font-bold text-xs text-foreground truncate max-w-[160px] md:max-w-[220px]"
                        dir="auto"
                        title={name}
                      >
                        {name}
                      </span>
                      {studentCode && role === "STUDENT" && (
                        <span className="text-[10px] font-bold text-primary-600 dark:text-primary-400 dir-ltr">{studentCode}</span>
                      )}
                    </div>
                  </Link>
                )}
                
                {role === "TENANT_ADMIN" && (
                  <Link
                    href="/dashboard"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-bold text-xs transition-colors min-h-[44px]"
                  >
                    <span>لوحة المعلم</span>
                    <ArrowLeft className="w-4 h-4 rtl:rotate-0" />
                  </Link>
                )}

                {role === "STUDENT" && (
                  <>
                    <Link
                      href="/requests"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border-ui bg-surface text-foreground font-bold text-xs transition-colors hover:border-primary-400 hover:text-primary-600 min-h-[44px]"
                    >
                      <span>طلباتي</span>
                    </Link>

                    <Link
                      href="/support"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border-ui bg-surface text-foreground font-bold text-xs transition-colors hover:border-primary-400 hover:text-primary-600 min-h-[44px]"
                    >
                      <Headphones className="w-3.5 h-3.5" />
                      <span>الدعم والمساعدة</span>
                    </Link>
                  </>
                )}

                <button 
                  onClick={handleLogout} 
                  className="font-bold text-xs text-secondary-600 dark:text-muted hover:text-danger-600 hover:bg-danger-50 dark:hover:bg-danger-500/10 border border-transparent hover:border-danger-200 px-3 py-2 rounded-xl transition-colors min-h-[44px]"
                >
                  خروج
                </button>
              </div>
            ) : (
              <div className="hidden sm:flex items-center gap-2">
                <Link
                  href="/login"
                  className="font-bold text-xs text-foreground hover:text-primary-600 px-3.5 py-2 rounded-xl transition-colors min-h-[44px] flex items-center"
                >
                  تسجيل الدخول
                </Link>
                <Link
                  href="/register"
                  className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-bold text-xs transition-colors min-h-[44px] flex items-center"
                >
                  إنشاء حساب
                </Link>
              </div>
            )}

            {/* Mobile Hamburger Button */}
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="md:hidden p-2.5 rounded-xl border border-border-ui bg-surface hover:bg-surface-hover text-foreground flex items-center justify-center transition-colors min-w-[44px] min-h-[44px]"
              aria-label="القائمة"
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </nav>
        </header>

        {/* Mobile Navigation Drawer */}
        {mobileOpen && (
          <div className="md:hidden border-t border-border-ui px-4 py-4 bg-surface space-y-2.5 animate-in fade-in slide-in-from-top-2 shadow-xl">
            {isLoggedIn && name && (
              <div className="flex items-center gap-3 p-3 bg-surface-hover/70 rounded-2xl border border-border-ui mb-2">
                {avatarUrl && resolveStorageUrl(avatarUrl) ? (
                  <img
                    src={resolveStorageUrl(avatarUrl)!}
                    alt={name}
                    className="w-10 h-10 rounded-full object-cover border border-primary-500/30 shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-primary-600 text-white font-black text-sm flex items-center justify-center shadow-sm shrink-0">
                    {name.charAt(0)}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-black text-foreground truncate">{name}</p>
                  <p className="text-[10px] font-bold text-primary-600 dark:text-primary-400">
                    {role === "TENANT_ADMIN" ? "مدير الأكاديمية (معلم)" : (studentCode ? `كود الطالب: ${studentCode}` : "طالب مسجل")}
                  </p>
                </div>
              </div>
            )}

            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold text-foreground hover:bg-surface-hover transition-colors"
            >
              <Home className="w-4 h-4 text-primary-600 shrink-0" />
              <span>الرئيسية</span>
            </Link>

            <a
              href="#courses"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold text-foreground hover:bg-surface-hover transition-colors"
            >
              <BookOpen className="w-4 h-4 text-primary-600 shrink-0" />
              <span>المحاضرات والدورات</span>
            </a>

            {isLoggedIn && role === "STUDENT" && (
              <>
                <Link
                  href="/my-courses"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold text-primary-600 bg-primary-50 dark:bg-primary-500/10 hover:bg-primary-100 transition-colors"
                >
                  <GraduationCap className="w-4 h-4 text-primary-600 shrink-0" />
                  <span>دوراتي المسجلة</span>
                </Link>

                <Link
                  href="/requests"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold text-foreground hover:bg-surface-hover transition-colors"
                >
                  <Clock className="w-4 h-4 text-muted shrink-0" />
                  <span>طلبات الاشتراكات والإيصالات</span>
                </Link>

                <Link
                  href="/account"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold text-foreground hover:bg-surface-hover transition-colors"
                >
                  <User className="w-4 h-4 text-muted shrink-0" />
                  <span>الملف الشخصي والحساب</span>
                </Link>

                <Link
                  href="/support"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold text-foreground hover:bg-surface-hover transition-colors"
                >
                  <Headphones className="w-4 h-4 text-muted shrink-0" />
                  <span>الدعم الفني والمساعدة</span>
                </Link>
              </>
            )}

            {isLoggedIn && role === "TENANT_ADMIN" && (
              <Link
                href="/dashboard"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-black text-white bg-primary-600 hover:bg-primary-700 transition-colors"
              >
                <LayoutDashboard className="w-4 h-4 shrink-0" />
                <span>الدخول إلى لوحة المعلم</span>
              </Link>
            )}

            {isLoggedIn ? (
              <div className="pt-2 border-t border-border-ui">
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold text-danger-600 dark:text-danger-400 hover:bg-danger-50 dark:hover:bg-danger-500/10 transition-colors text-right"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span>تسجيل الخروج</span>
                </button>
              </div>
            ) : (
              <div className="pt-2 border-t border-border-ui flex flex-col gap-2">
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="w-full text-center font-bold text-xs text-foreground bg-surface-hover py-2.5 rounded-xl transition-all"
                >
                  تسجيل الدخول
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileOpen(false)}
                  className="w-full text-center py-2.5 bg-primary-600 text-white rounded-xl font-bold text-xs shadow-sm transition-all"
                >
                  إنشاء حساب جديد
                </Link>
              </div>
            )}
          </div>
        )}
      </div>

      {isLoggedIn && <ProfileCompletionBanner href="/account" />}

      {isSuspended && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-3">
          <div className="w-full bg-danger-600 text-white px-4 sm:px-6 py-3 rounded-xl shadow-md flex items-center justify-center gap-3 text-center">
            <ShieldAlert className="w-5 h-5 shrink-0 text-white" />
            <span className="font-bold text-xs md:text-sm">
              تنبيه: حسابك موقوف مؤقتاً في هذه الأكاديمية. يرجى التواصل مع إدارة المعلم لإعادة التفعيل.
            </span>
          </div>
        </div>
      )}
    </>
  );
}
