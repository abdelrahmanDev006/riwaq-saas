"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Loader2,
  Sparkles,
  Wallet,
  BookOpen,
  Video,
  Rocket,
  Settings,
  X,
  Share2,
} from "lucide-react";
import api from "../lib/api";
import { getTenantUrl } from "../lib/tenantUrl";
import {
  loadTeacherOnboarding,
  onboardingSteps,
  type OnboardingData,
} from "../lib/teacherOnboarding";

const stepIcons: Record<string, typeof Sparkles> = {
  profile: Settings,
  payment: Wallet,
  course: BookOpen,
  lesson: Video,
  publish: Rocket,
};

export function TeacherOnboardingCard({
  data,
  frozen,
  previewUrl,
  onDismiss,
}: {
  data: OnboardingData;
  frozen: boolean;
  previewUrl: string;
  onDismiss: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const steps = onboardingSteps(data);
  const applicableSteps = steps.filter((step) => !step.optional || step.complete);
  const completed = steps.filter((step) => step.complete).length;
  const total = applicableSteps.length;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  const next =
    steps.find((step) => !step.complete && !step.optional) ||
    steps.find((step) => !step.complete);

  const handleCopyLink = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(previewUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <section
      aria-labelledby="teacher-onboarding-title"
      className="relative overflow-hidden rounded-2xl border border-border-ui bg-surface shadow-2xs mb-5 transition-all"
    >
      {/* Top Header & Progress in a single compact row */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5 sm:py-3.5 bg-surface-hover/30 border-b border-border-ui/70">
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="w-7 h-7 rounded-lg bg-primary-50 dark:bg-primary-950/60 text-primary-600 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <h2
            id="teacher-onboarding-title"
            className="text-xs sm:text-sm font-black text-foreground"
          >
            جهّز أكاديميتك لاستقبال أول طالب
          </h2>
          <span className="text-[11px] font-bold text-muted font-mono bg-surface px-2 py-0.5 rounded-full border border-border-ui">
            {completed} من {total}
          </span>
          <div className="flex items-center gap-2 ms-1">
            <div
              role="progressbar"
              aria-label="نسبة جاهزية الأكاديمية"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
              className="h-2 w-20 sm:w-28 overflow-hidden rounded-full bg-surface-hover border border-border-ui/60"
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-primary-600 to-emerald-500 transition-all duration-500"
                style={{ width: `${percent}%` }}
              />
            </div>
            <span className="font-mono text-primary-600 text-xs font-black">
              {percent}%
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-border-ui bg-surface hover:bg-surface-hover text-xs font-bold text-foreground transition-colors shadow-2xs"
            title="نسخ رابط أكاديميتك"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-emerald-600 text-[11px]">تم النسخ!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-muted" />
                <span className="text-[11px]">نسخ الرابط</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onDismiss}
            aria-label="متابعة خطوات البداية لاحقًا"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold text-muted hover:text-foreground hover:bg-surface-hover transition-colors"
          >
            <span className="text-[11px]">لاحقًا</span>
            <ChevronUp className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Horizontal Steps Cards (Compact Grid) */}
      <div className="p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 bg-surface">
        {steps.map((step) => {
          const Icon = stepIcons[step.id] || Sparkles;
          const isNext = step.id === next?.id;
          const isComplete = step.complete;

          return (
            <Link
              key={step.id}
              href={step.href}
              className={`group p-2.5 rounded-xl border transition-all flex items-center gap-2.5 ${
                isNext
                  ? "bg-primary-50/50 dark:bg-primary-950/20 border-primary-300 dark:border-primary-800 shadow-2xs"
                  : isComplete
                  ? "bg-surface border-border-ui/80 hover:bg-surface-hover/60"
                  : "bg-surface/50 border-border-ui/60 opacity-80 hover:opacity-100"
              }`}
            >
              {/* Step Icon */}
              <div
                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-all ${
                  isComplete
                    ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800"
                    : isNext
                    ? "bg-primary-600 text-white shadow-xs"
                    : "bg-surface-hover text-muted border border-border-ui"
                }`}
              >
                {isComplete ? (
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                ) : (
                  <Icon className="w-3.5 h-3.5" />
                )}
              </div>

              {/* Step Info */}
              <div className="min-w-0 flex-1">
                <p
                  className={`text-xs font-bold leading-snug line-clamp-2 ${
                    isComplete
                      ? "text-muted font-bold"
                      : isNext
                      ? "text-primary-700 dark:text-primary-300 font-black"
                      : "text-foreground"
                  }`}
                  title={step.title}
                >
                  {step.title}
                </p>
                <div className="flex items-center gap-1 mt-0.5">
                  {isComplete ? (
                    <span className="text-[10px] font-bold text-emerald-600 flex items-center gap-0.5">
                      مكتملة
                    </span>
                  ) : isNext ? (
                    <span className="text-[10px] font-black text-primary-600 flex items-center gap-0.5">
                      {step.action}
                      <ArrowLeft className="w-2.5 h-2.5 rtl:rotate-0" />
                    </span>
                  ) : (
                    <span className="text-[10px] text-muted truncate">
                      {step.optional ? "اختيارية" : "قادمة"}
                    </span>
                  )}
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Slim Action Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 px-4 py-2.5 sm:px-5 bg-surface-hover/20 border-t border-border-ui/60 text-xs">
        <div className="flex items-center gap-2 text-muted truncate">
          {frozen ? (
            <span className="text-amber-600 dark:text-amber-400 font-bold">
              تجهيز المحتوى والنشر يتطلب اشتراكاً سارياً.
            </span>
          ) : (
            <>
              <span className="text-[11px] hidden sm:inline">الخطوة القادمة:</span>
              <strong className="text-foreground text-xs font-bold truncate">
                {next?.title ?? "معاينة الأكاديمية ومشاركتها"}
              </strong>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
          <a
            href={previewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 py-1.5 px-3 rounded-lg border border-border-ui bg-surface hover:bg-surface-hover text-[11px] font-bold text-foreground transition-colors shadow-2xs"
          >
            <span>عاين أكاديميتك</span>
            <ExternalLink className="w-3 h-3 text-muted" />
          </a>

          <Link
            href={frozen ? "/dashboard/subscription" : next?.href ?? "/dashboard/courses"}
            className="inline-flex items-center gap-1 py-1.5 px-3.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-[11px] font-black shadow-xs transition-colors"
          >
            <span>{frozen ? "جدّد الاشتراك للمتابعة" : next?.action ?? "متابعة"}</span>
            <ArrowLeft className="w-3 h-3 rtl:rotate-0" />
          </Link>
        </div>
      </div>
    </section>
  );
}

export default function TeacherOnboarding({
  tenant,
  role,
  frozen,
}: {
  tenant: string;
  role: string;
  frozen: boolean;
}) {
  const [data, setData] = useState<OnboardingData | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [dismissed, setDismissed] = useState(false);
  const [started, setStarted] = useState(false);
  const [copiedSuccess, setCopiedSuccess] = useState(false);

  useEffect(() => {
    if (role !== "TENANT_ADMIN" || !tenant) return;
    let active = true;
    setData(null);
    setError(false);
    setDismissed(false);
    setStarted(false);

    loadTeacherOnboarding((path) => api.get(path))
      .then((result) => {
        if (!active) return;
        if (result.tenant.subdomain !== tenant) {
          throw new Error("Academy context changed");
        }
        const key = `riwaq_onboarding:${tenant}:${result.user.id}`;
        try {
          setDismissed(localStorage.getItem(`${key}:dismissed`) === "1");
          setStarted(localStorage.getItem(`${key}:started`) === "1");
          if (!result.publishedCourses) {
            localStorage.setItem(`${key}:started`, "1");
          }
        } catch {
          // LocalStorage optional fallback
        }
        setData(result);
      })
      .catch(() => {
        if (active) setError(true);
      });

    return () => {
      active = false;
    };
  }, [tenant, role, retry]);

  if (role !== "TENANT_ADMIN" || !tenant) return null;

  if (error) {
    return (
      <div
        role="status"
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-ui bg-surface p-4 mb-6 shadow-2xs"
      >
        <p className="text-xs sm:text-sm text-muted">
          تعذر تحميل خطوات البداية مؤقتاً. بيانات أكاديميتك محفوظة بأمان.
        </p>
        <button
          type="button"
          onClick={() => setRetry((v) => v + 1)}
          className="text-xs sm:text-sm font-bold text-primary-600 dark:text-primary-400 hover:underline"
        >
          إعادة المحاولة
        </button>
      </div>
    );
  }

  if (!data) {
    return (
      <div
        role="status"
        className="flex items-center gap-2.5 rounded-2xl border border-border-ui bg-surface p-4 mb-6 text-xs sm:text-sm text-muted shadow-2xs"
      >
        <Loader2 className="w-4 h-4 animate-spin text-primary-600" />
        <span>جاري مراجعة خطوات تجهيز الأكاديمية…</span>
      </div>
    );
  }

  if (data.tenant.subdomain !== tenant) return null;

  const key = `riwaq_onboarding:${tenant}:${data.user.id}`;
  const dismiss = (value: boolean) => {
    setDismissed(value);
    try {
      localStorage.setItem(`${key}:dismissed`, value ? "1" : "0");
    } catch {
      // LocalStorage optional
    }
  };

  const academyUrl = getTenantUrl(tenant);

  const handleCopyLink = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(academyUrl);
      setCopiedSuccess(true);
      setTimeout(() => setCopiedSuccess(false), 2500);
    }
  };

  // If first course is published: celebrate and provide quick share actions
  if (data.publishedCourses > 0) {
    if (!started || dismissed) return null;

    return (
      <section className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-3xl border-2 border-emerald-300 dark:border-emerald-800/80 bg-emerald-50/70 dark:bg-emerald-950/40 p-5 sm:p-6 mb-6 shadow-md shadow-emerald-600/5 animate-in fade-in duration-300">
        <div className="space-y-1.5 text-center sm:text-start">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>مبروك! أكاديميتك منطلقة بنجاح 🎉</span>
          </div>
          <h2 className="text-base sm:text-lg font-black text-foreground">
            تم نشر دوراتك وأكاديميتك جاهزة الآن لاستقبال الطلاب
          </h2>
          <p className="text-xs text-muted font-medium">
            شارك رابط أكاديميتك مع طلابك عبر واتساب أو تليجرام لبدء التسجيل ومشاهدة المحاضرات.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 flex-wrap justify-center">
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-xs transition-colors"
          >
            {copiedSuccess ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>تم نسخ الرابط!</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5" />
                <span>مشاركة رابط الأكاديمية</span>
              </>
            )}
          </button>

          <a
            href={academyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-surface hover:bg-surface-hover text-xs font-bold text-foreground transition-colors shadow-2xs"
          >
            <span>زيارة الأكاديمية</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          <button
            type="button"
            onClick={() => dismiss(true)}
            aria-label="إخفاء التهنئة"
            className="p-2.5 rounded-xl text-muted hover:text-foreground hover:bg-surface-hover transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </section>
    );
  }

  // If collapsed/dismissed: show sleek compact resume chip
  if (dismissed) {
    return (
      <div className="flex items-center justify-between p-3.5 mb-6 rounded-2xl border border-primary-200/80 dark:border-primary-800/60 bg-surface shadow-2xs">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-primary-50 dark:bg-primary-950/60 text-primary-600 dark:text-primary-400 flex items-center justify-center">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <p className="text-xs font-black text-foreground">
              متابعة تجهيز الأكاديمية لاستقبال الطلاب
            </p>
            <p className="text-[11px] text-muted font-medium">
              أكمل الخطوات المتبقية لإطلاق دورتك الأولى
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => dismiss(false)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold shadow-2xs transition-colors"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>متابعة تجهيز الأكاديمية</span>
          <ChevronDown className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <TeacherOnboardingCard
      data={data}
      frozen={frozen}
      previewUrl={academyUrl}
      onDismiss={() => dismiss(true)}
    />
  );
}
