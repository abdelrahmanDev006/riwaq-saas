"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import api, { isAuthenticated } from "@/lib/api";
import LessonCheckoutModal from "./LessonCheckoutModal";

export default function CourseCurriculum({ 
  courseId, 
  courseTitle,
  modules,
  coursePrice = 0
}: { 
  courseId: string; 
  courseTitle?: string;
  modules: any[];
  coursePrice?: number;
}) {
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [isSuspended, setIsSuspended] = useState(false);
  const [enrolledLessonIds, setEnrolledLessonIds] = useState<string[]>([]);
  const [selectedLessonForCheckout, setSelectedLessonForCheckout] = useState<{
    id: string;
    title: string;
    price: number;
  } | null>(null);

  const checkStatus = async () => {
    if (typeof window !== "undefined" && !isAuthenticated()) {
      return;
    }
    try {
      const res = await api.get(`/courses/${courseId}/enrollment-status`);
      if (res.data.isSuspended) {
        setIsSuspended(true);
        setIsEnrolled(false);
      } else if (res.data.isEnrolled) {
        setIsEnrolled(true);
      }
      if (Array.isArray(res.data.enrolledLessonIds)) {
        setEnrolledLessonIds(res.data.enrolledLessonIds);
      }
    } catch (err) {
      console.error("Failed to check enrollment status in curriculum", err);
    }
  };

  useEffect(() => {
    checkStatus();
  }, [courseId]);

  let globalLessonCounter = 0;

  return (
    <div className="space-y-6 relative z-10 animate-in fade-in slide-in-from-bottom-4 duration-500 delay-200">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border-ui/50">
        <div>
          <h2 className="text-xl md:text-2xl font-black text-foreground">فهرس دروس المنهج التعليمي</h2>
          <p className="text-muted font-medium text-xs mt-1">خطة التعلم المتسلسلة خطوة بخطوة</p>
        </div>
        <span className="px-3 py-1 rounded-full bg-surface border border-border-ui text-foreground text-xs font-semibold">
          {modules.length} وحدات متكاملة
        </span>
      </div>

      {modules.length > 0 ? (
        <div className="space-y-8 mt-6">
          {modules.map((mod) => (
            <div key={mod.id} className="space-y-4">
              {/* Module Header Title */}
              <div className="flex items-center gap-3">
                <span className="w-1.5 h-5 rounded-full bg-primary-600"></span>
                <h3 className="text-lg font-bold text-foreground tracking-tight">{mod.title}</h3>
                <span className="text-[11px] font-bold text-primary-600 dark:text-primary-400 bg-primary-50 dark:bg-primary-500/10 px-2 py-0.5 rounded-md border border-primary-500/20">
                  {mod.lessons?.length || 0} دروس
                </span>
              </div>

              {/* Step-by-Step Lessons List */}
              <div className="space-y-3">
                {mod.lessons && mod.lessons.length > 0 ? (
                  mod.lessons.map((lesson: any) => {
                    globalLessonCounter += 1;
                    const isLessonEnrolled = enrolledLessonIds.includes(lesson.id);
                    const canAccess = !isSuspended && (isEnrolled || isLessonEnrolled || lesson.isFreePreview || Number(coursePrice) === 0);
                    const formattedIndex = String(globalLessonCounter).padStart(2, '0');

                    const content = (
                      <div className={`group flex flex-col sm:flex-row sm:items-center justify-between p-4 md:p-5 rounded-xl border transition-colors ${canAccess ? 'border-border-ui bg-surface hover:border-primary-500 cursor-pointer' : 'bg-surface-hover/50 border-border-ui/60 opacity-90'}`}>
                        <div className="flex items-center gap-4 md:gap-5">
                          <span className={`text-xs font-bold w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${canAccess ? 'bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 border border-primary-500/20' : 'bg-surface text-muted border border-border-ui'}`}>
                            {formattedIndex}
                          </span>

                          <div className="flex flex-col md:flex-row md:items-center gap-1.5 md:gap-3">
                            <div className="flex items-center gap-2">
                              <svg className={`w-4 h-4 shrink-0 transition-colors ${canAccess ? 'text-primary-600 dark:text-primary-400' : 'text-muted'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"></path>
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                              </svg>

                              <span className={`font-bold text-sm md:text-base transition-colors ${canAccess ? 'text-foreground group-hover:text-primary-600 dark:group-hover:text-primary-400' : 'text-foreground'}`}>
                                {lesson.title}
                              </span>
                            </div>

                            {lesson.isFreePreview && !isEnrolled && (
                              <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20 w-fit">
                                مجاني 
                              </span>
                            )}

                            {isLessonEnrolled && !isEnrolled && (
                              <span className="text-[10px] font-black text-primary-700 dark:text-primary-300 bg-primary-50 dark:bg-primary-950/40 px-2.5 py-0.5 rounded-full border border-primary-200 dark:border-primary-800 w-fit">
                                تم شراء الحصة ✓
                              </span>
                            )}

                            {!canAccess && lesson.isAvailableIndividually && lesson.price && (
                              <span className="text-[10px] font-black text-primary-600 dark:text-primary-400 bg-primary-50 dark:bg-primary-950/30 px-2 py-0.5 rounded-md border border-primary-200 dark:border-primary-800/50 w-fit font-mono" dir="ltr">
                                {lesson.price} ج.م
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="mt-4 sm:mt-0 sm:ms-4">
                          {canAccess ? (
                            <span className="text-xs font-bold bg-primary-600 hover:bg-primary-700 text-white px-4 py-2 rounded-xl transition-colors flex items-center justify-center gap-1.5 w-full sm:w-auto min-h-[44px]">
                              <span>شاهد الدرس</span>
                              <svg className="w-4 h-4 rtl:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"></path></svg>
                            </span>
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
                              className="text-xs font-black bg-primary-600 hover:bg-primary-700 text-white px-3.5 py-2 rounded-xl transition-all shadow-sm flex items-center justify-center gap-1.5 w-full sm:w-auto min-h-[44px] cursor-pointer"
                            >
                              <span>شراء الحصة</span>
                              <span className="font-mono bg-primary-700 px-1.5 py-0.5 rounded text-[11px]" dir="ltr">
                                {lesson.price} ج.م
                              </span>
                            </button>
                          ) : (
                            <div className="flex items-center justify-center sm:justify-start gap-1.5 text-muted text-xs font-medium bg-surface-hover px-3.5 py-2 rounded-xl border border-border-ui w-full sm:w-auto min-h-[44px]">
                              <svg className="w-4 h-4 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"></path></svg>
                              <span>مغلق</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );

                    if (canAccess) {
                      return (
                        <Link key={lesson.id} href={`/courses/${courseId}/lessons/${lesson.id}`}>
                          {content}
                        </Link>
                      );
                    }

                    return <div key={lesson.id}>{content}</div>;
                  })
                ) : (
                  <p className="text-xs text-muted font-medium py-2 bg-surface-hover px-4 rounded-xl border border-dashed border-border-ui">لا توجد دروس في هذه الوحدة بعد.</p>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-xl p-8 border border-border-ui text-center bg-surface">
          <div className="w-12 h-12 bg-surface-hover text-muted rounded-full flex items-center justify-center mx-auto mb-3">
             <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"></path></svg>
          </div>
          <h3 className="text-base font-bold text-foreground">جاري إعداد المنهج</h3>
          <p className="text-muted font-medium text-xs mt-1">المعلم يقوم بإعداد الدروس حالياً، يرجى العودة لاحقاً.</p>
        </div>
      )}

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
    </div>
  );
}
