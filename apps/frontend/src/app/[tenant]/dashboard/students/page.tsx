"use client";

import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import api from "@/lib/api";
import PaginationBar from "@/components/PaginationBar";
import {
  Users,
  UserCheck,
  UserX,
  Search,
  Phone,
  Mail,
  Calendar,
  Edit3,
  Trash2,
  CheckCircle2,
  XCircle,
  AlertCircle,
  GraduationCap,
  Check,
  X,
  Copy,
  Layers,
  Eye,
} from "lucide-react";

export default function StudentsPage() {
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [meta, setMeta] = useState({ page: 1, limit: 50, total: 0 });

  // Filter & Search
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "SUSPENDED">("ALL");
  const [userRole, setUserRole] = useState("");

  // Edit Modal State
  const [editingStudent, setEditingStudent] = useState<any | null>(null);
  const [editForm, setEditForm] = useState({ firstName: "", lastName: "", email: "", phone: "" });
  const [saveLoading, setSaveLoading] = useState(false);

  // Center Modal Notification & Confirmation State
  const [modalState, setModalState] = useState<{ title: string; message: string; type: "success" | "error" | "info" } | null>(null);
  const [confirmAction, setConfirmAction] = useState<{ title: string; message: string; actionText?: string; onConfirm: () => void } | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const verifiedRoleRef = useRef<string | null>(null);

  useEffect(() => {
    setMounted(true);
    fetchStudents(1, "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchStudents = async (p = 1, query = searchQuery) => {
    try {
      // Verify the role once per page load instead of on every request.
      if (!verifiedRoleRef.current) {
        const meRes = await api.get("/auth/me");
        const role = meRes.data?.user?.role;

        if (role !== "TENANT_ADMIN" && role !== "INSTRUCTOR") {
          window.location.href = "/login";
          return;
        }
        verifiedRoleRef.current = role;
        setUserRole(role || "");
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

      setStudents((prev) =>
        prev.map((s) => {
          if (s.id === studentId) {
            const updatedEnrollments = (s.enrollments || []).map((e: any) => ({
              ...e,
              status: isSuspended ? "SUSPENDED" : "ACTIVE",
            }));
            return { ...s, isSuspended, enrollments: updatedEnrollments };
          }
          return s;
        })
      );

      setModalState({
        title: isSuspended ? "تم إيقاف حساب الطالب مؤقتاً" : "تم تنشيط الحساب بنجاح",
        message: isSuspended
          ? "تم إيقاف وصول الطالب لكافة المحاضرات والكورسات مؤقتاً."
          : "تمت إعادة تفعيل حساب الطالب ويمكنه متابعة دراسته الآن.",
        type: isSuspended ? "info" : "success",
      });
    } catch (error: any) {
      console.error("Failed to toggle status", error);
      setModalState({
        title: "حدث خطأ",
        message: error.response?.data?.error || "حدث خطأ أثناء تعديل حالة الطالب.",
        type: "error",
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
      phone: student.phone || "",
    });
  };

  // Save Edit Student
  const handleSaveEdit = async () => {
    if (!editingStudent) return;
    setSaveLoading(true);
    try {
      await api.put(`/students/${editingStudent.id}`, {
        firstName: editForm.firstName.trim(),
        lastName: editForm.lastName.trim(),
        phone: editForm.phone.trim() || null,
      });
      setStudents((prev) =>
        prev.map((s) =>
          s.id === editingStudent.id
            ? {
                ...s,
                firstName: editForm.firstName.trim(),
                lastName: editForm.lastName.trim(),
                phone: editForm.phone.trim() || null,
              }
            : s
        )
      );
      setEditingStudent(null);
      setModalState({
        title: "تم حفظ التعديلات",
        message: "تم تحديث بيانات الطالب بنجاح.",
        type: "success",
      });
    } catch (error: any) {
      console.error("Failed to update student", error);
      setModalState({
        title: "حدث خطأ أثناء التحديث",
        message: error.response?.data?.error || "حدث خطأ أثناء حفظ التعديلات.",
        type: "error",
      });
    } finally {
      setSaveLoading(false);
    }
  };

  // Delete Student
  const handleDeleteStudent = (studentId: string, studentName: string) => {
    setConfirmAction({
      title: "حذف حساب طالب نهائياً",
      message: `هل أنت متأكد من رغبتك في حذف حساب الطالب (${studentName}) نهائياً؟ سيتم إلغاء وصوله وحذف سجلاته.`,
      actionText: "حذف نهائياً",
      onConfirm: async () => {
        setConfirmAction(null);
        setProcessingId(studentId);
        try {
          await api.delete(`/students/${studentId}`);
          setStudents((prev) => prev.filter((s) => s.id !== studentId));
          setMeta((prev) => ({ ...prev, total: Math.max(0, prev.total - 1) }));
          setModalState({
            title: "تم حذف الطالب",
            message: `تم حذف حساب الطالب ${studentName} بنجاح.`,
            type: "success",
          });
        } catch (error: any) {
          console.error("Failed to delete student", error);
          setModalState({
            title: "حدث خطأ أثناء الحذف",
            message: error.response?.data?.error || "حدث خطأ أثناء محاولة حذف الطالب.",
            type: "error",
          });
        } finally {
          setProcessingId(null);
        }
      },
    });
  };

  const handleCopyCode = (code: string) => {
    if (!code) return;
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  // Filter students
  const filteredStudents = students.filter((s) => {
    const isSusp = s.isSuspended || (s.enrollments && s.enrollments.some((e: any) => e.status === "SUSPENDED"));
    if (statusFilter === "ACTIVE") return !isSusp;
    if (statusFilter === "SUSPENDED") return isSusp;
    return true;
  });

  const totalCount = meta.total || students.length;
  const activeCount = students.filter(
    (s) => !(s.isSuspended || (s.enrollments && s.enrollments.some((e: any) => e.status === "SUSPENDED")))
  ).length;
  const suspendedCount = students.filter(
    (s) => s.isSuspended || (s.enrollments && s.enrollments.some((e: any) => e.status === "SUSPENDED"))
  ).length;
  const totalEnrollmentsCount = students.reduce((acc, s) => acc + (s.enrollments?.length || 0), 0);

  if (loading) {
    return (
      <div className="w-full space-y-6 animate-pulse font-sans">
        <div className="h-16 bg-surface-hover/70 rounded-2xl border border-border-ui"></div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 bg-surface-hover/70 rounded-2xl border border-border-ui"></div>
          ))}
        </div>
        <div className="h-72 bg-surface-hover/70 rounded-2xl border border-border-ui"></div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-6 font-sans">
      {/* ===== 1. HEADER BAR ===== */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-surface border border-border-ui shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <GraduationCap className="w-6 h-6 text-indigo-600" />
            <h1 className="text-xl sm:text-2xl font-black text-foreground tracking-tight">شؤون الطلاب</h1>
            <span className="text-xs font-black bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 px-2.5 py-0.5 rounded-full border border-indigo-500/20">
              {totalCount} طالب
            </span>
          </div>
          <p className="text-xs text-muted font-medium">
            إدارة حسابات طلاب الأكاديمية، متابعة الكورسات المشتركين بها، والتحكم في صلاحيات الوصول.
          </p>
        </div>
      </div>

      {/* ===== 2. QUICK STATS SUMMARY ===== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Students */}
        <div className="p-4 rounded-2xl bg-surface border border-border-ui shadow-2xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted">إجمالي المسجلين</span>
            <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center border border-indigo-500/20">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-foreground">{totalCount}</p>
          <p className="text-[11px] text-muted font-medium">طالب مسجل في الأكاديمية</p>
        </div>

        {/* Active Students */}
        <div className="p-4 rounded-2xl bg-surface border border-border-ui shadow-2xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted">الطلاب النشطون</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/20">
              <UserCheck className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400">{activeCount}</p>
          <p className="text-[11px] text-muted font-medium">حسابات نشطة ومصرح لها بالدراسة</p>
        </div>

        {/* Suspended Students */}
        <div className="p-4 rounded-2xl bg-surface border border-border-ui shadow-2xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted">الحسابات الموقوفة</span>
            <div className="w-8 h-8 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center border border-rose-500/20">
              <UserX className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-rose-600 dark:text-rose-400">{suspendedCount}</p>
          <p className="text-[11px] text-muted font-medium">موقوف مؤقتاً عن المشاهدة</p>
        </div>

        {/* Total Course Enrollments */}
        <div className="p-4 rounded-2xl bg-surface border border-border-ui shadow-2xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted">إجمالي الاشتراكات</span>
            <div className="w-8 h-8 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center border border-purple-500/20">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-foreground">{totalEnrollmentsCount}</p>
          <p className="text-[11px] text-muted font-medium">كورس مفعل للطلاب</p>
        </div>
      </div>

      {/* ===== 3. SEARCH, FILTERS & STUDENTS TABLE CONTAINER ===== */}
      <div className="p-5 rounded-2xl bg-surface border border-border-ui shadow-xs space-y-4">
        {/* Filter and Search Bar */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 border-b border-border-ui/60 pb-4">
          {/* Status Tabs */}
          <div className="inline-flex items-center p-1 rounded-xl bg-surface-hover border border-border-ui/80 self-start">
            <button
              onClick={() => setStatusFilter("ALL")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                statusFilter === "ALL"
                  ? "bg-surface text-foreground shadow-xs font-black"
                  : "text-muted hover:text-foreground"
              }`}
            >
              الكل ({students.length})
            </button>

            <button
              onClick={() => setStatusFilter("ACTIVE")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                statusFilter === "ACTIVE"
                  ? "bg-surface text-emerald-600 dark:text-emerald-400 shadow-xs font-black"
                  : "text-muted hover:text-foreground"
              }`}
            >
              النشطون ({activeCount})
            </button>

            <button
              onClick={() => setStatusFilter("SUSPENDED")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                statusFilter === "SUSPENDED"
                  ? "bg-surface text-rose-600 dark:text-rose-400 shadow-xs font-black"
                  : "text-muted hover:text-foreground"
              }`}
            >
              الموقوفون ({suspendedCount})
            </button>
          </div>

          {/* Search Box */}
          <div className="relative max-w-sm w-full">
            <Search className="w-4 h-4 text-muted absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                const value = e.target.value;
                setSearchQuery(value);
                // Debounce so each keystroke does not fire a request.
                if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
                searchDebounceRef.current = setTimeout(() => {
                  fetchStudents(1, value);
                }, 350);
              }}
              placeholder="ابحث بالاسم، الكود (STU-)، البريد، أو الهاتف..."
              className="w-full bg-background border border-border-ui rounded-xl pr-10 pl-8 py-2 text-xs text-foreground placeholder:text-muted focus:outline-none focus:border-primary-500 transition-colors shadow-2xs"
            />
            {searchQuery && (
              <button
                onClick={() => {
                  setSearchQuery("");
                  fetchStudents(1, "");
                }}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground text-xs"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Students Table */}
        {filteredStudents.length === 0 ? (
          <div className="text-center py-12 space-y-2">
            <Users className="w-10 h-10 text-muted mx-auto opacity-40" />
            <p className="text-sm font-bold text-foreground">لا توجد نتائج مطابقة</p>
            <p className="text-xs text-muted">
              {searchQuery ? "جرب البحث بكلمات أخرى أو كود مختلف." : "لا يوجد طلاب مسجلون في هذا التصنيف حالياً."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border-ui/80">
            <table className="w-full text-start border-collapse text-xs min-w-[720px]">
              <thead>
                <tr className="bg-surface-hover/80 border-b border-border-ui text-muted font-bold">
                  <th className="py-3 px-3.5 text-start whitespace-nowrap">الطالب</th>
                  <th className="py-3 px-3.5 text-start whitespace-nowrap">كود الطالب</th>
                  <th className="py-3 px-3.5 text-start whitespace-nowrap">الكورسات المشترك بها</th>
                  <th className="py-3 px-3.5 text-center whitespace-nowrap">تاريخ التسجيل</th>
                  <th className="py-3 px-3.5 text-center whitespace-nowrap">الحالة</th>
                  <th className="py-3 px-3.5 text-end whitespace-nowrap">التحكم والإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-ui/60 bg-surface">
                {filteredStudents.map((student) => {
                  const isSuspended =
                    student.isSuspended ||
                    (student.enrollments && student.enrollments.some((e: any) => e.status === "SUSPENDED"));

                  return (
                    <tr key={student.id} className="hover:bg-surface-hover/50 transition-colors">
                      {/* Student Info */}
                      <td className="py-3.5 px-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-primary-600 to-indigo-600 text-white font-black text-xs flex items-center justify-center shrink-0 shadow-xs">
                            {student.firstName ? student.firstName[0] : "ط"}
                          </div>
                          <div>
                            <Link
                              href={`/dashboard/students/${student.id}`}
                              className="font-bold text-foreground text-sm hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
                              title="فتح ملف الطالب"
                            >
                              {student.firstName} {student.lastName}
                            </Link>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="text-[11px] text-muted flex items-center gap-1" dir="ltr">
                                <Mail className="w-3 h-3 text-muted" />
                                {student.email}
                              </span>
                              {student.phone && (
                                <span className="text-[11px] text-muted flex items-center gap-1" dir="ltr">
                                  <Phone className="w-3 h-3 text-muted" />
                                  {student.phone}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Student Code STU-XXXX */}
                      <td className="py-3.5 px-3.5 whitespace-nowrap">
                        {student.studentCode ? (
                          <button
                            onClick={() => handleCopyCode(student.studentCode)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-surface-hover hover:bg-border-ui border border-border-ui text-primary-700 dark:text-primary-300 font-mono text-[11px] font-black transition-colors"
                            title="انقر لنسخ الكود"
                          >
                            <span>{student.studentCode}</span>
                            {copiedCode === student.studentCode ? (
                              <Check className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <Copy className="w-3 h-3 text-muted opacity-60" />
                            )}
                          </button>
                        ) : (
                          <span className="text-muted text-[11px]">—</span>
                        )}
                      </td>

                      {/* Enrollments */}
                      <td className="py-3.5 px-3.5">
                        {student.enrollments && student.enrollments.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5 max-w-xs">
                            {student.enrollments.map((enr: any) => (
                              <span
                                key={enr.id}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface-hover border border-border-ui text-foreground font-medium text-[11px]"
                              >
                                <span className="w-1.5 h-1.5 rounded-full bg-primary-500"></span>
                                <span className="truncate max-w-[140px]">{enr.course?.title || "كورس"}</span>
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-muted text-[11px]">بدون اشتراكات</span>
                        )}
                      </td>

                      {/* Join Date */}
                      <td className="py-3.5 px-3.5 text-center text-muted font-medium whitespace-nowrap text-[11px]">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-muted" />
                          {new Date(student.createdAt).toLocaleDateString("ar-EG")}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-3.5 text-center whitespace-nowrap">
                        {isSuspended ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                            موقوف مؤقتاً
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                            نشط
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-3.5 text-end whitespace-nowrap">
                        {userRole === "INSTRUCTOR" ? (
                          <Link
                            href={`/dashboard/students/${student.id}`}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-primary-50 dark:bg-primary-500/10 text-primary-700 dark:text-primary-400 border border-primary-200 dark:border-primary-500/30 hover:bg-primary-100 dark:hover:bg-primary-500/20 transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            عرض الملف
                          </Link>
                        ) : (
                          <div className="flex items-center justify-end gap-1.5">
                            {/* Profile Button */}
                            <Link
                              href={`/dashboard/students/${student.id}`}
                              className="p-1.5 rounded-lg bg-primary-50 dark:bg-primary-500/10 hover:bg-primary-100 dark:hover:bg-primary-500/20 text-primary-700 dark:text-primary-400 border border-primary-200 dark:border-primary-500/30 transition-colors"
                              title="فتح ملف الطالب"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </Link>

                            {/* Toggle Status Button */}
                            <button
                              onClick={() => toggleStudentStatus(student.id)}
                              disabled={processingId === student.id}
                              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all border ${
                                isSuspended
                                  ? "bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600"
                                  : "bg-surface-hover hover:bg-rose-50 dark:hover:bg-rose-950/20 text-muted hover:text-rose-600 border-border-ui"
                              }`}
                              title={isSuspended ? "تنشيط الحساب" : "إيقاف الحساب مؤقتاً"}
                            >
                              {processingId === student.id ? "جاري..." : isSuspended ? "تنشيط" : "إيقاف"}
                            </button>

                            {/* Edit Button */}
                            <button
                              onClick={() => handleStartEdit(student)}
                              disabled={processingId === student.id}
                              className="p-1.5 rounded-lg bg-surface-hover hover:bg-border-ui text-muted hover:text-foreground border border-border-ui transition-colors"
                              title="تعديل البيانات"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>

                            {/* Delete Button */}
                            <button
                              onClick={() => handleDeleteStudent(student.id, `${student.firstName} ${student.lastName}`)}
                              disabled={processingId === student.id}
                              className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/20 transition-colors"
                              title="حذف الطالب نهائياً"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Bar */}
        <PaginationBar meta={meta} onPageChange={(p) => fetchStudents(p)} />
      </div>

      {/* ===== EDIT STUDENT MODAL ===== */}
      {editingStudent && mounted && createPortal(
        <div className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-surface rounded-2xl p-6 max-w-md w-full shadow-2xl border border-border-ui text-foreground space-y-4">
            <div className="flex justify-between items-center border-b border-border-ui pb-3">
              <div className="flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-primary-600" />
                <h3 className="text-base font-black text-foreground">تعديل بيانات الطالب</h3>
              </div>
              <button
                onClick={() => setEditingStudent(null)}
                className="w-7 h-7 rounded-lg text-muted hover:text-foreground hover:bg-surface-hover flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-muted mb-1 block">الاسم الأول *</label>
                <input
                  type="text"
                  value={editForm.firstName}
                  onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })}
                  className="w-full bg-background border border-border-ui rounded-xl px-3.5 py-2 text-xs font-medium focus:outline-none focus:border-primary-500"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-muted mb-1 block">الاسم الأخير / العائلة *</label>
                <input
                  type="text"
                  value={editForm.lastName}
                  onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })}
                  className="w-full bg-background border border-border-ui rounded-xl px-3.5 py-2 text-xs font-medium focus:outline-none focus:border-primary-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-muted block">البريد الإلكتروني</label>
                  <span className="text-[10px] font-bold text-muted/80 bg-surface-hover px-2 py-0.5 rounded-md border border-border-ui">
                    🔒 غير قابل للتعديل (هوية الدخول)
                  </span>
                </div>
                <input
                  type="email"
                  value={editForm.email}
                  disabled
                  readOnly
                  className="w-full bg-surface-hover/70 border border-border-ui/80 rounded-xl px-3.5 py-2 text-xs font-medium text-muted cursor-not-allowed select-all"
                  dir="ltr"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-muted mb-1 block">رقم الهاتف</label>
                <input
                  type="text"
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className="w-full bg-background border border-border-ui rounded-xl px-3.5 py-2 text-xs font-medium focus:outline-none focus:border-primary-500"
                  dir="ltr"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-3 border-t border-border-ui/60">
              <button
                onClick={() => setEditingStudent(null)}
                className="flex-1 py-2 text-xs font-bold text-muted hover:bg-surface-hover rounded-xl border border-border-ui"
              >
                إلغاء
              </button>
              <button
                onClick={handleSaveEdit}
                disabled={saveLoading}
                className="flex-1 py-2 bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-xl text-xs shadow-sm disabled:opacity-50"
              >
                {saveLoading ? "جاري الحفظ..." : "حفظ التعديلات"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ===== GLOBAL STATUS NOTIFICATION MODAL ===== */}
      {modalState && mounted && createPortal(
        <div className="fixed inset-0 z-[99999] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-surface rounded-2xl p-6 max-w-sm w-full shadow-2xl border border-border-ui text-center space-y-4">
            <div className="w-12 h-12 rounded-xl mx-auto flex items-center justify-center">
              {modalState.type === "success" && (
                <div className="w-full h-full rounded-xl bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
              )}
              {modalState.type === "error" && (
                <div className="w-full h-full rounded-xl bg-rose-500/10 text-rose-600 border border-rose-500/20 flex items-center justify-center">
                  <XCircle className="w-6 h-6" />
                </div>
              )}
              {modalState.type === "info" && (
                <div className="w-full h-full rounded-xl bg-sky-500/10 text-sky-600 border border-sky-500/20 flex items-center justify-center">
                  <AlertCircle className="w-6 h-6" />
                </div>
              )}
            </div>

            <div>
              <h3 className="text-base font-black text-foreground">{modalState.title}</h3>
              <p className="text-xs text-muted mt-1 leading-relaxed">{modalState.message}</p>
            </div>

            <button
              onClick={() => setModalState(null)}
              className="w-full py-2.5 bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-xl text-xs transition-all shadow-sm"
            >
              حسناً، فهمت
            </button>
          </div>
        </div>,
        document.body
      )}

      {/* ===== CONFIRMATION DIALOG ===== */}
      {confirmAction && mounted && createPortal(
        <div className="fixed inset-0 z-[99999] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-surface rounded-2xl p-6 max-w-sm w-full shadow-2xl border border-border-ui text-center space-y-4">
            <div className="w-12 h-12 rounded-xl bg-rose-500/10 text-rose-600 border border-rose-500/20 mx-auto flex items-center justify-center">
              <Trash2 className="w-6 h-6" />
            </div>

            <div>
              <h3 className="text-base font-black text-foreground">{confirmAction.title}</h3>
              <p className="text-xs text-muted mt-1 leading-relaxed">{confirmAction.message}</p>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setConfirmAction(null)}
                className="flex-1 py-2 bg-surface-hover hover:bg-border-ui text-muted font-bold rounded-xl text-xs"
              >
                إلغاء
              </button>
              <button
                onClick={confirmAction.onConfirm}
                className="flex-1 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl text-xs transition-all shadow-sm"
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
