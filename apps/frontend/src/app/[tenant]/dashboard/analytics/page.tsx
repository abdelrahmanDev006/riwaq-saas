"use client";

import { useState, useEffect } from "react";
import api from "@/lib/api";

export default function AnalyticsPage() {
  const [analytics, setAnalytics] = useState<any>(null);
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [planLocked, setPlanLocked] = useState<string | null>(null);

  useEffect(() => { fetchAnalytics(); }, []);

  const fetchAnalytics = async () => {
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
    }
  };

  if (loading) return (
    <div className="flex min-h-[70vh] items-center justify-center">
      <div className="w-16 h-16 border-4 border-primary-500/30 border-t-primary-600 rounded-full animate-spin"></div>
    </div>
  );

  if (planLocked) return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="max-w-md w-full text-center space-y-5 bg-surface border border-border-ui rounded-3xl p-10">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-warning-500/10 text-warning-600 border border-warning-500/20 flex items-center justify-center text-3xl">🔒</div>
        <h1 className="text-2xl font-black text-foreground">التقارير المتقدمة</h1>
        <p className="text-sm font-bold text-muted leading-relaxed">{planLocked}</p>
        <a href={"/dashboard/subscription"} className="inline-block px-8 py-3 gradient-primary hover:gradient-primary-hover text-white rounded-xl font-black text-sm shadow-lg shadow-primary-500/25 transition-all">
          الرقي للباقة الاحترافية
        </a>
      </div>
    </div>
  );

  const mail = analytics?.overview;
  const maxRev = Math.max(...(analytics?.monthlyRevenue?.map((x: any) => x.revenue) || [0]), 1);

  return (
    <div className="space-y-8 max-w-7xl mx-auto animate-in fade-in duration-500">
      <div>
        <h1 className="text-3xl md:text-4xl font-black text-foreground tracking-tight">تحليلات وتقارير 📊</h1>
        <p className="text-sm text-muted font-medium mt-2">نظرة شاملة على أداء أكاديميتك.</p>
      </div>

      {/* Overview Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "طلاب هذا الشهر", value: `+${mail?.newStudentsThisMonth || 0}`, color: "text-emerald-600 dark:text-emerald-400" },
          { label: "نسبة نجاح الاختبارات", value: `${mail?.quizPassRate || 0}%`, color: "text-primary-600 dark:text-primary-400" },
          { label: "إجمالي الإيرادات", value: `${(mail?.totalRevenue || 0).toLocaleString()} ج.م`, color: "text-amber-600 dark:text-amber-400" },
          { label: "الطلاب النشطين", value: mail?.activeEnrollments || 0, color: "text-foreground" },
        ].map((stat, i) => (
          <div key={i} className="glass-card rounded-2xl p-5">
            <p className="text-[11px] font-bold text-muted">{stat.label}</p>
            <p className={`text-2xl font-black mt-1 ${stat.color}`}>{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Revenue Chart */}
        <div className="glass-panel rounded-[2rem] p-6 md:p-8">
          <h3 className="text-lg font-black text-foreground mb-6">الإيرادات الشهرية (آخر 6 أشهر)</h3>
          <div className="flex items-end justify-between gap-3 h-40">
            {(analytics?.monthlyRevenue || []).map((m: any, i: number) => {
              const h = (m.revenue / maxRev) * 100;
              return (
                <div key={i} className="flex-1 flex flex-col items-center gap-2">
                  <span className="text-xs font-black text-foreground">{m.revenue > 0 ? m.revenue : ""}</span>
                  <div className="w-full bg-primary-500/20 hover:bg-primary-500/40 rounded-t-xl transition-all cursor-pointer" style={{ height: `${Math.max(h, 2)}%` }} title={`${m.month}: ${m.revenue} ج.م`} />
                  <span className="text-[10px] font-bold text-muted">{m.month.slice(5)}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Top Courses */}
        <div className="glass-panel rounded-[2rem] p-6 md:p-8">
          <h3 className="text-lg font-black text-foreground mb-6">أعلى المحاضرات إيراداً</h3>
          <div className="space-y-4">
            {(analytics?.topCourses || []).map((c: any, i: number) => (
              <div key={i} className="flex items-center justify-between p-3 rounded-xl hover:bg-surface-hover transition-colors">
                <div className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-xl bg-primary-500/10 text-primary-600 flex items-center justify-center text-xs font-black">{i + 1}</span>
                  <span className="text-sm font-bold text-foreground">{c.title}</span>
                </div>
                <span className="text-sm font-black text-emerald-600 dark:text-emerald-400">{c.revenue} ج.م</span>
              </div>
            ))}
            {(!analytics?.topCourses || analytics.topCourses.length === 0) && (
              <p className="text-xs text-muted text-center py-6">لا توجد بيانات بعد</p>
            )}
          </div>
        </div>
      </div>

      {/* Course Progress */}
      <div className="glass-panel rounded-[2rem] p-6 md:p-8">
        <h3 className="text-lg font-black text-foreground mb-6">تقدم الطلاب حسب المحاضرة</h3>
        <div className="space-y-5">
          {(analytics?.courseProgress || []).map((c: any) => {
            const pct = c.totalLessons > 0 ? Math.round((c.completedLessons / Math.max(c.totalLessons * (c.students || 1), 1)) * 100) : 0;
            return (
              <div key={c.id}>
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm font-bold text-foreground">{c.title}</span>
                  <span className="text-xs font-black text-muted bg-surface-hover px-3 py-1 rounded-full">{c.students || 0} طالب</span>
                </div>
                <div className="w-full bg-surface-hover rounded-full h-2.5 overflow-hidden">
                  <div className="gradient-primary h-2.5 rounded-full transition-all duration-700" style={{ width: `${pct}%` }} />
</div>

      {/* Student Reviews */}
      <div className="glass-panel rounded-[2rem] p-6 md:p-8">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-black text-foreground">آراء وتقييمات الطلاب 🌟</h3>
          <span className="text-xs font-bold glass-card text-foreground px-4 py-1.5 rounded-full">{reviews.length} تقييم</span>
        </div>
        {reviews.length === 0 ? (
          <p className="text-xs text-muted text-center py-6">لم يقم الطلاب بإضافة تقييمات بعد.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {reviews.map((rev) => (
              <div key={rev.id} className="glass-card rounded-2xl p-5 space-y-3">
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="font-black text-foreground text-sm">
                      {rev.studentName || (rev.student ? `${rev.student.firstName} ${rev.student.lastName}` : "طالب")}
                    </h4>
                    <p className="text-[11px] font-bold text-muted">{rev.course?.title || "دورة"}</p>
                  </div>
                  <span className="flex items-center gap-1 bg-amber-500/10 text-amber-600 px-3 py-1 rounded-full font-black text-xs border border-amber-500/20">⭐ {rev.rating}</span>
                </div>
                <p className="text-xs text-foreground font-medium bg-surface-hover/50 p-3 rounded-xl border border-border-ui/50">{(rev.comment && rev.comment.length > 200) ? rev.comment.slice(0, 200) + "..." : rev.comment ? `"${rev.comment}"` : "لا يوجد نص."}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
            );
          })}
          {(!analytics?.courseProgress || analytics.courseProgress.length === 0) && (
            <p className="text-xs text-muted text-center py-6">لا توجد محاضرات منشورة بعد</p>
          )}
        </div>
      </div>
    </div>
  );
}