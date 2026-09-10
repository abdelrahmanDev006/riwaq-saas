"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  BookOpen,
  CheckCircle2,
  Clock,
  ArrowLeft,
  GraduationCap,
  Sparkles,
  ChevronLeft,
} from "lucide-react";
import api from "@/lib/api";
import TenantHeader from "../../../components/TenantHeader";

type CourseProgress = {
  id: string;
  title: string;
  description: string | null;
  thumbnailUrl: string | null;
  enrolledAt: string;
  totalLessons: number;
  completedLessons: number;
  progressPercent: number;
};

type QuizResult = {
  id: string;
  quizTitle: string;
  lessonTitle: string;
  score: number;
  earnedPoints: number;
  totalPoints: number;
  passed: boolean;
  createdAt: string;
};

type PendingReceipt = {
  id: string;
  courseTitle: string;
  amount: number;
  status: string;
  createdAt: string;
};

export default function StudentDashboardPage() {
  const [courses, setCourses] = useState<CourseProgress[]>([]);
  const [quizResults, setQuizResults] = useState<QuizResult[]>([]);
  const [pendingReceipts, setPendingReceipts] = useState<PendingReceipt[]>([]);
  const [loading, setLoading] = useState(true);
  const [tenantName, setTenantName] = useState("");

  useEffect(() => {
    const tenantSubdomain =
      typeof window !== "undefined" ? window.location.hostname.split(".")[0] : "";
    if (tenantSubdomain && tenantSubdomain !== "localhost") {
      api
        .get(`/public/tenants/${tenantSubdomain}`)
        .then((res) => setTenantName(res.data?.tenant?.name || ""))
        .catch(() => undefined);
    }
    fetchDashboard();
  }, []);

  const fetchDashboard = async () => {
    try {
      const res = await api.get("/progress/dashboard");
      setCourses(res.data.courses || []);
      setQuizResults(res.data.quizResults || []);
      setPendingReceipts(res.data.pendingReceipts || []);
    } catch (err) {
      console.error("Failed to load student dashboard", err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-12 h-12 border-3 border-primary-500/30 border-t-primary-600 rounded-full animate-spin"></div>
      </main>
    );
  }

  const totalProgressCourses = courses.filter((c) => c.progressPercent === 100).length;

  return (
    <main className="relative min-h-screen bg-background text-foreground pb-24 selection:bg-primary-500/30">
      <TenantHeader tenantName={tenantName || "أكاديمية تعليمية"} />
      <div className="absolute inset-0 z-0 bg-mesh opacity-25 dark:opacity-10 pointer-events-none"></div>

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 pt-12 space-y-10">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 bg-primary-500/10 text-primary-600 dark:text-primary-400 text-xs font-black rounded-full border border-primary-500/20">
              <Sparkles className="w-3.5 h-3.5" />
              <span>لوحة متابعة الطالب</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-black text-foreground tracking-tight">دوراتي ومتابعة التقدم</h1>
            <p className="text-xs sm:text-sm text-muted font-medium">تابع تقدمك الأكاديمي، نتائج اختباراتك، وحالة اشتراكاتك.</p>
          </div>
          <Link
            href="/"
            className="px-5 py-2.5 bg-surface hover:bg-surface-hover border border-border-ui text-foreground text-xs font-black rounded-xl transition-all inline-flex items-center gap-2 shadow-sm shrink-0 self-start sm:self-auto"
          >
            <span>تصفح المحاضرات</span>
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
          </Link>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-surface border border-border-ui rounded-3xl p-5 flex items-center gap-4 shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-primary-500/10 text-primary-500 flex items-center justify-center shrink-0 border border-primary-500/20">
              <BookOpen className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-bold text-muted">الدورات المسجل بها</p>
              <p className="text-2xl font-black text-foreground">{courses.length}</p>
            </div>
          </div>
          <div className="bg-surface border border-border-ui rounded-3xl p-5 flex items-center gap-4 shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0 border border-emerald-500/20">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-bold text-muted">الدورات المكتملة</p>
              <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{totalProgressCourses}</p>
            </div>
          </div>
          <div className="bg-surface border border-border-ui rounded-3xl p-5 flex items-center gap-4 shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0 border border-amber-500/20">
              <Clock className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-bold text-muted">طلبات تحت المراجعة</p>
              <p className="text-2xl font-black text-amber-600 dark:text-amber-400">{pendingReceipts.length}</p>
            </div>
          </div>
        </div>

        {/* Enrolled Courses */}
        <div className="space-y-4">
          <h2 className="text-xl font-black text-foreground">الدورات المسجل بها</h2>
          {courses.length === 0 ? (
            <div className="bg-surface border border-border-ui rounded-3xl p-12 sm:p-16 text-center space-y-4 shadow-sm">
              <div className="w-16 h-16 rounded-3xl bg-surface-hover text-muted flex items-center justify-center mx-auto border border-border-ui shadow-inner">
                <BookOpen className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h3 className="text-xl font-black text-foreground">لم تسجل في أي دورة بعد</h3>
                <p className="text-xs font-bold text-muted max-w-sm mx-auto">تصفح محاضرات الأكاديمية وابدأ رحلة التعلم الآن!</p>
              </div>
              <Link
                href="/"
                className="px-6 py-3 gradient-primary hover:gradient-primary-hover text-white text-xs font-black rounded-xl shadow-lg shadow-primary-500/25 transition-all inline-flex items-center gap-2"
              >
                <span>تصفح المحاضرات المتاحة</span>
                <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
              </Link>
            </div>
          ) : (
            <div className="space-y-3.5">
              {courses.map((course) => (
                <Link
                  key={course.id}
                  href={`/courses/${course.id}`}
                  className="bg-surface border border-border-ui rounded-3xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-primary-500/30 hover:shadow-md transition-all cursor-pointer group"
                >
                  <div className="flex items-center gap-4">
                    <div
                      className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border ${
                        course.progressPercent === 100
                          ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
                          : "bg-primary-500/10 text-primary-500 border-primary-500/20"
                      }`}
                    >
                      {course.progressPercent === 100 ? (
                        <GraduationCap className="w-6 h-6" />
                      ) : (
                        <BookOpen className="w-6 h-6" />
                      )}
                    </div>
                    <div>
                      <h3 className="text-base sm:text-lg font-black text-foreground group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors">
                        {course.title}
                      </h3>
                      <p className="text-xs text-muted font-bold mt-1">
                        {course.completedLessons} من {course.totalLessons} درس مكتمل
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="flex-1 md:w-48">
                      <div className="w-full bg-surface-hover rounded-full h-2.5 overflow-hidden border border-border-ui">
                        <div
                          className={`h-2.5 rounded-full transition-all duration-700 ${
                            course.progressPercent === 100 ? "bg-emerald-500" : "gradient-primary"
                          }`}
                          style={{ width: `${course.progressPercent}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-black text-muted mt-1 block">
                        {course.progressPercent}%
                      </span>
                    </div>
                    <ChevronLeft className="w-5 h-5 text-muted group-hover:text-primary-500 transition-colors shrink-0" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Quiz Results */}
        {quizResults.length > 0 && (
          <div className="space-y-4">
            <h2 className="text-xl font-black text-foreground">نتائج الاختبارات</h2>
            <div className="bg-surface border border-border-ui rounded-3xl p-4 sm:p-6 overflow-x-auto shadow-sm">
              <table className="w-full text-start border-collapse">
                <thead>
                  <tr className="border-b border-border-ui text-muted text-xs uppercase tracking-wider">
                    <th className="py-3 px-4 font-black text-start">الاختبار</th>
                    <th className="py-3 px-4 font-black text-start">الدرس</th>
                    <th className="py-3 px-4 font-black text-center">الدرجة</th>
                    <th className="py-3 px-4 font-black text-center">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-ui">
                  {quizResults.map((r) => (
                    <tr key={r.id} className="hover:bg-surface-hover/50 transition-colors">
                      <td className="py-3.5 px-4 font-bold text-foreground text-sm">{r.quizTitle}</td>
                      <td className="py-3.5 px-4 text-xs font-bold text-muted">{r.lessonTitle}</td>
                      <td className="py-3.5 px-4 text-center">
                        <span className="text-sm font-black text-foreground">{r.score}%</span>
                        <p className="text-[10px] text-muted">
                          ({r.earnedPoints}/{r.totalPoints})
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        {r.passed ? (
                          <span className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-xs px-3 py-1 rounded-full font-black">
                            ناجح
                          </span>
                        ) : (
                          <span className="bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 text-xs px-3 py-1 rounded-full font-black">
                            لم يجتز
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Pending Payments */}
        {pendingReceipts.length > 0 && (
          <div className="space-y-4">
            <h2 className="text-xl font-black text-foreground">طلبات الاشتراك تحت المراجعة</h2>
            <div className="bg-surface border border-border-ui rounded-3xl p-4 sm:p-6 overflow-x-auto shadow-sm">
              <table className="w-full text-start border-collapse">
                <thead>
                  <tr className="border-b border-border-ui text-muted text-xs uppercase tracking-wider">
                    <th className="py-3 px-4 font-black text-start">الدورة</th>
                    <th className="py-3 px-4 font-black text-center">المبلغ</th>
                    <th className="py-3 px-4 font-black text-center">الحالة</th>
                    <th className="py-3 px-4 font-black text-end">التاريخ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-ui">
                  {pendingReceipts.map((p) => (
                    <tr key={p.id} className="hover:bg-surface-hover/50 transition-colors">
                      <td className="py-3.5 px-4 font-bold text-foreground text-sm">{p.courseTitle}</td>
                      <td className="py-3.5 px-4 text-center font-black text-foreground">{p.amount} ج.م</td>
                      <td className="py-3.5 px-4 text-center">
                        <span className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-xs px-3 py-1 rounded-full font-black">
                          قيد المراجعة
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-end text-xs font-bold text-muted" dir="ltr">
                        {new Date(p.createdAt).toLocaleDateString("ar-EG")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}