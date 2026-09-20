"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import api from "@/lib/api";
import { resolveStorageUrl } from "@/lib/storage";
import {
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  FileQuestion,
  HelpCircle,
  Image as ImageIcon,
  Play,
  Send,
  Sparkles,
  Target,
  Timer,
  X,
  XCircle,
  ZoomIn,
} from "lucide-react";

type QuestionType = "MCQ" | "TRUE_FALSE" | "ESSAY";

interface Option {
  id: string;
  optionText: string;
}

interface Question {
  id: string;
  questionText: string;
  imageUrl?: string | null;
  type: QuestionType;
  points?: number;
  sampleAnswer?: string;
  options: Option[];
}

interface Quiz {
  id: string;
  title: string;
  passingScore: number;
  timeLimitMinutes?: number;
  questions: Question[];
}

interface StudentQuizViewProps {
  lessonId: string;
  autoOpenModal?: boolean;
  onModalStateChange?: (isOpen: boolean) => void;
}

export default function StudentQuizView({ lessonId, autoOpenModal = false, onModalStateChange }: StudentQuizViewProps) {
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [lastResult, setLastResult] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [showReview, setShowReview] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  // Real-time Countdown Timer State
  const [secondsRemaining, setSecondsRemaining] = useState<number | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const [isTimeUp, setIsTimeUp] = useState(false);

  // Custom Professional Confirmation & Error Modals State (Replacing browser window.confirm & alert)
  const [confirmSubmitModalOpen, setConfirmSubmitModalOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [zoomedImage, setZoomedImage] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    fetchQuiz();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonId]);

  useEffect(() => {
    if (autoOpenModal && quiz) {
      handleOpenModal();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenModal, quiz]);

  const fetchQuiz = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/lessons/${lessonId}/quiz`);
      setQuiz(res.data.quiz);
      if (res.data.lastResult) {
        setLastResult(res.data.lastResult);
        setResult(res.data.lastResult);
        setShowReview(true);
        if (res.data.lastResult.answers) {
          setAnswers(res.data.lastResult.answers);
        }
      }
    } catch (err) {
      console.error("Failed to load quiz", err);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenModal = () => {
    setIsModalOpen(true);
    onModalStateChange?.(true);
    setIsTimeUp(false);
    setErrorMessage(null);

    // If quiz is already submitted, open directly in review/results mode
    if (lastResult || result) {
      setShowReview(true);
      return;
    }

    // Initialize Timer if quiz has timeLimitMinutes > 0 and no result yet
    if (quiz && quiz.timeLimitMinutes && quiz.timeLimitMinutes > 0) {
      setSecondsRemaining(quiz.timeLimitMinutes * 60);
    } else {
      setSecondsRemaining(null);
    }
  };

  const handleCloseModal = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    setIsModalOpen(false);
    setConfirmSubmitModalOpen(false);
    setErrorMessage(null);
    onModalStateChange?.(false);
  };

  const handleSelectOption = (questionId: string, value: string) => {
    if (result || lastResult) return; // Locked if already submitted
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
  };

  const executeSubmission = useCallback(
    async (isForcedByTimeout = false) => {
      if (!quiz || submitting) return;

      if (timerRef.current) {
        clearInterval(timerRef.current);
      }

      setSubmitting(true);
      setConfirmSubmitModalOpen(false);
      if (isForcedByTimeout) {
        setIsTimeUp(true);
      }

      try {
        const res = await api.post(`/lessons/${lessonId}/quiz/submit`, { answers });
        setResult(res.data.result);
        setLastResult(res.data.result);
        setShowReview(true);
      } catch (err: any) {
        const errMsg = err.response?.data?.error || "فشل إرسال نتائج الاختبار. يرجى المحاولة لاحقاً.";
        setErrorMessage(errMsg);
      } finally {
        setSubmitting(false);
      }
    },
    [quiz, submitting, answers, lessonId]
  );

  const handleSubmitClick = () => {
    if (!quiz || submitting) return;
    setConfirmSubmitModalOpen(true);
  };

  // Timer Tick Effect: a single interval with no side effects inside the state
  // updater (StrictMode can invoke updaters twice).
  const hasTimeLimit = secondsRemaining !== null;
  useEffect(() => {
    if (!isModalOpen || result || lastResult || !hasTimeLimit) return;
    timerRef.current = setInterval(() => {
      setSecondsRemaining((prev) => (prev === null || prev <= 0 ? 0 : prev - 1));
    }, 1000);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [isModalOpen, result, lastResult, hasTimeLimit]);

  // Auto-submit exactly once when the clock reaches zero.
  const autoSubmittedRef = useRef(false);
  useEffect(() => {
    if (secondsRemaining === 0 && isModalOpen && !result && !lastResult && !autoSubmittedRef.current) {
      autoSubmittedRef.current = true;
      executeSubmission(true);
    }
  }, [secondsRemaining, isModalOpen, result, lastResult, executeSubmission]);

  const formatTime = (secs: number) => {
    const hours = Math.floor(secs / 3600);
    const mins = Math.floor((secs % 3600) / 60);
    const remainderSecs = secs % 60;
    if (hours > 0) {
      return `${hours}:${mins.toString().padStart(2, "0")}:${remainderSecs.toString().padStart(2, "0")}`;
    }
    return `${mins.toString().padStart(2, "0")}:${remainderSecs.toString().padStart(2, "0")}`;
  };

  if (loading) {
    return (
      <div className="p-6 rounded-2xl border border-border-ui bg-surface-hover/30 text-center animate-pulse">
        <p className="text-xs font-bold text-muted">جاري التحقق من وجود اختبار للدرس...</p>
      </div>
    );
  }

  if (!quiz || !quiz.questions || quiz.questions.length === 0) {
    return (
      <div className="p-8 text-center bg-surface border border-border-ui rounded-3xl space-y-2">
        <span className="text-3xl"></span>
        <h4 className="text-sm font-black text-foreground">لا يوجد اختبار مرفق بهذا الدرس</h4>
        <p className="text-xs text-muted font-medium">لم يقم المعلم بإنشاء اختبار قصير لهذا الدرس بعد.</p>
      </div>
    );
  }

  const currentQ = quiz.questions[currentQuestionIndex];
  const totalQuestions = quiz.questions.length;
  const answeredQuestionsCount = Object.keys(answers).filter((k) => answers[k]?.trim()).length;
  const progressPercent = Math.round((answeredQuestionsCount / totalQuestions) * 100);
  const optionLetters = ["أ", "ب", "ج", "د", "هـ", "و"];

  const hasTimer = Boolean(quiz.timeLimitMinutes && quiz.timeLimitMinutes > 0);
  const isTimeCritical = secondsRemaining !== null && secondsRemaining <= 60;

  return (
    <>
      {/* ===== LUXURY TRIGGER CARD (Inside Overview & Tabs) ===== */}
      <div className="relative overflow-hidden rounded-3xl border border-primary-500/20 bg-gradient-to-r from-primary-500/10 via-surface to-surface p-6 sm:p-8 shadow-lg hover:shadow-xl transition-all group">
        <div className="absolute top-0 end-0 w-64 h-64 bg-primary-500/5 rounded-full blur-3xl pointer-events-none"></div>

        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-500/10 border border-primary-500/20 text-primary-600 dark:text-primary-400 text-xs font-black">
              <Sparkles className="w-3.5 h-3.5" />
              <span>اختبار قياس الاستيعاب والتطبيق</span>
            </div>

            <h3 className="text-xl sm:text-2xl font-black text-foreground">{quiz.title}</h3>

            <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-muted">
              <span className="flex items-center gap-1">
                <FileQuestion className="w-4 h-4 text-primary-600" />
                <span>{totalQuestions} أسئلة متنوعة</span>
              </span>

              <span>•</span>

              <span className="flex items-center gap-1">
                <Target className="w-4 h-4 text-primary-600" />
                <span>
                  درجة النجاح: <strong className="text-foreground font-mono">{quiz.passingScore}%</strong>
                </span>
              </span>

              <span>•</span>

              <span className="flex items-center gap-1">
                <Clock className="w-4 h-4 text-primary-600" />
                <span>
                  المدة:{" "}
                  <strong className="text-foreground">
                    {hasTimer ? `${quiz.timeLimitMinutes} دقيقة (محدد بوقت)` : "مفتوح (بدون توقيت)"}
                  </strong>
                </span>
              </span>

              {lastResult && (
                <>
                  <span>•</span>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md font-black ${
                      lastResult.passed
                        ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                        : "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                    }`}
                  >
                    {lastResult.passed ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                    <span>آخر نتيجة: {lastResult.score}%</span>
                  </span>
                </>
              )}
            </div>
          </div>

          <button
            onClick={handleOpenModal}
            className="w-full md:w-auto px-8 py-4 bg-primary-600 hover:bg-primary-700 text-white font-black text-sm rounded-2xl shadow-xl shadow-primary-600/25 hover:scale-105 active:scale-95 transition-all flex items-center justify-center gap-2.5 shrink-0"
          >
            {lastResult ? (
              <>
                <Eye className="w-4 h-4" />
                <span>عرض نتيجتي ومراجعة الإجابات </span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" />
                <span>بدء الاختبار في وضع التركيز </span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* ===== IMMERSIVE FULLSCREEN EXAM MODAL (FOCUS MODE) ===== */}
      {mounted && isModalOpen && createPortal(
        <div className="fixed inset-0 z-[999999] bg-background/95 backdrop-blur-xl flex flex-col font-sans animate-in fade-in duration-200 overflow-hidden" dir="rtl">
          {/* Top Focus App Bar */}
          <header className="border-b border-border-ui bg-surface/80 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4 shrink-0 shadow-xs">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-2xl bg-primary-600 text-white flex items-center justify-center shadow-sm shrink-0">
                <Sparkles className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-black text-foreground truncate">{quiz.title}</h2>
                <p className="text-xs font-bold text-muted truncate">
                  درجة النجاح: <span className="text-primary-600 dark:text-primary-400 font-mono">{quiz.passingScore}%</span>
                  {hasTimer && ` • المدة الإجمالية: ${quiz.timeLimitMinutes} دقيقة`}
                </p>
              </div>
            </div>

            {/* Countdown Timer Display Badge */}
            {!result && secondsRemaining !== null && (
              <div
                className={`flex items-center gap-2 px-4 py-2 rounded-2xl font-black font-mono text-sm border shadow-sm transition-all ${
                  isTimeCritical
                    ? "bg-rose-500/15 border-rose-500 text-rose-600 dark:text-rose-400 animate-pulse ring-2 ring-rose-500/30"
                    : "bg-surface border-border-ui text-foreground"
                }`}
              >
                <Timer className={`w-4 h-4 ${isTimeCritical ? "text-rose-600 animate-spin" : "text-primary-600"}`} />
                <span>{formatTime(secondsRemaining)}</span>
              </div>
            )}

            <button
              onClick={handleCloseModal}
              className="px-4 py-2 rounded-xl bg-surface-hover hover:bg-border-ui text-muted hover:text-foreground text-xs font-black transition-colors flex items-center gap-1.5 border border-border-ui shrink-0"
            >
              <X className="w-4 h-4" />
              <span>مغادرة</span>
            </button>
          </header>

          {/* Time Expired Notice Banner */}
          {isTimeUp && (
            <div className="bg-rose-600 text-white px-4 py-2.5 text-center text-xs font-black flex items-center justify-center gap-2 animate-in slide-in-from-top shrink-0">
              <AlertTriangle className="w-4 h-4" />
              <span>انتهى الوقت المحدد للاختبار! تم تسليم إجاباتك تلقائياً وحساب الدرجة.</span>
            </div>
          )}

          {/* Progress Header & Clean Wrapped Question Pills (NO horizontal scrollbar) */}
          {!result && (
            <div className="bg-surface border-b border-border-ui px-4 sm:px-8 py-3 shrink-0">
              <div className="max-w-3xl mx-auto space-y-3">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-muted">
                    السؤال <strong className="text-foreground">{currentQuestionIndex + 1}</strong> من{" "}
                    <strong className="text-foreground">{totalQuestions}</strong> (تمت إجابة{" "}
                    <strong className="text-primary-600">{answeredQuestionsCount}</strong>)
                  </span>
                  <span className="text-primary-600 dark:text-primary-400 font-mono font-black">{progressPercent}%</span>
                </div>

                <div className="w-full bg-surface-hover rounded-full h-2 overflow-hidden border border-border-ui/60">
                  <div
                    className="h-full bg-gradient-to-r from-primary-600 to-indigo-500 transition-all duration-500 rounded-full"
                    style={{ width: `${progressPercent}%` }}
                  ></div>
                </div>

                {/* Clean Wrapped Question Buttons (Eliminating horizontal scrollbar) */}
                <div className="flex items-center justify-center flex-wrap gap-1.5 pt-1">
                  {quiz.questions.map((q, idx) => {
                    const isAnswered = !!answers[q.id]?.trim();
                    const isCurrent = idx === currentQuestionIndex;

                    return (
                      <button
                        key={q.id}
                        onClick={() => setCurrentQuestionIndex(idx)}
                        className={`w-8 h-8 rounded-xl text-xs font-black transition-all flex items-center justify-center border shadow-2xs ${
                          isCurrent
                            ? "bg-primary-600 text-white border-primary-600 shadow-sm scale-105 ring-2 ring-primary-500/20"
                            : isAnswered
                            ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-500/30 hover:bg-emerald-100"
                            : "bg-surface text-muted border-border-ui hover:bg-surface-hover hover:text-foreground"
                        }`}
                        title={`السؤال ${idx + 1} ${isAnswered ? "(تمت الإجابة)" : "(بانتظار الإجابة)"}`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Main Modal Stage */}
          <main className="flex-1 overflow-y-auto p-4 sm:p-8 flex items-center justify-center custom-scrollbar">
            <div className="w-full max-w-3xl mx-auto">
              {/* ===== RESULT SCREEN ===== */}
              {result ? (
                <div className="space-y-8 animate-in fade-in zoom-in-95 duration-300">
                  <div
                    className={`p-8 sm:p-12 rounded-3xl border text-center space-y-6 relative overflow-hidden shadow-2xl ${
                      result.passed
                        ? "bg-gradient-to-b from-emerald-500/15 via-surface to-surface border-emerald-500/30"
                        : "bg-gradient-to-b from-amber-500/15 via-surface to-surface border-amber-500/30"
                    }`}
                  >
                    <div
                      className={`w-24 h-24 mx-auto rounded-full flex items-center justify-center text-4xl shadow-xl border-4 ${
                        result.passed
                          ? "bg-emerald-500 text-white border-emerald-200 dark:border-emerald-700 shadow-emerald-500/20"
                          : "bg-amber-500 text-white border-amber-200 dark:border-amber-700 shadow-amber-500/20"
                      }`}
                    >
                      {result.passed ? "" : ""}
                    </div>

                    <div className="space-y-2">
                      <h3 className="text-2xl sm:text-3xl font-black text-foreground">
                        {result.passed ? "تهانينا! لقد اجتزت الاختبار بنجاح " : "تم إنهاء الاختبار وتسجيل النتيجة"}
                      </h3>
                      <p className="text-sm font-medium text-muted max-w-lg mx-auto leading-relaxed">
                        {result.passed
                          ? "أداء متميز واستيعاب رائع للمحتوى! تم حفظ نتيجتك بنجاح ويمكنك المتابعة في الدورة."
                          : `درجة النجاح المطلوبة هي ${quiz.passingScore}%. لقد حصلت على ${result.score}%. يمكنك مراجعة الأسئلة وتصحيح الإجابات النموذجية أدناه.`}
                      </p>
                    </div>

                    {/* Stats Metrics */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-xl mx-auto pt-2">
                      <div className="p-4 rounded-2xl bg-surface border border-border-ui shadow-xs text-center">
                        <p className="text-[11px] font-bold text-muted">النسبة المئوية</p>
                        <p
                          className={`text-2xl font-black font-mono mt-0.5 ${
                            result.passed ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"
                          }`}
                        >
                          {result.score}%
                        </p>
                      </div>

                      <div className="p-4 rounded-2xl bg-surface border border-border-ui shadow-xs text-center">
                        <p className="text-[11px] font-bold text-muted">النقاط المحتسبة</p>
                        <p className="text-2xl font-black font-mono text-foreground mt-0.5">
                          {result.earnedPoints || 0} <span className="text-xs text-muted">/ {result.totalPoints || totalQuestions}</span>
                        </p>
                      </div>

                      <div className="p-4 rounded-2xl bg-surface border border-border-ui shadow-xs text-center">
                        <p className="text-[11px] font-bold text-muted">حالة المحاولة</p>
                        <p
                          className={`text-base font-black mt-1.5 ${
                            result.passed ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
                          }`}
                        >
                          {result.passed ? "ناجح ومكتمل " : "لم يتم الاجتياز"}
                        </p>
                      </div>
                    </div>

                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface border border-border-ui text-[11px] font-bold text-muted mx-auto">
                      <span> تم تسجيل محاولتك النهائية بنجاح (مسموح بمحاولة واحدة فقط)</span>
                    </div>

                    {/* Actions */}
                    <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
                      <button
                        onClick={() => setShowReview(!showReview)}
                        className="px-6 py-3 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-black text-xs shadow-md shadow-primary-600/20 hover:scale-105 active:scale-95 transition-all flex items-center gap-2"
                      >
                        <HelpCircle className="w-4 h-4" />
                        <span>{showReview ? "إخفاء مراجعة الأسئلة" : "مراجعة إجابات الأسئلة"}</span>
                      </button>

                      <button
                        onClick={handleCloseModal}
                        className="px-6 py-3 rounded-xl bg-surface-hover text-foreground hover:bg-border-ui font-black text-xs border border-border-ui"
                      >
                        العودة للدرس
                      </button>
                    </div>
                  </div>

                  {/* Detailed Review Breakdown */}
                  {showReview && (
                    <div className="space-y-4 pt-2">
                      <div className="flex items-center gap-2 pb-2">
                        <Award className="w-5 h-5 text-primary-600" />
                        <h4 className="text-base font-black text-foreground">تفاصيل ومراجعة أسئلة الاختبار:</h4>
                      </div>

                      {quiz.questions.map((q, idx) => {
                        const studentAns = result.answers?.[q.id];

                        return (
                          <div
                            key={q.id}
                            className="p-5 rounded-2xl bg-surface border border-border-ui space-y-3.5 text-xs font-medium shadow-xs"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-start gap-2.5">
                                <span className="w-6 h-6 rounded-lg bg-primary-600 text-white flex items-center justify-center text-[11px] font-black shrink-0">
                                  {idx + 1}
                                </span>
                                <p className="font-bold text-foreground text-sm leading-snug">{q.questionText}</p>
                              </div>
                              <span className="px-2 py-0.5 rounded-md bg-surface-hover text-muted border border-border-ui text-[10px] font-bold shrink-0">
                                {q.type === "MCQ" ? "اختياري" : q.type === "TRUE_FALSE" ? "صح/خطأ" : "سؤال مقالي"}
                              </span>
                            </div>

                            {q.imageUrl && (
                              <div className="ps-8 pt-1">
                                <div
                                  className="relative inline-block rounded-xl overflow-hidden border border-border-ui cursor-zoom-in group/revimg bg-background/50"
                                  onClick={() => setZoomedImage(resolveStorageUrl(q.imageUrl) || null)}
                                >
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={resolveStorageUrl(q.imageUrl) || ""}
                                    alt="صورة السؤال"
                                    className="h-28 sm:h-36 w-auto max-w-full object-contain rounded-lg group-hover/revimg:opacity-90 transition-opacity"
                                    onError={(e) => {
                                      e.currentTarget.style.display = "none";
                                      const fb = e.currentTarget.parentElement?.querySelector(".quiz-revimg-fallback");
                                      if (fb) (fb as HTMLElement).classList.remove("hidden");
                                    }}
                                  />
                                  <div className="quiz-revimg-fallback hidden h-28 sm:h-36 w-40 bg-surface-hover flex flex-col items-center justify-center text-muted text-[11px] p-2 text-center font-bold">
                                    <ImageIcon className="w-5 h-5 mb-1 opacity-50" />
                                    <span>تعذر التحميل</span>
                                  </div>
                                  <div className="absolute inset-0 bg-black/30 opacity-0 group-hover/revimg:opacity-100 flex items-center justify-center text-white transition-opacity">
                                    <ZoomIn className="w-4 h-4" />
                                  </div>
                                </div>
                              </div>
                            )}

                            {(q.type === "MCQ" || q.type === "TRUE_FALSE") && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 ps-8">
                                {q.options.map((opt) => {
                                  const isStudentPick = studentAns === opt.id || studentAns === opt.optionText;

                                  return (
                                    <div
                                      key={opt.id}
                                      className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                                        isStudentPick
                                          ? "bg-primary-50 dark:bg-primary-500/10 border-primary-500 text-primary-900 dark:text-primary-200 font-bold"
                                          : "bg-surface-hover/40 border-border-ui/60 text-muted"
                                      }`}
                                    >
                                      <span>{opt.optionText}</span>
                                      {isStudentPick && (
                                        <span className="text-[10px] font-black text-primary-600 dark:text-primary-400 bg-surface px-1.5 py-0.5 rounded border border-primary-300">
                                          إجابتك
                                        </span>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {q.type === "ESSAY" && (
                              <div className="space-y-2 ps-8">
                                <div className="p-3 bg-surface-hover/50 rounded-xl border border-border-ui">
                                  <span className="text-[10px] font-bold text-muted block mb-1">إجابتك المدخلة:</span>
                                  <p className="text-foreground font-sans whitespace-pre-wrap">{studentAns || "لم تتم الإجابة"}</p>
                                </div>
                                {q.sampleAnswer && (
                                  <div className="p-3 bg-emerald-50 dark:bg-emerald-500/10 rounded-xl border border-emerald-200 dark:border-emerald-500/20 text-emerald-800 dark:text-emerald-200">
                                    <span className="text-[10px] font-black text-emerald-700 dark:text-emerald-300 block mb-1">
                                      إجابة المعلم النموذجية:
                                    </span>
                                    <p className="font-sans whitespace-pre-wrap">{q.sampleAnswer}</p>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : (
                /* ===== ACTIVE QUESTION CARD ===== */
                <div className="space-y-8 animate-in fade-in duration-300">
                  {currentQ && (
                    <div className="bg-surface rounded-3xl border border-border-ui p-6 sm:p-10 shadow-2xl space-y-6">
                      {/* Question Top Tag */}
                      <div className="flex items-center justify-between gap-3 pb-3 border-b border-border-ui/60">
                        <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-xl bg-primary-600 text-white font-black text-xs shadow-xs">
                          <span>السؤال</span>
                          <span className="font-mono">#{currentQuestionIndex + 1}</span>
                        </span>

                        <div className="flex items-center gap-2">
                          <span className="px-3 py-1 rounded-xl bg-surface-hover border border-border-ui text-muted text-xs font-bold">
                            {currentQ.type === "MCQ" ? "اختيار من متعدد" : currentQ.type === "TRUE_FALSE" ? "صح أو خطأ" : "سؤال مقالي"}
                          </span>
                          <span className="px-3 py-1 rounded-xl bg-primary-50 dark:bg-primary-500/10 text-primary-700 dark:text-primary-300 border border-primary-200 dark:border-primary-500/20 text-xs font-bold">
                            {currentQ.points || 1} {Number(currentQ.points || 1) > 1 ? "نقاط" : "نقطة"}
                          </span>
                        </div>
                      </div>

                      {/* Question Text */}
                      <h3 className="text-lg sm:text-xl font-black text-foreground leading-relaxed">
                        {currentQ.questionText}
                      </h3>

                      {/* Question Image (If attached) */}
                      {currentQ.imageUrl && (
                        <div className="pt-1">
                          <div
                            className="relative group/qimg rounded-2xl overflow-hidden border border-border-ui bg-surface-hover/30 p-2.5 sm:p-3 flex items-center justify-center cursor-zoom-in"
                            onClick={() => setZoomedImage(resolveStorageUrl(currentQ.imageUrl) || null)}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={resolveStorageUrl(currentQ.imageUrl) || ""}
                              alt="توضيح السؤال"
                              className="max-h-[380px] sm:max-h-[460px] w-auto max-w-full object-contain rounded-xl hover:scale-[1.01] transition-transform duration-200"
                              onError={(e) => {
                                e.currentTarget.style.display = "none";
                                const fb = e.currentTarget.parentElement?.querySelector(".quiz-mainimg-fallback");
                                if (fb) (fb as HTMLElement).classList.remove("hidden");
                              }}
                            />
                            <div className="quiz-mainimg-fallback hidden py-8 text-center text-muted text-xs font-bold flex flex-col items-center justify-center gap-2">
                              <ImageIcon className="w-8 h-8 opacity-40" />
                              <span>تعذر تحميل صورة السؤال</span>
                            </div>
                            <div className="absolute bottom-4 end-4 bg-black/75 hover:bg-black text-white px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-lg backdrop-blur-xs transition-colors pointer-events-none">
                              <ZoomIn className="w-3.5 h-3.5" />
                              <span>تكبير الصورة</span>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Options Container */}
                      {currentQ.type === "MCQ" && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
                          {currentQ.options.map((opt, optIdx) => {
                            const isSelected = answers[currentQ.id] === opt.id;

                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => handleSelectOption(currentQ.id, opt.id)}
                                className={`group p-4 sm:p-5 rounded-2xl border text-start transition-all flex items-center gap-3.5 relative ${
                                  isSelected
                                    ? "bg-primary-50 dark:bg-primary-500/15 border-primary-600 dark:border-primary-400 text-foreground ring-2 ring-primary-500/20 shadow-md scale-[1.01]"
                                    : "bg-surface hover:bg-surface-hover border-border-ui text-foreground hover:border-primary-300 shadow-xs"
                                }`}
                              >
                                <span
                                  className={`w-8 h-8 rounded-xl font-black text-xs flex items-center justify-center shrink-0 transition-all ${
                                    isSelected
                                      ? "bg-primary-600 text-white shadow-xs"
                                      : "bg-surface-hover text-muted group-hover:bg-primary-50 group-hover:text-primary-600 border border-border-ui"
                                  }`}
                                >
                                  {optionLetters[optIdx] || optIdx + 1}
                                </span>

                                <span className="flex-1 font-bold text-sm leading-snug">{opt.optionText}</span>

                                <div
                                  className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${
                                    isSelected ? "border-primary-600 bg-primary-600 text-white" : "border-border-ui"
                                  }`}
                                >
                                  {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* True / False */}
                      {currentQ.type === "TRUE_FALSE" && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                          {currentQ.options.map((opt) => {
                            const isSelected = answers[currentQ.id] === opt.id || answers[currentQ.id] === opt.optionText;
                            const isTrue = opt.optionText.includes("صح") || opt.optionText.includes("صواب") || opt.optionText.toLowerCase().includes("true");

                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => handleSelectOption(currentQ.id, opt.id)}
                                className={`p-6 rounded-2xl border text-center transition-all flex flex-col items-center justify-center gap-2.5 relative ${
                                  isSelected
                                    ? isTrue
                                      ? "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-500 text-emerald-800 dark:text-emerald-200 ring-2 ring-emerald-500/20 shadow-md scale-[1.01]"
                                      : "bg-rose-50 dark:bg-rose-500/15 border-rose-500 text-rose-800 dark:text-rose-200 ring-2 ring-rose-500/20 shadow-md scale-[1.01]"
                                    : "bg-surface hover:bg-surface-hover border-border-ui text-foreground hover:border-primary-300 shadow-xs"
                                }`}
                              >
                                <div
                                  className={`w-12 h-12 rounded-2xl flex items-center justify-center text-xl shadow-xs ${
                                    isSelected
                                      ? isTrue
                                        ? "bg-emerald-600 text-white"
                                        : "bg-rose-600 text-white"
                                      : "bg-surface-hover text-muted"
                                  }`}
                                >
                                  {isTrue ? <CheckCircle2 className="w-6 h-6" /> : <XCircle className="w-6 h-6" />}
                                </div>

                                <span className="font-black text-base">{opt.optionText}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* Essay */}
                      {currentQ.type === "ESSAY" && (
                        <div className="space-y-2 pt-2">
                          <label className="text-xs font-bold text-muted block">اكتب إجابتك التحليلية بالتفصيل أدناه:</label>
                          <textarea
                            rows={4}
                            value={answers[currentQ.id] || ""}
                            onChange={(e) => handleSelectOption(currentQ.id, e.target.value)}
                            placeholder="اكتب إجابتك هنا..."
                            className="w-full bg-surface-hover/50 border border-border-ui rounded-2xl p-4 text-sm font-medium text-foreground placeholder:text-muted/60 focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 shadow-xs resize-y"
                          ></textarea>
                        </div>
                      )}

                      {/* Stepper Navigation Buttons */}
                      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-6 border-t border-border-ui">
                        <button
                          type="button"
                          onClick={() => setCurrentQuestionIndex((prev) => Math.max(0, prev - 1))}
                          disabled={currentQuestionIndex === 0}
                          className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-border-ui bg-surface hover:bg-surface-hover text-foreground font-black text-xs disabled:opacity-40 disabled:pointer-events-none transition-all flex items-center justify-center gap-2"
                        >
                          <ChevronRight className="w-4 h-4" />
                          <span>السؤال السابق</span>
                        </button>

                        <div className="flex items-center gap-2 w-full sm:w-auto">
                          {currentQuestionIndex < totalQuestions - 1 ? (
                            <button
                              type="button"
                              onClick={() => setCurrentQuestionIndex((prev) => Math.min(totalQuestions - 1, prev + 1))}
                              className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-black text-xs shadow-sm hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2"
                            >
                              <span>السؤال التالي</span>
                              <ChevronLeft className="w-4 h-4" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={handleSubmitClick}
                              disabled={submitting}
                              className="w-full sm:w-auto px-8 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-md shadow-emerald-600/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                            >
                              <Send className="w-4 h-4" />
                              <span>{submitting ? "جاري التصحيح..." : "تسليم إجابات الاختبار الآن "}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </main>

          {/* ===== CUSTOM PROFESSIONAL CONFIRM SUBMISSION MODAL ===== */}
          {confirmSubmitModalOpen && (
            <div className="fixed inset-0 z-[1000000] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150">
              <div className="bg-surface border border-border-ui w-full max-w-md rounded-3xl p-6 sm:p-8 space-y-5 text-center shadow-2xl animate-in zoom-in-95 duration-200">
                <div className="w-16 h-16 rounded-3xl bg-amber-500/15 text-amber-600 dark:text-amber-400 mx-auto flex items-center justify-center text-2xl border border-amber-500/30">
                  <AlertTriangle className="w-8 h-8" />
                </div>

                <div className="space-y-2">
                  <h3 className="text-xl font-black text-foreground">تأكيد تسليم الاختبار</h3>
                  <p className="text-xs font-bold text-muted leading-relaxed">
                    لقد قمت بالإجابة على{" "}
                    <strong className="text-primary-600 dark:text-primary-400 font-mono text-sm">{answeredQuestionsCount}</strong> من أصل{" "}
                    <strong className="text-foreground font-mono text-sm">{totalQuestions}</strong> أسئلة.
                  </p>
                  <p className="text-xs font-semibold text-rose-500 bg-rose-500/10 py-2.5 px-3 rounded-2xl border border-rose-500/20">
                    ️ تنبيه: مسموح بمحاولة واحدة فقط، ولن تتمكن من تعديل إجاباتك بعد التسليم.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => executeSubmission(false)}
                    disabled={submitting}
                    className="w-full py-3.5 px-4 bg-primary-600 hover:bg-primary-700 text-white font-black text-xs rounded-2xl shadow-lg shadow-primary-600/25 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2"
                  >
                    <Send className="w-4 h-4" />
                    <span>{submitting ? "جاري التسليم..." : "نعم، تسليم الاختبار "}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setConfirmSubmitModalOpen(false)}
                    disabled={submitting}
                    className="w-full py-3.5 px-4 bg-surface-hover hover:bg-border-ui text-foreground font-black text-xs rounded-2xl border border-border-ui transition-all"
                  >
                    متابعة الإجابة ️
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ===== CUSTOM PROFESSIONAL ERROR MODAL ===== */}
          {errorMessage && (
            <div className="fixed inset-0 z-[1000001] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150">
              <div className="bg-surface border border-border-ui w-full max-w-md rounded-3xl p-6 sm:p-8 space-y-5 text-center shadow-2xl animate-in zoom-in-95 duration-200">
                <div className="w-16 h-16 rounded-3xl bg-rose-500/15 text-rose-600 dark:text-rose-400 mx-auto flex items-center justify-center text-2xl border border-rose-500/30">
                  <XCircle className="w-8 h-8" />
                </div>

                <div className="space-y-2">
                  <h3 className="text-xl font-black text-foreground">تنبيه</h3>
                  <p className="text-xs font-bold text-muted leading-relaxed">
                    {errorMessage}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setErrorMessage(null)}
                  className="w-full py-3 px-4 bg-primary-600 hover:bg-primary-700 text-white font-black text-xs rounded-2xl shadow-lg shadow-primary-600/25 transition-all"
                >
                  حسناً، فهمت
                </button>
              </div>
            </div>
          )}

          {/* Question Image Zoom Lightbox */}
          {zoomedImage && (
            <div
              className="fixed inset-0 z-[1000002] bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-150"
              onClick={() => setZoomedImage(null)}
            >
              <div className="relative max-w-5xl max-h-[92vh] bg-surface rounded-3xl overflow-hidden border border-border-ui shadow-2xl p-2 sm:p-4" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => setZoomedImage(null)}
                  className="absolute top-4 end-4 w-9 h-9 rounded-full bg-black/70 hover:bg-black text-white flex items-center justify-center transition-colors z-10 shadow-lg"
                  aria-label="إغلاق"
                >
                  <X className="w-5 h-5" />
                </button>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={zoomedImage}
                  alt="توضيح السؤال بالحجم الكامل"
                  className="max-w-full max-h-[86vh] object-contain rounded-2xl mx-auto"
                />
              </div>
            </div>
          )}
        </div>,
        document.body
      )}
    </>
  );
}
