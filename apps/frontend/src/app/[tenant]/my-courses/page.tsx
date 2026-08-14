"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import api from "@/lib/api";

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

  useEffect(() => {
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
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="w-16 h-16 border-4 border-primary-500/30 border-t-primary-600 rounded-full animate-spin"></div>
      </div>
    );
  }

  const totalProgressCourses = courses.filter((c) => c.progressPercent === 100).length;

  return (
    <main className="relative min-h-screen bg-background text-foreground pb-24">
      <div className="absolute inset-0 z-0 bg-mesh opacity-30 dark:opacity-10 pointer-events-none"></div>

      <div className="relative z-10 max-w-6xl mx-auto px-6 pt-12 space-y-10">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <span className="inline-block px-4 py-1.5 bg-primary-500/10 text-primary-600 dark:text-primary-400 text-xs font-black rounded-full border border-primary-500/20 mb-3">
              لوحة تحكم الطالب 📚
            </span>
            <h1 className="text-3xl md:text-4xl font-black text-foreground tracking-tight">دوراتي ومتابعة التقدم</h1>
            <p className="text-sm text-muted font-medium mt-2">تابع تقدمك، نتائج اختباراتك، وحالة اشتراكاتك.</p>
          </div>
          <Link
            href="/"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M10 19l-7-7m0 0l7-7m-7 7h18"/></svg>
            تصفح المحاضرات
          </Link>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="glass-card rounded-[2rem] p-6 flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-primary-500/10 text-primary-500 flex items-center justify-center text-xl border border-primary-500/20">📚</div>
            <div>
              <p className="text-xs font-bold text-muted">الدورات المسجل بها</p>
              <p className="text-2xl font-black text-foreground">{courses.length}</p>
            </div>
          </div>
          <div className="glass-card rounded-[2rem] p-6 flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center text-xl border border-emerald-500/20">🎯</div>
            <div>
              <p className="text-xs font-bold text-muted">الدورات المكتملة</p>
              <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{totalProgressCourses}</p>
            </div>
          </div>
          <div className="glass-card rounded-[2rem] p-6 flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center text-xl border border-amber-500/20">⏳</div>
            <div>
              <p className="text-xs font-bold text-muted">طلبات تحت المراجعة</p>
              <p className="text-2xl font-black text-amber-600 dark:text-amber-400">{pendingReceipts.length}</p>
            </div>
          </div>
        </div>

        {/* Enrolled Courses */}
        <div>
          <h2 className="text-xl font-black text-foreground mb-6">الدورات المسجل بها</h2>
          {courses.length === 0 ? (
            <div className="glass-card rounded-[2.5rem] p-16 text-center">
              <div className="text-4xl mb-4">📖</div>
              <h3 className="text-2xl font-black text-foreground mb-2">لم تسجل في أي دورة بعد</h3>
              <p className="text-muted font-medium text-sm mb-6">تصفح محاضرات الأكاديمية وابدأ رحلة التعلم!</p>
              <Link
                href="/"
                className="px-8 py-3.5 gradient-primary hover:gradient-primary-hover text-white font-black rounded-2xl text-sm transition-all shadow-lg shadow-primary-500/30 inline-flex items-center gap-2"
              >
                تصفح المحاضرات المتاحة 🚀
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {courses.map((course) => (
                <Link
                  key={course.id}
                  href={`/courses/${course.id}`}
                  className="glass-card rounded-[2rem] p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-primary-500/30 transition-all cursor-pointer group"
                >
                  <div className="flex items-center gap-5">
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-xl border shrink-0 ${course.progressPercent === 100 ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" : "bg-primary-500/10 text-primary-500 border-primary-500/20"}`}>
                      {course.progressPercent === 100 ? "🎓" : "📘"}
                    </div>
                    <div>
                      <h3 className="text-lg font-black text-foreground group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors">{course.title}</h3>
                      <p className="text-xs text-muted font-medium mt-1">
                        {course.completedLessons} من {course.totalLessons} درس مكتمل
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="flex-1 md:w-48">
                      <div className="w-full bg-surface-hover/80 rounded-full h-2.5 overflow-hidden border border-border-ui/50">
                        <div
                          className={`h-2.5 rounded-full transition-all duration-700 ${course.progressPercent === 100 ? "bg-emerald-500" : "gradient-primary"}`}
                          style={{ width: `${course.progressPercent}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-black text-muted mt-1 block">{course.progressPercent}%</span>
                    </div>
                    <svg className="w-5 h-5 text-muted group-hover:text-primary-500 rtl:rotate-180 transition-colors shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7"/></svg>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Quiz Results */}
        {quizResults.length > 0 && (
          <div>
            <h2 className="text-xl font-black text-foreground mb-6">نتائج الاختبارات</h2>
            <div className="glass-panel rounded-[2.5rem] p-6 overflow-x-auto">
              <table className="w-full text-start border-collapse">
                <thead>
                  <tr className="border-b border-border-ui/50 text-muted text-xs uppercase tracking-wider">
                    <th className="py-4 px-4 font-bold text-start">الاختبار</th>
                    <th className="py-4 px-4 font-bold text-start">الدرس</th>
                    <th className="py-4 px-4 font-bold text-center">الدرجة</th>
                    <th className="py-4 px-4 font-bold text-center">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-ui/30">
                  {quizResults.map((r) => (
                    <tr key={r.id}>
                      <td className="py-4 px-4 font-bold text-foreground text-sm">{r.quizTitle}</td>
                      <td className="py-4 px-4 text-xs font-bold text-muted">{r.lessonTitle}</td>
                      <td className="py-4 px-4 text-center">
                        <span className="text-sm font-black text-foreground">{r.score}%</span>
                        <p className="text-[11px] text-muted">({r.earnedPoints}/{r.totalPoints})</p>
                      </td>
                      <td className="py-4 px-4 text-center">
                        {r.passed ? (
                          <span className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-xs px-3 py-1 rounded-full font-black">ناجح</span>
                        ) : (
                          <span className="bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 text-xs px-3 py-1 rounded-full font-black">لم يجتز</span>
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
          <div>
            <h2 className="text-xl font-black text-foreground mb-6">طلبات الاشتراك تحت المراجعة</h2>
            <div className="glass-panel rounded-[2.5rem] p-6 overflow-x-auto">
              <table className="w-full text-start border-collapse">
                <thead>
                  <tr className="border-b border-border-ui/50 text-muted text-xs uppercase tracking-wider">
                    <th className="py-4 px-4 font-bold text-start">الدورة</th>
                    <th className="py-4 px-4 font-bold text-center">المبلغ</th>
                    <th className="py-4 px-4 font-bold text-center">الحالة</th>
                    <th className="py-4 px-4 font-bold text-end">التاريخ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-ui/30">
                  {pendingReceipts.map((p) => (
                    <tr key={p.id}>
                      <td className="py-4 px-4 font-bold text-foreground text-sm">{p.courseTitle}</td>
                      <td className="py-4 px-4 text-center font-black text-foreground">{p.amount} ج.م</td>
                      <td className="py-4 px-4 text-center">
                        <span className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-xs px-3 py-1 rounded-full font-black">قيد المراجعة</span>
                      </td>
                      <td className="py-4 px-4 text-end text-xs font-bold text-muted" dir="ltr">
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