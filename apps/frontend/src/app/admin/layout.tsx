"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import { ShieldCheck, Wallet, Building2, Zap } from "lucide-react";
import api from "@/lib/api";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState("");

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      const storedUser = localStorage.getItem("riwaq_user");
      if (storedUser) {
        setUser(JSON.parse(storedUser));
        try {
          await api.get("/admin/metrics");
        } catch (e: any) {
          if (e?.response?.status === 401) {
            localStorage.removeItem("riwaq_user");
            setUser(null);
          } else {
            localStorage.removeItem("riwaq_user");
            window.location.href = "/admin";
          }
        }
      }
    } catch (e) {
      console.error("Auth check failed", e);
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setLoggingIn(true);
    setLoginError("");

    const loginEmail = email;
    const loginPassword = password;

    if (!loginEmail || !loginPassword) {
      setLoginError("البريد الإلكتروني وكلمة المرور مطلوبان.");
      setLoggingIn(false);
      return;
    }

    try {
      const res = await api.post("/admin/login", { email: loginEmail, password: loginPassword });
      // Access token is set as an httpOnly cookie by the backend; only the
      // non-sensitive admin profile is kept in localStorage for UI gating.
      localStorage.setItem("riwaq_user", JSON.stringify(res.data.user));
      window.location.reload();
    } catch (err: any) {
      setLoginError(err.response?.data?.error || "فشل تسجيل الدخول. تأكد من البيانات.");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("riwaq_user");
    api.post("/admin/logout").finally(() => {
      setUser(null);
      window.location.reload();
    });
  };

  if (loading) {
    return (
      <div className="flex h-screen bg-background items-center justify-center">
        <div className="w-16 h-16 border-4 border-primary-500/30 border-t-primary-600 rounded-full animate-spin"></div>
      </div>
    );
  }

  // If not logged in as SUPER_ADMIN, present sleek login screen
  if (!user || user.role !== "SUPER_ADMIN") {
    return (
      <div className="min-h-screen bg-background text-foreground font-sans relative overflow-hidden" dir="rtl">
        <div className="absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_70%)] pointer-events-none"></div>
        <div className="absolute -top-32 -start-32 w-[500px] h-[400px] bg-gradient-to-b from-primary-500/15 to-transparent blur-[120px] pointer-events-none"></div>
        <div className="absolute bottom-0 -end-32 w-[450px] h-[350px] bg-gradient-to-t from-secondary-500/10 to-transparent blur-[110px] pointer-events-none"></div>

        <div className="absolute top-6 end-6 z-20">
          <ThemeToggle />
        </div>

        <div className="relative max-w-6xl mx-auto px-5 py-10 md:py-16 grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-center min-h-[100svh]">
          {/* Brand / marketing side */}
          <div className="hidden lg:flex flex-col justify-center">
            <div className="flex items-center gap-3 w-fit">
              <div className="relative w-12 h-12 rounded-2xl overflow-hidden border border-primary-300 shadow-md">
                <Image src="/logo.jpg" alt="منصة رِواق التعليمية" fill className="object-cover" />
              </div>
              <span className="text-xl font-black tracking-tight">منصة رِواق التعليمية</span>
            </div>

            <h2 className="mt-8 text-4xl xl:text-5xl font-black leading-[1.15] tracking-tight text-balance">
              لوحة تحكم المنصة
              <span className="block text-gradient-vibrant py-1">إدارة شاملة من مكان واحد</span>
            </h2>

            <ul className="mt-9 space-y-5">
              <li className="flex items-start gap-4">
                <span className="mt-0.5 w-11 h-11 shrink-0 rounded-xl border border-primary-100 dark:border-primary-500/20 bg-primary-50/70 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center icon-bounce">
                  <ShieldCheck className="w-5 h-5" />
                </span>
                <div>
                  <p className="font-black text-base">إدارة آمنة بالكامل</p>
                  <p className="text-sm text-muted font-medium leading-relaxed mt-0.5">تحكم كامل في المنصة مع صلاحيات فائقة وحماية مشددة.</p>
                </div>
              </li>
              <li className="flex items-start gap-4">
                <span className="mt-0.5 w-11 h-11 shrink-0 rounded-xl border border-primary-100 dark:border-primary-500/20 bg-primary-50/70 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center icon-bounce">
                  <Wallet className="w-5 h-5" />
                </span>
                <div>
                  <p className="font-black text-base">متابعة مالية كاملة</p>
                  <p className="text-sm text-muted font-medium leading-relaxed mt-0.5">إيرادات المنصة والتحويلات والاشتراكات في لوحة واحدة.</p>
                </div>
              </li>
              <li className="flex items-start gap-4">
                <span className="mt-0.5 w-11 h-11 shrink-0 rounded-xl border border-primary-100 dark:border-primary-500/20 bg-primary-50/70 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center icon-bounce">
                  <Building2 className="w-5 h-5" />
                </span>
                <div>
                  <p className="font-black text-base">إدارة جميع الأكاديميات</p>
                  <p className="text-sm text-muted font-medium leading-relaxed mt-0.5">أنشئ الأكاديميات وراقب دوراتها وطلابها من مكان واحد.</p>
                </div>
              </li>
            </ul>
          </div>

          {/* Login form side */}
          <div>
            <div className="glass-panel border border-border-ui rounded-3xl p-7 md:p-10 shadow-2xl shadow-primary-600/10">
              <div className="mb-8 text-center">
                <div className="lg:hidden flex items-center justify-center gap-2.5 mb-6">
                  <div className="relative w-11 h-11 rounded-xl overflow-hidden border border-primary-300 shadow-md">
                    <Image src="/logo.jpg" alt="رِواق" fill className="object-cover" />
                  </div>
                  <span className="text-xl font-black tracking-tight">منصة رِواق التعليمية</span>
                </div>
                <div className="w-16 h-16 rounded-2xl gradient-primary shadow-xl shadow-primary-500/20 flex items-center justify-center mx-auto mb-4">
                  <Zap className="w-8 h-8 text-white" fill="currentColor" />
                </div>
                <h1 className="text-2xl md:text-3xl font-black tracking-tight">لوحة التحكم</h1>
                <p className="mt-2.5 text-sm text-muted font-medium leading-relaxed">تسجيل الدخول للمتابعة</p>
              </div>

              {loginError && (
                <div className="mb-5 p-4 bg-danger-50 dark:bg-danger-500/10 border border-danger-200 dark:border-danger-500/20 rounded-xl text-danger-600 dark:text-danger-400 font-bold text-xs text-center animate-in fade-in">
                  {loginError}
                </div>
              )}

              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-muted ms-1">البريد الإلكتروني</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="field-input font-sans"
                    dir="ltr"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-muted ms-1">كلمة المرور</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="field-input font-sans"
                    dir="ltr"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loggingIn}
                  className="w-full py-3.5 mt-1 gradient-primary hover:gradient-primary-hover text-white rounded-xl font-black text-sm shadow-lg shadow-primary-600/30 hover:scale-[1.01] active:scale-95 transition-all disabled:opacity-50"
                >
                  {loggingIn ? "جاري الدخول..." : "تسجيل الدخول كـ Super Admin"}
                </button>

                <div className="text-center pt-1">
                  <Link href="/forgot-password" className="text-xs font-bold text-muted hover:text-primary-600 dark:hover:text-primary-400 transition-colors">
                    نسيت كلمة المرور؟
                  </Link>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-background overflow-hidden relative text-foreground">
      <div className="absolute inset-0 z-0 bg-mesh opacity-30 pointer-events-none"></div>
      {/* Super Admin Sidebar */}
      <aside className="w-72 bg-surface glass-panel border-e border-border-ui shadow-sm flex flex-col z-20 transition-all">
        <div className="p-8 border-b border-border-ui">
          <div className="flex items-center gap-4">
             <div className="w-12 h-12 rounded-2xl gradient-primary shadow-xl shadow-primary-500/20 flex items-center justify-center shrink-0">
               <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M13 10V3L4 14h7v7l9-11h-7z"></path></svg>
             </div>
             <div>
               <h2 className="text-xl font-black text-foreground tracking-tight leading-tight">منصة رِواق التعليمية</h2>
               <p className="text-xs text-primary-700 dark:text-primary-400 font-bold mt-0.5">مدير النظام العام 🌍</p>
             </div>
          </div>
        </div>

        <nav className="flex-1 p-6 flex flex-col gap-3">
          <Link href="/admin" className={`flex items-center gap-4 px-5 py-4 rounded-2xl font-bold transition-all ${pathname === "/admin" ? "bg-primary-50 dark:bg-primary-500/10 text-primary-700 dark:text-primary-400 border border-primary-200 dark:border-primary-500/20 shadow-sm" : "text-muted hover:bg-surface-hover hover:text-primary-700 dark:hover:text-primary-400"}`}>
             <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z"></path></svg>
             <span>لوحة القيادة</span>
          </Link>
          <Link href="/admin/reports" className={`flex items-center gap-4 px-5 py-4 rounded-2xl font-bold transition-all ${pathname === "/admin/reports" ? "bg-primary-50 dark:bg-primary-500/10 text-primary-700 dark:text-primary-400 border border-primary-200 dark:border-primary-500/20 shadow-sm" : "text-muted hover:bg-surface-hover hover:text-primary-700 dark:hover:text-primary-400"}`}>
             <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
             <span>التقارير</span>
          </Link>
          <Link href="/admin/tenants" className={`flex items-center gap-4 px-5 py-4 rounded-2xl font-bold transition-all ${pathname === "/admin/tenants" ? "bg-primary-50 dark:bg-primary-500/10 text-primary-700 dark:text-primary-400 border border-primary-200 dark:border-primary-500/20 shadow-sm" : "text-muted hover:bg-surface-hover hover:text-primary-700 dark:hover:text-primary-400"}`}>
             <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"></path></svg>
             <span>إدارة الأكاديميات</span>
          </Link>
          <Link href="/admin/finance" className={`flex items-center gap-4 px-5 py-4 rounded-2xl font-bold transition-all ${pathname === "/admin/finance" ? "bg-primary-50 dark:bg-primary-500/10 text-primary-700 dark:text-primary-400 border border-primary-200 dark:border-primary-500/20 shadow-sm" : "text-muted hover:bg-surface-hover hover:text-primary-700 dark:hover:text-primary-400"}`}>
             <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
             <span>المالية والتحويلات</span>
          </Link>
          <Link href="/admin/subscriptions" className={`flex items-center gap-4 px-5 py-4 rounded-2xl font-bold transition-all ${pathname === "/admin/subscriptions" ? "bg-primary-50 dark:bg-primary-500/10 text-primary-700 dark:text-primary-400 border border-primary-200 dark:border-primary-500/20 shadow-sm" : "text-muted hover:bg-surface-hover hover:text-primary-700 dark:hover:text-primary-400"}`}>
             <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"></path></svg>
             <span>الاشتراكات</span>
          </Link>
          <Link href="/admin/settings" className={`flex items-center gap-4 px-5 py-4 rounded-2xl font-bold transition-all ${pathname === "/admin/settings" ? "bg-primary-50 dark:bg-primary-500/10 text-primary-700 dark:text-primary-400 border border-primary-200 dark:border-primary-500/20 shadow-sm" : "text-muted hover:bg-surface-hover hover:text-primary-700 dark:hover:text-primary-400"}`}>
             <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
             <span>إعدادات المنصة</span>
          </Link>
        </nav>

        {/* User Footer */}
        <div className="p-6 border-t border-border-ui">
          <div className="flex items-center justify-between bg-background p-4 rounded-2xl border border-border-ui">
            <div className="overflow-hidden">
              <p className="text-sm font-bold text-foreground truncate">{user.name || "مدير النظام"}</p>
              <p className="text-xs text-muted truncate" dir="ltr">{user.email}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <ThemeToggle />
              <button
                onClick={handleLogout}
                title="تسجيل الخروج"
                className="p-2 text-danger-600 dark:text-danger-400 hover:bg-danger-50 dark:hover:bg-danger-500/10 rounded-2xl transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"></path></svg>
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 relative overflow-y-auto">
        <div className="relative z-10 p-6 md:p-8 max-w-7xl mx-auto">
           {children}
        </div>
      </main>
    </div>
  );
}
