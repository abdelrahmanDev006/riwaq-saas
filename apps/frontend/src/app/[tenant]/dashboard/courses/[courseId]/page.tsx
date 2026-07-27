"use client";

import { useState, useEffect } from "react";
import axios, { AxiosProgressEvent } from "axios";
import api from "@/lib/api";
import Link from "next/link";
import { createPortal } from "react-dom";

type UploadStatus = "IDLE" | "UPLOADING" | "SUCCESS" | "ERROR";

export default function CourseBuilderPage({ params }: { params: Promise<{ tenant: string, courseId: string }> }) {
  const [course, setCourse] = useState<any>(null);
  const [modules, setModules] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{message: string, type: "success" | "error"} | null>(null);
  const [activeUploads, setActiveUploads] = useState<{ [key: string]: { progress: number, status: UploadStatus, key?: string } }>({});
  const [confirmAction, setConfirmAction] = useState<{ title: string; message: string; actionText?: string; onConfirm: () => void } | null>(null);
  const [mounted, setMounted] = useState(false);
  
  useEffect(() => {
    setMounted(true);
    params.then((p) => {
      fetchCourse(p.courseId);
    });
  }, [params]);

  const fetchCourse = async (id: string) => {
    try {
      const res = await api.get(`/courses/${id}`);
      if (res.data.course) {
        setCourse(res.data.course);
        setModules(res.data.course.modules || []);
      }
    } catch (error) {
      console.error("Failed to fetch course", error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddModule = async () => {
    if (!course) return;
    try {
      const res = await api.post(`/courses/${course.id}/modules`, {
        title: "وحدة جديدة",
        order: modules.length
      });
      setModules([...modules, { ...res.data.module, lessons: [] }]);
    } catch (error) {
      console.error("Failed to create module", error);
    }
  };

  const handleAddLesson = async (moduleId: string) => {
    try {
      const res = await api.post(`/courses/modules/${moduleId}/lessons`, {
        title: "درس جديد",
        videoUrl: "", // Will be updated on upload
        order: 0
      });
      setModules(modules.map(mod => {
        if (mod.id === moduleId) {
          return { ...mod, lessons: [...(mod.lessons || []), res.data.lesson] };
        }
        return mod;
      }));
    } catch (error) {
      console.error("Failed to create lesson", error);
    }
  };

  const handleVideoUpload = async (moduleId: string, lessonId: string, file: File) => {
    if (!course) return;
    
    const uploadKey = `${moduleId}_${lessonId}`;
    setActiveUploads(prev => ({ ...prev, [uploadKey]: { progress: 0, status: "UPLOADING" } }));
    
    try {
      // 1. Get Presigned URL securely from S3/MinIO
      const presignRes = await api.post("/uploads/presigned-video-url", { 
        courseId: course.id, 
        fileName: file.name, 
        fileType: file.type || "video/mp4" 
      });
      
      const { uploadUrl, key } = presignRes.data;

      // 2. Real S3 Direct Upload via PUT with Progress Tracking
      await axios.put(uploadUrl, file, {
        headers: {
          "Content-Type": file.type || "video/mp4",
        },
        onUploadProgress: (progressEvent: AxiosProgressEvent) => {
          if (progressEvent.total) {
            const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            setActiveUploads(prev => ({ ...prev, [uploadKey]: { progress: percentCompleted, status: "UPLOADING" } }));
          }
        }
      });

      // 3. Save videoUrl (key) in DB!
      await api.put(`/courses/modules/lessons/${lessonId}`, { videoUrl: key });
      
      setActiveUploads(prev => ({ ...prev, [uploadKey]: { progress: 100, status: "SUCCESS", key } }));
      
      setModules(prevModules => prevModules.map(mod => {
        if (mod.id === moduleId) {
          return {
            ...mod,
            lessons: (mod.lessons || []).map((l: any) => l.id === lessonId ? { ...l, videoUrl: key } : l)
          };
        }
        return mod;
      }));
      
    } catch (error: any) {
      console.error("Upload failed", error);
      setActiveUploads(prev => ({ ...prev, [uploadKey]: { progress: 0, status: "ERROR" } }));
      alert(error.response?.data?.error || "حدث خطأ أثناء رفع ملف الفيديو. يرجى المحاولة مرة أخرى.");
    }
  };

  const handleDeleteVideo = async (moduleId: string, lessonId: string) => {
    setConfirmAction({
      title: "حذف الفيديو",
      message: "هل أنت متأكد من رغبتك في حذف هذا الفيديو من الدرس؟",
      actionText: "حذف الفيديو",
      onConfirm: async () => {
        const uploadKey = `${moduleId}_${lessonId}`;
        try {
          await api.put(`/courses/modules/lessons/${lessonId}`, { videoUrl: "" });
          
          setActiveUploads(prev => {
            const copy = { ...prev };
            delete copy[uploadKey];
            return copy;
          });

          setModules(prevModules => prevModules.map(mod => {
            if (mod.id === moduleId) {
              return {
                ...mod,
                lessons: mod.lessons.map((l: any) => l.id === lessonId ? { ...l, videoUrl: "" } : l)
              };
            }
            return mod;
          }));

          setToast({ message: "تم حذف الفيديو بنجاح", type: "success" });
        } catch {
          setToast({ message: "فشل حذف الفيديو", type: "error" });
        } finally {
          setConfirmAction(null);
        }
      }
    });
  };

  const handleSave = async () => {
    if (!course) return;
    setSaving(true);
    try {
      // 1. Save course title, price, and description
      await api.put(`/courses/${course.id}`, { 
        title: course.title,
        price: Number(course.price || 0),
        description: course.description || ""
      });

      // 2. Save modules and lessons
      for (const mod of modules) {
        await api.put(`/courses/modules/${mod.id}`, { title: mod.title });
        for (const lesson of (mod.lessons || [])) {
          await api.put(`/courses/modules/lessons/${lesson.id}`, { title: lesson.title });
        }
      }

      setToast({ message: "تم حفظ التغيرات بنجاح!", type: "success" });
      setTimeout(() => setToast(null), 3000);
    } catch (error) {
      console.error("Save failed", error);
      setToast({ message: "فشل في حفظ المحاضرة", type: "error" });
      setTimeout(() => setToast(null), 3000);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return (
    <div className="p-8 text-center text-slate-500 font-medium">جاري تحميل بيانات المحاضرة...</div>
  );

  return (
    <div className="space-y-10 pb-24">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-4xl font-black text-slate-800 tracking-tight">منشئ المحاضرات المتقدم</h1>
          <p className="text-lg text-slate-500 font-medium mt-2">قم ببناء وتخصيص المنهج التعليمي الخاص بك ورفع الفيديوهات بسهولة.</p>
        </div>
        <div className="flex gap-4 items-center">
          <Link
            href="/dashboard/courses"
            className="px-6 py-3 bg-white text-slate-600 rounded-xl font-bold border border-slate-200 shadow-sm hover:bg-slate-50 transition-all flex items-center gap-2"
          >
            <span>عودة للمحاضرات</span>
          </Link>
          <button 
            onClick={handleSave}
            disabled={saving}
            className="px-8 py-3 bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-xl font-bold shadow-lg shadow-indigo-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-indigo-300 transition-all disabled:opacity-50 flex items-center gap-2"
          >
            <span>{saving ? "جاري الحفظ..." : "حفظ التغييرات"}</span>
          </button>
        </div>
      </header>

      <div className="bg-white/40 backdrop-blur-2xl rounded-[2.5rem] p-8 md:p-12 border border-white shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
        
        {/* Course Details Section (Title, Price, Description) */}
        <div className="mb-12 grid grid-cols-1 md:grid-cols-3 gap-6 bg-slate-50/80 p-6 md:p-8 rounded-3xl border border-slate-200/60 shadow-inner">
          <div className="md:col-span-2 space-y-2">
            <label className="text-sm font-black text-slate-700 block ms-1">
              عنوان المحاضرة الأساسي
            </label>
            <input 
              type="text" 
              value={course?.title || ""}
              onChange={(e) => setCourse({ ...course, title: e.target.value })}
              placeholder="مثال: مراجعة الفيزياء للثانوية العامة"
              className="w-full text-xl font-black text-slate-900 bg-white border border-slate-200 rounded-2xl p-4 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all placeholder:text-slate-300"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-black text-slate-700 block ms-1">
              سعر المحاضرة للطلاب
            </label>
            <div className="relative">
              <input 
                type="number" 
                min="0"
                value={course?.price ?? 0}
                onChange={(e) => setCourse({ ...course, price: e.target.value })}
                placeholder="150"
                className="w-full text-xl font-black text-indigo-900 bg-white border border-slate-200 rounded-2xl p-4 pe-14 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
              />
              <span className="absolute left-4 top-1/2 -translate-y-1/2 font-black text-slate-400 text-sm">ج.م</span>
            </div>
          </div>

          <div className="md:col-span-3 space-y-2">
            <label className="text-sm font-black text-slate-700 block ms-1">
              وصف المحاضرة (اختياري)
            </label>
            <textarea 
              rows={2}
              value={course?.description || ""}
              onChange={(e) => setCourse({ ...course, description: e.target.value })}
              placeholder="اكتب تفاصيل ومحتوى هذه المحاضرة ليطلع عليها الطلاب قبل الشراء..."
              className="w-full text-base font-bold text-slate-800 bg-white border border-slate-200 rounded-2xl p-4 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all placeholder:text-slate-300"
            />
          </div>
        </div>

        {/* Modules List */}
        <div className="space-y-8">
          {modules.map((mod, index) => (
            <div key={mod.id} className="bg-white/80 rounded-3xl p-6 md:p-8 border border-slate-100 shadow-sm relative group">
              
              <div className="flex items-center gap-4 mb-8">
                <span className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 font-black flex items-center justify-center shrink-0">{index + 1}</span>
                <input 
                  type="text" 
                  value={mod.title}
                  onChange={(e) => {
                    const newModules = [...modules];
                    newModules[index].title = e.target.value;
                    setModules(newModules);
                  }}
                  className="text-2xl font-black text-slate-800 bg-transparent border-none focus:outline-none focus:ring-2 focus:ring-indigo-100 rounded-lg px-2 w-full max-w-sm"
                />
              </div>

              {/* Lessons List inside Module */}
              <div className="space-y-4 ms-0 md:ms-14">
                {(mod.lessons || []).map((lesson: any, lIndex: number) => {
                  const uploadState = activeUploads[`${mod.id}_${lesson.id}`];
                  
                  return (
                    <div key={lesson.id} className="bg-slate-50 rounded-2xl p-4 border border-slate-200/60 flex flex-col xl:flex-row xl:items-center justify-between gap-6 hover:shadow-md transition-all">
                      <div className="flex items-center gap-4 flex-1">
                        <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-500 font-bold flex items-center justify-center text-sm">{lIndex + 1}</div>
                        <input 
                          type="text" 
                          value={lesson.title}
                          onChange={(e) => {
                            const newModules = [...modules];
                            newModules[index].lessons[lIndex].title = e.target.value;
                            setModules(newModules);
                          }}
                          className="font-bold text-slate-700 bg-transparent border-none focus:outline-none w-full max-w-xs"
                        />
                      </div>
                      
                      {/* Heavy Video Uploader UI Component */}
                      <div className="flex-1 max-w-md w-full">
                        {uploadState?.status === "SUCCESS" || (lesson.videoUrl && uploadState?.status !== "UPLOADING") ? (
                           <div className="flex items-center justify-between gap-3 bg-emerald-50/80 text-emerald-800 px-4 py-3 rounded-xl border border-emerald-200 shadow-sm w-full">
                             <div className="flex items-center gap-3 min-w-0 flex-1">
                               <div className="w-8 h-8 bg-emerald-500 text-white rounded-full flex items-center justify-center shrink-0 shadow-sm">
                                 <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"></path></svg>
                               </div>
                               <div className="min-w-0">
                                 <p className="text-xs font-black text-emerald-950">تم رفع الفيديو بنجاح</p>
                                 <p className="text-[11px] font-medium text-emerald-700/80 truncate max-w-[150px]" dir="ltr">{uploadState?.key || lesson.videoUrl}</p>
                               </div>
                             </div>

                             <div className="flex items-center gap-2 shrink-0">
                               <label className="px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-600 hover:text-white text-indigo-700 rounded-lg text-xs font-bold transition-all cursor-pointer border border-indigo-200 flex items-center gap-1 shadow-sm">
                                 <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                                 <span>تغيير</span>
                                 <input 
                                   type="file" 
                                   accept="video/mp4,video/webm" 
                                   className="hidden" 
                                   onChange={(e) => {
                                     if (e.target.files?.[0]) handleVideoUpload(mod.id, lesson.id, e.target.files[0]);
                                   }}
                                 />
                               </label>

                               <button 
                                 type="button"
                                 onClick={() => handleDeleteVideo(mod.id, lesson.id)}
                                 className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-700 rounded-lg text-xs font-bold transition-all border border-rose-200 flex items-center gap-1 shadow-sm"
                                 title="حذف الفيديو"
                               >
                                 <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                 <span>حذف</span>
                               </button>
                             </div>
                           </div>
                        ) : uploadState?.status === "UPLOADING" ? (
                           <div className="bg-indigo-50 px-4 py-3 rounded-xl border border-indigo-100 flex flex-col gap-2">
                             <div className="flex justify-between text-xs font-bold text-indigo-700">
                               <span>جاري الرفع...</span>
                               <span>{uploadState.progress}%</span>
                             </div>
                             <div className="w-full bg-indigo-200 rounded-full h-2">
                               <div className="bg-indigo-600 h-2 rounded-full transition-all duration-300" style={{ width: `${uploadState.progress}%` }}></div>
                             </div>
                           </div>
                        ) : (
                           <label className="flex items-center justify-center gap-3 w-full border-2 border-dashed border-indigo-200 bg-white hover:bg-indigo-50 hover:border-indigo-300 transition-colors rounded-xl px-4 py-3 cursor-pointer group/upload">
                             <svg className="w-5 h-5 text-indigo-400 group-hover/upload:text-indigo-600 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"></path></svg>
                             <span className="text-sm font-bold text-indigo-600">رفع ملف فيديو (MP4)</span>
                             <input 
                               type="file" 
                               accept="video/mp4,video/webm" 
                               className="hidden" 
                               onChange={(e) => {
                                 if (e.target.files?.[0]) handleVideoUpload(mod.id, lesson.id, e.target.files[0]);
                               }}
                             />
                           </label>
                        )}
                      </div>
                    </div>
                  );
                })}
                
                <button 
                  onClick={() => handleAddLesson(mod.id)}
                  className="flex items-center gap-2 text-indigo-600 font-bold hover:text-indigo-700 bg-indigo-50/50 hover:bg-indigo-50 px-5 py-3 rounded-xl transition-colors border border-dashed border-indigo-200"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4"></path></svg>
                  إضافة درس جديد
                </button>
              </div>
            </div>
          ))}
        </div>

        <button 
          onClick={handleAddModule}
          className="w-full mt-8 py-5 border-2 border-dashed border-slate-300 rounded-3xl text-slate-500 font-black hover:border-indigo-300 hover:text-indigo-600 hover:bg-indigo-50/50 transition-all flex items-center justify-center gap-3 text-lg group/add"
        >
          <div className="w-8 h-8 rounded-full bg-slate-100 group-hover/add:bg-indigo-100 flex items-center justify-center transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M12 4v16m8-8H4"></path></svg>
          </div>
          إضافة وحدة تعليمية جديدة
        </button>

      </div>
      
      {/* Toast Notification (Center Positioned & High Z-Index) */}
      {toast && (
        <div className={`fixed bottom-8 left-1/2 -translate-x-1/2 z-[99999] px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-4 transition-all animate-bounce ${toast.type === "success" ? "bg-emerald-600 text-white" : "bg-rose-600 text-white"}`}>
          <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-white shrink-0">
            {toast.type === "success" ? (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"></path></svg>
            ) : (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M6 18L18 6M6 6l12 12"></path></svg>
            )}
          </div>
          <span className="font-black text-base">{toast.message}</span>
        </div>
      )}

      {/* Confirmation Dialog Overlay */}
      {confirmAction && mounted && createPortal(
        <div className="fixed inset-0 z-[99999] bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-[2rem] p-8 max-w-sm w-full shadow-2xl border border-slate-100 text-center space-y-6">
            <div className="w-16 h-16 rounded-2xl bg-rose-50 text-rose-600 border border-rose-200 mx-auto flex items-center justify-center shadow-sm">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
            </div>

            <div>
              <h3 className="text-xl font-black text-slate-900">{confirmAction.title}</h3>
              <p className="text-xs font-medium text-slate-500 mt-2 leading-relaxed">{confirmAction.message}</p>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setConfirmAction(null)}
                className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold rounded-xl text-xs transition-colors"
              >
                إلغاء
              </button>
              <button
                onClick={confirmAction.onConfirm}
                className="flex-1 py-3 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl text-xs transition-all shadow-md shadow-rose-600/20"
              >
                {confirmAction.actionText || "تأكيد"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
