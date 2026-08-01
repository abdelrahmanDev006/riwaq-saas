"use client";

import { useState, Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import api from "@/lib/api";
import { validateRegisterForm, validateLoginForm } from "@/lib/validation";

type AuthMode = "LOGIN" | "REGISTER";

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

  const persistSession = (role: string, firstName?: string, token?: string, refreshToken?: string) => {
    if (token) {
      localStorage.setItem("riwaq_token", token);
    }
    if (refreshToken) {
      localStorage.setItem("riwaq_refresh_token", refreshToken);
    }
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
        persistSession(res.data.role, res.data.firstName, res.data.token, res.data.refreshToken);

        const dashboardPath = `/dashboard?handoffToken=${res.data.token}&handoffRefresh=${res.data.refreshToken}&handoffRole=${res.data.role}&handoffName=${encodeURIComponent(res.data.firstName || "")}`;
	        if (!isTenantDomain) {
	           window.location.href = tenantUrl(formData.subdomain, dashboardPath);
	        } else {
	           window.location.href = "/";
	        }
	      } else {
        const res = await api.post("/auth/login", {
          email: formData.email,
	          password: formData.password
	        });
        persistSession(res.data.role, res.data.firstName, res.data.token, res.data.refreshToken);

        if (!isTenantDomain) {
          // Root domain: teacher logged in → redirect to their academy dashboard
          if (res.data.subdomain) {
            const dashboardPath = `/dashboard?handoffToken=${res.data.token}&handoffRefresh=${res.data.refreshToken}&handoffRole=${res.data.role}&handoffName=${encodeURIComponent(res.data.firstName || "")}`;
            window.location.href = tenantUrl(res.data.subdomain, dashboardPath);
          } else {
            window.location.href = "/";
          }
        } else {
          // Tenant subdomain: redirect based on role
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


  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6 relative overflow-hidden text-foreground" dir="rtl">
      {/* Subtle Background Mesh Glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-primary-500/10 rounded-full blur-[160px] pointer-events-none"></div>

      <div className="w-full max-w-md bg-surface border border-border-ui rounded-[2.5rem] p-8 md:p-10 shadow-2xl relative z-10">
        {/* Brand Logo Header */}
        <div className="flex flex-col items-center justify-center gap-2 mb-8">
          <Link href="/" className="flex items-center gap-2.5 group mb-2">
            <div className="relative w-12 h-12 rounded-2xl overflow-hidden border border-primary-500/30 group-hover:border-primary-600 transition-colors shadow-md shadow-primary-500/10">
              <Image src="/logo.jpg" alt="رِواق" fill className="object-cover" />
            </div>
          </Link>
          <h1 className="text-3xl font-black text-foreground tracking-tight text-center">
            {mode === "LOGIN" ? "تسجيل الدخول" : "إنشاء حساب جديد"}
          </h1>
          <p className="text-muted font-medium text-xs text-center">
            {!isTenantDomain && mode === "REGISTER"
              ? "ابدأ رحلتك كصانع محتوى وأنشئ أكاديميتك الخاصة"
              : !isTenantDomain && mode === "LOGIN"
              ? "سجّل دخولك كمعلم وسيتم توجيهك لأكاديميتك مباشرة"
              : "مرحباً بك في منصة رِواق التعليمية"}
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-600 font-bold text-xs text-center animate-in fade-in">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {mode === "REGISTER" && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-muted ms-1">الاسم الأول *</label>
                  <input
                    type="text"
                    required
                    value={formData.firstName}
                    onChange={e => setFormData({...formData, firstName: e.target.value})}
                    className="w-full bg-surface-hover border border-border-ui rounded-xl px-4 py-3 text-sm text-foreground focus:outline-none focus:border-primary-600 focus:bg-surface transition-colors placeholder:text-muted"
                    placeholder="أحمد"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-muted ms-1">الاسم الأخير *</label>
                  <input
                    type="text"
                    required
                    value={formData.lastName}
                    onChange={e => setFormData({...formData, lastName: e.target.value})}
                    className="w-full bg-surface-hover border border-border-ui rounded-xl px-4 py-3 text-sm text-foreground focus:outline-none focus:border-primary-600 focus:bg-surface transition-colors placeholder:text-muted"
                    placeholder="محمد"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-muted ms-1">رقم الهاتف / الواتساب *</label>
                <input
                  type="tel"
                  required
                  value={formData.phone}
                  onChange={e => setFormData({...formData, phone: e.target.value})}
                  className="w-full bg-surface-hover border border-border-ui rounded-xl px-4 py-3 text-sm text-foreground focus:outline-none focus:border-primary-600 focus:bg-surface transition-colors placeholder:text-muted font-sans"
                  placeholder="01012345678"
                  dir="ltr"
                />
              </div>
            </>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-muted ms-1">البريد الإلكتروني *</label>
            <input
              type="email"
              required
              value={formData.email}
              onChange={e => setFormData({...formData, email: e.target.value})}
              className="w-full bg-surface-hover border border-border-ui rounded-xl px-4 py-3 text-sm text-foreground focus:outline-none focus:border-primary-600 focus:bg-surface transition-colors placeholder:text-muted font-sans"
              placeholder="example@riwaq.com"
              dir="ltr"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-muted ms-1">كلمة المرور *</label>
            <input
              type="password"
              required
              value={formData.password}
              onChange={e => setFormData({...formData, password: e.target.value})}
              className="w-full bg-surface-hover border border-border-ui rounded-xl px-4 py-3 text-sm text-foreground focus:outline-none focus:border-primary-600 focus:bg-surface transition-colors placeholder:text-muted font-sans"
              placeholder="••••••••"
              dir="ltr"
            />
          </div>

          {!isTenantDomain && mode === "REGISTER" && (
            <>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-muted ms-1">اسم الأكاديمية *</label>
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
                  className="w-full bg-surface-hover border border-border-ui rounded-xl px-4 py-3 text-sm text-foreground focus:outline-none focus:border-primary-600 focus:bg-surface transition-colors placeholder:text-muted"
                  placeholder="مثال: أكاديمية التفوق"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-muted ms-1">رابط الأكاديمية (Subdomain) *</label>
                <div className="relative flex items-center bg-surface-hover border border-border-ui rounded-xl px-4 py-3" dir="ltr">
                  <input
                    type="text"
                    required
                    value={formData.subdomain}
                    onChange={e => setFormData({...formData, subdomain: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "")})}
                    className="w-full bg-transparent border-none text-sm text-foreground focus:outline-none font-mono"
                    placeholder="my-academy"
                  />
                  <span className="text-xs text-muted font-mono shrink-0">.{process.env.NEXT_PUBLIC_ROOT_DOMAIN || 'localhost'}</span>
                </div>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-4 mt-2 bg-gradient-to-r from-primary-600 to-primary-500 hover:from-primary-700 hover:to-primary-600 text-white rounded-xl font-black text-base shadow-lg shadow-primary-600/20 hover:scale-[1.01] active:scale-95 transition-all disabled:opacity-50"
          >
            {loading ? "جاري المعالجة..." : mode === "LOGIN" ? "تسجيل الدخول" : "إنشاء الأكاديمية والحساب"}
          </button>
        </form>

        <div className="mt-8 text-center text-muted font-bold text-xs pt-4 border-t border-border-ui">
          {mode === "LOGIN" ? (
            <p>ليس لديك حساب؟ <Link href="/register" className="text-primary-600 hover:text-primary-500 font-black underline ms-1">سجل الآن 🚀</Link></p>
          ) : (
            <p>لديك حساب بالفعل؟ <Link href="/login" className="text-primary-600 hover:text-primary-500 font-black underline ms-1">تسجيل الدخول</Link></p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AuthForm({ mode, isTenantDomain }: { mode: AuthMode, isTenantDomain: boolean }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background flex items-center justify-center text-muted font-bold text-sm">جاري التحميل...</div>}>
      <AuthFormInner mode={mode} isTenantDomain={isTenantDomain} />
    </Suspense>
  );
}
