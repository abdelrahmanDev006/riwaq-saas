"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";

export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unhandled Application Error:", error);
  }, [error]);

  return (
    <div dir="rtl" className="min-h-screen bg-background flex items-center justify-center p-6 text-foreground">
      <div className="max-w-md w-full bg-surface border border-border-ui rounded-[2.5rem] p-8 md:p-10 shadow-2xl text-center space-y-6 relative overflow-hidden">
        <div className="w-16 h-16 rounded-3xl bg-danger-500/10 text-danger-500 flex items-center justify-center mx-auto border border-danger-500/20 shadow-inner">
          <AlertTriangle className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-black tracking-tight">حدث خطأ غير متوقع</h1>
          <p className="text-sm text-muted leading-relaxed font-medium">
            نعتذر عن هذا الخلل المؤقت. تم تسجيل الخطأ وسيعمل فريقنا على معالجته في أقرب وقت.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
          <button
            onClick={() => reset()}
            className="w-full py-3 px-5 rounded-xl bg-primary-600 hover:bg-primary-500 text-white font-black text-sm transition-all shadow-lg shadow-primary-500/20 flex items-center justify-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            إعادة المحاولة
          </button>
          <Link
            href="/"
            className="w-full py-3 px-5 rounded-xl border border-border-ui bg-surface hover:bg-surface-hover text-foreground font-bold text-sm transition-all flex items-center justify-center gap-2"
          >
            <Home className="w-4 h-4" />
            الرئيسية
          </Link>
        </div>
      </div>
    </div>
  );
}
