"use client";

import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import api from "@/lib/api";
import { ConfirmModal } from "@/components/ConfirmModal";
import { resolveStorageUrl } from "@/lib/storage";
import {
  Check,
  CheckCircle2,
  Clock,
  FileQuestion,
  Plus,
  PlusCircle,
  Sparkles,
  Trash2,
  X,
  Image as ImageIcon,
  Upload,
  Loader2,
  ZoomIn,
} from "lucide-react";

type QuestionType = "MCQ" | "TRUE_FALSE" | "ESSAY";

interface Option {
  id?: string;
  optionText: string;
  isCorrect: boolean;
}

interface Question {
  id?: string;
  questionText: string;
  imageUrl?: string | null;
  type: QuestionType;
  points: number;
  sampleAnswer?: string;
  options: Option[];
}

interface QuizBuilderModalProps {
  hasProtectedAccess?: boolean;
  lessonId: string;
  lessonTitle: string;
  isOpen: boolean;
  onClose: () => void;
}

const getQuizStructureKey = (quizTitle: string, score: number, items: Question[]) =>
  JSON.stringify({
    title: quizTitle,
    passingScore: score,
    questions: items.map((question) => ({
      id: question.id ?? null,
      questionText: question.questionText,
      imageUrl: question.imageUrl ?? null,
      type: question.type,
      points: question.points,
      sampleAnswer: question.sampleAnswer ?? "",
      options: (question.options ?? []).map((option) => ({
        optionText: option.optionText,
        isCorrect: Boolean(option.isCorrect),
      })),
    })),
  });

