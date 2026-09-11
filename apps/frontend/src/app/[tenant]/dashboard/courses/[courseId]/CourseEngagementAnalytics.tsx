"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import api from "@/lib/api";
import { Lock, Sparkles, Crown, ArrowLeft } from "lucide-react";

interface LessonStat {
  id: string;
  title: string;
  moduleId: string;
  moduleTitle: string;
  order: number;
  isFreePreview: boolean;
  hasVideo: boolean;
  viewersCount: number;
  totalWatchedSeconds: number;
  totalWatchedMinutes: number;
  completedCount: number;
  completionRate: number;
}

interface StudentProgress {
  id: string;
  name: string;
  email: string;
  phoneNumber: string;
  avatarUrl: string | null;
  studentCode: string | null;
  isEnrolled: boolean;
  enrolledAt: string | null;
  totalWatchedSeconds: number;
  totalWatchedMinutes: number;
  completedLessonsCount: number;
  progressPercent: number;
  lastWatchedAt: string;
}

interface CourseAnalyticsData {
  course: {
    id: string;
    title: string;
    price: number;
    isPublished: boolean;
    totalLessons: number;
    enrolledStudentsCount: number;
  };
  summary: {
    uniqueViewers: number;
    totalWatchedSeconds: number;
    totalWatchedMinutes: number;
    totalWatchedHours: number;
    avgWatchedSecondsPerStudent: number;
    avgWatchedMinutesPerStudent: number;
    completionPercentage: number;
    totalCompletions: number;
  };
  lessons: LessonStat[];
  students: StudentProgress[];
}

function formatWatchTimeKPI(seconds: number) {
  if (!seconds || seconds <= 0) {
    return { value: "0", unit: "دقيقة", subtitle: "لم تبدأ المشاهدة بعد" };
  }
  if (seconds < 60) {
    return { value: `${seconds}`, unit: "ثانية", subtitle: "أقل من دقيقة" };
  }
  const hours = seconds / 3600;
  if (hours >= 1) {
    const roundedHours = Number(hours.toFixed(1));
    const mins = Math.round(seconds / 60);
    return { value: `${roundedHours}`, unit: "ساعة", subtitle: `(${mins.toLocaleString("ar-EG")} دقيقة إجمالية)` };
  }
  const minutes = Math.round(seconds / 60);
  return { value: `${minutes}`, unit: "دقيقة", subtitle: `${seconds.toLocaleString("ar-EG")} ثانية إجمالية` };
}

function formatCompactWatchTime(seconds: number) {
  if (!seconds || seconds <= 0) return "0 دقيقة";
  if (seconds < 60) return `${seconds} ثانية`;
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remSec = seconds % 60;
  if (hours > 0) {
    return minutes > 0 ? `${hours} س و ${minutes} د` : `${hours} ساعة`;
  }
  return remSec > 0 ? `${minutes} د و ${remSec} ث` : `${minutes} دقيقة`;
}

