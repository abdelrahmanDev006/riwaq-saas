"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import api from "@/lib/api";
import PlanLockScreen from "@/components/PlanLockScreen";
import { MetricStrip } from "@/components/ui/MetricStrip";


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
      <PlanLockScreen
        title="تحليلات المشاهدة وتفاعل الطلاب المتقدمة"
        description="اكتشف سلوك طلابك بدقة متناهية، واعرف بالضبط من يشاهد دروسك وكم دقيقة يقضيها كل طالب ونسب الإكمال لكل محاضرة."
        planLabel="ULTRA"
      />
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
      {/* 1. KPI Metric Strip */}
      <MetricStrip
        ariaLabel="مؤشرات تفاعل الطلاب مع الكورس"
        items={[
          {
            label: "إجمالي المشاهدين",
            value: `${summary.uniqueViewers} طالب`,
            hint: `من أصل ${course.enrolledStudentsCount} طالب مشترك`,
          },
          {
            label: "إجمالي وقت المشاهدة",
            value: `${formatWatchTimeKPI(summary.totalWatchedSeconds).value} ${formatWatchTimeKPI(summary.totalWatchedSeconds).unit}`,
            hint: formatWatchTimeKPI(summary.totalWatchedSeconds).subtitle,
          },
          {
            label: "متوسط وقت الطالب",
            value: `${formatWatchTimeKPI(summary.avgWatchedSecondsPerStudent).value} ${formatWatchTimeKPI(summary.avgWatchedSecondsPerStudent).unit}`,
            hint: summary.uniqueViewers > 0 ? "لكل طالب بدأ المشاهدة" : "لم تبدأ مشاهدات بعد",
          },
          {
            label: "معدل إكمال الكورس",
            value: `${summary.completionPercentage}%`,
            tone: summary.completionPercentage > 50 ? "positive" : "neutral",
            hint: `${summary.totalCompletions} درس تم إنهاؤه بالكامل`,
          },
        ]}
      />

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