export default function QuizBuilderModal({ lessonId, lessonTitle, isOpen, onClose, hasProtectedAccess = false }: QuizBuilderModalProps) {
  const [title, setTitle] = useState("اختبار تقييم استيعاب الدرس");
  const [passingScore, setPassingScore] = useState(70);
  const [timeLimitMinutes, setTimeLimitMinutes] = useState(0);
  const [questions, setQuestions] = useState<Question[]>([
    {
      questionText: "",
      imageUrl: null,
      type: "MCQ",
      points: 1,
      options: [
        { optionText: "", isCorrect: true },
        { optionText: "", isCorrect: false },
      ],
    },
  ]);

  const [quizId, setQuizId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [mounted, setMounted] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [uploadingImageIndex, setUploadingImageIndex] = useState<number | null>(null);
  const [previewZoomImage, setPreviewZoomImage] = useState<string | null>(null);
  const protectedStructureSnapshotRef = useRef<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isOpen && lessonId) {
      fetchQuiz();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, lessonId]);

  const fetchQuiz = async () => {
    setLoading(true);
    setError("");
    setSuccess("");
    try {
      let res;
      try {
        res = await api.get(`/lessons/${lessonId}/quiz/admin`);
      } catch {
        res = await api.get(`/lessons/${lessonId}/quiz`);
      }
      setQuizId(res.data.quiz?.id || null);
      if (res.data.quiz) {
        const loadedTitle = res.data.quiz.title || "اختبار تقييم استيعاب الدرس";
        const loadedPassingScore = res.data.quiz.passingScore ?? 70;
        const loadedQuestions: Question[] = (res.data.quiz.questions || []).map((q: any) => ({
          id: q.id,
          questionText: q.questionText,
          imageUrl: q.imageUrl || null,
          type: q.type || "MCQ",
          points: q.points ?? 1,
          sampleAnswer: q.sampleAnswer || "",
          options: (q.options || []).map((opt: any) => ({
            id: opt.id,
            optionText: opt.optionText,
            isCorrect: Boolean(opt.isCorrect),
          })),
        }));
        const visibleQuestions: Question[] = loadedQuestions.length > 0 ? loadedQuestions : [{
          questionText: "",
          imageUrl: null,
          type: "MCQ",
          points: 1,
          options: [
            { optionText: "", isCorrect: true },
            { optionText: "", isCorrect: false },
          ],
        }];
        setTitle(loadedTitle);
        setPassingScore(loadedPassingScore);
        setTimeLimitMinutes(res.data.quiz.timeLimitMinutes || 0);
        setQuestions(visibleQuestions);
        protectedStructureSnapshotRef.current = getQuizStructureKey(loadedTitle, loadedPassingScore, visibleQuestions);
      } else {
        protectedStructureSnapshotRef.current = null;
      }
    } catch (err) {
      console.error("Failed to load quiz", err);
    } finally {
      setLoading(false);
    }
  };

  const handleImageUpload = async (qIndex: number, file: File) => {
    const validTypes = ["image/jpeg", "image/png", "image/webp"];
    if (!validTypes.includes(file.type)) {
      setError("نوع الصورة غير مدعوم. المسموح به فقط JPG, PNG, WEBP.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("حجم الصورة كبير جداً. الحد الأقصى هو 5 ميجابايت.");
      return;
    }

    setUploadingImageIndex(qIndex);
    setError("");
    try {
      const presignRes = await api.post("/uploads/presigned-quiz-image-url", {
        fileName: file.name,
        fileType: file.type,
        fileSize: file.size,
      });

      const { uploadUrl, key } = presignRes.data;

      const putRes = await fetch(uploadUrl, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": file.type },
      });

      if (!putRes.ok) {
        throw new Error(`فشل رفع الصورة (${putRes.status})`);
      }

      setQuestions((prev) =>
        prev.map((item, i) => (i === qIndex ? { ...item, imageUrl: key } : item))
      );
    } catch (err: any) {
      console.error("Quiz image upload failed", err);
      setError(err.response?.data?.error || err.message || "فشل رفع صورة السؤال.");
    } finally {
      setUploadingImageIndex(null);
    }
  };

  const handleRemoveImage = (qIndex: number) => {
    setQuestions((prev) =>
      prev.map((item, i) => (i === qIndex ? { ...item, imageUrl: null } : item))
    );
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
        imageUrl: null,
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

    if (hasProtectedAccess && quizId) {
      if (protectedStructureSnapshotRef.current === null) {
        setError("تعذر التحقق من محتوى الاختبار. أعد تحميله قبل حفظ المدة.");
        return;
      }
      if (getQuizStructureKey(title, passingScore, questions) !== protectedStructureSnapshotRef.current) {
        setError("حقوق الطلاب تمنع تغيير بنية الاختبار المشترى. احفظ المدة وحدها مع إبقاء الأسئلة والدرجات كما هي.");
        return;
      }

      setSaving(true);
      try {
        await api.patch(`/lessons/${lessonId}/quiz/time-limit`, {
          timeLimitMinutes: Math.max(0, Number(timeLimitMinutes) || 0),
        });
        setSuccess("تم حفظ مدة الاختبار مع الحفاظ على الأسئلة والدرجات.");
        setTimeout(onClose, 1000);
      } catch (err: any) {
        setError(err.response?.data?.error || "فشل حفظ مدة الاختبار.");
      } finally {
        setSaving(false);
      }
      return;
    }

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
      const saveRes = await api.post(`/lessons/${lessonId}/quiz`, {
        title,
        passingScore,
        timeLimitMinutes: Math.max(0, Number(timeLimitMinutes) || 0),
        questions,
      });
      if (saveRes.data?.quiz?.questions && saveRes.data.quiz.questions.length > 0) {
        setQuestions(
          saveRes.data.quiz.questions.map((q: any) => ({
            id: q.id,
            questionText: q.questionText,
            imageUrl: q.imageUrl || null,
            type: q.type || "MCQ",
            points: q.points || 1,
            sampleAnswer: q.sampleAnswer || "",
            options: (q.options || []).map((opt: any) => ({
              id: opt.id,
              optionText: opt.optionText,
              isCorrect: Boolean(opt.isCorrect),
            })),
          }))
        );
      }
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
    if (hasProtectedAccess && quizId) { setShowDeleteConfirm(false); setError("حقوق الطلاب تمنع حذف الاختبار المشترى."); return; }
    setShowDeleteConfirm(false);
    setSaving(true);
    try {
      await api.delete(`/lessons/${lessonId}/quiz`);
      setSuccess("تم حذف الاختبار بنجاح");
      setTimeout(() => {
        onClose();
      }, 1000);
    } catch (error: any) {
      setError(error.response?.data?.error || "تعذر حذف الاختبار. حقوق الطلاب محفوظة.");
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen || !mounted) return null;

  const totalPoints = questions.reduce((acc, q) => acc + (Number(q.points) || 1), 0);

  return createPortal(
    <div className="fixed inset-0 z-[99999] bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto font-sans animate-in fade-in duration-200" dir="rtl">
      <div className="bg-surface border border-border-ui rounded-3xl p-5 sm:p-8 max-w-4xl w-full shadow-2xl space-y-6 relative max-h-[92vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-border-ui pb-4 shrink-0">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center">
                <FileQuestion className="w-4 h-4" />
              </span>
              <h2 className="text-xl sm:text-2xl font-black text-foreground">بناء وتعديل اختبار الدرس</h2>
            </div>
            <p className="text-xs font-bold text-muted">
              الدرس: <span className="text-primary-600 dark:text-primary-400 font-bold">{lessonTitle}</span>
            </p>
          </div>

          <button
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-surface-hover hover:bg-border-ui text-muted hover:text-foreground flex items-center justify-center transition-colors"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div role="alert" className="p-4 bg-danger-50 dark:bg-danger-500/10 border border-danger-200 dark:border-danger-500/20 text-danger-700 dark:text-danger-400 rounded-2xl text-xs font-bold shrink-0 animate-in fade-in">
            {error}
          </div>
        )}

        {success && (
          <div className="p-4 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-300 rounded-2xl text-xs font-bold shrink-0 animate-in fade-in">
            {success}
          </div>
        )}

        {loading ? (
          <div className="p-16 text-center space-y-3 font-bold text-muted animate-pulse">
            <div className="w-10 h-10 border-4 border-primary-500/30 border-t-primary-600 rounded-full animate-spin mx-auto"></div>
            <p className="text-sm font-black text-foreground">جاري تحميل بيانات الاختبار...</p>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto space-y-6 pe-1 custom-scrollbar">
            {/* General Settings Panel */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 bg-surface-hover/50 p-5 rounded-2xl border border-border-ui">
              {/* Quiz Title */}
              <div className="md:col-span-6 space-y-1.5">
                <label className="text-xs font-black text-foreground block ms-1">عنوان الاختبار *</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: اختبار شامل على الوحدة الأولى"
                  className="w-full bg-surface border border-border-ui rounded-xl px-4 py-2.5 text-sm font-bold text-foreground focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 shadow-xs"
                />
              </div>

              {/* Passing Score */}
              <div className="md:col-span-3 space-y-1.5">
                <label className="text-xs font-black text-foreground block ms-1">نسبة النجاح المطلوبة (%)</label>
                <div className="relative">
                  <input
                    type="number"
                    min="10"
                    max="100"
                    value={passingScore}
                    onChange={(e) => setPassingScore(Number(e.target.value))}
                    className="w-full bg-surface border border-border-ui rounded-xl px-4 py-2.5 text-sm font-bold text-foreground focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 shadow-xs font-mono"
                  />
                  <span className="absolute end-3 top-2.5 text-xs text-muted font-bold">%</span>
                </div>
              </div>

              {/* Timer Limit Minutes */}
              <div className="md:col-span-3 space-y-1.5">
                <label className="text-xs font-black text-foreground flex items-center justify-between ms-1">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-primary-600" />
                    <span>مدة الاختبار (بالدقائق)</span>
                  </span>
                  <span className="text-[10px] text-muted font-normal">{timeLimitMinutes === 0 ? "مفتوح" : `${timeLimitMinutes} دقيقة`}</span>
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    max="300"
                    value={timeLimitMinutes}
                    onChange={(e) => setTimeLimitMinutes(Math.max(0, Number(e.target.value) || 0))}
                    placeholder="0 = بدون توقيت"
                    className="w-full bg-surface border border-border-ui rounded-xl px-4 py-2.5 text-sm font-bold text-foreground focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 shadow-xs font-mono"
                  />
                  <span className="absolute end-3 top-2.5 text-xs text-muted font-bold">د</span>
                </div>
              </div>

              {/* Quick Time Presets */}
              <div className="md:col-span-12 flex items-center gap-2 flex-wrap pt-1">
                <span className="text-[11px] font-bold text-muted">تحديد سريع للمدة:</span>
                {[0, 5, 10, 15, 20, 30, 45, 60].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setTimeLimitMinutes(mins)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-black border transition-all ${
                      timeLimitMinutes === mins
                        ? "bg-primary-600 text-white border-primary-600 shadow-xs"
                        : "bg-surface text-muted border-border-ui hover:bg-surface-hover hover:text-foreground"
                    }`}
                  >
                    {mins === 0 ? "بدون وقت (مفتوح)" : `${mins} دقيقة`}
                  </button>
                ))}
              </div>
            </div>

            {/* Questions List */}
            <div className="space-y-5">
              <div className="flex items-center justify-between px-1">
                <h4 className="text-sm font-black text-foreground flex items-center gap-2">
                  <span>قائمة الأسئلة ({questions.length})</span>
                  <span className="text-[11px] font-bold text-muted font-mono bg-surface-hover px-2 py-0.5 rounded-md border border-border-ui">
                    إجمالي النقاط: {totalPoints}
                  </span>
                </h4>
              </div>

              {questions.map((q, qIndex) => (
                <div
                  key={qIndex}
                  className="bg-surface border border-border-ui p-5 sm:p-6 rounded-2xl space-y-4 shadow-sm hover:border-primary-300 dark:hover:border-primary-500/30 transition-all relative group"
                >
                  {/* Question Top Row */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border-ui/60">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="w-7 h-7 rounded-xl bg-primary-600 text-white flex items-center justify-center text-xs font-black shadow-xs">
                        {qIndex + 1}
                      </span>

                      {/* Type Switcher */}
                      <select
                        value={q.type}
                        onChange={(e) => handleTypeChange(qIndex, e.target.value as QuestionType)}
                        className="bg-surface-hover border border-border-ui rounded-xl px-3 py-1.5 text-xs font-black text-foreground focus:outline-none focus:border-primary-500"
                      >
                        <option value="MCQ">اختيار من متعدد (MCQ)</option>
                        <option value="TRUE_FALSE">صح أو خطأ</option>
                        <option value="ESSAY">سؤال مقالي (تحليلي)</option>
                      </select>

                      {/* Points input */}
                      <div className="flex items-center gap-1.5 bg-surface-hover border border-border-ui rounded-xl px-2.5 py-1">
                        <span className="text-[10px] font-bold text-muted">النقاط:</span>
                        <input
                          type="number"
                          min="1"
                          max="50"
                          value={q.points || 1}
                          onChange={(e) => {
                            const val = Math.max(1, Number(e.target.value) || 1);
                            setQuestions((prev) =>
                              prev.map((item, i) => (i === qIndex ? { ...item, points: val } : item))
                            );
                          }}
                          className="w-10 text-center font-bold text-xs bg-transparent text-foreground focus:outline-none font-mono"
                        />
                      </div>
                    </div>

                    {questions.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveQuestion(qIndex)}
                        className="text-xs font-bold text-danger-600 hover:text-danger-700 hover:bg-danger-50 dark:hover:bg-danger-500/10 px-2.5 py-1.5 rounded-lg transition-colors flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>حذف</span>
                      </button>
                    )}
                  </div>

                  {/* Question Text Input */}
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-muted block ms-1">نص السؤال *</label>
                    <textarea
                      rows={2}
                      value={q.questionText}
                      onChange={(e) => {
                        const val = e.target.value;
                        setQuestions((prev) =>
                          prev.map((item, i) => (i === qIndex ? { ...item, questionText: val } : item))
                        );
                      }}
                      placeholder={
                        q.type === "TRUE_FALSE"
                          ? "اكتب العبارة للطلب من الطالب تحديد صحتها من عدمها..."
                          : q.type === "ESSAY"
                          ? "اكتب نص السؤال المقالي بالتفصيل..."
                          : "اكتب نص السؤال هنا..."
                      }
                      className="w-full bg-surface-hover/50 border border-border-ui rounded-xl px-4 py-2.5 text-sm font-bold text-foreground focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20"
                    />
                  </div>

                  {/* Question Image Attachment (Optional) */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between ms-1">
                      <span className="text-[11px] font-bold text-muted flex items-center gap-1.5">
                        <ImageIcon className="w-3.5 h-3.5 text-primary-600 dark:text-primary-400" />
                        <span>صورة توضيحية للسؤال (اختياري - مثل رسم بياني، دائرة كهربية، خريطة)</span>
                      </span>
                      {uploadingImageIndex === qIndex && (
                        <span className="text-[10px] font-bold text-primary-600 flex items-center gap-1">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          <span>جاري رفع الصورة...</span>
                        </span>
                      )}
                    </div>

                    {q.imageUrl ? (
                      <div className="flex items-center gap-3 p-3 bg-surface-hover/60 border border-border-ui rounded-xl">
                        <div className="relative group/img shrink-0 rounded-lg overflow-hidden border border-border-ui/80 bg-background/50">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={resolveStorageUrl(q.imageUrl) || ""}
                            alt="صورة السؤال"
                            className="w-20 h-16 object-cover cursor-pointer hover:opacity-90 transition-opacity"
                            onClick={() => setPreviewZoomImage(resolveStorageUrl(q.imageUrl) || null)}
                            onError={(e) => {
                              e.currentTarget.style.display = "none";
                              const fallback = e.currentTarget.parentElement?.querySelector(".quiz-img-fallback");
                              if (fallback) (fallback as HTMLElement).classList.remove("hidden");
                            }}
                          />
                          <div className="quiz-img-fallback hidden w-20 h-16 bg-surface-hover flex flex-col items-center justify-center text-muted text-[10px] text-center p-1 font-bold">
                            <ImageIcon className="w-4 h-4 mb-0.5 opacity-50" />
                            <span>تعذر التحميل</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setPreviewZoomImage(resolveStorageUrl(q.imageUrl) || null)}
                            className="absolute inset-0 bg-black/40 text-white opacity-0 group-hover/img:opacity-100 flex items-center justify-center transition-opacity"
                            title="تكبير الصورة"
                          >
                            <ZoomIn className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="flex-1 min-w-0 space-y-0.5">
                          <p className="text-xs font-bold text-foreground truncate">
                            تم إرفاق صورة مع هذا السؤال
                          </p>
                          <p className="text-[10px] text-muted">
                            ستظهر هذه الصورة للطلاب أسفل نص السؤال أثناء الاختبار وفي شاشة المراجعة.
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <label className="cursor-pointer px-2.5 py-1.5 rounded-lg bg-surface hover:bg-border-ui border border-border-ui text-xs font-bold text-foreground transition-colors flex items-center gap-1">
                            <Upload className="w-3 h-3" />
                            <span>تغيير</span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              className="hidden"
                              disabled={uploadingImageIndex !== null}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) handleImageUpload(qIndex, file);
                                e.target.value = "";
                              }}
                            />
                          </label>

                          <button
                            type="button"
                            onClick={() => handleRemoveImage(qIndex)}
                            className="px-2.5 py-1.5 rounded-lg bg-danger-50 dark:bg-danger-500/10 hover:bg-danger-100 dark:hover:bg-danger-500/20 text-danger-600 dark:text-danger-400 border border-danger-200 dark:border-danger-500/20 text-xs font-bold transition-colors flex items-center gap-1"
                            title="حذف الصورة"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>حذف</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <label className="flex items-center justify-center gap-2 p-3 border-2 border-dashed border-border-ui hover:border-primary-500/50 hover:bg-primary-500/5 rounded-xl cursor-pointer transition-all group/upload">
                        <Upload className="w-4 h-4 text-muted group-hover/upload:text-primary-600 transition-colors" />
                        <span className="text-xs font-bold text-muted group-hover/upload:text-foreground transition-colors">
                          انقر هنا لإرفاق صورة توضيحية للسؤال (JPG, PNG, WEBP حتى 5MB)
                        </span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          disabled={uploadingImageIndex !== null}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleImageUpload(qIndex, file);
                            e.target.value = "";
                          }}
                        />
                      </label>
                    )}
                  </div>

                  {/* MCQ Options Management */}
                  {q.type === "MCQ" && (
                    <div className="space-y-2.5 pt-1">
                      <div className="flex items-center justify-between text-[11px] font-black text-muted ms-1">
                        <span>الخيارات (انقر لتحديد الإجابة الصحيحة):</span>
                      </div>

                      <div className="space-y-2">
                        {q.options.map((opt, optIndex) => (
                          <div
                            key={optIndex}
                            className={`flex items-center gap-2.5 p-2 rounded-xl border transition-all ${
                              opt.isCorrect
                                ? "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-500/40 text-emerald-950 dark:text-emerald-200"
                                : "bg-surface border-border-ui text-foreground"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => handleSelectCorrect(qIndex, optIndex)}
                              className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 transition-all ${
                                opt.isCorrect
                                  ? "bg-emerald-600 border-emerald-600 text-white shadow-xs"
                                  : "border-border-ui hover:border-primary-500 text-transparent"
                              }`}
                              title={opt.isCorrect ? "الإجابة الصحيحة" : "تحديد كإجابة صحيحة"}
                            >
                              <Check className="w-3.5 h-3.5 stroke-[3]" />
                            </button>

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
                              placeholder={`نص الخيار ${optIndex + 1}`}
                              className="flex-1 bg-transparent border-none text-xs font-bold text-foreground focus:outline-none px-2"
                            />

                            {opt.isCorrect && (
                              <span className="text-[10px] font-black text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-500/20 px-2 py-0.5 rounded-md shrink-0">
                                صحيحة 
                              </span>
                            )}

                            {q.options.length > 2 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveOption(qIndex, optIndex)}
                                className="text-muted hover:text-danger-600 p-1.5 transition-colors rounded-lg hover:bg-surface-hover"
                                title="حذف الخيار"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleAddOption(qIndex)}
                        className="text-xs font-black text-primary-600 dark:text-primary-400 hover:underline pt-1 inline-flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>إضافة خيار بديل</span>
                      </button>
                    </div>
                  )}

                  {/* True / False Options */}
                  {q.type === "TRUE_FALSE" && (
                    <div className="space-y-2 pt-1">
                      <label className="text-[11px] font-black text-muted block ms-1">حدد الإجابة الصحيحة للعبارة:</label>
                      <div className="grid grid-cols-2 gap-3">
                        {q.options.map((opt, optIndex) => (
                          <button
                            key={optIndex}
                            type="button"
                            onClick={() => handleSelectCorrect(qIndex, optIndex)}
                            className={`p-3 rounded-xl border font-black text-xs flex items-center justify-center gap-2 transition-all ${
                              opt.isCorrect
                                ? "bg-emerald-500/10 border-emerald-500 text-emerald-700 dark:text-emerald-300 shadow-xs"
                                : "bg-surface hover:bg-surface-hover border-border-ui text-muted"
                            }`}
                          >
                            <span
                              className={`w-5 h-5 rounded-full border flex items-center justify-center text-xs ${
                                opt.isCorrect ? "bg-emerald-600 text-white border-emerald-600" : "border-border-ui"
                              }`}
                            >
                              {opt.isCorrect && <Check className="w-3 h-3 stroke-[3]" />}
                            </span>
                            <span>{opt.optionText}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Essay Model Answer */}
                  {q.type === "ESSAY" && (
                    <div className="space-y-1.5 pt-1">
                      <label className="text-[11px] font-black text-muted block ms-1">
                        الإجابة النموذجية وملاحظات التقييم (اختياري - تظهر للطالب بعد الحل):
                      </label>
                      <textarea
                        rows={2}
                        value={q.sampleAnswer || ""}
                        onChange={(e) => {
                          const val = e.target.value;
                          setQuestions((prev) =>
                            prev.map((item, i) => (i === qIndex ? { ...item, sampleAnswer: val } : item))
                          );
                        }}
                        placeholder="اكتب الإجابة النموذجية التي يستعين بها الطالب لفهم الحل..."
                        className="w-full bg-surface-hover/40 border border-border-ui rounded-xl px-4 py-2 text-xs font-medium text-foreground focus:outline-none focus:border-primary-500"
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Quick Add Question Toolbar */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <button
                type="button"
                onClick={() => handleAddQuestion("MCQ")}
                className="p-3.5 border border-dashed border-primary-500/40 text-primary-600 dark:text-primary-400 bg-primary-50/50 dark:bg-primary-500/5 hover:bg-primary-50 dark:hover:bg-primary-500/10 rounded-2xl font-black text-xs transition-all flex items-center justify-center gap-2"
              >
                <PlusCircle className="w-4 h-4" />
                <span>+ سؤال اختيار من متعدد</span>
              </button>

              <button
                type="button"
                onClick={() => handleAddQuestion("TRUE_FALSE")}
                className="p-3.5 border border-dashed border-emerald-500/40 text-emerald-600 dark:text-emerald-400 bg-emerald-50/50 dark:bg-emerald-500/5 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 rounded-2xl font-black text-xs transition-all flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>+ سؤال صح أو خطأ</span>
              </button>

              <button
                type="button"
                onClick={() => handleAddQuestion("ESSAY")}
                className="p-3.5 border border-dashed border-sky-500/40 text-sky-600 dark:text-sky-400 bg-sky-50/50 dark:bg-sky-500/5 hover:bg-sky-50 dark:hover:bg-sky-500/10 rounded-2xl font-black text-xs transition-all flex items-center justify-center gap-2"
              >
                <FileQuestion className="w-4 h-4" />
                <span>+ سؤال مقالي</span>
              </button>
            </div>
          </div>
        )}

        {hasProtectedAccess && quizId && <p className="text-xs text-muted">يمكنك تعديل مدة الاختبار فقط. الأسئلة والدرجات والحذف محمية للحفاظ على حقوق الطلاب.</p>}
        {/* Modal Action Buttons Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-ui pt-4 shrink-0">
          <button
            type="button"
            onClick={() => hasProtectedAccess && quizId ? setError("حقوق الطلاب تمنع حذف الاختبار المشترى.") : setShowDeleteConfirm(true)}
            disabled={saving}
            className="px-4 py-2.5 text-danger-600 hover:bg-danger-50 dark:hover:bg-danger-500/10 border border-transparent hover:border-danger-200 rounded-xl font-bold text-xs transition-all disabled:opacity-50 inline-flex items-center gap-1.5"
          >
            <Trash2 className="w-4 h-4" />
            <span>حذف الاختبار</span>
          </button>

          <div className="flex items-center gap-2.5 ms-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 bg-surface-hover hover:bg-border-ui text-foreground font-bold text-xs rounded-xl transition-colors"
            >
              إلغاء
            </button>

            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="px-7 py-2.5 bg-primary-600 hover:bg-primary-700 text-white font-black text-xs rounded-xl shadow-md shadow-primary-600/20 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50 flex items-center gap-2"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{saving ? "جاري الحفظ..." : hasProtectedAccess && quizId ? "حفظ مدة الاختبار" : "حفظ الاختبار ونشره"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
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

      {/* Question Image Zoom Lightbox */}
      {previewZoomImage && (
        <div
          className="fixed inset-0 z-[999999] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in"
          onClick={() => setPreviewZoomImage(null)}
        >
          <div className="relative max-w-4xl max-h-[90vh] bg-surface rounded-2xl overflow-hidden border border-border-ui shadow-2xl p-2" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setPreviewZoomImage(null)}
              className="absolute top-4 end-4 w-9 h-9 rounded-full bg-black/70 hover:bg-black text-white flex items-center justify-center transition-colors z-10"
              aria-label="إغلاق"
            >
              <X className="w-5 h-5" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewZoomImage}
              alt="معاينة الصورة بالحجم الكامل"
              className="max-w-full max-h-[85vh] object-contain rounded-xl mx-auto"
            />
          </div>
        </div>
      )}
    </div>,
    document.body
  );
}
