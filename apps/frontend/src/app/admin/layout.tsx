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
} from "lucide-react";
import api from "@/lib/api";
import { ThemeToggle } from "@/components/ThemeToggle";
import RiwaqLogo from "@/components/RiwaqLogo";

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
  const [rememberEmail, setRememberEmail] = useState(true);
  const [isBackupCodeMode, setIsBackupCodeMode] = useState(false);
  const [loggingIn, setLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loginStep, setLoginStep] = useState<"credentials" | "verify" | "codes">("credentials");
  const [challengeToken, setChallengeToken] = useState("");
  const [twoFactorCode, setTwoFactorCode] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resending, setResending] = useState(false);
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [pendingUser, setPendingUser] = useState<any>(null);
  const [pendingToken, setPendingToken] = useState<string>("");
  const [pendingRefreshToken, setPendingRefreshToken] = useState<string>("");
  const [copied, setCopied] = useState("");
  const [pendingSubscriptions, setPendingSubscriptions] = useState(0);
  const [openTickets, setOpenTickets] = useState(0);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    checkAuth();
    try {
      const savedEmail = localStorage.getItem("riwaq_admin_saved_email");
      if (savedEmail) {
        setEmail(savedEmail);
      }
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    if (!user) return;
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

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((seconds) => (seconds > 0 ? seconds - 1 : 0)), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const checkAuth = async () => {
    try {
      const storedUser = localStorage.getItem("riwaq_user");
      if (storedUser) {
        const parsed = JSON.parse(storedUser);
        setUser(parsed);
        try {
          const res = await api.get("/admin/metrics");
          if (res.data?.metrics) {
            setPendingSubscriptions(res.data.metrics.pendingSubscriptionsCount || 0);
            setOpenTickets(res.data.metrics.openSupportTicketsCount || 0);
          }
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

    const loginEmail = email.trim();
    const loginPassword = password;

    if (!loginEmail || !loginPassword) {
      setLoginError("البريد الإلكتروني وكلمة المرور مطلوبان.");
      setLoggingIn(false);
      return;
    }

    try {
      if (rememberEmail) {
        localStorage.setItem("riwaq_admin_saved_email", loginEmail);
      } else {
        localStorage.removeItem("riwaq_admin_saved_email");
      }

      const res = await api.post("/admin/login", { email: loginEmail, password: loginPassword });

      if (res.data.requires2FA) {
        setChallengeToken(res.data.challengeToken);
        setMaskedEmail(res.data.emailMasked || "");
        setResendCooldown(res.data.cooldownSeconds ?? 60);
        setTwoFactorCode("");
        setIsBackupCodeMode(false);
        setLoginStep("verify");
        return;
      }

      if (res.data.token) {
        localStorage.setItem("riwaq_admin_token", res.data.token);
      }
      if (res.data.refreshToken) {
        localStorage.setItem("riwaq_admin_refresh_token", res.data.refreshToken);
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
    setTwoFactorCode("");
    setIsBackupCodeMode(false);
    setMaskedEmail("");
    setResendCooldown(0);
    setResending(false);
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

  const downloadBackupCodes = () => {
    const lines = [
      "==================================================",
      "منصة رواق للتعليم الإلكتروني - أكواد الطوارئ الاحتياطية",
      "==================================================",
      `الحساب: ${pendingUser?.email || email}`,
      `تاريخ الإصدار: ${new Date().toLocaleString("ar-EG")}`,
      "",
      "الأكواد الاحتياطية (كل كود يُستخدم لمرة واحدة فقط):",
      ...backupCodes.map((c, i) => `[${i + 1}] ${c}`),
      "",
      "تنبيه: احتفظ بهذا الملف في مكان آمن ومشفر للرجوع إليه عند تعذر استلام رسائل البريد الإلكتروني.",
      "==================================================",
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `riwaq-admin-backup-codes.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleVerifyCode = async (e?: React.FormEvent, overrideCode?: string) => {
    if (e) e.preventDefault();
    const code = (overrideCode ?? twoFactorCode).trim();
    if (!code) return;

    setLoggingIn(true);
    setLoginError("");
    try {
      const res = await api.post("/auth/2fa/verify", { challengeToken, code });

      if (res.data.backupCodes?.length) {
        setPendingUser(res.data.user);
        if (res.data.token) setPendingToken(res.data.token);
        if (res.data.refreshToken) setPendingRefreshToken(res.data.refreshToken);
        setBackupCodes(res.data.backupCodes);
        setLoginStep("codes");
        return;
      }

      if (res.data.token) {
        localStorage.setItem("riwaq_admin_token", res.data.token);
      }
      if (res.data.refreshToken) {
        localStorage.setItem("riwaq_admin_refresh_token", res.data.refreshToken);
      }
      localStorage.setItem("riwaq_user", JSON.stringify(res.data.user));
      setUser(res.data.user);
      window.location.reload();
    } catch (err: any) {
      setLoginError(err.response?.data?.error || "كود التحقق غير صحيح أو منتهي الصلاحية.");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleCodeChange = (val: string) => {
    if (isBackupCodeMode) {
      setTwoFactorCode(val.trim().toUpperCase());
      return;
    }
    const clean = val.replace(/\D/g, "").slice(0, 6);
    setTwoFactorCode(clean);
    if (clean.length === 6 && !loggingIn) {
      handleVerifyCode(undefined, clean);
    }
  };

  const handleCodePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").trim();
    if (isBackupCodeMode) {
      setTwoFactorCode(pasted.toUpperCase());
    } else {
      const clean = pasted.replace(/\D/g, "").slice(0, 6);
      setTwoFactorCode(clean);
      if (clean.length === 6 && !loggingIn) {
        handleVerifyCode(undefined, clean);
      }
    }
  };

  const handleResendCode = async () => {
    if (!challengeToken || resendCooldown > 0) return;
    setResending(true);
    setLoginError("");
    try {
      const res = await api.post("/auth/2fa/resend", { challengeToken });
      setMaskedEmail(res.data.emailMasked || maskedEmail);
      setResendCooldown(res.data.cooldownSeconds ?? 60);
      setTwoFactorCode("");
    } catch (err: any) {
      if (err.response?.status === 429 && err.response?.data?.retryAfterSeconds) {
        setResendCooldown(err.response.data.retryAfterSeconds);
        setLoginError(err.response?.data?.error || "");
      } else {
        setLoginError(err.response?.data?.error || "تعذر إرسال الكود. حاول مرة أخرى.");
      }
    } finally {
      setResending(false);
    }
  };

  const finishTwoFactorLogin = () => {
    if (!pendingUser) return;
    if (pendingToken) localStorage.setItem("riwaq_admin_token", pendingToken);
    if (pendingRefreshToken) localStorage.setItem("riwaq_admin_refresh_token", pendingRefreshToken);
    localStorage.setItem("riwaq_user", JSON.stringify(pendingUser));
    window.location.reload();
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
      <div className="min-h-screen bg-background text-foreground font-sans relative selection:bg-primary-500/20" dir="rtl">
        <div className="absolute top-6 end-6 z-20">
          <ThemeToggle />
        </div>

        <div className="relative max-w-6xl mx-auto px-6 py-10 md:py-16 grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center min-h-[100svh]">
          {/* Brand Presentation Side */}
          <div className="hidden lg:flex flex-col justify-center space-y-8">
            <Link href="/" className="inline-flex items-center gap-3 w-fit group">
              <RiwaqLogo showText size="lg" />
            </Link>

            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-500/10 text-primary-600 dark:text-primary-400 text-xs font-black border border-primary-500/20">
                <ShieldCheck className="w-4 h-4" />
                <span>مركز الإدارة العليا والتحكم العام</span>
              </div>
              <h2 className="text-4xl xl:text-5xl font-black leading-[1.2] tracking-tight text-foreground">
                إدارة شاملة وموحدة
                <span className="block text-primary-600 py-1">
                  لكافة الأكاديميات والمستأجرين
                </span>
              </h2>
            </div>

            <div className="space-y-4">
              <div className="flex items-start gap-4 p-4 rounded-2xl bg-surface/60 border border-border-ui/80 backdrop-blur-sm shadow-xs">
                <div className="w-11 h-11 shrink-0 rounded-xl bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center border border-primary-500/20">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-black text-sm text-foreground">تحكم سيادي وصلاحيات مشددة</p>
                  <p className="text-xs text-muted font-medium mt-0.5 leading-relaxed">
                    إدارة عزل البيانات، المصادقة الثنائية الإلزامية (2FA)، ومراقبة العمليات الحساسة.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4 p-4 rounded-2xl bg-surface/60 border border-border-ui/80 backdrop-blur-sm shadow-xs">
                <div className="w-11 h-11 shrink-0 rounded-xl bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center border border-primary-500/20">
                  <Wallet className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-black text-sm text-foreground">الرقابة المالية والاشتراكات</p>
                  <p className="text-xs text-muted font-medium mt-0.5 leading-relaxed">
                    متابعة فورية لإيرادات باقات المنصة ومبيعات المعلمين، واعتماد إيصالات الدفع.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4 p-4 rounded-2xl bg-surface/60 border border-border-ui/80 backdrop-blur-sm shadow-xs">
                <div className="w-11 h-11 shrink-0 rounded-xl bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center border border-primary-500/20">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-black text-sm text-foreground">بوابة المستأجرين والأكاديميات</p>
                  <p className="text-xs text-muted font-medium mt-0.5 leading-relaxed">
                    إنشاء وإيقاف وتعديل باقات الأكاديميات وإمكانية المعاينة والدخول السريع كمعلم.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Login Card Side */}
          <div>
            <div className="relative overflow-hidden rounded-3xl bg-surface/90 border border-border-ui/80 p-8 md:p-10 shadow-2xl backdrop-blur-xl">
              <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-blue-600 to-blue-800" />

              <div className="mb-8 text-center space-y-3">
                <div className="lg:hidden flex items-center justify-center mb-4">
                  <RiwaqLogo showText size="md" />
                </div>
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600 to-blue-800 shadow-lg shadow-primary-600/20 flex items-center justify-center mx-auto text-white">
                  {loginStep === "credentials" ? (
                    <KeyRound className="w-7 h-7" />
                  ) : loginStep === "verify" ? (
                    <Mail className="w-7 h-7" />
                  ) : (
                    <Shield className="w-7 h-7" />
                  )}
                </div>
                <div>
                  <h1 className="text-2xl font-black tracking-tight text-foreground">
                    {loginStep === "credentials"
                      ? "بوابة الإدارة العليا"
                      : loginStep === "verify"
                      ? "تأكيد الدخول بكود البريد"
                      : "احفظ أكواد الاسترداد"}
                  </h1>
                  <p className="mt-1 text-xs text-muted font-medium">
                    {loginStep === "credentials"
                      ? "يرجى تسجيل الدخول للوصول إلى لوحة التحكم السيادية"
                      : loginStep === "verify"
                      ? "أرسلنا رمز تحقق مكوّن من 6 أرقام إلى بريدك الإلكتروني"
                      : "هذه الأكواد تظهر لمرة واحدة فقط لاستخدامها عند انقطاع البريد"}
                  </p>
                </div>
              </div>

              {loginError && (
                <div className="mb-6 p-4 bg-danger-500/10 border border-danger-500/25 rounded-2xl text-danger-600 dark:text-danger-400 font-bold text-xs text-center leading-relaxed animate-in fade-in">
                  {loginError}
                </div>
              )}

              {loginStep === "credentials" && (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-black text-foreground/80 ms-1">البريد الإلكتروني</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      placeholder="admin@riwaq-academy.org"
                      className="w-full text-xs py-3 px-4 rounded-2xl bg-surface-hover/60 border border-border-ui focus:border-primary-500 focus:bg-surface focus:outline-none transition-all font-mono"
                      dir="ltr"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-black text-foreground/80 ms-1">كلمة المرور</label>
                    <div className="relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        placeholder="••••••••••••"
                        className="w-full text-xs py-3 ps-4 pe-10 rounded-2xl bg-surface-hover/60 border border-border-ui focus:border-primary-500 focus:bg-surface focus:outline-none transition-all font-mono"
                        dir="ltr"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute end-3 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-foreground transition-colors"
                        tabIndex={-1}
                        title={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs pt-1">
                    <label className="flex items-center gap-2 cursor-pointer select-none font-medium text-foreground/80">
                      <input
                        type="checkbox"
                        checked={rememberEmail}
                        onChange={(e) => setRememberEmail(e.target.checked)}
                        className="w-4 h-4 rounded border-border-ui text-primary-600 focus:ring-primary-500/20"
                      />
                      <span>تذكر حسابي على هذا الجهاز</span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={loggingIn}
                    className="w-full py-3.5 mt-2 bg-primary-600 hover:bg-primary-700 text-white rounded-2xl font-black text-xs shadow-lg shadow-primary-500/25 transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2"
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

              {loginStep === "verify" && (
                <form onSubmit={handleVerifyCode} className="space-y-4">
                  <div className="p-4 bg-primary-500/10 border border-primary-500/25 rounded-2xl text-xs font-bold text-primary-600 dark:text-primary-300 leading-relaxed text-center">
                    {isBackupCodeMode ? (
                      <>
                        <span>أدخل أحد أكواد الطوارئ الاحتياطية</span>
                        <span className="block font-mono font-black mt-1 text-foreground" dir="ltr">
                          {maskedEmail || email}
                        </span>
                      </>
                    ) : (
                      <>
                        <span>تم إرسال كود مكوّن من 6 أرقام إلى:</span>
                        <span className="block font-mono font-black mt-1 text-foreground" dir="ltr">
                          {maskedEmail || "بريدك الإلكتروني"}
                        </span>
                      </>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between ms-1">
                      <label className="block text-xs font-black text-foreground/80">
                        {isBackupCodeMode ? "كود الطوارئ الاحتياطي" : "كود التحقق (6 أرقام)"}
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setIsBackupCodeMode(!isBackupCodeMode);
                          setTwoFactorCode("");
                          setLoginError("");
                        }}
                        className="text-xs text-primary-600 dark:text-primary-400 hover:underline font-bold"
                      >
                        {isBackupCodeMode ? "التبديل لرمز البريد" : "استخدام كود طوارئ"}
                      </button>
                    </div>
                    <input
                      type="text"
                      value={twoFactorCode}
                      onChange={(e) => handleCodeChange(e.target.value)}
                      onPaste={handleCodePaste}
                      required
                      autoFocus
                      autoComplete={isBackupCodeMode ? "off" : "one-time-code"}
                      placeholder={isBackupCodeMode ? "XXXXXXXX" : "000000"}
                      className="w-full font-mono text-center text-xl tracking-[0.3em] py-3.5 px-4 rounded-2xl bg-surface-hover/60 border border-border-ui focus:border-primary-500 focus:bg-surface focus:outline-none transition-all uppercase"
                      dir="ltr"
                    />
                    <p className="text-[11px] text-muted text-center mt-1">
                      {isBackupCodeMode
                        ? "أدخل أحد الأكواد الاحتياطية التي تم حفظها عند تفعيل 2FA"
                        : "سيتم التحقق وتسجيل الدخول تلقائياً فور إدخال الـ 6 أرقام"}
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={loggingIn || !twoFactorCode.trim()}
                    className="w-full py-3.5 bg-primary-600 hover:bg-primary-700 text-white rounded-2xl font-black text-xs shadow-lg shadow-primary-500/25 transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {loggingIn ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>جاري التحقق...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>تحقق ودخول</span>
                      </>
                    )}
                  </button>

                  <div className="flex items-center justify-between pt-2">
                    {!isBackupCodeMode ? (
                      <button
                        type="button"
                        onClick={handleResendCode}
                        disabled={resending || resendCooldown > 0}
                        className="inline-flex items-center gap-1.5 text-xs font-black text-primary-600 dark:text-primary-400 hover:underline disabled:opacity-50 disabled:no-underline"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${resending ? "animate-spin" : ""}`} />
                        {resendCooldown > 0 ? `إعادة الإرسال بعد ${resendCooldown} ث` : "إرسال كود جديد"}
                      </button>
                    ) : (
                      <span />
                    )}
                    <button
                      type="button"
                      onClick={resetLoginFlow}
                      className="text-xs font-bold text-muted hover:text-foreground transition-colors"
                    >
                      العودة لتسجيل الدخول
                    </button>
                  </div>
                </form>
              )}

              {loginStep === "codes" && (
                <div className="space-y-4">
                  <div className="p-4 bg-amber-500/10 border border-amber-500/25 rounded-2xl text-amber-700 dark:text-amber-400 font-bold text-xs leading-relaxed">
                    يرجى نسخ هذه الأكواد وحفظها بمكان آمن. كل كود يُستخدم لمرة واحدة فقط في حالة تعذر استلام رسائل البريد.
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    {backupCodes.map((backupCode) => (
                      <code
                        key={backupCode}
                        className="text-center font-mono font-black text-sm bg-surface-hover border border-border-ui rounded-xl py-2.5 tracking-wider text-foreground select-all"
                        dir="ltr"
                      >
                        {backupCode}
                      </code>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => copyLoginText(backupCodes.join("\n"), "codes")}
                      className="py-2.5 px-3 rounded-2xl text-xs font-black border border-border-ui bg-surface hover:bg-surface-hover transition-colors flex items-center justify-center gap-1.5"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{copied === "codes" ? "تم نسخ الأكواد!" : "نسخ الأكواد"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={downloadBackupCodes}
                      className="py-2.5 px-3 rounded-2xl text-xs font-black border border-border-ui bg-surface hover:bg-surface-hover transition-colors flex items-center justify-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>تحميل ملف (.txt)</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={finishTwoFactorLogin}
                    className="w-full py-3.5 bg-primary-600 hover:bg-primary-700 text-white rounded-2xl font-black text-xs shadow-lg shadow-primary-500/25 transition-all active:scale-95"
                  >
                    لقد حفظتها — الدخول إلى اللوحة
                  </button>
                </div>
              )}

              <div className="mt-6 pt-5 border-t border-border-ui/60 flex flex-col items-center gap-3">
                {loginStep === "credentials" && (
                  <Link
                    href="/"
                    className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-foreground font-bold transition-colors"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                    <span>العودة إلى الصفحة الرئيسية</span>
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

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
    { href: "/admin/reports", label: "التقارير والإحصائيات", icon: BarChart3 },
    {
      href: "/admin/support",
      label: "الدعم والمساعدة",
      icon: Headphones,
      badge: openTickets > 0 ? openTickets : null,
      badgeTone: "danger" as const,
    },
    { href: "/admin/settings", label: "إعدادات النظام", icon: Settings },
  ];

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
          {children}
        </div>
      </main>
    </div>
  );
}
