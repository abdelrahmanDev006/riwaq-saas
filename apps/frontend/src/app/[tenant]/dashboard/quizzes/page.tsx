"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import api from "@/lib/api";

export default function InstructorQuizSubmissionsPage() {
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSubmission, setSelectedSubmission] = useState<any>(null);
  const [gradingPoints, setGradingPoints] = useState<number>(0);
  const [savingGrade, setSavingGrade] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    fetchSubmissions();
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
    } catch (err) {
      alert("فشل حفظ التعديل على الدرجة.");
    } finally {
      setSavingGrade(false);
    }
  };

  const totalSubmissions = submissions.length;
  const passedCount = submissions.filter((s) => s.passed).length;
  const passRate = totalSubmissions > 0 ? Math.round((passedCount / totalSubmissions) * 100) : 0;

  if (loading) {
    return (
      <div className="p-12 text-center glass-card rounded-[2.5rem] font-black text-muted animate-pulse max-w-7xl mx-auto my-10 border border-border-ui">
        جاري تحميل نتائج وإجابات الطلاب في الاختبارات...
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto font-sans animate-in fade-in duration-500">
      {/* Header Banner */}
      <div className="relative overflow-hidden glass-panel rounded-[2.5rem] p-8 md:p-10 shadow-xl">
        <div className="absolute top-0 right-0 w-96 h-96 bg-primary-500/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <span className="inline-block px-4 py-1.5 bg-primary-500/10 text-primary-600 dark:text-primary-400 text-xs font-black rounded-full border border-primary-500/20">
              تقييم الطلاب وتصحيح المقالي 📝
            </span>
            <h1 className="text-3xl md:text-4xl font-black text-foreground tracking-tight">
              نتائج وإجابات اختبارات الطلاب
            </h1>
            <p className="text-muted font-bold text-sm">
              متابعة درجات طلابك في الكويزات، ومراجعة وتصحيح الأسئلة المقالية وتعديل الدرجات.
            </p>
          </div>

          <div className="bg-surface/80 border border-border-ui rounded-2xl px-6 py-4 flex items-center gap-4 shadow-sm shrink-0">
            <div className="w-12 h-12 rounded-xl gradient-primary text-white flex items-center justify-center font-black text-xl shadow-md">
              📊
            </div>
            <div>
              <p className="text-xs font-bold text-muted">نسبة النجاح الإجمالية</p>
              <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{passRate}%</p>
            </div>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <div className="glass-card p-6 rounded-[2rem] shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-primary-500/10 text-primary-500 flex items-center justify-center text-xl font-black border border-primary-500/20">
            📋
          </div>
          <div>
            <p className="text-xs font-bold text-muted">إجمالي محاولات الاختبارات</p>
            <p className="text-2xl font-black text-foreground">{totalSubmissions}</p>
          </div>
        </div>

        <div className="glass-card p-6 rounded-[2rem] shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center text-xl font-black border border-emerald-500/20">
            🟢
          </div>
          <div>
            <p className="text-xs font-bold text-muted">الطلاب الناجحين</p>
            <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{passedCount}</p>
          </div>
        </div>

        <div className="glass-card p-6 rounded-[2rem] shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-500 flex items-center justify-center text-xl font-black border border-rose-500/20">
            🛑
          </div>
          <div>
            <p className="text-xs font-bold text-muted">الطلاب الراسبين</p>
            <p className="text-2xl font-black text-rose-600 dark:text-rose-400">{totalSubmissions - passedCount}</p>
          </div>
        </div>
      </div>

      {/* Submissions List Container */}
      <div className="glass-panel rounded-[2.5rem] p-6 md:p-8 shadow-xl space-y-6">
        <div className="flex items-center justify-between border-b border-border-ui/30 pb-4">
          <h2 className="text-2xl font-black text-foreground">جدول نتائج الاختبارات ({submissions.length})</h2>
        </div>

        {submissions.length === 0 ? (
          <div className="p-16 text-center bg-surface/40 rounded-[2rem] border border-border-ui/40 space-y-3">
            <div className="text-4xl">📝</div>
            <h3 className="text-lg font-black text-foreground">لا توجد إجابات مقدمة من الطلاب حتى الآن</h3>
            <p className="text-xs font-bold text-muted max-w-sm mx-auto">
              عندما يقوم الطلاب بإنهاء الكويزات، ستظهر إجاباتهم ودرجاتهم هنا فوراً!
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="border-b border-border-ui text-muted text-xs uppercase tracking-wider">
                  <th className="py-4 px-4 font-bold text-start whitespace-nowrap">الطالب</th>
                  <th className="py-4 px-4 font-bold text-start whitespace-nowrap">الاختبار / الدرس</th>
                  <th className="py-4 px-4 font-bold text-center whitespace-nowrap">الدرجة الحاصل عليها</th>
                  <th className="py-4 px-4 font-bold text-center whitespace-nowrap">الحالة</th>
                  <th className="py-4 px-4 font-bold text-end whitespace-nowrap">تاريخ التقديم</th>
                  <th className="py-4 px-4 font-bold text-end whitespace-nowrap">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-ui/50">
                {submissions.map((sub) => (
                  <tr key={sub.id} className="hover:bg-surface-hover/80 transition-colors">
                    <td className="py-5 px-4 whitespace-nowrap">
                      <div className="flex flex-col items-start gap-1">
                        <span className="font-black text-foreground text-sm">
                          {sub.student ? `${sub.student.firstName} ${sub.student.lastName}` : "طالب غير معروف"}
                        </span>
                        <span className="text-xs font-bold text-muted">{sub.student?.email || "N/A"}</span>
                        {sub.student?.phone && (
                          <span className="text-[11px] font-black text-primary-600 bg-primary-50 px-2 py-0.5 rounded-md" dir="ltr">
                            📞 {sub.student.phone}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-5 px-4">
                      <div className="space-y-1">
                        <p className="font-black text-foreground text-sm">{sub.quiz?.title || "اختبار"}</p>
                        <p className="text-xs font-bold text-muted">
                          درس: {sub.quiz?.lesson?.title || "درس"} (درجة النجاح: {sub.quiz?.passingScore}%)
                        </p>
                      </div>
                    </td>

                    <td className="py-5 px-4 text-center whitespace-nowrap">
                      <span className="text-base font-black text-foreground">
                        {sub.score}%
                      </span>
                      <p className="text-[11px] font-bold text-muted">
                        ({sub.earnedPoints} من {sub.totalPoints} نقطة)
                      </p>
                    </td>

                    <td className="py-5 px-4 text-center whitespace-nowrap">
                      {sub.passed ? (
                        <span className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-xs px-3 py-1 rounded-full font-black">
                          ناجح 🟢
                        </span>
                      ) : (
                        <span className="bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 text-xs px-3 py-1 rounded-full font-black">
                          لم يجتز 🛑
                        </span>
                      )}
                    </td>

                    <td className="py-5 px-4 text-end whitespace-nowrap text-xs font-bold text-muted" dir="ltr">
                      {new Date(sub.createdAt).toLocaleDateString("ar-EG", { year: "numeric", month: "short", day: "numeric" })}
                    </td>

                    <td className="py-5 px-4 text-end whitespace-nowrap">
                      <button
                        onClick={() => handleOpenGradeModal(sub)}
                        className="px-4 py-2 bg-surface-hover hover:bg-border-ui text-foreground border border-border-ui rounded-xl text-xs font-black transition-all hover:scale-105 shadow-sm"
                      >
                        مراجعة وتعديل الدرجة ✏️
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Review & Grading Modal */}
      {mounted && selectedSubmission && createPortal(
        <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-200">
          <div className="glass-panel w-full max-w-2xl rounded-[2.5rem] p-6 md:p-8 border border-border-ui shadow-2xl space-y-6 relative max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-border-ui/60 pb-4">
              <div>
                <h3 className="text-xl font-black text-foreground">
                  مراجعة وتعديل إجابات الطالب: {selectedSubmission.student?.firstName} {selectedSubmission.student?.lastName}
                </h3>
                <p className="text-xs font-bold text-muted mt-0.5">
                  اختبار: {selectedSubmission.quiz?.title} (درجة النجاح: {selectedSubmission.quiz?.passingScore}%)
                </p>
              </div>

              <button
                onClick={() => setSelectedSubmission(null)}
                className="w-9 h-9 rounded-xl bg-surface-hover text-muted hover:text-foreground flex items-center justify-center transition-colors font-black text-sm border border-border-ui"
              >
                ✕
              </button>
            </div>

            {/* Questions Breakdown */}
            <div className="space-y-4">
              <h4 className="text-sm font-black text-foreground">الأسئلة وإجابات الطالب المقدمة:</h4>

              {(selectedSubmission.quiz?.questions || []).map((q: any, idx: number) => {
                const studentAns = selectedSubmission.answers?.[q.id];

                return (
                  <div key={q.id} className="p-4 bg-surface/80 rounded-2xl border border-border-ui space-y-2">
                    <div className="flex justify-between items-start gap-2">
                      <p className="text-sm font-black text-foreground">
                        {idx + 1}. {q.questionText}
                      </p>
                      <span className="text-[11px] font-black bg-primary-500/10 text-primary-600 px-2.5 py-0.5 rounded-md border border-primary-500/20 shrink-0">
                        {q.points} {q.points === 1 ? "نقطة" : "نقاط"} ({q.type})
                      </span>
                    </div>

                    {q.type === "ESSAY" ? (
                      <div className="space-y-2 pt-2 border-t border-border-ui/40">
                        <div className="p-3 bg-surface-hover/80 rounded-xl text-xs font-bold text-foreground border border-border-ui/60">
                          <p className="text-[11px] font-black text-muted mb-1">إجابة الطالب المقالية:</p>
                          <p className="leading-relaxed">{studentAns ? `"${studentAns}"` : "لم يقدم الطالب إجابة."}</p>
                        </div>
                        {q.sampleAnswer && (
                          <div className="p-3 bg-emerald-500/10 rounded-xl text-xs font-bold text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                            <p className="text-[11px] font-black text-emerald-600 mb-1">الإجابة النموذجية المحددة للمعلم:</p>
                            <p className="leading-relaxed">{q.sampleAnswer}</p>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-1.5 pt-2 border-t border-border-ui/40">
                        <p className="text-xs font-bold text-muted">الخيارات:</p>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {(q.options || []).map((opt: any) => {
                            const isChosen = studentAns === opt.id || studentAns === opt.optionText;
                            return (
                              <div
                                key={opt.id}
                                className={`p-2.5 rounded-xl text-xs font-bold border flex items-center justify-between ${
                                  opt.isCorrect
                                    ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/30 font-black"
                                    : isChosen
                                    ? "bg-rose-500/10 text-rose-600 border-rose-500/30"
                                    : "bg-surface-hover text-muted border-border-ui/50"
                                }`}
                              >
                                <span>{opt.optionText}</span>
                                {opt.isCorrect && <span className="text-[10px] font-black">✔ صحيحة</span>}
                                {isChosen && !opt.isCorrect && <span className="text-[10px] font-black">اختيار الطالب ✕</span>}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Adjust Score Section */}
            <div className="p-5 bg-surface-hover/80 rounded-2xl border border-border-ui space-y-3">
              <label className="text-xs font-black text-foreground block">
                تعديل نقاط الطالب الإجمالية (من أصل {selectedSubmission.totalPoints} نقطة):
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  min="0"
                  max={selectedSubmission.totalPoints}
                  value={gradingPoints}
                  onChange={(e) => setGradingPoints(Number(e.target.value))}
                  className="w-32 bg-surface border border-border-ui rounded-xl px-4 py-2.5 text-base font-black text-foreground focus:outline-none focus:border-primary-500"
                />
                <span className="text-xs font-bold text-muted">
                  من أصل {selectedSubmission.totalPoints} نقطة (النسبة الجديدة: {selectedSubmission.totalPoints > 0 ? Math.round((gradingPoints / selectedSubmission.totalPoints) * 100) : 0}%)
                </span>
              </div>
            </div>

            {/* Submit Action */}
            <div className="pt-2 flex items-center justify-end gap-3 border-t border-border-ui/60">
              <button
                type="button"
                onClick={() => setSelectedSubmission(null)}
                className="px-5 py-3.5 bg-surface-hover text-muted hover:text-foreground font-bold rounded-2xl text-xs transition-colors border border-border-ui"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={savingGrade}
                onClick={handleSaveGrade}
                className="px-8 py-3.5 gradient-primary hover:gradient-primary-hover text-white font-black rounded-2xl text-sm shadow-lg shadow-primary-500/20 hover:scale-105 transition-all disabled:opacity-50"
              >
                {savingGrade ? "جاري الحفظ..." : "حفظ النتيجة والدرجة 💾"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
