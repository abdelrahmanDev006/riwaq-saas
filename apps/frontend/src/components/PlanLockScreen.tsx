"use client";

import Link from "next/link";

interface PlanLockScreenProps {
  title: string;
  description?: string;
  planLabel?: string;
}

export default function PlanLockScreen({ title, description, planLabel }: PlanLockScreenProps) {
  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto font-sans">
      <div className="relative overflow-hidden bg-surface border border-border-ui rounded-2xl p-10 md:p-14 text-center shadow-sm">
        <span className="absolute top-0 inset-x-0 h-0.5 bg-warning-500/60"></span>
        <div className="relative z-10 flex flex-col items-center max-w-xl mx-auto space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-warning-50 dark:bg-warning-500/10 text-warning-600 dark:text-warning-400 border border-warning-500/20 flex items-center justify-center">
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl md:text-3xl font-black text-foreground tracking-tight">{title}</h1>
            {description && <p className="text-sm font-bold text-muted leading-relaxed">{description}</p>}
          </div>
          {planLabel && (
            <span className="text-[11px] font-black bg-warning-50 dark:bg-warning-500/10 text-warning-600 dark:text-warning-400 border border-warning-500/20 px-4 py-1.5 rounded-full">
              متاحة في باقة {planLabel} وما فوق
            </span>
          )}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/dashboard/subscription"
              className="px-8 py-3.5 bg-primary-600 hover:bg-primary-700 text-white font-black rounded-xl text-sm shadow-md shadow-primary-600/25 transition-all"
            >
              ترقية الباقة الآن
            </Link>
            <Link
              href="/dashboard"
              className="px-6 py-3.5 bg-surface-hover text-muted hover:text-foreground font-bold rounded-xl text-sm transition-colors border border-border-ui"
            >
              العودة للوحة التحكم
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}