export default function CourseEngagementAnalytics({ courseId }: { courseId: string }) {
  const [data, setData] = useState<CourseAnalyticsData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isPlanLocked, setIsPlanLocked] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [filterStatus, setFilterStatus] = useState<"ALL" | "COMPLETED" | "IN_PROGRESS" | "NOT_STARTED">("ALL");

  const fetchAnalytics = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      setIsPlanLocked(false);
      const res = await api.get(`/tenant/courses/${courseId}/analytics`);
      setData(res.data);
    } catch (err: any) {
      if (err?.response?.data?.code === "PLAN_UPGRADE_REQUIRED" || err?.response?.status === 403) {
        setIsPlanLocked(true);
      } else {
        setError(err?.response?.data?.error || "تعذر تحميل إحصائيات الكورس.");
      }
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  if (loading) {
    return (
      <div className="p-8 space-y-6 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-slate-100 dark:bg-slate-800/60 rounded-2xl border border-slate-200/80 dark:border-slate-800" />
          ))}
        </div>
        <div className="h-64 bg-slate-100 dark:bg-slate-800/60 rounded-3xl border border-slate-200/80 dark:border-slate-800" />
        <div className="h-80 bg-slate-100 dark:bg-slate-800/60 rounded-3xl border border-slate-200/80 dark:border-slate-800" />
      </div>
    );
  }

  if (isPlanLocked) {
    return (
      <div className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-b from-primary-950/20 via-surface to-surface border-2 border-primary-500/30 p-8 md:p-14 shadow-2xl text-center space-y-8 animate-in fade-in zoom-in-95 duration-400 max-w-4xl mx-auto my-6">
        {/* Background glow */}
        <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-96 h-96 bg-primary-500/15 rounded-full blur-3xl pointer-events-none" />

        {/* Crown & Lock Icon */}
        <div className="relative mx-auto w-20 h-20 rounded-3xl bg-gradient-to-tr from-amber-500 to-primary-600 p-0.5 shadow-xl shadow-primary-500/20">
          <div className="w-full h-full bg-surface rounded-[22px] flex items-center justify-center relative">
            <Lock className="w-9 h-9 text-amber-500" />
            <Crown className="w-5 h-5 text-amber-400 absolute -top-2 -right-2 animate-bounce" />
          </div>
        </div>

        {/* Header Titles */}
        <div className="space-y-3 max-w-xl mx-auto">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-xs font-black">
            <Sparkles className="w-3.5 h-3.5" />
            <span>ميزة حصرية في باقة PRO فما فوق</span>
          </div>
          <h2 className="text-2xl md:text-4xl font-black text-foreground tracking-tight leading-tight">
            تحليلات المشاهدة وتفاعل الطلاب المتقدمة
          </h2>
          <p className="text-sm md:text-base text-muted leading-relaxed font-medium">
            اكتشف سلوك طلابك بدقة متناهية، واعرف بالضبط من يشاهد دروسك وكم دقيقة يقضيها كل طالب ونسب الإكمال لكل محاضرة.
          </p>
        </div>

        {/* Features Preview Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-right max-w-3xl mx-auto">
          <div className="p-5 rounded-2xl bg-surface-hover/80 border border-border-ui space-y-2">
            <div className="w-8 h-8 rounded-xl bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center font-bold text-sm">
              ️
            </div>
            <h4 className="text-xs font-black text-foreground">تتبع المشاهدات بالثواني والدقائق</h4>
            <p className="text-[11px] text-muted leading-relaxed">
              معرفة دقائق المشاهدة الإجمالية للكورس ولكل درس على حدة لحظة بلحظة.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-surface-hover/80 border border-border-ui space-y-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold text-sm">
              
            </div>
            <h4 className="text-xs font-black text-foreground">سجل تفصيلي لكل طالب</h4>
            <p className="text-[11px] text-muted leading-relaxed">
              جدول ذكي يوضح وقت مشاهدة كل طالب، ونسبة إنجازه، وآخر موعد نشاط.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-surface-hover/80 border border-border-ui space-y-2">
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold text-sm">
              
            </div>
            <h4 className="text-xs font-black text-foreground">معدلات إكمال الدروس</h4>
            <p className="text-[11px] text-muted leading-relaxed">
              إحصائيات تفصيلية لمعدل إنهاء كل درس لتحديد أكثر الدروس جذباً لطلابك.
            </p>
          </div>
        </div>

        {/* Action Button */}
        <div className="pt-2">
          <Link
            href="/dashboard/subscription"
            className="inline-flex items-center gap-3 px-8 py-4 rounded-2xl bg-gradient-to-r from-primary-600 to-indigo-600 hover:from-primary-500 hover:to-indigo-500 text-white font-black text-sm shadow-xl shadow-primary-500/25 hover:shadow-2xl hover:shadow-primary-500/35 hover:-translate-y-0.5 transition-all"
          >
            <span>ترقية باقتي إلى PRO وتفعيل الإحصائيات الآن</span>
            <ArrowLeft className="w-4 h-4 rtl:rotate-0" />
          </Link>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-12 text-center bg-danger-500/5 dark:bg-danger-500/10 rounded-3xl border border-danger-500/20 max-w-lg mx-auto my-8 space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-danger-500/20 text-danger-500 flex items-center justify-center mx-auto text-2xl font-bold">
          !
        </div>
        <h3 className="text-lg font-black text-slate-900 dark:text-white">حدث خطأ</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">{error || "لم نتمكن من جلب البيانات"}</p>
        <button
          onClick={fetchAnalytics}
          className="px-5 py-2.5 bg-primary-600 hover:bg-primary-500 text-white font-bold text-xs rounded-xl shadow-md transition-transform active:scale-95 cursor-pointer"
        >
          إعادة المحاولة
        </button>
      </div>
    );
  }

  const { summary, lessons, students, course } = data;

  const filteredStudents = students.filter((s) => {
    const query = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !query ||
      s.name.toLowerCase().includes(query) ||
      s.email.toLowerCase().includes(query) ||
      s.phoneNumber.includes(query) ||
      (s.studentCode && s.studentCode.toLowerCase().includes(query));

    if (!matchesSearch) return false;

    if (filterStatus === "COMPLETED") return s.progressPercent === 100;
    if (filterStatus === "IN_PROGRESS") return s.progressPercent > 0 && s.progressPercent < 100;
    if (filterStatus === "NOT_STARTED") return s.progressPercent === 0;
    return true;
  });

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* 1. KPI Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Unique Viewers */}
        <div className="bg-white dark:bg-slate-900/90 p-5 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-500/10 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center text-xl font-bold flex-shrink-0">
            
          </div>
          <div>
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">إجمالي المشاهدين</p>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="text-2xl font-black text-slate-900 dark:text-white">{summary.uniqueViewers}</span>
              <span className="text-xs font-bold text-slate-400">طالب</span>
            </div>
            <p className="text-[10px] text-slate-400 mt-0.5">
              من أصل {course.enrolledStudentsCount} طالب مشترك
            </p>
          </div>
        </div>

        {/* Total Watch Time */}
        <div className="bg-white dark:bg-slate-900/90 p-5 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-500/10 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center text-xl font-bold flex-shrink-0">
            ️
          </div>
          <div>
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">إجمالي وقت المشاهدة</p>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="text-2xl font-black text-slate-900 dark:text-white">
                {formatWatchTimeKPI(summary.totalWatchedSeconds).value}
              </span>
              <span className="text-xs font-bold text-slate-400">
                {formatWatchTimeKPI(summary.totalWatchedSeconds).unit}
              </span>
            </div>
            <p className="text-[10px] text-slate-400 mt-0.5">
              {formatWatchTimeKPI(summary.totalWatchedSeconds).subtitle}
            </p>
          </div>
        </div>

        {/* Avg Watch Time Per Student */}
        <div className="bg-white dark:bg-slate-900/90 p-5 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-purple-500/10 dark:bg-purple-500/20 text-purple-600 dark:text-purple-400 flex items-center justify-center text-xl font-bold flex-shrink-0">
            
          </div>
          <div>
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">متوسط وقت الطالب</p>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="text-2xl font-black text-slate-900 dark:text-white">
                {formatWatchTimeKPI(summary.avgWatchedSecondsPerStudent).value}
              </span>
              <span className="text-xs font-bold text-slate-400">
                {formatWatchTimeKPI(summary.avgWatchedSecondsPerStudent).unit}
              </span>
            </div>
            <p className="text-[10px] text-slate-400 mt-0.5">
              {summary.uniqueViewers > 0 ? "لكل طالب بدأ المشاهدة" : "لم تبدأ مشاهدات بعد"}
            </p>
          </div>
        </div>

        {/* Completion Rate */}
        <div className="bg-white dark:bg-slate-900/90 p-5 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-xl font-bold flex-shrink-0">
            
          </div>
          <div>
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">معدل إكمال الكورس</p>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span className="text-2xl font-black text-slate-900 dark:text-white">{summary.completionPercentage}%</span>
              <span className="text-xs font-bold text-slate-400">إنجاز</span>
            </div>
            <p className="text-[10px] text-slate-400 mt-0.5">
              {summary.totalCompletions} درس تم إنهاؤه بالكامل
            </p>
          </div>
        </div>
      </div>

      {/* 2. Per-Lesson Breakdown Section */}
      <div className="bg-white dark:bg-slate-900/90 rounded-3xl border border-slate-200/90 dark:border-slate-800 p-6 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800/80 pb-4">
          <div>
            <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <span> إحصائيات كل درس في الكورس</span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-primary-500/10 text-primary-600 dark:text-primary-400 font-bold border border-primary-500/20">
                {lessons.length} درس
              </span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              تتبع نسبة المشاهدات والإكمال ومجموع الدقائق لكل محاضرة على حدة
            </p>
          </div>
        </div>

        {lessons.length === 0 ? (
          <p className="text-xs text-center py-8 text-slate-400">لا توجد دروس مضافة في هذا الكورس حتى الآن.</p>
        ) : (
          <div className="space-y-3">
            {lessons.map((lesson, idx) => (
              <div
                key={lesson.id}
                className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800/70 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all hover:border-primary-500/30"
              >
                <div className="flex items-center gap-3.5 min-w-[240px]">
                  <span className="w-8 h-8 rounded-xl bg-slate-200 dark:bg-slate-700/80 text-slate-700 dark:text-slate-300 flex items-center justify-center font-black text-xs flex-shrink-0">
                    {idx + 1}
                  </span>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white line-clamp-1">
                      {lesson.title}
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-0.5">
                      <span>{lesson.moduleTitle}</span>
                      {lesson.isFreePreview && (
                        <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold">
                          معاينة مجانية
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                {/* Stats Pills & Progress */}
                <div className="flex flex-wrap items-center gap-4 md:gap-6 flex-1 justify-between md:justify-end">
                  {/* Viewers */}
                  <div className="text-center min-w-[70px]">
                    <p className="text-[10px] font-bold text-slate-400">المشاهدات</p>
                    <p className="text-sm font-black text-slate-900 dark:text-white mt-0.5">
                      {lesson.viewersCount}{" "}
                      <span className="text-[10px] font-normal text-slate-400">طالب</span>
                    </p>
                  </div>

                  {/* Watch Time */}
                  <div className="text-center min-w-[80px]">
                    <p className="text-[10px] font-bold text-slate-400">وقت المشاهدة</p>
                    <p className="text-sm font-black text-primary-600 dark:text-primary-400 mt-0.5">
                      {formatCompactWatchTime(lesson.totalWatchedSeconds)}
                    </p>
                  </div>

                  {/* Completions */}
                  <div className="text-center min-w-[70px]">
                    <p className="text-[10px] font-bold text-slate-400">أكملوا الدرس</p>
                    <p className="text-sm font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                      {lesson.completedCount}
                    </p>
                  </div>

                  {/* Completion Rate Bar */}
                  <div className="w-full md:w-36 space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="text-slate-400 text-[10px]">نسبة الإكمال</span>
                      <span className="text-slate-900 dark:text-white font-mono">{lesson.completionRate}%</span>
                    </div>
                    <div className="h-2 w-full bg-slate-200 dark:bg-slate-700/80 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-primary-500 to-emerald-400 rounded-full transition-all duration-500"
                        style={{ width: `${Math.max(2, lesson.completionRate)}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. Detailed Student Watch Table */}
      <div className="bg-white dark:bg-slate-900/90 rounded-3xl border border-slate-200/90 dark:border-slate-800 p-6 shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800/80 pb-4">
          <div>
            <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
              <span>‍ سجل مشاهدات الطلاب وتفاعلهم</span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 font-bold border border-blue-500/20">
                {filteredStudents.length} طالب
              </span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              متابعة دقيقة لكل طالب: الوقت المقضي، عدد الدروس المكتملة، وتاريخ آخر مشاهدة
            </p>
          </div>

          {/* Search & Filter Bar */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:w-64">
              <input
                type="text"
                placeholder="بحث بالاسم أو الإيميل أو الهاتف..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-3 pr-9 py-2 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white rounded-xl focus:outline-none focus:border-primary-500 transition-colors"
              />
              <span className="absolute right-3 top-2.5 text-slate-400 text-xs pointer-events-none"></span>
            </div>

            <select
              value={filterStatus}
              onChange={(e: any) => setFilterStatus(e.target.value)}
              aria-label="تصفية الطلاب حسب حالة الإنجاز"
              className="py-2 px-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 font-bold rounded-xl focus:outline-none focus:border-primary-500 transition-colors cursor-pointer"
            >
              <option value="ALL">جميع الحالات</option>
              <option value="COMPLETED">أكمل الكورس 100%</option>
              <option value="IN_PROGRESS">قيد المشاهدة</option>
              <option value="NOT_STARTED">لم يبدأ بعد</option>
            </select>
          </div>
        </div>

        {filteredStudents.length === 0 ? (
          <div className="text-center py-12 text-slate-400 space-y-2">
            <p className="text-3xl"></p>
            <p className="text-xs font-bold">لا يوجد طلاب يطابقون خيارات البحث.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-bold">
                  <th className="pb-3 pr-2">الطالب</th>
                  <th className="pb-3 px-3">التواصل</th>
                  <th className="pb-3 px-3 text-center">وقت المشاهدة</th>
                  <th className="pb-3 px-3 text-center">الدروس المنجزة</th>
                  <th className="pb-3 px-3">نسبة الإنجاز</th>
                  <th className="pb-3 ps-2 text-start">آخر نشاط</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {filteredStudents.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors">
                    {/* Student Info */}
                    <td className="py-3.5 pr-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-primary-600 to-teal-400 text-white font-black flex items-center justify-center text-xs flex-shrink-0 shadow-sm">
                          {s.avatarUrl ? (
                            <img src={s.avatarUrl} alt={s.name} className="w-full h-full object-cover rounded-full" />
                          ) : (
                            s.name.charAt(0).toUpperCase()
                          )}
                        </div>
                        <div>
                          <p className="font-bold text-slate-900 dark:text-white line-clamp-1">{s.name}</p>
                          {s.studentCode && (
                            <span className="font-mono text-[10px] text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.2 rounded">
                              {s.studentCode}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Contact */}
                    <td className="py-3.5 px-3">
                      <p className="font-mono text-slate-600 dark:text-slate-300 text-[11px] line-clamp-1">{s.email}</p>
                      {s.phoneNumber && (
                        <p className="font-mono text-slate-400 text-[10px] mt-0.5">{s.phoneNumber}</p>
                      )}
                    </td>

                    {/* Watched Minutes */}
                    <td className="py-3.5 px-3 text-center">
                      <span className="font-black text-primary-600 dark:text-primary-400 font-mono text-sm">
                        {formatCompactWatchTime(s.totalWatchedSeconds)}
                      </span>
                    </td>

                    {/* Completed Lessons */}
                    <td className="py-3.5 px-3 text-center font-bold text-slate-700 dark:text-slate-300">
                      <span className="text-emerald-600 dark:text-emerald-400 font-mono font-black">{s.completedLessonsCount}</span>
                      <span className="text-slate-400"> / {course.totalLessons}</span>
                    </td>

                    {/* Progress Percentage */}
                    <td className="py-3.5 px-3 min-w-[120px]">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[10px] font-bold">
                          <span className="font-mono text-slate-700 dark:text-slate-300">{s.progressPercent}%</span>
                          {s.progressPercent === 100 && (
                            <span className="text-[9px] text-emerald-500 font-bold">مكتمل </span>
                          )}
                        </div>
                        <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-700/80 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              s.progressPercent === 100
                                ? "bg-emerald-500"
                                : s.progressPercent > 0
                                ? "bg-primary-500"
                                : "bg-transparent"
                            }`}
                            style={{ width: `${Math.max(s.progressPercent > 0 ? 5 : 0, s.progressPercent)}%` }}
                          />
                        </div>
                      </div>
                    </td>

                    {/* Last Activity */}
                    <td className="py-3.5 ps-2 text-start font-mono text-[11px] text-slate-400">
                      {new Date(s.lastWatchedAt).toLocaleDateString("ar-EG", {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
