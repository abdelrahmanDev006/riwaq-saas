"use client";

import { useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import api from "@/lib/api";
import Link from "next/link";
import AuthShell from "@/components/AuthShell";
import { KeyRound, ShieldCheck } from "lucide-react";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token") || "";

  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      setError("رابط إعادة التعيين غير صالح.");
      return;
    }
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
        setError(msg || "حدث خطأ. تأكد من صحة الرابط وصلاحيته.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="تعيين كلمة مرور جديدة"
      subtitle="أدخل كلمة المرور الجديدة لحسابك."
    >
      {done ? (
        <div className="text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-success-50 dark:bg-success-950/40 text-success-600 dark:text-success-400 border border-success-500/20 flex items-center justify-center">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <div className="bg-success-50 dark:bg-success-950/30 border border-success-500/20 text-success-700 dark:text-success-300 p-5 rounded-2xl text-sm font-bold">
            تم تغيير كلمة المرور بنجاح! سيتم توجيهك لتسجيل الدخول...
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="bg-danger-50 dark:bg-danger-950/30 border border-danger-500/20 text-danger-700 dark:text-danger-300 p-4 rounded-xl text-xs font-bold text-center">
              {error}
            </div>
          )}

          {!token && !done && (
            <div className="bg-warning-50 dark:bg-warning-950/30 border border-warning-500/20 text-warning-700 dark:text-warning-300 p-4 rounded-xl text-xs font-bold text-center">
              رابط إعادة التعيين غير موجود. تأكد من فتح الرابط الكامل من البريد الإلكتروني.
            </div>
          )}

          <div>
            <label htmlFor="new-password" className="block text-xs font-bold text-muted dark:text-zinc-300 mb-1.5">كلمة المرور الجديدة</label>
            <input
              id="new-password"
              name="password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              minLength={6}
              className="field-input font-sans"
              dir="ltr"
            />
          </div>

          <button
            type="submit"
            disabled={loading || !token}
            className="w-full py-3.5 bg-primary-600 hover:bg-primary-700 text-white font-black rounded-xl text-sm transition-colors shadow-xs disabled:opacity-50"
          >
            {loading ? "جاري التغيير..." : "تعيين كلمة المرور الجديدة"}
          </button>

          <div className="text-center pt-1">
            <Link href="/login" className="inline-flex items-center gap-1.5 text-sm text-muted font-bold hover:text-primary-600 dark:hover:text-primary-400 transition-colors">
              <KeyRound className="w-4 h-4" />
              العودة لتسجيل الدخول
            </Link>
          </div>
        </form>
      )}
    </AuthShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background flex items-center justify-center text-muted font-bold text-sm">جاري التحميل...</div>}>
      <ResetPasswordForm />
    </Suspense>
  );
}