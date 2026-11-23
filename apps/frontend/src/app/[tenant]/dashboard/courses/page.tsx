"use client";

import { useEffect, useState, useRef } from "react";
import { createPortal } from "react-dom";
import api from "@/lib/api";
import { resolveStorageUrl } from "@/lib/storage";
import Link from "next/link";
import { useRouter } from "next/navigation";
import PaginationBar from "@/components/PaginationBar";
import {
  BookOpen,
  Plus,
  Search,
  Eye,
  EyeOff,
  Edit3,
  Trash2,
  Layers,
  Video,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Camera,
  Image as ImageIcon,
  X,
  Zap,
} from "lucide-react";

export default function CoursesListPage() {
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [meta, setMeta] = useState({ page: 1, limit: 50, total: 0 });
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PUBLISHED" | "DRAFT" | "ARCHIVED">("ALL");

  const router = useRouter();

  // Plan info
  const [actionError, setActionError] = useState<string | null>(null);
  const [sellingUsed, setSellingUsed] = useState(0);
  const [planName, setPlanName] = useState("FREE");
  const [planCoursesLimit, setPlanCoursesLimit] = useState(999);

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showLimitModal, setShowLimitModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [limitError, setLimitError] = useState<string | null>(null);

  // New Course Form
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [newThumbnailUrl, setNewThumbnailUrl] = useState<string | null>(null);
  const [newThumbnailPreview, setNewThumbnailPreview] = useState<string | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  useEffect(() => () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
  }, []);
  const [uploadingNewThumbnail, setUploadingNewThumbnail] = useState(false);
  const newThumbnailInputRef = useRef<HTMLInputElement | null>(null);

  const [pendingCourseId, setPendingCourseId] = useState<string | null>(null);
  const pendingCourseRef = useRef<string | null>(null);

  // Confirmation modal
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    message: string;
    actionText?: string;
    onConfirm: () => void;
  } | null>(null);

  useEffect(() => {
    fetchCourses();
    fetchPlanLimit();
  }, []);

  const fetchPlanLimit = async () => {
    try {
      const res = await api.get("/tenant/stats");
      setPlanName(res.data?.tenant?.plan || "FREE");
      setPlanCoursesLimit(res.data?.usage?.coursesLimit ?? 999);
      setSellingUsed(res.data?.usage?.coursesUsed ?? 0);
    } catch {
      // Non-critical
    }
  };

  const fetchCourses = async (p = 1) => {
    try {
      const res = await api.get(`/courses?page=${p}&limit=50`);
      setCourses(res.data.courses || []);
      if (res.data.meta) setMeta(res.data.meta);
    } catch (error) {
      console.error("Failed to fetch courses", error);
    } finally {
      setLoading(false);
    }
  };

  const planLabel = (plan: string) => {
    switch (plan) {
      case "PRO":
        return "الاحترافية";
      case "BASIC":
        return "الأساسية";
      case "ULTRA":
        return "الترا";
      default:
        return "المجانية";
    }
  };

  const atCourseLimit = planCoursesLimit < 999 && sellingUsed >= planCoursesLimit;

  const handleOpenCreate = () => {
    setLimitError(null);
    setNewTitle("");
    setNewDescription("");
    setNewPrice("");
    setNewThumbnailUrl(null);
    setNewThumbnailPreview(null);
    setShowCreateModal(true);
  };

  const handleUploadNewThumbnail = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      alert("يرجى اختيار ملف صورة صالح (JPG, PNG, WebP).");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      alert("حجم الصورة كبير جداً. الحد الأقصى المسموح به هو 5 ميجابايت.");
      return;
    }

    setUploadingNewThumbnail(true);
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

      setNewThumbnailUrl(key);
            if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = URL.createObjectURL(file);
      setNewThumbnailPreview(previewUrlRef.current);
    } catch (err: any) {
      console.error("Thumbnail upload failed", err);
      alert(err.response?.data?.error || err.message || "فشل رفع صورة غلاف المحاضرة.");
    } finally {
      setUploadingNewThumbnail(false);
      if (newThumbnailInputRef.current) newThumbnailInputRef.current.value = "";
    }
  };

  const handleCreateCourse = async () => {
    if (!newTitle.trim()) return;
    setCreating(true);
    setLimitError(null);
    try {
      const res = await api.post("/courses", {
        title: newTitle.trim(),
        description: newDescription.trim(),
        price: Number(newPrice || 0),
        thumbnailUrl: newThumbnailUrl || null,
        isPublished: false,
      });
      if (res.data.course) {
        window.dispatchEvent(new Event("riwaq:planUpdated"));
        setShowCreateModal(false);
        setNewTitle("");
        setNewDescription("");
        setNewPrice("");
        setNewThumbnailUrl(null);
        setNewThumbnailPreview(null);
        router.push(`/dashboard/courses/${res.data.course.id}`);
      }
    } catch (error: any) {
      console.error("Failed to create course", error);
      const errMsg = error.response?.data?.error || "حدث خطأ أثناء إنشاء المحاضرة.";
      setLimitError(errMsg);
    } finally {
      setCreating(false);
    }
  };

  const transitionArchive = (course: any, protectedDelete = false) => {
    if (pendingCourseRef.current) return;
    const restoring = Boolean(course.isArchived);
    setConfirmAction({
      title: restoring ? "استعادة الدورة للبيع" : "أرشفة الدورة",
      message: protectedDelete ? "لا يمكن حذف الدورة لوجود حقوق طلاب محفوظة. يمكنك أرشفتها لإيقاف البيع مع استمرار وصول الطلاب إلى المحتوى المشترى." : restoring ? "ستظهر الدورة للبيع مجدداً وتستهلك مكاناً ضمن حد الدورات المتاحة للبيع في باقتك." : "ستتوقف المبيعات الجديدة وتختفي الدورة من الكتالوج. يحتفظ الطلاب بحقوقهم في دراسة المحتوى المشترى.",
      actionText: restoring ? "استعادة للبيع" : "أرشفة الدورة",
      onConfirm: async () => {
        if (pendingCourseRef.current) return;
        pendingCourseRef.current = course.id;
        setPendingCourseId(course.id);
        setActionError(null);
        try {
          const res = await api.post(`/courses/${course.id}/${restoring ? "restore" : "archive"}`);
          setCourses(prev => prev.map(c => c.id === course.id ? {...c, ...res.data.course} : c));
          await fetchPlanLimit();
          window.dispatchEvent(new Event("riwaq:planUpdated"));
        } catch (error: any) {
          setActionError(error.response?.data?.error || "تعذر تغيير حالة الدورة. حاول مجدداً.");
          if (error.response?.data?.limitReached) setShowLimitModal(true);
        } finally { pendingCourseRef.current = null; setPendingCourseId(null); setConfirmAction(null); }
      },
    });
  };

  const handleDelete = (id: string, title: string) => {
    if (pendingCourseRef.current) return;
    const course = courses.find(c => c.id === id);
    if (course?.hasProtectedAccess) {
      if (course.isArchived) setActionError("لا يمكن حذف الدورة لوجود حقوق طلاب محفوظة. الدورة مؤرشفة ومتوقفة عن البيع.");
      else transitionArchive(course, true);
      return;
    }
    setConfirmAction({
      title: "حذف المحاضرة نهائياً",
      message: `هل أنت متأكد من رغبتك في حذف محاضرة "${title}" بجميع وحداتها ودروسها؟ لا يمكن التراجع عن هذا الإجراء.`,
      actionText: "حذف المحاضرة",
      onConfirm: async () => {
        if (pendingCourseRef.current) return;
        pendingCourseRef.current = id;
        setPendingCourseId(id);
        try {
          await api.delete(`/courses/${id}`);
          window.dispatchEvent(new Event("riwaq:planUpdated"));
          setCourses((prev) => prev.filter((c) => c.id !== id));
        } catch (error: any) {
          setActionError(error.response?.data?.error || "فشل حذف الدورة. استخدم الأرشفة للحفاظ على حقوق الطلاب.");
        } finally {
          pendingCourseRef.current = null;
          setPendingCourseId(null);
          setConfirmAction(null);
        }
      },
    });
  };

  const togglePublish = async (id: string, currentState: boolean) => {
    if (pendingCourseRef.current) return;
    pendingCourseRef.current = id;
    setPendingCourseId(id);
    setActionError(null);
    try {
      await api.put(`/courses/${id}`, { isPublished: !currentState });
      setCourses((prev) =>
        prev.map((c) => (c.id === id ? { ...c, isPublished: !currentState } : c))
      );
          await fetchPlanLimit();
      window.dispatchEvent(new Event("riwaq:planUpdated"));
    } catch (error: any) {
      setActionError(error.response?.data?.error || "تعذر النشر. تحقق من حد الدورات المتاحة للبيع وحقوق الطلاب.");
      if (error.response?.data?.limitReached) setShowLimitModal(true);
    } finally {
      pendingCourseRef.current = null;
      setPendingCourseId(null);
    }
  };

  // Filtered courses
  const filteredCourses = courses.filter((course) => {
    const matchesSearch =
      !searchQuery.trim() ||
      course.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (course.description && course.description.toLowerCase().includes(searchQuery.toLowerCase()));

    if (!matchesSearch) return false;
    if (statusFilter === "ARCHIVED") return course.isArchived;
    if (statusFilter === "PUBLISHED") return course.isPublished && !course.isArchived;
    if (statusFilter === "DRAFT") return !course.isPublished && !course.isArchived;
    return true;
  });

  const publishedCount = courses.filter((c) => c.isPublished).length;
  const draftCount = courses.filter((c) => !c.isPublished && !c.isArchived).length;
  const totalLessonsCount = courses.reduce(
    (acc, c) =>
      acc +
      (c.modules || []).reduce(
        (mAcc: number, m: any) => mAcc + (m.lessons?.length || m._count?.lessons || 0),
        0
      ),
    0
  );

  if (loading) {
    return (
      <div className="w-full space-y-6 animate-pulse font-sans">
        <div className="h-16 bg-surface-hover/70 rounded-2xl border border-border-ui"></div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 bg-surface-hover/70 rounded-2xl border border-border-ui"></div>
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-64 bg-surface-hover/70 rounded-2xl border border-border-ui"></div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-6 sm:space-y-8 font-sans">
      {actionError && <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-foreground">{actionError}</p>}
      <p className="text-sm text-muted">الدورات المتاحة للبيع: {sellingUsed} / {planCoursesLimit}. المسودات والأرشيف لا يستهلكان أماكن البيع. {atCourseLimit && "يمكنك أرشفة دورة لإتاحة مكان للبيع."}</p>
      {/* ===== 1. HEADER BAR ===== */}
      <section className="relative overflow-hidden p-6 sm:p-7 rounded-3xl bg-surface border border-border-ui shadow-2xs">
        <div className="absolute -top-16 -end-16 w-56 h-56 bg-blue-600/8 dark:bg-blue-600/12 rounded-full blur-2xl pointer-events-none" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/60 flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5" />
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-foreground tracking-tight">
                المحاضرات والدورات
              </h1>
              <span className="text-xs font-black bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 px-3 py-1 rounded-full border border-blue-200 dark:border-blue-900/60 font-mono">
                {courses.length} دورة
              </span>
            </div>
            <p className="text-xs sm:text-sm text-muted font-medium max-w-xl leading-relaxed">
              أنشئ ونظم دوراتك التدريبية، قسمها إلى فصول ووحدات، وارفع الفيديوهات التعليمية للطلاب بسهولة.
            </p>
          </div>

          <button
            onClick={handleOpenCreate}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-primary-600 hover:bg-primary-700 active:scale-98 text-white text-xs font-black shadow-xs hover:shadow-primary-600/20 transition-all shrink-0"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>إضافة محاضرة جديدة</span>
          </button>
        </div>
      </section>

      {/* ===== 2. COURSES SUMMARY STATS ===== */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Courses */}
        <div className="group p-5 rounded-3xl bg-surface border border-border-ui shadow-2xs hover:border-blue-500/40 hover:shadow-xs transition-all duration-200 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted">إجمالي الدورات</span>
            <div className="w-9 h-9 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/60 flex items-center justify-center group-hover:scale-105 transition-transform">
              <BookOpen className="w-4.5 h-4.5" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-foreground font-mono tabular-nums">{courses.length}</p>
          <p className="text-[11px] text-muted font-medium">كورس ومحاضرة مسجلة في الأكاديمية</p>
        </div>

        {/* Published */}
        <div className="group p-5 rounded-3xl bg-surface border border-border-ui shadow-2xs hover:border-blue-500/40 hover:shadow-xs transition-all duration-200 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted">المنشور للطلاب</span>
            <div className="w-9 h-9 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/60 flex items-center justify-center group-hover:scale-105 transition-transform">
              <CheckCircle2 className="w-4.5 h-4.5" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-blue-600 dark:text-blue-400 font-mono tabular-nums">{publishedCount}</p>
          <p className="text-[11px] text-muted font-medium">متاحة للشراء ومشاهدة الطلاب</p>
        </div>

        {/* Drafts */}
        <div className="group p-5 rounded-3xl bg-surface border border-border-ui shadow-2xs hover:border-blue-500/40 hover:shadow-xs transition-all duration-200 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted">المسودات المؤقتة</span>
            <div className="w-9 h-9 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/60 flex items-center justify-center group-hover:scale-105 transition-transform">
              <EyeOff className="w-4.5 h-4.5" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-slate-700 dark:text-slate-300 font-mono tabular-nums">{draftCount}</p>
          <p className="text-[11px] text-muted font-medium">قيد الإعداد والإضافة، غير منشورة</p>
        </div>

        {/* Total Lessons */}
        <div className="group p-5 rounded-3xl bg-surface border border-border-ui shadow-2xs hover:border-blue-500/40 hover:shadow-xs transition-all duration-200 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted">إجمالي الدروس</span>
            <div className="w-9 h-9 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/60 flex items-center justify-center group-hover:scale-105 transition-transform">
              <Video className="w-4.5 h-4.5" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-foreground font-mono tabular-nums">{totalLessonsCount}</p>
          <p className="text-[11px] text-muted font-medium">فيديو ومحاضرة تعليمية مسجلة</p>
        </div>
      </section>

      {/* ===== 3. FILTER AND SEARCH BAR ===== */}
      <section className="p-4 sm:p-5 rounded-3xl bg-surface border border-border-ui shadow-2xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Status Tabs */}
        <div className="inline-flex items-center p-1 rounded-2xl bg-surface-hover/80 border border-border-ui/80 self-start">
          <button
            onClick={() => setStatusFilter("ALL")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
              statusFilter === "ALL"
                ? "bg-surface text-foreground shadow-2xs font-black border border-border-ui/60"
                : "text-muted hover:text-foreground"
            }`}
          >
            كافة الدورات ({courses.length})
          </button>

          <button
            onClick={() => setStatusFilter("PUBLISHED")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
              statusFilter === "PUBLISHED"
                ? "bg-surface text-emerald-600 dark:text-emerald-400 shadow-2xs font-black border border-border-ui/60"
                : "text-muted hover:text-foreground"
            }`}
          >
            المنشورة ({publishedCount})
          </button>

          <button
            onClick={() => setStatusFilter("DRAFT")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
              statusFilter === "DRAFT"
                ? "bg-surface text-amber-600 dark:text-amber-400 shadow-2xs font-black border border-border-ui/60"
                : "text-muted hover:text-foreground"
            }`}
          >
            المسودات ({draftCount})
          </button>
          <button aria-pressed={statusFilter === "ARCHIVED"} onClick={() => setStatusFilter("ARCHIVED")} className="px-3.5 py-1.5 rounded-xl text-xs font-bold">الأرشيف ({courses.filter(c => c.isArchived).length})</button>
        </div>

        {/* Search */}
        <div className="relative max-w-sm w-full">
          <Search className="w-4 h-4 text-muted absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث عن دورة أو محاضرة..."
            className="w-full bg-background border border-border-ui rounded-2xl pr-10 pl-8 py-2.5 text-xs text-foreground placeholder:text-muted focus:outline-none focus:border-primary-500 transition-colors shadow-2xs"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground text-xs"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </section>

      {/* ===== 4. COURSES GRID ===== */}
      {filteredCourses.length === 0 ? (
        <section className="p-12 rounded-3xl bg-surface border border-border-ui text-center space-y-3 shadow-2xs">
          <div className="w-14 h-14 rounded-3xl bg-surface-hover flex items-center justify-center mx-auto border border-border-ui text-muted">
            <BookOpen className="w-7 h-7 opacity-50" />
          </div>
          <h3 className="text-base font-black text-foreground">لا توجد محاضرات مطابقة</h3>
          <p className="text-xs text-muted max-w-sm mx-auto leading-relaxed">
            {searchQuery
              ? "لم يتم العثور على أي دورة تطابق بحثك. جرب كتابة كلمات مختلفة."
              : "لم تقم بإنشاء أي محاضرات بعد. انقر على الزر بالأسفل لإنشاء محاضرتك الأولى."}
          </p>
          {!searchQuery && (
            <button
              onClick={handleOpenCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-black shadow-xs transition-all mt-2 active:scale-98"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>إنشاء أول محاضرة</span>
            </button>
          )}
        </section>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredCourses.map((course) => {
            const lessonsCount = (course.modules || []).reduce(
              (acc: number, m: any) => acc + (m.lessons?.length || m._count?.lessons || 0),
              0
            );
            const thumbUrl = course.thumbnailUrl ? resolveStorageUrl(course.thumbnailUrl) : null;

            return (
              <div
                key={course.id}
                className="rounded-3xl bg-surface border border-border-ui shadow-2xs hover:shadow-xs hover:border-blue-500/40 transition-all duration-200 flex flex-col justify-between overflow-hidden group"
              >
                <div>
                  {/* Thumbnail / Header Preview */}
                  <div className="relative w-full aspect-video bg-surface-hover overflow-hidden border-b border-border-ui">
                    {thumbUrl ? (
                      <img
                        src={thumbUrl}
                        alt={course.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-tr from-primary-950/20 via-surface-hover to-primary-900/20 flex flex-col items-center justify-center text-muted gap-2">
                        <BookOpen className="w-10 h-10 opacity-30 text-primary-500" />
                        <span className="text-[11px] font-bold opacity-60">لا يوجد غلاف محدد</span>
                      </div>
                    )}

                    {/* Publication Status Badge */}
                    <div className="absolute top-3 right-3 z-10">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black shadow-xs backdrop-blur-md border ${
                          course.isPublished
                            ? "bg-emerald-500/90 text-white border-emerald-400/50"
                            : "bg-slate-900/85 text-slate-200 border-white/20"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            course.isPublished ? "bg-white animate-pulse" : "bg-slate-400"
                          }`}
                        />
                        {course.isArchived ? "مؤرشفة — حقوق الطلاب محفوظة" : course.isPublished ? "متاحة للبيع" : "مسودة خاصة"}
                      </span>
                    </div>

                    {/* Price Tag Badge */}
                    <div className="absolute top-3 left-3 z-10">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black bg-surface/90 text-foreground backdrop-blur-md border border-border-ui shadow-2xs font-mono">
                        {course.price ? `${course.price} ج.م` : "مجاني"}
                      </span>
                    </div>
                  </div>

                  {/* Course Body Info */}
                  <div className="p-5 space-y-3">
                    <div>
                      <h3 className="font-black text-foreground text-base group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors line-clamp-1">
                        {course.title}
                      </h3>
                      <p className="text-xs text-muted line-clamp-2 mt-1 leading-relaxed">
                        {course.description || "لا يوجد وصف مدخل لهذه الدورة بعد..."}
                      </p>
                    </div>

                    {/* Meta Info (Units & Lessons) */}
                    <div className="flex items-center gap-3 text-xs text-muted font-bold pt-1">
                      <div className="flex items-center gap-1">
                        <Layers className="w-3.5 h-3.5 text-muted" />
                        <span>{course.modules?.length || 0} وحدات</span>
                      </div>
                      <span>•</span>
                      <div className="flex items-center gap-1">
                        <Video className="w-3.5 h-3.5 text-muted" />
                        <span>{lessonsCount} دروس</span>
                      </div>
                    </div>
                  </div>
                </div>

                {course.hasProtectedAccess && <p className="px-5 pb-3 text-xs font-semibold text-red-700 dark:text-red-400">حقوق الطلاب تمنع الحذف وإزالة المحتوى. استخدم الأرشفة لإيقاف البيع.</p>}
                {/* Card Footer Actions */}
                <div className="p-4 pt-0 border-t border-border-ui/60 mt-2 pt-3">
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/dashboard/courses/${course.id}`}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-2xl bg-primary-600 hover:bg-primary-700 active:scale-98 text-white text-xs font-black shadow-xs transition-all"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>تعديل وبناء المحتوى</span>
                    </Link>

                    {!course.isArchived && <button
                      disabled={pendingCourseId !== null}
                      aria-label={course.isPublished ? (course.hasProtectedAccess ? "إيقاف البيع مع حفظ وصول الطلاب" : "إخفاء الدورة عن الطلاب") : "نشر الدورة للطلاب"}
                      onClick={() => course.isPublished && course.hasProtectedAccess ? transitionArchive(course) : togglePublish(course.id, course.isPublished)}
                      className={`p-2.5 rounded-2xl border text-xs font-bold transition-all active:scale-95 ${
                        course.isPublished
                          ? "bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/20"
                          : "bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/20"
                      }`}
                      title={course.isPublished ? (course.hasProtectedAccess ? "إيقاف البيع مع حفظ وصول الطلاب" : "إخفاء الدورة عن الطلاب") : "نشر الدورة للطلاب"}
                    >
                      {course.isPublished ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>}
                    <button disabled={pendingCourseId !== null} className="px-3 py-2.5 rounded-xl border border-border-ui text-xs" onClick={() => transitionArchive(course)}>{course.isArchived ? "استعادة للبيع" : "أرشفة الدورة"}</button>

                    <button
                      disabled={pendingCourseId !== null}
                      aria-label="حذف الدورة نهائياً"
                      onClick={() => handleDelete(course.id, course.title)}
                      className="p-2.5 rounded-2xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/20 transition-all active:scale-95"
                      title="حذف الدورة نهائياً"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination Bar */}
      <PaginationBar meta={meta} onPageChange={(p) => fetchCourses(p)} />

      {/* ===== CREATE COURSE MODAL ===== */}
      {showCreateModal && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[99999] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-surface border border-border-ui rounded-3xl p-6 sm:p-7 max-w-lg w-full shadow-2xl space-y-4 text-foreground animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-border-ui pb-3.5">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-primary-500/10 border border-primary-500/20 text-primary-600 dark:text-primary-400 flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-black text-foreground">إنشاء دورة / محاضرة جديدة</h3>
                  <p className="text-[11px] text-muted font-medium">أدخل البيانات الأساسية للبدء بإضافة الدروس</p>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowCreateModal(false);
                  setLimitError(null);
                }}
                className="w-8 h-8 rounded-xl text-muted hover:text-foreground hover:bg-surface-hover flex items-center justify-center transition-colors"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            {limitError && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-2xl text-rose-600 dark:text-rose-400 text-xs font-bold space-y-1">
                <p className="flex items-center gap-1.5 font-black">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>تعذر إنشاء المحاضرة</span>
                </p>
                <p className="opacity-90 leading-relaxed">{limitError}</p>
              </div>
            )}

            <div className="space-y-3.5">
              <div>
                <label htmlFor="new-course-title" className="block text-xs font-bold text-foreground mb-1.5">عنوان المحاضرة أو الكورس *</label>
                <input
                  id="new-course-title"
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="مثال: الباب الأول - الفيزياء الكهربية"
                  className="w-full bg-background border border-border-ui rounded-2xl px-4 py-2.5 text-xs font-medium focus:outline-none focus:border-primary-500 transition-colors shadow-2xs"
                />
              </div>

              <div>
                <label htmlFor="new-course-description" className="block text-xs font-bold text-foreground mb-1.5">وصف المحاضرة (اختياري)</label>
                <textarea
                  id="new-course-description"
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="اكتب نبذة ومحاور المحتوى العلمي..."
                  rows={2}
                  className="w-full bg-background border border-border-ui rounded-2xl px-4 py-2.5 text-xs font-medium focus:outline-none focus:border-primary-500 transition-colors shadow-2xs"
                />
              </div>

              <div>
                <label htmlFor="new-course-price" className="block text-xs font-bold text-foreground mb-1.5">سعر المحاضرة (بالجنيه المصري)</label>
                <input
                  id="new-course-price"
                  type="number"
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  placeholder="0 (مجانية)"
                  className="w-full bg-background border border-border-ui rounded-2xl px-4 py-2.5 text-xs font-medium focus:outline-none focus:border-primary-500 transition-colors shadow-2xs font-mono"
                />
              </div>

              {/* Cover Image Upload in Create Modal */}
              <div>
                <label className="block text-xs font-bold text-foreground mb-1.5 flex items-center justify-between">
                  <span>صورة غلاف المحاضرة (اختياري)</span>
                  <span className="text-[10px] text-muted">JPG, PNG, WebP (بحد أقصى 5MB)</span>
                </label>

                {newThumbnailPreview ? (
                  <div className="relative w-full h-36 rounded-2xl overflow-hidden border border-border-ui bg-black/5 group/newthumb">
                    <img
                      src={newThumbnailPreview}
                      alt="غلاف المحاضرة"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover/newthumb:opacity-100 transition-opacity flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => newThumbnailInputRef.current?.click()}
                        disabled={uploadingNewThumbnail}
                        className="px-3.5 py-1.5 bg-white text-slate-900 rounded-xl text-xs font-black shadow-md flex items-center gap-1.5 active:scale-95 transition-all"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>تغيير الصورة</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setNewThumbnailUrl(null);
                          setNewThumbnailPreview(null);
                        }}
                        disabled={uploadingNewThumbnail}
                        className="px-3.5 py-1.5 bg-rose-600 text-white rounded-xl text-xs font-black shadow-md flex items-center gap-1.5 active:scale-95 transition-all"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>إزالة</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    onClick={() => !uploadingNewThumbnail && newThumbnailInputRef.current?.click()}
                    className="w-full h-24 border-2 border-dashed border-border-ui hover:border-primary-500/50 rounded-2xl p-4 flex flex-col items-center justify-center text-center cursor-pointer transition-all hover:bg-primary-500/5"
                  >
                    {uploadingNewThumbnail ? (
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 border-2 border-primary-500/30 border-t-primary-600 rounded-full animate-spin"></div>
                        <span className="text-xs font-bold text-primary-600">جاري رفع الغلاف...</span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-1.5 text-muted">
                        <ImageIcon className="w-5 h-5 text-primary-600 dark:text-primary-400" />
                        <span className="text-xs font-bold text-foreground">اضغط لاختيار صورة الغلاف أو اسحبها هنا</span>
                      </div>
                    )}
                  </div>
                )}

                <input
                  ref={newThumbnailInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleUploadNewThumbnail(file);
                  }}
                />
              </div>
            </div>

            <div className="flex items-center gap-2.5 pt-3.5 border-t border-border-ui">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="flex-1 py-2.5 text-xs font-bold text-muted hover:bg-surface-hover rounded-2xl border border-border-ui transition-colors"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleCreateCourse}
                disabled={creating || !newTitle.trim()}
                className="flex-1 py-2.5 bg-primary-600 hover:bg-primary-700 active:scale-98 text-white font-black rounded-2xl text-xs shadow-xs disabled:opacity-50 transition-all"
              >
                {creating ? "جاري الإنشاء..." : "إنشاء وبدء إضافة الدروس"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ===== COURSE LIMIT MODAL ===== */}
      {showLimitModal && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[99999] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-surface border border-border-ui rounded-3xl p-6 sm:p-7 max-w-sm w-full shadow-2xl space-y-4 text-foreground text-center animate-in zoom-in-95 duration-150">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/60 flex items-center justify-center">
              <Zap className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-base font-black text-foreground">بلغت حد الدورات المتاحة للبيع</h3>
              <p className="text-xs text-muted leading-relaxed">
                باقتك الحالية <span className="font-bold text-foreground">({planLabel(planName)})</span> تسمح بحد أقصى{" "}
                <span className="font-bold text-foreground font-mono">
                  {planCoursesLimit === 1 ? "كورس واحد" : `${planCoursesLimit} كورسات`}
                </span>
                . أرشف دورة لإتاحة مكان للبيع أو اختر باقة بحد أعلى. يمكنك إنشاء مسودات دون استهلاك أماكن البيع.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowLimitModal(false)}
                className="flex-1 py-2.5 text-xs font-bold text-muted hover:bg-surface-hover rounded-2xl border border-border-ui transition-colors"
              >
                إغلاق
              </button>
              <Link
                href="/dashboard/subscription"
                className="flex-1 py-2.5 bg-primary-600 hover:bg-primary-700 text-white font-black rounded-2xl text-xs shadow-xs transition-all active:scale-98"
              >
                ترقية الباقة الآن
              </Link>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ===== CONFIRMATION MODAL ===== */}
      {confirmAction && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[99999] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-surface border border-border-ui rounded-3xl p-6 sm:p-7 max-w-sm w-full shadow-2xl space-y-4 text-foreground text-center animate-in zoom-in-95 duration-150">
            <div className="w-12 h-12 bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 rounded-2xl flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-black text-foreground">{confirmAction.title}</h3>
              <p className="text-xs text-muted leading-relaxed">{confirmAction.message}</p>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                disabled={pendingCourseId !== null}
                onClick={() => setConfirmAction(null)}
                className="flex-1 py-2.5 text-xs font-bold text-muted hover:bg-surface-hover rounded-2xl border border-border-ui transition-colors"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={pendingCourseId !== null}
                onClick={confirmAction.onConfirm}
                className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-black rounded-2xl text-xs shadow-xs transition-all active:scale-98"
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
