"use client";

import { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useParams } from "next/navigation";
import { X, Lock, Sparkles, CheckCircle2, ShoppingBag, ArrowRight, FileQuestion, FileText, ChevronDown, Play, Check } from "lucide-react";
import api from "@/lib/api";
import StudentLessonInteractions from "./StudentLessonInteractions";
import { ThemeToggle } from "@/components/ThemeToggle";
import SecureVideoPlayer from "@/components/SecureVideoPlayer";
import EnrollmentCheckout from "@/components/EnrollmentCheckout";

type StreamState = "LOADING" | "AUTHORIZED" | "DENIED" | "QUIZ_REQUIRED" | "NO_VIDEO" | "SUSPENDED" | "ACADEMY_EXPIRED" | "ERROR";

export default function LessonViewerPage() {
  const params = useParams();
  const [streamState, setStreamState] = useState<StreamState>("LOADING");
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [curriculum, setCurriculum] = useState<any[]>([]);
  const [course, setCourse] = useState<any>(null);
  const [currentLessonId, setCurrentLessonId] = useState<string>("");
  const [courseId, setCourseId] = useState<string>("");

  // Sequential quiz lock state
  const [quizRequiredData, setQuizRequiredData] = useState<{
    code?: string;
    requiredLessonId?: string;
    requiredLessonTitle?: string;
    requiredQuizId?: string;
    requiredQuizTitle?: string;
    error?: string;
  } | null>(null);

  // Paywall & Modular lesson checkout state
  const [paywallData, setPaywallData] = useState<{
    isModulePurchasable?: boolean;
    moduleId?: string;
    moduleTitle?: string;
    modulePrice?: number | null;
    coursePrice?: number | null;
    courseId?: string;
    lessonTitle?: string;
  } | null>(null);
  const [isLessonCheckoutOpen, setIsLessonCheckoutOpen] = useState(false);

  // Real Dynamic Progress Tracking State
  const [completedLessonIds, setCompletedLessonIds] = useState<string[]>([]);
  const [userProfile, setUserProfile] = useState<any>(null);

  // Rating Modal State
  const [showRatingModal, setShowRatingModal] = useState<boolean>(false);
  const [userRating, setUserRating] = useState<number>(0);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [reviewComment, setReviewComment] = useState<string>("");
  const [ratingSubmitted, setRatingSubmitted] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Progressive Disclosure (Accordion) State for Sidebar Curriculum
  const [expandedModuleIds, setExpandedModuleIds] = useState<Set<string>>(new Set());
  const [expandedQuizLessonIds, setExpandedQuizLessonIds] = useState<Set<string>>(new Set());

  // Automatically expand the module containing currentLessonId
  useEffect(() => {
    if (curriculum.length > 0 && currentLessonId) {
      const activeMod = curriculum.find((m: any) =>
        (m.lessons || []).some((l: any) => l.id === currentLessonId)
      );
      if (activeMod) {
        setExpandedModuleIds((prev) => {
          const next = new Set(prev);
          next.add(activeMod.id);
          return next;
        });
      } else if (curriculum[0]) {
        setExpandedModuleIds((prev) => (prev.size === 0 ? new Set([curriculum[0].id]) : prev));
      }
    }
  }, [curriculum, currentLessonId]);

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

  const initViewer = useCallback(async () => {
    try {
      const resolvedCourseId = typeof params.courseId === "string" ? params.courseId : "";
      const resolvedLessonId = typeof params.lessonId === "string" ? params.lessonId : "";

      if (!resolvedCourseId || !resolvedLessonId) {
        setStreamState("ERROR");
        return;
      }

      setCurrentLessonId(resolvedLessonId);
      setCourseId(resolvedCourseId);

      // Independent data is fetched in parallel:
      // progress, profile (watermark), curriculum and the secure stream URL.
      const [progressRes, meRes, courseRes, streamRes] = await Promise.allSettled([
        api.get(`/progress/courses/${resolvedCourseId}`),
        api.get("/auth/me"),
        api.get(`/courses/${resolvedCourseId}`),
        api.get(`/lessons/${resolvedLessonId}/stream-url`),
      ]);

      if (meRes.status === "fulfilled" && meRes.value.data?.user) {
        setUserProfile(meRes.value.data.user);
        // Load user-scoped saved rating if present
        try {
          const currentUid = meRes.value.data.user.id;
          const savedRating = localStorage.getItem(`riwaq_rating_${currentUid}_${resolvedCourseId}`);
          if (savedRating) {
            const parsed = JSON.parse(savedRating);
            setUserRating(parsed.rating || 5);
            setReviewComment(parsed.comment || "");
            setRatingSubmitted(true);
          }
        } catch {
          // Ignore rating parse error
        }
      }

      // Server is the sole authority for lesson progress. Never merge with stale
      // local storage from previous sessions or accounts.
      if (progressRes.status === "fulfilled" && progressRes.value.data?.progress) {
        const serverCompleted: string[] = progressRes.value.data.progress
          .filter((p: any) => p.completed)
          .map((p: any) => p.lessonId);
        setCompletedLessonIds(serverCompleted);
      }

      if (courseRes.status === "fulfilled" && courseRes.value.data?.course) {
        setCourse(courseRes.value.data.course);
        setCurriculum(courseRes.value.data.course.modules || []);
      } else {
        // Fallback: load the course from the student course list.
        try {
          const coursesRes = await api.get("/courses");
          const currentCourse = coursesRes.data?.courses?.find((c: any) => c.id === resolvedCourseId) || coursesRes.data?.courses?.[0];
          if (currentCourse) {
            setCourse(currentCourse);
            setCurriculum(currentCourse.modules || []);
          }
        } catch {
          // Ignore: header still renders with the course id only.
        }
      }

      if (streamRes.status === "fulfilled") {
        setVideoUrl(streamRes.value.data.streamUrl);
        setStreamState("AUTHORIZED");
      } else {
        const err: any = streamRes.reason;
        if (err?.response?.data?.code === "PREVIOUS_QUIZ_REQUIRED" || err?.response?.data?.code === "CURRENT_QUIZ_REQUIRED") {
          setStreamState("QUIZ_REQUIRED");
          if (err?.response?.data) {
            setQuizRequiredData(err.response.data);
          }
        } else if (err?.response?.data?.code === "ACADEMY_SUBSCRIPTION_EXPIRED" || err?.response?.data?.isExpired) {
          setStreamState("ACADEMY_EXPIRED");
        } else if (err?.response?.data?.isSuspended) {
          setStreamState("SUSPENDED");
        } else if (err?.response?.status === 403) {
          setStreamState("DENIED");
          if (err?.response?.data) {
            setPaywallData(err.response.data);
          }
        } else if (err?.response?.status === 404) {
          setStreamState("NO_VIDEO");
        } else {
          setStreamState("ERROR");
        }
      }
    } catch (error) {
      setStreamState("ERROR");
      console.error("Initialization failed", error);
    }
  }, [params]);

  useEffect(() => {
    initViewer();
  }, [initViewer]);

  // Calculate Progress Stats
  const allLessons = curriculum.flatMap((m: any) => m.lessons || []);
  const totalLessonsCount = allLessons.length;
  const completedCount = completedLessonIds.length;
  const progressPercentage = totalLessonsCount > 0 ? Math.min(100, Math.round((completedCount / totalLessonsCount) * 100)) : 0;

  // Handle Video Completion Event (When video actually ends)
  const handleVideoEnded = useCallback((duration?: number) => {
    if (!currentLessonId) return;

    setCompletedLessonIds((prev) => {
      if (prev.includes(currentLessonId)) return prev;
      const updated = [...prev, currentLessonId];
      if (courseId && userProfile?.id) {
        try {
          localStorage.setItem(`riwaq_completed_${userProfile.id}_${courseId}`, JSON.stringify(updated));
        } catch {
          /* ignore storage error */
        }
      }
      return updated;
    });

    const seconds = typeof duration === "number" && duration > 0 ? duration : 0;
    api.post(`/progress/lessons/${currentLessonId}/complete`, { watchedSeconds: seconds }).catch(() => {});

    setToastMessage(" أحسنت! أكملت تصفح هذا الدرس بنجاح وتم حفظ التقدم.");
    setTimeout(() => setToastMessage(null), 4000);
  }, [currentLessonId, courseId, userProfile]);

  // Report watched time periodically so progress is saved server-side
  const handleWatchedProgress = useCallback((watchedSeconds: number, duration?: number, isCompleted?: boolean) => {
    if (!currentLessonId) return;
    api.post(`/progress/lessons/${currentLessonId}/watch`, {
      watchedSeconds,
      duration: duration || 0,
      completed: !!isCompleted,
    }).catch(() => {});

    if (isCompleted) {
      setCompletedLessonIds((prev) => {
        if (prev.includes(currentLessonId)) return prev;
        const updated = [...prev, currentLessonId];
        if (courseId && userProfile?.id) {
          try {
            localStorage.setItem(`riwaq_completed_${userProfile.id}_${courseId}`, JSON.stringify(updated));
          } catch {
            /* ignore storage error */
          }
        }
        return updated;
      });
    }
  }, [currentLessonId, courseId, userProfile]);

  // Toggle Lesson Completion
  const toggleLessonCompletion = (lId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    let updated: string[];
    if (completedLessonIds.includes(lId)) {
      updated = completedLessonIds.filter(id => id !== lId);
    } else {
      updated = [...completedLessonIds, lId];
      // Marking a lesson complete is persisted server-side too, so progress
      // survives across devices (unmarking stays local to this browser).
      if (lId) {
        api.post(`/progress/lessons/${lId}/complete`, { watchedSeconds: 0 }).catch(() => {});
      }
    }

    setCompletedLessonIds(updated);
    if (courseId && userProfile?.id) {
      localStorage.setItem(`riwaq_completed_${userProfile.id}_${courseId}`, JSON.stringify(updated));
    }
  };

  // Submit Rating
  const handleSaveRating = async () => {
    if (userRating === 0) return;

    try {
      if (courseId) {
        await api.post(`/courses/${courseId}/reviews`, {
          rating: userRating,
          comment: reviewComment,
        });
      }

      const ratingObj = { rating: userRating, comment: reviewComment, date: new Date().toISOString() };
      if (courseId && userProfile?.id) {
        localStorage.setItem(`riwaq_rating_${userProfile.id}_${courseId}`, JSON.stringify(ratingObj));
      }

      setRatingSubmitted(true);
      setShowRatingModal(false);

      setToastMessage(`شكراً لك! تم إرسال تقييمك  ${userRating}/5 بنجاح للمعلم.`);
      setTimeout(() => setToastMessage(null), 4000);
    } catch (err: any) {
      console.error("Failed to submit rating", err);
      alert(err.response?.data?.error || "حدث خطأ أثناء إرسال التقييم.");
    }
  };

  const handleScrollToQuiz = () => {
    const quizTabBtn = document.getElementById("tab-button-quiz");
    if (quizTabBtn) {
      quizTabBtn.click();
    }
    const section = document.getElementById("lesson-quiz-section");
    if (section) {
      section.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <div className="flex flex-col lg:flex-row-reverse min-h-screen lg:h-screen w-full max-w-full bg-background lg:overflow-hidden text-foreground font-sans relative selection:bg-primary-500/30">
      {/* Main Video Area */}
      <main className="flex-1 min-w-0 flex flex-col relative z-10 overflow-y-auto">

        {/* Top Header */}
        <header className="h-16 sm:h-20 bg-surface/95 backdrop-blur-xl border-b border-border-ui flex items-center justify-between px-3 sm:px-6 md:px-10 shrink-0 shadow-sm sticky top-0 z-30 gap-2">
           <Link href={course?.isArchived ? `/my-courses/${courseId}` : `/courses/${courseId}`} className="text-foreground hover:text-primary-600 dark:hover:text-primary-400 transition-colors flex items-center gap-1.5 font-black text-xs sm:text-sm bg-surface-hover px-3 sm:px-4 py-2 rounded-full border border-border-ui shadow-sm shrink-0">
             <svg className="w-4 h-4 transform rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7"></path></svg>
             <span className="hidden sm:inline">العودة للمنصة</span>
             <span className="sm:hidden">العودة</span>
           </Link>

           <h1 className="text-xs sm:text-base md:text-lg font-black tracking-tight text-foreground truncate max-w-[140px] sm:max-w-xs md:max-w-md text-center">
             {course?.title || "جاري التحميل..."}
           </h1>

           <div className="flex items-center gap-2 shrink-0">
             <ThemeToggle />
             {/* Rating Trigger Button */}
             <button
               onClick={() => setShowRatingModal(true)}
               className="px-2.5 sm:px-4 py-1.5 sm:py-2 bg-warning-500/10 text-warning-600 dark:text-warning-400 border border-warning-500/20 rounded-full font-black hover:bg-warning-500/20 transition-all flex items-center gap-1 text-[11px] sm:text-xs shadow-sm"
             >
               <svg className="w-3.5 h-3.5 fill-warning-500 text-warning-500" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"></path></svg>
               <span className="hidden sm:inline">{ratingSubmitted ? `تقييمي: ${userRating}/5` : "تقييم"}</span>
             </button>
           </div>
        </header>

        {/* Video Player Container */}
        <div className="p-3 sm:p-6 md:p-8 relative">

          {streamState === "LOADING" && (
             <div className="flex flex-col items-center justify-center animate-pulse bg-surface border border-border-ui p-12 rounded-[3rem] max-w-xl mx-auto my-8 shadow-sm">
               <div className="w-16 h-16 border-4 border-primary-500/30 border-t-primary-500 rounded-full animate-spin mb-6 shadow-lg shadow-primary-500/20"></div>
               <p className="text-primary-600 dark:text-primary-400 font-bold tracking-widest text-sm">جاري التوثيق وتأمين البث...</p>
             </div>
          )}

          {streamState === "DENIED" && (
            <div className="w-full max-w-2xl bg-surface rounded-[2.5rem] p-8 md:p-12 text-center shadow-xl flex flex-col items-center relative overflow-hidden group mx-auto my-8 border border-border-ui/60">
              <div className="absolute inset-0 bg-primary-500/5 mix-blend-overlay pointer-events-none"></div>
              <div className="w-20 h-20 bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-3xl flex items-center justify-center mb-6 border border-amber-500/20 shadow-inner group-hover:scale-105 transition-transform duration-500">
                <Lock className="w-10 h-10" />
              </div>
              <h2 className="text-2xl md:text-3xl font-black text-foreground tracking-tight relative z-10">
                هذا المحتوى مقفل يتطلب الاشتراك
              </h2>
              <p className="text-muted font-medium mt-3 max-w-lg leading-relaxed text-sm relative z-10">
                {paywallData?.isModulePurchasable && paywallData?.modulePrice
                  ? "يمكنك الآن إما شراء الوحدة كاملة للوصول إلى كل دروسها واختباراتها، أو الاشتراك في الكورس بالكامل."
                  : "عذراً، يتطلب فتح هذا الدرس الاشتراك في الكورس الكامل. انضم الآن للوصول لكافة المحاضرات والمواد التعليمية."}
              </p>

              {/* Paywall Options */}
              {paywallData?.isModulePurchasable && paywallData?.modulePrice ? (
                <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-4 mt-8 relative z-10">
                  {/* Option 1: Buy this lesson */}
                  <div className="flex flex-col justify-between p-5 rounded-2xl bg-surface border-2 border-primary-500/30 hover:border-primary-500 transition-all text-start relative group/card">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-primary-500/10 text-primary-600 dark:text-primary-400 border border-primary-500/20">
                          وحدة كاملة
                        </span>
                        <ShoppingBag className="w-4 h-4 text-primary-600 dark:text-primary-400" />
                      </div>
                      <h3 className="text-base font-bold text-foreground">
                        {paywallData.lessonTitle || "هذه الوحدة"}
                      </h3>
                      <p className="text-xs text-muted leading-relaxed">
                        وصول إلى جميع دروس واختبارات الوحدة ومرفقاتها.
                      </p>
                      <div className="text-2xl font-black text-primary-600 dark:text-primary-400 pt-2" dir="ltr">
                        {paywallData.modulePrice.toLocaleString("en-US")} <span className="text-xs font-bold">EGP</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsLessonCheckoutOpen(true)}
                      className="mt-5 w-full py-3 px-4 rounded-xl gradient-primary text-white font-bold text-sm shadow-md shadow-primary-500/20 hover:opacity-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      <span>شراء الوحدة الآن</span>
                    </button>
                  </div>

                  {/* Option 2: Buy Full Course */}
                  <div className="flex flex-col justify-between p-5 rounded-2xl bg-surface border-2 border-amber-500/30 hover:border-amber-500/60 transition-all text-start relative group/card">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 flex items-center gap-1">
                          <Sparkles className="w-3 h-3" />
                          <span>أفضل قيمة</span>
                        </span>
                        <CheckCircle2 className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                      </div>
                      <h3 className="text-base font-bold text-foreground">
                        الكورس بالكامل
                      </h3>
                      <p className="text-xs text-muted leading-relaxed">
                        وصول دائم وشامل لجميع الوحدات والدروس السابقة والقادمة.
                      </p>
                      <div className="text-2xl font-black text-foreground pt-2" dir="ltr">
                        {Number(paywallData.coursePrice ?? course?.price ?? 0).toLocaleString("en-US")} <span className="text-xs font-bold text-muted">EGP</span>
                      </div>
                    </div>

                    <Link
                      href={course?.isArchived ? `/my-courses/${courseId}` : `/courses/${courseId}`}
                      className="mt-5 w-full py-3 px-4 rounded-xl bg-surface-hover hover:bg-border-ui text-foreground font-bold text-sm border border-border-ui transition-all flex items-center justify-center gap-2 text-center"
                    >
                      <span>الانضمام للكورس</span>
                      <ArrowRight className="w-4 h-4 rotate-180" />
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="w-full max-w-md mt-8 relative z-10">
                  <div className="p-6 rounded-2xl bg-surface border border-border-ui text-center space-y-4">
                    <div className="text-2xl font-black text-foreground" dir="ltr">
                      {Number(course?.price ?? paywallData?.coursePrice ?? 0).toLocaleString("en-US")} <span className="text-xs font-bold text-muted">EGP</span>
                    </div>
                    <p className="text-xs text-muted">
                      انضم للكورس الكامل للوصول إلى كافة الدروس والمواد الملحقة والمتابعة مع المعلم.
                    </p>
                    <Link
                      href={course?.isArchived ? `/my-courses/${courseId}` : `/courses/${courseId}`}
                      className="w-full py-3.5 px-6 rounded-xl gradient-primary text-white font-bold text-sm shadow-md shadow-primary-500/20 hover:opacity-95 transition-all flex items-center justify-center gap-2"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>الاشتراك في الكورس بالكامل</span>
                    </Link>
                  </div>
                </div>
              )}
            </div>
          )}

          {streamState === "QUIZ_REQUIRED" && (
            <div className={`w-full max-w-2xl bg-surface rounded-[2.5rem] p-8 md:p-12 text-center shadow-xl flex flex-col items-center relative overflow-hidden group mx-auto my-8 border ${
              quizRequiredData?.code === "CURRENT_QUIZ_REQUIRED" ? "border-primary-500/30" : "border-amber-500/30"
            }`}>
              <div className={`absolute inset-0 mix-blend-overlay pointer-events-none ${
                quizRequiredData?.code === "CURRENT_QUIZ_REQUIRED" ? "bg-primary-500/5" : "bg-amber-500/5"
              }`}></div>
              <div className={`w-20 h-20 rounded-3xl flex items-center justify-center mb-6 border shadow-inner group-hover:scale-105 transition-transform duration-500 ${
                quizRequiredData?.code === "CURRENT_QUIZ_REQUIRED"
                  ? "bg-primary-500/10 text-primary-600 dark:text-primary-400 border-primary-500/20"
                  : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20"
              }`}>
                <Lock className="w-10 h-10" />
              </div>
              <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-black mb-3 ${
                quizRequiredData?.code === "CURRENT_QUIZ_REQUIRED"
                  ? "bg-primary-500/10 text-primary-700 dark:text-primary-300 border-primary-500/20"
                  : "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20"
              }`}>
                <Sparkles className="w-3.5 h-3.5" />
                <span>{quizRequiredData?.code === "CURRENT_QUIZ_REQUIRED" ? "اختبار إلزامي لفتح الدرس" : "نظام التسلسل التعليمي مفعل"}</span>
              </div>
              <h2 className="text-2xl md:text-3xl font-black text-foreground tracking-tight relative z-10">
                {quizRequiredData?.code === "CURRENT_QUIZ_REQUIRED"
                  ? "يجب حل اختبار هذا الدرس أولاً لمشاهدة الفيديو"
                  : "يجب حل اختبار الدرس السابق أولاً"}
              </h2>
              <p className="text-muted font-medium mt-3 max-w-lg leading-relaxed text-sm relative z-10">
                {quizRequiredData?.code === "CURRENT_QUIZ_REQUIRED" ? (
                  <>
                    قام المعلم بتفعيل إلزامية حل الاختبار لهذا الدرس. يرجى تقديم إجاباتك على اختبار
                    {quizRequiredData?.requiredQuizTitle ? (
                      <span className="font-bold text-foreground mx-1">
                        «{quizRequiredData.requiredQuizTitle}»
                      </span>
                    ) : " الدرس "}
                    لتتمكن من فتح ومشاهدة شرح الفيديو ومتابعة المحتوى.
                  </>
                ) : (
                  <>
                    قام المعلم بتفعيل نظام التسلسل التعليمي وإلزامية حل الاختبارات قبل الانتقال للدرس التالي. يرجى إتمام اختبار الدرس
                    {quizRequiredData?.requiredLessonTitle ? (
                      <span className="font-bold text-foreground mx-1">
                        «{quizRequiredData.requiredLessonTitle}»
                      </span>
                    ) : " السابق "}
                    لتتمكن من فتح ومشاهدة هذا الدرس.
                  </>
                )}
              </p>

              <div className="w-full max-w-md mt-8 relative z-10 flex flex-col sm:flex-row items-center justify-center gap-3">
                {quizRequiredData?.code === "CURRENT_QUIZ_REQUIRED" ? (
                  <button
                    onClick={handleScrollToQuiz}
                    className="w-full sm:w-auto flex-1 py-3.5 px-6 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-bold text-sm shadow-md shadow-primary-500/20 hover:scale-105 active:scale-95 transition-all flex items-center justify-center gap-2"
                  >
                    <FileQuestion className="w-4 h-4" />
                    <span>بدء اختبار الدرس الآن 🎯</span>
                  </button>
                ) : quizRequiredData?.requiredLessonId ? (
                  <Link
                    href={`/courses/${courseId}/lessons/${quizRequiredData.requiredLessonId}?tab=quiz`}
                    className="w-full sm:w-auto flex-1 py-3.5 px-6 rounded-xl gradient-primary text-white font-bold text-sm shadow-md shadow-primary-500/20 hover:opacity-95 transition-all flex items-center justify-center gap-2"
                  >
                    <FileText className="w-4 h-4" />
                    <span>الانتقال لاختبار الدرس السابق</span>
                  </Link>
                ) : null}

                <Link
                  href={course?.isArchived ? `/my-courses/${courseId}` : `/courses/${courseId}`}
                  className="w-full sm:w-auto py-3.5 px-5 rounded-xl bg-surface-hover hover:bg-border-ui text-foreground font-bold text-xs border border-border-ui transition-all flex items-center justify-center gap-1.5"
                >
                  <span>فهرس الكورس</span>
                </Link>
              </div>
            </div>
          )}

          {streamState === "SUSPENDED" && (
             <div className="w-full max-w-2xl bg-surface border border-border-ui rounded-[3rem] p-12 text-center shadow-xl flex flex-col items-center relative overflow-hidden mx-auto my-8">
                <div className="absolute inset-0 bg-danger-500/5 mix-blend-overlay pointer-events-none"></div>
                <div className="w-24 h-24 bg-danger-500/10 text-danger-500 rounded-full flex items-center justify-center mb-8 border border-danger-500/20 shadow-inner animate-pulse">
                  <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>
                </div>
                <h2 className="text-4xl font-black text-foreground tracking-tight relative z-10">حسابك موقوف مؤقتاً</h2>
                <p className="text-foreground font-bold mt-4 max-w-md leading-relaxed text-base relative z-10">
                  تم إيقاف صلاحية دخولك لمحتوى الأكاديمية بقرار من إدارة المعلم.
                </p>
                <div className="mt-8 p-4 bg-danger-500/10 rounded-2xl border border-danger-500/20 text-danger-700 dark:text-danger-400 text-sm font-black relative z-10 shadow-inner">
                  يرجى التواصل مع إدارة الأكاديمية أو الدعم الفني لإعادة تفعيل الحساب.
                </div>
             </div>
          )}

          {streamState === "ACADEMY_EXPIRED" && (
             <div className="w-full max-w-2xl bg-surface rounded-[3rem] p-10 md:p-12 text-center shadow-xl flex flex-col items-center relative overflow-hidden mx-auto my-8 border border-amber-500/30">
                <div className="absolute inset-0 bg-amber-500/5 mix-blend-overlay pointer-events-none"></div>
                <div className="w-20 h-20 bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-full flex items-center justify-center mb-6 border border-amber-500/20 shadow-inner">
                  <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                </div>
                <h2 className="text-2xl md:text-3xl font-black text-foreground tracking-tight relative z-10">تعذر تشغيل الفيديو مؤقتاً</h2>
                <p className="text-muted font-medium mt-3 max-w-md leading-relaxed text-sm relative z-10">
                  يرجى إعادة المحاولة. إذا استمرت المشكلة، تواصل مع دعم المنصة ومعك اسم الدرس.
                </p>
                <div className="mt-6 p-3.5 bg-amber-500/10 rounded-xl border border-amber-500/20 text-amber-800 dark:text-amber-300 text-xs font-black relative z-10">
                  اشتراك المدرّس لا يوقف وصول الطلاب إلى المحتوى المسجلين فيه.
                </div>
             </div>
          )}

          {streamState === "NO_VIDEO" && (
             <div className="w-full max-w-xl bg-surface border border-border-ui rounded-[3rem] p-12 text-center shadow-xl flex flex-col items-center relative overflow-hidden group mx-auto my-8">
                <div className="absolute inset-0 bg-warning-500/5 mix-blend-overlay pointer-events-none"></div>
                <div className="w-20 h-20 bg-warning-500/10 text-warning-500 rounded-full flex items-center justify-center mb-6 border border-warning-500/20 shadow-inner group-hover:scale-110 transition-transform duration-500">
                  <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"></path></svg>
                </div>
                <h2 className="text-3xl font-black text-foreground relative z-10">لم يتم رفع فيديو لهذا الدرس بعد</h2>
                <p className="text-muted font-medium mt-4 text-sm leading-relaxed relative z-10">
                  تم إضافة عنوان هذا الدرس إلى المنهج، ولكن لم يتم إرفاق فيديو له بعد من قبل المعلم.
                </p>
             </div>
          )}

          {streamState === "AUTHORIZED" && videoUrl && (
             <SecureVideoPlayer
               src={videoUrl}
               onEnded={handleVideoEnded}
               onProgress={handleWatchedProgress}
               studentName={userProfile ? `${userProfile.firstName} ${userProfile.lastName}` : "طالب رِواق"}
               studentPhone={userProfile?.phone || ""}
               studentEmail={userProfile?.email || ""}
             />
          )}

          {streamState === "ERROR" && (
             <p className="text-danger-500 font-black text-lg bg-danger-500/10 px-8 py-4 rounded-full border border-danger-500/20 shadow-sm text-center max-w-md mx-auto my-8">حدث خطأ في تحميل الفيديو. يرجى المحاولة لاحقاً.</p>
          )}
        </div>
        
        {/* Lesson Completion Status Bar & Actions */}
        {currentLessonId && (streamState === "AUTHORIZED" || streamState === "NO_VIDEO") && (
          <div className="px-4 md:px-8 py-4 flex flex-wrap items-center justify-between gap-3 border-b border-border-ui/50 bg-surface/50">
            <div className="flex flex-wrap items-center gap-2">
              {completedLessonIds.includes(currentLessonId) ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-black bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shadow-2xs">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"></path></svg>
                  أكملت هذا الدرس بنجاح
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-surface-hover text-muted border border-border-ui">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" strokeWidth="2"></circle><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6l4 2"></path></svg>
                  قيد المشاهدة والدراسة
                </span>
              )}

              {/* Direct Quiz Callout Button if lesson has quiz */}
              {allLessons.find((l: any) => l.id === currentLessonId)?.quiz && (
                <button
                  type="button"
                  onClick={() => {
                    const quizSection = document.getElementById("lesson-quiz-section");
                    if (quizSection) quizSection.scrollIntoView({ behavior: "smooth" });
                    const quizBtn = document.getElementById("tab-button-quiz");
                    if (quizBtn) (quizBtn as HTMLButtonElement).click();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-black bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 hover:bg-amber-500/25 transition-all shadow-xs cursor-pointer animate-pulse"
                >
                  <FileQuestion className="w-3.5 h-3.5" />
                  <span>اختبار الدرس متوفر (اضغط هنا للبدء)</span>
                </button>
              )}
            </div>

            <button
              onClick={(e) => toggleLessonCompletion(currentLessonId, e)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black transition-all shadow-xs ${
                completedLessonIds.includes(currentLessonId)
                  ? "bg-surface-hover text-muted hover:text-foreground border border-border-ui"
                  : "gradient-primary text-white shadow-md shadow-primary-500/20 hover:scale-[1.02]"
              }`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7"></path></svg>
              <span>{completedLessonIds.includes(currentLessonId) ? "إلغاء تحديد الإكمال" : "تحديد الدرس كمكتمل ✓"}</span>
            </button>
          </div>
        )}

        {/* Lesson Interactions Section */}
        {(streamState === "AUTHORIZED" || streamState === "NO_VIDEO" || streamState === "QUIZ_REQUIRED") && (
          <div className="px-4 md:px-8 pb-8">
            <StudentLessonInteractions 
              lessonId={currentLessonId} 
              lessonDescription={allLessons.find((l: any) => l.id === currentLessonId)?.description} 
              onQuizSubmitted={() => {
                initViewer();
                setToastMessage("🎉 رائع! تم إتمام الاختبار بنجاح وفك قفل مشاهدة الدرس!");
                setTimeout(() => setToastMessage(null), 5000);
              }}
            />
          </div>
        )}
      </main>

      {/* Curriculum Sidebar */}
      <aside aria-label="محتوى الدورة" className="w-full lg:w-96 shrink-0 bg-surface border-e border-border-ui/50 flex flex-col z-20 shadow-2xl shadow-primary-500/5 overflow-hidden h-auto lg:h-full">
         
         {/* Dynamic Real Progress Header */}
         <div className="p-8 border-b border-border-ui/50 bg-surface-hover/30 relative z-10">
           <div className="flex justify-between items-center mb-4">
             <h3 className="text-xl font-black text-foreground">محتوى الدورة</h3>
             <span className="text-[11px] font-black bg-primary-500/10 text-primary-600 dark:text-primary-400 border border-primary-500/20 px-3 py-1.5 rounded-full shadow-sm">
               {completedCount} من {totalLessonsCount} درس
             </span>
           </div>

           {/* Real Animated Progress Bar */}
           <div className="w-full bg-surface-hover/80 rounded-full h-3 mt-4 overflow-hidden border border-border-ui/50 shadow-inner">
             <div
               className="gradient-primary h-3 rounded-full transition-all duration-700 ease-out relative overflow-hidden"
               style={{ width: `${progressPercentage}%` }}
             >
               <div className="absolute inset-0 bg-white/20 animate-pulse"></div>
             </div>
           </div>

           <div className="flex justify-between items-center mt-3 text-xs font-bold">
             <span className="text-muted">نسبة الإنجاز</span>
             <span className="text-primary-600 dark:text-primary-400 text-sm font-black">{progressPercentage}%</span>
           </div>
         </div>

         {/* Curriculum Modules & Lessons */}
         <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5 relative z-10 custom-scrollbar">
           {curriculum.length === 0 ? (
             <p className="text-xs text-muted text-center py-6">جاري تحميل وحدات ودروس الدورة...</p>
           ) : (
             curriculum.map((mod: any, mIndex: number) => {
               const isModuleExpanded = expandedModuleIds.has(mod.id);
               const modLessons = mod.lessons || [];
               const quizCountInMod = modLessons.filter((l: any) => Boolean(l.quiz)).length;
               const modCompletedCount = modLessons.filter((l: any) => completedLessonIds.includes(l.id)).length;
               const isModActive = modLessons.some((l: any) => l.id === currentLessonId);

               return (
                 <div
                   key={mod.id}
                   className={`rounded-2xl border transition-all duration-200 overflow-hidden shadow-2xs ${
                     isModActive
                       ? "border-primary-500/40 bg-surface shadow-xs"
                       : "border-border-ui/70 bg-surface/90"
                   }`}
                 >
                   {/* Module Horizontal Row Header (Clickable Accordion) */}
                   <div
                     onClick={() => toggleModule(mod.id)}
                     className={`w-full flex items-center justify-between p-3 sm:p-3.5 text-start transition-colors cursor-pointer select-none gap-2 ${
                       isModuleExpanded
                         ? "bg-surface-hover/70 border-b border-border-ui/50"
                         : "hover:bg-surface-hover/40"
                     }`}
                   >
                     <div className="flex items-center gap-2.5 min-w-0 flex-1">
                       <span
                         className={`w-7 h-7 rounded-xl flex items-center justify-center text-xs font-black shrink-0 border ${
                           isModActive
                             ? "bg-primary-600 text-white border-primary-700 shadow-2xs"
                             : "bg-surface-hover text-muted border-border-ui"
                         }`}
                       >
                         {mIndex + 1}
                       </span>
                       <div className="min-w-0 flex-1">
                         <div className="flex items-center gap-1.5 flex-wrap">
                           <span className="text-xs sm:text-sm font-black text-foreground break-words">
                             {mod.title}
                           </span>
                           {isModActive && (
                             <span className="text-[9px] font-black text-primary-700 dark:text-primary-300 bg-primary-50 dark:bg-primary-500/10 px-1.5 py-0.5 rounded-md border border-primary-500/20">
                               الوحدة الحالية
                             </span>
                           )}
                         </div>
                         <div className="flex items-center gap-2 mt-0.5 text-[10px] text-muted font-medium">
                           <span>{modLessons.length} دروس</span>
                           {quizCountInMod > 0 && (
                             <>
                               <span>•</span>
                               <span className="text-amber-600 dark:text-amber-400 font-bold">{quizCountInMod} اختبار</span>
                             </>
                           )}
                           {modCompletedCount > 0 && (
                             <>
                               <span>•</span>
                               <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                                 {modCompletedCount}/{modLessons.length} مكتمل
                               </span>
                             </>
                           )}
                         </div>
                       </div>
                     </div>

                     {/* Module Action: Toggle Button with Arrow */}
                     <button
                       type="button"
                       onClick={(e) => {
                         e.stopPropagation();
                         toggleModule(mod.id);
                       }}
                       className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-all flex items-center gap-1 shrink-0 cursor-pointer shadow-2xs ${
                         isModuleExpanded
                           ? "bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 border border-primary-500/30"
                           : "bg-surface-hover text-muted hover:text-foreground border border-border-ui"
                       }`}
                       aria-expanded={isModuleExpanded}
                     >
                       <span>{isModuleExpanded ? "إغلاق" : "فتح"}</span>
                       <ChevronDown
                         className={`w-3.5 h-3.5 transition-transform duration-200 ${
                           isModuleExpanded ? "rotate-180 text-primary-600 dark:text-primary-400" : "text-muted"
                         }`}
                       />
                     </button>
                   </div>

                   {/* Level 2: Lessons List Under Module */}
                   {isModuleExpanded && (
                     <div className="p-2 sm:p-2.5 space-y-2 bg-surface-hover/20 animate-in fade-in slide-in-from-top-1 duration-150">
                       {modLessons.length > 0 ? (
                         modLessons.map((lesson: any) => {
                           const isActive = lesson.id === currentLessonId;
                           const isCompleted = completedLessonIds.includes(lesson.id);
                           const hasQuiz = Boolean(lesson.quiz);
                           const isQuizExpanded = expandedQuizLessonIds.has(lesson.id);

                           return (
                             <div key={lesson.id} className="space-y-1.5">
                               {/* Lesson Row */}
                               <div
                                 className={`rounded-2xl border p-3 sm:p-3.5 transition-all duration-200 shadow-2xs ${
                                   isActive
                                     ? "bg-primary-50/80 dark:bg-primary-500/10 border-primary-500/40 shadow-xs"
                                     : "bg-surface border-border-ui/70 hover:border-border-ui"
                                 }`}
                               >
                                 {/* Row 1: Checkbox & Lesson Title (Full Width - No squishing) */}
                                 <div className="flex items-start gap-2.5">
                                   <button
                                     type="button"
                                     onClick={(e) => toggleLessonCompletion(lesson.id, e)}
                                     title={isCompleted ? "تحديد كغير مكتمل" : "تحديد كمكتمل"}
                                     className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all shrink-0 cursor-pointer mt-0.5 ${
                                       isCompleted
                                         ? "bg-emerald-500 text-white shadow-2xs hover:bg-emerald-600"
                                         : "bg-surface-hover text-muted hover:text-foreground border border-border-ui"
                                     }`}
                                   >
                                     <Check className="w-3.5 h-3.5 stroke-[3]" />
                                   </button>

                                   <div className="min-w-0 flex-1">
                                     <Link
                                       href={`/courses/${course?.id || courseId}/lessons/${lesson.id}`}
                                       className="block group"
                                     >
                                       <span
                                         className={`text-xs sm:text-sm leading-relaxed block break-words ${
                                           isActive
                                             ? "text-primary-800 dark:text-primary-200 font-black"
                                             : isCompleted
                                             ? "text-muted line-through opacity-75 font-bold"
                                             : "text-foreground group-hover:text-primary-600 font-bold"
                                         }`}
                                       >
                                         {lesson.title}
                                       </span>
                                     </Link>
                                   </div>
                                 </div>

                                 {/* Row 2: Bottom Status & Action Buttons Bar */}
                                 <div className="flex items-center justify-between gap-2 mt-2.5 pt-2 border-t border-border-ui/40">
                                   {/* Status Badge */}
                                   <div className="flex items-center gap-1.5 flex-wrap">
                                     {isActive && (
                                       <span className="text-[10px] font-black bg-primary-600 text-white px-2 py-0.5 rounded-md shadow-2xs inline-flex items-center gap-1">
                                         <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse"></span>
                                         <span>الدرس الحالي</span>
                                       </span>
                                     )}
                                     {isCompleted && !isActive && (
                                       <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                                         مكتمل ✓
                                       </span>
                                     )}
                                   </div>

                                   {/* Action Buttons: شاهد الدرس + الاختبارات */}
                                   <div className="flex items-center gap-2 shrink-0 ms-auto">
                                     {/* Action 1: شاهد الدرس */}
                                     {isActive ? (
                                       <span className="px-3 py-1.5 rounded-xl text-xs font-black bg-primary-600 text-white shadow-2xs flex items-center gap-1.5">
                                         <Play className="w-3.5 h-3.5 fill-current" />
                                         <span>تشاهد الآن</span>
                                       </span>
                                     ) : (
                                       <Link
                                         href={`/courses/${course?.id || courseId}/lessons/${lesson.id}`}
                                         className="px-3 py-1.5 rounded-xl text-xs font-bold bg-surface-hover hover:bg-primary-50 dark:hover:bg-primary-950/40 text-foreground hover:text-primary-600 border border-border-ui shadow-2xs transition-all flex items-center gap-1.5"
                                       >
                                         <Play className="w-3.5 h-3.5 fill-current" />
                                         <span>شاهد الدرس</span>
                                       </Link>
                                     )}

                                     {/* Action 2: زر الاختبارات مع سهم */}
                                     {hasQuiz && (
                                       <button
                                         type="button"
                                         onClick={(e) => {
                                           e.preventDefault();
                                           e.stopPropagation();
                                           toggleLessonQuizzes(lesson.id);
                                         }}
                                         className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer shadow-2xs ${
                                           isQuizExpanded
                                             ? "bg-amber-500 text-white border border-amber-600"
                                             : "bg-amber-50 dark:bg-amber-500/10 hover:bg-amber-100 dark:hover:bg-amber-500/20 text-amber-800 dark:text-amber-200 border border-amber-500/30"
                                         }`}
                                         aria-expanded={isQuizExpanded}
                                         title={`اختبارات درس: ${lesson.title}`}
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
                               </div>

                               {/* Level 3: Quiz of this specific lesson */}
                               {hasQuiz && isQuizExpanded && lesson.quiz && (
                                 <div className="ms-3 sm:ms-6 border-s-2 border-amber-400/60 ps-2.5 py-1 space-y-1.5 animate-in fade-in slide-in-from-top-1 duration-150">
                                   <div className="p-2 sm:p-2.5 rounded-lg border border-amber-200/90 dark:border-amber-500/20 bg-amber-50/70 dark:bg-amber-500/5 flex items-center justify-between gap-2 shadow-2xs">
                                     <div className="flex items-center gap-2 min-w-0 flex-1">
                                       <div className="w-5 h-5 rounded-md bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                                         <FileQuestion className="w-3 h-3" />
                                       </div>
                                       <div className="min-w-0">
                                         <h5 className="text-[11px] font-bold text-foreground break-words">
                                           {lesson.quiz.title || "اختبار على الدرس"}
                                         </h5>
                                       </div>
                                     </div>

                                     {/* Open Quiz Button */}
                                     {isActive ? (
                                       <button
                                         type="button"
                                         onClick={handleScrollToQuiz}
                                         className="text-[10px] font-bold bg-amber-600 hover:bg-amber-700 text-white px-2.5 py-1 rounded-md transition-all inline-flex items-center gap-1 shrink-0 shadow-2xs cursor-pointer"
                                       >
                                         <span>أداء الاختبار</span>
                                         <ArrowRight className="w-2.5 h-2.5 rtl:rotate-180" />
                                       </button>
                                     ) : (
                                       <Link
                                         href={`/courses/${course?.id || courseId}/lessons/${lesson.id}?tab=quiz#lesson-quiz-section`}
                                         className="text-[10px] font-bold bg-amber-600 hover:bg-amber-700 text-white px-2.5 py-1 rounded-md transition-all inline-flex items-center gap-1 shrink-0 shadow-2xs cursor-pointer"
                                       >
                                         <span>أداء الاختبار</span>
                                         <ArrowRight className="w-2.5 h-2.5 rtl:rotate-180" />
                                       </Link>
                                     )}
                                   </div>
                                 </div>
                               )}
                             </div>
                           );
                         })
                       ) : (
                         <p className="text-[11px] text-muted text-center py-2">لا توجد دروس في هذه الوحدة.</p>
                       )}
                     </div>
                   )}
                 </div>
               );
             })
           )}
         </div>
      </aside>

      {/* Modern Interactive Course Rating Modal */}
      {showRatingModal && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[99999] bg-black/60 backdrop-blur-md flex items-center justify-center p-6 animate-in fade-in">
          <div className="bg-surface border border-border-ui rounded-3xl p-8 md:p-10 max-w-lg w-full shadow-2xl space-y-8 text-foreground relative overflow-hidden">
            <div className="flex justify-between items-center border-b border-border-ui/50 pb-6 relative z-10">
              <div>
                <h3 className="text-2xl font-black text-foreground">تقييم الدورة</h3>
                <p className="text-xs text-muted mt-2 font-medium">شاركنا رأيك وانطباعك لمساعدة الطلاب والمعلم</p>
              </div>
              <button
                onClick={() => setShowRatingModal(false)}
                className="w-10 h-10 rounded-full bg-surface-hover hover:bg-border-ui text-muted hover:text-foreground flex items-center justify-center font-bold transition-all shadow-sm cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Interactive 5-Star Rating Selector */}
            <div className="flex justify-center items-center gap-4 py-6 bg-surface-hover/50 rounded-2xl border border-border-ui/50 shadow-inner relative z-10">
              {[1, 2, 3, 4, 5].map((star) => {
                const isSelected = star <= (hoverRating || userRating);
                return (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setUserRating(star)}
                    onMouseEnter={() => setHoverRating(star)}
                    onMouseLeave={() => setHoverRating(0)}
                    className="p-1 transform hover:scale-125 transition-transform duration-200 focus:outline-none cursor-pointer"
                  >
                    <svg
                      className={`w-12 h-12 transition-all ${isSelected ? 'text-warning-500 fill-warning-500 drop-shadow-md' : 'text-muted/50 fill-surface/80'}`}
                      viewBox="0 0 20 20"
                    >
                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"></path>
                    </svg>
                  </button>
                );
              })}
            </div>

            {/* Optional Comment Input */}
            <div className="space-y-3 relative z-10">
              <label className="text-[11px] font-bold text-muted block uppercase tracking-wider ms-1">تعليقك أو ملاحظاتك (اختياري)</label>
              <textarea
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="اكتب انطباعك عن جودة الشرح والمنهج..."
                rows={4}
                className="w-full bg-surface-hover/60 border border-border-ui rounded-2xl p-5 text-foreground text-sm font-medium focus:outline-none focus:border-primary-500 shadow-inner transition-colors resize-none"
              />
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-4 pt-6 border-t border-border-ui/50 relative z-10">
              <button
                onClick={() => setShowRatingModal(false)}
                className="px-6 py-3.5 text-sm font-bold text-muted hover:bg-surface-hover rounded-2xl transition-colors cursor-pointer"
              >
                إلغاء
              </button>
              <button
                onClick={handleSaveRating}
                disabled={userRating === 0}
                className="px-8 py-3.5 bg-primary-600 hover:bg-primary-700 text-white font-black rounded-2xl text-sm shadow-lg shadow-primary-500/30 disabled:opacity-50 transition-all active:scale-95 cursor-pointer"
              >
                حفظ وإرسال التقييم
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-10 start-10 z-50 bg-primary-600 text-white px-8 py-5 rounded-[1.5rem] font-bold shadow-2xl shadow-primary-500/30 flex items-center gap-4 animate-in slide-in-from-bottom-8 fade-in duration-500">
          <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"></path></svg>
          <span className="text-sm">{toastMessage}</span>
        </div>
      )}

      {isLessonCheckoutOpen && paywallData?.modulePrice && paywallData.moduleId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-xl">
            <button type="button" onClick={() => setIsLessonCheckoutOpen(false)} className="mb-2 rounded-lg bg-surface px-3 py-2 text-sm font-bold">إغلاق</button>
            <EnrollmentCheckout courseId={courseId} coursePrice={Number(paywallData.coursePrice ?? course?.price ?? 0)} moduleId={paywallData.moduleId} moduleTitle={paywallData.moduleTitle} modulePrice={paywallData.modulePrice} tenantSubdomain={String(params.tenant || "")} />
          </div>
        </div>
      )}
    </div>
  );
}
