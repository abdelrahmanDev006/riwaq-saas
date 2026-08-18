"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import api from "@/lib/api";
import PaginationBar from "@/components/PaginationBar";

export default function StudentsPage() {
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [meta, setMeta] = useState({ page: 1, limit: 50, total: 0 });

  // Edit Modal State
  const [editingStudent, setEditingStudent] = useState<any | null>(null);
  const [editForm, setEditForm] = useState({ firstName: "", lastName: "", email: "", phone: "" });
  const [saveLoading, setSaveLoading] = useState(false);

  // Center Modal Notification & Confirmation State
  const [modalState, setModalState] = useState<{ title: string, message: string, type: "success" | "error" | "info" } | null>(null);
  const [confirmAction, setConfirmAction] = useState<{ title: string, message: string, actionText?: string, onConfirm: () => void } | null>(null);

  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    setMounted(true);
    fetchStudents(1, "");
  }, []);

  const fetchStudents = async (p = 1, query = searchQuery) => {
    try {
      const meRes = await api.get("/auth/me");
      const role = meRes.data?.user?.role;

      if (role !== "TENANT_ADMIN") {
        window.location.href = "/login";
        return;
      }

      const qParam = query.trim() ? `&q=${encodeURIComponent(query.trim())}` : "";
      const res = await api.get(`/students?page=${p}&limit=50${qParam}`);
      setStudents(res.data.students || []);
      if (res.data.meta) setMeta(res.data.meta);
    } catch (error: any) {
      console.error("Failed to fetch students", error);
      if (error.response?.status === 401 || error.response?.status === 403) {
        window.location.href = "/login";
      }
    } finally {
      setLoading(false);
    }
  };

  // Toggle Suspend / Activate
  const toggleStudentStatus = async (studentId: string) => {
    setProcessingId(studentId);
    try {
      const res = await api.post(`/students/${studentId}/toggle-status`);
      const isSuspended = res.data.isSuspended;

      setStudents(prev => prev.map(s => {
        if (s.id === studentId) {
          const updatedEnrollments = (s.enrollments || []).map((e: any) => ({ ...e, status: isSuspended ? "SUSPENDED" : "ACTIVE" }));
          return { ...s, isSuspended, enrollments: updatedEnrollments };
        }
        return s;
      }));

      setModalState({
        title: isSuspended ? "تم إيقاف الطالب مؤقتاً" : "تم إعادة التنشيط بنجاح",
        message: isSuspended ? "تم إيقاف حساب الطالب مؤقتاً ولن يستطيع الوصول للمحاضرات." : "تم تنشيط حساب الطالب بنجاح ويمكنه الآن الدخول للمحاضرات.",
        type: isSuspended ? "info" : "success"
      });
    } catch (error: any) {
      console.error("Failed to toggle status", error);
      setModalState({
        title: "حدث خطأ",
        message: error.response?.data?.error || "حدث خطأ أثناء تغيير حالة الطالب.",
        type: "error"
      });
    } finally {
      setProcessingId(null);
    }
  };

  // Open Edit Modal
  const handleStartEdit = (student: any) => {
    setEditingStudent(student);
    setEditForm({
      firstName: student.firstName || "",
      lastName: student.lastName || "",
      email: student.email || "",
      phone: student.phone || ""
    });
  };

  // Save Edit Student
  const handleSaveEdit = async () => {
    if (!editingStudent) return;
    setSaveLoading(true);
    try {
      await api.put(`/students/${editingStudent.id}`, editForm);
      setStudents(prev => prev.map(s => s.id === editingStudent.id ? { ...s, ...editForm } : s));
      setEditingStudent(null);
      setModalState({
        title: "تم تحديث البيانات",
        message: "تم حفظ التعديلات الجديدة للطالب بنجاح.",
        type: "success"
      });
    } catch (error: any) {
      console.error("Failed to update student", error);
      setModalState({
        title: "حدث خطأ",
        message: error.response?.data?.error || "حدث خطأ أثناء تعديل بيانات الطالب.",
        type: "error"
      });
    } finally {
      setSaveLoading(false);
    }
  };

  // Delete Student
  const handleDeleteStudent = (studentId: string, studentName: string) => {
    setConfirmAction({
      title: "حذف حساب طالب",
      message: `هل أنت تأكد من رغبتك في حذف الطالب (${studentName}) نهائياً من الأكاديمية؟ لا يمكن التراجع عن هذا الإجراء.`,
      actionText: "حذف نهائياً",
      onConfirm: async () => {
        setConfirmAction(null);
        setProcessingId(studentId);
        try {
          await api.delete(`/students/${studentId}`);
          setStudents(prev => prev.filter(s => s.id !== studentId));
          setModalState({
            title: "تم حذف الطالب",
            message: `تم مسح الطالب ${studentName} بنجاح.`,
            type: "success"
          });
        } catch (error: any) {
          console.error("Failed to delete student", error);
          setModalState({
            title: "حدث خطأ",
            message: error.response?.data?.error || "حدث خطأ أثناء حذف الطالب.",
            type: "error"
          });
        } finally {
          setProcessingId(null);
        }
      }
    });
  };

  if (loading) return (
    <div className="flex h-96 items-center justify-center">
      <div className="w-16 h-16 border-4 border-primary-500/30 border-t-primary-600 rounded-full animate-spin"></div>
    </div>
  );

  return (
    <div className="space-y-8 pb-24 text-foreground font-sans relative">
      <div className="absolute inset-0 bg-mesh opacity-10 mix-blend-overlay pointer-events-none rounded-[3rem]"></div>
      <header>
        <h1 className="text-4xl font-black text-foreground tracking-tight">إدارة الطلاب</h1>
        <p className="text-base text-muted font-medium mt-2">إدارة طلاب أكاديميتك ومتابعة التسجيلات والتحكم بالحسابات.</p>
      </header>

      <div className="bg-surface rounded-[2.5rem] p-8 md:p-10 border border-border-ui shadow-sm overflow-hidden glass-panel">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <h2 className="text-2xl font-black text-foreground flex items-center gap-3">
            قائمة الطلاب المسجلين
            <span className="text-xs font-bold bg-success-500/10 text-success-500 px-4 py-1.5 rounded-full border border-success-500/20">
              {students.length} طالب
            </span>
          </h2>

          <div className="relative max-w-md w-full">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                fetchStudents(1, e.target.value);
              }}
              placeholder="ابحث بالاسم، البريد، رقم الهاتف، أو كود الطالب (مثال: STU-12345)..."
              className="w-full bg-background border border-border-ui rounded-xl px-4 py-2.5 text-xs text-foreground placeholder:text-muted focus:outline-none focus:border-primary-500"
            />
            {searchQuery && (
              <button
                onClick={() => {
                  setSearchQuery("");
                  fetchStudents(1, "");
                }}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground text-xs font-black"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse">
            <thead>
              <tr className="border-b border-border-ui text-muted text-sm">
                <th className="py-4 px-6 font-bold text-start whitespace-nowrap">الطالب وكوده</th>
                <th className="py-4 px-6 font-bold text-start whitespace-nowrap">الدورة</th>
                <th className="py-4 px-6 font-bold text-center whitespace-nowrap">تاريخ الانضمام</th>
                <th className="py-4 px-6 font-bold text-center whitespace-nowrap">الحالة</th>
                <th className="py-4 px-6 font-bold text-end whitespace-nowrap">الإجراءات والتحكم</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {students.map(student => {
                const isSuspended = student.isSuspended || (student.enrollments && student.enrollments.some((e: any) => e.status === "SUSPENDED"));

                return (
                  <tr key={student.id} className="hover:bg-background transition-colors">
                    <td className="py-5 px-6 whitespace-nowrap">
                      <div className="flex flex-col items-start gap-1">
                        <span className="text-foreground font-black text-base">{student.firstName} {student.lastName}</span>
                        {student.studentCode && (
                          <span className="text-[11px] font-black text-primary-600 dark:text-primary-400 dir-ltr bg-primary-500/10 px-2.5 py-0.5 rounded-lg border border-primary-500/20 font-mono">
                            {student.studentCode}
                          </span>
                        )}
                        <span className="text-muted font-bold text-xs">{student.email}</span>
                        {student.phone && (
                          <span className="text-muted/80 font-bold text-[11px]" dir="ltr">{student.phone}</span>
                        )}
                      </div>
                    </td>
                    <td className="py-5 px-6">
                      {student.enrollments && student.enrollments.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5 max-w-xs">
                          {student.enrollments.map((enrollment: any) => (
                            <div key={enrollment.id} className="inline-flex items-center gap-1.5 bg-background text-foreground border border-border-ui px-3 py-1 rounded-xl text-xs font-bold">
                              <span className="w-1.5 h-1.5 rounded-full bg-success-500/100 shrink-0"></span>
                              <span className="truncate max-w-[160px]">{enrollment.course?.title || "دورة دراسية"}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-muted text-xs font-bold bg-surface-hover px-3 py-1 rounded-xl">غير مشترك</span>
                      )}
                    </td>
                    <td className="py-5 px-6 text-center text-muted font-bold text-sm whitespace-nowrap">
                      {new Date(student.createdAt).toLocaleDateString("ar-EG")}
                    </td>
                    <td className="py-5 px-6 text-center whitespace-nowrap">
                      {isSuspended ? (
                        <span className="inline-flex items-center gap-1.5 bg-danger-500/10 text-danger-600 dark:text-danger-400 border border-danger-500/20 px-3 py-1.5 rounded-full text-xs font-black shadow-sm">
                          موقوف مؤقتاً
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 bg-success-500/10 text-success-600 dark:text-success-400 border border-success-500/20 px-3 py-1.5 rounded-full text-xs font-black shadow-sm">
                          نشط
                        </span>
                      )}
                    </td>
                    <td className="py-5 px-6 text-end whitespace-nowrap">
                      <div className="flex items-center justify-end gap-2">

                        {/* Toggle Suspend Button */}
                        <button
                          onClick={() => toggleStudentStatus(student.id)}
                          disabled={processingId === student.id}
                          className={`px-4 py-2 rounded-xl font-bold transition-all disabled:opacity-50 text-xs border shadow-sm ${isSuspended ? 'gradient-primary text-white border-primary-600 hover:gradient-primary-hover' : 'bg-warning-500/10 text-warning-600 border-warning-500/20 hover:bg-warning-500/20'}`}
                        >
                          {processingId === student.id ? "جاري..." : isSuspended ? "تنشيط الحساب" : "إيقاف مؤقت"}
                        </button>

                        {/* Edit Button */}
                        <button
                          onClick={() => handleStartEdit(student)}
                          disabled={processingId === student.id}
                          className="px-3.5 py-2 bg-surface-hover hover:bg-surface-hover/80 text-foreground border border-border-ui rounded-xl font-bold text-xs transition-colors shadow-sm inline-flex items-center gap-1.5"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                          تعديل
                        </button>

                        {/* Delete Button */}
                        <button
                          onClick={() => handleDeleteStudent(student.id, `${student.firstName} ${student.lastName}`)}
                          disabled={processingId === student.id}
                          className="px-3.5 py-2 bg-danger-500/10 text-danger-600 border border-danger-500/20 rounded-xl font-bold text-xs hover:bg-danger-500/20 transition-colors shadow-sm inline-flex items-center gap-1.5"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                          حذف
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <PaginationBar meta={meta} onPageChange={(p) => fetchStudents(p)} />

          {students.length === 0 && (
            <div className="text-center py-12">
              <p className="text-muted font-bold text-base">لا يوجد طلاب مسجلين حتى الآن.</p>
            </div>
          )}
        </div>
      </div>

      {/* Edit Student Modal */}
      {editingStudent && mounted && createPortal(
        <div className="fixed inset-0 z-[9999] bg-slate-900/40 backdrop-blur-md flex items-center justify-center p-6 animate-in fade-in">
          <div className="bg-surface rounded-[2.5rem] p-8 md:p-10 max-w-md w-full shadow-2xl space-y-6 border border-border-ui text-foreground relative glass-panel">
            <div className="flex justify-between items-center border-b border-border-ui pb-4">
              <h3 className="text-2xl font-black text-foreground">تعديل بيانات الطالب</h3>
              <button
                onClick={() => setEditingStudent(null)}
                className="w-8 h-8 rounded-full bg-surface-hover text-muted hover:text-muted flex items-center justify-center transition-colors"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-muted mb-1.5 block">الاسم الأول *</label>
                <input
                  type="text"
                  value={editForm.firstName}
                  onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })}
                  className="w-full bg-background border border-border-ui rounded-xl px-4 py-3 text-foreground font-medium text-sm focus:outline-none focus:border-primary-600"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-muted mb-1.5 block">الاسم الأخير / العائلة *</label>
                <input
                  type="text"
                  value={editForm.lastName}
                  onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })}
                  className="w-full bg-background border border-border-ui rounded-xl px-4 py-3 text-foreground font-medium text-sm focus:outline-none focus:border-primary-600"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-muted mb-1.5 block">البريد الإلكتروني *</label>
                <input
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  className="w-full bg-background border border-border-ui rounded-xl px-4 py-3 text-foreground font-medium text-sm focus:outline-none focus:border-primary-600"
                  dir="ltr"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-muted block uppercase tracking-wider ms-1">رقم الموبايل</label>
                <input
                  type="text"
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className="w-full mt-1.5 bg-background border border-border-ui rounded-xl px-4 py-2.5 text-sm font-medium focus:outline-none focus:border-primary-500 transition-colors"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 pt-6 border-t border-border-ui/50">
              <button
                onClick={() => setEditingStudent(null)}
                className="px-5 py-3 text-sm font-bold text-muted hover:bg-surface-hover rounded-xl"
              >
                إلغاء
              </button>
              <button
                onClick={handleSaveEdit}
                disabled={saveLoading}
                className="px-6 py-3 gradient-primary text-white font-bold rounded-xl text-sm shadow-md disabled:opacity-50"
              >
                {saveLoading ? "جاري الحفظ..." : "حفظ التغييرات"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Center Modal Notification Overlay */}
      {modalState && mounted && createPortal(
        <div className="fixed inset-0 z-[99999] bg-black/50 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-surface rounded-[2rem] p-8 max-w-sm w-full shadow-2xl border border-border-ui text-center space-y-5 glass-panel">
            <div className={`w-16 h-16 rounded-[2rem] mx-auto flex items-center justify-center border shadow-sm ${
              modalState.type === "success" ? "bg-success-500/10 text-success-500 border-success-500/20" :
              modalState.type === "error" ? "bg-danger-500/10 text-danger-500 border-danger-500/20" :
              "bg-warning-500/10 text-warning-500 border-warning-500/20"
            }`}>
              {modalState.type === "success" ? (
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7"></path></svg>
              ) : modalState.type === "error" ? (
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12"></path></svg>
              ) : (
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>
              )}
            </div>

            <div>
              <h3 className="text-xl font-black text-foreground">{modalState.title}</h3>
              <p className="text-xs font-medium text-muted mt-2 leading-relaxed">{modalState.message}</p>
            </div>

            <button
              onClick={() => setModalState(null)}
              className="w-full py-3.5 bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-[2rem] text-sm transition-all shadow-lg shadow-primary-500/20"
            >
              حسناً، فهمت
            </button>
          </div>
        </div>,
        document.body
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

    </div>
  );
}
