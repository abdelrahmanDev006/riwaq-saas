"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Folder,
  ArrowRight,
  ChevronLeft,
  ChevronDown,
  Play,
  Sparkles,
  Lock,
  CheckCircle2,
  Layers,
  Check,
  FileQuestion,
} from "lucide-react";
import api, { isAuthenticated } from "../lib/api";
import EnrollmentCheckout from "./EnrollmentCheckout";
import LessonCheckoutModal from "./LessonCheckoutModal";

interface LessonQuiz {
  id: string;
  title: string;
}

interface CurriculumLesson {
  id: string;
  title: string;
  description?: string | null;
  isFreePreview?: boolean;
  order: number;
  price?: number | string | null;
  isAvailableIndividually?: boolean;
  quiz?: LessonQuiz | null;
}

interface CurriculumModule {
  id: string;
  title: string;
  order: number;
  lessons: CurriculumLesson[];
  isIndependentlyPurchasable?: boolean;
  price?: number | string | null;
}

interface CourseCurriculumProps {
  courseId: string;
  courseTitle?: string;
  modules: CurriculumModule[];
  coursePrice?: number;
  initialModuleId?: string | null;
  tenantSubdomain?: string;
  unitSalesVisible?: boolean;
}

export default function CourseCurriculum({
  courseId,
  courseTitle,
  modules = [],
  coursePrice = 0,
  initialModuleId = null,
  tenantSubdomain,
  unitSalesVisible = false,
}: CourseCurriculumProps) {
  // Set of open module IDs (inline accordion, stays on same page)
  const [expandedModuleIds, setExpandedModuleIds] = useState<Set<string>>(() => {
    if (initialModuleId && modules.some((m) => m.id === initialModuleId)) {
      return new Set([initialModuleId]);
    }
    // Default open the first module if exists
    if (modules.length > 0) {
      return new Set([modules[0].id]);
    }
    return new Set();
  });

  // Set of lesson IDs whose quizzes are expanded
  const [expandedQuizLessonIds, setExpandedQuizLessonIds] = useState<Set<string>>(new Set());

  const [isEnrolled, setIsEnrolled] = useState(false);
  const [isSuspended, setIsSuspended] = useState(false);
  const [enrollmentClosed, setEnrollmentClosed] = useState(false);
  const [openCheckoutId, setOpenCheckoutId] = useState<string | null>(null);
  const [enrolledModuleIds, setEnrolledModuleIds] = useState<string[]>([]);
  const [pendingModuleIds, setPendingModuleIds] = useState<string[]>([]);
  const [enrolledLessonIds, setEnrolledLessonIds] = useState<string[]>([]);
  const [completedLessonIds, setCompletedLessonIds] = useState<string[]>([]);
  const [selectedLessonForCheckout, setSelectedLessonForCheckout] = useState<{
    id: string;
    title: string;
    price: number;
  } | null>(null);

  const checkStatus = useCallback(async () => {
    if (typeof window !== "undefined" && !isAuthenticated()) {
      return;
    }
    try {
      const [enrollmentRes, progressRes] = await Promise.allSettled([
        api.get(`/courses/${courseId}/enrollment-status`),
        api.get(`/progress/courses/${courseId}`),
      ]);

      if (enrollmentRes.status === "fulfilled") {
        const existing = enrollmentRes.value.data;
        const data = existing?.freeEnrollmentAvailable
          ? (await api.post(`/courses/${courseId}/free-enrollment`)).data
          : existing;
        setEnrollmentClosed(Boolean(data?.enrollmentClosed));
        setEnrolledModuleIds(Array.isArray(data?.enrolledModuleIds) ? data.enrolledModuleIds : []);
        setPendingModuleIds(Array.isArray(data?.pendingModuleIds) ? data.pendingModuleIds : []);
        setIsSuspended(Boolean(data?.isSuspended));
        setIsEnrolled(Boolean(data?.isEnrolled && !data?.isSuspended));
        if (Array.isArray(data?.enrolledLessonIds)) {
          setEnrolledLessonIds(data.enrolledLessonIds);
        }
      }

      if (progressRes.status === "fulfilled" && Array.isArray(progressRes.value.data?.progress)) {
        const done = progressRes.value.data.progress
          .filter((p: any) => p?.completed)
          .map((p: any) => p.lessonId);
        setCompletedLessonIds(done);
      }
    } catch (err) {
      console.error("Failed to check status in curriculum", err);
    }
  }, [courseId]);

  useEffect(() => {
    checkStatus();
  }, [checkStatus]);

  const toggleModule = (modId: string) => {
    setExpandedModuleIds((prev) => {
      const next = new Set(prev);
      if (next.has(modId)) {
        next.delete(modId);
      } else {
        next.add(modId);
      }
      return next;
    });
  };

  const toggleLessonQuizzes = (lessonId: string) => {
    setExpandedQuizLessonIds((prev) => {
      const next = new Set(prev);
      if (next.has(lessonId)) {
        next.delete(lessonId);
      } else {
        next.add(lessonId);
      }
      return next;
    });
  };

  // Overall course stats
  const totalLessons = modules.reduce((acc, m) => acc + (m.lessons?.length || 0), 0);
  const totalQuizzes = modules.reduce(
    (acc, m) => acc + (m.lessons?.filter((l) => Boolean(l.quiz))?.length || 0),
    0
  );

  return (
    <section aria-label="منهج الدورة" className="space-y-6 relative z-10 animate-in fade-in duration-300">
      {/* ============================================================== */}
      {/* CASE 1: EMPTY STATE                                           */}
      {/* ============================================================== */}
      {modules.length === 0 ? (
        <div className="rounded-2xl p-10 border border-border-ui text-center bg-surface">
          <div className="w-12 h-12 bg-surface-hover text-muted rounded-full flex items-center justify-center mx-auto mb-3">
            <Layers className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-foreground">جاري إعداد المنهج</h3>
          <p className="text-muted font-medium text-xs mt-1">المعلم يقوم بإعداد الدروس حالياً، يرجى العودة لاحقاً.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Header Summary Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border-ui/50">
            <div>
              <h2 className="text-lg md:text-xl font-black text-foreground">وحدات المنهج التعليمي</h2>
              <p className="text-muted font-medium text-xs mt-0.5">
                اضغط على أي وحدة لاستعراض دروسها والاختبارات المرفقة بها مباشرة في نفس الصفحة
              </p>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
              <span className="px-3 py-1 rounded-full bg-surface border border-border-ui text-foreground text-xs font-bold shadow-2xs">
                {modules.length} وحدات
              </span>
              <span className="px-3 py-1 rounded-full bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 border border-primary-500/20 text-xs font-bold">
                {totalLessons} دروس
              </span>
              {totalQuizzes > 0 && (
                <span className="px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20 text-xs font-bold">
                  {totalQuizzes} اختبارات
                </span>
              )}
            </div>
          </div>

          {/* List of Modules (Horizontal Rows with accordion children) */}
          <div className="space-y-3.5">
            {modules.map((mod, modIdx) => {
              const isModuleExpanded = expandedModuleIds.has(mod.id);
              const lessons = mod.lessons || [];
              const ownsModule = enrolledModuleIds.includes(mod.id);
              const modulePending = pendingModuleIds.includes(mod.id);
              const canOrderModule = unitSalesVisible && tenantSubdomain && coursePrice > 0 &&
                mod.isIndependentlyPurchasable && mod.price != null && Number.isFinite(Number(mod.price)) &&
                Number(mod.price) >= 0 && !isEnrolled && !ownsModule && !isSuspended && !enrollmentClosed;
              const lessonCount = lessons.length;
              const quizCount = lessons.filter((l) => Boolean(l.quiz)).length;
              const completedCount = lessons.filter((l) => completedLessonIds.includes(l.id)).length;
              const isFullyCompleted = lessonCount > 0 && completedCount === lessonCount;
              const progressPercent = lessonCount > 0 ? Math.round((completedCount / lessonCount) * 100) : 0;

              return (
                <div
                  key={mod.id}
                  className={`rounded-2xl border transition-all duration-200 overflow-hidden ${
                    isModuleExpanded
                      ? "border-primary-500/50 bg-surface shadow-xs ring-1 ring-primary-500/10"
                      : "border-border-ui bg-surface hover:border-primary-500/40 shadow-2xs"
                  }`}
                >
                  {/* LEVEL 1: MODULE ROW (HORIZONTAL ROW) */}
                  <div
                    onClick={() => toggleModule(mod.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        toggleModule(mod.id);
                      }
                    }}
                    className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3.5 cursor-pointer select-none transition-colors hover:bg-surface-hover/50"
                    aria-expanded={isModuleExpanded}
                    aria-label={`الوحدة ${modIdx + 1}: ${mod.title}`}
                  >
                    {/* Right: Badge, Title, Stats */}
                    <div className="flex items-center gap-3.5 flex-1 min-w-0">
                      <span className="text-xs font-black px-2.5 py-1.5 rounded-xl bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 border border-primary-500/20 shrink-0">
                        الوحدة {modIdx + 1}
                      </span>

                      <div className="space-y-1 flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-black text-sm sm:text-base text-foreground break-words">
                            {mod.title}
                          </h3>

                          {/* Quick Stats Badges */}
                          <span className="text-[11px] font-semibold text-muted bg-surface-hover px-2 py-0.5 rounded-md border border-border-ui/60">
                            {lessonCount} دروس
                          </span>

                          {quizCount > 0 && (
                            <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20 inline-flex items-center gap-1">
                              <Sparkles className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                              <span>{quizCount} اختبارات</span>
                            </span>
                          )}

                          {isFullyCompleted && (
                            <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20 inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                              <span>مكتملة</span>
                            </span>
                          )}
                        </div>

                        {/* Progress Bar inside module row (if student has progress) */}
                        {completedCount > 0 && !isFullyCompleted && (
                          <div className="flex items-center gap-2 max-w-xs pt-0.5">
                            <div className="flex-1 bg-surface-hover rounded-full h-1.5 overflow-hidden">
                              <div
                                className="bg-emerald-500 h-full rounded-full transition-all duration-300"
                                style={{ width: `${progressPercent}%` }}
                              />
                            </div>
                            <span className="text-[10px] font-mono text-muted font-bold shrink-0">
                              {completedCount}/{lessonCount} ({progressPercent}%)
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Left: Button "فتح محتوى الوحدة" with Animated Chevron */}
                    <div className="flex items-center justify-between md:justify-end gap-3 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-border-ui/40">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleModule(mod.id);
                        }}
                        className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all min-h-[40px] cursor-pointer shadow-2xs group ${
                          isModuleExpanded
                            ? "bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 border border-primary-500/30"
                            : "bg-surface-hover hover:bg-surface text-foreground border border-border-ui hover:border-primary-500/40"
                        }`}
                      >
                        <span>{isModuleExpanded ? "إغلاق محتوى الوحدة" : "فتح محتوى الوحدة"}</span>
                        <ChevronDown
                          className={`w-4 h-4 transition-transform duration-200 ${
                            isModuleExpanded ? "rotate-180 text-primary-600 dark:text-primary-400" : "text-muted"
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  {canOrderModule && (
                    <div className="px-4 pb-4">
                      <button
                        type="button"
                        className="min-h-10 rounded-xl border border-primary-500/40 px-4 text-sm font-semibold text-primary-700 dark:text-primary-300"
                        aria-expanded={openCheckoutId === mod.id}
                        onClick={() => {
                          if (openCheckoutId === mod.id) void checkStatus();
                          setOpenCheckoutId(openCheckoutId === mod.id ? null : mod.id);
                        }}
                      >
                        {openCheckoutId === mod.id ? "إغلاق طلب الوحدة" : modulePending
                          ? "متابعة طلب الوحدة" : `شراء الوحدة · ${mod.price} ج.م`}
                      </button>
                      {openCheckoutId === mod.id && (
                        <div className="mt-3">
                          <EnrollmentCheckout
                            key={mod.id}
                            courseId={courseId}
                            coursePrice={Number(coursePrice)}
                            tenantSubdomain={tenantSubdomain}
                            moduleId={mod.id}
                            moduleTitle={mod.title}
                            modulePrice={Number(mod.price)}
                            firstLessonId={lessons[0]?.id}
                            onReceiptSubmitted={checkStatus}
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* LEVEL 2: LESSONS LIST DIRECTLY BENEATH THE MODULE (SAME PAGE) */}
                  {isModuleExpanded && (
                    <div className="border-t border-border-ui/60 bg-surface-hover/20 p-3 sm:p-5 space-y-2.5 animate-in fade-in slide-in-from-top-2 duration-200">
                      {lessons && lessons.length > 0 ? (
                        lessons.map((lesson, idx) => {
                          const isLessonEnrolled = enrolledLessonIds.includes(lesson.id);
                          const isLessonCompleted = completedLessonIds.includes(lesson.id);
                          const canAccess =
                            !isSuspended &&
                            (isEnrolled || ownsModule || isLessonEnrolled || lesson.isFreePreview || (Number(coursePrice) === 0 && !enrollmentClosed));
                          const formattedIndex = String(idx + 1).padStart(2, "0");
                          const hasQuiz = Boolean(lesson.quiz);
                          const isQuizExpanded = expandedQuizLessonIds.has(lesson.id);

                          return (
                            <div key={lesson.id} className="space-y-2">
                              {/* LESSON ROW (SMALLER HORIZONTAL ROW) */}
                              <div
                                className={`flex flex-col md:flex-row md:items-center justify-between p-3.5 sm:p-4 rounded-xl border transition-all ${
                                  canAccess
                                    ? "border-border-ui bg-surface hover:border-primary-500/50 shadow-2xs"
                                    : "bg-surface/50 border-border-ui/60 opacity-90"
                                }`}
                              >
                                {/* Lesson Info (Index, Title, Badges) */}
                                <div className="flex items-center gap-3 flex-1 min-w-0">
                                  <span
                                    className={`text-[11px] font-black w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 ${
                                      isLessonCompleted
                                        ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20"
                                        : canAccess
                                        ? "bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 border border-primary-500/20"
                                        : "bg-surface text-muted border border-border-ui"
                                    }`}
                                  >
                                    {isLessonCompleted ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : formattedIndex}
                                  </span>

                                  <div className="space-y-0.5 flex-1 min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span
                                        className={`font-bold text-xs sm:text-sm leading-relaxed break-words ${
                                          canAccess ? "text-foreground" : "text-foreground/80"
                                        }`}
                                      >
                                        {lesson.title}
                                      </span>

                                      {/* Status Badges */}
                                      {isLessonCompleted && (
                                        <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20 inline-flex items-center gap-1">
                                          <CheckCircle2 className="w-2.5 h-2.5 text-emerald-500" />
                                          <span>مكتمل</span>
                                        </span>
                                      )}

                                      {lesson.isFreePreview && !isEnrolled && (
                                        <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                                          مجاني
                                        </span>
                                      )}

                                      {isLessonEnrolled && !isEnrolled && (
                                        <span className="text-[10px] font-black text-primary-700 dark:text-primary-300 bg-primary-50 dark:bg-primary-950/40 px-2 py-0.5 rounded-full border border-primary-200 dark:border-primary-800">
                                          تم شراء الحصة ✓
                                        </span>
                                      )}

                                      {!canAccess && lesson.isAvailableIndividually && lesson.price && (
                                        <span
                                          className="text-[10px] font-black text-primary-600 dark:text-primary-400 bg-primary-50 dark:bg-primary-950/30 px-2 py-0.5 rounded-md border border-primary-200 dark:border-primary-800/50 font-mono"
                                          dir="ltr"
                                        >
                                          {lesson.price} ج.م
                                        </span>
                                      )}
                                    </div>

                                    {lesson.description && (
                                      <p className="text-[11px] text-muted line-clamp-1">{lesson.description}</p>
                                    )}
                                  </div>
                                </div>

                                {/* Lesson Actions: "شاهد الدرس" + "الاختبارات" with toggle chevron */}
                                <div className="grid grid-cols-2 sm:flex items-center gap-2 mt-3 md:mt-0 md:ms-3 shrink-0">
                                  {/* Action 1: شاهد الدرس / شراء الحصة / مغلق */}
                                  {canAccess ? (
                                    <Link
                                      href={`/courses/${courseId}/lessons/${lesson.id}`}
                                      className="text-xs font-bold bg-primary-600 hover:bg-primary-700 text-white px-3.5 py-2 rounded-xl transition-all flex items-center justify-center gap-1.5 w-full sm:w-auto min-h-[38px] shadow-2xs cursor-pointer"
                                    >
                                      <Play className="w-3.5 h-3.5 fill-current" />
                                      <span>شاهد الدرس</span>
                                    </Link>
                                  ) : !enrollmentClosed && lesson.isAvailableIndividually && lesson.price && Number(lesson.price) > 0 ? (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        setSelectedLessonForCheckout({
                                          id: lesson.id,
                                          title: lesson.title,
                                          price: Number(lesson.price),
                                        });
                                      }}
                                      className="text-xs font-black bg-primary-600 hover:bg-primary-700 text-white px-3 py-2 rounded-xl transition-all shadow-2xs flex items-center justify-center gap-1.5 w-full sm:w-auto min-h-[38px] cursor-pointer"
                                    >
                                      <span>شراء الحصة</span>
                                      <span className="font-mono bg-primary-700 px-1 py-0.5 rounded text-[10px]" dir="ltr">
                                        {lesson.price} ج.م
                                      </span>
                                    </button>
                                  ) : (
                                    <div className="flex items-center justify-center gap-1.5 text-muted text-xs font-semibold bg-surface-hover px-3 py-2 rounded-xl border border-border-ui w-full sm:w-auto min-h-[38px]">
                                      <Lock className="w-3.5 h-3.5 text-muted" />
                                      <span>{enrollmentClosed ? "التسجيل مغلق" : "مغلق"}</span>
                                    </div>
                                  )}

                                  {/* Action 2: زر "الاختبارات" مع سهم يفتح/يغلق قائمة اختبارات هذا الدرس مباشرة تحته */}
                                  {hasQuiz && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        toggleLessonQuizzes(lesson.id);
                                      }}
                                      className={`text-xs font-bold px-3 py-2 rounded-xl transition-all flex items-center justify-center gap-1.5 w-full sm:w-auto min-h-[38px] shadow-2xs cursor-pointer ${
                                        isQuizExpanded
                                          ? "bg-amber-500 text-white border border-amber-600"
                                          : "bg-amber-50 dark:bg-amber-500/10 hover:bg-amber-100 dark:hover:bg-amber-500/20 text-amber-800 dark:text-amber-200 border border-amber-500/30"
                                      }`}
                                      aria-expanded={isQuizExpanded}
                                      aria-label={`اختبارات درس: ${lesson.title}`}
                                    >
                                      <Sparkles className="w-3.5 h-3.5" />
                                      <span>الاختبارات</span>
                                      <ChevronDown
                                        className={`w-3.5 h-3.5 transition-transform duration-200 ${
                                          isQuizExpanded ? "rotate-180" : ""
                                        }`}
                                      />
                                    </button>
                                  )}
                                </div>
                              </div>

                              {/* LEVEL 3: QUIZZES OF THIS SPECIFIC LESSON DIRECTLY BENEATH THE LESSON ROW */}
                              {hasQuiz && isQuizExpanded && lesson.quiz && (
                                <div className="ms-4 sm:ms-8 border-s-2 border-amber-400/50 ps-3 sm:ps-4 py-1 space-y-2 animate-in fade-in slide-in-from-top-1 duration-150">
                                  <div className="p-2.5 sm:p-3 rounded-lg border border-amber-200/90 dark:border-amber-500/20 bg-amber-50/50 dark:bg-amber-500/5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-2xs">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <div className="w-6 h-6 rounded-md bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                                        <FileQuestion className="w-3.5 h-3.5" />
                                      </div>
                                      <div className="min-w-0">
                                        <h4 className="text-xs font-bold text-foreground break-words">
                                          {lesson.quiz.title || "اختبار تفاعلي على الدرس"}
                                        </h4>
                                        <span className="text-[10px] text-muted font-medium">
                                          مرتبط بدرس: {lesson.title}
                                        </span>
                                      </div>
                                    </div>

                                    {/* Quiz Open Link / Button */}
                                    <div className="shrink-0 self-end sm:self-center">
                                      {canAccess ? (
                                        <Link
                                          href={`/courses/${courseId}/lessons/${lesson.id}?tab=quiz#lesson-quiz-section`}
                                          className="text-[11px] font-bold bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 rounded-lg transition-all inline-flex items-center gap-1.5 min-h-[32px] shadow-2xs cursor-pointer"
                                        >
                                          <span>أداء الاختبار</span>
                                          <ArrowRight className="w-3 h-3 rtl:rotate-180" />
                                        </Link>
                                      ) : (
                                        <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted bg-surface-hover px-2.5 py-1 rounded-md border border-border-ui min-h-[30px]">
                                          <Lock className="w-3 h-3 text-muted" />
                                          <span>مغلق</span>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })
                      ) : (
                        <p className="text-xs text-muted font-medium py-4 bg-surface px-4 rounded-xl border border-dashed border-border-ui text-center">
                          لا توجد دروس مضافة في هذه الوحدة حتى الآن.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Individual Lesson Purchase Modal (Preserved Functionality) */}
      {selectedLessonForCheckout && (
        <LessonCheckoutModal
          isOpen={!!selectedLessonForCheckout}
          onClose={() => setSelectedLessonForCheckout(null)}
          courseId={courseId}
          courseTitle={courseTitle}
          lessonId={selectedLessonForCheckout.id}
          lessonTitle={selectedLessonForCheckout.title}
          lessonPrice={selectedLessonForCheckout.price}
          onSuccess={() => {
            checkStatus();
          }}
        />
      )}
    </section>
  );
}
