"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import api from "@/lib/api";
import PlanLockScreen from "@/components/PlanLockScreen";

const MONTH_NAMES = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const monthLabel = (m: string) => {
  const [, month] = m.split("-");
  return MONTH_NAMES[Number(month) - 1] || m;
};

const AVATAR_COLORS = [
  "bg-primary-100 text-primary-700 dark:bg-primary-500/15 dark:text-primary-400",
  "bg-secondary-100 text-secondary-700 dark:bg-secondary-500/15 dark:text-secondary-400",
  "bg-accent-100 text-accent-700 dark:bg-accent-500/15 dark:text-accent-400",
  "bg-warning-100 text-warning-700 dark:bg-warning-500/15 dark:text-warning-400",
  "bg-info-100 text-info-700 dark:bg-info-500/15 dark:text-info-400",
];

const STATUS_META: Record<string, { label: string; chip: string; dot: string }> = {
  APPROVED: { label: "مقبول", chip: "bg-success-50 text-success-600 dark:bg-success-500/10 dark:text-success-400", dot: "bg-success-500" },
  PENDING: { label: "معلق", chip: "bg-warning-50 text-warning-600 dark:bg-warning-500/10 dark:text-warning-400", dot: "bg-warning-500" },
  REJECTED: { label: "مرفوض", chip: "bg-danger-50 text-danger-600 dark:bg-danger-500/10 dark:text-danger-400", dot: "bg-danger-500" },
};

function Stars({ rating, size = 14 }: { rating: number; size?: number }) {
  return (
    <div className="flex items-center gap-0.5" dir="ltr">
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" className={i <= rating ? "text-amber-500" : "text-border-ui"}>
          <path fill="currentColor" d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
        </svg>
      ))}
    </div>
  );
}

