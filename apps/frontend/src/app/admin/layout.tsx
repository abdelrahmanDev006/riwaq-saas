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
  Fingerprint,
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
      // 1. Try validating existing session via dedicated /admin/profile endpoint
      try {
        const meRes = await api.get("/admin/profile");
        if (meRes.data?.user && meRes.data.user.role === "SUPER_ADMIN") {
          setUser(meRes.data.user);
          localStorage.setItem("riwaq_admin_user", JSON.stringify(meRes.data.user));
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

      // 2. Check stored admin user fallback before dropping session
      const stored = localStorage.getItem("riwaq_admin_user") || localStorage.getItem("riwaq_user");
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          if (parsed && parsed.role === "SUPER_ADMIN") {
            setUser(parsed);
            return;
          }
        } catch {
          // silent
        }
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
    localStorage.setItem("riwaq_admin_user", JSON.stringify(data.user));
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
    localStorage.removeItem("riwaq_admin_user");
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

  // If not logged in as SUPER_ADMIN, present sleek, ultra-clean login screen (Model 3: Compact Glass)
  if (!user || user.role !== "SUPER_ADMIN") {
    return (
      <div className="min-h-screen bg-background text-foreground font-sans relative selection:bg-primary-500/20 flex flex-col justify-between p-4 sm:p-6 overflow-x-hidden" dir="rtl">
        {/* Subtle Ambient Background Lighting */}
        <div className="fixed inset-0 pointer-events-none overflow-hidden -z-0">
          <div className="absolute top-[-10%] right-[-5%] w-[500px] h-[500px] rounded-full bg-gradient-to-br from-primary-600/10 via-blue-600/5 to-transparent blur-[120px] dark:from-primary-500/10 dark:via-blue-500/5" />
          <div className="absolute bottom-[-10%] left-[-5%] w-[450px] h-[450px] rounded-full bg-gradient-to-tr from-blue-600/10 via-primary-500/5 to-transparent blur-[100px] dark:from-blue-500/10 dark:via-primary-500/5" />
          <div className="absolute inset-0 bg-[radial-gradient(var(--border-color)_1px,transparent_1px)] [background-size:24px_24px] opacity-25 dark:opacity-10" />
        </div>

        {/* Minimal Corner Header */}
        <header className="relative z-10 w-full max-w-5xl mx-auto flex items-center justify-between py-2">
          <Link href="/" className="inline-flex items-center gap-2 text-xs font-bold text-muted hover:text-foreground transition-colors group">
            <RiwaqLogo showText={false} size="sm" />
            <span className="hidden sm:inline text-muted/60">|</span>
            <span className="hidden sm:inline text-muted/80 group-hover:text-foreground">الرئيسية</span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
          </div>
        </header>

        {/* Centered Compact Card */}
        <main className="relative z-10 w-full my-auto flex items-center justify-center py-6">
          <div className="w-full max-w-[460px] rounded-2xl border border-border-ui/80 bg-surface/95 dark:bg-surface/90 backdrop-blur-2xl p-6 sm:p-7 shadow-2xl shadow-primary-950/5 dark:shadow-black/40 space-y-5 animate-in fade-in zoom-in-95 duration-200">
            {/* Header: Logo, Divider & Title */}
            <div className="flex items-center gap-3 border-b border-border-ui/60 pb-4">
              <RiwaqLogo size="sm" />
              <div className="h-4 w-px bg-border-ui" />
              <span className="text-xs font-black text-foreground">إدارة النظام</span>
            </div>

            {/* Error Message */}
            {loginError && (
              <div
                id="admin-login-error"
                role="alert"
                className="p-3 bg-danger-500/10 border border-danger-500/25 rounded-xl text-danger-600 dark:text-danger-400 font-bold text-xs text-center leading-relaxed animate-in fade-in flex items-center justify-center gap-2"
              >
                <span>{loginError}</span>
              </div>
            )}

            {/* STEP 1: CREDENTIALS (Email & Password + Passkey Quick Button) */}
            {loginStep === "credentials" && (
              <form onSubmit={handleLogin} className="space-y-3.5">
                {/* Email Field */}
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-muted ms-0.5">
                    البريد الإلكتروني
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      autoComplete="email"
                      className="w-full h-10 text-xs px-3 pr-9 pl-3 rounded-lg bg-surface-hover/40 dark:bg-surface-hover/30 border border-border-ui focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15 focus:bg-surface focus:outline-none transition-all font-mono text-left"
                      dir="ltr"
                    />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-muted">
                      <Mail className="w-3.5 h-3.5" />
                    </div>
                  </div>
                </div>

                {/* Password Field */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="block text-[11px] font-bold text-muted ms-0.5">
                      رمز المرور السري
                    </label>
                    <span className="text-[10px] text-muted/70">مشفر بأمان</span>
                  </div>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      autoComplete="current-password"
                      className="w-full h-10 text-xs px-3 pr-9 pl-9 rounded-lg bg-surface-hover/40 dark:bg-surface-hover/30 border border-border-ui focus:border-primary-500 focus:ring-2 focus:ring-primary-500/15 focus:bg-surface focus:outline-none transition-all font-mono text-left tracking-wider"
                      dir="ltr"
                    />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-muted">
                      <Lock className="w-3.5 h-3.5" />
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-foreground rounded transition-colors cursor-pointer"
                      tabIndex={-1}
                      title={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                    >
                      {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                {/* Compact Action Row: 4/5 width Submit Button + 1/5 width Passkey Button */}
                <div className="grid grid-cols-5 gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={loggingIn}
                    className="col-span-4 h-10 bg-primary-600 hover:bg-primary-700 active:scale-[0.99] text-white font-black text-xs rounded-lg shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {loggingIn ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>جاري التحقق...</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-3.5 h-3.5" />
                        <span>تسجيل الدخول</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={loggingIn}
                    onClick={handlePasskeyLogin}
                    title="الدخول السريع عبر مفتاح الأمان (Passkey)"
                    className="col-span-1 h-10 bg-surface-hover hover:bg-border-ui/80 border border-border-ui text-primary-600 dark:text-primary-400 flex items-center justify-center rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Fingerprint className="w-4 h-4" />
                  </button>
                </div>

                {/* Subtext Link: Recovery */}
                <div className="flex items-center justify-between text-[11px] text-muted pt-1">
                  <Link href="/admin-recover" className="hover:text-primary-600 transition-colors">
                    فقدت الوصول؟ استرداد حساب الإدارة
                  </Link>
                  <span className="text-[10px] text-muted/70">FIDO2 / WebAuthn مدعوم</span>
                </div>
              </form>
            )}

            {/* STEP 2: EMAIL 2FA OTP */}
            {loginStep === "email" && (
              <form onSubmit={handleVerifyEmail} className="space-y-3.5">
                <div className="text-center space-y-1">
                  <p className="text-xs font-bold text-foreground">تأكيد الدخول بكود التحقق</p>
                  <p className="text-[11px] text-muted">
                    أرسلنا رمز التحقق إلى: <span dir="ltr" className="font-mono text-foreground font-bold">{maskedEmail}</span>
                  </p>
                </div>

                <div className="space-y-1">
                  <label htmlFor="admin-email-code" className="block text-[11px] font-bold text-muted ms-0.5">
                    كود البريد أو كود الاسترداد
                  </label>
                  <input
                    id="admin-email-code"
                    type="text"
                    autoComplete="one-time-code"
                    autoFocus
                    required
                    value={emailCode}
                    onChange={(e) => setEmailCode(e.target.value)}
                    maxLength={32}
                    disabled={loggingIn || resending}
                    aria-invalid={Boolean(loginError)}
                    aria-describedby={loginError ? "admin-login-error" : undefined}
                    dir="ltr"
                    className="w-full h-11 text-center font-mono text-base tracking-[0.25em] rounded-lg border border-border-ui bg-surface-hover/50 p-2 focus:border-primary-500 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loggingIn || resending || !emailCode.trim()}
                  className="w-full h-10 bg-primary-600 hover:bg-primary-700 text-white font-black text-xs rounded-lg transition-all disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loggingIn ? "جاري التحقق..." : "تأكيد الدخول"}
                </button>

                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    onClick={handleResendEmail}
                    disabled={resending || loggingIn || resendCooldown > 0}
                    className="text-[11px] text-primary-600 hover:underline disabled:opacity-50 cursor-pointer"
                  >
                    {resending ? "جاري الإرسال..." : `إعادة إرسال الكود${resendCooldown > 0 ? ` (${resendCooldown})` : ""}`}
                  </button>
                  <button
                    type="button"
                    onClick={resetLoginFlow}
                    disabled={loggingIn || resending}
                    className="text-[11px] text-muted hover:text-foreground cursor-pointer"
                  >
                    ← إلغاء والعودة
                  </button>
                </div>
              </form>
            )}

            {/* STEP 3: BACKUP CODES DISPLAY */}
            {loginStep === "backup-codes" && verifiedSession && (
              <div className="space-y-3.5">
                <div className="text-center space-y-1">
                  <p className="text-xs font-bold text-foreground">احفظ أكواد الاسترداد الاحتياطية</p>
                  <p className="text-[11px] text-muted leading-relaxed">
                    تظهر هذه الأكواد مرة واحدة فقط. احفظها في مكان آمن لاستخدامها في حال تعذر وصول كود البريد.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-1.5 p-2 bg-surface-hover/30 rounded-xl border border-border-ui">
                  {verifiedSession.backupCodes?.map((code) => (
                    <code key={code} dir="ltr" className="rounded-lg border border-border-ui bg-canvas p-1.5 text-center font-mono text-[11px] font-bold">
                      {code}
                    </code>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => finishLogin(verifiedSession)}
                  className="w-full h-10 bg-primary-600 hover:bg-primary-700 text-white font-black text-xs rounded-lg transition-all cursor-pointer"
                >
                  لقد حفظت الأكواد — متابعة الدخول
                </button>
              </div>
            )}

            {/* STEP 4: SECURITY PIN */}
            {loginStep === "pin" && (
              <form onSubmit={handleVerifyPin} className="space-y-3.5">
                <div className="p-3 bg-primary-500/10 border border-primary-500/25 rounded-xl text-xs text-center leading-relaxed">
                  <div className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-black mb-0.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>تم التحقق من الحساب</span>
                  </div>
                  <span className="block text-[11px] text-muted mt-0.5">
                    أدخل رمز أمان الإدارة السري (Security PIN) للمتابعة
                  </span>
                </div>

                <div className="space-y-1">
                  <label htmlFor="admin-security-pin" className="block text-[11px] font-bold text-muted ms-0.5">
                    رمز أمان الإدارة (PIN)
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
                      className="w-full font-mono text-center text-2xl tracking-[0.4em] h-12 px-10 rounded-lg bg-surface-hover/40 dark:bg-surface-hover/30 border border-border-ui focus:border-primary-500 focus:outline-none transition-all"
                      dir="ltr"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPin(!showPin)}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-foreground rounded transition-colors cursor-pointer"
                      tabIndex={-1}
                      title={showPin ? "إخفاء الرمز" : "إظهار الرمز"}
                    >
                      {showPin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loggingIn || securityPin.trim().length < 6 || securityPin.trim().length > 32}
                  className="w-full h-10 bg-primary-600 hover:bg-primary-700 active:scale-[0.99] text-white font-black text-xs rounded-lg transition-all disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loggingIn ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>جاري التحقق...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>دخول لوحة التحكم</span>
                    </>
                  )}
                </button>

                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={resetLoginFlow}
                    disabled={loggingIn || resending}
                    className="text-[11px] font-bold text-muted hover:text-foreground transition-colors cursor-pointer"
                  >
                    ← العودة لتسجيل الدخول
                  </button>
                </div>
              </form>
            )}

            {/* Footer */}
            <div className="flex items-center justify-between text-[11px] text-muted pt-3 border-t border-border-ui/50">
              <span className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
                <span>محمي بواسطة 2FA و WebAuthn</span>
              </span>
              <Link href="/" className="hover:text-foreground font-bold flex items-center gap-1 transition-colors">
                <span>الرئيسية</span>
                <ArrowLeft className="w-3 h-3 rtl:rotate-0" />
              </Link>
            </div>
          </div>
        </main>

        {/* Minimal Footer Info */}
        <footer className="relative z-10 w-full text-center py-2 text-[11px] text-muted/60 select-none">
          منظومة رِواق للتشغيل السيادي للأكاديميات © {new Date().getFullYear()}
        </footer>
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
