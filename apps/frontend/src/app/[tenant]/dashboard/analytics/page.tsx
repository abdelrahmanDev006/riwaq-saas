"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import api from "@/lib/api";
import PlanLockScreen from "@/components/PlanLockScreen";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricStrip, type MetricItem } from "@/components/ui/MetricStrip";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import StarRating from "@/components/ui/StarRating";
import {
  TrendingUp,
  Award,
  Star,
  RefreshCw,
  ChevronLeft,
  ArrowUpRight,
  ArrowDownRight,
  Users,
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
  "bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300 border border-primary-200 dark:border-primary-800",
  "bg-secondary-100 text-secondary-800 dark:bg-secondary-800 dark:text-secondary-200 border border-border-ui",
  "bg-info-50 text-info-700 dark:bg-info-950 dark:text-info-300 border border-info-200 dark:border-info-800",
  "bg-warning-50 text-warning-700 dark:bg-warning-950 dark:text-warning-300 border border-warning-200 dark:border-warning-800",
  "bg-success-50 text-success-700 dark:bg-success-950 dark:text-success-300 border border-success-200 dark:border-success-800",
];

const STATUS_META: Record<string, { label: string; variant: "success" | "warning" | "danger" | "default" }> = {
  APPROVED: {
    label: "مقبول ومعتمد",
    variant: "success",
  },
  PENDING: {
    label: "بانتظار المراجعة",
    variant: "warning",
  },
  REJECTED: {
    label: "مرفوض",
    variant: "danger",
  },
};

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
        <div className="h-16 bg-surface-hover rounded-xl border border-border-ui" />
        <div className="h-24 bg-surface-hover rounded-xl border border-border-ui" />
        <div className="h-72 bg-surface-hover rounded-xl border border-border-ui" />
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

  const distMax = Math.max(...ratingDistribution.map((g: any) => g._count?._all ?? 0), 1);
  const ratingRows = [5, 4, 3, 2, 1].map((r) => ({
    rating: r,
    count: ratingDistribution.find((g: any) => g.rating === r)?._count?._all ?? 0,
  }));

  const metrics: MetricItem[] = [
    {
      label: "إجمالي الإيرادات المحققة",
      value: `${(overview.totalRevenue || 0).toLocaleString("ar-EG")} ج.م`,
      delta: `${overview.approvedPayments || 0} عملية مقبولة`,
      tone: "positive",
    },
    {
      label: "تحويلات بانتظار المراجعة",
      value: (overview.pendingPayments || 0).toLocaleString("ar-EG"),
      delta: `${(overview.pendingRevenue || 0).toLocaleString("ar-EG")} ج.م معلق`,
      tone: overview.pendingPayments > 0 ? "warning" : "neutral",
    },
    {
      label: "الاشتراكات المفعلة",
      value: (overview.activeEnrollments || 0).toLocaleString("ar-EG"),
      delta: `+${overview.newStudentsThisMonth || 0} طالب جديد`,
      tone: "neutral",
    },
    {
      label: "وقت المشاهدة الإجمالي",
      value: `${((overview.totalWatchHours || 0) >= 1 ? overview.totalWatchHours : overview.totalWatchMinutes || 0).toLocaleString("ar-EG")} ${(overview.totalWatchHours || 0) >= 1 ? "ساعة" : "دقيقة"}`,
      delta: `${(overview.lessonCompletions || 0).toLocaleString("ar-EG")} درس مكتمل`,
      tone: "neutral",
    },
  ];

  const quizPct = overview.quizPassRate || 0;

  return (
    <div className="w-full space-y-8">
      {/* 1. Page Header */}
      <PageHeader
        title="التقارير والإحصائيات المتقدمة"
        description="مؤشرات تحليلية شاملة للإيرادات، ونسبة إنجاز الدروس، وأداء الاختبارات، ومعدلات رضا الطلاب."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setRefreshing(true);
              fetchAnalytics(true);
            }}
            disabled={refreshing}
            isLoading={refreshing}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>تحديث البيانات</span>
          </Button>
        }
      />

      {/* 2. Unified Metric Strip */}
      <MetricStrip items={metrics} ariaLabel="مؤشرات التقارير والإحصائيات" />

      {/* 3. Payment Status Breakdown */}
      {paymentBreakdown.length > 0 && (
        <section className="flex flex-wrap items-center gap-3 p-4 rounded-xl border border-border-ui bg-surface text-xs">
          <span className="font-bold text-muted pl-2">حالة التحصيلات:</span>
          {paymentBreakdown.map((s: any, i: number) => {
            const meta = STATUS_META[s.status] || {
              label: s.status,
              variant: "default" as const,
            };
            return (
              <Badge key={i} variant={meta.variant} dot>
                <span>{meta.label}</span>
                <span className="font-mono tabular-nums ms-1.5" dir="ltr">
                  ({s.count} · {(s.amount || 0).toLocaleString("ar-EG")} ج.م)
                </span>
              </Badge>
            );
          })}
        </section>
      )}

      {/* 4. Monthly Revenue Chart & Quiz Success */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 pt-2">
        {/* Monthly Revenue Chart */}
        <div className="lg:col-span-3 p-6 rounded-2xl bg-surface border border-border-ui space-y-4">
          <div className="flex items-start justify-between gap-3 border-b border-border-ui pb-3.5">
            <div>
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-success-600 dark:text-success-400" />
                <h3 className="text-sm font-bold text-foreground">الإيرادات الشهرية</h3>
              </div>
              <p className="text-xs text-muted mt-0.5">صافي التحصيلات المقبولة شهرياً</p>
            </div>

            {growthPct !== null && (
              <Badge variant={monthDelta >= 0 ? "success" : "danger"}>
                {monthDelta >= 0 ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                <span className="font-mono tabular-nums">{Math.abs(growthPct)}% مقارنة بالشهر السابق</span>
              </Badge>
            )}
          </div>

          <div className="flex items-end justify-between gap-2.5 h-48 pt-4">
            {revenueMonths.map((m: any, i: number) => {
              const h = (m.revenue / maxRev) * 100;
              const isCurrent = i === revenueMonths.length - 1;
              return (
                <div key={i} className="flex-1 flex flex-col items-center gap-2 min-w-0">
                  <span
                    className={`text-[10px] font-bold font-mono tabular-nums ${
                      m.revenue > 0 ? "text-foreground" : "text-muted"
                    }`}
                  >
                    {m.revenue > 0 ? m.revenue.toLocaleString("ar-EG") : "-"}
                  </span>
                  <div
                    className="w-full flex items-end justify-center rounded-t-md overflow-hidden bg-surface-hover"
                    style={{ height: "100%" }}
                    title={`${monthLabel(m.month)}: ${m.revenue} ج.م`}
                  >
                    <div
                      className={`w-full rounded-t-md transition-all duration-300 ${
                        isCurrent ? "bg-primary-600" : "bg-primary-300 dark:bg-primary-800"
                      }`}
                      style={{ height: `${Math.max(h, 4)}%` }}
                    />
                  </div>
                  <div className="flex flex-col items-center gap-0.5">
                    {isCurrent && (
                      <span className="text-[9px] font-bold text-primary-700 dark:text-primary-300 bg-primary-50 dark:bg-primary-950 px-1 py-0.2 rounded">
                        الحالي
                      </span>
                    )}
                    <span className="text-[10px] font-medium text-muted truncate max-w-12">
                      {monthLabel(m.month)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Quiz Performance */}
        <div className="lg:col-span-2 p-6 rounded-2xl bg-surface border border-border-ui space-y-4">
          <div className="border-b border-border-ui pb-3.5">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-primary-600" />
              <h3 className="text-sm font-bold text-foreground">أداء الاختبارات</h3>
            </div>
            <p className="text-xs text-muted mt-0.5">نسبة النجاح ومؤشرات تقييم الطلاب</p>
          </div>

          <div className="flex flex-col items-center pt-2">
            <div
              className="w-32 h-32 rounded-full flex items-center justify-center"
              style={{
                background: `conic-gradient(var(--color-primary-600, #2563eb) ${quizPct * 3.6}deg, var(--color-surface-hover, #f1f5f9) 0deg)`,
              }}
            >
              <div className="w-24 h-24 rounded-full bg-surface border border-border-ui flex flex-col items-center justify-center">
                <span className="text-2xl font-black text-foreground font-mono tabular-nums">{quizPct}%</span>
                <span className="text-[10px] font-bold text-muted">نسبة النجاح</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 w-full mt-5">
              {[
                { label: "محاولات", value: overview.quizAttempts || 0 },
                { label: "متوسط الدرجة", value: `${overview.averageScore || 0}%` },
                { label: "بانتظار التصحيح", value: overview.needsGrading || 0 },
              ].map((s, i) => (
                <div key={i} className="bg-surface-hover border border-border-ui rounded-xl py-2.5 text-center">
                  <p className="text-sm font-black text-foreground font-mono tabular-nums">{s.value}</p>
                  <p className="text-[10px] font-medium text-muted mt-0.5">{s.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 5. Enrollments & Course Ranking */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Enrollments Monthly Chart */}
        <div className="lg:col-span-2 p-6 rounded-2xl bg-surface border border-border-ui space-y-4">
          <div className="border-b border-border-ui pb-3.5">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-primary-600" />
              <h3 className="text-sm font-bold text-foreground">انضمام الطلاب</h3>
            </div>
            <p className="text-xs text-muted mt-0.5">اشتراكات جديدة شهرياً</p>
          </div>

          <div className="flex items-end justify-between gap-2.5 h-44 pt-2">
            {enrollmentMonths.map((m: any, i: number) => {
              const h = (m.enrollments / maxEnr) * 100;
              const isCurrent = i === enrollmentMonths.length - 1;
              return (
                <div key={i} className="flex-1 flex flex-col items-center gap-2 min-w-0">
                  <span
                    className={`text-[10px] font-bold font-mono tabular-nums ${
                      m.enrollments > 0 ? "text-foreground" : "text-muted"
                    }`}
                  >
                    {m.enrollments > 0 ? m.enrollments : "-"}
                  </span>
                  <div
                    className="w-full flex items-end justify-center rounded-t-md overflow-hidden bg-surface-hover"
                    style={{ height: "100%" }}
                  >
                    <div
                      className={`w-full rounded-t-md transition-all duration-300 ${
                        isCurrent ? "bg-primary-600" : "bg-primary-300 dark:bg-primary-800"
                      }`}
                      style={{ height: `${Math.max(h, 4)}%` }}
                    />
                  </div>
                  <span
                    className={`text-[10px] font-medium ${
                      isCurrent ? "text-primary-600 dark:text-primary-400 font-bold" : "text-muted"
                    } truncate max-w-12 font-mono`}
                  >
                    {monthLabel(m.month)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Top Courses Ranking */}
        <div className="lg:col-span-3 p-6 rounded-2xl bg-surface border border-border-ui space-y-4">
          <div className="flex items-start justify-between gap-3 border-b border-border-ui pb-3.5">
            <div>
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-warning-600" />
                <h3 className="text-sm font-bold text-foreground">أداء وترتيب الدورات</h3>
              </div>
              <p className="text-xs text-muted mt-0.5">ترتيب حسب الإيرادات، معدل الإنجاز، والتقييم</p>
            </div>
            <Link
              href="/dashboard/courses"
              className="text-xs font-bold text-primary-600 hover:underline flex items-center gap-0.5"
            >
              <span>إدارة الدورات</span>
              <ChevronLeft className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-2.5">
            {courses.slice(0, 5).map((c: any, i: number) => (
              <div
                key={c.id}
                className="flex items-center gap-3 p-3 rounded-xl bg-surface-hover border border-border-ui text-xs"
              >
                <span
                  className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                    i === 0
                      ? "bg-primary-600 text-white font-mono"
                      : "bg-surface text-muted border border-border-ui font-mono"
                  }`}
                >
                  {i + 1}
                </span>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="font-bold text-foreground truncate text-xs">{c.title}</span>
                    <span className="font-bold text-primary-600 dark:text-primary-400 font-mono tabular-nums shrink-0">
                      {(c.revenue || 0).toLocaleString("ar-EG")} ج.م
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-[11px] text-muted">
                    <div className="flex-1 bg-border-ui rounded-full h-1.5 overflow-hidden">
                      <div
                        className="bg-primary-600 h-1.5 rounded-full transition-all duration-300"
                        style={{ width: `${c.completionRate || 0}%` }}
                      />
                    </div>
                    <span className="shrink-0 font-mono">{c.completionRate || 0}% إنجاز</span>
                    <span className="shrink-0 font-medium text-foreground font-mono">
                      {c.activeStudents ?? c.students ?? 0} طالب
                    </span>
                    {((c.ratingCount ?? 0) > 0 || (c.averageRating ?? c.ratingAvg) > 0) && (
                      <StarRating value={Math.round(c.averageRating ?? c.ratingAvg ?? 0)} size={11} />
                    )}
                  </div>
                </div>
              </div>
            ))}

            {courses.length === 0 && (
              <p className="text-xs text-muted text-center py-6">لا توجد دورات منشورة بعد</p>
            )}
          </div>
        </div>
      </div>

      {/* 6. Ratings Distribution & Reviews */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Rating Distribution */}
        <div className="lg:col-span-2 p-6 rounded-2xl bg-surface border border-border-ui space-y-4">
          <div className="border-b border-border-ui pb-3.5">
            <div className="flex items-center gap-2">
              <Star className="w-4 h-4 text-warning-500 fill-warning-500" />
              <h3 className="text-sm font-bold text-foreground">توزيع التقييمات</h3>
            </div>
            <p className="text-xs text-muted mt-0.5">معدل رضا الطلاب على جودة الشرح</p>
          </div>

          <div className="flex items-center gap-5 pt-2">
            <div className="text-center shrink-0">
              <p className="text-3xl font-black text-foreground font-mono tabular-nums">
                {(overview.averageRating || 0).toFixed(1)}
              </p>
              <div className="flex justify-center mt-1">
                <StarRating value={Math.round(overview.averageRating || 0)} size={14} />
              </div>
              <p className="text-xs font-medium text-muted mt-1 font-mono">{overview.reviewCount || 0} تقييم</p>
            </div>

            <div className="flex-1 space-y-1.5">
              {ratingRows.map((row) => (
                <div key={row.rating} className="flex items-center gap-2">
                  <span className="text-[10px] font-bold text-muted w-3 shrink-0 font-mono">{row.rating}</span>
                  <div className="flex-1 bg-surface-hover rounded-full h-1.5 overflow-hidden">
                    <div
                      className="h-1.5 rounded-full bg-warning-500"
                      style={{ width: `${(row.count / distMax) * 100}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-bold text-foreground font-mono tabular-nums w-4 text-end">
                    {row.count}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Reviews Cards List */}
        <div className="lg:col-span-3 p-6 rounded-2xl bg-surface border border-border-ui space-y-4">
          <div className="flex items-center justify-between border-b border-border-ui pb-3.5">
            <div className="flex items-center gap-2">
              <Star className="w-4 h-4 text-warning-500" />
              <h3 className="text-sm font-bold text-foreground">تقييمات وآراء الطلاب</h3>
            </div>
            <Badge variant="default">
              {reviews.length} تقييم
            </Badge>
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
                    className="p-3.5 rounded-xl bg-surface-hover border border-border-ui text-xs space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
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
                      <StarRating value={rev.rating} size={11} />
                    </div>

                    {rev.comment && (
                      <p className="text-xs text-muted leading-relaxed italic line-clamp-2 bg-surface p-2 rounded-lg border border-border-ui">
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
