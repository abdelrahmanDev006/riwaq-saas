"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Folder,
  ArrowRight,
  ChevronLeft,
  Play,
  Sparkles,
  Lock,
  CheckCircle2,
  Layers,
  Check,
} from "lucide-react";
import api, { isAuthenticated } from "../lib/api";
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
}

interface CourseCurriculumProps {
  courseId: string;
  courseTitle?: string;
  modules: CurriculumModule[];
  coursePrice?: number;
  initialModuleId?: string | null;
}

export default function CourseCurriculum({
  courseId,
  courseTitle,
  modules = [],
  coursePrice = 0,
  initialModuleId = null,
}: CourseCurriculumProps) {
  const [selectedModuleId, setSelectedModuleId] = useState<string | null>(initialModuleId);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [isSuspended, setIsSuspended] = useState(false);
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
        const data = enrollmentRes.value.data;
        if (data?.isSuspended) {
          setIsSuspended(true);
          setIsEnrolled(false);
        } else if (data?.isEnrolled) {
          setIsEnrolled(true);
        }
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

  // Sync selectedModuleId with URL ?module= param
  useEffect(() => {
    if (typeof window === "undefined") return;

    const params = new URLSearchParams(window.location.search);
    const modParam = params.get("module");
    if (modParam && modules.some((m) => m.id === modParam)) {
      setSelectedModuleId(modParam);
    }

    const handlePopState = () => {
      const currentParams = new URLSearchParams(window.location.search);
      const currentMod = currentParams.get("module");
      if (currentMod && modules.some((m) => m.id === currentMod)) {
        setSelectedModuleId(currentMod);
      } else {
        setSelectedModuleId(null);
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [modules]);

  const handleSelectModule = (modId: string | null) => {
    setSelectedModuleId(modId);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (modId) {
        url.searchParams.set("module", modId);
      } else {
        url.searchParams.delete("module");
      }
      window.history.pushState({}, "", url.toString());
    }
  };

  const selectedModule = modules.find((m) => m.id === selectedModuleId);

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
      ) : selectedModule ? (
        /* ============================================================== */
        /* CASE 2: DRILLED-DOWN UNIT VIEW (INSIDE FOLDER)                 */
        /* ============================================================== */
        <div className="space-y-6 animate-in fade-in slide-in-from-right-3 duration-300">
          {/* Top Navigation & Back Button */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border-ui/60">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => handleSelectModule(null)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold text-foreground bg-surface hover:bg-surface-hover border border-border-ui hover:border-primary-500/60 transition-all cursor-pointer min-h-[42px] shadow-xs group"
                aria-label="العودة إلى جميع الوحدات"
              >
                <ArrowRight className="w-4 h-4 text-muted group-hover:text-primary-600 transition-colors" />
                <span>العودة إلى جميع الوحدات</span>
              </button>

              <nav aria-label="مسار الوحدة" className="hidden sm:flex items-center gap-2 text-xs text-muted font-medium">
                <span>/</span>
                <span className="text-foreground font-bold truncate max-w-xs">{selectedModule.title}</span>
              </nav>
            </div>

            <div className="flex items-center gap-2 text-xs font-semibold">
              <span className="px-3 py-1 rounded-full bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 border border-primary-500/20">
                {selectedModule.lessons?.length || 0} دروس
              </span>
              {selectedModule.lessons?.some((l) => Boolean(l.quiz)) && (
                <span className="px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20">
                  {selectedModule.lessons.filter((l) => Boolean(l.quiz)).length} اختبارات
                </span>
              )}
            </div>
          </div>

          {/* Unit Banner Header */}
          <div className="p-5 md:p-6 rounded-2xl bg-surface border border-border-ui space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-primary-600 dark:text-primary-400 bg-primary-50 dark:bg-primary-500/10 px-2 py-0.5 rounded-md border border-primary-500/20">
                    الوحدة {modules.findIndex((m) => m.id === selectedModule.id) + 1}
                  </span>
                  <h3 className="text-xl md:text-2xl font-black text-foreground tracking-tight">
                    {selectedModule.title}
                  </h3>
                </div>
                <p className="text-xs text-muted font-medium">
                  قائمة الدروس والاختبارات المخصصة لهذه الوحدة
                </p>
              </div>
            </div>

            {/* Module Progress Bar (if student has completed lessons) */}
            {(() => {
              const lessons = selectedModule.lessons || [];
              const completedCount = lessons.filter((l) => completedLessonIds.includes(l.id)).length;
              if (completedCount === 0) return null;
              const percent = lessons.length > 0 ? Math.round((completedCount / lessons.length) * 100) : 0;
              return (
                <div className="pt-2 space-y-1.5 border-t border-border-ui/50">
                  <div className="flex items-center justify-between text-xs font-bold text-muted">
                    <span className="text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      <span>نسبة الإنجاز بالوحدة: {completedCount} من {lessons.length} درس</span>
                    </span>
                    <span className="font-mono text-foreground font-black">{percent}%</span>
                  </div>
                  <div className="w-full bg-surface-hover rounded-full h-1.5 overflow-hidden">
                    <div
                      className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Lessons List for this Module */}
          <div className="space-y-3">
            {selectedModule.lessons && selectedModule.lessons.length > 0 ? (
              selectedModule.lessons.map((lesson, idx) => {
                const isLessonEnrolled = enrolledLessonIds.includes(lesson.id);
                const isLessonCompleted = completedLessonIds.includes(lesson.id);
                const canAccess =
                  !isSuspended &&
                  (isEnrolled || isLessonEnrolled || lesson.isFreePreview || Number(coursePrice) === 0);
                const formattedIndex = String(idx + 1).padStart(2, "0");
                const hasQuiz = Boolean(lesson.quiz);

                return (
                  <div
                    key={lesson.id}
                    className={`flex flex-col md:flex-row md:items-center justify-between p-4 md:p-5 rounded-2xl border transition-all ${
                      canAccess
                        ? "border-border-ui bg-surface hover:border-primary-500/70 shadow-xs"
                        : "bg-surface-hover/40 border-border-ui/60 opacity-90"
                    }`}
                  >
                    {/* Lesson Info (Index, Title, Badges) */}
                    <div className="flex items-start sm:items-center gap-3.5 md:gap-4 flex-1">
                      <span
                        className={`text-xs font-black w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          isLessonCompleted
                            ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20"
                            : canAccess
                            ? "bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 border border-primary-500/20"
                            : "bg-surface text-muted border border-border-ui"
                        }`}
                      >
                        {isLessonCompleted ? <Check className="w-4 h-4 stroke-[3]" /> : formattedIndex}
                      </span>

                      <div className="space-y-1 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`font-bold text-sm md:text-base leading-snug ${
                              canAccess ? "text-foreground" : "text-foreground/80"
                            }`}
                          >
                            {lesson.title}
                          </span>

                          {/* Status Badges */}
                          {isLessonCompleted && (
                            <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20 inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                              <span>مكتمل</span>
                            </span>
                          )}

                          {lesson.isFreePreview && !isEnrolled && (
                            <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20">
                              مجاني
                            </span>
                          )}

                          {isLessonEnrolled && !isEnrolled && (
                            <span className="text-[10px] font-black text-primary-700 dark:text-primary-300 bg-primary-50 dark:bg-primary-950/40 px-2.5 py-0.5 rounded-full border border-primary-200 dark:border-primary-800">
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
                          <p className="text-xs text-muted line-clamp-1">{lesson.description}</p>
                        )}
                      </div>
                    </div>

                    {/* Lesson Actions (شاهد الدرس + الاختبارات) */}
                    <div className={`grid ${hasQuiz ? "grid-cols-2 sm:flex" : "grid-cols-1 sm:flex"} items-center gap-2 mt-3.5 md:mt-0 md:ms-4 shrink-0 w-full sm:w-auto`}>
                      {/* Action 1: شاهد الدرس / شراء الحصة / مغلق */}
                      {canAccess ? (
                        <Link
                          href={`/courses/${courseId}/lessons/${lesson.id}`}
                          className="text-xs font-bold bg-primary-600 hover:bg-primary-700 text-white px-3.5 py-2.5 rounded-xl transition-all flex items-center justify-center gap-1.5 w-full sm:w-auto min-h-[42px] shadow-xs cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>شاهد الدرس</span>
                        </Link>
                      ) : lesson.isAvailableIndividually && lesson.price && Number(lesson.price) > 0 ? (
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
                          className="text-xs font-black bg-primary-600 hover:bg-primary-700 text-white px-3 py-2.5 rounded-xl transition-all shadow-xs flex items-center justify-center gap-1.5 w-full sm:w-auto min-h-[42px] cursor-pointer"
                        >
                          <span>شراء الحصة</span>
                          <span className="font-mono bg-primary-700 px-1 py-0.5 rounded text-[10px]" dir="ltr">
                            {lesson.price} ج.م
                          </span>
                        </button>
                      ) : (
                        <div className="flex items-center justify-center gap-1.5 text-muted text-xs font-semibold bg-surface-hover px-3 py-2.5 rounded-xl border border-border-ui w-full sm:w-auto min-h-[42px]">
                          <Lock className="w-3.5 h-3.5 text-muted" />
                          <span>مغلق</span>
                        </div>
                      )}

                      {/* Action 2: الاختبارات (يظهر فقط إذا كان للدرس اختبار مرتبط به) */}
                      {hasQuiz && (
                        canAccess ? (
                          <Link
                            href={`/courses/${courseId}/lessons/${lesson.id}?tab=quiz#lesson-quiz-section`}
                            className="text-xs font-bold bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-amber-200 border border-amber-500/30 px-3 py-2.5 rounded-xl transition-all flex items-center justify-center gap-1.5 w-full sm:w-auto min-h-[42px] shadow-xs cursor-pointer group/quiz"
                            title={lesson.quiz?.title ? `اختبار: ${lesson.quiz.title}` : "اختبار الدرس"}
                          >
                            <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 group-hover/quiz:rotate-12 transition-transform" />
                            <span>الاختبارات</span>
                          </Link>
                        ) : (
                          <button
                            type="button"
                            disabled
                            className="text-xs font-bold bg-surface-hover/70 text-muted border border-border-ui/60 px-3 py-2.5 rounded-xl flex items-center justify-center gap-1.5 w-full sm:w-auto min-h-[42px] opacity-75 cursor-not-allowed"
                            title="يتطلب فتح الدرس أولاً لأداء الاختبار"
                          >
                            <Lock className="w-3.5 h-3.5" />
                            <span>الاختبارات</span>
                          </button>
                        )
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="text-xs text-muted font-medium py-4 bg-surface-hover px-4 rounded-2xl border border-dashed border-border-ui text-center">
                لا توجد دروس مضافة في هذه الوحدة حتى الآن.
              </p>
            )}
          </div>
        </div>
      ) : (
        /* ============================================================== */
        /* CASE 3: UNITS VIEW (FOLDERS / CARDS VIEW)                      */
        /* ============================================================== */
        <div className="space-y-6">
          {/* Section Subheader */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border-ui/50">
            <div>
              <h2 className="text-lg md:text-xl font-black text-foreground">وحدات المنهج التعليمي</h2>
              <p className="text-muted font-medium text-xs mt-0.5">
                اضغط على أي وحدة لاستعراض دروسها والاختبارات التفاعلية المرفقة بها
              </p>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <span className="px-3 py-1 rounded-full bg-surface border border-border-ui text-foreground text-xs font-bold">
                {modules.length} وحدات متكاملة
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

          {/* Grid of Unit Folders */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {modules.map((mod, modIdx) => {
              const lessons = mod.lessons || [];
              const lessonCount = lessons.length;
              const quizCount = lessons.filter((l) => Boolean(l.quiz)).length;
              const completedCount = lessons.filter((l) => completedLessonIds.includes(l.id)).length;
              const isFullyCompleted = lessonCount > 0 && completedCount === lessonCount;
              const progressPercent = lessonCount > 0 ? Math.round((completedCount / lessonCount) * 100) : 0;

              return (
                <div
                  key={mod.id}
                  onClick={() => handleSelectModule(mod.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleSelectModule(mod.id);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  className="group relative flex flex-col justify-between p-5 md:p-6 rounded-2xl bg-surface border border-border-ui hover:border-primary-500/80 hover:shadow-md transition-all duration-200 cursor-pointer text-start outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                  aria-label={`فتح ${mod.title}`}
                >
                  <div className="space-y-3.5">
                    {/* Card Top: Folder Icon & Unit Tag */}
                    <div className="flex items-center justify-between">
                      <div className="w-12 h-12 rounded-xl bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center border border-primary-500/20 group-hover:scale-105 group-hover:bg-primary-600 group-hover:text-white transition-all shadow-xs">
                        <Folder className="w-6 h-6 transition-colors" />
                      </div>

                      <span className="text-[11px] font-black text-muted bg-surface-hover px-2.5 py-1 rounded-lg border border-border-ui">
                        الوحدة {modIdx + 1}
                      </span>
                    </div>

                    {/* Unit Title */}
                    <div>
                      <h3 className="text-lg md:text-xl font-bold text-foreground group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors line-clamp-2">
                        {mod.title}
                      </h3>
                    </div>

                    {/* Quick Stats Chips */}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="text-xs font-semibold text-muted bg-surface-hover px-2.5 py-1 rounded-md border border-border-ui/60">
                        {lessonCount} دروس
                      </span>

                      {quizCount > 0 && (
                        <span className="text-xs font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/10 px-2.5 py-1 rounded-md border border-amber-500/20 flex items-center gap-1">
                          <Sparkles className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                          <span>{quizCount} اختبارات</span>
                        </span>
                      )}

                      {isFullyCompleted && (
                        <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 px-2.5 py-1 rounded-md border border-emerald-500/20 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                          <span>مكتملة بالكامل</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Progress Bar (if student has started) */}
                  {completedCount > 0 && !isFullyCompleted && (
                    <div className="mt-4 pt-3 border-t border-border-ui/50 space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-muted">
                        <span>إنجاز الوحدة ({completedCount} من {lessonCount})</span>
                        <span className="font-mono font-bold text-foreground">{progressPercent}%</span>
                      </div>
                      <div className="w-full bg-surface-hover rounded-full h-1.5 overflow-hidden">
                        <div
                          className="bg-emerald-500 h-full rounded-full transition-all duration-300"
                          style={{ width: `${progressPercent}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Bottom Action Hint */}
                  <div className="mt-4 pt-3 border-t border-border-ui/60 flex items-center justify-between text-xs font-bold text-primary-600 dark:text-primary-400">
                    <span>فتح محتوى الوحدة</span>
                    <ChevronLeft className="w-4 h-4 rtl:rotate-0 group-hover:-translate-x-1 transition-transform" />
                  </div>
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

