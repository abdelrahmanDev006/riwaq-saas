"use client";

import { useEffect } from "react";
import RiwaqLogo from "@/components/RiwaqLogo";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Critical Global Application Error:", error);
  }, [error]);

  return (
    <html lang="ar" dir="rtl">
      <body className="min-h-screen bg-slate-900 text-white flex items-center justify-center p-6 antialiased font-sans">
        <div className="max-w-md w-full bg-slate-800 border border-slate-700 rounded-2xl p-8 text-center space-y-6 shadow-xl">
          <div className="flex justify-center">
            <RiwaqLogo showText size="md" />
          </div>

          <div className="w-14 h-14 rounded-2xl bg-red-500/20 text-red-400 flex items-center justify-center mx-auto border border-red-500/30">
            <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-black">حدث خطأ عام بالنظام</h1>
            <p className="text-sm text-slate-400 leading-relaxed">
              نعتذر عن هذا الخلل التقني غير المتوقع. تم تسجيل المشكلة وسيعمل فريقنا على معالجتها.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
            <button
              onClick={() => reset()}
              className="w-full py-3 px-5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-black text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              إعادة المحاولة
            </button>
            <button
              onClick={() => {
                if (typeof window !== "undefined") window.location.reload();
              }}
              className="w-full py-3 px-5 rounded-xl border border-slate-700 bg-slate-700/50 hover:bg-slate-700 text-slate-200 font-bold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              تحديث الصفحة
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
