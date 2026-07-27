"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import api from "@/lib/api";

export default function StudentsPage() {
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  // Edit Modal State
  const [editingStudent, setEditingStudent] = useState<any | null>(null);
  const [editForm, setEditForm] = useState({ firstName: "", lastName: "", email: "" });
  const [saveLoading, setSaveLoading] = useState(false);

  // Center Modal Notification & Confirmation State
  const [modalState, setModalState] = useState<{ title: string, message: string, type: "success" | "error" | "info" } | null>(null);
  const [confirmAction, setConfirmAction] = useState<{ title: string, message: string, actionText?: string, onConfirm: () => void } | null>(null);

  useEffect(() => {
    setMounted(true);
    fetchStudents();
  }, []);

	  const fetchStudents = async () => {
	    try {
	      const meRes = await api.get("/auth/me");
	      const role = meRes.data?.user?.role;

	      if (role !== "TENANT_ADMIN") {
	        window.location.href = "/login";
	        return;
	      }

      const res = await api.get("/students");
      setStudents(res.data.students || []);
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
        title: isSuspended ? "تم إيقاف الطالب مؤقتاً 🛑" : "تم إعادة التنشيط بنجاح 🎉",
        message: isSuspended ? "تم إيقاف حساب الطالب مؤقتاً ولن يستطيع الوصول للمحاضرات." : "تم تنشيط حساب الطالب بنجاح ويمكنه الآن الدخول للمحاضرات.",
        type: isSuspended ? "info" : "success"
      });
    } catch (error: any) {
      console.error("Failed to toggle status", error);
      setModalState({
        title: "حدث خطأ ⚠️",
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
      email: student.email || ""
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
        title: "تم تحديث البيانات ✨",
        message: "تم حفظ التعديلات الجديدة للطالب بنجاح.",
        type: "success"
      });
    } catch (error: any) {
      console.error("Failed to update student", error);
      setModalState({
        title: "حدث خطأ ⚠️",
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
            title: "تم حذف الطالب 🗑️",
            message: `تم مسح الطالب ${studentName} بنجاح.`,
            type: "success"
          });
        } catch (error: any) {
          console.error("Failed to delete student", error);
          setModalState({
            title: "حدث خطأ ⚠️",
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
      <div className="w-16 h-16 border-4 border-emerald-500/30 border-t-emerald-600 rounded-full animate-spin"></div>
    </div>
  );

  return (
    <div className="space-y-8 pb-24 text-slate-800 font-sans">
      <header>
        <h1 className="text-4xl font-black text-slate-900 tracking-tight">إدارة الطلاب 👨‍🎓</h1>
        <p className="text-base text-slate-600 font-medium mt-2">إدارة طلاب أكاديميتك ومتابعة التسجيلات والتحكم بالحسابات.</p>
      </header>

      <div className="bg-white rounded-[2.5rem] p-8 md:p-10 border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="flex justify-between items-center mb-8">
          <h2 className="text-2xl font-black text-slate-900 flex items-center gap-3">
            قائمة الطلاب المسجلين
            <span className="text-xs font-bold bg-emerald-50 text-emerald-700 px-4 py-1.5 rounded-full border border-emerald-200">
              {students.length} طالب
            </span>
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 text-sm">
                <th className="py-4 px-6 font-bold text-start">الطالب</th>
                <th className="py-4 px-6 font-bold text-start">الدورة</th>
                <th className="py-4 px-6 font-bold text-center">تاريخ الانضمام</th>
                <th className="py-4 px-6 font-bold text-center">الحالة</th>
                <th className="py-4 px-6 font-bold text-end">الإجراءات والتحكم</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {students.map(student => {
                const isSuspended = student.isSuspended || (student.enrollments && student.enrollments.some((e: any) => e.status === "SUSPENDED"));

                return (
                  <tr key={student.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-5 px-6">
                      <div className="flex flex-col">
                        <span className="text-slate-900 font-black text-base whitespace-nowrap">{student.firstName} {student.lastName}</span>
                        <span className="text-slate-500 font-medium text-xs mt-0.5 whitespace-nowrap" dir="ltr">{student.email}</span>
                      </div>
                    </td>
                    <td className="py-5 px-6">
                      {student.enrollments && student.enrollments.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5 max-w-xs">
                          {student.enrollments.map((enrollment: any) => (
                            <div key={enrollment.id} className="inline-flex items-center gap-1.5 bg-slate-50 text-slate-800 border border-slate-200 px-3 py-1 rounded-xl text-xs font-bold">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></span>
                              <span className="truncate max-w-[160px]">{enrollment.course?.title || "دورة دراسية"}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-slate-400 text-xs font-bold bg-slate-100 px-3 py-1 rounded-xl">غير مشترك</span>
                      )}
                    </td>
                    <td className="py-5 px-6 text-center text-slate-600 font-bold text-sm">
                      {new Date(student.createdAt).toLocaleDateString("ar-EG")}
                    </td>
                    <td className="py-5 px-6 text-center">
                      {isSuspended ? (
                        <span className="inline-flex items-center gap-2 bg-rose-50 text-rose-700 border border-rose-200 px-4 py-1.5 rounded-full text-xs font-black">
                          موقوف مؤقتاً
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-2 bg-emerald-50 text-emerald-700 border border-emerald-200 px-4 py-1.5 rounded-full text-xs font-black">
                          نشط
                        </span>
                      )}
                    </td>
                    <td className="py-5 px-6 text-end">
                      <div className="flex items-center justify-end gap-2">

                        {/* Toggle Suspend Button */}
                        <button
                          onClick={() => toggleStudentStatus(student.id)}
                          disabled={processingId === student.id}
                          className={`px-4 py-2 rounded-xl font-bold transition-all disabled:opacity-50 text-xs border shadow-sm ${isSuspended ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700' : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'}`}
                        >
                          {processingId === student.id ? "جاري..." : isSuspended ? "تنشيط الحساب" : "إيقاف مؤقت"}
                        </button>

                        {/* Edit Button */}
                        <button
                          onClick={() => handleStartEdit(student)}
                          disabled={processingId === student.id}
                          className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-xl font-bold text-xs transition-colors"
                        >
                          تعديل ✏️
                        </button>

                        {/* Delete Button */}
                        <button
                          onClick={() => handleDeleteStudent(student.id, `${student.firstName} ${student.lastName}`)}
                          disabled={processingId === student.id}
                          className="px-3.5 py-2 bg-rose-50 text-rose-700 border border-rose-200 rounded-xl font-bold text-xs hover:bg-rose-100 transition-colors"
                        >
                          حذف 🗑️
                        </button>

                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {students.length === 0 && (
            <div className="text-center py-12">
              <p className="text-slate-500 font-bold text-base">لا يوجد طلاب مسجلين حتى الآن.</p>
            </div>
          )}
        </div>
      </div>

      {/* Edit Student Modal */}
      {editingStudent && mounted && createPortal(
        <div className="fixed inset-0 z-[9999] bg-slate-900/40 backdrop-blur-md flex items-center justify-center p-6 animate-in fade-in">
          <div className="bg-white rounded-[2.5rem] p-8 md:p-10 max-w-md w-full shadow-2xl space-y-6 border border-slate-200 text-slate-800 relative">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <h3 className="text-2xl font-black text-slate-900">تعديل بيانات الطالب ✏️</h3>
              <button
                onClick={() => setEditingStudent(null)}
                className="w-8 h-8 rounded-full bg-slate-100 text-slate-400 hover:text-slate-700 flex items-center justify-center font-bold transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-600 mb-1.5 block">الاسم الأول *</label>
                <input
                  type="text"
                  value={editForm.firstName}
                  onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-slate-900 font-medium text-sm focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 mb-1.5 block">الاسم الأخير / العائلة *</label>
                <input
                  type="text"
                  value={editForm.lastName}
                  onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-slate-900 font-medium text-sm focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 mb-1.5 block">البريد الإلكتروني *</label>
                <input
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-slate-900 font-medium text-sm focus:outline-none focus:border-emerald-600"
                  dir="ltr"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                onClick={() => setEditingStudent(null)}
                className="px-5 py-3 text-sm font-bold text-slate-600 hover:bg-slate-100 rounded-xl"
              >
                إلغاء
              </button>
              <button
                onClick={handleSaveEdit}
                disabled={saveLoading}
                className="px-6 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-bold rounded-xl text-sm shadow-md disabled:opacity-50"
              >
                {saveLoading ? "جاري الحفظ..." : "حفظ التغييرات ✨"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Center Modal Notification Overlay */}
      {modalState && mounted && createPortal(
        <div className="fixed inset-0 z-[99999] bg-slate-950/60 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-[2rem] p-8 max-w-sm w-full shadow-2xl border border-slate-100 text-center space-y-5">
            <div className={`w-16 h-16 rounded-2xl mx-auto flex items-center justify-center border shadow-sm ${
              modalState.type === "success" ? "bg-emerald-50 text-emerald-600 border-emerald-200" :
              modalState.type === "error" ? "bg-rose-50 text-rose-600 border-rose-200" :
              "bg-amber-50 text-amber-600 border-amber-200"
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
              <h3 className="text-xl font-black text-slate-900">{modalState.title}</h3>
              <p className="text-xs font-medium text-slate-500 mt-2 leading-relaxed">{modalState.message}</p>
            </div>

            <button
              onClick={() => setModalState(null)}
              className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl text-sm transition-all shadow-lg shadow-indigo-600/20"
            >
              حسناً، فهمت
            </button>
          </div>
        </div>,
        document.body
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
