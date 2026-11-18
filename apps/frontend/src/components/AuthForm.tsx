"use client";

import { useState, useCallback, useEffect } from "react";
import Link from "next/link";
import api, { clearLocalSession, getApiBaseUrl } from "@/lib/api";
import AuthShell from "@/components/AuthShell";
import { validateRegisterForm, validateLoginForm } from "@/lib/validation";
import { getTenantUrl, getRootDomain } from "@/lib/tenantUrl";
import { AlertTriangle, MessageCircle, ArrowRight } from "lucide-react";

type AuthMode = "LOGIN" | "REGISTER";

// --- Google SVG Icon ---
function GoogleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" className="shrink-0">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
    </svg>
  );
}

function AuthFormInner({ mode, isTenantDomain }: { mode: AuthMode, isTenantDomain: boolean }) {

  const [formData, setFormData] = useState({
    email: "",
    password: "",
    firstName: "",
    lastName: "",
    phone: "",
    academyName: "",
    subdomain: ""
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [suspensionDetails, setSuspensionDetails] = useState<{
    isSuspended: boolean;
    reason: string | null;
  } | null>(null);

  // Email verification (OTP) step
  const [verifyStep, setVerifyStep] = useState(false);
  const [twoFactorChallenge, setTwoFactorChallenge] = useState<string | null>(null);
  const [twoFactorCode, setTwoFactorCode] = useState("");
  const [twoFactorMaskedEmail, setTwoFactorMaskedEmail] = useState("");
  const [twoFactorCooldown, setTwoFactorCooldown] = useState(0);
  const [resendingTwoFactor, setResendingTwoFactor] = useState(false);
  const [twoFactorBackupCodes, setTwoFactorBackupCodes] = useState<string[]>([]);
  const [pendingTwoFactorAuth, setPendingTwoFactorAuth] = useState<any>(null);
  const [verifyEmail, setVerifyEmail] = useState("");
  const [verifyCode, setVerifyCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [resendCountdown, setResendCountdown] = useState(0);
  const [verifyInfoMessage, setVerifyInfoMessage] = useState("");

  useEffect(() => {
    if (!verifyStep || resendCountdown <= 0) return;
    const t = setInterval(() => setResendCountdown(c => c - 1), 1000);
    return () => clearInterval(t);
  }, [verifyStep, resendCountdown]);

  useEffect(() => {
    setVerifyCode("");
    setError("");
  }, [verifyStep]);

  useEffect(() => {
    if (!twoFactorChallenge || twoFactorCooldown <= 0) return;
    const t = setInterval(() => setTwoFactorCooldown(c => c - 1), 1000);
    return () => clearInterval(t);
  }, [twoFactorChallenge, twoFactorCooldown]);

  // Google flow: root REGISTER needs academy fields before opening OAuth
  const [googleStep, setGoogleStep] = useState<"idle" | "needs_academy">("idle");

  const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "361950713737-vspfl5hmi3bjtjqgtg2g5ucqbcq7hbb8.apps.googleusercontent.com";

  // OAuth callback errors + already-authenticated redirects (e.g. after the
  // browser lands back here with a redeemed handoff code).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const errorParam = params.get("error");
    if (errorParam) {
      const known: Record<string, string> = {
        google_denied: "قمت بإلغاء تسجيل الدخول بحساب جوجل.",
        google_auth_failed: "فشل تسجيل الدخول بحساب جوجل. حاول مرة أخرى.",
        google_verification_failed: "فشل التحقق من حساب جوجل. حاول مرة أخرى.",
        google_not_configured: "Google Sign-In is not configured.",
        invalid_google_state: "انتهت صلاحية محاولة تسجيل الدخول بجوجل. حاول مرة أخرى.",
        needs_academy: "يرجى إدخال بيانات الأكاديمية والمحاولة مرة أخرى.",
      };
      setError(known[errorParam] || decodeURIComponent(errorParam));
      window.history.replaceState({}, document.title, window.location.pathname);
      return;
    }

    // Only auto-navigate when returning from a cross-subdomain handoff. A merely
    // cached local session must NOT bounce users away from the login page:
    // doing so silently redirected to the existing account and made switching
    // accounts (e.g. teacher → student) on the same browser impossible.
    const isHandoff = !!params.get("handoffCode");
    if (isHandoff) {
      api.get("/auth/me")
        .then((res) => {
          const user = res.data?.user;
          if (!user || user.role === "SUPER_ADMIN") return;
          const role = user.role;
          if (role === "TENANT_ADMIN" || role === "INSTRUCTOR") {
            const sub = user.subdomain;
            window.location.href = sub ? tenantUrl(sub, "/dashboard") : "/dashboard";
          } else if (role === "STUDENT") {
            window.location.href = "/";
          }
        })
        .catch(() => {
          clearLocalSession();
        });
    }
  }, []);

  const persistSession = (role: string, firstName?: string, token?: string, subdomain?: string, refreshToken?: string) => {
    localStorage.setItem("riwaq_role", role);
    localStorage.setItem("riwaq_name", firstName || "");
    if (token) {
      localStorage.setItem("riwaq_token", token);
    }
    if (refreshToken) {
      localStorage.setItem("riwaq_refresh_token", refreshToken);
    }
    if (subdomain) {
      localStorage.setItem("riwaq_subdomain", subdomain);
    }
  };

  const tenantUrl = (subdomain: string, path: string) => getTenantUrl(subdomain, path);

  // Only same-origin relative paths may be used as post-login redirect targets
  // (prevents open redirects via ?redirect=https://evil.example).
  const getSafeRedirect = (): string | null => {
    if (typeof window === "undefined") return null;
    const raw = new URLSearchParams(window.location.search).get("redirect");
    if (!raw) return null;
    if (!raw.startsWith("/") || raw.startsWith("//")) return null;
    return raw;
  };

  const handoffPath = (handoffCode?: string, role?: string) => {
    const base = role === "STUDENT" ? "/" : "/dashboard";
    if (!handoffCode) return base;
    return `${base}?handoffCode=${handoffCode}`;
  };

  const finishAuth = (data: any) => {
    persistSession(data.role, data.firstName, data.token, data.subdomain, data.refreshToken);
    if (data.role === "SUPER_ADMIN") {
      if (data.token) {
        localStorage.setItem("riwaq_admin_token", data.token);
      }
      if (data.refreshToken) {
        localStorage.setItem("riwaq_admin_refresh_token", data.refreshToken);
      }
      localStorage.setItem("riwaq_user", JSON.stringify({ role: "SUPER_ADMIN", firstName: data.firstName }));
      window.location.href = "/admin";
      return;
    }

    // Return the user to the page that asked them to log in (e.g. checkout).
    const safeRedirect = getSafeRedirect();
    if (safeRedirect) {
      window.location.href = safeRedirect;
      return;
    }

    if (!isTenantDomain) {
      if (data.subdomain) {
        window.location.href = tenantUrl(data.subdomain, handoffPath(data.handoffCode, data.role));
      } else if (data.role === "TENANT_ADMIN" || data.role === "INSTRUCTOR") {
        window.location.href = "/dashboard";
      } else {
        window.location.href = "/";
      }
    } else {
      if (data.role === "TENANT_ADMIN" || data.role === "INSTRUCTOR") {
        window.location.href = "/dashboard";
      } else {
        window.location.href = "/";
      }
    }
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyCode.trim()) {
      setError("يرجى إدخال الكود.");
      return;
    }
    setVerifying(true);
    setError("");
    try {
      const res = await api.post("/auth/verify-email", {
        email: verifyEmail,
        code: verifyCode.trim(),
      });
      finishAuth(res.data);
    } catch (err: any) {
      setError(err.response?.data?.error || "حدث خطأ أثناء تأكيد البريد.");
    } finally {
      setVerifying(false);
    }
  };

  const handleResendCode = async () => {
    setError("");
    try {
      await api.post("/auth/resend-verification", { email: verifyEmail });
      setResendCountdown(60);
    } catch (err: any) {
      setError(err.response?.data?.error || "حدث خطأ أثناء إعادة الإرسال.");
    }
  };

  // Open the server-side Google OAuth flow. The callback redirects back here
  // (or to the teacher's academy dashboard) with a handoff code the SPA
  // redeems automatically.
  const openGoogleOAuth = useCallback(() => {
    const apiBase = getApiBaseUrl();
    const redirectTo = window.location.origin + window.location.pathname;
    const params = new URLSearchParams({ redirect_to: redirectTo });
    if (isTenantDomain) {
      const hostname = window.location.hostname;
      const dot = hostname.indexOf(".");
      // The first label is the academy subdomain (altfaowk.localhost,
      // altfaowk.riwaq.com, ...). localhost / 127.0.0.1 have no academy context.
      if (dot > 0) params.set("tenant", hostname.slice(0, dot));
    } else if (mode === "REGISTER") {
      params.set("subdomain", formData.subdomain);
      params.set("academyName", formData.academyName);
    }
    window.location.href = `${apiBase}/auth/google/start?${params.toString()}`;
  }, [isTenantDomain, mode, formData.subdomain, formData.academyName]);

  // Complete Google registration with academy info
  const handleGoogleAcademySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.subdomain) {
      setError("يرجى إدخال رابط الأكاديمية.");
      return;
    }
    openGoogleOAuth();
  };

  // Trigger Google Sign-In (server-side OAuth redirect)
  const triggerGoogleSignIn = () => {
    if (!GOOGLE_CLIENT_ID) {
      setError("Google Sign-In is not configured.");
      return;
    }

    setError("");

    // Root-domain REGISTER: academy name & subdomain must be ready before
    // heading to Google so the callback can create the academy immediately.
    if (!isTenantDomain && mode === "REGISTER") {
      if (!formData.academyName.trim() || !formData.subdomain) {
        setGoogleStep("needs_academy");
        return;
      }
    }

    openGoogleOAuth();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    const validationError =
      mode === "REGISTER"
        ? validateRegisterForm({
            email: formData.email,
            password: formData.password,
            firstName: formData.firstName,
            lastName: formData.lastName,
            phone: formData.phone,
            subdomain: !isTenantDomain ? formData.subdomain : undefined,
          })
        : validateLoginForm({
            email: formData.email,
            password: formData.password,
          });

    if (validationError) {
      setError(validationError);
      setLoading(false);
      return;
    }

    try {
      if (mode === "REGISTER") {
        const payload = {
          email: formData.email,
          password: formData.password,
          firstName: formData.firstName,
          lastName: formData.lastName,
          phone: formData.phone,
          ...( !isTenantDomain && { subdomain: formData.subdomain, academyName: formData.academyName } )
        };
        const res = await api.post("/auth/register", payload);
        if (res.data.needsVerification) {
          setVerifyEmail(res.data.email || formData.email);
          setResendCountdown(60);
          setVerifyInfoMessage(res.data.message || "");
          setVerifyStep(true);
          return;
        }
        finishAuth(res.data);
      } else {
        const res = await api.post("/auth/login", {
          email: formData.email,
          password: formData.password
        });

        if (res.data.requires2FA) {
          setTwoFactorChallenge(res.data.challengeToken);
          setTwoFactorMaskedEmail(res.data.emailMasked || "");
          setTwoFactorCooldown(res.data.cooldownSeconds ?? 60);
          setTwoFactorCode("");
          return;
        }

        finishAuth(res.data);
      }
    } catch (err: any) {
      console.error("Auth submit error:", err);
      if (err.response?.data?.code === "EMAIL_NOT_VERIFIED") {
        setVerifyEmail(err.response.data.email || formData.email);
        setError(err.response.data.error || "");
        setVerifyStep(true);
      } else if (err.response?.data?.isSuspendedTenant) {
        setSuspensionDetails({
          isSuspended: true,
          reason: err.response.data.suspensionReason || null,
        });
        setError("");
      } else {
        const message =
          err.response?.data?.error ||
          err.response?.data?.message ||
          (err.message === "Network Error" ? "تعذر الاتصال بالخادم. تأكد من تشغيل السيرفر." : err.message) ||
          "حدث خطأ غير متوقع.";
        setError(message);
      }
    } finally {
      setLoading(false);
    }
  };


  const handleTwoFactorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!twoFactorChallenge) return;
    setLoading(true);
    setError("");

    try {
      const res = await api.post("/auth/2fa/verify", {
        challengeToken: twoFactorChallenge,
        code: twoFactorCode,
      });

      if (res.data.backupCodes?.length) {
        setPendingTwoFactorAuth(res.data);
        setTwoFactorBackupCodes(res.data.backupCodes);
        return;
      }

      finishAuth(res.data);
    } catch (err: any) {
      setError(err.response?.data?.error || "كود التحقق غير صحيح.");
    } finally {
      setLoading(false);
    }
  };

  const handleTwoFactorResend = async () => {
    if (!twoFactorChallenge || twoFactorCooldown > 0) return;
    setResendingTwoFactor(true);
    setError("");
    try {
      const res = await api.post("/auth/2fa/resend", { challengeToken: twoFactorChallenge });
      setTwoFactorMaskedEmail(res.data.emailMasked || twoFactorMaskedEmail);
      setTwoFactorCooldown(res.data.cooldownSeconds ?? 60);
      setTwoFactorCode("");
    } catch (err: any) {
      if (err.response?.status === 429 && err.response?.data?.retryAfterSeconds) {
        setTwoFactorCooldown(err.response.data.retryAfterSeconds);
        setError(err.response?.data?.error || "");
      } else {
        setError(err.response?.data?.error || "تعذر إرسال الكود. حاول مرة أخرى.");
      }
    } finally {
      setResendingTwoFactor(false);
    }
  };

  const finishTwoFactorWithBackupCodes = () => {
    if (!pendingTwoFactorAuth) return;
    finishAuth(pendingTwoFactorAuth);
  };

  // --- Email Login Code (second factor) Step UI ---
  if (twoFactorBackupCodes.length > 0) {
    return (
      <AuthShell
        title="احفظ أكواد الاسترداد"
        subtitle="هذه الأكواد تظهر مرة واحدة فقط. استخدمها للدخول لو تعذّر وصول كود البريد."
      >
        <div className="grid grid-cols-2 gap-2 mb-5">
          {twoFactorBackupCodes.map((backupCode) => (
            <code
              key={backupCode}
              className="text-center font-mono font-bold text-sm bg-surface-hover border border-border-ui rounded-xl py-2 tracking-wider"
              dir="ltr"
            >
              {backupCode}
            </code>
          ))}
        </div>

        <button
          type="button"
          onClick={finishTwoFactorWithBackupCodes}
          className="w-full py-3.5 gradient-primary hover:gradient-primary-hover text-white rounded-xl font-black text-base shadow-lg shadow-primary-600/30 hover:scale-[1.01] active:scale-95 transition-all"
        >
          لقد حفظتها — متابعة
        </button>
      </AuthShell>
    );
  }

  if (suspensionDetails) {
    return (
      <AuthShell
        title="الأكاديمية معلقة مؤقتاً ⚠️"
        subtitle="تم إيقاف نشاط هذه الأكاديمية مؤقتاً من قبل الإدارة"
      >
        <div className="space-y-4 py-1 text-right">
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-900 dark:text-amber-200 text-xs leading-relaxed space-y-3">
            <div className="flex items-center gap-2 font-black text-sm text-amber-700 dark:text-amber-400">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <span>إشعار إداري هام لصاحب الأكاديمية</span>
            </div>
            {suspensionDetails.reason ? (
              <div className="space-y-1.5 pt-1">
                <span className="block text-[11px] font-bold text-muted">سبب الإيقاف الموضح من الإدارة:</span>
                <p className="p-3 bg-surface rounded-xl border border-amber-500/20 text-foreground font-medium text-xs leading-relaxed whitespace-pre-wrap">
                  {suspensionDetails.reason}
                </p>
              </div>
            ) : (
              <p className="font-medium text-foreground/90">
                تم تعليق حساب الأكاديمية مؤقتاً من قبل إدارة منصة رِواق. يرجى التواصل مع فريق الدعم الفني للاستفسار ومعالجة سبب الإيقاف واستئناف العمل فوراً.
              </p>
            )}
          </div>

          <div className="pt-2 flex flex-col gap-2.5">
            <a
              href="https://wa.me/201017799101?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7%D9%8B%D8%8C%20%D8%AA%D9%85%20%D8%AA%D8%B9%D9%84%D9%8A%D9%82%20%D8%A3%D9%83%D8%A7%D8%AF%D9%8A%D9%85%D9%8A%D8%AA%D9%8A%20%D9%88%D8%A3%D8%B1%D8%BA%D8%A8%20%D9%81%D9%8A%20%D9%85%D8%B9%D8%B1%D9%81%D8%A9%20%D8%A7%D9%84%D8%AA%D9%81%D8%A7%D8%B5%D9%8A%D9%84%20%D9%88%D8%A5%D8%B9%D8%A7%D8%AF%D8%A9%20%D8%A7%D9%84%D8%AA%D9%81%D8%B9%D9%8A%D9%84"
              target="_blank"
              rel="noreferrer"
              className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-2 transition-all shadow-sm active:scale-98"
            >
              <MessageCircle className="w-4 h-4" />
              <span>تواصل مع الدعم الفني عبر واتساب</span>
            </a>

            <button
              type="button"
              onClick={() => {
                setSuspensionDetails(null);
                setError("");
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-surface-hover hover:bg-surface-active text-muted hover:text-foreground font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>العودة لصفحة الدخول</span>
            </button>
          </div>
        </div>
      </AuthShell>
    );
  }

  if (twoFactorChallenge) {
    return (
      <AuthShell
        title="تأكيد الدخول بكود البريد"
        subtitle="أرسلنا كود تحقق مكوّن من 6 أرقام إلى بريدك الإلكتروني، أو استخدم أحد الأكواد الاحتياطية."
      >
        {error && (
          <div className="mb-5 p-4 bg-danger-50 dark:bg-danger-500/10 border border-danger-200 dark:border-danger-500/20 rounded-xl text-danger-600 dark:text-danger-400 font-bold text-xs text-center animate-in fade-in">
            {error}
          </div>
        )}

        <div className="mb-5 p-3.5 bg-primary-50 dark:bg-primary-500/10 border border-primary-200 dark:border-primary-500/20 rounded-xl text-xs font-bold text-primary-700 dark:text-primary-300 leading-relaxed text-center">
          بعتنا الكود إلى
          <span className="block font-mono mt-1" dir="ltr">{twoFactorMaskedEmail || "بريدك الإلكتروني"}</span>
        </div>

        <form onSubmit={handleTwoFactorSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-muted dark:text-zinc-300 ms-1">كود التحقق *</label>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              maxLength={6}
              value={twoFactorCode}
              onChange={e => setTwoFactorCode(e.target.value.replace(/\D/g, ""))}
              className="field-input text-center text-2xl font-black tracking-[0.5em] font-mono"
              dir="ltr"
              placeholder="------"
              autoFocus
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 mt-2 gradient-primary hover:gradient-primary-hover text-white rounded-xl font-black text-base shadow-lg shadow-primary-600/30 hover:scale-[1.01] active:scale-95 transition-all disabled:opacity-50"
          >
            {loading ? "جاري التحقق..." : "تحقق ودخول"}
          </button>

          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={handleTwoFactorResend}
              disabled={resendingTwoFactor || twoFactorCooldown > 0}
              className="text-xs font-bold text-primary-600 dark:text-primary-400 hover:underline disabled:opacity-50 disabled:no-underline"
            >
              {twoFactorCooldown > 0 ? `إعادة الإرسال بعد ${twoFactorCooldown} ث` : "إرسال كود جديد"}
            </button>
            <button
              type="button"
              onClick={() => {
                setTwoFactorChallenge(null);
                setTwoFactorCode("");
                setTwoFactorMaskedEmail("");
                setTwoFactorCooldown(0);
                setTwoFactorBackupCodes([]);
                setPendingTwoFactorAuth(null);
                setError("");
              }}
              className="text-xs font-bold text-muted hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
            >
              العودة لتسجيل الدخول
            </button>
          </div>
        </form>
      </AuthShell>
    );
  }

  // --- Email Verification (OTP) Step UI ---
  if (verifyStep) {
    return (
      <AuthShell
        title="تأكيد البريد الإلكتروني "
        subtitle={`أدخل الكود المكوّن من 6 أرقام الذي أرسلناه إلى ${verifyEmail}`}
      >
        {error && (
          <div className="mb-5 p-4 bg-danger-50 dark:bg-danger-500/10 border border-danger-200 dark:border-danger-500/20 rounded-xl text-danger-600 dark:text-danger-400 font-bold text-xs text-center animate-in fade-in">
            {error}
          </div>
        )}

        {verifyInfoMessage && !error && (
          <div className="mb-5 p-4 bg-primary-50 dark:bg-primary-500/10 border border-primary-200 dark:border-primary-500/20 rounded-xl text-primary-700 dark:text-primary-300 font-bold text-xs text-center animate-in fade-in">
            {verifyInfoMessage}
          </div>
        )}

        <form onSubmit={handleVerifySubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-muted dark:text-zinc-300 ms-1">كود التأكيد *</label>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              maxLength={6}
              value={verifyCode}
              onChange={e => setVerifyCode(e.target.value.replace(/\D/g, ""))}
              className="field-input text-center text-2xl font-black tracking-[0.5em]"
              dir="ltr"
              placeholder="------"
              autoFocus
            />
          </div>

          <button
            type="submit"
            disabled={verifying}
            className="w-full py-3.5 mt-2 gradient-primary hover:gradient-primary-hover text-white rounded-xl font-black text-base shadow-lg shadow-primary-600/30 hover:scale-[1.01] active:scale-95 transition-all disabled:opacity-50"
          >
            {verifying ? "جاري التأكيد..." : "تأكيد البريد الإلكتروني"}
          </button>

          <div className="text-center">
            <button
              type="button"
              disabled={resendCountdown > 0}
              onClick={() => {
                setResendCountdown(60);
                handleResendCode();
              }}
              className="text-xs font-bold text-muted hover:text-primary-600 dark:hover:text-primary-400 transition-colors disabled:opacity-50"
            >
              {resendCountdown > 0
                ? `يمكنك إعادة الإرسال بعد ${resendCountdown} ثانية`
                : "لم يصلك الكود؟ أعد الإرسال"}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setVerifyStep(false)}
            className="w-full py-2 text-muted hover:text-foreground text-xs font-bold transition-colors"
          >
            ← {mode === "REGISTER" ? "رجوع لنموذج التسجيل" : "رجوع لتسجيل الدخول"}
          </button>
        </form>
      </AuthShell>
    );
  }

  // --- Google Academy Step UI ---
  if (googleStep === "needs_academy") {
    return (
      <AuthShell
        title="أنشئ أكاديميتك"
        subtitle={`مرحباً ${formData.firstName}! أكمل بيانات أكاديميتك للبدء`}
      >
        <div className="flex items-center justify-center gap-2 bg-success-50 dark:bg-success-500/10 border border-success-200 dark:border-success-500/20 rounded-xl px-4 py-2.5 mb-5">
          <GoogleIcon />
          <span className="text-sm font-bold text-success-700 dark:text-success-400">هتتوجه لقوقل بعد إدخال بيانات الأكاديمية</span>
        </div>

        {error && (
          <div className="mb-5 p-4 bg-danger-50 dark:bg-danger-500/10 border border-danger-200 dark:border-danger-500/20 rounded-xl text-danger-600 dark:text-danger-400 font-bold text-xs text-center animate-in fade-in">
            {error}
          </div>
        )}

        <form onSubmit={handleGoogleAcademySubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-muted dark:text-zinc-300 ms-1">اسم الأكاديمية *</label>
            <input
              type="text"
              required
              value={formData.academyName}
              onChange={e => {
                const name = e.target.value;
                const autoSlug = name.toLowerCase().trim().replace(/[\s_]+/g, "-").replace(/[^a-z0-9-]/g, "").replace(/-+/g, "-");
                setFormData(prev => ({
                  ...prev,
                  academyName: name,
                  subdomain: prev.subdomain === "" || prev.subdomain === autoSlug.slice(0, -1) ? autoSlug : prev.subdomain
                }));
              }}
              className="field-input"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-muted dark:text-zinc-300 ms-1">رابط الأكاديمية (Subdomain) *</label>
            <div className="field-input flex items-center gap-1" dir="ltr">
              <input
                type="text"
                required
                value={formData.subdomain}
                onChange={e => setFormData({...formData, subdomain: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "")})}
                className="w-full bg-transparent border-none text-sm text-foreground focus:outline-none font-mono"
              />
              <span className="text-xs text-muted font-mono shrink-0">.{getRootDomain()}</span>
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3.5 mt-2 gradient-primary hover:gradient-primary-hover text-white rounded-xl font-black text-base shadow-lg shadow-primary-600/30 hover:scale-[1.01] active:scale-95 transition-all"
          >
            متابعة إلى حساب جوجل
          </button>

          <button
            type="button"
            onClick={() => { setGoogleStep("idle"); setError(""); }}
            className="w-full py-2.5 text-muted hover:text-foreground text-xs font-bold transition-colors"
          >
            ← رجوع
          </button>
        </form>
      </AuthShell>
    );
  }


  return (
    <AuthShell
      title={mode === "LOGIN" ? "تسجيل الدخول" : "إنشاء حساب جديد"}
      subtitle={
        !isTenantDomain && mode === "REGISTER"
          ? "ابدأ رحلتك كصانع محتوى وأنشئ أكاديميتك الخاصة"
          : !isTenantDomain && mode === "LOGIN"
            ? "سجّل دخولك وسيتم توجيهك لأكاديميتك مباشرة"
            : "مرحباً بك في منصة رِواق التعليمية"
      }
    >
{error && (
          <div className="mb-5 p-4 bg-danger-50 dark:bg-danger-500/10 border border-danger-200 dark:border-danger-500/20 rounded-xl text-danger-600 dark:text-danger-400 font-bold text-xs text-center animate-in fade-in">
            {error}
          </div>
        )}

      {/* Google Sign-In — teachers on root domain, students on academy subdomains */}
      {GOOGLE_CLIENT_ID && (
        <>
          <button
            type="button"
            onClick={triggerGoogleSignIn}
            className="w-full flex items-center justify-center gap-3 py-3.5 bg-white dark:bg-surface-hover/80 border border-zinc-200 dark:border-border-ui rounded-xl font-bold text-sm text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-surface-hover hover:border-primary-300 dark:hover:border-primary-500/40 active:scale-[0.98] transition-all shadow-sm cursor-pointer"
          >
            <GoogleIcon />
            {mode === "LOGIN" ? "تسجيل الدخول بجوجل" : "التسجيل بحساب جوجل"}
          </button>

          <div className="flex items-center gap-4 my-5">
            <div className="flex-1 h-px bg-border-ui"></div>
            <span className="text-xs font-bold text-muted">أو</span>
            <div className="flex-1 h-px bg-border-ui"></div>
          </div>
        </>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === "REGISTER" && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-muted dark:text-zinc-300 ms-1">الاسم الأول *</label>
                <input
                  type="text"
                  required
                  value={formData.firstName}
                  onChange={e => setFormData({...formData, firstName: e.target.value})}
                  className="field-input"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-muted dark:text-zinc-300 ms-1">الاسم الأخير *</label>
                <input
                  type="text"
                  required
                  value={formData.lastName}
                  onChange={e => setFormData({...formData, lastName: e.target.value})}
                  className="field-input"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-muted dark:text-zinc-300 ms-1">رقم الهاتف / الواتساب *</label>
                <input
                  type="tel"
                  required
                  value={formData.phone}
                  onChange={e => setFormData({...formData, phone: e.target.value})}
                  className="field-input font-sans"
                  dir="ltr"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-muted dark:text-zinc-300 ms-1">البريد الإلكتروني *</label>
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={e => setFormData({...formData, email: e.target.value})}
                  className="field-input font-sans"
                  dir="ltr"
                />
              </div>
            </div>
          </>
        )}

        {mode === "REGISTER" && !isTenantDomain && (
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-muted dark:text-zinc-300 ms-1">كلمة المرور *</label>
              <input
                type="password"
                required
                value={formData.password}
                onChange={e => setFormData({...formData, password: e.target.value})}
                className="field-input font-sans"
                dir="ltr"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-muted dark:text-zinc-300 ms-1">اسم الأكاديمية *</label>
              <input
                type="text"
                required
                value={formData.academyName}
                onChange={e => {
                  const name = e.target.value;
                  const autoSlug = name.toLowerCase().trim().replace(/[\s_]+/g, "-").replace(/[^a-z0-9-]/g, "").replace(/-+/g, "-");
                  setFormData(prev => ({
                    ...prev,
                    academyName: name,
                    subdomain: prev.subdomain === "" || prev.subdomain === autoSlug.slice(0, -1) ? autoSlug : prev.subdomain
                  }));
                }}
                className="field-input"
              />
            </div>
          </div>
        )}

        {mode === "REGISTER" && isTenantDomain && (
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-muted dark:text-zinc-300 ms-1">كلمة المرور *</label>
            <input
              type="password"
              required
              value={formData.password}
              onChange={e => setFormData({...formData, password: e.target.value})}
              className="field-input font-sans"
              dir="ltr"
            />
          </div>
        )}

        {!isTenantDomain && mode === "REGISTER" && (
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-muted dark:text-zinc-300 ms-1">رابط الأكاديمية (Subdomain) *</label>
            <div className="field-input flex items-center gap-1" dir="ltr">
              <input
                type="text"
                required
                value={formData.subdomain}
                onChange={e => setFormData({...formData, subdomain: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "")})}
                className="w-full bg-transparent border-none text-sm text-foreground focus:outline-none font-mono"
              />
              <span className="text-xs text-muted dark:text-zinc-400 font-mono shrink-0">.{getRootDomain()}</span>
            </div>
          </div>
        )}

        {mode === "LOGIN" && (
          <>
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-muted dark:text-zinc-300 ms-1">البريد الإلكتروني *</label>
              <input
                type="email"
                required
                value={formData.email}
                onChange={e => setFormData({...formData, email: e.target.value})}
                className="field-input font-sans"
                dir="ltr"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-muted dark:text-zinc-300 ms-1">كلمة المرور *</label>
              <input
                type="password"
                required
                value={formData.password}
                onChange={e => setFormData({...formData, password: e.target.value})}
                className="field-input font-sans"
                dir="ltr"
              />
            </div>
          </>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3.5 mt-1 gradient-primary hover:gradient-primary-hover text-white rounded-xl font-black text-sm shadow-lg shadow-primary-600/30 hover:scale-[1.01] active:scale-95 transition-all disabled:opacity-50"
        >
          {loading
            ? "جاري المعالجة..."
            : mode === "LOGIN"
              ? "تسجيل الدخول"
              : isTenantDomain
                ? "إنشاء حساب طالب"
                : "إنشاء الأكاديمية والحساب"}
        </button>

        {mode === "LOGIN" && (
          <div className="text-center">
            <Link href="/forgot-password" className="text-xs font-bold text-muted hover:text-primary-600 dark:hover:text-primary-400 transition-colors">
              نسيت كلمة المرور؟
            </Link>
          </div>
        )}
      </form>

      <div className="mt-7 text-center text-muted dark:text-zinc-400 font-bold text-xs pt-5 border-t border-border-ui dark:border-border-ui/80">
        {mode === "LOGIN" ? (
          <p>ليس لديك حساب؟ <Link href="/register" className="text-primary-600 dark:text-primary-400 hover:text-primary-500 dark:hover:text-primary-300 font-black underline ms-1">سجل الآن </Link></p>
        ) : (
          <p>لديك حساب بالفعل؟ <Link href="/login" className="text-primary-600 dark:text-primary-400 hover:text-primary-500 dark:hover:text-primary-300 font-black underline ms-1">تسجيل الدخول</Link></p>
        )}
      </div>
    </AuthShell>
  );
}

export default function AuthForm({ mode, isTenantDomain }: { mode: AuthMode, isTenantDomain: boolean }) {
  return <AuthFormInner mode={mode} isTenantDomain={isTenantDomain} />;
}