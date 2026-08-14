"use client";

import { useState, useEffect } from "react";
import api from "@/lib/api";

type QuestionType = "MCQ" | "TRUE_FALSE" | "ESSAY";

interface Option {
  id: string;
  optionText: string;
}

interface Question {
  id: string;
  questionText: string;
  type: QuestionType;
  sampleAnswer?: string;
  options: Option[];
}

interface Quiz {
  id: string;
  title: string;
  passingScore: number;
  questions: Question[];
}

export default function StudentQuizView({ lessonId }: { lessonId: string }) {
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [lastResult, setLastResult] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<any>(null);

  useEffect(() => {
    fetchQuiz();
  }, [lessonId]);

  const fetchQuiz = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/lessons/${lessonId}/quiz`);
      setQuiz(res.data.quiz);
      setLastResult(res.data.lastResult);
    } catch (err) {
      console.error("Failed to load quiz", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectOption = (questionId: string, value: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
  };

  const handleSubmitQuiz = async () => {
    if (!quiz) return;
    if (Object.keys(answers).length < quiz.questions.length) {
      alert("يرجى الإجابة على جميع الأسئلة قبل تسليم الاختبار.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post(`/lessons/${lessonId}/quiz/submit`, { answers });
      setResult(res.data.result);
      setLastResult(res.data.result);
    } catch (err: any) {
      alert(err.response?.data?.error || "فشل إرسال نتائج الاختبار.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 glass-card rounded-[2rem] text-center font-black text-muted animate-pulse">
        جاري تحميل اختبار الدرس...
      </div>
    );
  }

  if (!quiz) {
    return null;
  }

  return (
    <div className="glass-card rounded-[2.5rem] p-6 md:p-8 border border-border-ui shadow-xl space-y-6 relative overflow-hidden my-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border-ui/50 pb-6">
        <div>
          <div className="flex items-center gap-3">
            <span className="text-2xl">📝</span>
            <h3 className="text-2xl font-black text-foreground">{quiz.title}</h3>
          </div>
          <p className="text-xs font-bold text-muted mt-1">
            درجة النجاح المطلوبة: <span className="text-primary-600 dark:text-primary-400 font-mono">{quiz.passingScore}%</span>
          </p>
        </div>

        {lastResult && (
          <div className={`px-5 py-2.5 rounded-2xl border text-xs font-black flex items-center gap-2 ${lastResult.passed ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20' : 'bg-warning-500/10 text-warning-600 border-warning-500/20'}`}>
            <span>{lastResult.passed ? "✓ اجتزت الاختبار بنجاح" : "⚠️ تحتاج لإعادة المحاولة"}</span>
            <span className="font-mono bg-surface px-2 py-0.5 rounded-md shadow-sm">{lastResult.score}%</span>
          </div>
        )}
      </div>

      {result ? (
        /* Quiz Result Screen */
        <div className="p-8 text-center space-y-6 bg-surface-hover/50 rounded-[2rem] border border-border-ui">
          <div className={`w-20 h-20 mx-auto rounded-full flex items-center justify-center text-4xl shadow-lg animate-bounce ${result.passed ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20' : 'bg-warning-500/10 text-warning-500 border border-warning-500/20'}`}>
            {result.passed ? "🏆" : "🔄"}
          </div>

          <div className="space-y-2">
            <h4 className="text-2xl font-black text-foreground">
              {result.passed ? "تهانينا! أداء رائع 🎉" : "حاول مرة أخرى لتحسين نتيجتك"}
            </h4>
            <p className="text-sm font-bold text-muted">
              درجتك: <span className="text-primary-600 dark:text-primary-400 text-lg font-mono">{result.score}%</span> ({result.earnedPoints} من {result.totalPoints} نقطة)
            </p>
          </div>

          {/* Display Sample Answers for Essay Questions */}
          {quiz.questions.some(q => q.type === "ESSAY" && q.sampleAnswer) && (
            <div className="text-start space-y-3 pt-4 border-t border-border-ui max-w-xl mx-auto">
              <h5 className="text-xs font-black text-muted uppercase tracking-wider">الإجابات النموذجية للأسئلة المقالية:</h5>
              {quiz.questions.filter(q => q.type === "ESSAY" && q.sampleAnswer).map((q, idx) => (
                <div key={q.id} className="bg-surface p-4 rounded-xl border border-border-ui text-xs font-medium space-y-1">
                  <p className="font-bold text-foreground">{idx + 1}. {q.questionText}</p>
                  <p className="text-emerald-600 dark:text-emerald-400 font-sans">إجابة المعلم: {q.sampleAnswer}</p>
                </div>
              ))}
            </div>
          )}

          <button
            onClick={() => {
              setResult(null);
              setAnswers({});
            }}
            className="px-8 py-3 gradient-primary text-white rounded-2xl font-black text-xs shadow-lg shadow-primary-500/20 hover:scale-105 transition-all"
          >
            إعادة تقديم الاختبار 🔄
          </button>
        </div>
      ) : (
        /* Questions Form */
        <div className="space-y-6">
          {quiz.questions.map((q, qIndex) => (
            <div key={q.id} className="bg-surface-hover/40 p-5 rounded-[1.5rem] border border-border-ui/60 space-y-4">
              <h4 className="text-sm font-black text-foreground flex items-center gap-3">
                <span className="w-7 h-7 rounded-xl bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center text-xs font-mono border border-primary-500/20">
                  {qIndex + 1}
                </span>
                <span>{q.questionText}</span>
                {q.type === "TRUE_FALSE" && <span className="text-[10px] font-bold px-2 py-0.5 bg-emerald-500/10 text-emerald-600 rounded-md border border-emerald-500/20">صح / خطأ</span>}
                {q.type === "ESSAY" && <span className="text-[10px] font-bold px-2 py-0.5 bg-bprimary-500/10 text-bprimary-600 rounded-md border border-bprimary-500/20">سؤال مقالي</span>}
              </h4>

              {/* MCQ Options */}
              {q.type === "MCQ" && (
                <div className="space-y-2.5 ps-10">
                  {q.options.map((opt) => {
                    const isSelected = answers[q.id] === opt.id;
                    return (
                      <label
                        key={opt.id}
                        onClick={() => handleSelectOption(q.id, opt.id)}
                        className={`flex items-center gap-3 p-3.5 rounded-xl border text-xs font-bold cursor-pointer transition-all ${isSelected ? 'bg-primary-500/10 border-primary-500 text-primary-700 dark:text-primary-300 shadow-sm' : 'bg-surface hover:bg-surface-hover border-border-ui/70 text-foreground'}`}
                      >
                        <input
                          type="radio"
                          name={`q-${q.id}`}
                          checked={isSelected}
                          onChange={() => {}}
                          className="w-4 h-4 text-primary-600 focus:ring-primary-500"
                        />
                        <span>{opt.optionText}</span>
                      </label>
                    );
                  })}
                </div>
              )}

              {/* True / False Options */}
              {q.type === "TRUE_FALSE" && (
                <div className="flex gap-4 ps-10">
                  {q.options.map((opt) => {
                    const isSelected = answers[q.id] === opt.id || answers[q.id] === opt.optionText;
                    return (
                      <label
                        key={opt.id}
                        onClick={() => handleSelectOption(q.id, opt.id)}
                        className={`flex-1 flex items-center justify-center gap-3 p-4 rounded-xl border text-xs font-black cursor-pointer transition-all ${isSelected ? 'bg-emerald-500/10 border-emerald-500 text-emerald-600 shadow-sm' : 'bg-surface hover:bg-surface-hover border-border-ui text-foreground'}`}
                      >
                        <input
                          type="radio"
                          name={`tf-${q.id}`}
                          checked={isSelected}
                          onChange={() => {}}
                          className="w-4 h-4 text-emerald-600 focus:ring-emerald-500"
                        />
                        <span>{opt.optionText}</span>
                      </label>
                    );
                  })}
                </div>
              )}

              {/* Essay Answer Textarea */}
              {q.type === "ESSAY" && (
                <div className="ps-10 space-y-1">
                  <textarea
                    rows={3}
                    value={answers[q.id] || ""}
                    onChange={(e) => handleSelectOption(q.id, e.target.value)}
                    placeholder="اكتب إجابتك بالتفصيل هنا..."
                    className="w-full bg-surface border border-border-ui rounded-xl px-4 py-3 text-xs font-medium text-foreground focus:outline-none focus:border-primary-500"
                  />
                </div>
              )}
            </div>
          ))}

          <button
            onClick={handleSubmitQuiz}
            disabled={submitting}
            className="w-full py-4 gradient-primary hover:gradient-primary-hover text-white rounded-2xl font-black text-sm shadow-xl shadow-primary-500/25 hover:scale-[1.01] active:scale-95 transition-all disabled:opacity-50"
          >
            {submitting ? "جاري التصحيح وتأكيد النتيجة..." : "تسليم إجابات الاختبار 🚀"}
          </button>
        </div>
      )}
    </div>
  );
}
