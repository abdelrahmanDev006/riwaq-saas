"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import api from "@/lib/api";

export default function CourseCurriculum({ 
  courseId, 
  modules 
}: { 
  courseId: string; 
  modules: any[] 
}) {
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [isSuspended, setIsSuspended] = useState(false);

  useEffect(() => {
    const checkStatus = async () => {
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
    <div className="space-y-6">
      <div className="flex justify-between items-center pb-3 border-b border-slate-200">
        <div>
          <h2 className="text-xl md:text-2xl font-black text-slate-900">فهرس دروس المنهج التعليمي</h2>
          <p className="text-slate-500 font-medium text-xs mt-0.5">خطة التعلم المتسلسلة خطوة بخطوة</p>
        </div>
        <span className="px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold">
          {modules.length} وحدات
        </span>
      </div>

      {modules.length > 0 ? (
        <div className="space-y-6">
          {modules.map((mod) => (
            <div key={mod.id} className="space-y-3">
              {/* Module Header Title */}
              <div className="flex items-center gap-2 pt-2">
                <span className="w-2 h-5 rounded-full bg-indigo-600"></span>
                <h3 className="text-base font-extrabold text-slate-900">{mod.title}</h3>
                <span className="text-xs font-semibold text-slate-400">({mod.lessons?.length || 0} دروس)</span>
              </div>

              {/* Step-by-Step Lessons List */}
              <div className="space-y-2.5">
                {mod.lessons && mod.lessons.length > 0 ? (
                  mod.lessons.map((lesson: any) => {
                    globalLessonCounter += 1;
                    const canAccess = !isSuspended && (isEnrolled || lesson.isFreePreview);
                    const formattedIndex = String(globalLessonCounter).padStart(2, '0');

                    const content = (
                      <div className={`group flex items-center justify-between p-4 rounded-2xl border transition-all ${canAccess ? 'bg-white border-slate-200/80 hover:border-indigo-400 hover:shadow-md cursor-pointer' : 'bg-slate-100/50 border-slate-200/60 opacity-60'}`}>
                        <div className="flex items-center gap-4">
                          <span className={`text-xs font-black w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${canAccess ? 'bg-indigo-50 text-indigo-700 border border-indigo-100' : 'bg-slate-200 text-slate-500'}`}>
                            {formattedIndex}
                          </span>

                          <div className="flex items-center gap-2.5">
                            <svg className={`w-4 h-4 shrink-0 ${canAccess ? 'text-indigo-600' : 'text-slate-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"></path>
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                            </svg>

                            <span className={`font-bold text-sm ${canAccess ? 'text-slate-800 group-hover:text-indigo-600 transition-colors' : 'text-slate-500'}`}>
                              {lesson.title}
                            </span>

                            {lesson.isFreePreview && !isEnrolled && (
                              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                مجاني ✨
                              </span>
                            )}
                          </div>
                        </div>

                        {canAccess ? (
                          <span className="text-xs font-bold bg-indigo-600 text-white px-4 py-2 rounded-xl group-hover:bg-indigo-700 transition-all flex items-center gap-1 shadow-sm">
                            <span>شاهد الدرس</span>
                            <svg className="w-3.5 h-3.5 rtl:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"></path></svg>
                          </span>
                        ) : (
                          <div className="flex items-center gap-1 text-slate-400 text-xs font-medium bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200/60">
                            <svg className="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"></path></svg>
                            <span>مغلق</span>
                          </div>
                        )}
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
                  <p className="text-xs text-slate-400 font-medium py-1">لا توجد دروس في هذه الوحدة بعد.</p>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-2xl p-8 border border-slate-200 text-center text-slate-500 font-medium text-sm">
          جاري إعداد محتوى هذه المحاضرة.
        </div>
      )}
    </div>
  );
}
