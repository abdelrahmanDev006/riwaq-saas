"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import api from "@/lib/api";
import { ConfirmModal } from "@/components/ConfirmModal";

type QuestionType = "MCQ" | "TRUE_FALSE" | "ESSAY";

interface Option {
  id?: string;
  optionText: string;
  isCorrect: boolean;
}

interface Question {
  id?: string;
  questionText: string;
  type: QuestionType;
  points: number;
  sampleAnswer?: string;
  options: Option[];
}

interface QuizBuilderModalProps {
  lessonId: string;
  lessonTitle: string;
  isOpen: boolean;
  onClose: () => void;
}

export default function QuizBuilderModal({ lessonId, lessonTitle, isOpen, onClose }: QuizBuilderModalProps) {
  const [title, setTitle] = useState("اختبار قصير على الدرس");
  const [passingScore, setPassingScore] = useState(70);
  const [questions, setQuestions] = useState<Question[]>([
    {
      questionText: "",
      type: "MCQ",
      points: 1,
      options: [
        { optionText: "", isCorrect: true },
        { optionText: "", isCorrect: false },
      ],
    },
  ]);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [mounted, setMounted] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isOpen && lessonId) {
      fetchQuiz();
    }
  }, [isOpen, lessonId]);

  const fetchQuiz = async () => {
    setLoading(true);
    setError("");
    setSuccess("");
    try {
      const res = await api.get(`/lessons/${lessonId}/quiz`);
      if (res.data.quiz) {
        setTitle(res.data.quiz.title || "اختبار قصير على الدرس");
        setPassingScore(res.data.quiz.passingScore || 70);
        if (res.data.quiz.questions && res.data.quiz.questions.length > 0) {
          setQuestions(
            res.data.quiz.questions.map((q: any) => ({
              id: q.id,
              questionText: q.questionText,
              type: q.type || "MCQ",
              points: q.points || 1,
              sampleAnswer: q.sampleAnswer || "",
              options: (q.options || []).map((opt: any) => ({
                id: opt.id,
                optionText: opt.optionText,
                isCorrect: !!opt.isCorrect,
              })),
            }))
          );
        }
      }
    } catch (err) {
      console.error("Failed to load quiz", err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddQuestion = (type: QuestionType = "MCQ") => {
    let initialOptions: Option[] = [];
    if (type === "MCQ") {
      initialOptions = [
        { optionText: "", isCorrect: true },
        { optionText: "", isCorrect: false },
      ];
    } else if (type === "TRUE_FALSE") {
      initialOptions = [
        { optionText: "صح", isCorrect: true },
        { optionText: "خطأ", isCorrect: false },
      ];
    }

    setQuestions((prev) => [
      ...prev,
      {
        questionText: "",
        type,
        points: 1,
        options: initialOptions,
      },
    ]);
  };

  const handleTypeChange = (qIndex: number, newType: QuestionType) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIndex) return q;
        let newOptions: Option[] = q.options;
        if (newType === "TRUE_FALSE") {
          newOptions = [
            { optionText: "صح", isCorrect: true },
            { optionText: "خطأ", isCorrect: false },
          ];
        } else if (newType === "MCQ" && q.options.length < 2) {
          newOptions = [
            { optionText: "", isCorrect: true },
            { optionText: "", isCorrect: false },
          ];
        } else if (newType === "ESSAY") {
          newOptions = [];
        }
        return { ...q, type: newType, options: newOptions };
      })
    );
  };

  const handleRemoveQuestion = (qIndex: number) => {
    setQuestions((prev) => prev.filter((_, i) => i !== qIndex));
  };

  const handleAddOption = (qIndex: number) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIndex) return q;
        return {
          ...q,
          options: [...q.options, { optionText: "", isCorrect: false }],
        };
      })
    );
  };

  const handleRemoveOption = (qIndex: number, optIndex: number) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIndex) return q;
        if (q.options.length <= 2) return q;
        return {
          ...q,
          options: q.options.filter((_, oi) => oi !== optIndex),
        };
      })
    );
  };

  const handleSelectCorrect = (qIndex: number, optIndex: number) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIndex) return q;
        return {
          ...q,
          options: q.options.map((opt, oi) => ({
            ...opt,
            isCorrect: oi === optIndex,
          })),
        };
      })
    );
  };

  const handleSave = async () => {
    setError("");
    setSuccess("");

    if (!title.trim()) {
      setError("عنوان الاختبار مطلوب.");
      return;
    }

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.questionText.trim()) {
        setError(`السؤال رقم ${i + 1} فارغ.`);
        return;
      }
      if (q.type === "MCQ" || q.type === "TRUE_FALSE") {
        for (let j = 0; j < q.options.length; j++) {
          if (!q.options[j].optionText.trim()) {
            setError(`الخيار رقم ${j + 1} في السؤال رقم ${i + 1} فارغ.`);
            return;
          }
        }
      }
    }

    setSaving(true);
    try {
      await api.post(`/lessons/${lessonId}/quiz`, {
        title,
        passingScore,
        questions,
      });
      setSuccess("تم حفظ الاختبار بنجاح!");
      setTimeout(() => {
        onClose();
      }, 1000);
    } catch (err: any) {
      setError(err.response?.data?.error || "فشل حفظ الاختبار.");
    } finally {
      setSaving(false);
    }
  };

  const executeDeleteQuiz = async () => {
    setShowDeleteConfirm(false);
    setSaving(true);
    try {
      await api.delete(`/lessons/${lessonId}/quiz`);
      setSuccess("تم حذف الاختبار");
      setTimeout(() => {
        onClose();
      }, 1000);
    } catch (err) {
      setError("فشل حذف الاختبار");
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen || !mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-[99999] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto font-sans animate-in fade-in duration-200">
      <div className="bg-surface border border-border-ui rounded-[2.5rem] p-6 md:p-8 max-w-3xl w-full shadow-2xl space-y-6 relative max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border-ui pb-4 shrink-0">
          <div>
            <h2 className="text-2xl font-black text-foreground">بناء وتعديل اختبار الدرس</h2>
            <p className="text-xs font-bold text-muted mt-1">
              الدرس: <span className="text-primary-600 dark:text-primary-400">{lessonTitle}</span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-surface-hover hover:bg-border-ui text-foreground flex items-center justify-center transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        {error && (
          <div className="p-4 bg-danger-500/10 border border-danger-500/20 text-danger-600 rounded-2xl text-xs font-bold shrink-0">
            {error}
          </div>
        )}

        {success && (
          <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 rounded-2xl text-xs font-bold shrink-0">
            {success}
          </div>
        )}

        {loading ? (
          <div className="p-12 text-center text-muted font-bold animate-pulse">جاري تحميل بيانات الاختبار...</div>
        ) : (
          <div className="flex-1 overflow-y-auto space-y-6 pe-2 custom-scrollbar">
            {/* Quiz General Settings */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-surface-hover/40 p-4 rounded-2xl border border-border-ui/50">
              <div className="md:col-span-2 space-y-1.5">
                <label className="text-xs font-black text-muted ms-1">عنوان الاختبار *</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full bg-surface border border-border-ui rounded-xl px-4 py-2.5 text-sm font-bold text-foreground focus:outline-none focus:border-primary-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-black text-muted ms-1">نسبة النجاح المطلوبة (%)</label>
                <input
                  type="number"
                  min="10"
                  max="100"
                  value={passingScore}
                  onChange={(e) => setPassingScore(Number(e.target.value))}
                  className="w-full bg-surface border border-border-ui rounded-xl px-4 py-2.5 text-sm font-bold text-foreground focus:outline-none focus:border-primary-500"
                />
              </div>
            </div>

            {/* Questions List */}
            <div className="space-y-6">
              {questions.map((q, qIndex) => (
                <div key={qIndex} className="bg-surface-hover/60 border border-border-ui p-5 rounded-2xl space-y-4 relative group">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-black bg-primary-500/10 text-primary-600 dark:text-primary-400 px-3 py-1 rounded-lg border border-primary-500/20">
                        السؤال {qIndex + 1}
                      </span>
                      {/* Question Type Selector */}
                      <select
                        value={q.type}
                        onChange={(e) => handleTypeChange(qIndex, e.target.value as QuestionType)}
                        className="bg-surface border border-border-ui rounded-xl px-3 py-1 text-xs font-black text-foreground focus:outline-none focus:border-primary-500"
                      >
                        <option value="MCQ">اختيار من متعدد (MCQ)</option>
                        <option value="TRUE_FALSE">صح أو خطأ</option>
                        <option value="ESSAY">سؤال مقالي</option>
                      </select>
                    </div>

                    {questions.length > 1 && (
                      <button
                        onClick={() => handleRemoveQuestion(qIndex)}
                        className="text-xs font-bold text-danger-500 hover:underline"
                      >
                        حذف السؤال
                      </button>
                    )}
                  </div>

                  <input
                    type="text"
                    value={q.questionText}
                    onChange={(e) => {
                      const val = e.target.value;
                      setQuestions((prev) =>
                        prev.map((item, i) => (i === qIndex ? { ...item, questionText: val } : item))
                      );
                    }}
                    placeholder={
                      q.type === "TRUE_FALSE"
                        ? "اكتب العبارة للطلب منه تحديد صحتها من عدمها..."
                        : q.type === "ESSAY"
                        ? "اكتب السؤال المقالي هنا..."
                        : "اكتب نص السؤال هنا..."
                    }
                    className="w-full bg-surface border border-border-ui rounded-xl px-4 py-3 text-sm font-bold text-foreground focus:outline-none focus:border-primary-500"
                  />

                  {/* MCQ Options */}
                  {q.type === "MCQ" && (
                    <div className="space-y-2.5 pt-2">
                      <label className="text-[11px] font-black text-muted block ms-1">الخيارات (حدد الاختيار الصحيح):</label>
                      {q.options.map((opt, optIndex) => (
                        <div key={optIndex} className="flex items-center gap-3">
                          <input
                            type="radio"
                            name={`correct-${qIndex}`}
                            checked={opt.isCorrect}
                            onChange={() => handleSelectCorrect(qIndex, optIndex)}
                            className="w-4 h-4 text-primary-600 focus:ring-primary-500 cursor-pointer"
                            title="تحديد كإجابة صحيحة"
                          />
                          <input
                            type="text"
                            value={opt.optionText}
                            onChange={(e) => {
                              const val = e.target.value;
                              setQuestions((prev) =>
                                prev.map((item, i) => {
                                  if (i !== qIndex) return item;
                                  return {
                                    ...item,
                                    options: item.options.map((o, oi) => (oi === optIndex ? { ...o, optionText: val } : o)),
                                  };
                                })
                              );
                            }}
                            placeholder={`الخيار ${optIndex + 1}`}
                            className={`flex-1 bg-surface border rounded-xl px-4 py-2.5 text-xs font-bold text-foreground focus:outline-none ${opt.isCorrect ? 'border-emerald-500 bg-emerald-500/5' : 'border-border-ui'}`}
                          />
                          {q.options.length > 2 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveOption(qIndex, optIndex)}
                              className="text-muted hover:text-danger-500 p-2 transition-colors"
                            >
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" /></svg>
                            </button>
                          )}
                        </div>
                      ))}

                      <button
                        type="button"
                        onClick={() => handleAddOption(qIndex)}
                        className="text-xs font-bold text-primary-600 dark:text-primary-400 hover:underline pt-1 block"
                      >
                        + إضافة خيار آخر
                      </button>
                    </div>
                  )}

                  {/* True / False Options */}
                  {q.type === "TRUE_FALSE" && (
                    <div className="space-y-2.5 pt-2">
                      <label className="text-[11px] font-black text-muted block ms-1">حدد الإجابة الصحيحة للعبارة:</label>
                      <div className="flex gap-4">
                        {q.options.map((opt, optIndex) => (
                          <label
                            key={optIndex}
                            onClick={() => handleSelectCorrect(qIndex, optIndex)}
                            className={`flex-1 flex items-center justify-center gap-2 p-3 rounded-xl border text-xs font-black cursor-pointer transition-all ${opt.isCorrect ? 'bg-emerald-500/10 border-emerald-500 text-emerald-600 shadow-sm' : 'bg-surface hover:bg-surface-hover border-border-ui text-muted'}`}
                          >
                            <input
                              type="radio"
                              name={`correct-tf-${qIndex}`}
                              checked={opt.isCorrect}
                              onChange={() => handleSelectCorrect(qIndex, optIndex)}
                              className="w-4 h-4 text-emerald-600 focus:ring-emerald-500"
                            />
                            <span>{opt.optionText}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Essay Sample Answer */}
                  {q.type === "ESSAY" && (
                    <div className="space-y-1.5 pt-2">
                      <label className="text-[11px] font-black text-muted block ms-1">الإجابة النموذجية / ملاحطات التقييم (اختياري)</label>
                      <textarea
                        rows={2}
                        value={q.sampleAnswer || ""}
                        onChange={(e) => {
                          const val = e.target.value;
                          setQuestions((prev) =>
                            prev.map((item, i) => (i === qIndex ? { ...item, sampleAnswer: val } : item))
                          );
                        }}
                        placeholder="اكتب الإجابة النموذجية التي تظهر للطالب للاسترشاد بها بعد الحل..."
                        className="w-full bg-surface border border-border-ui rounded-xl px-4 py-2 text-xs font-medium text-foreground focus:outline-none focus:border-primary-500"
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Add Question Actions */}
            <div className="grid grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => handleAddQuestion("MCQ")}
                className="py-3 border border-dashed border-primary-500/40 text-primary-600 dark:text-primary-400 rounded-2xl font-black text-xs hover:bg-primary-500/5 transition-all"
              >
                + إضافة سؤال اختيار من متعدد
              </button>
              <button
                type="button"
                onClick={() => handleAddQuestion("TRUE_FALSE")}
                className="py-3 border border-dashed border-emerald-500/40 text-emerald-600 dark:text-emerald-400 rounded-2xl font-black text-xs hover:bg-emerald-500/5 transition-all"
              >
                + إضافة سؤال صح أو خطأ
              </button>
              <button
                type="button"
                onClick={() => handleAddQuestion("ESSAY")}
                className="py-3 border border-dashed border-primary-500/40 text-primary-600 dark:text-primary-400 rounded-2xl font-black text-xs hover:bg-primary-500/5 transition-all"
              >
                + إضافة سؤال مقالي
              </button>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center justify-between border-t border-border-ui pt-4 shrink-0">
          <button
            type="button"
            onClick={() => setShowDeleteConfirm(true)}
            disabled={saving}
            className="px-5 py-2.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 rounded-xl font-bold text-sm transition-all cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
            حذف الاختبار
          </button>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 bg-surface-hover text-foreground font-bold text-xs rounded-xl"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="px-6 py-2.5 gradient-primary text-white font-black text-xs rounded-xl shadow-lg shadow-primary-500/20 hover:scale-105 transition-all disabled:opacity-50"
            >
              {saving ? "جاري الحفظ..." : "حفظ الاختبار"}
            </button>
          </div>
        </div>
      </div>
      {/* Custom Confirm Modal */}
      <ConfirmModal
        isOpen={showDeleteConfirm}
        title="حذف الاختبار بالكامل"
        message="هل أنت متأكد من رغبتك في حذف هذا الاختبار بالكامل ومسح كافة أسئلته ودرجات الطلاب المتعلقة به؟"
        confirmText="نعم، احذف الاختبار"
        cancelText="تراجع"
        variant="danger"
        loading={saving}
        onConfirm={executeDeleteQuiz}
        onClose={() => setShowDeleteConfirm(false)}
      />
    </div>,
    document.body
  );
}
