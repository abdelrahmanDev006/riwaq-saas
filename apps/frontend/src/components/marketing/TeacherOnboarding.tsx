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
import api from "@/lib/api";
import { getTenantUrl } from "@/lib/tenantUrl";
import {
  loadTeacherOnboarding,
  onboardingSteps,
  type OnboardingData,
} from "@/lib/teacherOnboarding";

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
  const required = steps.filter((step) => !step.optional);
  const completed = required.filter((step) => step.complete).length;
  const percent = Math.round((completed / required.length) * 100);
  const next = required.find((step) => !step.complete);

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
      className="relative overflow-hidden rounded-3xl border-2 border-primary-200/90 dark:border-primary-800/60 bg-surface shadow-md dark:shadow-black/40 mb-6 transition-all"
    >
      {/* Ambient background glow */}
      <div className="absolute top-0 start-0 w-72 h-32 bg-primary-500/10 dark:bg-primary-500/15 rounded-full blur-3xl pointer-events-none -z-10" />

      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:p-6 border-b border-border-ui/80 bg-surface-hover/30">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-primary-50 dark:bg-primary-950/70 text-primary-700 dark:text-primary-300 border border-primary-200/80 dark:border-primary-800/80">
              <Sparkles className="w-3.5 h-3.5 text-primary-600 dark:text-primary-400" />
              <span>دليل البداية السريعة</span>
            </span>
            <span className="text-xs font-bold text-muted font-mono">
              {completed} من {required.length} مكتملة
            </span>
          </div>

          <h2
            id="teacher-onboarding-title"
            className="text-lg sm:text-xl font-black text-foreground tracking-tight"
          >
            جهّز أكاديميتك لاستقبال أول طالب في دقائق
          </h2>
          <p className="text-xs sm:text-sm text-muted font-medium max-w-xl leading-relaxed">
            اتبع هذه الخطوات البسيطة لإطلاق منصتك رسمياً. يتم تحديث نسبة إنجازك تلقائياً فور حفظ أي خطوة.
          </p>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border-ui bg-surface hover:bg-surface-hover text-xs font-bold text-foreground transition-colors shadow-2xs"
            title="نسخ رابط أكاديميتك"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-emerald-600">تم النسخ!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-muted" />
                <span>نسخ الرابط</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onDismiss}
            aria-label="متابعة خطوات البداية لاحقًا"
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold text-muted hover:text-foreground hover:bg-surface-hover transition-colors"
          >
            <span>لاحقًا</span>
            <ChevronUp className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Progress Bar Strip */}
      <div className="px-5 pt-4 pb-4 sm:px-6 bg-surface">
        <div className="flex items-center justify-between text-xs font-bold mb-2">
          <span className="text-foreground">نسبة الجاهزية للانطلاق</span>
          <span className="font-mono text-primary-600 dark:text-primary-400 text-sm font-black">
            {percent}%
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="نسبة جاهزية الأكاديمية"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="h-2.5 w-full overflow-hidden rounded-full bg-surface-hover border border-border-ui/60"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-primary-600 via-primary-500 to-emerald-500 transition-all duration-500"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      {/* Steps List */}
      <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-border-ui border-t border-border-ui bg-surface">
        {steps.map((step, index) => {
          const Icon = stepIcons[step.id] || Sparkles;
          const isNext = step.id === next?.id;
          const isComplete = step.complete;

          return (
            <div
              key={step.id}
              className={`p-5 sm:p-5 flex items-start gap-4 transition-colors ${
                index === steps.length - 1 ? "md:col-span-2 border-t border-border-ui" : ""
              } ${
                isNext
                  ? "bg-primary-50/40 dark:bg-primary-950/20"
                  : isComplete
                  ? "bg-surface"
                  : "bg-surface/50 opacity-90"
              }`}
            >
              {/* Step Status Icon / Number */}
              <div
                className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border transition-all ${
                  isComplete
                    ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400"
                    : isNext
                    ? "bg-primary-600 text-white border-primary-600 shadow-md shadow-primary-600/20"
                    : "bg-surface-hover border-border-ui text-muted"
                }`}
              >
                {isComplete ? (
                  <Check className="w-5 h-5 stroke-[2.5]" />
                ) : (
                  <Icon className="w-5 h-5" />
                )}
              </div>

              {/* Step Details */}
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3
                    className={`text-sm font-black ${
                      isComplete
                        ? "text-foreground line-through decoration-muted/60"
                        : isNext
                        ? "text-primary-700 dark:text-primary-300 font-black"
                        : "text-foreground"
                    }`}
                  >
                    {step.title}
                  </h3>

                  {isComplete ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                      <Check className="w-3 h-3" />
                      <span>مكتملة</span>
                    </span>
                  ) : isNext ? (
                    <span className="text-[11px] font-black text-primary-700 dark:text-primary-300 bg-primary-100 dark:bg-primary-900/60 px-2.5 py-0.5 rounded-full border border-primary-200 dark:border-primary-800 animate-pulse">
                      الخطوة الحالية
                    </span>
                  ) : step.optional ? (
                    <span className="text-[11px] font-bold text-muted bg-surface-hover px-2 py-0.5 rounded-full">
                      اختيارية للدورات المجانية
                    </span>
                  ) : null}
                </div>

                <p className="text-xs text-muted font-medium leading-relaxed">
                  {step.description}
                </p>

                <div className="pt-1.5">
                  <Link
                    href={step.href}
                    className={`inline-flex items-center gap-1.5 text-xs font-bold transition-colors ${
                      isComplete
                        ? "text-muted hover:text-foreground"
                        : isNext
                        ? "text-primary-600 dark:text-primary-400 hover:underline font-black"
                        : "text-primary-600/80 hover:text-primary-600"
                    }`}
                  >
                    <span>{isComplete ? "مراجعة وتعديل" : step.action}</span>
                    <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-0" />
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Card Action Footer */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 sm:p-5 border-t border-border-ui bg-surface-hover/40">
        <div className="text-xs font-medium text-muted text-center sm:text-start">
          {frozen ? (
            <span className="text-amber-600 dark:text-amber-400 font-bold">
              تجهيز المحتوى والنشر يتطلب اشتراكاً سارياً.
            </span>
          ) : (
            <span>
              الخطوة التالية الموصى بها:{" "}
              <strong className="text-foreground">{next?.title ?? "معاينة أكاديميتك ومشاركتها"}</strong>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <a
            href={previewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl border border-border-ui bg-surface hover:bg-surface-hover text-xs font-bold text-foreground transition-colors shadow-2xs"
          >
            <span>عاين أكاديميتك كطالب</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          <Link
            href={frozen ? "/dashboard/subscription" : next?.href ?? "/dashboard/courses"}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 py-2.5 px-5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-black shadow-xs transition-colors"
          >
            <span>{frozen ? "جدّد الاشتراك للمتابعة" : next?.action ?? "مراجعة الكورسات"}</span>
            <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-0" />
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
