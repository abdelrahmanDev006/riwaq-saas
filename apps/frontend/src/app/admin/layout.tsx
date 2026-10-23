"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import {
  ShieldCheck,
  Wallet,
  Building2,
  BarChart3,
  CreditCard,
  Settings,
  LogOut,
  Headphones,
  Menu,
  X,
  KeyRound,
  Eye,
  EyeOff,
  ArrowRight,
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
  const [loginStep, setLoginStep] = useState<"credentials" | "pin" | "email">("credentials");
  const [challengeToken, setChallengeToken] = useState("");
  const [securityPin, setSecurityPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [emailCode, setEmailCode] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resending, setResending] = useState(false);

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

  // Keep unauthenticated administration focused on the required login step.
  if (!user || user.role !== "SUPER_ADMIN") {
    return (
      <div className="min-h-svh bg-background text-foreground font-sans flex flex-col" dir="rtl">
        <div className="flex flex-1 items-center justify-center px-4 py-8">
          <div className="w-full max-w-sm">
            <div className="rounded-2xl bg-surface border border-border-ui p-6 sm:p-8 shadow-sm">
              <div className="flex items-center justify-between mb-6">
                <Link href="/" aria-label="رواق — الصفحة الرئيسية"><RiwaqLogo showText={false} size="sm" /></Link>
                <ThemeToggle />
              </div>
              <div className="mb-6 space-y-2">
                <h1 className="text-xl font-bold text-foreground">
                  {loginStep === "credentials" ? "دخول الإدارة" : loginStep === "pin" ? "رمز الأمان" : "تأكيد الدخول"}
                </h1>
                <p className="text-sm text-muted leading-6">
                  {loginStep === "credentials" ? "أدخل بيانات حساب الإدارة للمتابعة." : loginStep === "pin" ? "أدخل رمز أمان حسابك للمتابعة." : "أدخل الكود الذي أرسلناه إلى بريدك."}
                </p>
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
                    <label htmlFor="admin-login-email" className="block text-sm font-medium text-foreground">
                      البريد الإلكتروني
                    </label>
                    <div className="relative">
                      <input
                        id="admin-login-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        autoComplete="email"
                        placeholder="name@example.com"
                        className="w-full text-sm py-3 px-4 rounded-xl bg-background border border-border-ui focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 focus:bg-surface focus:outline-none transition-all font-mono text-left"
                        dir="ltr"
                      />
                    </div>
                  </div>

                  {/* Password Field - Eye icon fixed with dedicated padding */}
                  <div className="space-y-1.5">
                    <label htmlFor="admin-login-password" className="block text-sm font-medium text-foreground">
                      كلمة المرور
                    </label>
                    <div className="relative">
                      <input
                        id="admin-login-password"
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        autoComplete="current-password"
                        placeholder="••••••••••••"
                        className="w-full text-sm py-3 pr-4 pl-12 rounded-xl bg-background border border-border-ui focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 focus:bg-surface focus:outline-none transition-all font-mono text-left tracking-wider"
                        dir="ltr"
                      />
                      {/* Action toggle button on left (end of LTR) with dedicated spacing */}
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute left-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-muted hover:text-foreground hover:bg-surface-hover active:scale-95 transition-all cursor-pointer"
                        aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                        title={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loggingIn}
                    className="w-full py-3 mt-2 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-bold text-sm transition-colors disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {loggingIn ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>جاري التحقق والدخول...</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4" />
                        <span>تسجيل الدخول</span>
                      </>
                    )}
                  </button>
                </form>
              )}

              {loginStep === "credentials" && <details className="mt-5 text-sm">
                <summary className="cursor-pointer text-muted">الدخول بالبصمة أو قفل الجهاز</summary>
                <div className="mt-3 space-y-3">
                  <p className="text-xs text-muted leading-6">للحسابات التي فعّلت الدخول بقفل الجهاز مسبقًا.</p>
                  <button type="button" disabled={loggingIn} onClick={handlePasskeyLogin} className="w-full rounded-xl border border-border-ui p-3 font-medium disabled:opacity-50">المتابعة بقفل الجهاز</button>
                  <Link href="/admin-recover" className="block text-center text-xs text-primary-600">فقدت وسيلة الدخول؟ استعادة الحساب</Link>
                </div>
              </details>}

              {loginStep === "email" && (
                <form onSubmit={handleVerifyEmail} className="space-y-4">
                  <p className="text-sm text-muted text-center">أرسلنا كود التحقق إلى <span dir="ltr" className="block font-mono">{maskedEmail}</span></p>
                  <label htmlFor="admin-email-code" className="block text-sm font-bold">كود التحقق المرسل إلى بريدك</label>
                  <input id="admin-email-code" type="text" autoComplete="one-time-code" autoFocus required
                    value={emailCode} onChange={e => setEmailCode(e.target.value)} maxLength={6} inputMode="numeric"
                    disabled={loggingIn || resending} aria-invalid={Boolean(loginError)}
                    aria-describedby={loginError ? "admin-login-error" : undefined} dir="ltr"
                    className="w-full rounded-xl border border-border-ui bg-background p-3 text-center font-mono" />
                  <button type="submit" disabled={loggingIn || resending || !emailCode.trim()}
                    className="w-full py-3.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-bold disabled:opacity-50">
                    {loggingIn ? "جاري التحقق..." : "تأكيد الدخول"}
                  </button>
                  <button type="button" onClick={handleResendEmail} disabled={resending || loggingIn || resendCooldown > 0}
                    className="w-full text-sm text-primary-600 disabled:opacity-50">
                    {resending ? "جاري الإرسال..." : `إعادة إرسال الكود${resendCooldown > 0 ? ` (${resendCooldown})` : ""}`}
                  </button>
                  <button type="button" onClick={resetLoginFlow} disabled={loggingIn || resending} className="w-full text-xs text-muted">← العودة لتسجيل الدخول</button>
                </form>
              )}
              {loginStep === "pin" && (
                <form onSubmit={handleVerifyPin} className="space-y-4">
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
                        className="w-full font-mono text-center text-3xl tracking-[0.5em] py-4 px-12 rounded-xl bg-background border border-border-ui focus:border-primary-500 focus:ring-4 focus:ring-primary-500/10 focus:bg-surface focus:outline-none transition-all"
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
                    className="w-full py-3.5 bg-primary-600 hover:bg-primary-700 active:scale-[0.99] text-white rounded-xl font-bold text-sm shadow-lg shadow-primary-600/25 transition-all disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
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

              <div className="mt-6 pt-4 border-t border-border-ui flex justify-center">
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
