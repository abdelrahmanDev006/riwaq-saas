"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import api from "@/lib/api";
import StudentLessonInteractions from "./StudentLessonInteractions";
import { ThemeToggle } from "@/components/ThemeToggle";
import SecureVideoPlayer from "@/components/SecureVideoPlayer";

type StreamState = "LOADING" | "AUTHORIZED" | "DENIED" | "NO_VIDEO" | "SUSPENDED" | "ACADEMY_EXPIRED" | "ERROR";

export default function LessonViewerPage() {
  const params = useParams();
  const [streamState, setStreamState] = useState<StreamState>("LOADING");
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [curriculum, setCurriculum] = useState<any[]>([]);
  const [course, setCourse] = useState<any>(null);
  const [currentLessonId, setCurrentLessonId] = useState<string>("");
  const [courseId, setCourseId] = useState<string>("");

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

  useEffect(() => {
    const initViewer = async () => {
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
          if (err?.response?.data?.code === "ACADEMY_SUBSCRIPTION_EXPIRED" || err?.response?.data?.isExpired) {
            setStreamState("ACADEMY_EXPIRED");
          } else if (err?.response?.data?.isSuspended) {
            setStreamState("SUSPENDED");
          } else if (err?.response?.status === 403) {
            setStreamState("DENIED");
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
    };

    initViewer();
  }, [params]);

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

  return (
    <div className="flex flex-col lg:flex-row-reverse min-h-screen lg:h-screen w-full max-w-full bg-background lg:overflow-hidden text-foreground font-sans relative selection:bg-primary-500/30">
      {/* Main Video Area */}
      <main className="flex-1 min-w-0 flex flex-col relative z-10 overflow-y-auto">

        {/* Top Header */}
        <header className="h-16 sm:h-18 bg-surface border-b border-border-ui flex items-center justify-between px-4 sm:px-6 md:px-8 shrink-0 sticky top-0 z-30 gap-2">
           <Link href={`/courses/${courseId}`} className="text-foreground hover:text-primary-600 dark:hover:text-primary-400 transition-colors flex items-center gap-1.5 font-bold text-xs bg-surface hover:bg-surface-hover px-3.5 py-2 rounded-xl border border-border-ui shrink-0 min-h-[44px]">
             <svg className="w-4 h-4 rtl:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7"></path></svg>
             <span className="hidden sm:inline">العودة للمنصة</span>
             <span className="sm:hidden">العودة</span>
           </Link>

           <h1 className="text-xs sm:text-base md:text-lg font-bold tracking-tight text-foreground truncate max-w-[160px] sm:max-w-xs md:max-w-md text-center">
             {course?.title || "جاري التحميل..."}
           </h1>

           <div className="flex items-center gap-2 shrink-0">
             <ThemeToggle />
             {/* Rating Trigger Button */}
             <button
               onClick={() => setShowRatingModal(true)}
               className="px-3 sm:px-4 py-2 bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/20 rounded-xl font-bold hover:bg-amber-100 dark:hover:bg-amber-500/20 transition-colors flex items-center gap-1.5 text-xs min-h-[44px]"
             >
               <svg className="w-4 h-4 fill-amber-500 text-amber-500" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"></path></svg>
               <span className="hidden sm:inline">{ratingSubmitted ? `تقييمي: ${userRating}/5` : "تقييم"}</span>
             </button>
           </div>
        </header>

        {/* Video Player Container */}
        <div className="p-3 sm:p-6 md:p-8 relative">

          {streamState === "LOADING" && (
             <div className="flex flex-col items-center justify-center rounded-xl border border-border-ui bg-surface p-12 max-w-lg mx-auto my-8">
               <div className="w-12 h-12 border-4 border-primary-500/30 border-t-primary-600 rounded-full animate-spin mb-4"></div>
               <p className="text-primary-600 dark:text-primary-400 font-bold text-sm">جاري التوثيق وتأمين البث...</p>
             </div>
          )}

          {streamState === "DENIED" && (
             <div className="w-full max-w-lg rounded-xl border border-danger-200 dark:border-danger-500/20 bg-danger-50 dark:bg-danger-500/10 p-8 text-center mx-auto my-8">
                <div className="w-14 h-14 bg-danger-100 dark:bg-danger-500/20 text-danger-600 dark:text-danger-400 rounded-full flex items-center justify-center mb-4 mx-auto">
                  <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"></path></svg>
                </div>
                <h2 className="text-xl font-bold text-danger-700 dark:text-danger-300">الوصول مرفوض</h2>
                <p className="text-xs text-muted font-medium mt-2 leading-relaxed">
                  عذراً، ليس لديك اشتراك فعال في هذه الدورة. يرجى الانضمام للدورة أو التأكد من إتمام عملية الدفع لتتمكن من مشاهدة المحتوى.
                </p>
             </div>
          )}

          {streamState === "SUSPENDED" && (
             <div className="w-full max-w-lg rounded-xl border border-danger-200 dark:border-danger-500/20 bg-danger-50 dark:bg-danger-500/10 p-8 text-center mx-auto my-8">
                <div className="w-14 h-14 bg-danger-100 dark:bg-danger-500/20 text-danger-600 dark:text-danger-400 rounded-full flex items-center justify-center mb-4 mx-auto">
                  <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>
                </div>
                <h2 className="text-xl font-bold text-danger-700 dark:text-danger-300">حسابك موقوف مؤقتاً</h2>
                <p className="text-xs text-muted font-medium mt-2 leading-relaxed">
                  تم إيقاف صلاحية دخولك لمحتوى الأكاديمية بقرار من إدارة المعلم. يرجى التواصل مع الدعم الفني لإعادة التفعيل.
                </p>
             </div>
          )}

          {streamState === "ACADEMY_EXPIRED" && (
             <div className="w-full max-w-lg rounded-xl border border-amber-200 dark:border-amber-500/20 bg-amber-50 dark:bg-amber-500/10 p-8 text-center mx-auto my-8">
                <div className="w-14 h-14 bg-amber-100 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 rounded-full flex items-center justify-center mb-4 mx-auto">
                  <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                </div>
                <h2 className="text-xl font-bold text-amber-800 dark:text-amber-200">خدمة المشاهدة متوقفة مؤقتاً</h2>
                <p className="text-xs text-muted font-medium mt-2 leading-relaxed">
                  خدمة بث وتشغيل الفيديوهات في هذه الأكاديمية متوقفة مؤقتاً للتحديث والصيانة الدورية.
                </p>
             </div>
          )}

          {streamState === "NO_VIDEO" && (
             <div className="w-full max-w-lg rounded-xl border border-border-ui bg-surface p-8 text-center mx-auto my-8">
                <div className="w-14 h-14 bg-surface-hover text-muted rounded-full flex items-center justify-center mb-4 mx-auto">
                  <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"></path></svg>
                </div>
                <h2 className="text-xl font-bold text-foreground">لم يتم رفع فيديو لهذا الدرس بعد</h2>
                <p className="text-xs text-muted font-medium mt-2 leading-relaxed">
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
             <p className="text-danger-600 dark:text-danger-400 font-bold text-sm bg-danger-50 dark:bg-danger-500/10 px-6 py-3 rounded-xl border border-danger-200 dark:border-danger-500/20 text-center max-w-md mx-auto my-8">حدث خطأ في تحميل الفيديو. يرجى المحاولة لاحقاً.</p>
          )}
        </div>
        
        {/* Lesson Completion Status Bar & Actions */}
        {currentLessonId && (streamState === "AUTHORIZED" || streamState === "NO_VIDEO") && (
          <div className="px-4 md:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-border-ui bg-surface">
            <div className="flex items-center gap-2">
              {completedLessonIds.includes(currentLessonId) ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/20">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7"></path></svg>
                  أكملت هذا الدرس بنجاح
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-surface-hover text-muted border border-border-ui">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" strokeWidth="2"></circle><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6l4 2"></path></svg>
                  قيد المشاهدة والدراسة
                </span>
              )}
            </div>

            <button
              onClick={(e) => toggleLessonCompletion(currentLessonId, e)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors min-h-[44px] ${
                completedLessonIds.includes(currentLessonId)
                  ? "bg-surface-hover text-muted hover:text-foreground border border-border-ui"
                  : "bg-primary-600 hover:bg-primary-700 text-white"
              }`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7"></path></svg>
              <span>{completedLessonIds.includes(currentLessonId) ? "إلغاء تحديد الإكمال" : "تحديد الدرس كمكتمل ✓"}</span>
            </button>
          </div>
        )}

        {/* Lesson Interactions Section */}
        {(streamState === "AUTHORIZED" || streamState === "NO_VIDEO") && (
          <div className="px-4 md:px-8 pb-8">
            <StudentLessonInteractions 
              lessonId={currentLessonId} 
              lessonDescription={allLessons.find((l: any) => l.id === currentLessonId)?.description} 
            />
          </div>
        )}
      </main>

      {/* Curriculum Sidebar */}
      <aside aria-label="منهج الدورة" className="w-full lg:w-96 shrink-0 bg-surface border-s border-border-ui flex flex-col z-20 overflow-hidden h-auto lg:h-full">
         
         {/* Dynamic Real Progress Header */}
         <div className="p-6 border-b border-border-ui bg-surface">
           <div className="flex justify-between items-center mb-3">
             <h2 className="text-base font-bold text-foreground">محتوى الدورة</h2>
             <span className="text-xs font-semibold bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 border border-primary-500/20 px-2.5 py-1 rounded-full">
               {completedCount} من {totalLessonsCount} درس
             </span>
           </div>

           {/* Real Animated Progress Bar */}
           <div className="w-full bg-surface-hover rounded-full h-2 mt-3 overflow-hidden border border-border-ui">
             <div
               className="bg-primary-600 h-2 rounded-full transition-all duration-500 ease-out"
               style={{ width: `${progressPercentage}%` }}
             ></div>
           </div>

           <div className="flex justify-between items-center mt-2.5 text-xs font-medium">
             <span className="text-muted">نسبة الإنجاز</span>
             <span className="text-primary-600 dark:text-primary-400 font-bold">{progressPercentage}%</span>
           </div>
         </div>

         {/* Curriculum Modules & Lessons */}
         <div className="flex-1 overflow-y-auto p-5 space-y-6 relative z-10 custom-scrollbar">
           {curriculum.map((mod: any, mIndex: number) => (
             <div key={mod.id} className="space-y-3">
               <h4 className="text-xs font-bold text-muted uppercase tracking-wider px-2 flex items-center gap-3">
                 <span className="w-6 h-6 rounded-md bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center text-[10px] font-bold border border-primary-500/20">{mIndex + 1}</span>
                 {mod.title}
               </h4>

               <div className="space-y-2">
                 {(mod.lessons || []).map((lesson: any) => {
                   const isActive = lesson.id === currentLessonId;
                   const isCompleted = completedLessonIds.includes(lesson.id);

                   return (
                     <div
                       key={lesson.id}
                       className={`w-full flex items-center justify-between p-3.5 rounded-xl transition-colors ${isActive ? 'bg-primary-50 dark:bg-primary-500/10 border border-primary-500/30' : 'hover:bg-surface-hover border border-border-ui bg-surface'}`}
                     >
                       <Link
                         href={`/courses/${course?.id}/lessons/${lesson.id}`}
                         className="flex items-center gap-3 flex-1 overflow-hidden"
                       >
                         <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors ${isActive ? 'bg-primary-600 text-white' : isCompleted ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20' : 'bg-surface border border-border-ui text-muted'}`}>
                           {isActive ? (
                             <svg className="w-4 h-4 ms-0.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"></path></svg>
                           ) : isCompleted ? (
                             <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"></path></svg>
                           ) : (
                             <svg className="w-3.5 h-3.5 ms-0.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"></path></svg>
                           )}
                         </div>
                         <span className={`font-bold text-sm truncate transition-colors ${isActive ? 'text-primary-700 dark:text-primary-300' : isCompleted ? 'text-muted line-through opacity-70' : 'text-foreground'}`}>
                           {lesson.title}
                         </span>
                       </Link>

                       {/* Toggle Completion Checkbox Button */}
                       <button
                         onClick={(e) => toggleLessonCompletion(lesson.id, e)}
                         title={isCompleted ? "تحديد كغير مكتمل" : "تحديد كمكتمل"}
                         className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors shrink-0 ms-3 ${isCompleted ? 'bg-primary-600 text-white' : 'bg-surface-hover text-muted hover:text-foreground border border-border-ui'}`}
                       >
                         <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"></path></svg>
                       </button>
                     </div>
                   );
                 })}
               </div>
             </div>
           ))}
         </div>
      </aside>

      {/* Modern Interactive Course Rating Modal */}
      {showRatingModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-6 animate-in fade-in">
          <div className="bg-surface border border-border-ui rounded-2xl p-6 md:p-8 max-w-lg w-full shadow-xl space-y-6 text-foreground relative">
            <div className="flex justify-between items-center border-b border-border-ui pb-4">
              <div>
                <h3 className="text-xl font-bold text-foreground">تقييم الدورة </h3>
                <p className="text-xs text-muted mt-1 font-medium">شاركنا رأيك وانطباعك لمساعدة الطلاب والمعلم</p>
              </div>
              <button
                onClick={() => setShowRatingModal(false)}
                className="w-9 h-9 rounded-lg bg-surface hover:bg-surface-hover text-muted hover:text-foreground flex items-center justify-center font-bold transition-colors border border-border-ui"
              >
                ✕
              </button>
            </div>

            {/* Interactive 5-Star Rating Selector */}
            <div className="flex justify-center items-center gap-3 py-4 bg-surface-hover rounded-xl border border-border-ui">
              {[1, 2, 3, 4, 5].map((star) => {
                const isSelected = star <= (hoverRating || userRating);
                return (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setUserRating(star)}
                    onMouseEnter={() => setHoverRating(star)}
                    onMouseLeave={() => setHoverRating(0)}
                    className="p-1 focus:outline-none"
                  >
                    <svg
                      className={`w-9 h-9 transition-colors ${isSelected ? 'text-amber-500 fill-amber-500' : 'text-muted/40 fill-transparent'}`}
                      viewBox="0 0 20 20"
                    >
                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"></path>
                    </svg>
                  </button>
                );
              })}
            </div>

            {/* Optional Comment Input */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-muted block">تعليقك أو ملاحظاتك (اختياري)</label>
              <textarea
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="اكتب انطباعك عن جودة الشرح والمنهج..."
                rows={4}
                className="w-full bg-surface border border-border-ui rounded-xl p-3 text-foreground text-sm font-medium focus:outline-none focus:border-primary-500 transition-colors resize-none"
              />
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-border-ui">
              <button
                onClick={() => setShowRatingModal(false)}
                className="px-4 py-2 text-xs font-bold text-muted hover:bg-surface-hover rounded-xl transition-colors border border-border-ui min-h-[44px]"
              >
                إلغاء
              </button>
              <button
                onClick={handleSaveRating}
                disabled={userRating === 0}
                className="px-6 py-2 bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-xl text-xs disabled:opacity-50 transition-colors min-h-[44px]"
              >
                حفظ وإرسال التقييم
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-10 start-10 z-50 bg-primary-600 text-white px-8 py-5 rounded-[1.5rem] font-bold shadow-2xl shadow-primary-500/30 flex items-center gap-4 animate-in slide-in-from-bottom-8 fade-in duration-500">
          <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"></path></svg>
          <span className="text-sm">{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
