"use client";

import { useState, useEffect, useRef } from "react";
import { useParams } from "next/navigation";
import api from "@/lib/api";
import { resolveStorageUrl } from "@/lib/storage";
import { getRootDomain } from "@/lib/tenantUrl";
import Link from "next/link";
import { createPortal } from "react-dom";
import PageHeader from "@/components/ui/PageHeader";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import LessonAttachments from "./LessonAttachments";
import LessonCommentsModal from "./LessonCommentsModal";
import QuizBuilderModal from "./QuizBuilderModal";
import CourseEngagementAnalytics from "./CourseEngagementAnalytics";
import { uploadVideoMultipart } from "@/lib/multipartUpload";
import SecureVideoPlayer, { extractYouTubeVideoId } from "@/components/SecureVideoPlayer";
import {
  FileQuestion,
  MessageSquare,
  ChevronLeft,
  UploadCloud,
  CheckCircle2,
  RefreshCw,
  Trash2,
  PlayCircle,
  Play,
  Plus,
  Layers,
  Link2,
  Image as ImageIcon,
  Camera,
  Sparkles,
  BarChart3,
  ExternalLink,
  Save,
  Check,
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
  Video,
  FileText,
  HelpCircle,
  Clock,
  Coins,
  Search,
  Globe,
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
  const tenant = typeof params.tenant === "string" ? params.tenant : "";
  const [course, setCourse] = useState<any>(null);
  const [savedQuizRequirement, setSavedQuizRequirement] = useState(false);
  const [modules, setModules] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{message: string, type: "success" | "error"} | null>(null);
  const [activeUploads, setActiveUploads] = useState<{ [key: string]: { progress: number, status: UploadStatus, key?: string } }>({});
  const [confirmAction, setConfirmAction] = useState<{ title: string; message: string; actionText?: string; onConfirm: () => void | Promise<void> } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const confirmingRef = useRef(false);
  const [activeCommentsLesson, setActiveCommentsLesson] = useState<{ id: string, title: string } | null>(null);
  const [activeQuizLesson, setActiveQuizLesson] = useState<{ id: string, title: string } | null>(null);
  const [youTubeModalLesson, setYouTubeModalLesson] = useState<{ moduleId: string; lessonId: string; currentUrl?: string; lessonTitle: string } | null>(null);
  const [youTubeInputUrl, setYouTubeInputUrl] = useState("");
  const [mounted, setMounted] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [previewModal, setPreviewModal] = useState<{
    isOpen: boolean;
    lessonId: string;
    lessonTitle: string;
    streamUrl: string;
    loading: boolean;
    error: string | null;
  }>({
    isOpen: false,
    lessonId: "",
    lessonTitle: "",
    streamUrl: "",
    loading: false,
    error: null,
  });
  const [uploadingThumbnail, setUploadingThumbnail] = useState(false);
  const [thumbnailPreview, setThumbnailPreview] = useState<string | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
  }, []);

  useEffect(() => {
    api.get("/auth/me").then(res => {
      if (res.data?.user) setCurrentUser(res.data.user);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!previewModal.isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPreviewModal(prev => ({ ...prev, isOpen: false, streamUrl: "" }));
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [previewModal.isOpen]);

  const [allowPerLessonSales, setAllowPerLessonSales] = useState<boolean>(false);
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
      const [res, statsRes] = await Promise.all([
        api.get(`/courses/${id}`),
        api.get("/tenant/stats").catch(() => ({ data: null })),
      ]);
      if (res.data.course) {
        setCourse(res.data.course);
        setSavedQuizRequirement(Boolean(res.data.course.requireQuizToUnlockNextLesson));
        setModules(res.data.course.modules || []);
      }
      if (statsRes?.data?.planLimits?.allowPerLessonSales) {
        setAllowPerLessonSales(true);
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
        videoUrl: "",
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

  // Older staff projections omit child flags; keep their course-wide protection.
  const isProtected = (content: any) => Boolean(content?.hasProtectedAccess ?? course?.hasProtectedAccess);
  const findLesson = (lessonId: string) => modules.flatMap(m => m.lessons || []).find(l => l.id === lessonId);

  const handleVideoUpload = async (moduleId: string, lessonId: string, file: File) => {
    if (!course) return;
    if (isProtected(findLesson(lessonId)) && findLesson(lessonId)?.videoUrl) { setToast({message: "حقوق الطلاب تمنع استبدال الفيديو المشترى.", type: "error"}); return; }
    const uploadKey = `${moduleId}_${lessonId}`;
    setActiveUploads(prev => ({ ...prev, [uploadKey]: { progress: 0, status: "UPLOADING" } }));
    
    const ext = file.name.split(".").pop()?.toLowerCase();
    const fileType = file.type || (ext === "webm" ? "video/webm" : "video/mp4");

    try {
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
    if (isProtected(findLesson(lessonId))) { setToast({message: "حقوق الطلاب تمنع حذف الفيديو المشترى.", type: "error"}); return; }
    setConfirmAction({
      title: "حذف الفيديو",
      message: "هل أنت متأكد من رغبتك في حذف هذا الفيديو من الدرس؟ لا يمكن التراجع عن هذه الخطوة.",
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
        } catch (error: any) {
          setToast({ message: error.response?.data?.error || "فشل حذف الفيديو", type: "error" });
        } finally {
          setConfirmAction(null);
        }
      }
    });
  };

  const handleSaveYouTubeUrl = async (moduleId: string, lessonId: string, url: string) => {
    if (isProtected(findLesson(lessonId)) && findLesson(lessonId)?.videoUrl) { setToast({message: "حقوق الطلاب تمنع استبدال الفيديو المشترى.", type: "error"}); return; }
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
          message: error.response?.data?.error || "ميزة تضمين ورفع فيديوهات اليوتيوب متاحة حصرياً لمشتركي باقة ULTRA. هل ترغب في ترقية باقتك الآن؟",
          actionText: "ترقية إلى باقة ULTRA الآن",
          onConfirm: () => {
            window.location.href = `/${tenant}/dashboard/subscription`;
          }
        });
      } else {
        alert(error.response?.data?.error || "تعذر حفظ رابط اليوتيوب.");
      }
    }
  };

  const handleOpenPreview = async (lessonId: string, lessonTitle: string, videoUrl?: string) => {
    setPreviewModal({
      isOpen: true,
      lessonId,
      lessonTitle,
      streamUrl: "",
      loading: true,
      error: null,
    });

    try {
      const res = await api.get(`/lessons/${lessonId}/stream-url`);
      if (res.data?.streamUrl) {
        setPreviewModal(prev => ({
          ...prev,
          streamUrl: res.data.streamUrl,
          loading: false,
        }));
      } else {
        throw new Error("لم يتم العثور على رابط بث الفيديو");
      }
    } catch (err: any) {
      console.error("Failed to load stream url for preview", err);
      if (videoUrl && extractYouTubeVideoId(videoUrl)) {
        setPreviewModal(prev => ({
          ...prev,
          streamUrl: videoUrl,
          loading: false,
        }));
      } else {
        setPreviewModal(prev => ({
          ...prev,
          loading: false,
          error: err.response?.data?.error || "تعذر تحميل رابط بث الفيديو للمعاينة.",
        }));
      }
    }
  };

  const handleDeleteModule = (moduleId: string) => {
    if (isProtected(modules.find(m => m.id === moduleId))) { setToast({message: "حقوق الطلاب تمنع حذف الوحدة ومحتواها المشترى.", type: "error"}); return; }
    setConfirmAction({
      title: "حذف الوحدة التعليمية",
      message: "هل أنت متأكد من رغبتك في حذف هذه الوحدة وجميع الدروس والاختبارات التابعة لها؟",
      actionText: "حذف الوحدة",
      onConfirm: async () => {
        try {
          await api.delete(`/courses/modules/${moduleId}`);
          setModules(prev => prev.filter(m => m.id !== moduleId));
          setToast({ message: "تم حذف الوحدة التعليمية بنجاح", type: "success" });
        } catch (error: any) {
          setToast({ message: error.response?.data?.error || "فشل حذف الوحدة التعليمية", type: "error" });
        } finally {
          setConfirmAction(null);
        }
      }
    });
  };

  const handleDeleteLesson = (moduleId: string, lessonId: string) => {
    if (isProtected(findLesson(lessonId))) { setToast({message: "حقوق الطلاب تمنع حذف الدرس المشترى.", type: "error"}); return; }
    setConfirmAction({
      title: "حذف الدرس",
      message: "هل أنت متأكد من رغبتك في حذف هذا الدرس نهائياً من الوحدة التعليمية؟",
      actionText: "حذف الدرس",
      onConfirm: async () => {
        try {
          await api.delete(`/courses/modules/lessons/${lessonId}`);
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
        } catch (error: any) {
          setToast({ message: error.response?.data?.error || "فشل حذف الدرس", type: "error" });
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
      await api.put(`/courses/${course.id}`, { 
        title: course.title,
        price: Number(course.price || 0),
        description: course.description || "",
        thumbnailUrl: course.thumbnailUrl || null,
        requireQuizToUnlockNextLesson: Boolean(course.requireQuizToUnlockNextLesson),
        metaTitle: course.metaTitle || null,
        metaDescription: course.metaDescription || null,
      });

      setSavedQuizRequirement(Boolean(course.requireQuizToUnlockNextLesson));
      for (const mod of modules) {
        await api.put(`/courses/modules/${mod.id}`, { title: mod.title });
        for (const lesson of (mod.lessons || [])) {
          await api.put(`/courses/modules/lessons/${lesson.id}`, { 
            title: lesson.title,
            description: lesson.description || "",
            isFreePreview: !!lesson.isFreePreview,
            price: lesson.price !== undefined && lesson.price !== null && lesson.price !== "" ? Number(lesson.price) : null,
            isAvailableIndividually: !!lesson.isAvailableIndividually,
          });
        }
      }

      setToast({ message: "تم حفظ التغييرات بنجاح!", type: "success" });
      setTimeout(() => setToast(null), 3000);
    } catch (error: any) {
      setToast({ message: error.response?.data?.error || "فشل في حفظ المحاضرة", type: "error" });
      setTimeout(() => setToast(null), 3000);
    } finally {
      setSaving(false);
    }
  };

  const totalLessons = modules.reduce((acc, m) => acc + (m.lessons?.length || 0), 0);
  const totalVideos = modules.reduce(
    (acc, m) => acc + (m.lessons?.filter((l: any) => !!l.videoUrl)?.length || 0),
    0
  );

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <div className="relative w-16 h-16">
          <div className="absolute inset-0 rounded-full border-4 border-primary-500/20"></div>
          <div className="absolute inset-0 rounded-full border-4 border-primary-600 border-t-transparent animate-spin"></div>
        </div>
        <p className="text-sm font-bold text-muted animate-pulse">جاري تحميل استوديو المحاضرة...</p>
      </div>
    );
  }

  return (
    <div className="w-full space-y-8 pb-28">
      {/* 1. Page Header */}
      <PageHeader
        title={
          <div className="flex items-center gap-3 flex-wrap">
            {course?.hasProtectedAccess && <span className="text-xs text-muted">حقوق الطلاب تمنع حذف المحتوى المشترى أو استبدال الفيديو. لإيقاف البيع استخدم الأرشفة من قائمة الدورات.</span>}
            <span className="truncate max-w-xl">{course?.title || "استوديو بناء الكورس"}</span>
            {course?.isArchived ? <span className="text-xs text-muted">مؤرشفة — حقوق الطلاب محفوظة</span> : course?.isPublished ? (
              <Badge variant="success">منشور ومتاح للطلاب</Badge>
            ) : (
              <Badge variant="secondary">مسودة قيد الإعداد</Badge>
            )}
            <Badge variant="default">
              {Number(course?.price) > 0 ? `${course.price} ج.م` : "مجاني"}
            </Badge>
          </div>
        }
        description={
          <div className="flex items-center gap-4 text-xs font-medium text-muted pt-1">
            <span className="flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-primary-600" />
              <span className="font-mono text-foreground font-bold">{modules.length}</span> وحدات تعليمية
            </span>
            <span>•</span>
            <span className="flex items-center gap-1.5">
              <PlayCircle className="w-4 h-4 text-primary-600" />
              <span className="font-mono text-foreground font-bold">{totalLessons}</span> درساً
            </span>
            <span>•</span>
            <span className="flex items-center gap-1.5">
              <Video className="w-4 h-4 text-primary-600" />
              <span className="font-mono text-foreground font-bold">{totalVideos}</span> فيديو مرفوع
            </span>
          </div>
        }
        actions={
          <div className="flex items-center gap-3 flex-wrap">
            {course?.id && (
              <a
                href={course.isArchived ? `/my-courses/${course.id}` : `/courses/${course.id}`}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2 bg-surface hover:bg-surface-hover text-foreground rounded-lg text-xs font-bold border border-border-ui shadow-xs transition-colors flex items-center gap-2"
                title="معاينة الصفحة العامة للكورس"
              >
                <ExternalLink className="w-4 h-4 text-muted" />
                <span>معاينة للطلاب</span>
              </a>
            )}

            <Button
              onClick={handleSave}
              disabled={saving}
              isLoading={saving}
            >
              <Save className="w-4 h-4" />
              <span>حفظ التعديلات</span>
            </Button>
          </div>
        }
      />

      {/* Tab Switcher: Content vs Analytics */}
      <div className="flex items-center gap-2 p-1.5 bg-surface rounded-2xl border border-border-ui/70 w-fit shadow-xs">
        <button
          type="button"
          onClick={() => setActiveTab("CONTENT")}
          className={`px-5 py-2.5 rounded-xl font-black text-xs flex items-center gap-2 transition-all cursor-pointer ${
            activeTab === "CONTENT"
              ? "bg-primary-600 text-white shadow-sm"
              : "text-muted hover:text-foreground hover:bg-surface-hover"
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>محتوى الكورس والمنهج</span>
          <span className={`px-2 py-0.5 text-[10px] rounded-full font-mono font-bold ${
            activeTab === "CONTENT" ? "bg-white/20 text-white" : "bg-surface-hover text-muted"
          }`}>
            {totalLessons}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("ANALYTICS")}
          className={`px-5 py-2.5 rounded-xl font-black text-xs flex items-center gap-2 transition-all cursor-pointer ${
            activeTab === "ANALYTICS"
              ? "bg-primary-600 text-white shadow-sm"
              : "text-muted hover:text-foreground hover:bg-surface-hover"
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>إحصائيات المشاهدة والطلاب</span>
          <span className={`px-2 py-0.5 text-[10px] rounded-full font-black ${
            activeTab === "ANALYTICS" ? "bg-amber-400 text-amber-950" : "bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30"
          }`}>
            ألترا
          </span>
        </button>
      </div>

      {activeTab === "ANALYTICS" ? (
        <CourseEngagementAnalytics courseId={course?.id || (typeof params.courseId === "string" ? params.courseId : "")} />
      ) : (
        <div className="space-y-8">
          {/* Course Details Card (Title, Price, Description, Cover Image) */}
          <div className="bg-surface rounded-3xl p-6 md:p-8 border border-border-ui/70 shadow-xs space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-border-ui/50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-primary-500/10 border border-primary-500/20 text-primary-600 dark:text-primary-400 flex items-center justify-center">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-foreground">بيانات وغلاف المحاضرة</h3>
                  <p className="text-xs text-muted font-medium mt-0.5">
                    هذه المعلومات وصورة الغلاف ستظهر للطلاب في كارت الكورس والصفحة الرئيسية.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left Column: Title, Price, Description */}
              <div className="lg:col-span-2 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2 space-y-2">
                    <label className="text-xs font-black text-foreground flex items-center gap-1">
                      <span>عنوان الكورس الأساسي</span>
                      <span className="text-rose-500">*</span>
                    </label>
                    <input 
                      type="text" 
                      value={course?.title || ""}
                      onChange={(e) => setCourse({ ...course, title: e.target.value })}
                      placeholder="مثال: المراجعة النهائية في الفيزياء الحديثة"
                      className="w-full text-base font-black text-foreground bg-background border border-border-ui rounded-2xl p-3.5 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all placeholder:text-muted/40 shadow-inner"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-black text-foreground flex items-center gap-1">
                      <span>سعر الاشتراك</span>
                      <span className="text-[10px] text-muted font-bold">(0 = مجاني)</span>
                    </label>
                    <div className="relative">
                      <input 
                        type="number" 
                        min="0"
                        value={course?.price ?? 0}
                        onChange={(e) => setCourse({ ...course, price: e.target.value })}
                        placeholder="150"
                        className="w-full text-base font-mono font-black text-primary-900 dark:text-primary-300 bg-background border border-border-ui rounded-2xl p-3.5 pe-12 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all shadow-inner"
                      />
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-black text-muted text-xs">ج.م</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-black text-foreground block">
                    وصف المحاضرة وتفاصيل المنهج
                  </label>
                  <textarea 
                    rows={3}
                    value={course?.description || ""}
                    onChange={(e) => setCourse({ ...course, description: e.target.value })}
                    placeholder="اكتب نبذة شيقة عما سيتعلمه الطالب، متطلبات الكورس، وأهم النقاط المشروحة..."
                    className="w-full text-xs font-medium text-foreground bg-background border border-border-ui rounded-2xl p-3.5 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all placeholder:text-muted/40 shadow-inner leading-relaxed"
                  />
                </div>
              </div>

              {/* Right Column: Course Cover Image / Thumbnail */}
              <div className="space-y-2 flex flex-col">
                <label className="text-xs font-black text-foreground flex items-center justify-between">
                  <span>صورة الغلاف الرسمية</span>
                  <span className="text-[10px] text-muted font-normal">JPG, PNG (أقصى 5MB)</span>
                </label>
                
                <div className="flex-1 bg-background border border-border-ui rounded-2xl p-4 flex flex-col items-center justify-center relative overflow-hidden group/thumb min-h-[170px]">
                  {course?.thumbnailUrl ? (
                    <div className="relative w-full h-full min-h-[150px] rounded-xl overflow-hidden border border-border-ui/60 bg-black/5">
                      <img 
                        src={thumbnailPreview || resolveStorageUrl(course.thumbnailUrl) || ""} 
                        alt={course.title}
                        className="w-full h-full object-cover rounded-xl"
                      />
                      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover/thumb:opacity-100 transition-opacity flex items-center justify-center gap-2 backdrop-blur-xs">
                        <button
                          type="button"
                          onClick={() => thumbnailInputRef.current?.click()}
                          disabled={uploadingThumbnail}
                          className="px-3 py-2 bg-surface hover:bg-surface-hover text-foreground border border-border-ui rounded-xl text-xs font-black shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          <span>تغيير</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleRemoveThumbnail}
                          disabled={uploadingThumbnail}
                          className="px-3 py-2 bg-danger-600 hover:bg-danger-700 text-white border border-danger-600 rounded-xl text-xs font-black shadow-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>إزالة</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div 
                      onClick={() => !uploadingThumbnail && thumbnailInputRef.current?.click()}
                      className="w-full h-full min-h-[150px] border-2 border-dashed border-border-ui hover:border-primary-500/50 rounded-xl p-4 flex flex-col items-center justify-center text-center cursor-pointer transition-all hover:bg-primary-50/10"
                    >
                      {uploadingThumbnail ? (
                        <div className="flex flex-col items-center gap-2">
                          <div className="w-7 h-7 border-2 border-primary-500/30 border-t-primary-600 rounded-full animate-spin"></div>
                          <span className="text-xs font-bold text-primary-600">جاري رفع صورة الغلاف...</span>
                        </div>
                      ) : (
                        <>
                          <div className="w-12 h-12 rounded-2xl bg-primary-500/10 text-primary-600 flex items-center justify-center mb-2 shadow-xs">
                            <ImageIcon className="w-6 h-6" />
                          </div>
                          <span className="text-xs font-black text-foreground mb-0.5">اضغط لرفع صورة الغلاف</span>
                          <span className="text-[11px] font-bold text-muted">أبعاد مفضلة 16:9 لعرض مثالي</span>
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

            {/* Sequential Lesson Progression / Quiz Lock Setting */}
            <div className="pt-5 border-t border-border-ui/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface-hover/40 p-4 sm:p-5 rounded-2xl border border-border-ui/80">
              <div className="flex items-start sm:items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${
                  course?.requireQuizToUnlockNextLesson
                    ? "bg-primary-500/10 border-primary-500/30 text-primary-600 dark:text-primary-400"
                    : "bg-surface border-border-ui text-muted"
                }`}>
                  <FileQuestion className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-black text-foreground">
                      إلزام حل اختبار كل درس لفتح الدرس التالي (تسلسل دراسي إجباري)
                    </span>
                    <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-primary-500/10 text-primary-700 dark:text-primary-300 border border-primary-500/20">
                      اختياري للمعلم
                    </span>
                  </div>
                  <p className="text-xs text-muted leading-relaxed max-w-2xl">
                    عند التفعيل، لن يتمكن الطالب من فتح أو مشاهدة أي درس لاحق إلا بعد تقديم حل لاختبار الدرس الحالي (إذا كان الدرس يحتوي على اختبار). المعلم والمساعدون مستثنون ويمكنهم المعاينة دائماً.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 self-end sm:self-center shrink-0">
                <span className={`text-xs font-black ${
                  course?.requireQuizToUnlockNextLesson ? "text-primary-600 dark:text-primary-400" : "text-muted"
                }`}>
                  {course?.requireQuizToUnlockNextLesson ? "مفعل" : "معطل"}
                </span>
                <button
                  type="button"
                  dir="ltr"
                  role="switch"
                  disabled={Boolean(course?.hasProtectedAccess && !savedQuizRequirement)}
                  aria-checked={Boolean(course?.requireQuizToUnlockNextLesson)}
                  onClick={() => setCourse({
                    ...course,
                    requireQuizToUnlockNextLesson: !course?.requireQuizToUnlockNextLesson
                  })}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary-500/30 ${
                    course?.requireQuizToUnlockNextLesson ? "bg-primary-600" : "bg-neutral-300 dark:bg-neutral-700"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                      course?.requireQuizToUnlockNextLesson ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Course SEO & Google Search Appearance Setting */}
            <div className="pt-5 border-t border-border-ui/60 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border-ui/40">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-primary-500/10 text-primary-600 flex items-center justify-center shrink-0">
                    <Search className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-black text-foreground">إعدادات الظهور في محركات البحث (SEO لهذه المحاضرة)</h3>
                    <p className="text-[11px] text-muted font-medium">
                      تخصيص عنوان ووصف الكورس في نتائج بحث Google وبطاقات المشاركة (اختياري).
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-bold text-muted bg-surface border border-border-ui px-2.5 py-0.5 rounded-full self-start sm:self-center">
                  توليد تلقائي افتراضي
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-foreground">عنوان الكورس في Google (Meta Title)</label>
                    <span className={`text-[10px] font-mono ${(course?.metaTitle?.length || 0) > 70 ? "text-danger-500 font-bold" : "text-muted"}`}>
                      {(course?.metaTitle?.length || 0)}/70 حرف
                    </span>
                  </div>
                  <input
                    type="text"
                    maxLength={70}
                    value={course?.metaTitle || ""}
                    onChange={(e) => setCourse({ ...course, metaTitle: e.target.value })}
                    placeholder={`مثال: كورس ${course?.title || "المحاضرة"} | شرح وتدريبات مكثفة`}
                    className="w-full text-xs font-medium text-foreground bg-background border border-border-ui rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-primary-500 shadow-inner"
                  />
                  <p className="text-[10px] text-muted">
                    إذا تُرِك فارغاً، سيتم استخدام: كورس {course?.title || "العنوان"} | اسم الأكاديمية تلقائياً.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-foreground">وصف الكورس في Google (Meta Description)</label>
                    <span className={`text-[10px] font-mono ${(course?.metaDescription?.length || 0) > 200 ? "text-danger-500 font-bold" : "text-muted"}`}>
                      {(course?.metaDescription?.length || 0)}/200 حرف
                    </span>
                  </div>
                  <textarea
                    rows={2}
                    maxLength={200}
                    value={course?.metaDescription || ""}
                    onChange={(e) => setCourse({ ...course, metaDescription: e.target.value })}
                    placeholder="اكتب نبذة تلخص ما سيتعلمه الطالب وأهم مميزات هذه المحاضرة..."
                    className="w-full text-xs font-medium text-foreground bg-background border border-border-ui rounded-xl px-3.5 py-2 focus:outline-none focus:border-primary-500 shadow-inner leading-relaxed"
                  />
                  <p className="text-[10px] text-muted">
                    إذا تُرِك فارغاً، سيتم استخدام وصف المحاضرة الأساسي تلقائياً.
                  </p>
                </div>
              </div>

              {/* SERP Preview */}
              <div className="p-3.5 rounded-xl border border-border-ui bg-background/60 space-y-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-muted">
                  <Globe className="w-3 h-3 text-primary-600" />
                  <span>معاينة النتيجة كما ستظهر في Google:</span>
                </div>
                <div className="space-y-0.5 text-start font-sans" dir="rtl">
                  <div className="text-[11px] text-muted flex items-center gap-1" dir="ltr">
                    <span className="text-primary-600 font-bold">{tenant || "academy"}</span>
                    <span>.{getRootDomain()}/courses/{course?.id?.slice(0, 8)}...</span>
                  </div>
                  <div className="text-sm font-bold text-blue-600 hover:underline cursor-pointer">
                    {course?.metaTitle?.trim() || `كورس ${course?.title || "المحاضرة"} | أكاديمية ${tenant} - منصة رِواق`}
                  </div>
                  <p className="text-xs text-foreground/80 leading-relaxed">
                    {course?.metaDescription?.trim() || course?.description?.trim() || `سجل الآن في كورس ${course?.title || "المحاضرة"} واستمتع بشروحات واختبارات تفاعلية مميزة.`}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Modules List */}
          <div className="space-y-6">
            {modules.map((mod, index) => (
              <div 
                key={mod.id} 
                className="bg-surface rounded-3xl p-6 md:p-8 border border-border-ui/70 shadow-xs space-y-6 transition-all hover:border-primary-500/30"
              >
                {/* Module Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-border-ui/60">
                  <div className="flex items-center gap-3.5 flex-1 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-primary-50 dark:bg-primary-950/40 text-primary-700 dark:text-primary-300 border border-primary-200 dark:border-primary-800 font-bold flex items-center justify-center text-sm shrink-0 font-mono">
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
                        className="text-lg md:text-xl font-black text-foreground bg-transparent border border-transparent hover:border-border-ui focus:border-primary-500 focus:bg-background rounded-xl px-3 py-1.5 w-full transition-all focus:outline-none"
                        placeholder="عنوان الوحدة أو الفصل..."
                      />
                      <p className="text-xs font-bold text-muted ps-3 flex items-center gap-1.5 mt-0.5">
                        <Layers className="w-3.5 h-3.5 text-primary-500" />
                        <span>{mod.lessons?.length || 0} دروس مسجلة في هذا الفصل</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                    <button
                      type="button"
                      onClick={() => handleAddLesson(mod.id)}
                      className="px-4 py-2 bg-primary-500/10 hover:bg-primary-600 text-primary-700 dark:text-primary-300 hover:text-white rounded-xl text-xs font-black transition-all border border-primary-500/20 shadow-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>إضافة درس</span>
                    </button>
                    <button
                      type="button"
                      aria-label="حذف الوحدة بالكامل"
                      onClick={() => handleDeleteModule(mod.id)}
                      className="p-2 text-muted hover:text-rose-600 hover:bg-rose-500/10 rounded-xl transition-colors border border-transparent hover:border-rose-500/20 cursor-pointer"
                      title="حذف الوحدة بالكامل"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Lessons List inside Module */}
                <div className="space-y-5">
                  {(mod.lessons || []).map((lesson: any, lIndex: number) => {
                    const uploadState = activeUploads[`${mod.id}_${lesson.id}`];
                    
                    return (
                      <div 
                        key={lesson.id} 
                        className="bg-background rounded-2xl p-5 md:p-6 border border-border-ui/70 space-y-5 hover:shadow-md hover:border-primary-500/30 transition-all shadow-inner"
                      >
                        {/* Lesson Top Row: Title, Free Preview Switch, Delete */}
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5">
                          <div className="flex items-center gap-3 flex-1 min-w-0">
                            <span className="px-3 py-1.5 rounded-xl bg-surface border border-border-ui text-foreground font-black text-xs shadow-xs flex items-center gap-1.5 shrink-0">
                              <PlayCircle className="w-3.5 h-3.5 text-primary-500" />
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
                              className="font-black text-foreground bg-surface border border-border-ui rounded-xl px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 w-full shadow-xs transition-all"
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
                                className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer accent-emerald-600"
                              />
                              <span className={lesson.isFreePreview ? "text-emerald-600 dark:text-emerald-400 font-black" : "text-muted"}>
                                معاينة مجانية قبل الاشتراك
                              </span>
                            </label>

                            <button
                              type="button"
                              aria-label="حذف الدرس"
                              onClick={() => handleDeleteLesson(mod.id, lesson.id)}
                              className="p-2 text-muted hover:text-rose-600 hover:bg-rose-500/10 rounded-xl transition-colors border border-transparent hover:border-rose-500/20 cursor-pointer"
                              title="حذف الدرس"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {/* Per-Lesson Sale (ULTRA Feature) */}
                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          {allowPerLessonSales ? (
                            <div className="flex flex-wrap items-center gap-3 bg-primary-500/5 dark:bg-primary-950/20 border border-primary-500/20 px-3.5 py-1.5 rounded-xl">
                              <label className="flex items-center gap-2 cursor-pointer text-xs font-black text-foreground select-none">
                                <input
                                  type="checkbox"
                                  checked={!!lesson.isAvailableIndividually}
                                  onChange={(e) => {
                                    const newModules = [...modules];
                                    newModules[index].lessons[lIndex].isAvailableIndividually = e.target.checked;
                                    if (!e.target.checked) {
                                      newModules[index].lessons[lIndex].price = null;
                                    } else if (!newModules[index].lessons[lIndex].price) {
                                      newModules[index].lessons[lIndex].price = 50;
                                    }
                                    setModules(newModules);
                                  }}
                                  className="w-4 h-4 rounded text-primary-600 focus:ring-primary-500 cursor-pointer accent-primary-600"
                                />
                                <span className={lesson.isAvailableIndividually ? "text-primary-700 dark:text-primary-300 font-black" : "text-muted"}>
                                  إتاحة بيع الحصة بشكل منفصل
                                </span>
                              </label>

                              {lesson.isAvailableIndividually && (
                                <div className="flex items-center gap-1.5 ms-auto sm:ms-0">
                                  <span className="text-[11px] font-bold text-muted">سعر الحصة:</span>
                                  <div className="relative flex items-center">
                                    <input
                                      type="number"
                                      min="1"
                                      step="1"
                                      dir="ltr"
                                      value={lesson.price ?? ""}
                                      onChange={(e) => {
                                        const newModules = [...modules];
                                        const val = e.target.value === "" ? null : Number(e.target.value);
                                        newModules[index].lessons[lIndex].price = val;
                                        setModules(newModules);
                                      }}
                                      className="w-20 px-2 py-1 text-xs font-black font-mono text-foreground bg-surface border border-border-ui rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                                      placeholder="0"
                                    />
                                    <span className="text-[10px] font-black text-muted me-1.5 ms-1">ج.م</span>
                                  </div>
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-primary-500/5 dark:bg-primary-950/20 border border-primary-500/15 text-[11px] text-muted">
                              <Sparkles className="w-3.5 h-3.5 text-primary-500 shrink-0" />
                              <span>بيع الحصة بشكل منفصل</span>
                              <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-primary-500/10 text-primary-700 dark:text-primary-300 border border-primary-500/20">
                                باقة Ultra
                              </span>
                              <Link
                                href={`/${tenant}/dashboard/subscription#plans`}
                                className="text-[10px] font-bold text-primary-600 hover:text-primary-700 dark:text-primary-400 underline ms-0.5"
                              >
                                ترقية
                              </Link>
                            </div>
                          )}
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
                            className="w-full text-xs font-medium text-foreground bg-surface border border-border-ui rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 placeholder:text-muted/50 shadow-xs transition-all leading-relaxed"
                            placeholder="وصف وملاحظات إضافية للطلاب حول هذا الدرس (اختياري)..."
                          />
                        </div>

                        {/* Main Studio Grid: Video Studio Box + Assessment Hub */}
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
                                        <div className="w-12 h-10 rounded-xl bg-red-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                                          <YouTubeIcon className="w-6 h-6" />
                                        </div>
                                        <div className="min-w-0 flex-1">
                                          <div className="flex items-center gap-2">
                                            <span className="text-xs font-black text-red-700 dark:text-red-300">فيديو يوتيوب</span>
                                            <span className="text-[10px] font-black bg-red-500/20 text-red-700 dark:text-red-300 px-2 py-0.5 rounded-full flex items-center gap-1">
                                              <ShieldCheck className="w-3 h-3" />
                                              <span>محمي بدرع رِواق</span>
                                            </span>
                                          </div>
                                          <p className="text-[11px] text-muted font-medium truncate max-w-[240px] mt-0.5" dir="ltr">{lesson.videoUrl}</p>
                                        </div>
                                      </div>

                                      <div className="flex items-center gap-2 pt-2 border-t border-red-500/10">
                                        <button
                                          type="button"
                                          onClick={() => handleOpenPreview(lesson.id, lesson.title, lesson.videoUrl)}
                                          className="px-3.5 py-2 bg-red-600 hover:bg-red-700 active:scale-98 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs shrink-0"
                                          title="معاينة الفيديو مباشرة"
                                        >
                                          <Play className="w-3.5 h-3.5 fill-current" />
                                          <span>معاينة الفيديو</span>
                                        </button>

                                        <button
                                          type="button"
                                          onClick={() => {
                                            if (isProtected(lesson) && lesson.videoUrl) { setToast({message: "حقوق الطلاب تمنع استبدال الفيديو المشترى.", type: "error"}); return; }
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
                                          aria-label="حذف الفيديو"
                                        onClick={() => handleDeleteVideo(mod.id, lesson.id)}
                                          className="px-3 py-2 bg-rose-500/10 hover:bg-rose-600 hover:text-white text-rose-600 dark:text-rose-400 rounded-xl text-xs font-bold transition-all border border-rose-500/20 flex items-center gap-1.5 shadow-xs cursor-pointer"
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
                                          <span className="text-[10px] font-black bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full">فيديو مستضاف</span>
                                        </div>
                                        <p className="text-[11px] text-muted font-medium truncate max-w-[240px] mt-0.5" dir="ltr">{uploadState?.key || lesson.videoUrl}</p>
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-2 pt-2 border-t border-emerald-500/10">
                                      <button
                                        type="button"
                                        onClick={() => handleOpenPreview(lesson.id, lesson.title, uploadState?.key || lesson.videoUrl)}
                                        className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 active:scale-98 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs shrink-0"
                                        title="معاينة الفيديو مباشرة"
                                      >
                                        <Play className="w-3.5 h-3.5 fill-current" />
                                        <span>معاينة الفيديو</span>
                                      </button>

                                      <label role={isProtected(lesson) ? "button" : undefined} tabIndex={isProtected(lesson) ? 0 : undefined} onKeyDown={e => { if (isProtected(lesson) && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); setToast({message: "حقوق الطلاب تمنع استبدال الفيديو المشترى.", type: "error"}); } }} title={isProtected(lesson) ? "حقوق الطلاب تمنع استبدال الفيديو المشترى" : "تغيير الفيديو"} onClick={() => { if (isProtected(lesson) && lesson.videoUrl) setToast({message: "حقوق الطلاب تمنع استبدال الفيديو المشترى.", type: "error"}); }} className="flex-1 py-2 bg-surface hover:bg-surface-hover text-foreground rounded-xl text-xs font-bold transition-all border border-border-ui flex items-center justify-center gap-1.5 cursor-pointer shadow-xs active:scale-98">
                                        <RefreshCw className="w-3.5 h-3.5 text-primary-500" />
                                        <span>تغيير الفيديو</span>
                                        <input 
                                          type="file"
                                          disabled={Boolean(isProtected(lesson) && lesson.videoUrl)}
                                          accept="video/mp4,video/webm" 
                                          className="hidden" 
                                          onChange={(e) => {
                                            if (e.target.files?.[0]) handleVideoUpload(mod.id, lesson.id, e.target.files[0]);
                                          }}
                                        />
                                      </label>

                                      <button 
                                        type="button"
                                        aria-label="حذف الفيديو"
                                        onClick={() => handleDeleteVideo(mod.id, lesson.id)}
                                        className="px-3 py-2 bg-rose-500/10 hover:bg-rose-600 hover:text-white text-rose-600 dark:text-rose-400 rounded-xl text-xs font-bold transition-all border border-rose-500/20 flex items-center gap-1.5 shadow-xs cursor-pointer"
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
                                  <div className="bg-primary-600 h-full rounded-full transition-all duration-300 shadow-xs" style={{ width: `${uploadState.progress}%` }}></div>
                                </div>
                              </div>
                            ) : (
                              <div className="p-3 border-2 border-dashed border-border-ui hover:border-primary-400/60 bg-surface/50 rounded-2xl flex flex-col sm:flex-row gap-2.5 h-full min-h-[110px] items-center justify-center">
                                {/* Direct File Upload Option */}
                                <label className="flex-1 w-full flex flex-col items-center justify-center p-3 bg-surface hover:bg-surface-hover rounded-xl cursor-pointer transition-all border border-border-ui/60 text-center group/file shadow-xs active:scale-98">
                                  <div className="w-8 h-8 rounded-xl bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400 flex items-center justify-center group-hover/file:scale-110 transition-transform mb-1.5">
                                    <UploadCloud className="w-4 h-4" />
                                  </div>
                                  <span className="text-xs font-black text-foreground">رفع فيديو مباشر</span>
                                  <span className="text-[10px] text-muted font-medium mt-0.5">MP4 أو WebM</span>
                                  <input 
                                    type="file" 
                                    accept="video/mp4,video/webm" 
                                    className="hidden" 
                                    onChange={(e) => {
                                      if (e.target.files?.[0]) handleVideoUpload(mod.id, lesson.id, e.target.files[0]);
                                    }}
                                  />
                                </label>

                                {/* YouTube Protected Link Option (ULTRA Plan) */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setYouTubeModalLesson({ moduleId: mod.id, lessonId: lesson.id, currentUrl: lesson.videoUrl, lessonTitle: lesson.title });
                                    setYouTubeInputUrl(lesson.videoUrl || "");
                                  }}
                                  className="relative flex-1 w-full flex flex-col items-center justify-center p-3 bg-surface hover:bg-red-500/5 rounded-xl cursor-pointer transition-all border border-border-ui/60 hover:border-red-500/30 text-center group/yt shadow-xs active:scale-98"
                                >
                                  <span className="absolute top-2 left-2 text-[9px] font-bold bg-danger-600 text-white px-1.5 py-0.5 rounded-md shadow-xs">
                                    ULTRA
                                  </span>
                                  <div className="w-8 h-8 rounded-xl bg-red-100 dark:bg-red-950/40 text-red-600 dark:text-red-400 flex items-center justify-center group-hover/yt:scale-110 transition-transform mb-1.5">
                                    <YouTubeIcon className="w-4 h-4" />
                                  </div>
                                  <span className="text-xs font-black text-foreground">رابط يوتيوب محمي</span>
                                  <span className="text-[10px] text-muted font-medium mt-0.5">درع حظر المشاركة ️</span>
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Assessment & Comments Action Hub */}
                          <div className="space-y-2.5 flex flex-col justify-between">
                            <button 
                              type="button"
                              onClick={() => setActiveQuizLesson({ id: lesson.id, title: lesson.title })}
                              className="w-full p-3.5 bg-surface hover:bg-surface-hover border border-border-ui hover:border-primary-400/80 rounded-2xl text-start transition-all shadow-xs flex items-center justify-between group/quiz cursor-pointer"
                              title="بناء كويز / اختبار MCQ"
                            >
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-primary-50 dark:bg-primary-950/40 text-primary-700 dark:text-primary-300 border border-primary-200 dark:border-primary-800 flex items-center justify-center shrink-0 shadow-xs">
                                  <FileQuestion className="w-5 h-5" />
                                </div>
                                <div>
                                  <h5 className="text-xs font-black text-foreground group-hover/quiz:text-primary-600 transition-colors">
                                    اختبار MCQ التفاعلي
                                  </h5>
                                  <p className="text-[11px] text-muted font-medium">إنشاء الأسئلة وتحديد درجات النجاح للدرس</p>
                                </div>
                              </div>
                              <ChevronLeft className="w-4 h-4 text-muted group-hover/quiz:text-primary-600 transition-colors shrink-0" />
                            </button>

                            <button 
                              type="button"
                              onClick={() => setActiveCommentsLesson({ id: lesson.id, title: lesson.title })}
                              className="w-full p-3.5 bg-surface hover:bg-surface-hover border border-border-ui hover:border-primary-400/80 rounded-2xl text-start transition-all shadow-xs flex items-center justify-between group/comm cursor-pointer"
                              title="إدارة التعليقات"
                            >
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-primary-50 dark:bg-primary-950/40 text-primary-600 dark:text-primary-400 flex items-center justify-center shrink-0 shadow-sm border border-primary-500/20">
                                  <MessageSquare className="w-5 h-5" />
                                </div>
                                <div>
                                  <h5 className="text-xs font-black text-foreground group-hover/comm:text-primary-600 transition-colors">
                                    مناقشات وأسئلة الطلاب
                                  </h5>
                                  <p className="text-[11px] text-muted font-medium">الرد على استفسارات الطلاب والتفاعل المباشر</p>
                                </div>
                              </div>
                              <ChevronLeft className="w-4 h-4 text-muted group-hover/comm:text-primary-600 transition-colors shrink-0" />
                            </button>
                          </div>
                        </div>

                        {/* Attachments Tray */}
                        <LessonAttachments lessonId={lesson.id} hasProtectedAccess={isProtected(lesson)} />
                      </div>
                    );
                  })}
                  
                  <button 
                    onClick={() => handleAddLesson(mod.id)}
                    className="w-full py-4 rounded-2xl font-black text-xs text-primary-600 dark:text-primary-400 bg-primary-500/5 hover:bg-primary-500/10 transition-all border border-dashed border-primary-300 dark:border-primary-800 flex items-center justify-center gap-2 group/lesson cursor-pointer"
                  >
                    <Plus className="w-4 h-4 group-hover/lesson:rotate-90 transition-transform" />
                    <span>إضافة درس جديد إلى هذا الفصل</span>
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Add Module CTA Button */}
          <button 
            onClick={handleAddModule}
            className="w-full py-6 border-2 border-dashed border-border-ui hover:border-primary-400/80 bg-surface/50 hover:bg-surface rounded-3xl text-muted hover:text-primary-600 transition-all flex items-center justify-center gap-3 text-base font-black group/add shadow-xs cursor-pointer"
          >
            <div className="w-9 h-9 rounded-2xl bg-surface-hover group-hover/add:bg-primary-500/20 group-hover/add:text-primary-600 flex items-center justify-center transition-colors">
              <Plus className="w-5 h-5" />
            </div>
            <span>إضافة وحدة تعليمية جديدة للمنهج</span>
          </button>
        </div>
      )}
      
      {/* Toast Notification */}
      {toast && (
        <div role={toast.type === "error" ? "alert" : "status"} className={`fixed bottom-8 left-1/2 -translate-x-1/2 z-[99999] px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-3 transition-all animate-bounce ${
          toast.type === "success" ? "bg-slate-900 text-white border border-slate-700" : "bg-rose-600 text-white"
        }`}>
          <div className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center text-white shrink-0">
            {toast.type === "success" ? (
              <Check className="w-4 h-4" />
            ) : (
              <AlertTriangle className="w-4 h-4" />
            )}
          </div>
          <span className="font-black text-sm">{toast.message}</span>
        </div>
      )}

      {/* Confirmation Dialog Overlay */}
      {confirmAction && mounted && createPortal(
        <div className="fixed inset-0 z-[99999] bg-black/60 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-surface rounded-3xl p-6 sm:p-8 max-w-sm w-full shadow-2xl border border-border-ui text-center space-y-6">
            <div className="w-14 h-14 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 mx-auto flex items-center justify-center shadow-xs">
              <AlertTriangle className="w-7 h-7" />
            </div>

            <div className="space-y-2">
              <h3 className="text-lg font-black text-foreground">{confirmAction.title}</h3>
              <p className="text-xs font-medium text-muted leading-relaxed">{confirmAction.message}</p>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                disabled={confirming}
                onClick={() => setConfirmAction(null)}
                className="flex-1 py-2.5 bg-surface-hover hover:bg-surface-hover/80 text-muted font-bold rounded-xl text-xs transition-colors cursor-pointer"
              >
                إلغاء
              </button>
              <button
                disabled={confirming}
                onClick={async () => {
                  if (confirmingRef.current) return;
                  confirmingRef.current = true;
                  setConfirming(true);
                  try { await confirmAction.onConfirm(); }
                  finally { confirmingRef.current = false; setConfirming(false); }
                }}
                className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl text-xs transition-all shadow-md shadow-rose-600/20 cursor-pointer"
              >
                {confirmAction.actionText || "تأكيد الحذف"}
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
          hasProtectedAccess={isProtected(findLesson(activeQuizLesson.id))}
          lessonTitle={activeQuizLesson.title}
          isOpen={!!activeQuizLesson}
          onClose={() => setActiveQuizLesson(null)}
        />
      )}

      {/* YouTube Protected Link Modal */}
      {youTubeModalLesson && mounted && createPortal(
        <div className="fixed inset-0 z-[99999] bg-black/60 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-surface rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-border-ui space-y-6 text-start">
            <div className="flex items-center justify-between border-b border-border-ui/60 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-red-100 dark:bg-red-950/40 text-red-600 dark:text-red-400 flex items-center justify-center shadow-xs">
                  <YouTubeIcon className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-black text-foreground">تضمين فيديو يوتيوب محمي</h3>
                    <span className="text-[10px] font-bold bg-danger-600 text-white px-2 py-0.5 rounded-full shadow-xs">
                      باقة ULTRA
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
                className="p-2 hover:bg-surface-hover rounded-xl text-muted hover:text-foreground transition-colors cursor-pointer"
              >
                ✕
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
                  <ShieldCheck className="w-4 h-4" />
                  <span>ضوابط العرض والعلامة المائية لليوتيوب:</span>
                </span>
                <ul className="text-muted space-y-1 text-[11px] list-disc list-inside">
                  <li>طبقة في المتصفح تقلل النقر على روابط يوتيوب داخل المشغل.</li>
                  <li>تقييد بعض عناصر واجهة يوتيوب أثناء العرض داخل المشغل.</li>
                  <li>تقييد القائمة السياقية وعرض علامة مائية ببيانات الطالب. لا تضمن هذه الضوابط منع النسخ أو التسجيل.</li>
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
                className="flex-1 py-2.5 bg-surface-hover hover:bg-surface-hover/80 text-muted font-bold rounded-xl text-xs transition-colors cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => handleSaveYouTubeUrl(youTubeModalLesson.moduleId, youTubeModalLesson.lessonId, youTubeInputUrl)}
                disabled={!extractYouTubeVideoId(youTubeInputUrl)}
                className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-xl text-xs transition-all shadow-md shadow-red-600/20 cursor-pointer"
              >
                حفظ وتفعيل الفيديو المحمي ️
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Studio Video Quick-Preview Modal */}
      {previewModal.isOpen && mounted && createPortal(
        <div 
          className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md animate-in fade-in duration-200"
          onClick={() => setPreviewModal(prev => ({ ...prev, isOpen: false, streamUrl: "" }))}
        >
          <div 
            className="bg-surface w-full max-w-4xl rounded-3xl border border-border-ui shadow-2xl overflow-hidden flex flex-col relative animate-in zoom-in-95 duration-200"
            onClick={e => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-border-ui flex items-center justify-between bg-surface/90">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-primary-600/10 text-primary-600 dark:text-primary-400 flex items-center justify-center shrink-0">
                  <Play className="w-4 h-4 fill-current" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-black text-foreground truncate">
                      {previewModal.lessonTitle || "معاينة الفيديو"}
                    </h3>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shrink-0">
                      معاينة خاصة (طاقم التدريس)
                    </span>
                  </div>
                  <p className="text-[11px] text-muted truncate">
                    معاينة فورية مباشرة من لوحة التحكم دون الحاجة لنشر الكورس للطلاب
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setPreviewModal(prev => ({ ...prev, isOpen: false, streamUrl: "" }))}
                className="w-8 h-8 rounded-xl bg-surface-hover text-muted hover:text-foreground flex items-center justify-center transition-colors font-black text-sm cursor-pointer shrink-0 ms-2"
                title="إغلاق (Esc)"
              >
                ✕
              </button>
            </div>

            <div className="relative w-full aspect-video bg-black flex items-center justify-center overflow-hidden">
              {previewModal.loading ? (
                <div className="flex flex-col items-center gap-3 text-white">
                  <div className="w-10 h-10 border-3 border-primary-500/30 border-t-primary-500 rounded-full animate-spin"></div>
                  <p className="text-xs font-bold text-neutral-300">جاري تجهيز مشغل الفيديو الآمن...</p>
                </div>
              ) : previewModal.error ? (
                <div className="p-6 text-center space-y-3 max-w-md">
                  <div className="w-12 h-12 rounded-2xl bg-rose-500/20 text-rose-500 mx-auto flex items-center justify-center">
                    <AlertTriangle className="w-6 h-6" />
                  </div>
                  <p className="text-xs font-bold text-rose-400">{previewModal.error}</p>
                  <button
                    type="button"
                    onClick={() => handleOpenPreview(previewModal.lessonId, previewModal.lessonTitle)}
                    className="px-4 py-2 bg-surface hover:bg-surface-hover text-foreground rounded-xl text-xs font-bold border border-border-ui transition-all cursor-pointer"
                  >
                    إعادة المحاولة
                  </button>
                </div>
              ) : previewModal.streamUrl ? (
                <SecureVideoPlayer
                  src={previewModal.streamUrl}
                  studentName={currentUser ? `${currentUser.firstName} ${currentUser.lastName || ""}` : "طاقم التدريس"}
                  studentEmail={currentUser?.email || "معاينة خاصة"}
                  studentPhone={currentUser?.phone || ""}
                />
              ) : null}
            </div>

            <div className="px-5 py-3 border-t border-border-ui bg-surface-hover/30 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 text-muted text-[11px]">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>مشغل رِواق بعلامة مائية والتحقق من صلاحية الوصول</span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewModal(prev => ({ ...prev, isOpen: false, streamUrl: "" }))}
                className="px-4 py-1.5 bg-surface hover:bg-surface-hover text-foreground border border-border-ui rounded-xl text-xs font-bold transition-all cursor-pointer"
              >
                إغلاق المعاينة
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
