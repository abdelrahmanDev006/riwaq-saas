"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import {
  ShieldCheck,
  Wallet,
  Building2,
  LayoutDashboard,
  BarChart3,
  CreditCard,
  Settings,
  LogOut,
  Headphones,
  Menu,
  X,
  Mail,
  CheckCircle2,
  RefreshCw,
  KeyRound,
  Shield,
  Eye,
  EyeOff,
  Download,
  ArrowRight,
  Sparkles,
  Copy,
  Lock,
  ArrowLeft,
} from "lucide-react";
import api from "@/lib/api";
import { AdminRoleContext, adminLanding, type AdminRole } from "@/lib/adminIdentity";
import { passkeyLogin } from "@/lib/adminPasskeys";
import { ThemeToggle } from "@/components/ThemeToggle";
import RiwaqLogo from "@/components/RiwaqLogo";

type AdminLoginSession = {
  token: string;
  refreshToken: string;
  user: { id: string; role: string; name?: string; platformAdminRole?: string | null };
  backupCodes?: string[];
};

export default function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loggingIn, setLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loginStep, setLoginStep] = useState<"credentials" | "pin" | "email" | "backup-codes">("credentials");
  const [challengeToken, setChallengeToken] = useState("");
  const [securityPin, setSecurityPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [emailCode, setEmailCode] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resending, setResending] = useState(false);
  const [verifiedSession, setVerifiedSession] = useState<AdminLoginSession | null>(null);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timeout = setTimeout(() => setResendCooldown(value => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(timeout);
  }, [resendCooldown]);
  const [pendingSubscriptions, setPendingSubscriptions] = useState(0);
  const [openTickets, setOpenTickets] = useState(0);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    checkAuth();
    try {
      localStorage.removeItem("riwaq_admin_saved_email");
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    if (!user || (user.platformAdminRole && user.platformAdminRole !== "OWNER")) return;
    const interval = setInterval(async () => {
      try {
        const res = await api.get("/admin/metrics");
        if (res.data?.metrics) {
          setPendingSubscriptions(res.data.metrics.pendingSubscriptionsCount || 0);
          setOpenTickets(res.data.metrics.openSupportTicketsCount || 0);
        }
      } catch {
        // silent
      }
    }, 45000);
    return () => clearInterval(interval);
  }, [user]);

  const checkAuth = async () => {
    try {
      // 1. Try validating existing session via httpOnly cookie
      try {
        const meRes = await api.get("/auth/me");
        if (meRes.data?.user && meRes.data.user.role === "SUPER_ADMIN") {
          setUser(meRes.data.user);
          try {
            if (meRes.data.user.platformAdminRole && meRes.data.user.platformAdminRole !== "OWNER") return;
            const res = await api.get("/admin/metrics");
            if (res.data?.metrics) {
              setPendingSubscriptions(res.data.metrics.pendingSubscriptionsCount || 0);
              setOpenTickets(res.data.metrics.openSupportTicketsCount || 0);
            }
          } catch {
            // silent
          }
          return;
        }
      } catch {
        // Fallback to local state check
      }

      setUser(null);

    } catch (e) {
      console.error("Auth check failed", e);
    } finally {
      setLoading(false);
    }
  };

  const finishLogin = (data: AdminLoginSession) => {
    if (!data.token || !data.refreshToken || data.user?.role !== "SUPER_ADMIN") {
      throw new Error("تعذر إتمام تسجيل الدخول. يرجى إعادة المحاولة.");
    }
    localStorage.setItem("riwaq_admin_token", data.token);
    localStorage.setItem("riwaq_admin_refresh_token", data.refreshToken);
    localStorage.setItem("riwaq_user", JSON.stringify(data.user));
    setUser(data.user);
    if (data.user.platformAdminRole === "SUPPORT" || data.user.platformAdminRole === "FINANCE") {
      // A fresh document validates the new session and opens its permitted section.
      window.location.href = adminLanding(data.user.platformAdminRole);
    } else window.location.reload();
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loggingIn) return;
    setLoginError("");
    if (!email.trim() || !password) {
      setLoginError("البريد الإلكتروني وكلمة المرور مطلوبان.");
      return;
    }
    setLoggingIn(true);
    try {
      const { data } = await api.post("/admin/login", { email: email.trim(), password });
      if (data.requires2FA && data.method === "email" && data.challengeToken) {
        setChallengeToken(data.challengeToken);
        setMaskedEmail(data.emailMasked || "");
        setResendCooldown(data.cooldownSeconds ?? 60);
        setEmailCode("");
        setLoginStep("email");
        return;
      }
      if (data.requiresPin && data.challengeToken) {
        setChallengeToken(data.challengeToken);
        setSecurityPin("");
        setShowPin(false);
        setLoginStep("pin");
        return;
      }
      finishLogin(data);
    } catch (err: any) {
      setLoginError(err.response?.data?.error || err.message || "فشل تسجيل الدخول. تأكد من صحة البيانات.");
    } finally { setLoggingIn(false); }
  };

  const handlePasskeyLogin = async () => {
    if (loggingIn) return;
    if (!email.trim()) { setLoginError("أدخل بريد حساب الإدارة أولًا."); return; }
    setLoggingIn(true); setLoginError("");
    try { finishLogin(await passkeyLogin(email.trim())); }
    catch (error: any) { setLoginError(error.response?.data?.error || "تعذر التحقق بمفتاح المرور. حاول مرة أخرى أو استخدم الاسترداد."); }
    finally { setLoggingIn(false); }
  };

  const handleVerifyPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loggingIn || loginStep !== "pin") return;
    const pin = securityPin.trim();
    if (pin.length < 6 || pin.length > 32) {
      setLoginError("أدخل رمز الأمان كاملاً من 6 إلى 32 حرفاً.");
      return;
    }
    setLoggingIn(true);
    setLoginError("");
    try {
      const { data } = await api.post("/admin/verify-pin", { challengeToken, pin });
      finishLogin(data);
    } catch (err: any) {
      setLoginError(err.response?.data?.error || err.message || "رمز أمان الإدارة السري غير صحيح.");
    } finally { setLoggingIn(false); }
  };

  const handleVerifyEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loggingIn || resending || !emailCode.trim() || loginStep !== "email") return;
    setLoggingIn(true);
    setLoginError("");
    try {
      const { data } = await api.post("/auth/2fa/verify", { challengeToken, code: emailCode.trim() });
      if (!data.token || !data.refreshToken || data.user?.role !== "SUPER_ADMIN") {
        throw new Error("تعذر إتمام تسجيل الدخول. يرجى إعادة المحاولة.");
      }
      if (data.backupCodes?.length) {
        setVerifiedSession(data);
        setLoginStep("backup-codes");
        return;
      }
      finishLogin(data);
    } catch (err: any) {
      setLoginError(err.response?.data?.error || err.message || "كود التحقق غير صحيح.");
    } finally { setLoggingIn(false); }
  };

  const handleResendEmail = async () => {
    if (resendCooldown > 0 || resending || loggingIn || loginStep !== "email") return;
    setResending(true);
    setLoginError("");
    try {
      const { data } = await api.post("/auth/2fa/resend", { challengeToken });
      if (data.challengeToken) setChallengeToken(data.challengeToken);
      if (data.emailMasked) setMaskedEmail(data.emailMasked);
      setResendCooldown(data.cooldownSeconds ?? 60);
      setEmailCode("");
    } catch (err: any) {
      if (err.response?.data?.retryAfterSeconds) setResendCooldown(err.response.data.retryAfterSeconds);
      setLoginError(err.response?.data?.error || "تعذر إرسال الكود. حاول مرة أخرى.");
    } finally { setResending(false); }
  };

  const resetLoginFlow = () => {
    setLoginStep("credentials");
    setChallengeToken("");
    setSecurityPin("");
    setEmailCode("");
    setResendCooldown(0);
    setVerifiedSession(null);
    setShowPin(false);
    setLoginError("");
  };

  const handleLogout = () => {
    localStorage.removeItem("riwaq_user");
    localStorage.removeItem("riwaq_admin_token");
    localStorage.removeItem("riwaq_admin_refresh_token");
    api.post("/admin/logout").finally(() => {
      setUser(null);
      window.location.reload();
    });
  };

  if (loading) {
    return (
      <div className="flex h-screen bg-background items-center justify-center">
        <div className="w-12 h-12 rounded-2xl border-2 border-primary-500/30 border-t-primary-600 animate-spin" />
      </div>
    );
  }

  // If not logged in as SUPER_ADMIN, present sleek login screen
  if (!user || user.role !== "SUPER_ADMIN") {
    return (
      <div className="min-h-screen bg-background text-foreground font-sans relative selection:bg-primary-500/20 overflow-x-hidden" dir="rtl">
        {/* Subtle Ambient Background Lighting */}
        <div className="fixed inset-0 pointer-events-none overflow-hidden">
          <div className="absolute top-[-10%] right-[-5%] w-[600px] h-[600px] rounded-full bg-gradient-to-br from-primary-600/15 via-blue-600/10 to-transparent blur-[120px] dark:from-primary-500/10 dark:via-blue-500/5" />
          <div className="absolute bottom-[-10%] left-[-5%] w-[500px] h-[500px] rounded-full bg-gradient-to-tr from-blue-600/10 via-primary-500/5 to-transparent blur-[100px] dark:from-blue-500/10 dark:via-primary-500/5" />
          <div className="absolute inset-0 bg-[radial-gradient(var(--border-color)_1px,transparent_1px)] [background-size:24px_24px] opacity-35 dark:opacity-15" />
        </div>

        {/* Top Header Bar */}
        <header className="relative z-20 w-full border-b border-border-ui/60 bg-surface/50 backdrop-blur-md">
          <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link href="/" className="inline-flex items-center gap-3 group">
                <RiwaqLogo showText={false} size="md" />
              </Link>
              <div className="h-5 w-px bg-border-ui/80 hidden sm:block" />
              <div className="hidden sm:inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-500/10 text-primary-600 dark:text-primary-400 text-xs font-bold border border-primary-500/20">
                <Shield className="w-3.5 h-3.5" />
                <span>بوابة الإدارة السيادية</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Link
                href="/"
                className="hidden sm:inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold text-muted hover:text-foreground hover:bg-surface border border-border-ui/80 transition-all active:scale-95"
              >
                <span>المنصة الرئيسية</span>
                <ArrowLeft className="w-3.5 h-3.5" />
              </Link>
              <ThemeToggle />
            </div>
          </div>
        </header>

        {/* Main Content Grid */}
        <div className="relative z-10 max-w-7xl mx-auto px-6 py-8 md:py-16 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center min-h-[calc(100svh-5rem)]">
          {/* Right Hero / Value Proposition Side */}
          <div className="lg:col-span-7 hidden lg:flex flex-col justify-center space-y-8 pe-4">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary-500/10 text-primary-600 dark:text-primary-400 text-xs font-black border border-primary-500/20 w-fit">
                <Sparkles className="w-4 h-4 text-primary-500" />
                <span>نظام رِواق لتشغيل وإدارة الأكاديميات</span>
              </div>

              <h1 className="text-4xl xl:text-5xl font-black leading-[1.25] tracking-tight text-foreground">
                لوحة التحكم المركزية
                <span className="block text-transparent bg-clip-text bg-gradient-to-l from-primary-600 via-blue-600 to-primary-700 dark:from-primary-400 dark:via-blue-400 dark:to-sky-300 mt-2">
                  إدارة سيادية شاملة لكل الأكاديميات
                </span>
              </h1>

              <p className="text-sm text-muted font-medium max-w-xl leading-relaxed">
                منظومة موحدة لإدارة المستأجرين، تتبع الاشتراكات، مراقبة العمليات المالية، والتحكم الفوري في إعدادات المنصة بصلاحيات وصول وجلسات موثّقة وتحقق إضافي عند الدخول.
              </p>
            </div>

            {/* Feature Cards */}
            <div className="space-y-3.5 max-w-xl">
              <div className="group flex items-start gap-4 p-4.5 rounded-2xl bg-surface/70 hover:bg-surface border border-border-ui/80 hover:border-primary-500/30 backdrop-blur-md shadow-xs transition-all duration-200">
                <div className="w-12 h-12 shrink-0 rounded-xl bg-gradient-to-br from-primary-500/10 to-blue-500/15 text-primary-600 dark:text-primary-400 flex items-center justify-center border border-primary-500/20 group-hover:scale-105 transition-transform">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-black text-sm text-foreground">إدارة الأكاديميات والمستأجرين</p>
                  <p className="text-xs text-muted font-medium mt-1 leading-relaxed">
                    مراقبة شاملة لكافة الأكاديميات المسجلة، تفعيل وإيقاف المنصات، وإمكانية المعاينة والدخول السريع كمعلم.
                  </p>
                </div>
              </div>

              <div className="group flex items-start gap-4 p-4.5 rounded-2xl bg-surface/70 hover:bg-surface border border-border-ui/80 hover:border-emerald-500/30 backdrop-blur-md shadow-xs transition-all duration-200">
                <div className="w-12 h-12 shrink-0 rounded-xl bg-gradient-to-br from-emerald-500/10 to-teal-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/20 group-hover:scale-105 transition-transform">
                  <Wallet className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-black text-sm text-foreground">الرقابة المالية والاشتراكات</p>
                  <p className="text-xs text-muted font-medium mt-1 leading-relaxed">
                    متابعة لحظية لإيرادات باقات المعلمين والمنصة، اعتماد إيصالات التحويل البنكي، وتقارير النمو المالي.
                  </p>
                </div>
              </div>

              <div className="group flex items-start gap-4 p-4.5 rounded-2xl bg-surface/70 hover:bg-surface border border-border-ui/80 hover:border-primary-500/30 backdrop-blur-md shadow-xs transition-all duration-200">
                <div className="w-12 h-12 shrink-0 rounded-xl bg-gradient-to-br from-primary-500/10 to-blue-500/15 text-primary-600 dark:text-primary-400 flex items-center justify-center border border-primary-500/20 group-hover:scale-105 transition-transform">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-black text-sm text-foreground">صلاحيات الإدارة والتحقق الإضافي</p>
                  <p className="text-xs text-muted font-medium mt-1 leading-relaxed">
                    تحقق إضافي برمز الأمان أو كود البريد حسب إعدادات المنصة، وصلاحيات وصول وسجل تدقيق للعمليات الإدارية.
                  </p>
                </div>
              </div>
            </div>

            {/* Security Status Pill */}
            <div className="inline-flex items-center gap-3 px-4 py-2 rounded-2xl bg-surface/80 border border-border-ui text-xs font-semibold text-muted shadow-xs w-fit">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
              </span>
              <span>الدخول مقيّد بحساب إدارة وتحقق إضافي</span>
            </div>
          </div>

          {/* Left Login Card Side */}
          <div className="lg:col-span-5 w-full max-w-md mx-auto">
            <div className="relative overflow-hidden rounded-3xl bg-surface/95 dark:bg-surface/80 border border-border-ui/90 p-8 sm:p-10 shadow-2xl shadow-primary-950/5 dark:shadow-black/40 backdrop-blur-2xl">
              {/* Top Accent Gradient Line */}
              <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-primary-600 via-blue-600 to-primary-500" />

              <div className="mb-8 text-center space-y-3">
                <div className="lg:hidden flex items-center justify-center mb-4">
                  <RiwaqLogo showText={false} size="md" />
                </div>
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary-600 to-primary-800 shadow-xl shadow-primary-600/25 flex items-center justify-center mx-auto text-white">
                  {loginStep === "credentials" ? (
                    <KeyRound className="w-7 h-7" />
                  ) : (
                    <ShieldCheck className="w-7 h-7" />
                  )}
                </div>
                <div>
                  <h2 className="text-2xl font-black tracking-tight text-foreground">
                    {loginStep === "credentials"
                      ? "تسجيل دخول الإدارة العليا"
                      : loginStep === "pin" ? "رمز أمان الإدارة السري" : loginStep === "email" ? "تأكيد الدخول بكود البريد" : "احفظ أكواد الاسترداد"}
                  </h2>
                  <p className="mt-1 text-xs text-muted font-medium leading-relaxed">
                    {loginStep === "credentials"
                      ? "أهلاً بك مجدداً! أدخل بياناتك للمتابعة إلى لوحة التحكم السيادية"
                      : loginStep === "pin" ? "أدخل رمز الأمان (Security PIN) الخاص بحسابك للمتابعة" : "استخدم كود البريد أو أحد أكواد الاسترداد لإتمام التحقق"}
                  </p>
                </div>
              </div>

              {loginError && (
                <div id="admin-login-error" role="alert" className="mb-6 p-4 bg-danger-500/10 border border-danger-500/25 rounded-2xl text-danger-600 dark:text-danger-400 font-bold text-xs text-center leading-relaxed animate-in fade-in flex items-center justify-center gap-2">
                  <span>{loginError}</span>
                </div>
              )}

              {loginStep === "credentials" && (
                <form onSubmit={handleLogin} className="space-y-4">
                  {/* Email Field */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-foreground/80 ms-1">
                      البريد الإلكتروني
                    </label>
                    <div className="relative">
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        autoComplete="email"
                        placeholder="name@example.com"
                        className="w-full text-sm py-3 pr-11 pl-4 rounded-xl bg-surface-hover/40 dark:bg-surface-hover/30 border border-border-ui focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 focus:bg-surface focus:outline-none transition-all font-mono text-left"
                        dir="ltr"
                      />
                      <div className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-muted">
                        <Mail className="w-4 h-4" />
                      </div>
                    </div>
                  </div>

                  {/* Password Field - Eye icon fixed with dedicated padding */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-foreground/80 ms-1">
                      كلمة المرور
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        autoComplete="current-password"
                        placeholder="••••••••••••"
                        className="w-full text-sm py-3 pr-11 pl-12 rounded-xl bg-surface-hover/40 dark:bg-surface-hover/30 border border-border-ui focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 focus:bg-surface focus:outline-none transition-all font-mono text-left tracking-wider"
                        dir="ltr"
                      />
                      {/* Context icon on right (start) */}
                      <div className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-muted">
                        <Lock className="w-4 h-4" />
                      </div>
                      {/* Action toggle button on left (end of LTR) with dedicated spacing */}
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute left-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-muted hover:text-foreground hover:bg-surface-hover active:scale-95 transition-all cursor-pointer"
                        tabIndex={-1}
                        title={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loggingIn}
                    className="w-full py-3.5 mt-2 gradient-primary hover:gradient-primary-hover active:scale-[0.99] text-white rounded-xl font-bold text-sm shadow-lg shadow-primary-600/25 transition-all disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {loggingIn ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>جاري التحقق والدخول...</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4" />
                        <span>تسجيل الدخول كـ Super Admin</span>
                      </>
                    )}
                  </button>
                </form>
              )}

              {loginStep === "credentials" && <div className="mt-4 space-y-3">
                <button type="button" disabled={loggingIn} onClick={handlePasskeyLogin} className="w-full rounded-xl border border-primary-500 p-3 font-bold disabled:opacity-50">الدخول بمفتاح المرور (Passkey)</button>
                <p className="text-sm text-muted text-center">بعد تفعيل مفتاح المرور، استخدمه للدخول من جهازك أو مفتاح الأمان.</p>
                <Link href="/admin-recover" className="block text-center text-sm text-primary-600">فقدت مفتاح المرور؟ استرداد حساب الإدارة</Link>
              </div>}

              {loginStep === "email" && (
                <form onSubmit={handleVerifyEmail} className="space-y-4">
                  <p className="text-sm text-muted text-center">أرسلنا كود التحقق إلى <span dir="ltr" className="block font-mono">{maskedEmail}</span></p>
                  <label htmlFor="admin-email-code" className="block text-sm font-bold">كود البريد أو كود الاسترداد</label>
                  <input id="admin-email-code" type="text" autoComplete="one-time-code" autoFocus required
                    value={emailCode} onChange={e => setEmailCode(e.target.value)} maxLength={32}
                    disabled={loggingIn || resending} aria-invalid={Boolean(loginError)}
                    aria-describedby={loginError ? "admin-login-error" : undefined} dir="ltr"
                    className="w-full rounded-xl border border-border-ui bg-surface-hover p-3 text-center font-mono" />
                  <button type="submit" disabled={loggingIn || resending || !emailCode.trim()}
                    className="w-full py-3.5 gradient-primary text-white rounded-xl font-bold disabled:opacity-50">
                    {loggingIn ? "جاري التحقق..." : "تأكيد الدخول"}
                  </button>
                  <button type="button" onClick={handleResendEmail} disabled={resending || loggingIn || resendCooldown > 0}
                    className="w-full text-sm text-primary-600 disabled:opacity-50">
                    {resending ? "جاري الإرسال..." : `إعادة إرسال الكود${resendCooldown > 0 ? ` (${resendCooldown})` : ""}`}
                  </button>
                  <button type="button" onClick={resetLoginFlow} disabled={loggingIn || resending} className="w-full text-xs text-muted">← العودة لتسجيل الدخول</button>
                </form>
              )}
              {loginStep === "backup-codes" && verifiedSession && (
                <div className="space-y-4">
                  <p className="text-sm text-muted">تظهر هذه الأكواد مرة واحدة. احفظها في مكان آمن لاستخدامها إذا تعذّر وصول كود البريد.</p>
                  <div className="grid grid-cols-2 gap-2">{verifiedSession.backupCodes?.map(code => <code key={code} dir="ltr" className="rounded-xl border border-border-ui p-2 text-center font-mono">{code}</code>)}</div>
                  <button type="button" onClick={() => finishLogin(verifiedSession)} className="w-full rounded-xl gradient-primary py-3 text-white font-bold">لقد حفظتها — متابعة</button>
                </div>
              )}

              {loginStep === "pin" && (
                <form onSubmit={handleVerifyPin} className="space-y-4">
                  <div className="p-4 bg-primary-500/10 border border-primary-500/25 rounded-2xl text-xs font-bold text-primary-600 dark:text-primary-300 leading-relaxed text-center animate-in fade-in">
                    <div className="inline-flex items-center gap-1.5 text-success-600 dark:text-success-400 font-black mb-1">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>تم التحقق من بيانات الدخول بنجاح</span>
                    </div>
                    <span className="block font-medium text-foreground mt-0.5">
                      أدخل رمز أمان الإدارة السري (Security PIN) للمتابعة
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="admin-security-pin" className="block text-xs font-bold text-foreground/80 ms-1">
                      رمز أمان الإدارة السري (PIN)
                    </label>
                    <div className="relative">
                      <input
                        type={showPin ? "text" : "password"}
                        value={securityPin}
                        onChange={(e) => setSecurityPin(e.target.value)}
                        required
                        autoFocus
                        minLength={6}
                        maxLength={32}
                        id="admin-security-pin"
                        autoComplete="current-password"
                        aria-describedby={loginError ? "admin-login-error" : undefined}
                        aria-invalid={Boolean(loginError)}
                        placeholder="••••••"
                        className="w-full font-mono text-center text-3xl tracking-[0.5em] py-4 px-12 rounded-xl bg-surface-hover/40 dark:bg-surface-hover/30 border border-border-ui focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 focus:bg-surface focus:outline-none transition-all"
                        dir="ltr"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPin(!showPin)}
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-muted hover:text-foreground hover:bg-surface-hover active:scale-95 transition-all cursor-pointer"
                        tabIndex={-1}
                        title={showPin ? "إخفاء الرمز" : "إظهار الرمز"}
                      >
                        {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    <p className="text-xs text-muted text-center mt-1.5">
                      أدخل رمز أمان الإدارة السري لتأكيد الهوية والمتابعة
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={loggingIn || securityPin.trim().length < 6 || securityPin.trim().length > 32}
                    className="w-full py-3.5 gradient-primary hover:gradient-primary-hover active:scale-[0.99] text-white rounded-xl font-bold text-sm shadow-lg shadow-primary-600/25 transition-all disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {loggingIn ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>جاري التحقق والدخول...</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4" />
                        <span>دخول لوحة التحكم</span>
                      </>
                    )}
                  </button>

                  <div className="flex items-center justify-center pt-2">
                    <button
                      type="button"
                      onClick={resetLoginFlow}
                      disabled={loggingIn || resending}
                      className="text-xs font-bold text-muted hover:text-foreground transition-colors cursor-pointer"
                    >
                      ← العودة لتسجيل الدخول
                    </button>
                  </div>
                </form>
              )}

              <div className="mt-8 pt-6 border-t border-border-ui/60 flex flex-col items-center gap-3">
                <Link
                  href="/"
                  className="inline-flex items-center gap-2 text-xs text-muted hover:text-foreground font-bold transition-colors"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                  <span>العودة إلى الصفحة الرئيسية</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const adminRole = user?.platformAdminRole || "OWNER";
  const allowedPath = (path: string) => {
    if (path.startsWith("/admin/security")) return true;
    if (adminRole === "OWNER") return true;
    if (path === "/admin" || path.startsWith("/admin/tenants")) return adminRole === "ACADEMY";
    if (path.startsWith("/admin/usage") || path.startsWith("/admin/finance") || path.startsWith("/admin/subscriptions") || path.startsWith("/admin/reports")) return adminRole === "FINANCE";
    if (path.startsWith("/admin/support")) return adminRole === "SUPPORT";
    return false;
  };
  const navItems = [
    { href: "/admin", label: "الأكاديميات", icon: Building2 },
    { href: "/admin/finance", label: "المالية والمبيعات", icon: Wallet },
    {
      href: "/admin/subscriptions",
      label: "طلبات الاشتراكات",
      icon: CreditCard,
      badge: pendingSubscriptions > 0 ? pendingSubscriptions : null,
      badgeTone: "warning" as const,
    },
    { href: "/admin/usage", label: "استهلاك الأكاديميات", icon: BarChart3 },
    { href: "/admin/reports", label: "التقارير والإحصائيات", icon: BarChart3 },
    {
      href: "/admin/support",
      label: "الدعم والمساعدة",
      icon: Headphones,
      badge: openTickets > 0 ? openTickets : null,
      badgeTone: "danger" as const,
    },
    { href: "/admin/settings", label: "إعدادات النظام", icon: Settings },
    { href: "/admin/team", label: "فريق الإدارة", icon: ShieldCheck },
    { href: "/admin/security", label: "أمان حسابي والجلسات", icon: KeyRound },
  ].filter(item => allowedPath(item.href));

  const sidebarNav = (
    <div className="flex flex-col h-full bg-surface">
      {/* Brand Header */}
      <div className="p-5 border-b border-border-ui/70 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-3 group">
          <RiwaqLogo className="w-9 h-9 shadow-sm group-hover:scale-105 transition-transform" />
          <div>
            <div className="flex items-center gap-1.5">
              <h2 className="text-base font-black text-foreground tracking-tight leading-tight">منصة رِواق</h2>
              <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-primary-500/10 text-primary-600 border border-primary-500/20">
                PRO
              </span>
            </div>
            <p className="text-[10px] text-muted font-bold mt-0.5">لوحة الإدارة العامة</p>
          </div>
        </Link>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-2 text-muted hover:text-foreground rounded-xl hover:bg-surface-hover"
            aria-label="إغلاق القائمة"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 p-4 space-y-1.5 overflow-y-auto sidebar-scroll">
        <p className="text-[10px] font-black uppercase tracking-wider text-muted px-3 py-1">أقسام المنصة</p>
        {navItems.map((item) => {
          const isActive =
            item.href === "/admin"
              ? pathname === "/admin" || pathname.startsWith("/admin/tenants")
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-black transition-all group relative ${
                isActive
                  ? "bg-primary-600 text-white shadow-xs"
                  : "text-muted hover:bg-surface-hover hover:text-foreground"
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 transition-transform ${isActive ? "text-white" : "text-muted group-hover:text-primary-600 dark:group-hover:text-primary-400"}`} />
              <span className="flex-1 truncate">{item.label}</span>
              {item.badge !== null && item.badge !== undefined && item.badge > 0 && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-black font-mono shrink-0 transition-all ${
                    isActive
                      ? "bg-white/25 text-white shadow-2xs"
                      : item.badgeTone === "danger"
                      ? "bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/20"
                      : "bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/20"
                  }`}
                >
                  {item.badge}
                </span>
              )}
              {isActive && (!item.badge || item.badge <= 0) && (
                <div className="w-1.5 h-1.5 rounded-full bg-white animate-pulse shrink-0" />
              )}
            </Link>
          );
        })}
      </nav>

      {/* Admin Profile Footer */}
      <div className="p-4 border-t border-border-ui/70 bg-surface/50">
        <div className="flex items-center justify-between bg-surface-hover/70 p-3 rounded-2xl border border-border-ui/80 shadow-xs">
          <div className="overflow-hidden min-w-0 flex-1 pe-2">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
              <p className="text-xs font-black text-foreground truncate">{user?.name || "مدير النظام"}</p>
            </div>
            <p className="text-[10px] text-muted truncate font-mono mt-0.5" dir="ltr">
              {user?.email}
            </p>
          </div>
          <button
            onClick={handleLogout}
            title="تسجيل الخروج"
            className="p-2 text-danger-600 dark:text-danger-400 hover:bg-danger-500/10 rounded-xl transition-all active:scale-95 shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen bg-background overflow-hidden relative text-foreground font-sans selection:bg-primary-500/20" dir="rtl">
      {/* Mobile Top Header */}
      <header className="lg:hidden fixed top-0 inset-x-0 z-40 flex items-center justify-between px-4 py-3 bg-surface/90 backdrop-blur-2xl border-b border-border-ui">
        <div className="flex items-center gap-3">
          <RiwaqLogo className="w-8 h-8 shadow-sm" />
          <span className="font-black text-sm text-foreground">الإدارة العليا</span>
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
          <div className="absolute inset-0 bg-black/60 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 start-0 w-80 max-w-[85vw] bg-surface border-e border-border-ui shadow-2xl flex flex-col overflow-hidden">
            {sidebarNav}
          </aside>
        </div>
      )}

      {/* Super Admin Desktop Sidebar */}
      <aside className="hidden lg:flex w-72 bg-surface border-e border-border-ui/80 shadow-sm flex-col z-20 transition-all shrink-0">
        {sidebarNav}
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 relative overflow-y-auto overflow-x-hidden pt-16 lg:pt-0 bg-background/50">
        <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full overflow-hidden">
          {allowedPath(pathname) ? <AdminRoleContext.Provider value={adminRole as AdminRole}>{children}</AdminRoleContext.Provider> : <div className="rounded-2xl border p-6"><p>حسابك لا يملك صلاحية هذا القسم.</p><Link href={adminRole === "SUPPORT" ? "/admin/support" : adminRole === "FINANCE" ? "/admin/finance" : "/admin/security"} className="text-primary-600 block mt-3">فتح القسم المتاح لحسابك</Link></div>}
        </div>
      </main>
    </div>
  );
}
