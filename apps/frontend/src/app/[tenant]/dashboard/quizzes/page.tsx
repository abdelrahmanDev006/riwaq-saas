"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import api from "@/lib/api";
import PlanLockScreen from "@/components/PlanLockScreen";
import PageHeader from "@/components/ui/PageHeader";
import { DataTableShell } from "@/components/ui/DataTableShell";
import { MetricStrip, type MetricItem } from "@/components/ui/MetricStrip";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import {
  ClipboardCheck,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  Edit3,
  Award,
  AlertCircle,
  HelpCircle,
  ArrowRight,
  BookOpen,
  Sparkles,
  FileText,
  Check,
  X,
} from "lucide-react";

const AVATAR_COLORS = [
  "bg-primary-500/10 text-primary-600 dark:text-primary-400 border border-primary-500/20",
  "bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/60",
  "bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/60",
  "bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/60",
  "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20",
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
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <div className="relative w-16 h-16">
          <div className="absolute inset-0 rounded-full border-4 border-primary-500/20"></div>
          <div className="absolute inset-0 rounded-full border-4 border-primary-600 border-t-transparent animate-spin"></div>
        </div>
        <p className="text-sm font-bold text-muted animate-pulse">جاري تحميل نتائج الاختبارات...</p>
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

  const quizMetrics: MetricItem[] = [
    {
      label: "إجمالي المحاولات المقدمة",
      value: totalSubmissions.toLocaleString("ar-EG"),
      hint: "من جميع الكورسات والدروس",
    },
    {
      label: "محاولات ناجحة ومجتازة",
      value: passedCount.toLocaleString("ar-EG"),
      tone: "positive",
      hint: `بنسبة نجاح ${passRate}%`,
    },
    {
      label: "محاولات لم تجتز",
      value: failedCount.toLocaleString("ar-EG"),
      tone: failedCount > 0 ? "danger" : "neutral",
      hint: "أقل من درجة النجاح المحددة",
    },
  ];

  return (
    <div className="w-full space-y-8">
      {/* 1. Page Header */}
      <PageHeader
        title="نتائج وإجابات اختبارات الطلاب"
        description="متابعة دقيقة لدرجات الطلاب، تحليل نسب النجاح، ومراجعة وتصحيح الأسئلة المقالية يدوياً."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={fetchSubmissions}
          >
            <RefreshCw className="w-4 h-4 text-primary-600" />
            <span>تحديث البيانات</span>
          </Button>
        }
      />

      {/* 2. Metric Strip */}
      <MetricStrip items={quizMetrics} ariaLabel="إحصائيات نتائج الاختبارات" />

      {/* 3. Submissions Table */}
      {submissions.length === 0 ? (
        <div className="text-center py-20 border border-border-ui rounded-2xl bg-surface">
          <div className="w-16 h-16 rounded-2xl bg-surface-hover text-muted mx-auto flex items-center justify-center mb-4">
            <ClipboardCheck className="w-8 h-8" />
          </div>
          <h3 className="text-base font-black text-foreground">لا توجد إجابات مقدمة حتى الآن</h3>
          <p className="text-xs font-bold text-muted max-w-sm mx-auto mt-1">
            عندما يُنهي الطلاب اختبارات الدروس، ستظهر إجاباتهم ونقاطهم هنا فوراً.
          </p>
        </div>
      ) : (
        <DataTableShell label="نتائج وتقييمات الاختبارات" minWidth="min-w-[780px]">
          <table className="w-full text-start">
            <thead>
              <tr className="text-muted text-xs font-bold border-b border-border-ui bg-surface-hover/40">
                <th className="py-3.5 px-6 text-start">الطالب</th>
                <th className="py-3.5 px-6 text-start">الاختبار والدرس</th>
                <th className="py-3.5 px-6 text-center">الدرجة المئوية</th>
                <th className="py-3.5 px-6 text-center">الحالة</th>
                <th className="py-3.5 px-6 text-end">تاريخ التقديم</th>
                <th className="py-3.5 px-6 text-end">الإجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-ui/50">
              {submissions.map((sub, i) => {
                const studentName = sub.student ? `${sub.student.firstName} ${sub.student.lastName}` : "طالب";
                const scorePct = sub.totalPoints > 0 ? Math.round((sub.earnedPoints / sub.totalPoints) * 100) : 0;
                return (
                  <tr key={sub.id} className="hover:bg-surface-hover/30 transition-colors">
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-xl bg-primary-50 dark:bg-primary-950/40 text-primary-700 dark:text-primary-300 font-bold border border-primary-200 dark:border-primary-800 flex items-center justify-center text-xs font-mono shrink-0">
                          {studentName.charAt(0)}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-foreground truncate">{studentName}</p>
                          <p className="text-[10px] font-medium text-muted truncate mt-0.5" dir="ltr">{sub.student?.email || "—"}</p>
                        </div>
                      </div>
                    </td>

                    <td className="py-4 px-6 min-w-[220px]">
                      <p className="text-xs font-bold text-foreground">{sub.quiz?.title || "اختبار تقييمي"}</p>
                      <p className="text-[11px] font-medium text-muted mt-0.5">
                        درس: {sub.quiz?.lesson?.title || "—"} • النجاح من {sub.quiz?.passingScore}%
                      </p>
                    </td>

                    <td className="py-4 px-6 text-center">
                      <p className="text-sm font-mono font-bold text-foreground">{sub.score}%</p>
                      <div className="flex items-center justify-center gap-2 mt-1">
                        <div className="w-16 bg-surface-hover rounded-full h-1.5 overflow-hidden border border-border-ui/50">
                          <div 
                            className={`h-full rounded-full transition-all ${sub.passed ? "bg-emerald-500" : "bg-danger-500"}`} 
                            style={{ width: `${scorePct}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-mono font-bold text-muted">({sub.earnedPoints}/{sub.totalPoints})</span>
                      </div>
                    </td>

                    <td className="py-4 px-6 text-center">
                      {sub.passed ? (
                        <Badge variant="success">
                          <Check className="w-3.5 h-3.5" />
                          <span>اجتاز</span>
                        </Badge>
                      ) : (
                        <Badge variant="danger">
                          <X className="w-3.5 h-3.5" />
                          <span>لم يجتز</span>
                        </Badge>
                      )}
                    </td>

                    <td className="py-4 px-6 text-end text-xs font-medium text-muted whitespace-nowrap">
                      {new Date(sub.createdAt).toLocaleDateString("ar-EG", { year: "numeric", month: "short", day: "numeric" })}
                    </td>

                    <td className="py-4 px-6 text-end whitespace-nowrap">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleOpenGradeModal(sub)}
                      >
                        <Edit3 className="w-3.5 h-3.5 text-primary-600 dark:text-primary-400" />
                        <span>مراجعة الدرجة</span>
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </DataTableShell>
      )}

      {/* Review & Grading Modal */}
      {mounted && selectedSubmission && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-surface w-full max-w-2xl rounded-3xl border border-border-ui/70 shadow-2xl space-y-5 relative max-h-[90vh] overflow-y-auto">
            <div className="p-6 md:p-8 space-y-6">
              {/* Modal Header */}
              <div className="flex items-start justify-between gap-3 border-b border-border-ui/60 pb-4">
                <div className="min-w-0">
                  <h3 className="text-lg font-black text-foreground">
                    مراجعة إجابات الطالب: {selectedSubmission.student?.firstName} {selectedSubmission.student?.lastName}
                  </h3>
                  <p className="text-xs font-bold text-muted mt-1">
                    اختبار: {selectedSubmission.quiz?.title} • النجاح: {selectedSubmission.quiz?.passingScore}% • الدرجة الحالية: {selectedSubmission.score}%
                  </p>
                </div>
                <button
                  onClick={() => setSelectedSubmission(null)}
                  className="w-8 h-8 rounded-xl bg-surface-hover text-muted hover:text-foreground flex items-center justify-center transition-colors font-black text-sm cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {/* Questions Breakdown */}
              <div className="space-y-4">
                <h4 className="text-xs font-black text-muted uppercase tracking-wider">أسئلة الاختبار وإجابات الطالب</h4>

                {(selectedSubmission.quiz?.questions || []).map((q: any, idx: number) => {
                  const studentAns = selectedSubmission.answers?.[q.id];
                  const isEssay = q.type === "ESSAY";

                  return (
                    <div key={q.id} className="border border-border-ui/70 bg-background rounded-2xl p-5 space-y-3 shadow-inner">
                      <div className="flex justify-between items-start gap-2">
                        <p className="text-sm font-black text-foreground">{idx + 1}. {q.questionText}</p>
                        <span className="text-[10px] font-black bg-primary-500/10 text-primary-600 dark:text-primary-400 px-2.5 py-1 rounded-lg border border-primary-500/20 shrink-0">
                          {q.points} {q.points === 1 ? "نقطة" : "نقاط"} • {isEssay ? "مقالي" : "اختيار من متعدد"}
                        </span>
                      </div>

                      {isEssay ? (
                        <div className="space-y-3">
                          <div className="p-3.5 bg-surface rounded-xl border border-border-ui">
                            <p className="text-[10px] font-black text-muted mb-1">إجابة الطالب المكتوبة:</p>
                            <p className="text-xs font-bold text-foreground leading-relaxed">
                              {studentAns ? `"${studentAns}"` : "لم يقدم الطالب إجابة نصية."}
                            </p>
                          </div>
                          {q.sampleAnswer && (
                            <div className="p-3.5 bg-emerald-500/5 rounded-xl border border-emerald-500/20">
                              <p className="text-[10px] font-black text-emerald-600 dark:text-emerald-400 mb-1">الإجابة النموذجية للمعلم:</p>
                              <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300 leading-relaxed">{q.sampleAnswer}</p>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                          {(q.options || []).map((opt: any) => {
                            const isChosen = studentAns === opt.id || studentAns === opt.optionText;
                            return (
                              <div
                                key={opt.id}
                                className={`p-3 rounded-xl text-xs font-bold border flex items-center justify-between gap-2 ${
                                  opt.isCorrect
                                    ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                                    : isChosen
                                    ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30"
                                    : "bg-surface text-muted border-border-ui/60"
                                }`}
                              >
                                <span>{opt.optionText}</span>
                                {opt.isCorrect && (
                                  <span className="text-[9px] font-black bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full shrink-0">
                                    الإجابة الصحيحة
                                  </span>
                                )}
                                {isChosen && !opt.isCorrect && (
                                  <span className="text-[9px] font-black bg-rose-500/20 text-rose-600 dark:text-rose-400 px-2 py-0.5 rounded-full shrink-0">
                                    اختيار الطالب
                                  </span>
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
              <div className="p-5 bg-background border border-border-ui rounded-2xl space-y-3">
                <label className="text-xs font-black text-foreground block">
                  تعديل إجمالي نقاط الطالب المستحقة:
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="number"
                    min="0"
                    max={selectedSubmission.totalPoints}
                    value={gradingPoints}
                    onChange={(e) => setGradingPoints(Number(e.target.value))}
                    className="w-28 bg-surface border border-border-ui rounded-xl px-4 py-2.5 text-base font-mono font-black text-foreground focus:outline-none focus:border-primary-500 shadow-inner"
                  />
                  <span className="text-xs font-bold text-muted">
                    من أصل {selectedSubmission.totalPoints} نقطة — النسبة الجديدة: {selectedSubmission.totalPoints > 0 ? Math.round((gradingPoints / selectedSubmission.totalPoints) * 100) : 0}%
                  </span>
                </div>
              </div>

              {/* Modal Actions */}
              <div className="pt-3 flex items-center justify-end gap-3 border-t border-border-ui/60">
                <button
                  type="button"
                  onClick={() => setSelectedSubmission(null)}
                  className="px-5 py-2.5 bg-surface-hover text-muted hover:text-foreground font-bold rounded-xl text-xs transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  disabled={savingGrade}
                  onClick={handleSaveGrade}
                  className="px-6 py-2.5 bg-primary-600 hover:bg-primary-700 active:scale-98 text-white font-bold rounded-xl text-xs shadow-xs transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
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