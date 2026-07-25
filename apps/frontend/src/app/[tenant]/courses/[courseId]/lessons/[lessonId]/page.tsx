"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import api from "@/lib/api";

type StreamState = "LOADING" | "AUTHORIZED" | "DENIED" | "ERROR";

export default function LessonViewerPage({
  params,
}: {
  params: Promise<{ tenant: string; courseId: string; lessonId: string }>;
}) {
  const [streamState, setStreamState] = useState<StreamState>("LOADING");
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [curriculum, setCurriculum] = useState<any[]>([]);
  const [course, setCourse] = useState<any>(null);

  useEffect(() => {
    const initViewer = async () => {
      try {
        const resolvedParams = await params;
        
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
          if (streamErr.response?.status === 403) {
            setStreamState("DENIED");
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

  return (
    <div className="flex h-screen bg-slate-900 overflow-hidden text-slate-100">
      
      {/* Dynamic Background Glows for Immersion */}
      <div className="absolute top-[-10%] start-[-10%] w-96 h-96 bg-indigo-600/20 rounded-full blur-[120px] pointer-events-none"></div>
      <div className="absolute bottom-[-10%] end-[-10%] w-96 h-96 bg-blue-600/20 rounded-full blur-[120px] pointer-events-none"></div>

      {/* Main Video Area */}
      <main className="flex-1 flex flex-col relative z-10">
        
        {/* Top Navbar */}
        <header className="h-20 bg-slate-900/60 backdrop-blur-xl border-b border-white/10 flex items-center justify-between px-8">
           <Link href="/" className="text-slate-400 hover:text-white transition-colors flex items-center gap-2 font-bold">
             <svg className="w-5 h-5 transform rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7"></path></svg>
             العودة للمنصة
           </Link>
           <h1 className="text-xl font-black tracking-tight text-white/90 drop-shadow-sm">{course?.title || "جاري التحميل..."}</h1>
           <button className="px-5 py-2 bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 rounded-lg font-bold hover:bg-indigo-500/20 transition-colors">تقييم الدورة</button>
        </header>

        {/* Video Player Container */}
        <div className="flex-1 p-6 md:p-10 flex items-center justify-center relative">
          
          {streamState === "LOADING" && (
             <div className="flex flex-col items-center justify-center animate-pulse">
               <div className="w-16 h-16 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin mb-4"></div>
               <p className="text-indigo-400 font-bold tracking-widest text-sm">جاري التوثيق وتأمين البث...</p>
             </div>
          )}

          {streamState === "DENIED" && (
             <div className="w-full max-w-2xl bg-white/5 backdrop-blur-2xl rounded-3xl border border-rose-500/20 p-12 text-center shadow-2xl flex flex-col items-center">
                <div className="w-24 h-24 bg-rose-500/10 text-rose-500 rounded-full flex items-center justify-center mb-6">
                  <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"></path></svg>
                </div>
                <h2 className="text-3xl font-black text-white tracking-tight">الوصول مرفوض</h2>
                <p className="text-slate-400 font-medium mt-4 max-w-md leading-relaxed">
                  عذراً، ليس لديك اشتراك فعال في هذه الدورة. يرجى الانضمام للدورة أو التأكد من إتمام عملية الدفع لتتمكن من مشاهدة المحتوى.
                </p>
                <Link href="/" className="mt-8 px-8 py-4 bg-gradient-to-r from-rose-500 to-pink-600 text-white rounded-xl font-bold shadow-lg hover:shadow-rose-500/25 hover:-translate-y-0.5 transition-all inline-block">
                  اشترك الآن
                </Link>
             </div>
          )}

          {streamState === "AUTHORIZED" && videoUrl && (
             <div className="w-full max-w-5xl aspect-video bg-black rounded-3xl overflow-hidden border border-white/10 shadow-[0_0_50px_-12px_rgba(99,102,241,0.2)] relative group">
                {/* HTML5 Player with custom native styling fallback */}
                <video 
                  src={videoUrl}
                  controls 
                  controlsList="nodownload"
                  onContextMenu={(e) => e.preventDefault()}
                  className="w-full h-full object-contain bg-black"
                  autoPlay
                />
                
                {/* Anti-Piracy Watermark (Subtle Overlay) */}
                <div className="absolute top-4 start-4 opacity-30 pointer-events-none select-none mix-blend-overlay">
                   <p className="text-xs font-bold text-white tracking-widest">RIWAQ SECURE STREAM • AHMED.RIWAQ.COM</p>
                </div>
             </div>
          )}

          {streamState === "ERROR" && (
             <p className="text-rose-400 font-bold">حدث خطأ في النظام. يرجى المحاولة لاحقاً.</p>
          )}
        </div>
      </main>

      {/* Curriculum Sidebar */}
      <aside className="w-96 bg-slate-900/80 backdrop-blur-3xl border-s border-white/10 flex flex-col z-20">
         <div className="p-6 border-b border-white/5">
           <h3 className="text-lg font-black text-white">محتوى الدورة</h3>
           <div className="w-full bg-slate-800 rounded-full h-2 mt-4 overflow-hidden">
             <div className="bg-gradient-to-r from-indigo-500 to-blue-500 h-2 rounded-full w-1/3"></div>
           </div>
           <p className="text-xs text-slate-400 font-bold mt-2">مكتمل 33%</p>
         </div>

         <div className="flex-1 overflow-y-auto p-4 space-y-6">
           {curriculum.map((mod: any) => (
             <div key={mod.id} className="space-y-2">
               <h4 className="text-sm font-black text-slate-300 px-2">{mod.title}</h4>
               <div className="space-y-1">
                 {(mod.lessons || []).map((lesson: any) => {
                   // Mocking the active state based on URL, in real life we compare IDs
                   const isActive = false; 
                   return (
                     <button 
                       key={lesson.id} 
                       className={`w-full flex items-center justify-between p-3 rounded-xl transition-all text-start ${isActive ? 'bg-indigo-500/10 border border-indigo-500/20' : 'hover:bg-white/5 border border-transparent'}`}
                     >
                       <div className="flex items-center gap-3">
                         <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${isActive ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/30' : 'bg-slate-800 text-slate-500'}`}>
                           <svg className="w-4 h-4 ms-0.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"></path></svg>
                         </div>
                         <span className={`font-bold text-sm ${isActive ? 'text-indigo-300' : 'text-slate-400'}`}>{lesson.title}</span>
                       </div>
                       <span className="text-xs font-bold text-slate-600">{lesson.isFreePreview ? "مفتوح" : "مغلق"}</span>
                     </button>
                   );
                 })}
               </div>
             </div>
           ))}
         </div>
      </aside>

    </div>
  );
}
