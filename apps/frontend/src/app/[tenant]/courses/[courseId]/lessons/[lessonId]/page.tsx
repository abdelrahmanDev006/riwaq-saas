"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import api from "@/lib/api";

type StreamState = "LOADING" | "AUTHORIZED" | "DENIED" | "NO_VIDEO" | "SUSPENDED" | "ERROR";

export default function LessonViewerPage({
  params,
}: {
  params: Promise<{ tenant: string; courseId: string; lessonId: string }>;
}) {
  const [streamState, setStreamState] = useState<StreamState>("LOADING");
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [curriculum, setCurriculum] = useState<any[]>([]);
  const [course, setCourse] = useState<any>(null);
  const [currentLessonId, setCurrentLessonId] = useState<string>("");
  const [courseId, setCourseId] = useState<string>("");

  // Real Dynamic Progress Tracking State
  const [completedLessonIds, setCompletedLessonIds] = useState<string[]>([]);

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
        const resolvedParams = await params;
        setCurrentLessonId(resolvedParams.lessonId);
        setCourseId(resolvedParams.courseId);

        // Load completed lessons from localStorage
        const savedCompleted = localStorage.getItem(`riwaq_completed_${resolvedParams.courseId}`);
        const completedList: string[] = savedCompleted ? JSON.parse(savedCompleted) : [];
        setCompletedLessonIds(completedList);

        // Load saved rating from localStorage
        const savedRating = localStorage.getItem(`riwaq_rating_${resolvedParams.courseId}`);
        if (savedRating) {
          const parsed = JSON.parse(savedRating);
          setUserRating(parsed.rating || 5);
          setReviewComment(parsed.comment || "");
          setRatingSubmitted(true);
        }

        // Fetch Curriculum
        const coursesRes = await api.get("/courses");
        const currentCourse = coursesRes.data.courses.find((c: any) => c.id === resolvedParams.courseId) || coursesRes.data.courses[0];

        if (currentCourse) {
          setCourse(currentCourse);
          setCurriculum(currentCourse.modules || []);
        }

        // Fetch Secure Stream URL
        try {
          const streamRes = await api.get(`/lessons/${resolvedParams.lessonId}/stream-url`);
          setVideoUrl(streamRes.data.streamUrl);
          setStreamState("AUTHORIZED");
        } catch (streamErr: any) {
          if (streamErr.response?.data?.isSuspended) {
            setStreamState("SUSPENDED");
          } else if (streamErr.response?.status === 403) {
            setStreamState("DENIED");
          } else if (streamErr.response?.status === 404) {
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
  const handleVideoEnded = () => {
    if (!currentLessonId || completedLessonIds.includes(currentLessonId)) return;

    const updated = [...completedLessonIds, currentLessonId];
    setCompletedLessonIds(updated);
    if (courseId) {
      localStorage.setItem(`riwaq_completed_${courseId}`, JSON.stringify(updated));
    }

    setToastMessage("🎉 أحسنت! أكملت تصفح هذا الدرس بنجاح وتم تحفيظ التقدم.");
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Toggle Lesson Completion
  const toggleLessonCompletion = (lId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    let updated: string[];
    if (completedLessonIds.includes(lId)) {
      updated = completedLessonIds.filter(id => id !== lId);
    } else {
      updated = [...completedLessonIds, lId];
    }

    setCompletedLessonIds(updated);
    if (courseId) {
      localStorage.setItem(`riwaq_completed_${courseId}`, JSON.stringify(updated));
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
      if (courseId) {
        localStorage.setItem(`riwaq_rating_${courseId}`, JSON.stringify(ratingObj));
      }

      setRatingSubmitted(true);
      setShowRatingModal(false);

      setToastMessage(`شكراً لك! تم إرسال تقييمك ⭐ ${userRating}/5 بنجاح للمعلم.`);
      setTimeout(() => setToastMessage(null), 4000);
    } catch (err: any) {
      console.error("Failed to submit rating", err);
      alert(err.response?.data?.error || "حدث خطأ أثناء إرسال التقييم.");
    }
  };

  return (
    <div className="flex flex-col lg:flex-row h-screen w-full max-w-full bg-slate-50 overflow-hidden text-slate-800 font-sans relative">

      {/* Main Video Area */}
      <main className="flex-1 min-w-0 flex flex-col relative z-10 overflow-y-auto">

        {/* Top Header */}
        <header className="h-20 bg-white/90 backdrop-blur-2xl border-b border-slate-200/80 flex items-center justify-between px-6 md:px-8 shrink-0 shadow-sm">
           <Link href={`/courses/${courseId}`} className="text-slate-600 hover:text-emerald-700 transition-colors flex items-center gap-2 font-bold text-sm">
             <svg className="w-5 h-5 transform rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7"></path></svg>
             العودة للمنصة
           </Link>

           <h1 className="text-lg md:text-xl font-black tracking-tight text-slate-900 truncate max-w-md">
             {course?.title || "جاري التحميل..."}
           </h1>

           {/* Rating Trigger Button */}
           <button
             onClick={() => setShowRatingModal(true)}
             className="px-4 py-2 bg-amber-50 text-amber-800 border border-amber-200 rounded-2xl font-bold hover:bg-amber-100 transition-all flex items-center gap-2 text-sm shadow-sm"
           >
             <svg className="w-4 h-4 fill-amber-500 text-amber-500" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z"></path></svg>
             {ratingSubmitted ? `تقييمي: ${userRating}/5` : "تقييم الدورة"}
           </button>
        </header>

        {/* Video Player Container */}
        <div className="flex-1 p-4 md:p-8 flex items-center justify-center relative min-h-0">

          {streamState === "LOADING" && (
             <div className="flex flex-col items-center justify-center animate-pulse">
               <div className="w-16 h-16 border-4 border-emerald-500/30 border-t-emerald-600 rounded-full animate-spin mb-4"></div>
               <p className="text-emerald-700 font-bold tracking-widest text-sm">جاري التوثيق وتأمين البث...</p>
             </div>
          )}

          {streamState === "DENIED" && (
             <div className="w-full max-w-2xl bg-white rounded-[2.5rem] border border-rose-200 p-12 text-center shadow-xl flex flex-col items-center">
                <div className="w-20 h-20 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center mb-6 border border-rose-100">
                  <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"></path></svg>
                </div>
                <h2 className="text-3xl font-black text-slate-900 tracking-tight">الوصول مرفوض</h2>
                <p className="text-slate-600 font-medium mt-4 max-w-md leading-relaxed">
                  عذراً، ليس لديك اشتراك فعال في هذه الدورة. يرجى الانضمام للدورة أو التأكد من إتمام عملية الدفع لتتمكن من مشاهدة المحتوى.
                </p>
             </div>
          )}

          {streamState === "SUSPENDED" && (
             <div className="w-full max-w-2xl bg-white rounded-[2.5rem] border border-rose-200 p-12 text-center shadow-xl flex flex-col items-center">
                <div className="w-20 h-20 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center mb-6 border border-rose-100 animate-pulse">
                  <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>
                </div>
                <h2 className="text-3xl font-black text-slate-900 tracking-tight">حسابك موقوف مؤقتاً</h2>
                <p className="text-slate-700 font-bold mt-4 max-w-md leading-relaxed text-base">
                  تم إيقاف صلاحية دخولك لمحتوى الأكاديمية بقرار من إدارة المعلم.
                </p>
                <div className="mt-6 p-4 bg-rose-50 rounded-2xl border border-rose-200 text-rose-700 text-sm font-black">
                  يرجى التواصل مع إدارة الأكاديمية أو الدعم الفني لإعادة تفعيل الحساب.
                </div>
             </div>
          )}

          {streamState === "NO_VIDEO" && (
             <div className="w-full max-w-xl bg-white rounded-[2.5rem] border border-amber-200 p-10 text-center shadow-xl flex flex-col items-center">
                <div className="w-16 h-16 bg-amber-50 text-amber-600 rounded-full flex items-center justify-center mb-4 border border-amber-200">
                  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"></path></svg>
                </div>
                <h2 className="text-2xl font-black text-slate-900">لم يتم رفع فيديو لهذا الدرس بعد</h2>
                <p className="text-slate-600 font-medium mt-3 text-sm leading-relaxed">
                  تم إضافة عنوان هذا الدرس إلى المنهج، ولكن لم يتم إرفاق فيديو له بعد من قبل المعلم.
                </p>
             </div>
          )}

          {streamState === "AUTHORIZED" && videoUrl && (
             <div className="w-full max-w-5xl aspect-video max-h-[75vh] bg-black rounded-[2.5rem] overflow-hidden border border-slate-300/80 shadow-2xl relative group flex items-center justify-center">
                <video
                  src={videoUrl}
                  controls
                  controlsList="nodownload"
                  onContextMenu={(e) => e.preventDefault()}
                  onEnded={handleVideoEnded}
                  className="w-full h-full object-contain bg-black rounded-[2.5rem]"
                  autoPlay
                />
             </div>
          )}

          {streamState === "ERROR" && (
             <p className="text-rose-600 font-bold">حدث خطأ في تحميل الفيديو. يرجى المحاولة لاحقاً.</p>
          )}
        </div>
      </main>

      {/* Curriculum Sidebar */}
      <aside className="w-full lg:w-80 xl:w-96 shrink-0 bg-white border-s border-slate-200/80 flex flex-col z-20 shadow-lg overflow-hidden h-auto lg:h-full">

         {/* Dynamic Real Progress Header */}
         <div className="p-6 border-b border-slate-200/80 bg-slate-50/70">
           <div className="flex justify-between items-center mb-2">
             <h3 className="text-lg font-black text-slate-900">محتوى الدورة</h3>
             <span className="text-xs font-black bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1 rounded-full">
               {completedCount} من {totalLessonsCount} درس
             </span>
           </div>

           {/* Real Animated Progress Bar */}
           <div className="w-full bg-slate-200/80 rounded-full h-2.5 mt-3 overflow-hidden border border-slate-200 shadow-inner">
             <div
               className="bg-gradient-to-r from-emerald-500 to-teal-600 h-2.5 rounded-full transition-all duration-500 ease-out"
               style={{ width: `${progressPercentage}%` }}
             ></div>
           </div>

           <div className="flex justify-between items-center mt-3 text-xs font-bold">
             <span className="text-slate-500">نسبة الإكمال</span>
             <span className="text-emerald-700 text-sm font-black">{progressPercentage}% مكتمل</span>
           </div>
         </div>

         {/* Curriculum Modules & Lessons */}
         <div className="flex-1 overflow-y-auto p-4 space-y-6">
           {curriculum.map((mod: any, mIndex: number) => (
             <div key={mod.id} className="space-y-2">
               <h4 className="text-xs font-black text-slate-500 uppercase tracking-wider px-2 flex items-center gap-2">
                 <span className="w-5 h-5 rounded-md bg-emerald-50 text-emerald-700 flex items-center justify-center text-[10px] font-bold">{mIndex + 1}</span>
                 {mod.title}
               </h4>

               <div className="space-y-1.5">
                 {(mod.lessons || []).map((lesson: any) => {
                   const isActive = lesson.id === currentLessonId;
                   const isCompleted = completedLessonIds.includes(lesson.id);

                   return (
                     <div
                       key={lesson.id}
                       className={`w-full flex items-center justify-between p-3 rounded-2xl transition-all ${isActive ? 'bg-emerald-50 border border-emerald-300 text-emerald-900 shadow-sm font-bold' : 'hover:bg-slate-50 border border-transparent text-slate-700'}`}
                     >
                       <Link
                         href={`/courses/${course?.id}/lessons/${lesson.id}`}
                         className="flex items-center gap-3 flex-1 overflow-hidden"
                       >
                         <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors ${isActive ? 'bg-emerald-600 text-white shadow-sm' : isCompleted ? 'bg-emerald-100 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-400'}`}>
                           {isActive ? (
                             <svg className="w-4 h-4 ms-0.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"></path></svg>
                           ) : isCompleted ? (
                             <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"></path></svg>
                           ) : (
                             <svg className="w-3.5 h-3.5 ms-0.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"></path></svg>
                           )}
                         </div>
                         <span className={`font-bold text-sm truncate ${isActive ? 'text-emerald-900' : isCompleted ? 'text-slate-400 line-through' : 'text-slate-700'}`}>
                           {lesson.title}
                         </span>
                       </Link>

                       {/* Toggle Completion Checkbox Button */}
                       <button
                         onClick={(e) => toggleLessonCompletion(lesson.id, e)}
                         title={isCompleted ? "تحديد كغير مكتمل" : "تحديد كمكتمل"}
                         className={`w-7 h-7 rounded-xl flex items-center justify-center transition-all shrink-0 ms-2 ${isCompleted ? 'bg-emerald-600 text-white shadow-sm' : 'bg-slate-100 text-slate-400 hover:text-slate-700 hover:bg-slate-200'}`}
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
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-md flex items-center justify-center p-6 animate-in fade-in">
          <div className="bg-white border border-slate-200 rounded-[2.5rem] p-8 md:p-10 max-w-lg w-full shadow-2xl space-y-6 text-slate-800 relative">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-2xl font-black text-slate-900">تقييم الدورة ⭐</h3>
                <p className="text-xs text-slate-500 mt-1 font-medium">شاركنا رأيك وانطباعك لمساعدة الطلاب والمعلم</p>
              </div>
              <button
                onClick={() => setShowRatingModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center font-bold transition-colors"
              >
                ✕
              </button>
            </div>

            {/* Interactive 5-Star Rating Selector */}
            <div className="flex justify-center items-center gap-3 py-4 bg-slate-50 rounded-2xl border border-slate-200">
              {[1, 2, 3, 4, 5].map((star) => {
                const isSelected = star <= (hoverRating || userRating);
                return (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setUserRating(star)}
                    onMouseEnter={() => setHoverRating(star)}
                    onMouseLeave={() => setHoverRating(0)}
                    className="p-1 transform hover:scale-125 transition-transform duration-200 focus:outline-none"
                  >
                    <svg
                      className={`w-10 h-10 ${isSelected ? 'text-amber-400 fill-amber-400 drop-shadow-md' : 'text-slate-300 fill-slate-200'}`}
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
              <label className="text-xs font-bold text-slate-600 block mb-1">تعليقك أو ملاحظاتك (اختياري)</label>
              <textarea
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="اكتب انطباعك عن جودة الشرح والمنهج..."
                rows={3}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 text-slate-900 text-sm focus:outline-none focus:border-emerald-600"
              />
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                onClick={() => setShowRatingModal(false)}
                className="px-5 py-3 text-sm font-bold text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                إلغاء
              </button>
              <button
                onClick={handleSaveRating}
                disabled={userRating === 0}
                className="px-6 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-bold rounded-xl text-sm shadow-md disabled:opacity-50"
              >
                حفظ وإرسال التقييم
              </button>
            </div>

          </div>
        </div>
      )}

      {/* Floating Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-8 start-8 z-50 bg-emerald-600 text-white px-6 py-4 rounded-2xl font-bold shadow-2xl flex items-center gap-3 animate-bounce">
          <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"></path></svg>
          <span>{toastMessage}</span>
        </div>
      )}

    </div>
  );
}
