"use client";

import { useEffect, useState } from "react";
import api from "@/lib/api";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function CoursesListPage({ params }: { params: Promise<{ tenant: string }> }) {
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    params.then(() => undefined);
    fetchCourses();
  }, [params]);

  const fetchCourses = async () => {
    try {
      const res = await api.get("/courses");
      setCourses(res.data.courses || []);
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
  const [creating, setCreating] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{ title: string; message: string; actionText?: string; onConfirm: () => void } | null>(null);

  const [limitError, setLimitError] = useState<string | null>(null);

  const handleCreateCourse = async () => {
    if (!newTitle.trim()) return;
    setCreating(true);
    setLimitError(null);
    try {
      const res = await api.post("/courses", {
        title: newTitle.trim(),
        description: newDescription.trim(),
        price: Number(newPrice || 0),
        isPublished: false
      });
      if (res.data.course) {
        setShowCreateModal(false);
        setNewTitle("");
        setNewDescription("");
        setNewPrice("");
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
      <div className="w-16 h-16 border-4 border-emerald-500/30 border-t-emerald-600 rounded-full animate-spin"></div>
    </div>
  );

  return (
    <div className="space-y-8 max-w-6xl mx-auto text-slate-800">
      <header className="flex justify-between items-center bg-white p-8 rounded-[2.5rem] border border-slate-200/80 shadow-sm">
        <div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight">
            إدارة المحاضرات 📚
          </h1>
          <p className="text-slate-600 mt-2 font-medium">قم بإنشاء، تعديل، وإدارة جميع المحاضرات الخاصة بك.</p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white px-6 py-3.5 rounded-2xl font-bold text-sm shadow-md shadow-emerald-600/20 transition-all flex items-center gap-2"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" /></svg>
          محاضرة جديدة
        </button>
      </header>

      {courses.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-[2.5rem] border border-slate-200/80 shadow-sm">
          <h3 className="text-2xl font-black text-slate-900">لا توجد محاضرات بعد! 💡</h3>
          <p className="text-slate-500 mt-2 mb-6 font-medium">ابدأ بإنشاء أول محاضرة لك وانطلق في رحلتك التعليمية.</p>
          <button onClick={() => setShowCreateModal(true)} className="text-emerald-700 font-black text-base hover:underline">
            إنشاء محاضرتك الأولى الآن &rarr;
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {courses.map(course => (
            <div key={course.id} className="bg-white border border-slate-200/80 rounded-[2.5rem] p-6 md:p-8 shadow-sm hover:shadow-md transition-all group flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-start mb-4">
                  <div className={`px-3 py-1 rounded-full text-xs font-black border ${course.isPublished ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-50 text-slate-500 border-slate-200'}`}>
                    {course.isPublished ? 'منشور للطلاب ✓' : 'مسودة مخفية 🔒'}
                  </div>
                  <button onClick={() => handleDelete(course.id, course.title)} className="text-rose-400 hover:text-rose-600 hover:bg-rose-50 p-2 rounded-xl transition-colors" title="مسح الكورس">
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                  </button>
                </div>
                <h3 className="text-2xl font-black text-slate-900 mb-2 truncate">{course.title}</h3>
                <p className="text-slate-600 text-sm mb-4 line-clamp-2">{course.description || "لا يوجد وصف لهذه الدورة حتى الآن..."}</p>
                
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 mb-6 font-medium">
                  {(() => {
                    const totalLessons = (course.modules || []).reduce((acc: number, m: any) => acc + (m.lessons?.length || 0), 0);
                    return (
                      <>
                        <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 text-slate-700 px-3 py-1.5 rounded-xl font-bold">
                          <svg className="w-4 h-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>
                          <span>{course.modules?.length || 0} وحدات</span>
                        </div>
                        <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 text-slate-700 px-3 py-1.5 rounded-xl font-bold">
                          <svg className="w-4 h-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
                          <span>{totalLessons} دروس</span>
                        </div>
                        <div className="flex items-center gap-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1.5 rounded-xl font-bold ms-auto">
                          <span>{course.price ? `${course.price} ج.م` : 'مجانية'}</span>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>

              <div className="flex items-center gap-3 pt-4 border-t border-slate-100">
                <button
                  onClick={() => togglePublish(course.id, course.isPublished)}
                  className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-all border shadow-sm ${
                    course.isPublished 
                      ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100' 
                      : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                  }`}
                >
                  {course.isPublished ? 'إخفاء المحاضرة' : 'نشر المحاضرة'}
                </button>
                <Link
                  href={`/dashboard/courses/${course.id}`}
                  className="flex-1 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-xl text-xs font-bold text-center shadow-md shadow-emerald-600/10 hover:from-emerald-700 hover:to-teal-700 transition-all"
                >
                  تعديل وبناء المحتوى ✏️
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CREATE COURSE MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-md flex items-center justify-center p-6 animate-in fade-in">
          <div className="bg-white border border-slate-200 rounded-[2.5rem] p-8 md:p-10 max-w-lg w-full shadow-2xl space-y-6 text-slate-800">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="text-2xl font-black text-slate-900">إنشاء محاضرة جديدة 🚀</h3>
              <button 
                onClick={() => { setShowCreateModal(false); setLimitError(null); }}
                className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl"
              >
                ✕
              </button>
            </div>

            {limitError && (
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-rose-800 text-xs font-bold space-y-1">
                <p className="flex items-center gap-2 text-sm font-black text-rose-900">
                  <span>⚠️</span>
                  <span>تعذر إنشاء المحاضرة</span>
                </p>
                <p className="leading-relaxed opacity-90">{limitError}</p>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">عنوان المحاضرة *</label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="مثال: مقدمة في الفيزياء الحديثة"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">وصف المحاضرة</label>
                <textarea
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="اكتب نبذة مختصرة عن محتوى المحاضرة..."
                  rows={3}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">سعر المحاضرة (بالجنيه المصري)</label>
                <input
                  type="number"
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  placeholder="0 (مجانية)"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-5 py-3 text-sm font-bold text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleCreateCourse}
                disabled={creating || !newTitle.trim()}
                className="px-6 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-bold rounded-xl text-sm shadow-md disabled:opacity-50"
              >
                {creating ? "جاري الإنشاء..." : "إنشاء وبدء إضافة الدروس 🚀"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRMATION MODAL */}
      {confirmAction && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-md flex items-center justify-center p-6 animate-in fade-in">
          <div className="bg-white border border-slate-200 rounded-[2.5rem] p-8 max-w-md w-full shadow-2xl space-y-6 text-slate-800 text-center">
            <div className="w-16 h-16 bg-rose-50 border border-rose-200 text-rose-600 rounded-full flex items-center justify-center mx-auto text-2xl">
              ⚠️
            </div>
            <div>
              <h3 className="text-2xl font-black text-slate-900 mb-2">{confirmAction.title}</h3>
              <p className="text-sm font-medium text-slate-600 leading-relaxed">{confirmAction.message}</p>
            </div>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="flex-1 py-3 text-sm font-bold text-slate-600 hover:bg-slate-100 rounded-xl border border-slate-200"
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
        </div>
      )}
    </div>
  );
}
