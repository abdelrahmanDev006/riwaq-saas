"use client";

import { useState } from "react";
import api from "@/lib/api";
import Link from "next/link";
import AuthShell from "@/components/AuthShell";
import { KeyRound, MailCheck } from "lucide-react";

export function ForgotPasswordForm({ tenantSubdomain = "" }: { tenantSubdomain?: string }) {
  const [email, setEmail] = useState("");
  const [subdomain, setSubdomain] = useState(tenantSubdomain);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      await api.post("/auth/forgot-password", { email }, {
        headers: subdomain ? { "x-tenant-subdomain": subdomain } : {},
      });
      setSent(true);
    } catch (err: any) {
      setError(err.response?.data?.error || "حدث خطأ. حاول مرة أخرى.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="نسيت كلمة المرور؟"
      subtitle="أدخل بريدك الإلكتروني وسنرسل لك رابطاً لإعادة التعيين."
    >
      {sent ? (
        <div className="text-center space-y-6">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-success-50 dark:bg-success-950/40 text-success-600 dark:text-success-400 border border-success-500/20 flex items-center justify-center">
            <MailCheck className="w-7 h-7" />
          </div>
          <div className="bg-success-50 dark:bg-success-950/30 border border-success-500/20 text-success-700 dark:text-success-300 p-5 rounded-2xl text-sm font-bold">
            تم إرسال رابط إعادة التعيين إلى بريدك الإلكتروني. تحقق من صندوق الوارد.
          </div>
          <Link href="/login" className="inline-block text-primary-600 dark:text-primary-400 font-black text-sm hover:underline">
            العودة لتسجيل الدخول
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="bg-danger-50 dark:bg-danger-950/30 border border-danger-500/20 text-danger-700 dark:text-danger-300 p-4 rounded-xl text-xs font-bold text-center">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="forgot-email" className="block text-xs font-bold text-muted dark:text-zinc-300 mb-1.5">البريد الإلكتروني</label>
            <input
              id="forgot-email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@example.com"
              required
              className="field-input font-sans"
              dir="ltr"
            />
          </div>

          {!tenantSubdomain && (
            <div>
              <label htmlFor="forgot-subdomain" className="block text-xs font-bold text-muted dark:text-zinc-300 mb-1.5">نطاق الأكاديمية (للمعلمين والطلاب)</label>
              <input
                id="forgot-subdomain"
                name="subdomain"
                type="text"
                value={subdomain}
                onChange={(e) => setSubdomain(e.target.value)}
                placeholder="اتركه فارغاً إذا كنت مشرفاً عاماً"
                className="field-input"
                dir="ltr"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 bg-primary-600 hover:bg-primary-700 text-white font-black rounded-xl text-sm transition-colors shadow-xs disabled:opacity-50"
          >
            {loading ? "جاري الإرسال..." : "إرسال رابط إعادة التعيين"}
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

export default function Page() {
  return <ForgotPasswordForm />;
}