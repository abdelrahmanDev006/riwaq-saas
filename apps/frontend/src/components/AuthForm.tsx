"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import api from "@/lib/api";

type AuthMode = "LOGIN" | "REGISTER";

function AuthFormInner({ mode, isTenantDomain }: { mode: AuthMode, isTenantDomain: boolean }) {

  const searchParams = useSearchParams();
  const plan = searchParams.get("plan") || "PRO";
  
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    firstName: "",
    lastName: "",
    subdomain: ""
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      if (mode === "REGISTER") {
        const payload = {
          email: formData.email,
          password: formData.password,
          firstName: formData.firstName,
          lastName: formData.lastName,
          ...( !isTenantDomain && { subdomain: formData.subdomain, plan } )
        };
        const res = await api.post("/auth/register", payload);
        document.cookie = `riwaq_token=${res.data.token}; path=/; domain=localhost; max-age=604800`;
        
        if (!isTenantDomain) {
           // Teacher created a new academy, redirect them to their new dashboard
           window.location.href = `http://${formData.subdomain}.localhost:3000/dashboard`;
        } else {
           // Student registered on an academy, redirect to courses
           window.location.href = "/";
        }
      } else {
        const res = await api.post("/auth/login", {
          email: formData.email,
          password: formData.password
        });
        document.cookie = `riwaq_token=${res.data.token}; path=/; domain=localhost; max-age=604800`;
        
        if (!isTenantDomain) {
           // Admin logging in
           if (res.data.role === "SUPER_ADMIN") window.location.href = "/admin";
           else if (res.data.role === "TENANT_ADMIN" && res.data.subdomain) {
              window.location.href = `http://${res.data.subdomain}.localhost:3000/dashboard`;
           }
           else window.location.href = "/";
        } else {
           // Tenant user logging in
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
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-6 relative overflow-hidden text-slate-100" dir="rtl">
      {/* Background Glows */}
      <div className="absolute top-[-10%] start-[-10%] w-[500px] h-[500px] bg-indigo-600/20 rounded-full blur-[120px] pointer-events-none"></div>
      <div className="absolute bottom-[-10%] end-[-10%] w-[500px] h-[500px] bg-blue-600/20 rounded-full blur-[120px] pointer-events-none"></div>

      <div className="w-full max-w-md bg-white/5 backdrop-blur-3xl border border-white/10 rounded-[2.5rem] p-10 shadow-2xl relative z-10">
        <div className="text-center mb-10">
          <h1 className="text-4xl font-black text-white tracking-tight">
            {mode === "LOGIN" ? "تسجيل الدخول" : "إنشاء حساب جديد"}
          </h1>
          <p className="text-slate-400 font-bold mt-2">
            {!isTenantDomain && mode === "REGISTER" 
              ? "ابدأ رحلتك كصانع محتوى وأنشئ أكاديميتك الخاصة" 
              : "مرحباً بك في منصة رواق التعليمية"}
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-400 font-bold text-sm text-center">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {mode === "REGISTER" && (
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-400 ms-1">الاسم الأول</label>
                <input 
                  type="text" 
                  required
                  value={formData.firstName}
                  onChange={e => setFormData({...formData, firstName: e.target.value})}
                  className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-indigo-500 transition-colors placeholder:text-slate-600"
                  placeholder="أحمد"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-400 ms-1">الاسم الأخير</label>
                <input 
                  type="text" 
                  required
                  value={formData.lastName}
                  onChange={e => setFormData({...formData, lastName: e.target.value})}
                  className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-indigo-500 transition-colors placeholder:text-slate-600"
                  placeholder="محمد"
                />
              </div>
            </div>
          )}

          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-400 ms-1">البريد الإلكتروني</label>
            <input 
              type="email" 
              required
              value={formData.email}
              onChange={e => setFormData({...formData, email: e.target.value})}
              className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-indigo-500 transition-colors placeholder:text-slate-600"
              placeholder="example@riwaq.com"
              dir="ltr"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-400 ms-1">كلمة المرور</label>
            <input 
              type="password" 
              required
              value={formData.password}
              onChange={e => setFormData({...formData, password: e.target.value})}
              className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-indigo-500 transition-colors placeholder:text-slate-600"
              placeholder="••••••••"
              dir="ltr"
            />
          </div>

          {!isTenantDomain && mode === "REGISTER" && (
            <div className="space-y-2">
              <label className="text-sm font-bold text-slate-400 ms-1">رابط الأكاديمية (Subdomain)</label>
              <div className="relative flex items-center">
                <input 
                  type="text" 
                  required
                  value={formData.subdomain}
                  onChange={e => setFormData({...formData, subdomain: e.target.value})}
                  className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-indigo-500 transition-colors placeholder:text-slate-600"
                  placeholder="my-academy"
                  dir="ltr"
                />
                <span className="absolute end-4 text-slate-500 font-bold font-mono pointer-events-none" dir="ltr">.riwaq.com</span>
              </div>
            </div>
          )}

          <button 
            type="submit" 
            disabled={loading}
            className="w-full py-4 mt-4 bg-gradient-to-r from-indigo-500 to-blue-600 text-white rounded-xl font-black text-lg shadow-lg hover:shadow-indigo-500/25 hover:-translate-y-0.5 transition-all disabled:opacity-50"
          >
            {loading ? "جاري المعالجة..." : mode === "LOGIN" ? "تسجيل الدخول" : "إنشاء حساب"}
          </button>
        </form>

        <div className="mt-8 text-center text-slate-400 font-bold text-sm">
          {mode === "LOGIN" ? (
            <p>ليس لديك حساب؟ <a href="/register" className="text-indigo-400 hover:text-indigo-300">سجل الآن</a></p>
          ) : (
            <p>لديك حساب بالفعل؟ <a href="/login" className="text-indigo-400 hover:text-indigo-300">تسجيل الدخول</a></p>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AuthForm({ mode, isTenantDomain }: { mode: AuthMode, isTenantDomain: boolean }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-900 flex items-center justify-center text-white">جاري التحميل...</div>}>
      <AuthFormInner mode={mode} isTenantDomain={isTenantDomain} />
    </Suspense>
  );
}
