"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import { ShieldCheck, Wallet, Building2, LayoutDashboard, BarChart3, CreditCard, Settings, LogOut, Headphones, Menu, X, Smartphone, KeyRound, Copy, CheckCircle2 } from "lucide-react";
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
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loginStep, setLoginStep] = useState<"credentials" | "verify" | "setup" | "codes">("credentials");
  const [challengeToken, setChallengeToken] = useState("");
  const [setupToken, setSetupToken] = useState("");
  const [twoFactorCode, setTwoFactorCode] = useState("");
  const [setupData, setSetupData] = useState<{ secret: string; qrDataUrl: string; account: string } | null>(null);
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [pendingUser, setPendingUser] = useState<any>(null);
  const [copied, setCopied] = useState("");

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      const storedUser = localStorage.getItem("riwaq_user");
      if (storedUser) {
        const parsed = JSON.parse(storedUser);
        setUser(parsed);
        try {
          await api.get("/admin/metrics");
        } catch (e: any) {
          if (e?.response?.status === 401 || e?.response?.status === 403) {
            localStorage.removeItem("riwaq_user");
            localStorage.removeItem("riwaq_admin_token");
            setUser(null);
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

      if (res.data.requires2FA) {
        setChallengeToken(res.data.challengeToken);
        setTwoFactorCode("");
        setLoginStep("verify");
        return;
      }

      if (res.data.requires2FASetup) {
        setSetupToken(res.data.setupToken);
        const setupRes = await api.post("/auth/2fa/setup", { setupToken: res.data.setupToken });
        setSetupData(setupRes.data);
        setTwoFactorCode("");
        setLoginStep("setup");
        return;
      }

      localStorage.setItem("riwaq_user", JSON.stringify(res.data.user));
      setUser(res.data.user);
      window.location.reload();
    } catch (err: any) {
      setLoginError(err.response?.data?.error || "فشل تسجيل الدخول. تأكد من صحة البيانات.");
    } finally {
      setLoggingIn(false);
    }
  };

  const resetLoginFlow = () => {
    setLoginStep("credentials");
    setChallengeToken("");
    setSetupToken("");
    setTwoFactorCode("");
    setSetupData(null);
    setBackupCodes([]);
    setPendingUser(null);
    setLoginError("");
    setCopied("");
  };

  const copyLoginText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
      setTimeout(() => setCopied(""), 2500);
    } catch {
      setLoginError("تعذر النسخ تلقائياً. انسخ النص يدوياً.");
    }
  };

  const handleVerifyCode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setLoggingIn(true);
    setLoginError("");
    try {
      const res = await api.post("/auth/2fa/verify", { challengeToken, code: twoFactorCode });
      localStorage.setItem("riwaq_user", JSON.stringify(res.data.user));
      setUser(res.data.user);
      window.location.reload();
    } catch (err: any) {
      setLoginError(err.response?.data?.error || "كود التحقق غير صحيح.");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleConfirmSetup = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setLoggingIn(true);
    setLoginError("");
    try {
      const res = await api.post("/auth/2fa/enable", { setupToken, code: twoFactorCode });
      setPendingUser(res.data.user);
      setBackupCodes(res.data.backupCodes || []);
      setLoginStep("codes");
    } catch (err: any) {
      setLoginError(err.response?.data?.error || "كود التحقق غير صحيح.");
    } finally {
      setLoggingIn(false);
    }
  };

  const finishTwoFactorLogin = () => {
    if (!pendingUser) return;
    localStorage.setItem("riwaq_user", JSON.stringify(pendingUser));
    window.location.reload();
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
      <div className="min-h-screen bg-background text-foreground font-sans relative overflow-hidden selection:bg-primary-500/20" dir="rtl">
        <div className="absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_70%)] pointer-events-none"></div>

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
              <span className="block text-primary-600 dark:text-primary-400 py-1">إدارة شاملة لجميع الأكاديميات</span>
            </h2>

            <ul className="mt-4 space-y-4">
              <li className="flex items-start gap-4">
                <span className="mt-0.5 w-11 h-11 shrink-0 rounded-xl border border-primary-200 dark:border-primary-500/20 bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center icon-bounce">
                  <ShieldCheck className="w-5 h-5" />
                </span>
                <div>
                  <p className="font-bold text-base">إدارة آمنة ومشفرة بالكامل</p>
                  <p className="text-sm text-muted font-medium leading-relaxed mt-0.5">تحكم فائق في صلاحيات المستأجرين والوصول للنظام.</p>
                </div>
              </li>
              <li className="flex items-start gap-4">
                <span className="mt-0.5 w-11 h-11 shrink-0 rounded-xl border border-primary-200 dark:border-primary-500/20 bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center icon-bounce">
                  <Wallet className="w-5 h-5" />
                </span>
                <div>
                  <p className="font-bold text-base">متابعة مالية وتقارير نمو</p>
                  <p className="text-sm text-muted font-medium leading-relaxed mt-0.5">إيرادات الاشتراكات والمستخدمين النشطين في لوحة واحدة.</p>
                </div>
              </li>
              <li className="flex items-start gap-4">
                <span className="mt-0.5 w-11 h-11 shrink-0 rounded-xl border border-primary-200 dark:border-primary-500/20 bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center icon-bounce">
                  <Building2 className="w-5 h-5" />
                </span>
                <div>
                  <p className="font-bold text-base">إدارة شاملة لجميع الأكاديميات</p>
                  <p className="text-sm text-muted font-medium leading-relaxed mt-0.5">مراقبة الأداء وتفعيل الباقات وإدارة المستأجرين بنقرة واحدة.</p>
                </div>
              </li>
            </ul>
          </div>

          {/* Login form side */}
          <div>
            <div className="glass-panel border border-border-ui rounded-3xl p-8 md:p-10 shadow-xl">
              <div className="mb-8 text-center">
                <div className="lg:hidden flex items-center justify-center mb-6">
                  <RiwaqLogo showText size="md" />
                </div>
                <div className="w-14 h-14 rounded-xl bg-primary-600 shadow-md shadow-primary-600/20 flex items-center justify-center mx-auto mb-4 text-white">
                  {loginStep === "credentials" ? (
                    <ShieldCheck className="w-7 h-7" />
                  ) : loginStep === "verify" ? (
                    <Smartphone className="w-7 h-7" />
                  ) : loginStep === "setup" ? (
                    <KeyRound className="w-7 h-7" />
                  ) : (
                    <CheckCircle2 className="w-7 h-7" />
                  )}
                </div>
                <h1 className="text-2xl font-black tracking-tight text-foreground">
                  {loginStep === "credentials"
                    ? "بوابة الإدارة العليا"
                    : loginStep === "verify"
                    ? "التحقق بخطوتين"
                    : loginStep === "setup"
                    ? "تفعيل التحقق بخطوتين"
                    : "احفظ أكواد الاسترداد"}
                </h1>
                <p className="mt-1.5 text-sm text-muted font-medium leading-relaxed">
                  {loginStep === "credentials"
                    ? "يرجى تسجيل الدخول للوصول إلى لوحة التحكم"
                    : loginStep === "verify"
                    ? "أدخل الكود من تطبيق المصادقة لإكمال الدخول"
                    : loginStep === "setup"
                    ? "التحقق بخطوتين إلزامي لحماية لوحة الإدارة"
                    : "هذه الأكواد تظهر مرة واحدة فقط"}
                </p>
              </div>

              {loginError && (
                <div className="mb-5 p-3.5 bg-danger-50 dark:bg-danger-500/10 border border-danger-200 dark:border-danger-500/20 rounded-xl text-danger-600 dark:text-danger-400 font-bold text-xs text-center">
                  {loginError}
                </div>
              )}

              {loginStep === "credentials" && (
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
                    className="w-full py-3.5 mt-2 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-bold text-sm shadow-md transition-all disabled:opacity-50"
                  >
                    {loggingIn ? "جاري التحقق والدخول..." : "تسجيل الدخول كـ Super Admin"}
                  </button>
                </form>
              )}

              {loginStep === "verify" && (
                <form onSubmit={handleVerifyCode} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-muted ms-1">كود التحقق أو الكود الاحتياطي</label>
                    <input
                      type="text"
                      value={twoFactorCode}
                      onChange={(e) => setTwoFactorCode(e.target.value)}
                      required
                      autoFocus
                      autoComplete="one-time-code"
                      placeholder="000000"
                      className="field-input font-mono text-center text-lg tracking-[0.3em]"
                      dir="ltr"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loggingIn}
                    className="w-full py-3.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-bold text-sm shadow-md transition-all disabled:opacity-50"
                  >
                    {loggingIn ? "جاري التحقق..." : "تحقق ودخول"}
                  </button>

                  <button
                    type="button"
                    onClick={resetLoginFlow}
                    className="w-full py-2.5 text-xs font-bold text-muted hover:text-foreground transition-colors"
                  >
                    العودة لتسجيل الدخول
                  </button>
                </form>
              )}

              {loginStep === "setup" && setupData && (
                <form onSubmit={handleConfirmSetup} className="space-y-4">
                  <div className="mx-auto bg-white p-2.5 rounded-2xl w-fit border border-border-ui">
                        <img src={setupData.qrDataUrl} alt="QR code for two-factor authentication" className="w-40 h-40" />
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold text-muted text-center">أو أدخل المفتاح يدوياً في تطبيق المصادقة</p>
                    <div className="flex items-center gap-2">
                      <code
                        className="flex-1 text-[11px] font-mono font-bold bg-surface-hover border border-border-ui rounded-xl px-3 py-2 break-all text-center"
                        dir="ltr"
                      >
                        {setupData.secret}
                      </code>
                      <button
                        type="button"
                        onClick={() => copyLoginText(setupData.secret, "secret")}
                        className="p-2.5 rounded-xl border border-border-ui bg-surface hover:bg-surface-hover transition-colors"
                        aria-label="نسخ المفتاح"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                    </div>
                    {copied === "secret" && <p className="text-[11px] font-bold text-success-600 text-center">تم نسخ المفتاح</p>}
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-muted ms-1">أدخل الكود الظاهر في التطبيق</label>
                    <input
                      type="text"
                      value={twoFactorCode}
                      onChange={(e) => setTwoFactorCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      required
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      placeholder="000000"
                      className="field-input font-mono text-center text-lg tracking-[0.4em]"
                      dir="ltr"
                    />
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={resetLoginFlow}
                      className="flex-1 py-3 rounded-xl text-sm font-bold border border-border-ui bg-surface hover:bg-surface-hover transition-colors"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      disabled={loggingIn || twoFactorCode.length !== 6}
                      className="flex-1 py-3 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-bold text-sm shadow-md transition-all disabled:opacity-50"
                    >
                      {loggingIn ? "جاري التفعيل..." : "تفعيل ودخول"}
                    </button>
                  </div>
                </form>
              )}

              {loginStep === "codes" && (
                <div className="space-y-4">
                  <div className="p-3.5 bg-warning-50 dark:bg-warning-500/10 border border-warning-200 dark:border-warning-500/20 rounded-xl text-warning-700 dark:text-warning-300 font-bold text-xs leading-relaxed">
                    اكتب هذه الأكواد واحفظها في مكان آمن الآن. كل كود يُستخدم مرة واحدة عند فقدان الهاتف، ولن تظهر مرة أخرى.
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {backupCodes.map((backupCode) => (
                      <code
                        key={backupCode}
                        className="text-center font-mono font-bold text-sm bg-surface border border-border-ui rounded-xl py-2 tracking-wider"
                        dir="ltr"
                      >
                        {backupCode}
                      </code>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => copyLoginText(backupCodes.join("\n"), "codes")}
                    className="w-full py-2.5 rounded-xl text-xs font-bold border border-border-ui bg-surface hover:bg-surface-hover transition-colors"
                  >
                    {copied === "codes" ? "تم النسخ" : "نسخ كل الأكواد"}
                  </button>

                  <button
                    type="button"
                    onClick={finishTwoFactorLogin}
                    className="w-full py-3.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-bold text-sm shadow-md transition-all"
                  >
                    لقد حفظتها — الدخول إلى اللوحة
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const linkCls = (active: boolean) =>
    `flex items-center gap-3.5 px-4 py-2.5 rounded-xl font-bold text-xs transition-colors ${
      active
        ? "bg-primary-600 text-white shadow-sm"
        : "text-muted hover:bg-surface-hover hover:text-foreground"
    }`;

  const sidebarNav = (
    <>
      <div className="p-6 border-b border-border-ui flex items-center justify-between">
        <Link href="/" className="flex items-center gap-3">
          <RiwaqLogo className="w-9 h-9 shadow-sm" />
          <div>
            <h2 className="text-base font-black text-foreground tracking-tight leading-tight">منصة رِواق</h2>
            <p className="text-[10px] text-muted font-bold mt-0.5">الإدارة العليا العامة</p>
          </div>
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 text-muted hover:text-foreground rounded-lg hover:bg-surface-hover"
            aria-label="إغلاق القائمة"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <nav className="flex-1 p-4 flex flex-col gap-1 overflow-y-auto sidebar-scroll">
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
        <Link href="/admin/support" className={linkCls(pathname === "/admin/support")}>
          <Headphones className="w-4 h-4 shrink-0" />
          <span>تذاكر الدعم الفني</span>
        </Link>
        <Link href="/admin/settings" className={linkCls(pathname === "/admin/settings")}>
          <Settings className="w-4 h-4 shrink-0" />
          <span>إعدادات النظام</span>
        </Link>
      </nav>

      {/* Admin Profile Footer */}
      <div className="p-4 border-t border-border-ui bg-surface">
        <div className="flex items-center justify-between bg-surface-hover p-3 rounded-xl border border-border-ui">
          <div className="overflow-hidden min-w-0 flex-1">
            <p className="text-xs font-bold text-foreground truncate">{user.name || "مدير النظام"}</p>
            <p className="text-[10px] text-muted truncate font-mono" dir="ltr">{user.email}</p>
          </div>
          <button
            onClick={handleLogout}
            title="تسجيل الخروج"
            className="p-1.5 text-danger-600 dark:text-danger-400 hover:bg-danger-50 dark:hover:bg-danger-500/10 rounded-lg transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </>
  );

  return (
    <div className="flex h-screen bg-background overflow-hidden relative text-foreground font-sans" dir="rtl">
      {/* Mobile Top Header */}
      <header className="lg:hidden fixed top-0 inset-x-0 z-40 flex items-center justify-between px-4 py-3 bg-surface/90 backdrop-blur-2xl border-b border-border-ui">
        <div className="flex items-center gap-3">
          <RiwaqLogo className="w-8 h-8 shadow-sm" />
          <span className="font-bold text-sm text-foreground">لوحة الإدارة العليا</span>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            onClick={() => setMobileOpen(true)}
            className="w-9 h-9 rounded-xl bg-surface-hover border border-border-ui text-foreground flex items-center justify-center active:scale-95 transition-all"
            aria-label="فتح القائمة"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 start-0 w-80 max-w-[85vw] bg-surface border-e border-border-ui shadow-2xl flex flex-col overflow-y-auto">
            {sidebarNav}
          </aside>
        </div>
      )}

      {/* Super Admin Desktop Sidebar */}
      <aside className="hidden lg:flex w-72 bg-surface border-e border-border-ui shadow-sm flex-col z-20 transition-all">
        {sidebarNav}
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 relative overflow-y-auto pt-16 lg:pt-0">
        <div className="relative z-10 p-6 md:p-8 max-w-7xl mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
}
