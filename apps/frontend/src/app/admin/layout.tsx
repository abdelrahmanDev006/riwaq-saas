"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import { ShieldCheck, Wallet, Building2, LayoutDashboard, BarChart3, CreditCard, Settings, LogOut } from "lucide-react";
import api from "@/lib/api";
import { ThemeToggle } from "@/components/ThemeToggle";
import RiwaqLogo from "@/components/RiwaqLogo";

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
      localStorage.setItem("riwaq_user", JSON.stringify(res.data.user));
      window.location.reload();
    } catch (err: any) {
      setLoginError(err.response?.data?.error || "فشل تسجيل الدخول. تأكد من صحة البيانات.");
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
      <div className="min-h-screen bg-background text-foreground font-sans relative overflow-hidden selection:bg-primary-500/30" dir="rtl">
        <div className="absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_70%)] pointer-events-none"></div>
        <div className="absolute -top-32 -start-32 w-[500px] h-[400px] bg-gradient-to-b from-primary-500/15 via-accent-500/10 to-transparent blur-[120px] pointer-events-none"></div>
        <div className="absolute bottom-0 -end-32 w-[450px] h-[350px] bg-gradient-to-t from-primary-500/10 to-transparent blur-[110px] pointer-events-none"></div>

        <div className="absolute top-6 end-6 z-20">
          <ThemeToggle />
        </div>

        <div className="relative max-w-6xl mx-auto px-5 py-10 md:py-16 grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-center min-h-[100svh]">
          {/* Brand side */}
          <div className="hidden lg:flex flex-col justify-center space-y-6">
            <Link href="/" className="inline-flex items-center gap-3 w-fit">
              <RiwaqLogo showText size="lg" />
            </Link>

            <h2 className="text-4xl xl:text-5xl font-black leading-[1.18] tracking-tight text-foreground text-balance">
              لوحة تحكم المنصة
              <span className="block text-gradient-vibrant py-1">إدارة شاملة لجميع الأكاديميات</span>
            </h2>

            <ul className="mt-6 space-y-5">
              <li className="flex items-start gap-4">
                <span className="mt-0.5 w-12 h-12 shrink-0 rounded-2xl border border-primary-500/20 bg-primary-50/80 dark:bg-primary-500/10 text-primary-700 dark:text-primary-300 flex items-center justify-center icon-bounce shadow-sm">
                  <ShieldCheck className="w-6 h-6" />
                </span>
                <div>
                  <p className="font-black text-base">إدارة آمنة ومشفرة بالكامل</p>
                  <p className="text-sm text-muted font-medium leading-relaxed mt-0.5">تحكم فائق في صلاحيات المستأجرين والوصول للنظام.</p>
                </div>
              </li>
              <li className="flex items-start gap-4">
                <span className="mt-0.5 w-12 h-12 shrink-0 rounded-2xl border border-primary-500/20 bg-primary-50/80 dark:bg-primary-500/10 text-primary-700 dark:text-primary-300 flex items-center justify-center icon-bounce shadow-sm">
                  <Wallet className="w-6 h-6" />
                </span>
                <div>
                  <p className="font-black text-base">متابعة مالية وتقارير نمو</p>
                  <p className="text-sm text-muted font-medium leading-relaxed mt-0.5">إيرادات الاشتراكات والمستخدمين النشطين في لوحة واحدة.</p>
                </div>
              </li>
              <li className="flex items-start gap-4">
                <span className="mt-0.5 w-12 h-12 shrink-0 rounded-2xl border border-primary-500/20 bg-primary-50/80 dark:bg-primary-500/10 text-primary-700 dark:text-primary-300 flex items-center justify-center icon-bounce shadow-sm">
                  <Building2 className="w-6 h-6" />
                </span>
                <div>
                  <p className="font-black text-base">إدارة شاملة لجميع الأكاديميات</p>
                  <p className="text-sm text-muted font-medium leading-relaxed mt-0.5">مراقبة الأداء وتفعيل الباقات وإدارة المستأجرين بنقرة واحدة.</p>
                </div>
              </li>
            </ul>
          </div>

          {/* Login form side */}
          <div>
            <div className="glass-panel border border-border-ui rounded-3xl p-8 md:p-11 shadow-2xl shadow-primary-900/10">
              <div className="mb-8 text-center">
                <div className="lg:hidden flex items-center justify-center mb-6">
                  <RiwaqLogo showText size="md" />
                </div>
                <div className="w-16 h-16 rounded-2xl gradient-primary shadow-xl shadow-primary-700/25 flex items-center justify-center mx-auto mb-4">
                  <ShieldCheck className="w-8 h-8 text-white" />
                </div>
                <h1 className="text-2xl md:text-3xl font-black tracking-tight text-foreground">بوابة الإدارة العليا</h1>
                <p className="mt-2 text-sm text-muted font-medium leading-relaxed">يرجى تسجيل الدخول للوصول إلى لوحة التحكم</p>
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
                    placeholder="admin@riwaq.com"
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
                    placeholder="••••••••"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loggingIn}
                  className="w-full py-3.5 mt-2 gradient-primary hover:gradient-primary-hover text-white rounded-xl font-black text-sm shadow-lg shadow-primary-700/25 hover:scale-[1.01] active:scale-95 transition-all disabled:opacity-50"
                >
                  {loggingIn ? "جاري التحقق والدخول..." : "تسجيل الدخول كـ Super Admin"}
                </button>

                <div className="text-center pt-2">
                  <Link href="/forgot-password" className="text-xs font-bold text-muted hover:text-primary-600 transition-colors">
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

  const linkCls = (active: boolean) =>
    `flex items-center gap-3.5 px-4 py-3 rounded-2xl font-bold text-xs transition-all ${
      active
        ? "gradient-primary text-white shadow-md shadow-primary-700/25 font-black scale-[1.01]"
        : "text-muted hover:bg-surface-hover hover:text-foreground"
    }`;

  return (
    <div className="flex h-screen bg-background overflow-hidden relative text-foreground font-sans" dir="rtl">
      <div className="absolute inset-0 z-0 bg-mesh opacity-20 pointer-events-none"></div>

      {/* Super Admin Sidebar */}
      <aside className="w-72 bg-surface/95 backdrop-blur-2xl border-e border-border-ui shadow-sm flex flex-col z-20 transition-all">
        <div className="p-6 border-b border-border-ui flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <RiwaqLogo className="w-10 h-10 shadow-md shadow-primary-700/25" />
            <div>
              <h2 className="text-base font-black text-foreground tracking-tight leading-tight">منصة رِواق</h2>
              <p className="text-[10px] text-accent-600 dark:text-accent-400 font-bold mt-0.5">الإدارة العليا العامة</p>
            </div>
          </Link>
          <ThemeToggle />
        </div>

        <nav className="flex-1 p-4 flex flex-col gap-1.5 overflow-y-auto sidebar-scroll">
          <Link href="/admin" className={linkCls(pathname === "/admin")}>
            <LayoutDashboard className="w-4 h-4 shrink-0" />
            <span>لوحة القيادة والمؤشرات</span>
          </Link>
          <Link href="/admin/tenants" className={linkCls(pathname === "/admin/tenants")}>
            <Building2 className="w-4 h-4 shrink-0" />
            <span>إدارة الأكاديميات</span>
          </Link>
          <Link href="/admin/finance" className={linkCls(pathname === "/admin/finance")}>
            <Wallet className="w-4 h-4 shrink-0" />
            <span>المالية والتحويلات</span>
          </Link>
          <Link href="/admin/subscriptions" className={linkCls(pathname === "/admin/subscriptions")}>
            <CreditCard className="w-4 h-4 shrink-0" />
            <span>الاشتراكات والباقات</span>
          </Link>
          <Link href="/admin/reports" className={linkCls(pathname === "/admin/reports")}>
            <BarChart3 className="w-4 h-4 shrink-0" />
            <span>التقارير والإحصائيات</span>
          </Link>
          <Link href="/admin/settings" className={linkCls(pathname === "/admin/settings")}>
            <Settings className="w-4 h-4 shrink-0" />
            <span>إعدادات النظام</span>
          </Link>
        </nav>

        {/* Admin Profile Footer */}
        <div className="p-4 border-t border-border-ui bg-surface/50">
          <div className="flex items-center justify-between bg-surface-hover p-3 rounded-2xl border border-border-ui">
            <div className="overflow-hidden min-w-0 flex-1">
              <p className="text-xs font-black text-foreground truncate">{user.name || "مدير النظام"}</p>
              <p className="text-[10px] text-muted truncate font-mono" dir="ltr">{user.email}</p>
            </div>
            <button
              onClick={handleLogout}
              title="تسجيل الخروج"
              className="p-2 text-danger-600 dark:text-danger-400 hover:bg-danger-50 dark:hover:bg-danger-500/10 rounded-xl transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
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
