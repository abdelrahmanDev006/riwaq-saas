"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import api from "@/lib/api";
import PlanLockScreen from "@/components/PlanLockScreen";
import {
  TrendingUp,
  Wallet,
  Clock,
  Users,
  Video,
  Award,
  Star,
  RefreshCw,
  ChevronLeft,
  ArrowUpRight,
  ArrowDownRight,
  BarChart3,
  Flame,
} from "lucide-react";

const MONTH_NAMES = [
  "يناير",
  "فبراير",
  "مارس",
  "أبريل",
  "مايو",
  "يونيو",
  "يوليو",
  "أغسطس",
  "سبتمبر",
  "أكتوبر",
  "نوفمبر",
  "ديسمبر",
];

const monthLabel = (m: string) => {
  const [, month] = m.split("-");
  return MONTH_NAMES[Number(month) - 1] || m;
};

const AVATAR_COLORS = [
  "bg-primary-500/15 text-primary-600 dark:text-primary-400 border border-primary-500/20",
  "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20",
  "bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/20",
  "bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/20",
  "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20",
];

const STATUS_META: Record<string, { label: string; chip: string; dot: string }> = {
  APPROVED: {
    label: "مقبول ومعتمد",
    chip: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20",
    dot: "bg-emerald-500",
  },
  PENDING: {
    label: "بانتظار المراجعة",
    chip: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20",
    dot: "bg-amber-500",
  },
  REJECTED: {
    label: "مرفوض",
    chip: "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20",
    dot: "bg-rose-500",
  },
};

