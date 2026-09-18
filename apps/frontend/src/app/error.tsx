"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";
import RiwaqLogo from "@/components/RiwaqLogo";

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
      <div className="max-w-md w-full bg-surface border border-border-ui rounded-2xl p-8 text-center space-y-6 shadow-xs">
        <div className="flex justify-center">
          <RiwaqLogo showText size="md" />
        </div>

        <div className="w-14 h-14 rounded-2xl bg-danger-50 dark:bg-danger-950/40 text-danger-600 dark:text-danger-400 flex items-center justify-center mx-auto border border-danger-500/20">
          <AlertTriangle className="w-7 h-7" />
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
            className="w-full py-3 px-5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-black text-sm transition-colors shadow-xs flex items-center justify-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            إعادة المحاولة
          </button>
          <Link
            href="/"
            className="w-full py-3 px-5 rounded-xl border border-border-ui bg-surface hover:bg-surface-hover text-foreground font-bold text-sm transition-colors flex items-center justify-center gap-2"
          >
            <Home className="w-4 h-4" />
            الرئيسية
          </Link>
        </div>
      </div>
    </div>
  );
}
