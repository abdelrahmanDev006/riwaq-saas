"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import api from "@/lib/api";
import AuthShell from "@/components/AuthShell";
import { validateRegisterForm, validateLoginForm } from "@/lib/validation";

type AuthMode = "LOGIN" | "REGISTER";

// --- Google Sign-In helpers ---

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: Record<string, unknown>) => void;
          prompt: () => void;
          renderButton: (el: HTMLElement, config: Record<string, unknown>) => void;
        };
      };
    };
  }
}

let gsiScriptLoaded = false;

function loadGoogleScript(): Promise<void> {
  if (gsiScriptLoaded && window.google?.accounts) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (document.querySelector('script[src="https://accounts.google.com/gsi/client"]')) {
      // Script tag exists, wait for it to load
      const check = setInterval(() => {
        if (window.google?.accounts) { clearInterval(check); gsiScriptLoaded = true; resolve(); }
      }, 100);
      setTimeout(() => { clearInterval(check); reject(new Error("Google script timeout")); }, 5000);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => { gsiScriptLoaded = true; resolve(); };
    script.onerror = () => reject(new Error("Failed to load Google Sign-In"));
    document.head.appendChild(script);
  });
}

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
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");

  // Google flow: after first call returns needsAcademy, we show academy fields
  const [googleStep, setGoogleStep] = useState<"idle" | "needs_academy">("idle");
  const [googleIdToken, setGoogleIdToken] = useState<string | null>(null);

  const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

  const persistSession = (role: string, firstName?: string) => {
    // Access token is set server-side as an httpOnly cookie; only non-sensitive
    // UI state is mirrored to localStorage.
    localStorage.setItem("riwaq_role", role);
    localStorage.setItem("riwaq_name", firstName || "");
  };

  const tenantUrl = (subdomain: string, path: string) => {
    if (typeof window === "undefined") return path;
    const protocol = window.location.protocol;
    const port = window.location.port ? `:${window.location.port}` : "";
    const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost";
    const isLocalHost = rootDomain.includes("localhost");
    const baseDomain = isLocalHost ? "localhost" : rootDomain;
    return `${protocol}//${subdomain}.${baseDomain}${port}${path}`;
  };

  const handoffPath = (handoffCode?: string) => {
    if (!handoffCode) return `/dashboard`;
    return `/dashboard?handoffCode=${handoffCode}`;
  };

  // Handle Google credential response
  const handleGoogleResponse = useCallback(async (idToken: string) => {
    setGoogleLoading(true);
    setError("");

    try {
      const res = await api.post("/auth/google", {
        idToken,
        subdomain: formData.subdomain || undefined,
        academyName: formData.academyName || undefined,
      });

      if (res.data.needsAcademy) {
        // New teacher — needs to provide academy name & subdomain
        setGoogleStep("needs_academy");
        setGoogleIdToken(idToken);
        setFormData(prev => ({
          ...prev,
          firstName: res.data.firstName || prev.firstName,
          lastName: res.data.lastName || prev.lastName,
          email: res.data.email || prev.email,
        }));
        setGoogleLoading(false);
        return;
      }

      // Successful login or registration
      persistSession(res.data.role, res.data.firstName);

      if (res.data.subdomain) {
        window.location.href = tenantUrl(res.data.subdomain, handoffPath(res.data.handoffCode));
      } else if (isTenantDomain) {
        if (res.data.role === "TENANT_ADMIN" || res.data.role === "INSTRUCTOR") {
          window.location.href = "/dashboard";
        } else {
          window.location.href = "/";
        }
      } else {
        window.location.href = "/";
      }
    } catch (err: any) {
      setError(err.response?.data?.error || "فشل تسجيل الدخول بجوجل. حاول مرة أخرى.");
    } finally {
      setGoogleLoading(false);
    }
  }, [formData.subdomain, formData.academyName, isTenantDomain]);

  // Complete Google registration with academy info
  const handleGoogleAcademySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!googleIdToken) return;

    if (!formData.subdomain) {
      setError("يرجى إدخال رابط الأكاديمية.");
      return;
    }

    await handleGoogleResponse(googleIdToken);
  };

  // Trigger Google Sign-In popup
  const triggerGoogleSignIn = async () => {
    if (!GOOGLE_CLIENT_ID) {
      setError("Google Sign-In is not configured.");
      return;
    }

    setGoogleLoading(true);
    setError("");

    try {
      await loadGoogleScript();

      window.google!.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: (response: { credential: string }) => {
          handleGoogleResponse(response.credential);
        },
        auto_select: false,
        cancel_on_tap_outside: true,
      });

      window.google!.accounts.id.prompt();
    } catch {
      setError("فشل تحميل خدمة جوجل. تأكد من اتصالك بالإنترنت.");
      setGoogleLoading(false);
    }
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
        persistSession(res.data.role, res.data.firstName);

        if (!isTenantDomain) {
           window.location.href = tenantUrl(formData.subdomain, handoffPath(res.data.handoffCode));
        } else {
           window.location.href = "/";
        }
      } else {
        const res = await api.post("/auth/login", {
          email: formData.email,
          password: formData.password
        });
        persistSession(res.data.role, res.data.firstName);

        if (!isTenantDomain) {
          if (res.data.subdomain) {
            window.location.href = tenantUrl(res.data.subdomain, handoffPath(res.data.handoffCode));
          } else {
            window.location.href = "/";
          }
        } else {
          if (res.data.role === "TENANT_ADMIN" || res.data.role === "INSTRUCTOR") {
            window.location.href = "/dashboard";
          } else {
            window.location.href = "/";
          }
        }
      }
    } catch (err: any) {
      setError(err.response?.data?.error || "حدث خطأ غير متوقع.");
    } finally {
      setLoading(false);
    }
  };


  // --- Google Academy Step UI ---
  if (googleStep === "needs_academy") {
    return (
      <AuthShell
        title="أنشئ أكاديميتك"
        subtitle={`مرحباً ${formData.firstName}! أكمل بيانات أكاديميتك للبدء`}
      >
        <div className="flex items-center justify-center gap-2 bg-success-50 dark:bg-success-500/10 border border-success-200 dark:border-success-500/20 rounded-xl px-4 py-2.5 mb-5">
          <GoogleIcon />
          <span className="text-sm font-bold text-success-700 dark:text-success-400">تم التحقق من حساب جوجل بنجاح ✓</span>
        </div>

        {error && (
          <div className="mb-5 p-4 bg-danger-50 dark:bg-danger-500/10 border border-danger-200 dark:border-danger-500/20 rounded-xl text-danger-600 dark:text-danger-400 font-bold text-xs text-center animate-in fade-in">
            {error}
          </div>
        )}

        <form onSubmit={handleGoogleAcademySubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-muted ms-1">اسم الأكاديمية *</label>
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
            <label className="block text-xs font-bold text-muted ms-1">رابط الأكاديمية (Subdomain) *</label>
            <div className="field-input flex items-center gap-1" dir="ltr">
              <input
                type="text"
                required
                value={formData.subdomain}
                onChange={e => setFormData({...formData, subdomain: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "")})}
                className="w-full bg-transparent border-none text-sm text-foreground focus:outline-none font-mono"
              />
              <span className="text-xs text-muted font-mono shrink-0">.{process.env.NEXT_PUBLIC_ROOT_DOMAIN || 'localhost'}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={googleLoading}
            className="w-full py-3.5 mt-2 gradient-primary hover:gradient-primary-hover text-white rounded-xl font-black text-base shadow-lg shadow-primary-600/30 hover:scale-[1.01] active:scale-95 transition-all disabled:opacity-50"
          >
            {googleLoading ? "جاري الإنشاء..." : "إنشاء الأكاديمية 🚀"}
          </button>

          <button
            type="button"
            onClick={() => { setGoogleStep("idle"); setGoogleIdToken(null); setError(""); }}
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

      {/* Google Sign-In — shown on root domain (for teachers) */}
      {!isTenantDomain && GOOGLE_CLIENT_ID && (
        <>
          <button
            type="button"
            onClick={triggerGoogleSignIn}
            disabled={googleLoading || loading}
            className="w-full flex items-center justify-center gap-3 py-3.5 bg-white dark:bg-foreground/30 border-2 border-zinc-200 dark:border-border-ui rounded-xl font-bold text-sm text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-foreground/40 hover:border-primary-300 dark:hover:border-primary-500/50 active:scale-[0.98] transition-all disabled:opacity-50 shadow-sm"
          >
            {googleLoading ? (
              <span className="inline-block w-5 h-5 border-2 border-zinc-300 border-t-primary-600 rounded-full animate-spin" />
            ) : (
              <GoogleIcon />
            )}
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
                <label className="block text-xs font-bold text-muted ms-1">الاسم الأول *</label>
                <input
                  type="text"
                  required
                  value={formData.firstName}
                  onChange={e => setFormData({...formData, firstName: e.target.value})}
                  className="field-input"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-muted ms-1">الاسم الأخير *</label>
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
                <label className="block text-xs font-bold text-muted ms-1">رقم الهاتف / الواتساب *</label>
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
                <label className="block text-xs font-bold text-muted ms-1">البريد الإلكتروني *</label>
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
              <label className="block text-xs font-bold text-muted ms-1">كلمة المرور *</label>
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
              <label className="block text-xs font-bold text-muted ms-1">اسم الأكاديمية *</label>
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
            <label className="block text-xs font-bold text-muted ms-1">كلمة المرور *</label>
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
            <label className="block text-xs font-bold text-muted ms-1">رابط الأكاديمية (Subdomain) *</label>
            <div className="field-input flex items-center gap-1" dir="ltr">
              <input
                type="text"
                required
                value={formData.subdomain}
                onChange={e => setFormData({...formData, subdomain: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "")})}
                className="w-full bg-transparent border-none text-sm text-foreground focus:outline-none font-mono"
              />
              <span className="text-xs text-muted font-mono shrink-0">.{process.env.NEXT_PUBLIC_ROOT_DOMAIN || 'localhost'}</span>
            </div>
          </div>
        )}

        {mode === "LOGIN" && (
          <>
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-muted ms-1">البريد الإلكتروني *</label>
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
              <label className="block text-xs font-bold text-muted ms-1">كلمة المرور *</label>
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

      <div className="mt-7 text-center text-muted font-bold text-xs pt-5 border-t border-border-ui">
        {mode === "LOGIN" ? (
          <p>ليس لديك حساب؟ <Link href="/register" className="text-primary-600 hover:text-primary-500 font-black underline ms-1">سجل الآن 🚀</Link></p>
        ) : (
          <p>لديك حساب بالفعل؟ <Link href="/login" className="text-primary-600 hover:text-primary-500 font-black underline ms-1">تسجيل الدخول</Link></p>
        )}
      </div>
    </AuthShell>
  );
}

export default function AuthForm({ mode, isTenantDomain }: { mode: AuthMode, isTenantDomain: boolean }) {
  return <AuthFormInner mode={mode} isTenantDomain={isTenantDomain} />;
}