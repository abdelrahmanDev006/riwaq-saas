"use client";

import { useEffect, useState, useRef } from "react";
import { createPortal } from "react-dom";
import api from "@/lib/api";
import { resolveStorageUrl } from "@/lib/storage";
import Link from "next/link";
import { useRouter } from "next/navigation";
import PaginationBar from "@/components/PaginationBar";
import { Image as ImageIcon, Camera, Trash2, Sparkles } from "lucide-react";

export default function CoursesListPage() {
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [meta, setMeta] = useState({ page: 1, limit: 50, total: 0 });
  const router = useRouter();

  useEffect(() => {
    fetchCourses();
    fetchPlanLimit();
  }, []);

  const fetchPlanLimit = async () => {
    try {
      const res = await api.get("/tenant/stats");
      setPlanName(res.data?.tenant?.plan || "FREE");
      setPlanCoursesLimit(res.data?.usage?.coursesLimit ?? 999);
    } catch {
      // Non-critical: fall back to not blocking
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

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [newThumbnailUrl, setNewThumbnailUrl] = useState<string | null>(null);
  const [newThumbnailPreview, setNewThumbnailPreview] = useState<string | null>(null);
  const [uploadingNewThumbnail, setUploadingNewThumbnail] = useState(false);
  const newThumbnailInputRef = useRef<HTMLInputElement | null>(null);

  const [creating, setCreating] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{ title: string; message: string; actionText?: string; onConfirm: () => void } | null>(null);
  const [showLimitModal, setShowLimitModal] = useState(false);
  const [planName, setPlanName] = useState("FREE");
  const [planCoursesLimit, setPlanCoursesLimit] = useState(999);

  const [limitError, setLimitError] = useState<string | null>(null);

  const planLabel = (plan: string) => {
    switch (plan) {
      case "PRO":
        return "الاحترافية";
      case "BASIC":
        return "الأساسية";
      case "ENTERPRISE":
        return "الذهبية";
      default:
        return "المجانية";
    }
  };

  const atCourseLimit = planCoursesLimit < 999 && courses.length >= planCoursesLimit;

  const handleOpenCreate = () => {
    if (atCourseLimit) {
      setShowLimitModal(true);
      return;
    }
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
      setNewThumbnailPreview(URL.createObjectURL(file));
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
        isPublished: false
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

  const handleDelete = (id: string, title: string) => {
    setConfirmAction({
      title: "حذف المحاضرة",
      message: `هل أنت تأكد من رغبتك في حذف محاضرة "${title}" بجميع محتوياتها؟ لا يمكن التراجع عن هذا الإجراء.`,
      actionText: "حذف المحاضرة",
      onConfirm: async () => {
        try {
          await api.delete(`/courses/${id}`);
          window.dispatchEvent(new Event("riwaq:planUpdated"));
          setCourses(prev => prev.filter(c => c.id !== id));
        } catch (error) {
          console.error("Failed to delete course", error);
        } finally {
          setConfirmAction(null);
        }
      }
    });
  };

  const togglePublish = async (id: string, currentState: boolean) => {
    try {
      await api.put(`/courses/${id}`, { isPublished: !currentState });
      setCourses(prev => prev.map(c => c.id === id ? { ...c, isPublished: !currentState } : c));
    } catch (error) {
      console.error("Failed to toggle publish state", error);
    }
  };

  if (loading) return (
    <div className="flex h-96 items-center justify-center">
      <div className="w-16 h-16 border-4 border-primary-500/30 border-t-primary-600 rounded-full animate-spin"></div>
    </div>
  );

  return (
    <div className="space-y-8 max-w-6xl mx-auto text-foreground relative">
      <div className="absolute inset-0 bg-mesh opacity-10 mix-blend-overlay pointer-events-none rounded-[3rem]"></div>
      <header className="flex justify-between items-center bg-surface p-8 rounded-[2.5rem] border border-border-ui shadow-sm glass-panel">
        <div>
          <h1 className="text-3xl font-black text-foreground tracking-tight">
            إدارة المحاضرات
          </h1>
          <p className="text-muted mt-2 font-medium">قم بإنشاء، تعديل، وإدارة جميع المحاضرات الخاصة بك.</p>
        </div>
        <button
          onClick={handleOpenCreate}
          className="gradient-primary hover:gradient-primary-hover text-white px-6 py-3.5 rounded-[2rem] font-bold text-sm shadow-md shadow-primary-500/20 transition-all flex items-center gap-2"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" /></svg>
          محاضرة جديدة
        </button>
      </header>

      {courses.length === 0 ? (
        <div className="text-center py-20 bg-surface rounded-[2.5rem] border border-border-ui shadow-sm glass-panel">
          <h3 className="text-2xl font-black text-foreground">لا توجد محاضرات بعد!</h3>
          <p className="text-muted mt-2 mb-6 font-medium">ابدأ بإنشاء أول محاضرة لك وانطلق في رحلتك التعليمية.</p>
          <button onClick={handleOpenCreate} className="text-success-500 font-black text-base hover:underline">
            إنشاء محاضرتك الأولى الآن &rarr;
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {courses.map(course => (
            <div key={course.id} className="bg-surface border border-border-ui rounded-[2.5rem] p-6 md:p-8 shadow-sm hover:shadow-md transition-all group flex flex-col justify-between glass-panel overflow-hidden">
              <div>
                {/* Course Cover Image Banner */}
                {course.thumbnailUrl && resolveStorageUrl(course.thumbnailUrl) ? (
                  <div className="relative w-full h-44 rounded-2xl overflow-hidden mb-5 border border-border-ui/60 bg-black/5">
                    <img 
                      src={resolveStorageUrl(course.thumbnailUrl)!} 
                      alt={course.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute top-3 right-3">
                      <div className={`px-3 py-1 rounded-full text-xs font-black backdrop-blur-md border shadow-xs ${course.isPublished ? 'bg-success-500/90 text-white border-success-400' : 'bg-slate-900/80 text-white border-white/20'}`}>
                        {course.isPublished ? 'منشور للطلاب ✓' : 'مسودة مخفية'}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex justify-between items-start mb-4">
                    <div className={`px-3 py-1 rounded-full text-xs font-black border ${course.isPublished ? 'bg-success-500/10 text-success-500 border-success-500/20' : 'bg-background text-muted border-border-ui'}`}>
                      {course.isPublished ? 'منشور للطلاب ✓' : 'مسودة مخفية'}
                    </div>
                    <button onClick={() => handleDelete(course.id, course.title)} className="text-rose-400 hover:text-danger-500 hover:bg-danger-500/10 p-2 rounded-xl transition-colors" title="مسح الكورس">
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                    </button>
                  </div>
                )}

                {course.thumbnailUrl && resolveStorageUrl(course.thumbnailUrl) && (
                  <div className="flex justify-end mb-2">
                    <button onClick={() => handleDelete(course.id, course.title)} className="text-rose-400 hover:text-danger-500 hover:bg-danger-500/10 p-1.5 rounded-xl transition-colors" title="مسح الكورس">
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                    </button>
                  </div>
                )}

                <h3 className="text-2xl font-black text-foreground mb-2 truncate">{course.title}</h3>
                <p className="text-muted text-sm mb-4 line-clamp-2">{course.description || "لا يوجد وصف لهذه الدورة حتى الآن..."}</p>
                
                <div className="flex flex-wrap items-center gap-3 text-xs text-muted mb-6 font-medium">
                  {(() => {
                    const totalLessons = (course.modules || []).reduce(
                      (acc: number, m: any) => acc + (m._count?.lessons || 0),
                      0
                    );
                    return (
                      <>
                        <div className="flex items-center gap-1.5 bg-background border border-border-ui text-muted px-3 py-1.5 rounded-xl font-bold">
                          <svg className="w-4 h-4 text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>
                          <span>{course.modules?.length || 0} وحدات</span>
                        </div>
                        <div className="flex items-center gap-1.5 bg-background border border-border-ui text-muted px-3 py-1.5 rounded-xl font-bold">
                          <svg className="w-4 h-4 text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
                          <span>{totalLessons} دروس</span>
                        </div>
                        <div className="flex items-center gap-1.5 bg-success-500/10 text-success-500 border border-success-500/20 px-3 py-1.5 rounded-xl font-bold ms-auto">
                          <span>{course.price ? `${course.price} ج.م` : 'مجانية'}</span>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>

              <div className="flex items-center gap-3 pt-4 border-t border-border-ui">
                <button
                  onClick={() => togglePublish(course.id, course.isPublished)}
                  className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-all border shadow-sm ${
                    course.isPublished 
                      ? 'bg-warning-500/10 text-warning-500 border-warning-500/20 hover:bg-amber-100' 
                      : 'bg-success-500/10 text-success-500 border-success-500/20 hover:bg-success-500/20'
                  }`}
                >
                  {course.isPublished ? 'إخفاء المحاضرة' : 'نشر المحاضرة'}
                </button>
                <Link
                  href={`/dashboard/courses/${course.id}`}
                  className="flex-1 py-2.5 gradient-primary text-white rounded-xl text-xs font-bold text-center shadow-md shadow-primary-500/20 hover:gradient-primary-hover transition-all"
                >
                  تعديل وبناء المحتوى
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      <PaginationBar meta={meta} onPageChange={(p) => fetchCourses(p)} />

      {/* COURSE LIMIT MODAL */}
      {showLimitModal && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[100] bg-slate-900/40 backdrop-blur-md flex items-center justify-center p-6 animate-in fade-in">
          <div className="bg-surface border border-border-ui rounded-[2.5rem] p-8 max-w-md w-full shadow-2xl space-y-6 text-foreground text-center glass-panel">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-warning-500/10 text-warning-600 border border-warning-500/20 flex items-center justify-center"><svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg></div>
            <div className="space-y-2">
              <h3 className="text-2xl font-black text-foreground">لا يمكنك إضافة كورس آخر</h3>
              <p className="text-sm font-medium text-muted leading-relaxed">
                باقتك الحالية <span className="font-black text-foreground">{planLabel(planName)}</span> تسمح بحد أقصى{" "}
                <span className="font-black text-foreground">{planCoursesLimit === 1 ? "كورس واحد" : `${planCoursesLimit} كورسات`}</span>.
                قم بترقية باقتك لإضافة المزيد من المحاضرات.
              </p>
            </div>
            <div className="flex items-center justify-center gap-3 pt-2">
              <Link
                href="/dashboard/subscription"
                className="flex-1 py-3 gradient-primary hover:gradient-primary-hover text-white font-black rounded-xl text-sm shadow-md shadow-primary-500/20"
              >
                ترقية الباقة الآن
              </Link>
              <button
                type="button"
                onClick={() => setShowLimitModal(false)}
                className="flex-1 py-3 text-sm font-bold text-muted hover:bg-surface-hover rounded-xl border border-border-ui"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* CREATE COURSE MODAL */}
      {showCreateModal && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[100] bg-slate-900/40 backdrop-blur-md flex items-center justify-center p-6 animate-in fade-in">
          <div className="bg-surface border border-border-ui rounded-[2.5rem] p-8 md:p-10 max-w-lg w-full shadow-2xl space-y-6 text-foreground glass-panel">
            <div className="flex items-center justify-between border-b border-border-ui pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-primary-500/10 border border-primary-500/20 text-primary-600 flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <h3 className="text-2xl font-black text-foreground">إنشاء محاضرة جديدة</h3>
              </div>
              <button 
                onClick={() => { setShowCreateModal(false); setLimitError(null); }}
                className="p-2 text-muted hover:text-muted hover:bg-surface-hover rounded-xl"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>

            {limitError && (
              <div className="p-4 bg-danger-500/10 border border-danger-500/20 rounded-[2rem] text-danger-500 text-xs font-bold space-y-1">
                <p className="flex items-center gap-2 text-sm font-black text-rose-900">
                  <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" /></svg>
                  <span>تعذر إنشاء المحاضرة</span>
                </p>
                <p className="leading-relaxed opacity-90">{limitError}</p>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-muted mb-1.5">عنوان المحاضرة *</label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="مثال: مقدمة في الفيزياء الحديثة"
                  className="w-full bg-background border border-border-ui rounded-xl px-4 py-3 text-sm text-foreground focus:outline-none focus:border-primary-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-muted mb-1.5">وصف المحاضرة (اختياري)</label>
                <textarea
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="اكتب نبذة مختصرة عن محتوى المحاضرة..."
                  rows={2}
                  className="w-full bg-background border border-border-ui rounded-xl px-4 py-3 text-sm text-foreground focus:outline-none focus:border-primary-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-muted mb-1.5">سعر المحاضرة (بالجنيه المصري)</label>
                <input
                  type="number"
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  placeholder="0 (مجانية)"
                  className="w-full bg-background border border-border-ui rounded-xl px-4 py-3 text-sm text-foreground focus:outline-none focus:border-primary-600"
                />
              </div>

              {/* Cover Image Upload in Create Modal */}
              <div>
                <label className="block text-xs font-bold text-muted mb-1.5 flex items-center justify-between">
                  <span>صورة غلاف المحاضرة (اختياري)</span>
                  <span className="text-[10px] text-muted">JPG, PNG, WebP (بحد أقصى 5MB)</span>
                </label>
                
                {newThumbnailPreview ? (
                  <div className="relative w-full h-36 rounded-xl overflow-hidden border border-border-ui bg-black/5 group/newthumb">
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
                        className="px-3 py-1.5 bg-white text-slate-900 rounded-xl text-xs font-black shadow-md flex items-center gap-1.5"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>تغيير</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setNewThumbnailUrl(null);
                          setNewThumbnailPreview(null);
                        }}
                        disabled={uploadingNewThumbnail}
                        className="px-3 py-1.5 bg-rose-600 text-white rounded-xl text-xs font-black shadow-md flex items-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>إزالة</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div 
                    onClick={() => !uploadingNewThumbnail && newThumbnailInputRef.current?.click()}
                    className="w-full h-24 border-2 border-dashed border-border-ui hover:border-primary-500/50 rounded-xl p-3 flex flex-col items-center justify-center text-center cursor-pointer transition-all hover:bg-primary-50/20"
                  >
                    {uploadingNewThumbnail ? (
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 border-2 border-primary-500/30 border-t-primary-600 rounded-full animate-spin"></div>
                        <span className="text-xs font-bold text-primary-600">جاري رفع الغلاف...</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 text-muted">
                        <ImageIcon className="w-4 h-4 text-primary-600" />
                        <span className="text-xs font-bold text-foreground">اضغط لاختيار صورة غلاف المحاضرة</span>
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

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-border-ui">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-5 py-3 text-sm font-bold text-muted hover:bg-surface-hover rounded-xl"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleCreateCourse}
                disabled={creating || !newTitle.trim()}
                className="px-6 py-3 gradient-primary text-white font-bold rounded-xl text-sm shadow-md disabled:opacity-50"
              >
                {creating ? "جاري الإنشاء..." : "إنشاء وبدء إضافة الدروس"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* CONFIRMATION MODAL */}
      {confirmAction && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[100] bg-slate-900/40 backdrop-blur-md flex items-center justify-center p-6 animate-in fade-in">
          <div className="bg-surface border border-border-ui rounded-[2.5rem] p-8 max-w-md w-full shadow-2xl space-y-6 text-foreground text-center glass-panel">
            <div className="w-16 h-16 bg-danger-500/10 border border-danger-500/20 text-danger-500 rounded-full flex items-center justify-center mx-auto"><svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" /></svg></div>
            <div>
              <h3 className="text-2xl font-black text-foreground mb-2">{confirmAction.title}</h3>
              <p className="text-sm font-medium text-muted leading-relaxed">{confirmAction.message}</p>
            </div>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="flex-1 py-3 text-sm font-bold text-muted hover:bg-surface-hover rounded-xl border border-border-ui glass-panel"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={confirmAction.onConfirm}
                className="flex-1 py-3 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl text-sm shadow-md"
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