export default function AnalyticsPage() {
  const [analytics, setAnalytics] = useState<any>(null);
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [planLocked, setPlanLocked] = useState<string | null>(null);

  const fetchAnalytics = useCallback(async () => {
    try {
      const [analyticsRes, reviewsRes] = await Promise.all([
        api.get("/tenant/analytics"),
        api.get("/courses/reviews").catch(() => ({ data: { reviews: [] } })),
      ]);
      setAnalytics(analyticsRes.data);
      setReviews(reviewsRes.data.reviews || []);
    } catch (err: any) {
      if (err?.response?.status === 403) {
        setPlanLocked(err.response.data?.error || "هذه الميزة غير متاحة في باقتك الحالية");
      } else {
        console.error("Failed to load analytics", err);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchAnalytics(); }, [fetchAnalytics]);

  if (loading) return (
    <div className="flex min-h-[70vh] items-center justify-center">
      <div className="w-16 h-16 border-4 border-primary-500/30 border-t-primary-600 rounded-full animate-spin"></div>
    </div>
  );

  if (planLocked) return (
    <PlanLockScreen
      title="التقارير المتقدمة"
      description={planLocked}
      planLabel="PRO"
    />
  );

  const overview = analytics?.overview || {};
  const revenueMonths = analytics?.monthlyRevenue || [];
  const enrollmentMonths = analytics?.monthlyEnrollments || [];
  const paymentBreakdown = analytics?.paymentBreakdown || [];
  const ratingDistribution = analytics?.ratingDistribution || [];
  const courses = analytics?.courses || [];

  const maxRev = Math.max(...revenueMonths.map((x: any) => x.revenue), 1);
  const maxEnr = Math.max(...enrollmentMonths.map((x: any) => x.enrollments), 1);
  const monthDelta = revenueMonths.length >= 2
    ? revenueMonths[revenueMonths.length - 1].revenue - revenueMonths[revenueMonths.length - 2].revenue
    : 0;
  const prevRev = revenueMonths[revenueMonths.length - 2]?.revenue || 0;
  const growthPct = prevRev > 0 ? Math.round((monthDelta / prevRev) * 100) : null;

  const distMax = Math.max(...ratingDistribution.map((g: any) => g._count._all), 1);
  const ratingRows = [5, 4, 3, 2, 1].map((r) => ({
    rating: r,
    count: ratingDistribution.find((g: any) => g.rating === r)?._count?._all ?? 0,
  }));

  const kpis = [
    {
      label: "إجمالي الإيرادات",
      value: (overview.totalRevenue || 0).toLocaleString(),
      suffix: "ج.م",
      strip: "bg-success-500/60",
      icon: "bg-success-50 dark:bg-success-500/10 text-success-600 dark:text-success-400",
      sub: `${overview.approvedPayments || 0} تحويل مقبول`,
      iconSvg: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm.31-8.86c-1.77-.45-2.34-.94-2.34-1.67 0-.84.79-1.43 2.1-1.43 1.38 0 1.9.66 1.94 1.64h1.71c-.05-1.34-.87-2.57-2.49-2.97V5H10.9v1.69c-1.51.32-2.72 1.3-2.72 2.81 0 1.79 1.49 2.69 3.66 3.21 1.95.46 2.34 1.15 2.34 1.87 0 .53-.39 1.64-2.25 1.64-1.74 0-2.1-.96-2.11-1.66H8.1c.04 1.52 1.04 2.73 2.8 3.1V19h2.33v-1.7c1.63-.35 2.78-1.46 2.78-2.96 0-2.32-2.15-2.82-3.7-3.2z" />,
    },
    {
      label: "بانتظار المراجعة",
      value: (overview.pendingPayments || 0).toLocaleString(),
      suffix: `${(overview.pendingRevenue || 0).toLocaleString()} ج.م`,
      strip: "bg-warning-500/60",
      icon: "bg-warning-50 dark:bg-warning-500/10 text-warning-600 dark:text-warning-400",
      sub: "مبالغ تحتاج موافقتك",
      iconSvg: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />,
    },
    {
      label: "الطلاب النشطين",
      value: (overview.activeEnrollments || 0).toLocaleString(),
      suffix: `+${overview.newStudentsThisMonth || 0} هذا الشهر`,
      strip: "bg-primary-500/60",
      icon: "bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400",
      sub: "اشتراكات مفعلة حالياً",
      iconSvg: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />,
    },
    {
      label: "الدروس المكتملة",
      value: (overview.lessonCompletions || 0).toLocaleString(),
      suffix: "درس",
      strip: "bg-info-500/60",
      icon: "bg-info-50 dark:bg-info-500/10 text-info-600 dark:text-info-400",
      sub: "إجمالي الإنجاز الأكاديمي",
      iconSvg: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />,
    },
    {
      label: "إجمالي ساعات المشاهدة",
      value: (overview.totalWatchHours || 0).toLocaleString(),
      suffix: "ساعة",
      strip: "bg-purple-500/60",
      icon: "bg-purple-50 dark:bg-purple-500/10 text-purple-600 dark:text-purple-400",
      sub: `${(overview.totalWatchMinutes || 0).toLocaleString()} دقيقة مشاهدة`,
      iconSvg: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />,
    },
    {
      label: "نسبة نجاح الاختبارات",
      value: `${overview.quizPassRate || 0}%`,
      suffix: `متوسط ${overview.averageScore || 0}%`,
      strip: "bg-accent-500/60",
      icon: "bg-accent-50 dark:bg-accent-500/10 text-accent-600 dark:text-accent-400",
      sub: `${overview.quizAttempts || 0} محاولة`,
      iconSvg: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />,
    },
    {
      label: "متوسط تقييم الأكاديمية",
      value: (overview.averageRating || 0).toFixed(1),
      suffix: "/ 5",
      strip: "bg-secondary-500/60",
      icon: "bg-secondary-50 dark:bg-secondary-500/10 text-secondary-600 dark:text-secondary-400",
      sub: `${overview.reviewCount || 0} تقييم`,
      iconSvg: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" />,
    },
  ];

  const quizPct = overview.quizPassRate || 0;

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <nav className="flex items-center gap-1.5 text-[11px] font-bold text-muted mb-2">
            <Link href="/dashboard" className="hover:text-foreground transition-colors">لوحة التحكم</Link>
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" /></svg>
            <span className="text-foreground">التقارير المتقدمة</span>
          </nav>
          <h1 className="text-2xl md:text-3xl font-black text-foreground tracking-tight">تقرير أداء الأكاديمية</h1>
          <p className="text-sm text-muted font-medium mt-1.5">مؤشرات متقدمة لتنمية إيراداتك ورضا طلابك — آخر 6 أشهر.</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden md:inline-flex items-center gap-2 text-[11px] font-black text-muted bg-surface border border-border-ui rounded-full px-4 py-2">
            <span className="w-1.5 h-1.5 rounded-full bg-primary-500"></span>
            آخر 6 أشهر
          </span>
          <button
            onClick={() => { setRefreshing(true); fetchAnalytics(); }}
            disabled={refreshing}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-surface border border-border-ui text-sm font-black text-foreground hover:bg-surface-hover transition-all disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <svg className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
            {refreshing ? "جارٍ التحديث..." : "تحديث البيانات"}
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {kpis.map((kpi, i) => (
          <div key={i} className="relative bg-surface border border-border-ui rounded-2xl overflow-hidden">
            <span className={`absolute top-0 inset-x-0 h-0.5 ${kpi.strip}`}></span>
            <div className="p-4">
              <p className="text-muted font-bold text-[11px]">{kpi.label}</p>
              <div className="flex items-center gap-2 mt-2.5 min-w-0">
                <p className="text-lg font-black tabular-nums tracking-tight truncate">{kpi.value}</p>
                {kpi.suffix && <span className="text-[10px] text-muted font-bold shrink-0">{kpi.suffix}</span>}
              </div>
              <div className="flex items-center justify-between mt-2.5 gap-2">
                <span className="text-[10px] font-bold text-muted truncate">{kpi.sub}</span>
                <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${kpi.icon}`}>
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">{kpi.iconSvg}</svg>
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Transfer status strip */}
      <div className="flex flex-wrap items-center gap-3">
        {paymentBreakdown.map((s: any, i: number) => {
          const meta = STATUS_META[s.status] || { label: s.status, chip: "bg-surface-hover text-foreground", dot: "bg-border-ui" };
          return (
            <div key={i} className="inline-flex items-center gap-2.5 bg-surface border border-border-ui rounded-xl px-4 py-2.5">
              <span className={`w-2 h-2 rounded-full ${meta.dot}`}></span>
              <span className="text-xs font-black text-foreground">{meta.label}</span>
              <span className="text-xs font-bold text-muted tabular-nums">{s.count} · {(s.amount || 0).toLocaleString()} ج.م</span>
            </div>
          );
        })}
      </div>

      {/* Revenue chart + Quiz ring */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Revenue chart */}
        <div className="lg:col-span-3 relative bg-surface border border-border-ui rounded-2xl p-5 md:p-6 overflow-hidden">
          <span className="absolute top-0 inset-x-0 h-0.5 bg-success-500/60"></span>
          <div className="flex items-start justify-between gap-3 mb-6">
            <div>
              <h3 className="text-base font-black text-foreground">الإيرادات الشهرية</h3>
              <p className="text-[11px] font-bold text-muted mt-1">صافي الإيصالات المقبولة شهرياً</p>
            </div>
            {growthPct !== null && (
              <span className={`inline-flex items-center gap-1 text-[11px] font-black px-3 py-1.5 rounded-full ${monthDelta >= 0 ? "bg-success-50 text-success-600 dark:bg-success-500/10 dark:text-success-400" : "bg-danger-50 text-danger-600 dark:bg-danger-500/10 dark:text-danger-400"}`}>
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  {monthDelta >= 0
                    ? <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                    : <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M13 17h8m0 0v-8m0 8l-8-8-4 4-6-6" />}
                </svg>
                {Math.abs(growthPct)}%
                <span className="font-bold text-muted">مقارنة بالشهر السابق</span>
              </span>
            )}
          </div>
          <div className="flex items-end justify-between gap-2 h-44">
            {revenueMonths.map((m: any, i: number) => {
              const h = (m.revenue / maxRev) * 100;
              const isCurrent = i === revenueMonths.length - 1;
              return (
                <div key={i} className="flex-1 flex flex-col items-center gap-2 min-w-0">
                  <span className={`text-[10px] font-black tabular-nums ${m.revenue > 0 ? "text-foreground" : "text-muted"}`}>{m.revenue > 0 ? m.revenue.toLocaleString() : "-"}</span>
                  <div className="w-full flex items-end justify-center rounded-t-lg overflow-hidden"
                    style={{ height: `${Math.max(h, 2)}%` }}
                    title={`${monthLabel(m.month)}: ${m.revenue} ج.م`}>
                    <div className={`w-full transition-all duration-700 ${isCurrent ? "bg-success-500" : "bg-success-500/40 hover:bg-success-500/60"}`} style={{ height: "100%" }}></div>
                  </div>
                  <div className="flex flex-col items-center gap-0.5">
                    {isCurrent && <span className="text-[8px] font-black text-success-600 dark:text-success-400 bg-success-50 dark:bg-success-500/10 px-1.5 py-0.5 rounded-full">الحالي</span>}
                    <span className="text-[10px] font-bold text-muted truncate max-w-12">{monthLabel(m.month)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Quiz performance ring */}
        <div className="lg:col-span-2 relative bg-surface border border-border-ui rounded-2xl p-5 md:p-6 overflow-hidden">
          <span className="absolute top-0 inset-x-0 h-0.5 bg-accent-500/60"></span>
          <h3 className="text-base font-black text-foreground">أداء الاختبارات</h3>
          <p className="text-[11px] font-bold text-muted mt-1">نسبة النجاح ومؤشرات التقييم</p>
          <div className="flex flex-col items-center mt-6">
            <div
              className="w-36 h-36 rounded-full flex items-center justify-center"
              style={{ background: `conic-gradient(var(--color-accent-500) ${quizPct * 3.6}deg, var(--color-surface-hover) 0deg)` }}
            >
              <div className="w-[7.2rem] h-[7.2rem] rounded-full bg-surface border border-border-ui flex flex-col items-center justify-center">
                <span className="text-3xl font-black text-foreground tabular-nums">{quizPct}%</span>
                <span className="text-[10px] font-bold text-muted mt-0.5">نسبة النجاح</span>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3 w-full mt-6">
              {[
                { label: "محاولات", value: overview.quizAttempts || 0 },
                { label: "متوسط الدرجة", value: `${overview.averageScore || 0}%` },
                { label: "بانتظار التصحيح", value: overview.needsGrading || 0 },
              ].map((s, i) => (
                <div key={i} className="bg-surface-hover border border-border-ui/60 rounded-xl py-3 text-center">
                  <p className="text-base font-black text-foreground tabular-nums">{s.value}</p>
                  <p className="text-[10px] font-bold text-muted mt-0.5">{s.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Enrollments chart + Courses ranking */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Enrollments chart */}
        <div className="lg:col-span-2 relative bg-surface border border-border-ui rounded-2xl p-5 md:p-6 overflow-hidden">
          <span className="absolute top-0 inset-x-0 h-0.5 bg-primary-500/60"></span>
          <h3 className="text-base font-black text-foreground">انضمام الطلاب</h3>
          <p className="text-[11px] font-bold text-muted mt-1">اشتراكات جديدة شهرياً</p>
          <div className="flex items-end justify-between gap-2 h-40 mt-6">
            {enrollmentMonths.map((m: any, i: number) => {
              const h = (m.enrollments / maxEnr) * 100;
              const isCurrent = i === enrollmentMonths.length - 1;
              return (
                <div key={i} className="flex-1 flex flex-col items-center gap-2 min-w-0">
                  <span className={`text-[10px] font-black tabular-nums ${m.enrollments > 0 ? "text-foreground" : "text-muted"}`}>{m.enrollments > 0 ? m.enrollments : "-"}</span>
                  <div className="w-full flex items-end justify-center rounded-t-lg overflow-hidden" style={{ height: `${Math.max(h, 2)}%` }}>
                    <div className={`w-full transition-all duration-700 ${isCurrent ? "bg-primary-500" : "bg-primary-500/40 hover:bg-primary-500/60"}`} style={{ height: "100%" }}></div>
                  </div>
                  <span className={`text-[10px] font-bold ${isCurrent ? "text-primary-600 dark:text-primary-400" : "text-muted"} truncate max-w-12`}>{monthLabel(m.month)}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Courses ranking */}
        <div className="lg:col-span-3 relative bg-surface border border-border-ui rounded-2xl p-5 md:p-6 overflow-hidden">
          <span className="absolute top-0 inset-x-0 h-0.5 bg-secondary-500/60"></span>
          <div className="flex items-start justify-between gap-3 mb-5">
            <div>
              <h3 className="text-base font-black text-foreground">أداء المحاضرات</h3>
              <p className="text-[11px] font-bold text-muted mt-1">ترتيب حسب الإيرادات مع الإنجاز والتقييم</p>
            </div>
            <Link href="/dashboard/courses" className="text-[11px] font-black text-primary-600 dark:text-primary-400 hover:underline shrink-0">إدارة المحاضرات</Link>
          </div>
          <div className="space-y-4">
            {courses.slice(0, 6).map((c: any, i: number) => (
              <div key={c.id} className="flex items-center gap-3.5">
                <span className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black shrink-0 ${i === 0 ? "bg-amber-500/15 text-amber-600 dark:text-amber-400" : i === 1 ? "bg-border-ui text-muted" : i === 2 ? "bg-orange-500/15 text-orange-600 dark:text-orange-400" : "bg-surface-hover text-muted"}`}>
                  {i + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-sm font-black text-foreground truncate">{c.title}</span>
                    <span className="text-xs font-black text-success-600 dark:text-success-400 tabular-nums shrink-0">{(c.revenue || 0).toLocaleString()} ج.م</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex-1 bg-surface-hover rounded-full h-1.5 overflow-hidden">
                      <div className="bg-secondary-500/70 h-1.5 rounded-full transition-all duration-700" style={{ width: `${c.completionRate || 0}%` }}></div>
                    </div>
                    <span className="text-[10px] font-bold text-muted tabular-nums shrink-0">{c.completionRate || 0}% إنجاز</span>
                    <span className="text-[10px] font-bold text-foreground shrink-0">{c.students || 0} طالب</span>
                    {c.ratingCount > 0 && <Stars rating={Math.round(c.ratingAvg)} size={11} />}
                  </div>
                </div>
              </div>
            ))}
            {courses.length === 0 && (
              <p className="text-xs text-muted text-center py-8">لا توجد محاضرات منشورة بعد</p>
            )}
          </div>
        </div>
      </div>

      {/* Ratings + Reviews */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Rating distribution */}
        <div className="lg:col-span-2 relative bg-surface border border-border-ui rounded-2xl p-5 md:p-6 overflow-hidden">
          <span className="absolute top-0 inset-x-0 h-0.5 bg-warning-500/60"></span>
          <h3 className="text-base font-black text-foreground">توزيع التقييمات</h3>
          <p className="text-[11px] font-bold text-muted mt-1">رضا الطلاب على المحاضرات</p>
          <div className="flex items-center gap-6 mt-6">
            <div className="text-center shrink-0">
              <p className="text-4xl font-black text-foreground tabular-nums">{(overview.averageRating || 0).toFixed(1)}</p>
              <div className="flex justify-center mt-1.5"><Stars rating={Math.round(overview.averageRating || 0)} size={14} /></div>
              <p className="text-[10px] font-bold text-muted mt-1">{overview.reviewCount || 0} تقييم</p>
            </div>
            <div className="flex-1 space-y-2">
              {ratingRows.map((row) => (
                <div key={row.rating} className="flex items-center gap-2.5">
                  <span className="text-[10px] font-bold text-muted w-3 shrink-0">{row.rating}</span>
                  <div className="flex-1 bg-surface-hover rounded-full h-2 overflow-hidden">
                    <div className={`h-2 rounded-full ${row.rating >= 4 ? "bg-amber-500" : row.rating === 3 ? "bg-amber-400" : "bg-amber-300"}`} style={{ width: `${(row.count / distMax) * 100}%` }}></div>
                  </div>
                  <span className="text-[10px] font-black text-foreground tabular-nums w-5 text-end">{row.count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Reviews */}
        <div className="lg:col-span-3 relative bg-surface border border-border-ui rounded-2xl p-5 md:p-6 overflow-hidden">
          <span className="absolute top-0 inset-x-0 h-0.5 bg-primary-500/60"></span>
          <div className="flex items-center justify-between gap-3 mb-5">
            <h3 className="text-base font-black text-foreground">آراء الطلاب</h3>
            <span className="text-[11px] font-black text-muted bg-surface-hover border border-border-ui px-3 py-1 rounded-full">{reviews.length} تقييم</span>
          </div>
          {reviews.length === 0 ? (
            <p className="text-xs text-muted text-center py-8">لم يقم الطلاب بإضافة تقييمات بعد.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-72 overflow-y-auto pe-1">
              {reviews.map((rev, i) => {
                const name = rev.studentName || (rev.student ? `${rev.student.firstName} ${rev.student.lastName}` : "طالب");
                return (
                  <div key={rev.id} className="bg-surface-hover/60 border border-border-ui/60 rounded-xl p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${AVATAR_COLORS[i % AVATAR_COLORS.length]}`}>
                          {name.charAt(0)}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-black text-foreground truncate">{name}</p>
                          <p className="text-[10px] font-bold text-muted truncate">{rev.course?.title || "دورة"}</p>
                        </div>
                      </div>
                      <Stars rating={rev.rating} size={12} />
                    </div>
                    <p className="text-[11px] text-foreground font-medium leading-relaxed">
                      {rev.comment && rev.comment.length > 160 ? `"${rev.comment.slice(0, 160)}..."` : rev.comment ? `"${rev.comment}"` : "لا يوجد نص."}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}