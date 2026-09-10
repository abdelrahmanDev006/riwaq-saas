"use client";

import { useState, useEffect, useRef } from "react";
import { useParams } from "next/navigation";
import api from "@/lib/api";
import { resolveStorageUrl } from "@/lib/storage";
import Link from "next/link";
import { createPortal } from "react-dom";
import LessonAttachments from "./LessonAttachments";
import LessonCommentsModal from "./LessonCommentsModal";
import QuizBuilderModal from "./QuizBuilderModal";
import CourseEngagementAnalytics from "./CourseEngagementAnalytics";
import { uploadVideoMultipart } from "@/lib/multipartUpload";
import { extractYouTubeVideoId } from "@/components/SecureVideoPlayer";
import {
  FileQuestion,
  MessageSquare,
  ChevronLeft,
  UploadCloud,
  CheckCircle2,
  RefreshCw,
  Trash2,
  PlayCircle,
  Plus,
  Layers,
  Link2,
  Image as ImageIcon,
  Camera,
  Sparkles,
  BarChart3,
} from "lucide-react";

function YouTubeIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
    </svg>
  );
}

type UploadStatus = "IDLE" | "UPLOADING" | "SUCCESS" | "ERROR";

export default function CourseBuilderPage() {
  const params = useParams();
  const [course, setCourse] = useState<any>(null);
  const [modules, setModules] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{message: string, type: "success" | "error"} | null>(null);
  const [activeUploads, setActiveUploads] = useState<{ [key: string]: { progress: number, status: UploadStatus, key?: string } }>({});
  const [confirmAction, setConfirmAction] = useState<{ title: string; message: string; actionText?: string; onConfirm: () => void } | null>(null);
  const [activeCommentsLesson, setActiveCommentsLesson] = useState<{ id: string, title: string } | null>(null);
  const [activeQuizLesson, setActiveQuizLesson] = useState<{ id: string, title: string } | null>(null);
  const [youTubeModalLesson, setYouTubeModalLesson] = useState<{ moduleId: string; lessonId: string; currentUrl?: string; lessonTitle: string } | null>(null);
  const [youTubeInputUrl, setYouTubeInputUrl] = useState("");
  const [mounted, setMounted] = useState(false);
  const [uploadingThumbnail, setUploadingThumbnail] = useState(false);
  const [thumbnailPreview, setThumbnailPreview] = useState<string | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  useEffect(() => () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
  }, []);
  const thumbnailInputRef = useRef<HTMLInputElement | null>(null);
  const [activeTab, setActiveTab] = useState<"CONTENT" | "ANALYTICS">("CONTENT");
  
  useEffect(() => {
    setMounted(true);
    const courseId = typeof params.courseId === "string" ? params.courseId : "";
    if (courseId) {
      fetchCourse(courseId);
    } else {
      setLoading(false);
    }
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
    
    const ext = file.name.split(".").pop()?.toLowerCase();
    const fileType = file.type || (ext === "webm" ? "video/webm" : "video/mp4");

    try {
      // S3 Resumable Parallel Multipart Uploader
      const { key } = await uploadVideoMultipart({
        courseId: course.id,
        file,
        fileType,
        onProgress: ({ percent }) => {
          setActiveUploads(prev => ({
            ...prev,
            [uploadKey]: { progress: percent, status: "UPLOADING" },
          }));
        },
      });

      // Save videoUrl (key) in DB!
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
      alert(error.response?.data?.error || error.message || "حدث خطأ أثناء رفع ملف الفيديو. يرجى المحاولة مرة أخرى.");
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

  const handleSaveYouTubeUrl = async (moduleId: string, lessonId: string, url: string) => {
    const trimmed = url.trim();
    if (!trimmed) return;
    const ytid = extractYouTubeVideoId(trimmed);
    if (!ytid) {
      alert("الرابط الذي أدخلته غير صالح. يرجى التأكد من إدخال رابط يوتيوب صحيح.");
      return;
    }

    try {
      await api.put(`/courses/modules/lessons/${lessonId}`, { videoUrl: trimmed });
      setModules(prevModules => prevModules.map(mod => {
        if (mod.id === moduleId) {
          return {
            ...mod,
            lessons: (mod.lessons || []).map((l: any) => l.id === lessonId ? { ...l, videoUrl: trimmed } : l)
          };
        }
        return mod;
      }));
      setToast({ message: "تم حفظ وتفعيل فيديو اليوتيوب المحمي بنجاح", type: "success" });
      setYouTubeModalLesson(null);
      setYouTubeInputUrl("");
    } catch (error: any) {
      if (error.response?.data?.code === "PLAN_UPGRADE_REQUIRED") {
        setConfirmAction({
          title: "ترقية الباقة مطلوبة",
          message: error.response?.data?.error || "ميزة تضمين ورفع فيديوهات اليوتيوب متاحة حصرياً لمشتركي الباقة الاحترافية (PRO). هل ترغب في ترقية باقتك الآن؟",
          actionText: "ترقية إلى باقة PRO الآن",
          onConfirm: () => {
            window.location.href = "/dashboard/subscription";
          }
        });
      } else {
        alert(error.response?.data?.error || "تعذر حفظ رابط اليوتيوب.");
      }
    }
  };

  const handleDeleteModule = (moduleId: string) => {
    setConfirmAction({
      title: "حذف الوحدة التعليمية",
      message: "هل أنت متأكد من رغبتك في حذف هذه الوحدة وجميع الدروس التابعة لها؟",
      actionText: "حذف الوحدة",
      onConfirm: async () => {
        try {
          await api.delete(`/courses/modules/${moduleId}`).catch(() => {});
          setModules(prev => prev.filter(m => m.id !== moduleId));
          setToast({ message: "تم حذف الوحدة التعليمية بنجاح", type: "success" });
        } catch {
          setToast({ message: "فشل حذف الوحدة التعليمية", type: "error" });
        } finally {
          setConfirmAction(null);
        }
      }
    });
  };

  const handleDeleteLesson = (moduleId: string, lessonId: string) => {
    setConfirmAction({
      title: "حذف الدرس",
      message: "هل أنت متأكد من رغبتك في حذف هذا الدرس نهائياً من الوحدة التعليمية؟",
      actionText: "حذف الدرس",
      onConfirm: async () => {
        try {
          await api.delete(`/courses/modules/lessons/${lessonId}`).catch(() => {});
          setModules(prev => prev.map(m => {
            if (m.id === moduleId) {
              return {
                ...m,
                lessons: (m.lessons || []).filter((l: any) => l.id !== lessonId)
              };
            }
            return m;
          }));
          setToast({ message: "تم حذف الدرس بنجاح", type: "success" });
        } catch {
          setToast({ message: "فشل حذف الدرس", type: "error" });
        } finally {
          setConfirmAction(null);
        }
      }
    });
  };

  const handleThumbnailUpload = async (file: File) => {
    if (!course) return;

    if (!file.type.startsWith("image/")) {
      alert("يرجى اختيار ملف صورة صالح (JPG, PNG, WebP).");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert("حجم الصورة كبير جداً. الحد الأقصى المسموح به هو 5 ميجابايت.");
      return;
    }

    setUploadingThumbnail(true);
    try {
      const presignRes = await api.post("/uploads/presigned-thumbnail-url", {
        fileName: file.name,
        fileType: file.type,
        fileSize: file.size,
      });

      const { uploadUrl, key } = presignRes.data;

      const putRes = await fetch(uploadUrl, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": file.type },
      });

      if (!putRes.ok) {
        throw new Error(`فشل رفع الصورة (${putRes.status})`);
      }

      setCourse((prev: any) => ({ ...prev, thumbnailUrl: key }));
            if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = URL.createObjectURL(file);
      setThumbnailPreview(previewUrlRef.current);

      // Auto save thumbnail to DB
      await api.put(`/courses/${course.id}`, { thumbnailUrl: key });
      setToast({ message: "تم رفع وتعيين صورة غلاف المحاضرة بنجاح!", type: "success" });
      setTimeout(() => setToast(null), 3000);
    } catch (err: any) {
      console.error("Thumbnail upload failed", err);
      alert(err.response?.data?.error || err.message || "فشل رفع صورة غلاف المحاضرة.");
    } finally {
      setUploadingThumbnail(false);
      if (thumbnailInputRef.current) thumbnailInputRef.current.value = "";
    }
  };

  const handleRemoveThumbnail = async () => {
    if (!course) return;
    try {
      setCourse((prev: any) => ({ ...prev, thumbnailUrl: "" }));
      setThumbnailPreview(null);
      await api.put(`/courses/${course.id}`, { thumbnailUrl: "" });
      setToast({ message: "تمت إزالة صورة غلاف المحاضرة بنجاح", type: "success" });
      setTimeout(() => setToast(null), 3000);
    } catch (err) {
      console.error("Failed to remove thumbnail", err);
      setToast({ message: "فشل إزالة صورة الغلاف", type: "error" });
    } finally {
      if (thumbnailInputRef.current) thumbnailInputRef.current.value = "";
    }
  };

  const handleSave = async () => {
    if (!course) return;
    setSaving(true);
    try {
      // 1. Save course title, price, description, and thumbnailUrl
      await api.put(`/courses/${course.id}`, { 
        title: course.title,
        price: Number(course.price || 0),
        description: course.description || "",
        thumbnailUrl: course.thumbnailUrl || null
      });

      // 2. Save modules and lessons
      for (const mod of modules) {
        await api.put(`/courses/modules/${mod.id}`, { title: mod.title });
        for (const lesson of (mod.lessons || [])) {
          await api.put(`/courses/modules/lessons/${lesson.id}`, { 
            title: lesson.title,
            description: lesson.description || "",
            isFreePreview: !!lesson.isFreePreview,
          });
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
    <div className="p-8 text-center text-muted font-medium">جاري تحميل بيانات المحاضرة...</div>
  );

  return (
    <div className="space-y-10 pb-24">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-4xl font-black text-foreground tracking-tight">منشئ المحاضرات المتقدم</h1>
          <p className="text-lg text-muted font-medium mt-2">قم ببناء وتخصيص المنهج التعليمي الخاص بك ورفع الفيديوهات بسهولة.</p>
        </div>
        <div className="flex gap-4 items-center">
          <Link
            href="/dashboard/courses"
            className="px-6 py-3 bg-surface text-muted rounded-xl font-bold border border-border-ui shadow-sm hover:bg-background transition-all flex items-center gap-2 glass-panel"
          >
            <span>عودة للمحاضرات</span>
          </Link>
          <button 
            onClick={handleSave}
            disabled={saving}
            className="px-8 py-3 gradient-primary text-white rounded-xl font-bold shadow-lg shadow-primary-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-primary-300 transition-all disabled:opacity-50 flex items-center gap-2"
          >
            <span>{saving ? "جاري الحفظ..." : "حفظ التغييرات"}</span>
          </button>
        </div>
      </header>

      {/* Tab Switcher: Content vs Analytics */}
      <div className="flex items-center gap-2 p-1.5 bg-surface rounded-2xl border border-border-ui w-fit shadow-xs">
        <button
          type="button"
          onClick={() => setActiveTab("CONTENT")}
          className={`px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
            activeTab === "CONTENT"
              ? "bg-primary-600 text-white shadow-md"
              : "text-muted hover:text-foreground hover:bg-surface-hover"
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>محتوى الكورس والدروس</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("ANALYTICS")}
          className={`px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
            activeTab === "ANALYTICS"
              ? "bg-primary-600 text-white shadow-md"
              : "text-muted hover:text-foreground hover:bg-surface-hover"
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>إحصائيات المشاهدة والطلاب</span>
          <span className={`px-2 py-0.5 text-[10px] rounded-full font-black ${
            activeTab === "ANALYTICS" ? "bg-amber-400 text-amber-950" : "bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30"
          }`}>
            PRO
          </span>
        </button>
      </div>

      {activeTab === "ANALYTICS" ? (
        <CourseEngagementAnalytics courseId={course?.id || (typeof params.courseId === "string" ? params.courseId : "")} />
      ) : (
        <div className="bg-surface backdrop-blur-2xl rounded-[2.5rem] p-8 md:p-12 border border-white shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
        
        {/* Course Details Section (Title, Price, Description, Cover Image) */}
        <div className="mb-12 bg-background p-6 md:p-8 rounded-[2.5rem] border border-border-ui shadow-inner space-y-6">
          <div className="flex items-center justify-between border-b border-border-ui pb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-primary-500/10 border border-primary-500/20 text-primary-600 flex items-center justify-center">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-black text-foreground">بيانات وغلاف المحاضرة</h3>
                <p className="text-xs text-muted font-medium">هذه المعلومات وصورة الغلاف ستظهر للطلاب في الصفحة الرئيسية ومعاينة الكورس.</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left Column: Title, Price, Description */}
            <div className="lg:col-span-2 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2 space-y-2">
                  <label className="text-xs font-black text-muted block ms-1">
                    عنوان المحاضرة الأساسي *
                  </label>
                  <input 
                    type="text" 
                    value={course?.title || ""}
                    onChange={(e) => setCourse({ ...course, title: e.target.value })}
                    placeholder="مثال: مراجعة الفيزياء للثانوية العامة"
                    className="w-full text-lg font-black text-foreground bg-surface border border-border-ui rounded-2xl p-3.5 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all placeholder:text-muted/40 glass-panel"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-black text-muted block ms-1">
                    سعر المحاضرة للطلاب
                  </label>
                  <div className="relative">
                    <input 
                      type="number" 
                      min="0"
                      value={course?.price ?? 0}
                      onChange={(e) => setCourse({ ...course, price: e.target.value })}
                      placeholder="150"
                      className="w-full text-lg font-black text-primary-900 dark:text-primary-400 bg-surface border border-border-ui rounded-2xl p-3.5 pe-12 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all glass-panel"
                    />
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 font-black text-muted text-xs">ج.م</span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-black text-muted block ms-1">
                  وصف المحاضرة (اختياري)
                </label>
                <textarea 
                  rows={3}
                  value={course?.description || ""}
                  onChange={(e) => setCourse({ ...course, description: e.target.value })}
                  placeholder="اكتب تفاصيل ومحتوى هذه المحاضرة ليطلع عليها الطلاب قبل الشراء..."
                  className="w-full text-sm font-bold text-foreground bg-surface border border-border-ui rounded-2xl p-3.5 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all placeholder:text-muted/40 glass-panel"
                />
              </div>
            </div>

            {/* Right Column: Course Cover Image / Thumbnail */}
            <div className="space-y-2 flex flex-col">
              <label className="text-xs font-black text-muted block ms-1 flex items-center justify-between">
                <span>صورة غلاف المحاضرة</span>
                <span className="text-[10px] text-muted font-normal">JPG, PNG, WebP (بحد أقصى 5MB)</span>
              </label>
              
              <div className="flex-1 bg-surface border border-border-ui rounded-2xl p-4 flex flex-col items-center justify-center relative overflow-hidden group/thumb min-h-[160px]">
                {course?.thumbnailUrl ? (
                  <div className="relative w-full h-full min-h-[140px] rounded-xl overflow-hidden border border-border-ui/60 bg-black/5">
                    <img 
                      src={thumbnailPreview || resolveStorageUrl(course.thumbnailUrl) || ""} 
                      alt={course.title}
                      className="w-full h-full object-cover rounded-xl"
                    />
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover/thumb:opacity-100 transition-opacity flex items-center justify-center gap-2 backdrop-blur-xs">
                      <button
                        type="button"
                        onClick={() => thumbnailInputRef.current?.click()}
                        disabled={uploadingThumbnail}
                        className="px-3 py-1.5 bg-white/90 hover:bg-white text-slate-900 rounded-xl text-xs font-black shadow-md flex items-center gap-1.5 transition-all cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>تغيير الصورة</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleRemoveThumbnail}
                        disabled={uploadingThumbnail}
                        className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-black shadow-md flex items-center gap-1.5 transition-all cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>إزالة</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div 
                    onClick={() => !uploadingThumbnail && thumbnailInputRef.current?.click()}
                    className="w-full h-full min-h-[140px] border-2 border-dashed border-border-ui hover:border-primary-500/50 rounded-xl p-4 flex flex-col items-center justify-center text-center cursor-pointer transition-all hover:bg-primary-50/20"
                  >
                    {uploadingThumbnail ? (
                      <div className="flex flex-col items-center gap-2">
                        <div className="w-6 h-6 border-2 border-primary-500/30 border-t-primary-600 rounded-full animate-spin"></div>
                        <span className="text-xs font-bold text-primary-600">جاري رفع صورة الغلاف...</span>
                      </div>
                    ) : (
                      <>
                        <div className="w-10 h-10 rounded-full bg-primary-500/10 text-primary-600 flex items-center justify-center mb-2">
                          <ImageIcon className="w-5 h-5" />
                        </div>
                        <span className="text-xs font-black text-foreground mb-0.5">اضغط لرفع صورة غلاف المحاضرة</span>
                        <span className="text-[10px] font-bold text-muted">تظهر للطلاب في كارت الكورس والصفحة الرئيسية</span>
                      </>
                    )}
                  </div>
                )}

                <input 
                  ref={thumbnailInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleThumbnailUpload(file);
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Modules List */}
        <div className="space-y-10">
          {modules.map((mod, index) => (
            <div key={mod.id} className="bg-surface/90 rounded-[2.5rem] p-6 md:p-8 border border-border-ui shadow-sm relative group glass-panel space-y-6">
              
              {/* Module Header Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-border-ui/70">
                <div className="flex items-center gap-3.5 flex-1 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-primary-500/10 border border-primary-500/20 text-primary-600 dark:text-primary-400 font-black flex items-center justify-center text-sm shrink-0 shadow-xs">
                    {index + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <input 
                      type="text" 
                      value={mod.title}
                      onChange={(e) => {
                        const newModules = [...modules];
                        newModules[index].title = e.target.value;
                        setModules(newModules);
                      }}
                      className="text-xl md:text-2xl font-black text-foreground bg-transparent border-none focus:outline-none focus:ring-2 focus:ring-primary-500/20 rounded-xl px-2 py-1 w-full"
                      placeholder="عنوان الوحدة / الفصل التعليمي"
                    />
                    <p className="text-xs font-bold text-muted ps-2 flex items-center gap-1.5 mt-0.5">
                      <Layers className="w-3.5 h-3.5" />
                      <span>{mod.lessons?.length || 0} دروس في هذه الوحدة</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                  <button
                    type="button"
                    onClick={() => handleAddLesson(mod.id)}
                    className="px-3.5 py-2 bg-primary-50 hover:bg-primary-600 text-primary-700 hover:text-white rounded-xl text-xs font-black transition-all border border-primary-200 shadow-xs flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة درس</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteModule(mod.id)}
                    className="p-2 text-muted hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-xl transition-colors border border-transparent hover:border-rose-500/20"
                    title="حذف الوحدة"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Lessons List inside Module */}
              <div className="space-y-6">
                {(mod.lessons || []).map((lesson: any, lIndex: number) => {
                  const uploadState = activeUploads[`${mod.id}_${lesson.id}`];
                  
                  return (
                    <div key={lesson.id} className="bg-background/90 rounded-[2rem] p-5 md:p-6 border border-border-ui space-y-5 hover:shadow-lg hover:border-primary-500/30 transition-all glass-card">
                      {/* Top Row: Lesson Number Badge, Title, Free Preview Switch, Delete Lesson */}
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5">
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <span className="px-3 py-1.5 rounded-xl gradient-primary text-white font-black text-xs shadow-xs flex items-center gap-1.5 shrink-0">
                            <PlayCircle className="w-3.5 h-3.5" />
                            <span>الدرس {lIndex + 1}</span>
                          </span>
                          <input 
                            type="text" 
                            value={lesson.title}
                            onChange={(e) => {
                              const newModules = [...modules];
                              newModules[index].lessons[lIndex].title = e.target.value;
                              setModules(newModules);
                            }}
                            className="font-black text-foreground bg-surface border border-border-ui rounded-xl px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 w-full shadow-inner"
                            placeholder="عنوان الدرس..."
                          />
                        </div>

                        <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                          <label className="flex items-center gap-2 cursor-pointer bg-surface hover:bg-surface-hover px-3.5 py-2 rounded-xl border border-border-ui text-xs font-black text-foreground transition-all shadow-xs select-none">
                            <input
                              type="checkbox"
                              checked={!!lesson.isFreePreview}
                              onChange={(e) => {
                                const newModules = [...modules];
                                newModules[index].lessons[lIndex].isFreePreview = e.target.checked;
                                setModules(newModules);
                              }}
                              className="w-4 h-4 rounded text-success-600 focus:ring-success-500 cursor-pointer accent-success-600"
                            />
                            <span className={lesson.isFreePreview ? "text-success-600 dark:text-success-400 font-black" : "text-muted"}>
                              معاينة مجانية قبل الاشتراك
                            </span>
                          </label>

                          <button
                            type="button"
                            onClick={() => handleDeleteLesson(mod.id, lesson.id)}
                            className="p-2 text-muted hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-xl transition-colors border border-transparent hover:border-rose-500/20"
                            title="حذف الدرس"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Middle Row: Description */}
                      <div>
                        <textarea
                          value={lesson.description || ""}
                          onChange={(e) => {
                            const newModules = [...modules];
                            newModules[index].lessons[lIndex].description = e.target.value;
                            setModules(newModules);
                          }}
                          rows={2}
                          className="w-full text-xs font-medium text-foreground bg-surface border border-border-ui rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 placeholder:text-muted shadow-xs transition-all"
                          placeholder="وصف الدرس وملاحظات إضافية للطلاب (اختياري)..."
                        />
                      </div>

                      {/* Main Studio Grid: Video Studio & Assessment/Interactivity */}
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {/* Video Studio Box */}
                        <div className="flex flex-col justify-between">
                          {uploadState?.status === "SUCCESS" || (lesson.videoUrl && uploadState?.status !== "UPLOADING") ? (
                            (() => {
                              const ytid = extractYouTubeVideoId(uploadState?.key || lesson.videoUrl);
                              if (ytid) {
                                return (
                                  <div className="p-4 bg-red-500/5 border border-red-500/20 rounded-2xl flex flex-col justify-between gap-3 h-full shadow-xs">
                                    <div className="flex items-center gap-3 min-w-0">
                                      <div className="w-12 h-10 rounded-xl bg-red-600 text-white flex items-center justify-center shrink-0 shadow-sm relative overflow-hidden">
                                        <YouTubeIcon className="w-6 h-6" />
                                      </div>
                                      <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-2">
                                          <span className="text-xs font-black text-red-700 dark:text-red-300">فيديو يوتيوب</span>
                                          <span className="text-[10px] font-black bg-red-500/20 text-red-700 dark:text-red-300 px-2 py-0.5 rounded-full">محمي بدرع رِواق ️</span>
                                        </div>
                                        <p className="text-[11px] text-muted font-medium truncate max-w-[240px] mt-0.5" dir="ltr">{lesson.videoUrl}</p>
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-2 pt-2 border-t border-red-500/10">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setYouTubeModalLesson({ moduleId: mod.id, lessonId: lesson.id, currentUrl: lesson.videoUrl, lessonTitle: lesson.title });
                                          setYouTubeInputUrl(lesson.videoUrl || "");
                                        }}
                                        className="flex-1 py-2 bg-surface hover:bg-surface-hover text-foreground rounded-xl text-xs font-bold transition-all border border-border-ui flex items-center justify-center gap-1.5 cursor-pointer shadow-xs active:scale-98"
                                      >
                                        <RefreshCw className="w-3.5 h-3.5 text-primary-500" />
                                        <span>تغيير الرابط</span>
                                      </button>

                                      <button 
                                        type="button"
                                        onClick={() => handleDeleteVideo(mod.id, lesson.id)}
                                        className="px-3 py-2 bg-rose-500/10 hover:bg-rose-600 hover:text-white text-rose-600 dark:text-rose-400 rounded-xl text-xs font-bold transition-all border border-rose-500/20 flex items-center gap-1.5 shadow-xs"
                                        title="حذف الفيديو"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                        <span>حذف</span>
                                      </button>
                                    </div>
                                  </div>
                                );
                              }

                              return (
                                <div className="p-4 bg-emerald-500/5 border border-emerald-500/20 rounded-2xl flex flex-col justify-between gap-3 h-full shadow-xs">
                                  <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-10 h-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                                      <CheckCircle2 className="w-5 h-5" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                      <div className="flex items-center gap-2">
                                        <span className="text-xs font-black text-emerald-700 dark:text-emerald-300">تم رفع الفيديو بنجاح</span>
                                        <span className="text-[10px] font-black bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full">سيرفر مباشر</span>
                                      </div>
                                      <p className="text-[11px] text-muted font-medium truncate max-w-[240px] mt-0.5" dir="ltr">{uploadState?.key || lesson.videoUrl}</p>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2 pt-2 border-t border-emerald-500/10">
                                    <label className="flex-1 py-2 bg-surface hover:bg-surface-hover text-foreground rounded-xl text-xs font-bold transition-all border border-border-ui flex items-center justify-center gap-1.5 cursor-pointer shadow-xs active:scale-98">
                                      <RefreshCw className="w-3.5 h-3.5 text-primary-500" />
                                      <span>تغيير الفيديو</span>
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
                                      className="px-3 py-2 bg-rose-500/10 hover:bg-rose-600 hover:text-white text-rose-600 dark:text-rose-400 rounded-xl text-xs font-bold transition-all border border-rose-500/20 flex items-center gap-1.5 shadow-xs"
                                      title="حذف الفيديو"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span>حذف</span>
                                    </button>
                                  </div>
                                </div>
                              );
                            })()
                          ) : uploadState?.status === "UPLOADING" ? (
                            <div className="p-5 bg-primary-50/50 dark:bg-primary-950/20 border border-primary-200 dark:border-primary-800/40 rounded-2xl space-y-3 h-full flex flex-col justify-center shadow-xs">
                              <div className="flex items-center justify-between text-xs font-bold text-primary-700 dark:text-primary-300">
                                <div className="flex items-center gap-2">
                                  <div className="w-4 h-4 border-2 border-primary-600 border-t-transparent rounded-full animate-spin"></div>
                                  <span>جاري رفع الفيديو عبر الأجزاء المتوازية...</span>
                                </div>
                                <span className="font-mono font-black text-sm">{uploadState.progress}%</span>
                              </div>
                              <div className="w-full bg-primary-100 dark:bg-primary-900/40 rounded-full h-2.5 overflow-hidden p-0.5">
                                <div className="bg-gradient-to-r from-primary-600 to-indigo-600 h-full rounded-full transition-all duration-300 shadow-sm" style={{ width: `${uploadState.progress}%` }}></div>
                              </div>
                            </div>
                          ) : (
                            <div className="p-3 border-2 border-dashed border-border-ui hover:border-primary-400/60 bg-surface/50 rounded-2xl flex flex-col sm:flex-row gap-2.5 h-full min-h-[110px] items-center justify-center">
                              {/* Direct File Upload Option */}
                              <label className="flex-1 w-full flex flex-col items-center justify-center p-3 bg-surface hover:bg-surface-hover rounded-xl cursor-pointer transition-all border border-border-ui/60 text-center group/file shadow-xs active:scale-98">
                                <div className="w-8 h-8 rounded-xl bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400 flex items-center justify-center group-hover/file:scale-110 transition-transform mb-1.5">
                                  <UploadCloud className="w-4 h-4" />
                                </div>
                                <span className="text-xs font-black text-foreground">رفع ملف من الجهاز</span>
                                <span className="text-[10px] text-muted font-medium mt-0.5">MP4 / WebM</span>
                                <input 
                                  type="file" 
                                  accept="video/mp4,video/webm" 
                                  className="hidden" 
                                  onChange={(e) => {
                                    if (e.target.files?.[0]) handleVideoUpload(mod.id, lesson.id, e.target.files[0]);
                                  }}
                                />
                              </label>

                              {/* YouTube Protected Link Option (PRO Plan) */}
                              <button
                                type="button"
                                onClick={() => {
                                  setYouTubeModalLesson({ moduleId: mod.id, lessonId: lesson.id, currentUrl: lesson.videoUrl, lessonTitle: lesson.title });
                                  setYouTubeInputUrl(lesson.videoUrl || "");
                                }}
                                className="relative flex-1 w-full flex flex-col items-center justify-center p-3 bg-surface hover:bg-red-500/5 rounded-xl cursor-pointer transition-all border border-border-ui/60 hover:border-red-500/30 text-center group/yt shadow-xs active:scale-98"
                              >
                                <span className="absolute top-2 left-2 text-[9px] font-black bg-gradient-to-r from-red-600 to-amber-600 text-white px-1.5 py-0.5 rounded-md shadow-xs">
                                  PRO
                                </span>
                                <div className="w-8 h-8 rounded-xl bg-red-100 dark:bg-red-950/40 text-red-600 dark:text-red-400 flex items-center justify-center group-hover/yt:scale-110 transition-transform mb-1.5">
                                  <YouTubeIcon className="w-4 h-4" />
                                </div>
                                <span className="text-xs font-black text-foreground">رابط يوتيوب (محمي)</span>
                                <span className="text-[10px] text-muted font-medium mt-0.5">درع حظر الروابط ️</span>
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Assessment & Comments Action Hub */}
                        <div className="space-y-2.5 flex flex-col justify-between">
                          <button 
                            type="button"
                            onClick={() => setActiveQuizLesson({ id: lesson.id, title: lesson.title })}
                            className="w-full p-3 bg-surface hover:bg-surface-hover border border-border-ui hover:border-primary-400 rounded-2xl text-start transition-all shadow-xs flex items-center justify-between group/quiz"
                            title="بناء كويز / اختبار MCQ"
                          >
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-xl gradient-primary text-white flex items-center justify-center shrink-0 shadow-sm group-hover/quiz:scale-105 transition-transform">
                                <FileQuestion className="w-5 h-5" />
                              </div>
                              <div>
                                <h5 className="text-xs font-black text-foreground group-hover/quiz:text-primary-600 transition-colors">اختبار MCQ التفاعلي</h5>
                                <p className="text-[11px] text-muted font-medium">إنشاء أسئلة الاختيار من متعدد وتقييم استيعاب الطلاب</p>
                              </div>
                            </div>
                            <ChevronLeft className="w-4 h-4 text-muted group-hover/quiz:text-primary-600 group-hover/quiz:-translate-x-1 transition-all shrink-0" />
                          </button>

                          <button 
                            type="button"
                            onClick={() => setActiveCommentsLesson({ id: lesson.id, title: lesson.title })}
                            className="w-full p-3 bg-surface hover:bg-surface-hover border border-border-ui hover:border-secondary-400 rounded-2xl text-start transition-all shadow-xs flex items-center justify-between group/comm"
                            title="إدارة التعليقات"
                          >
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-xl bg-secondary-100 dark:bg-secondary-800 text-secondary-700 dark:text-secondary-300 flex items-center justify-center shrink-0 shadow-sm group-hover/comm:scale-105 transition-transform">
                                <MessageSquare className="w-5 h-5" />
                              </div>
                              <div>
                                <h5 className="text-xs font-black text-foreground group-hover/comm:text-secondary-600 transition-colors">مناقشات وأسئلة الطلاب</h5>
                                <p className="text-[11px] text-muted font-medium">الرد على استفسارات الطلاب والتفاعل معهم حول هذا الدرس</p>
                              </div>
                            </div>
                            <ChevronLeft className="w-4 h-4 text-muted group-hover/comm:text-secondary-600 group-hover/comm:-translate-x-1 transition-all shrink-0" />
                          </button>
                        </div>
                      </div>

                      {/* Attachments Tray */}
                      <LessonAttachments lessonId={lesson.id} />
                    </div>
                  );
                })}
                
                <button 
                  onClick={() => handleAddLesson(mod.id)}
                  className="w-full py-3.5 rounded-2xl font-black text-xs text-primary-600 dark:text-primary-400 bg-primary-50/50 dark:bg-primary-950/20 hover:bg-primary-100/50 dark:hover:bg-primary-900/30 transition-all border border-dashed border-primary-300 dark:border-primary-800 flex items-center justify-center gap-2 group/lesson"
                >
                  <Plus className="w-4 h-4 group-hover/lesson:rotate-90 transition-transform" />
                  <span>إضافة درس جديد إلى هذا الفصل</span>
                </button>
              </div>
            </div>
          ))}
        </div>

        <button 
          onClick={handleAddModule}
          className="w-full mt-8 py-5 border-2 border-dashed border-border-ui rounded-[2.5rem] text-muted font-black hover:border-primary-300 hover:text-primary-600 hover:bg-primary-50/50 transition-all flex items-center justify-center gap-3 text-lg group/add"
        >
          <div className="w-8 h-8 rounded-full bg-surface-hover group-hover/add:bg-primary-100 flex items-center justify-center transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M12 4v16m8-8H4"></path></svg>
          </div>
          إضافة وحدة تعليمية جديدة
        </button>

      </div>
      )}
      
      {/* Toast Notification (Center Positioned & High Z-Index) */}
      {toast && (
        <div className={`fixed bottom-8 left-1/2 -translate-x-1/2 z-[99999] px-6 py-4 rounded-[2rem] shadow-2xl flex items-center gap-4 transition-all animate-bounce ${toast.type === "success" ? "gradient-primary text-white" : "bg-rose-600 text-white"}`}>
          <div className="w-8 h-8 rounded-full bg-surface flex items-center justify-center text-white shrink-0">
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
        <div className="fixed inset-0 z-[99999] bg-black/50 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-surface rounded-[2rem] p-8 max-w-sm w-full shadow-2xl border border-border-ui text-center space-y-6 glass-panel">
            <div className="w-16 h-16 rounded-[2rem] bg-danger-500/10 text-danger-500 border border-danger-500/20 mx-auto flex items-center justify-center shadow-sm">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
            </div>

            <div>
              <h3 className="text-xl font-black text-foreground">{confirmAction.title}</h3>
              <p className="text-xs font-medium text-muted mt-2 leading-relaxed">{confirmAction.message}</p>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setConfirmAction(null)}
                className="flex-1 py-3 bg-surface-hover hover:bg-surface-hover/80 text-muted font-bold rounded-xl text-xs transition-colors"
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

      {/* Lesson Comments Dialog Overlay */}
      {activeCommentsLesson && mounted && (
        <LessonCommentsModal 
          lessonId={activeCommentsLesson.id}
          lessonTitle={activeCommentsLesson.title}
          onClose={() => setActiveCommentsLesson(null)}
        />
      )}

      {/* Lesson Quiz Builder Modal */}
      {activeQuizLesson && mounted && (
        <QuizBuilderModal
          lessonId={activeQuizLesson.id}
          lessonTitle={activeQuizLesson.title}
          isOpen={!!activeQuizLesson}
          onClose={() => setActiveQuizLesson(null)}
        />
      )}

      {/* YouTube Protected Link Modal */}
      {youTubeModalLesson && mounted && createPortal(
        <div className="fixed inset-0 z-[99999] bg-black/60 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-surface rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-border-ui space-y-6 text-start">
            <div className="flex items-center justify-between border-b border-border-ui pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-red-100 dark:bg-red-950/40 text-red-600 dark:text-red-400 flex items-center justify-center shadow-xs">
                  <YouTubeIcon className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-black text-foreground">تضمين فيديو يوتيوب محمي</h3>
                    <span className="text-[10px] font-black bg-gradient-to-r from-red-600 to-amber-600 text-white px-2 py-0.5 rounded-full shadow-xs">
                      باقة PRO
                    </span>
                  </div>
                  <p className="text-xs text-muted font-medium mt-0.5 truncate max-w-xs">{youTubeModalLesson.lessonTitle}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setYouTubeModalLesson(null);
                  setYouTubeInputUrl("");
                }}
                className="p-2 hover:bg-surface-hover rounded-xl text-muted hover:text-foreground transition-colors"
              >
                
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-black text-foreground">
                    رابط الفيديو من اليوتيوب (Unlisted / Public):
                  </label>
                  <span className="text-[10px] text-muted font-bold">يدعم youtube.com و youtu.be</span>
                </div>
                <div className="relative">
                  <input
                    type="url"
                    value={youTubeInputUrl}
                    onChange={(e) => setYouTubeInputUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="w-full text-xs font-mono font-medium text-foreground bg-surface-hover/50 border border-border-ui rounded-xl pl-10 pr-4 py-3 focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 placeholder:text-muted placeholder:font-sans shadow-xs transition-all"
                    dir="ltr"
                    autoFocus
                  />
                  <Link2 className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              {/* YouTube Live Validation & Thumbnail Preview */}
              {(() => {
                const ytid = extractYouTubeVideoId(youTubeInputUrl);
                if (ytid) {
                  return (
                    <div className="p-3 bg-red-500/5 border border-red-500/20 rounded-2xl flex items-center gap-3 animate-in fade-in duration-200">
                      <div className="w-24 h-16 rounded-xl bg-black overflow-hidden relative shrink-0 border border-white/10 shadow-xs">
                        <img
                          src={`https://img.youtube.com/vi/${ytid}/mqdefault.jpg`}
                          alt="معاينة الفيديو"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-1.5 text-xs font-black text-red-700 dark:text-red-300">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                          <span>رابط صالح ومطابق لمعايير الحماية</span>
                        </div>
                        <p className="text-[11px] text-muted font-mono" dir="ltr">Video ID: {ytid}</p>
                      </div>
                    </div>
                  );
                } else if (youTubeInputUrl.trim().length > 5) {
                  return (
                    <p className="text-xs text-rose-500 font-bold">
                      يرجى إدخال رابط يوتيوب صالح (مثال: https://youtu.be/xxx أو https://youtube.com/watch?v=xxx)
                    </p>
                  );
                }
                return null;
              })()}

              {/* Security Shield Explanation Banner */}
              <div className="p-4 bg-primary-50/50 dark:bg-primary-950/20 border border-primary-200/60 dark:border-primary-800/40 rounded-2xl text-xs space-y-2">
                <span className="font-black text-primary-700 dark:text-primary-300 block flex items-center gap-1.5">
                  ️ مميزات درع حماية رِواق لليوتيوب:
                </span>
                <ul className="text-muted space-y-1 text-[11px] list-disc list-inside">
                  <li>حظر الضغط على عنوان الفيديو وشعار يوتيوب لمنع فتح الفيديو خارج المنصة.</li>
                  <li>إخفاء الفيديوهات المقترحة وأزرار المشاركة.</li>
                  <li>حظر كليك يمين لنسخ الرابط + عرض علامة مائية متحركة باسم ورقم الطالب.</li>
                </ul>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setYouTubeModalLesson(null);
                  setYouTubeInputUrl("");
                }}
                className="flex-1 py-3 bg-surface-hover hover:bg-surface-hover/80 text-muted font-bold rounded-xl text-xs transition-colors"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => handleSaveYouTubeUrl(youTubeModalLesson.moduleId, youTubeModalLesson.lessonId, youTubeInputUrl)}
                disabled={!extractYouTubeVideoId(youTubeInputUrl)}
                className="flex-1 py-3 bg-red-600 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-xl text-xs transition-all shadow-md shadow-red-600/20"
              >
                حفظ وتفعيل الفيديو المحمي ️
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
