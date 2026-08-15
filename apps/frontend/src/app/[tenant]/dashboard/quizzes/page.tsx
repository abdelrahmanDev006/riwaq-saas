"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import api from "@/lib/api";
import PlanLockScreen from "@/components/PlanLockScreen";

const AVATAR_COLORS = [
  "bg-primary-100 text-primary-700 dark:bg-primary-500/15 dark:text-primary-400",
  "bg-secondary-100 text-secondary-700 dark:bg-secondary-500/15 dark:text-secondary-400",
  "bg-accent-100 text-accent-700 dark:bg-accent-500/15 dark:text-accent-400",
  "bg-warning-100 text-warning-700 dark:bg-warning-500/15 dark:text-warning-400",
  "bg-info-100 text-info-700 dark:bg-info-500/15 dark:text-info-400",
];

export default function InstructorQuizSubmissionsPage() {
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [planLocked, setPlanLocked] = useState(false);
  const [selectedSubmission, setSelectedSubmission] = useState<any>(null);
  const [gradingPoints, setGradingPoints] = useState<number>(0);
  const [savingGrade, setSavingGrade] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const init = async () => {
      const statsRes = await api.get("/tenant/stats").catch(() => null);
      if (statsRes?.data?.planLimits && statsRes.data.planLimits.allowQuizzes === false) {
        setLoading(false);
        setPlanLocked(true);
        return;
      }
      await fetchSubmissions();
    };
    init();
  }, []);

  const fetchSubmissions = async () => {
    try {
      setLoading(true);
      const res = await api.get("/lessons/quizzes/submissions");
      setSubmissions(res.data.submissions || []);
    } catch (err) {
      console.error("Failed to load quiz submissions", err);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenGradeModal = (sub: any) => {
    setSelectedSubmission(sub);
    setGradingPoints(sub.earnedPoints || 0);
  };

  const handleSaveGrade = async () => {
    if (!selectedSubmission) return;
    setSavingGrade(true);
    try {
      const res = await api.patch(`/lessons/quizzes/submissions/${selectedSubmission.id}/grade`, {
        earnedPoints: gradingPoints,
      });

      setSubmissions((prev) =>
        prev.map((s) =>
          s.id === selectedSubmission.id
            ? { ...s, score: res.data.result.score, earnedPoints: res.data.result.earnedPoints, passed: res.data.result.passed }
            : s
        )
      );

      setSelectedSubmission(null);
    } catch {
      alert("فشل حفظ التعديل على الدرجة.");
    } finally {
      setSavingGrade(false);
    }
  };

  const totalSubmissions = submissions.length;
  const passedCount = submissions.filter((s) => s.passed).length;
  const failedCount = totalSubmissions - passedCount;
  const passRate = totalSubmissions > 0 ? Math.round((passedCount / totalSubmissions) * 100) : 0;

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="w-16 h-16 border-4 border-primary-500/30 border-t-primary-600 rounded-full animate-spin"></div>
      </div>
    );
  }

  if (planLocked) {
    return (
      <PlanLockScreen
        title="ميزة الاختبارات التفاعلية غير متاحة في باقتك الحالية"
        description="نتائج وإجابات اختبارات الطلاب متاحة في الباقة الاحترافية (PRO) فما فوق. قم بترقية باقتك الآن لتفعيل الاختبارات التفاعلية ومتابعة درجات طلابك وتصحيح الأسئلة المقالية."
        planLabel="PRO"
      />
    );
  }

  const stats = [
    {
      label: "إجمالي المحاولات",
      value: totalSubmissions.toLocaleString(),
      strip: "bg-primary-500/60",
      tile: "bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400",
      icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />,
    },
    {
      label: "طلاب ناجحون",
      value: passedCount.toLocaleString(),
      strip: "bg-success-500/60",
      tile: "bg-success-50 dark:bg-success-500/10 text-success-600 dark:text-success-400",
      icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />,
    },
    {
      label: "لم يجتزوا الاختبار",
      value: failedCount.toLocaleString(),
      strip: "bg-danger-500/60",
      tile: "bg-danger-50 dark:bg-danger-500/10 text-danger-600 dark:text-danger-400",
      icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />,
    },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <nav className="flex items-center gap-1.5 text-[11px] font-bold text-muted mb-2">
            <Link href="/dashboard" className="hover:text-foreground transition-colors">لوحة التحكم</Link>
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" /></svg>
            <span className="text-foreground">نتائج الاختبارات</span>
          </nav>
          <h1 className="text-2xl md:text-3xl font-black text-foreground tracking-tight">نتائج وإجابات اختبارات الطلاب</h1>
          <p className="text-sm text-muted font-medium mt-1.5">متابعة درجات طلابك، مراجعة الأسئلة المقالية وتعديل النقاط يدوياً.</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-3 bg-surface border border-border-ui rounded-2xl px-5 py-3">
            <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: `conic-gradient(var(--color-accent-500) ${passRate * 3.6}deg, var(--color-surface-hover) 0deg)` }}>
              <div className="w-7 h-7 rounded-full bg-surface flex items-center justify-center">
                <span className="text-[9px] font-black text-foreground tabular-nums">{passRate}%</span>
              </div>
            </div>
            <div>
              <p className="text-[10px] font-bold text-muted">نسبة النجاح</p>
              <p className="text-sm font-black text-foreground">{passedCount} من {totalSubmissions}</p>
            </div>
          </div>
          <button
            onClick={fetchSubmissions}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-surface border border-border-ui text-sm font-black text-foreground hover:bg-surface-hover transition-all"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
            تحديث
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {stats.map((stat, i) => (
          <div key={i} className="relative bg-surface border border-border-ui rounded-2xl overflow-hidden">
            <span className={`absolute top-0 inset-x-0 h-0.5 ${stat.strip}`}></span>
            <div className="p-5 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold text-muted">{stat.label}</p>
                <p className="text-2xl font-black text-foreground tabular-nums mt-1.5">{stat.value}</p>
              </div>
              <span className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${stat.tile}`}>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">{stat.icon}</svg>
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Submissions table */}
      <div className="relative bg-surface border border-border-ui rounded-2xl overflow-hidden">
        <span className="absolute top-0 inset-x-0 h-0.5 bg-secondary-500/60"></span>
        <div className="p-5 md:p-6">
          <div className="flex items-center justify-between gap-3 mb-5">
            <h2 className="text-base font-black text-foreground">جدول نتائج الاختبارات</h2>
            <span className="text-[11px] font-black text-muted bg-surface-hover border border-border-ui px-3 py-1.5 rounded-full">{submissions.length} محاولة</span>
          </div>

          {submissions.length === 0 ? (
            <div className="text-center py-14">
              <span className="w-14 h-14 rounded-2xl bg-surface-hover text-muted mx-auto flex items-center justify-center mb-4">
                <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" /></svg>
              </span>
              <h3 className="text-base font-black text-foreground">لا توجد إجابات مقدمة من الطلاب حتى الآن</h3>
              <p className="text-xs font-bold text-muted max-w-sm mx-auto mt-1.5">
                عندما يُنهي طلابك الاختبارات، ستظهر إجاباتهم ودرجاتهم هنا مباشرة.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto -mx-2 px-2">
              <table className="w-full text-start border-collapse min-w-[760px]">
                <thead>
                  <tr className="border-b border-border-ui">
                    <th className="py-3 px-3 font-bold text-start text-[11px] text-muted whitespace-nowrap">الطالب</th>
                    <th className="py-3 px-3 font-bold text-start text-[11px] text-muted whitespace-nowrap">الاختبار / الدرس</th>
                    <th className="py-3 px-3 font-bold text-center text-[11px] text-muted whitespace-nowrap">الدرجة</th>
                    <th className="py-3 px-3 font-bold text-center text-[11px] text-muted whitespace-nowrap">الحالة</th>
                    <th className="py-3 px-3 font-bold text-end text-[11px] text-muted whitespace-nowrap">تاريخ التقديم</th>
                    <th className="py-3 px-3 font-bold text-end text-[11px] text-muted whitespace-nowrap">إجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-ui/60">
                  {submissions.map((sub, i) => {
                    const studentName = sub.student ? `${sub.student.firstName} ${sub.student.lastName}` : "طالب غير معروف";
                    const scorePct = sub.totalPoints > 0 ? Math.round((sub.earnedPoints / sub.totalPoints) * 100) : 0;
                    return (
                      <tr key={sub.id} className="hover:bg-surface-hover/50 transition-colors">
                        <td className="py-4 px-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${AVATAR_COLORS[i % AVATAR_COLORS.length]}`}>
                              {studentName.charAt(0)}
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-black text-foreground truncate">{studentName}</p>
                              <p className="text-[10px] font-bold text-muted truncate" dir="ltr">{sub.student?.email || "N/A"}</p>
                            </div>
                          </div>
                        </td>

                        <td className="py-4 px-3 min-w-[200px]">
                          <p className="text-xs font-black text-foreground">{sub.quiz?.title || "اختبار"}</p>
                          <p className="text-[10px] font-bold text-muted mt-0.5">درس: {sub.quiz?.lesson?.title || "درس"} — درجة النجاح {sub.quiz?.passingScore}%</p>
                        </td>

                        <td className="py-4 px-3 text-center">
                          <p className="text-base font-black text-foreground tabular-nums">{sub.score}%</p>
                          <div className="flex items-center justify-center gap-1.5 mt-1">
                            <div className="w-12 bg-surface-hover rounded-full h-1 overflow-hidden">
                              <div className={`h-1 rounded-full ${sub.passed ? "bg-success-500" : "bg-danger-500"}`} style={{ width: `${scorePct}%` }}></div>
                            </div>
                            <span className="text-[9px] font-bold text-muted tabular-nums">({sub.earnedPoints} من {sub.totalPoints} نقطة)</span>
                          </div>
                        </td>

                        <td className="py-4 px-3 text-center">
                          {sub.passed ? (
                            <span className="inline-flex items-center gap-1.5 bg-success-50 dark:bg-success-500/10 text-success-600 dark:text-success-400 border border-success-500/20 text-[10px] px-3 py-1 rounded-full font-black">
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" /></svg>
                              ناجح
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 bg-danger-50 dark:bg-danger-500/10 text-danger-600 dark:text-danger-400 border border-danger-500/20 text-[10px] px-3 py-1 rounded-full font-black">
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M6 18L18 6M6 6l12 12" /></svg>
                              لم يجتز
                            </span>
                          )}
                        </td>

                        <td className="py-4 px-3 text-end text-[11px] font-bold text-muted whitespace-nowrap">
                          {new Date(sub.createdAt).toLocaleDateString("ar-EG", { year: "numeric", month: "short", day: "numeric" })}
                        </td>

                        <td className="py-4 px-3 text-end whitespace-nowrap">
                          <button
                            onClick={() => handleOpenGradeModal(sub)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-surface-hover hover:bg-border-ui text-foreground border border-border-ui rounded-xl text-[11px] font-black transition-all"
                          >
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                            مراجعة الدرجة
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Review & Grading Modal */}
      {mounted && selectedSubmission && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-surface w-full max-w-2xl rounded-2xl border border-border-ui shadow-2xl space-y-5 relative max-h-[90vh] overflow-y-auto">
            <span className="absolute top-0 inset-x-0 h-0.5 bg-accent-500/60"></span>
            <div className="p-6 md:p-7 space-y-5">
              {/* Header */}
              <div className="flex items-start justify-between gap-3 border-b border-border-ui pb-4">
                <div className="min-w-0">
                  <h3 className="text-base font-black text-foreground">
                    مراجعة إجابات: {selectedSubmission.student?.firstName} {selectedSubmission.student?.lastName}
                  </h3>
                  <p className="text-[11px] font-bold text-muted mt-1">
                    اختبار: {selectedSubmission.quiz?.title} — درجة النجاح {selectedSubmission.quiz?.passingScore}% · الدرجة الحالية {selectedSubmission.score}%
                  </p>
                </div>
                <button
                  onClick={() => setSelectedSubmission(null)}
                  className="w-9 h-9 rounded-xl bg-surface-hover text-muted hover:text-foreground flex items-center justify-center transition-colors font-black text-sm border border-border-ui shrink-0"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>

              {/* Questions Breakdown */}
              <div className="space-y-4">
                <h4 className="text-sm font-black text-foreground">الأسئلة وإجابات الطالب</h4>

                {(selectedSubmission.quiz?.questions || []).map((q: any, idx: number) => {
                  const studentAns = selectedSubmission.answers?.[q.id];
                  const isEssay = q.type === "ESSAY";

                  return (
                    <div key={q.id} className="border border-border-ui bg-surface-hover/40 rounded-2xl p-4 space-y-3">
                      <div className="flex justify-between items-start gap-2">
                        <p className="text-sm font-black text-foreground">{idx + 1}. {q.questionText}</p>
                        <span className="text-[10px] font-black bg-accent-50 dark:bg-accent-500/10 text-accent-600 dark:text-accent-400 px-2.5 py-1 rounded-md border border-accent-500/20 shrink-0">
                          {q.points} {q.points === 1 ? "نقطة" : "نقاط"} · {isEssay ? "مقالي" : "اختيار من متعدد"}
                        </span>
                      </div>

                      {isEssay ? (
                        <div className="space-y-2.5">
                          <div className="p-3 bg-surface rounded-xl border border-border-ui">
                            <p className="text-[10px] font-black text-muted mb-1.5">إجابة الطالب المقالية</p>
                            <p className="text-xs font-bold text-foreground leading-relaxed">{studentAns ? `"${studentAns}"` : "لم يقدم الطالب إجابة."}</p>
                          </div>
                          {q.sampleAnswer && (
                            <div className="p-3 bg-success-50 dark:bg-success-500/10 rounded-xl border border-success-500/20">
                              <p className="text-[10px] font-black text-success-600 dark:text-success-400 mb-1.5">الإجابة النموذجية المحددة للمعلم</p>
                              <p className="text-xs font-bold text-success-700 dark:text-success-300 leading-relaxed">{q.sampleAnswer}</p>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {(q.options || []).map((opt: any) => {
                            const isChosen = studentAns === opt.id || studentAns === opt.optionText;
                            return (
                              <div
                                key={opt.id}
                                className={`p-2.5 rounded-xl text-xs font-bold border flex items-center justify-between gap-2 ${
                                  opt.isCorrect
                                    ? "bg-success-50 dark:bg-success-500/10 text-success-700 dark:text-success-300 border-success-500/30"
                                    : isChosen
                                    ? "bg-danger-50 dark:bg-danger-500/10 text-danger-600 dark:text-danger-400 border-danger-500/30"
                                    : "bg-surface text-muted border-border-ui/60"
                                }`}
                              >
                                <span>{opt.optionText}</span>
                                {opt.isCorrect && (
                                  <span className="text-[9px] font-black bg-success-500/10 text-success-600 dark:text-success-400 px-2 py-0.5 rounded-full shrink-0">الإجابة الصحيحة</span>
                                )}
                                {isChosen && !opt.isCorrect && (
                                  <span className="text-[9px] font-black bg-danger-500/10 text-danger-600 dark:text-danger-400 px-2 py-0.5 rounded-full shrink-0">اختيار الطالب</span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Adjust Score */}
              <div className="p-4 bg-background border border-border-ui rounded-2xl space-y-3">
                <label className="text-xs font-black text-foreground block">
                  تعديل نقاط الطالب الإجمالية
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="number"
                    min="0"
                    max={selectedSubmission.totalPoints}
                    value={gradingPoints}
                    onChange={(e) => setGradingPoints(Number(e.target.value))}
                    className="w-28 bg-surface border border-border-ui rounded-xl px-3 py-2.5 text-base font-black text-foreground focus:outline-none focus:border-primary-500"
                  />
                  <span className="text-xs font-bold text-muted">
                    من أصل {selectedSubmission.totalPoints} نقطة — النسبة الجديدة: {selectedSubmission.totalPoints > 0 ? Math.round((gradingPoints / selectedSubmission.totalPoints) * 100) : 0}%
                  </span>
                </div>
              </div>

              {/* Actions */}
              <div className="pt-2 flex items-center justify-end gap-3 border-t border-border-ui">
                <button
                  type="button"
                  onClick={() => setSelectedSubmission(null)}
                  className="px-5 py-3 bg-surface-hover text-muted hover:text-foreground font-bold rounded-xl text-xs transition-colors border border-border-ui"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  disabled={savingGrade}
                  onClick={handleSaveGrade}
                  className="px-8 py-3 bg-primary-600 hover:bg-primary-700 text-white font-black rounded-xl text-sm shadow-md shadow-primary-600/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {savingGrade ? "جاري الحفظ..." : "حفظ النتيجة والدرجة"}
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}