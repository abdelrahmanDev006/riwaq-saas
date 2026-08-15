"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import api, { isAuthenticated } from "@/lib/api";

export default function CourseCurriculum({ 
  courseId, 
  modules,
  coursePrice = 0
}: { 
  courseId: string; 
  modules: any[];
  coursePrice?: number;
}) {
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [isSuspended, setIsSuspended] = useState(false);

  useEffect(() => {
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
      } catch (err) {
        console.error("Failed to check enrollment status in curriculum", err);
      }
    };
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
        <span className="glass-panel px-4 py-2 rounded-full text-foreground text-[11px] font-black shadow-sm">
          {modules.length} وحدات متكاملة
        </span>
      </div>

      {modules.length > 0 ? (
        <div className="space-y-8 mt-6">
          {modules.map((mod) => (
            <div key={mod.id} className="space-y-4">
              {/* Module Header Title */}
              <div className="flex items-center gap-3">
                <span className="w-1.5 h-6 rounded-full gradient-primary shadow-sm shadow-primary-500/20"></span>
                <h3 className="text-lg font-black text-foreground tracking-tight">{mod.title}</h3>
                <span className="text-[11px] font-black text-primary-600 dark:text-primary-400 bg-primary-500/10 px-2 py-0.5 rounded-md border border-primary-500/20">
                  {mod.lessons?.length || 0} دروس
                </span>
              </div>

              {/* Step-by-Step Lessons List */}
              <div className="space-y-3">
                {mod.lessons && mod.lessons.length > 0 ? (
                  mod.lessons.map((lesson: any) => {
                    globalLessonCounter += 1;
                    const canAccess = !isSuspended && (isEnrolled || lesson.isFreePreview || Number(coursePrice) === 0);
                    const formattedIndex = String(globalLessonCounter).padStart(2, '0');

                    const content = (
                      <div className={`group flex flex-col sm:flex-row sm:items-center justify-between p-4 md:p-5 rounded-[1.5rem] transition-all duration-300 relative overflow-hidden ${canAccess ? 'glass-card hover:border-primary-500/30 hover:shadow-lg hover:shadow-primary-500/5 cursor-pointer' : 'bg-surface-hover/30 border border-border-ui/50 opacity-70 grayscale-[20%]'}`}>
                         {canAccess && <div className="absolute inset-0 bg-gradient-to-r from-primary-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"></div>}
                        
                        <div className="flex items-center gap-4 md:gap-5 relative z-10">
                          <span className={`text-xs font-black w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 shadow-inner ${canAccess ? 'bg-primary-500/10 text-primary-600 dark:text-primary-400 border border-primary-500/20 group-hover:bg-primary-500 group-hover:text-white transition-colors' : 'bg-surface text-muted border border-border-ui/50'}`}>
                            {formattedIndex}
                          </span>

                          <div className="flex flex-col md:flex-row md:items-center gap-1.5 md:gap-3">
                            <div className="flex items-center gap-2">
                              <svg className={`w-4 h-4 shrink-0 transition-colors ${canAccess ? 'text-primary-500 group-hover:text-primary-600 dark:group-hover:text-primary-400' : 'text-muted'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"></path>
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                              </svg>

                              <span className={`font-black text-sm md:text-base transition-colors ${canAccess ? 'text-foreground group-hover:text-primary-600 dark:group-hover:text-primary-400' : 'text-muted'}`}>
                                {lesson.title}
                              </span>
                            </div>

                            {lesson.isFreePreview && !isEnrolled && (
                              <span className="text-[10px] font-black text-success-600 dark:text-success-400 bg-success-500/10 px-2.5 py-1 rounded-full border border-success-500/20 w-fit">
                                مجاني ✨
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="mt-4 sm:mt-0 relative z-10 sm:ms-4">
                          {canAccess ? (
                            <span className="text-xs font-black gradient-primary text-white px-5 py-2.5 rounded-xl group-hover:scale-105 transition-all flex items-center justify-center gap-1.5 shadow-md shadow-primary-500/20 w-full sm:w-auto">
                              <span>شاهد الدرس</span>
                              <svg className="w-4 h-4 rtl:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"></path></svg>
                            </span>
                          ) : (
                            <div className="flex items-center justify-center sm:justify-start gap-1.5 text-muted text-[11px] font-black bg-surface px-4 py-2 rounded-xl border border-border-ui/60 w-full sm:w-auto shadow-inner">
                              <svg className="w-4 h-4 text-muted/70" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"></path></svg>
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
                  <p className="text-xs text-muted font-bold py-2 bg-surface-hover/30 px-4 rounded-xl border border-dashed border-border-ui/50">لا توجد دروس في هذه الوحدة بعد.</p>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="glass-card rounded-[2rem] p-12 border border-border-ui text-center shadow-sm relative overflow-hidden">
           <div className="absolute inset-0 bg-mesh opacity-5 mix-blend-overlay"></div>
          <div className="w-16 h-16 bg-surface border border-border-ui/50 text-muted rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-sm relative z-10">
             <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"></path></svg>
          </div>
          <h3 className="text-lg font-black text-foreground relative z-10">جاري إعداد المنهج</h3>
          <p className="text-muted font-medium text-sm mt-1 relative z-10">المعلم يقوم بإعداد الدروس حالياً، يرجى العودة لاحقاً.</p>
        </div>
      )}
    </div>
  );
}
