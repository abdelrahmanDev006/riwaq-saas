"use client";

import { useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import api from "@/lib/api";
import Link from "next/link";

function ResetForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token") || "";

  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setLoading(true);
    setError("");

    try {
      await api.post("/auth/reset-password", { token, password });
      setDone(true);
      setTimeout(() => router.push("/login"), 3000);
    } catch (err: any) {
      const msg = err.response?.data?.error || "";
      if (msg.includes("انتهت") || msg.includes("صلاحية") || msg.includes("expired") || msg.includes("منتهي")) {
        setError("️ انتهت صلاحية رابط إعادة التعيين (15 دقيقة). اطلب رابطاً جديداً.");
      } else {
        setError(msg || "حدث خطأ. تأكد من صحة الرابط.");
      }
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6 text-center">
        <div className="bg-surface border border-border-ui p-8 rounded-xl max-w-md space-y-4 shadow-sm">
          <p className="text-muted font-medium text-sm">رابط إعادة التعيين غير صالح أو منتهي الصلاحية.</p>
          <Link href="/login" className="text-primary-600 font-bold text-sm hover:underline inline-block min-h-[44px] py-2.5">العودة لتسجيل الدخول</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6 relative overflow-hidden text-foreground">
      <div className="w-full max-w-md bg-surface border border-border-ui rounded-xl p-6 md:p-8 shadow-sm relative z-10">
        <div className="text-center space-y-3 mb-6">
          <div className="w-12 h-12 rounded-xl bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center mx-auto mb-3 border border-primary-500/20">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/></svg>
          </div>
          <h1 className="text-xl font-bold text-foreground">تعيين كلمة مرور جديدة</h1>
        </div>

        {done ? (
          <div className="text-center space-y-4">
            <div className="bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-300 p-4 rounded-xl text-sm font-bold">
              تم تغيير كلمة المرور بنجاح!
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="bg-danger-50 dark:bg-danger-500/10 border border-danger-200 dark:border-danger-500/20 text-danger-600 dark:text-danger-400 p-3 rounded-xl text-xs font-bold text-center">{error}</div>
            )}
            <div>
              <label className="block text-xs font-bold text-muted mb-1.5">كلمة المرور الجديدة</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" required minLength={6} className="w-full bg-surface border border-border-ui rounded-xl px-4 py-2.5 text-sm text-foreground focus:outline-none focus:border-primary-600 transition-colors" dir="ltr" />
            </div>
            <button type="submit" disabled={loading} className="w-full py-3 bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-xl text-sm transition-colors min-h-[44px] disabled:opacity-50">
              {loading ? "جاري التغيير..." : "تعيين كلمة المرور الجديدة"}
            </button>
            <div className="text-center pt-2">
              <Link href="/login" className="text-xs text-muted font-bold hover:text-primary-600 dark:hover:text-primary-400 inline-block min-h-[44px] py-2.5">العودة لتسجيل الدخول</Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default function TenantResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background flex items-center justify-center text-muted font-bold text-sm">جاري التحميل...</div>}>
      <ResetForm />
    </Suspense>
  );
}