function Stars({ rating, size = 13 }: { rating: number; size?: number }) {
  return (
    <div className="flex items-center gap-0.5" dir="ltr">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          style={{ width: size, height: size }}
          className={i <= rating ? "fill-amber-500 text-amber-500" : "text-border-ui"}
        />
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

  const fetchAnalytics = useCallback(async (force = false) => {
    try {
      const [analyticsRes, reviewsRes] = await Promise.all([
        api.get(force ? "/tenant/analytics?refresh=true" : "/tenant/analytics"),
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

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  if (loading) {
    return (
      <div className="w-full space-y-6 animate-pulse font-sans">
        <div className="h-16 bg-surface-hover/70 rounded-2xl border border-border-ui"></div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-28 bg-surface-hover/70 rounded-2xl border border-border-ui"></div>
          ))}
        </div>
        <div className="h-72 bg-surface-hover/70 rounded-2xl border border-border-ui"></div>
      </div>
    );
  }

  if (planLocked) {
    return (
      <PlanLockScreen
        title="التقارير المتقدمة"
        description={planLocked}
        planLabel="ULTRA"
      />
    );
  }

  const overview = analytics?.overview || {};
  const revenueMonths = analytics?.monthlyRevenue || [];
  const enrollmentMonths = analytics?.monthlyEnrollments || [];
  const paymentBreakdown = analytics?.paymentBreakdown || [];
  const ratingDistribution = analytics?.ratingDistribution || [];
  const courses = analytics?.courses || [];

  const maxRev = Math.max(...revenueMonths.map((x: any) => x.revenue), 1);
  const maxEnr = Math.max(...enrollmentMonths.map((x: any) => x.enrollments), 1);
  const monthDelta =
    revenueMonths.length >= 2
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
      label: "إجمالي الإيرادات المحققة",
      value: (overview.totalRevenue || 0).toLocaleString(),
      suffix: "ج.م",
      badge: `${overview.approvedPayments || 0} عملية مقبولة`,
      badgeClass: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20",
      icon: Wallet,
      iconBg: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20",
      sub: "صافي المبيعات المعتمدة بالمنصة",
    },
    {
      label: "تحويلات بانتظار المراجعة",
      value: (overview.pendingPayments || 0).toLocaleString(),
      suffix: `طلب (${(overview.pendingRevenue || 0).toLocaleString()} ج.م)`,
      badge: overview.pendingPayments > 0 ? "تحتاج اعتمادك" : "لا يوجد معلق",
      badgeClass:
        overview.pendingPayments > 0
          ? "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20"
          : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20",
      icon: Clock,
      iconBg: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20",
      sub: "إيصالات تنتظر الموافقة والتفعيل",
    },
    {
      label: "الاشتراكات المفعلة",
      value: (overview.activeEnrollments || 0).toLocaleString(),
      suffix: "اشتراك نشط",
      badge: `+${overview.newStudentsThisMonth || 0} طالب جديد`,
      badgeClass: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/20",
      icon: Users,
      iconBg: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20",
      sub: `${(overview.totalStudents || 0).toLocaleString()} طالب مسجل بالأكاديمية`,
    },
    {
      label: "إجمالي وقت المشاهدة",
      value:
        (overview.totalWatchHours || 0) >= 1
          ? (overview.totalWatchHours || 0).toLocaleString()
          : (overview.totalWatchMinutes || 0).toLocaleString(),
      suffix: (overview.totalWatchHours || 0) >= 1 ? "ساعة" : "دقيقة",
      badge:
        (overview.totalWatchHours || 0) >= 1
          ? `${(overview.totalWatchMinutes || 0).toLocaleString()} دقيقة`
          : `${(overview.totalWatchHours || 0)} ساعة`,
      badgeClass: "bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/20",
      icon: Video,
      iconBg: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20",
      sub: `${(overview.lessonCompletions || 0).toLocaleString()} درس مكتمل بالكامل`,
    },
    {
      label: "نسبة نجاح الاختبارات",
      value: `${overview.quizPassRate || 0}%`,
      suffix: "",
      badge: `متوسط ${overview.averageScore || 0}%`,
      badgeClass: "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/20",
      icon: Award,
      iconBg: "bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20",
      sub: `${overview.quizAttempts || 0} محاولة اختبار`,
    },
    {
      label: "متوسط تقييم الأكاديمية",
      value: (overview.averageRating || 0).toFixed(1),
      suffix: "/ 5",
      badge: `${overview.reviewCount || 0} تقييم`,
      badgeClass: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20",
      icon: Star,
      iconBg: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20",
      sub: "معدل رضا الطلاب عن الكورسات",
    },
  ];

  const quizPct = overview.quizPassRate || 0;

  return (
    <div className="w-full space-y-6 font-sans">
      {/* ===== 1. HEADER BAR ===== */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-surface border border-border-ui shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-primary-600" />
            <h1 className="text-xl sm:text-2xl font-black text-foreground tracking-tight">التقارير والإحصائيات المتقدمة</h1>
            <span className="text-xs font-bold bg-primary-500/10 text-primary-700 dark:text-primary-300 px-2.5 py-0.5 rounded-full border border-primary-500/20">
              آخر 6 أشهر
            </span>
          </div>
          <p className="text-xs text-muted font-medium">
            مؤشرات تحليلية شاملة للإيرادات، نسبة إنجاز الدروس، أداء الاختبارات، ومعدلات رضا الطلاب.
          </p>
        </div>

        <button
          onClick={() => {
            setRefreshing(true);
            fetchAnalytics(true);
          }}
          disabled={refreshing}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-surface-hover hover:bg-border-ui active:scale-95 text-foreground text-xs font-black border border-border-ui shadow-2xs transition-all shrink-0 disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin text-primary-600" : ""}`} />
          <span>{refreshing ? "جاري التحديث..." : "تحديث البيانات"}</span>
        </button>
      </div>

      {/* ===== 2. KPI METRICS (6 COMPACT HIGH-CONTRAST CARDS) ===== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {kpis.map((kpi, i) => {
          const IconComp = kpi.icon;
          return (
            <div
              key={i}
              className="p-4 sm:p-5 rounded-2xl bg-surface border border-border-ui shadow-2xs hover:border-primary-500/30 hover:shadow-sm transition-all space-y-3"
            >
              {/* Top Row: Icon, Label & Badge */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className={`w-8 h-8 rounded-xl ${kpi.iconBg} flex items-center justify-center shrink-0`}>
                    <IconComp className="w-4 h-4 stroke-[2.5]" />
                  </div>
                  <span className="text-xs font-bold text-muted">{kpi.label}</span>
                </div>

                <span className={`text-[10px] font-black px-2 py-0.5 rounded-md border shrink-0 ${kpi.badgeClass}`}>
                  {kpi.badge}
                </span>
              </div>

              {/* Middle Row: Value */}
              <div className="flex items-baseline justify-between gap-2 pt-0.5">
                <div className="flex items-baseline gap-1">
                  <span className="text-2xl sm:text-3xl font-black text-foreground tracking-tight">
                    {kpi.value}
                  </span>
                  {kpi.suffix && <span className="text-xs font-bold text-muted">{kpi.suffix}</span>}
                </div>
              </div>

              {/* Subtitle Caption */}
              <p className="text-[11px] text-muted font-medium pt-1 border-t border-border-ui/50 truncate">
                {kpi.sub}
              </p>
            </div>
          );
        })}
      </div>

      {/* ===== 3. PAYMENT STATUS BREAKDOWN BAR ===== */}
      {paymentBreakdown.length > 0 && (
        <div className="p-4 rounded-2xl bg-surface border border-border-ui shadow-2xs flex flex-wrap items-center gap-3">
          <span className="text-xs font-black text-muted pl-2">حالة التحصيلات:</span>
          {paymentBreakdown.map((s: any, i: number) => {
            const meta = STATUS_META[s.status] || {
              label: s.status,
              chip: "bg-surface-hover text-foreground border-border-ui",
              dot: "bg-border-ui",
            };
            return (
              <div
                key={i}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold ${meta.chip}`}
              >
                <span className={`w-2 h-2 rounded-full ${meta.dot}`}></span>
                <span>{meta.label}</span>
                <span className="font-black" dir="ltr">
                  ({s.count} · {(s.amount || 0).toLocaleString()} ج.م)
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* ===== 4. REVENUE BAR CHART + QUIZ SUCCESS RING ===== */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        {/* Monthly Revenue Chart */}
        <div className="lg:col-span-3 p-5 rounded-2xl bg-surface border border-border-ui shadow-xs space-y-4">
          <div className="flex items-start justify-between gap-3 border-b border-border-ui/60 pb-3">
            <div>
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-600" />
                <h3 className="text-sm font-black text-foreground">الإيرادات الشهرية</h3>
              </div>
              <p className="text-[11px] text-muted font-medium mt-0.5">صافي التحصيلات المقبولة شهرياً</p>
            </div>

            {growthPct !== null && (
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-1 rounded-full border ${
                  monthDelta >= 0
                    ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20"
                    : "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20"
                }`}
              >
                {monthDelta >= 0 ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                <span>{Math.abs(growthPct)}% مقارنة بالشهر السابق</span>
              </span>
            )}
          </div>

          <div className="flex items-end justify-between gap-2 h-44 pt-4">
            {revenueMonths.map((m: any, i: number) => {
              const h = (m.revenue / maxRev) * 100;
              const isCurrent = i === revenueMonths.length - 1;
              return (
                <div key={i} className="flex-1 flex flex-col items-center gap-2 min-w-0">
                  <span
                    className={`text-[10px] font-black tabular-nums ${
                      m.revenue > 0 ? "text-foreground" : "text-muted"
                    }`}
                  >
                    {m.revenue > 0 ? m.revenue.toLocaleString() : "-"}
                  </span>
                  <div
                    className="w-full flex items-end justify-center rounded-t-lg overflow-hidden bg-surface-hover/60"
                    style={{ height: "100%" }}
                    title={`${monthLabel(m.month)}: ${m.revenue} ج.م`}
                  >
                    <div
                      className={`w-full rounded-t-md transition-all duration-700 ${
                        isCurrent ? "bg-emerald-600 dark:bg-emerald-500" : "bg-emerald-500/40 hover:bg-emerald-500/60"
                      }`}
                      style={{ height: `${Math.max(h, 4)}%` }}
                    ></div>
                  </div>
                  <div className="flex flex-col items-center gap-0.5">
                    {isCurrent && (
                      <span className="text-[8px] font-black text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 px-1.5 py-0.2 rounded-md">
                        الحالي
                      </span>
                    )}
                    <span className="text-[10px] font-bold text-muted truncate max-w-12">
                      {monthLabel(m.month)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Quiz Performance Ring */}
        <div className="lg:col-span-2 p-5 rounded-2xl bg-surface border border-border-ui shadow-xs space-y-4">
          <div className="border-b border-border-ui/60 pb-3">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-sky-600" />
              <h3 className="text-sm font-black text-foreground">أداء الاختبارات</h3>
            </div>
            <p className="text-[11px] text-muted font-medium mt-0.5">نسبة النجاح ومؤشرات تقييم الطلاب</p>
          </div>

          <div className="flex flex-col items-center pt-2">
            <div
              className="w-32 h-32 rounded-full flex items-center justify-center shadow-xs"
              style={{
                background: `conic-gradient(#0284c7 ${quizPct * 3.6}deg, var(--color-surface-hover, #f1f5f9) 0deg)`,
              }}
            >
              <div className="w-24 h-24 rounded-full bg-surface border border-border-ui flex flex-col items-center justify-center shadow-inner">
                <span className="text-2xl font-black text-foreground tabular-nums">{quizPct}%</span>
                <span className="text-[9px] font-bold text-muted">نسبة النجاح</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 w-full mt-4">
              {[
                { label: "محاولات", value: overview.quizAttempts || 0 },
                { label: "متوسط الدرجة", value: `${overview.averageScore || 0}%` },
                { label: "بانتظار التصحيح", value: overview.needsGrading || 0 },
              ].map((s, i) => (
                <div key={i} className="bg-surface-hover/70 border border-border-ui/60 rounded-xl py-2.5 text-center">
                  <p className="text-sm font-black text-foreground tabular-nums">{s.value}</p>
                  <p className="text-[10px] font-bold text-muted mt-0.5">{s.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ===== 5. ENROLLMENTS CHART + COURSES RANKING ===== */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        {/* Enrollments Monthly Chart */}
        <div className="lg:col-span-2 p-5 rounded-2xl bg-surface border border-border-ui shadow-xs space-y-4">
          <div className="border-b border-border-ui/60 pb-3">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-600" />
              <h3 className="text-sm font-black text-foreground">انضمام الطلاب</h3>
            </div>
            <p className="text-[11px] text-muted font-medium mt-0.5">اشتراكات جديدة شهرياً</p>
          </div>

          <div className="flex items-end justify-between gap-2 h-40 pt-2">
            {enrollmentMonths.map((m: any, i: number) => {
              const h = (m.enrollments / maxEnr) * 100;
              const isCurrent = i === enrollmentMonths.length - 1;
              return (
                <div key={i} className="flex-1 flex flex-col items-center gap-2 min-w-0">
                  <span
                    className={`text-[10px] font-black tabular-nums ${
                      m.enrollments > 0 ? "text-foreground" : "text-muted"
                    }`}
                  >
                    {m.enrollments > 0 ? m.enrollments : "-"}
                  </span>
                  <div
                    className="w-full flex items-end justify-center rounded-t-lg overflow-hidden bg-surface-hover/60"
                    style={{ height: "100%" }}
                  >
                    <div
                      className={`w-full rounded-t-md transition-all duration-700 ${
                        isCurrent ? "bg-indigo-600 dark:bg-indigo-500" : "bg-indigo-500/40 hover:bg-indigo-500/60"
                      }`}
                      style={{ height: `${Math.max(h, 4)}%` }}
                    ></div>
                  </div>
                  <span
                    className={`text-[10px] font-bold ${
                      isCurrent ? "text-indigo-600 dark:text-indigo-400" : "text-muted"
                    } truncate max-w-12`}
                  >
                    {monthLabel(m.month)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Top Courses Ranking Table */}
        <div className="lg:col-span-3 p-5 rounded-2xl bg-surface border border-border-ui shadow-xs space-y-4">
          <div className="flex items-start justify-between gap-3 border-b border-border-ui/60 pb-3">
            <div>
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-amber-500" />
                <h3 className="text-sm font-black text-foreground">أداء وترتيب الدورات</h3>
              </div>
              <p className="text-[11px] text-muted font-medium mt-0.5">ترتيب حسب الإيرادات، معدل الإنجاز، والتقييم</p>
            </div>
            <Link
              href="/dashboard/courses"
              className="text-xs font-bold text-primary-600 dark:text-primary-400 hover:underline flex items-center gap-0.5"
            >
              <span>إدارة الدورات</span>
              <ChevronLeft className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-3">
            {courses.slice(0, 5).map((c: any, i: number) => (
              <div
                key={c.id}
                className="flex items-center gap-3 p-2.5 rounded-xl bg-surface-hover/50 border border-border-ui/50 text-xs"
              >
                <span
                  className={`w-7 h-7 rounded-lg flex items-center justify-center font-black text-xs shrink-0 ${
                    i === 0
                      ? "bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30"
                      : i === 1
                      ? "bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30"
                      : "bg-surface text-muted border border-border-ui"
                  }`}
                >
                  {i + 1}
                </span>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-bold text-foreground truncate">{c.title}</span>
                    <span className="font-black text-emerald-600 dark:text-emerald-400 tabular-nums shrink-0">
                      {(c.revenue || 0).toLocaleString()} ج.م
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-[10px] text-muted">
                    <div className="flex-1 bg-border-ui/60 rounded-full h-1.5 overflow-hidden">
                      <div
                        className="bg-primary-600 h-1.5 rounded-full transition-all duration-700"
                        style={{ width: `${c.completionRate || 0}%` }}
                      ></div>
                    </div>
                    <span className="shrink-0">{c.completionRate || 0}% إنجاز</span>
                    <span className="shrink-0 font-bold text-foreground">
                      {c.activeStudents ?? c.students ?? 0} طالب
                    </span>
                    {((c.ratingCount ?? 0) > 0 || (c.averageRating ?? c.ratingAvg) > 0) && (
                      <Stars rating={Math.round(c.averageRating ?? c.ratingAvg ?? 0)} size={11} />
                    )}
                  </div>
                </div>
              </div>
            ))}

            {courses.length === 0 && (
              <p className="text-xs text-muted text-center py-6">لا توجد محاضرات منشورة بعد</p>
            )}
          </div>
        </div>
      </div>

      {/* ===== 6. RATINGS DISTRIBUTION + REVIEWS ===== */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        {/* Rating Distribution */}
        <div className="lg:col-span-2 p-5 rounded-2xl bg-surface border border-border-ui shadow-xs space-y-4">
          <div className="border-b border-border-ui/60 pb-3">
            <div className="flex items-center gap-2">
              <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
              <h3 className="text-sm font-black text-foreground">توزيع التقييمات</h3>
            </div>
            <p className="text-[11px] text-muted font-medium mt-0.5">معدل رضا الطلاب على جودة الشرح</p>
          </div>

          <div className="flex items-center gap-5 pt-2">
            <div className="text-center shrink-0">
              <p className="text-3xl font-black text-foreground tabular-nums">
                {(overview.averageRating || 0).toFixed(1)}
              </p>
              <div className="flex justify-center mt-1">
                <Stars rating={Math.round(overview.averageRating || 0)} size={14} />
              </div>
              <p className="text-[10px] font-bold text-muted mt-1">{overview.reviewCount || 0} تقييم</p>
            </div>

            <div className="flex-1 space-y-1.5">
              {ratingRows.map((row) => (
                <div key={row.rating} className="flex items-center gap-2">
                  <span className="text-[10px] font-bold text-muted w-3 shrink-0">{row.rating}</span>
                  <div className="flex-1 bg-surface-hover rounded-full h-1.5 overflow-hidden">
                    <div
                      className={`h-1.5 rounded-full ${
                        row.rating >= 4 ? "bg-amber-500" : row.rating === 3 ? "bg-amber-400" : "bg-amber-300"
                      }`}
                      style={{ width: `${(row.count / distMax) * 100}%` }}
                    ></div>
                  </div>
                  <span className="text-[10px] font-black text-foreground tabular-nums w-4 text-end">
                    {row.count}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Reviews Cards List */}
        <div className="lg:col-span-3 p-5 rounded-2xl bg-surface border border-border-ui shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-border-ui/60 pb-3">
            <div className="flex items-center gap-2">
              <Star className="w-4 h-4 text-amber-500" />
              <h3 className="text-sm font-black text-foreground">تقييمات وآراء الطلاب</h3>
            </div>
            <span className="text-xs font-bold text-muted bg-surface-hover px-2.5 py-0.5 rounded-md border border-border-ui">
              {reviews.length} تقييم
            </span>
          </div>

          {reviews.length === 0 ? (
            <p className="text-xs text-muted text-center py-6">لم يقم الطلاب بإضافة تقييمات بعد.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-72 overflow-y-auto pe-1">
              {reviews.map((rev, i) => {
                const name =
                  rev.studentName ||
                  (rev.student ? `${rev.student.firstName} ${rev.student.lastName}` : "طالب");
                return (
                  <div
                    key={rev.id}
                    className="p-3 rounded-xl bg-surface-hover/50 border border-border-ui/50 text-xs space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                            AVATAR_COLORS[i % AVATAR_COLORS.length]
                          }`}
                        >
                          {name.charAt(0)}
                        </span>
                        <div className="min-w-0">
                          <p className="font-bold text-foreground truncate">{name}</p>
                          <p className="text-[10px] text-muted truncate">{rev.course?.title || "دورة"}</p>
                        </div>
                      </div>
                      <Stars rating={rev.rating} size={11} />
                    </div>

                    {rev.comment && (
                      <p className="text-[11px] text-muted italic line-clamp-2 bg-surface p-1.5 rounded-md border border-border-ui/40">
                        «{rev.comment}»
                      </p>
                    )}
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