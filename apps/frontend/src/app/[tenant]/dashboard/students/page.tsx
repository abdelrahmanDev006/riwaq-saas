"use client";

import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import api from "@/lib/api";
import PaginationBar from "@/components/PaginationBar";
import PageHeader from "@/components/ui/PageHeader";
import { DataTableShell } from "@/components/ui/DataTableShell";
import { MetricStrip, type MetricItem } from "@/components/ui/MetricStrip";
import Badge from "@/components/ui/Badge";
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
  Receipt,
  LayoutGrid,
  List,
} from "lucide-react";

export default function StudentsPage() {
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [meta, setMeta] = useState({ page: 1, limit: 50, total: 0 });

  // Filter & Search
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "SUSPENDED" | "FREE_COUPON">("ALL");
  const [userRole, setUserRole] = useState("");
  const [pendingReceiptsCount, setPendingReceiptsCount] = useState(0);

  // Edit Modal State
  const [editingStudent, setEditingStudent] = useState<any | null>(null);
  const [editForm, setEditForm] = useState({ firstName: "", lastName: "", email: "", phone: "" });
  const [saveLoading, setSaveLoading] = useState(false);

  // Center Modal Notification & Confirmation State
  const [modalState, setModalState] = useState<{ title: string; message: string; type: "success" | "error" | "info" } | null>(null);
  const [confirmAction, setConfirmAction] = useState<{ title: string; message: string; actionText?: string; onConfirm: () => void } | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"table" | "cards">("cards");
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const verifiedRoleRef = useRef<string | null>(null);

  useEffect(() => {
    setMounted(true);
    let initialQ = "";
    if (typeof window !== "undefined") {
      try {
        const savedMode = localStorage.getItem("riwaq_students_view_mode") as "table" | "cards" | null;
        if (savedMode === "table" || savedMode === "cards") {
          setViewMode(savedMode);
        } else if (window.innerWidth < 1024) {
          setViewMode("cards");
        }
      } catch {}

      const params = new URLSearchParams(window.location.search);
      initialQ = params.get("q") || "";
      if (initialQ) {
        setSearchQuery(initialQ);
      }
    }
    fetchStudents(1, initialQ);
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

      api.get("/payments/pending").then((pRes) => {
        const list = pRes.data?.receipts || pRes.data?.pendingEnrollments || [];
        setPendingReceiptsCount(Array.isArray(list) ? list.length : 0);
      }).catch(() => {});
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

  // Helper to check if a student registered with any free coupon
  const hasFreeCoupon = (s: any) => {
    return (s.payments || []).some(
      (p: any) =>
        (!p.status || p.status === "APPROVED") &&
        (Number(p.amount) === 0 ||
          (p.coupon?.discountType === "PERCENTAGE" && Number(p.coupon?.discountValue) === 100))
    );
  };

  const freeCouponCount = students.filter(hasFreeCoupon).length;

  // Filter students
  const filteredStudents = students.filter((s) => {
    const isSusp = s.isSuspended || (s.enrollments && s.enrollments.some((e: any) => e.status === "SUSPENDED"));
    if (statusFilter === "ACTIVE") return !isSusp;
    if (statusFilter === "SUSPENDED") return isSusp;
    if (statusFilter === "FREE_COUPON") return hasFreeCoupon(s);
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

  const studentMetrics: MetricItem[] = [
    { label: "إجمالي المسجلين", value: totalCount.toLocaleString("ar-EG") },
    { label: "الطلاب النشطون", value: activeCount.toLocaleString("ar-EG"), tone: "positive" },
    { label: "الحسابات الموقوفة", value: suspendedCount.toLocaleString("ar-EG"), tone: suspendedCount > 0 ? "danger" : "neutral" },
    { label: "إجمالي الاشتراكات", value: totalEnrollmentsCount.toLocaleString("ar-EG") },
  ];

  return (
    <div className="w-full space-y-8">
      {/* 1. Page Header */}
      <PageHeader
        title="شؤون الطلاب"
        description="إدارة حسابات طلاب الأكاديمية، متابعة الكورسات المشتركين بها، والتحكم في صلاحيات الوصول والحسابات."
      />

      {/* Pending Receipts Alert Banner */}
      {pendingReceiptsCount > 0 && (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 animate-in fade-in">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-black">
                يوجد {pendingReceiptsCount} طلب انضمام وإيصال تحويل معلق بانتظار الاعتماد
              </p>
              <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80">
                لن يتم تفعيل الكورسات للطلاب حتى تقوم باعتماد إيصالات الدفع الخاصة بهم.
              </p>
            </div>
          </div>
          <Link
            href="/dashboard#pending-receipts"
            className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black shrink-0 transition-colors inline-flex items-center gap-2 shadow-xs"
          >
            <span>مراجعة واعتماد الطلبات</span>
            <span className="font-mono bg-amber-700/80 px-1.5 py-0.5 rounded-full text-[10px]">{pendingReceiptsCount}</span>
          </Link>
        </div>
      )}

      {/* 2. Metric Strip */}
      <MetricStrip items={studentMetrics} ariaLabel="إحصائيات الطلاب" />

      {/* 3. Filter and Search Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pt-2">
        {/* Status Tabs */}
        <div className="inline-flex items-center p-1 rounded-xl bg-surface-hover border border-border-ui self-start">
          <button
            onClick={() => setStatusFilter("ALL")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              statusFilter === "ALL"
                ? "bg-surface text-foreground shadow-xs font-bold"
                : "text-muted hover:text-foreground"
            }`}
          >
            الكل ({students.length})
          </button>

          <button
            onClick={() => setStatusFilter("ACTIVE")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              statusFilter === "ACTIVE"
                ? "bg-surface text-success-700 dark:text-success-400 shadow-xs font-bold"
                : "text-muted hover:text-foreground"
            }`}
          >
            النشطون ({activeCount})
          </button>

          <button
            onClick={() => setStatusFilter("SUSPENDED")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              statusFilter === "SUSPENDED"
                ? "bg-surface text-danger-700 dark:text-danger-400 shadow-xs font-bold"
                : "text-muted hover:text-foreground"
            }`}
          >
            الموقوفون ({suspendedCount})
          </button>

          <button
            onClick={() => setStatusFilter("FREE_COUPON")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              statusFilter === "FREE_COUPON"
                ? "bg-surface text-emerald-700 dark:text-emerald-400 shadow-xs font-bold"
                : "text-muted hover:text-foreground"
            }`}
          >
            <span>🎁 كود مجاني</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 font-mono font-bold">
              {freeCouponCount}
            </span>
          </button>
        </div>

        {/* Search Box & View Mode Toggle */}
        <div className="flex items-center gap-2 max-w-md w-full">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-muted absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                const value = e.target.value;
                setSearchQuery(value);
                if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
                searchDebounceRef.current = setTimeout(() => {
                  fetchStudents(1, value);
                }, 350);
              }}
              placeholder="ابحث بالاسم، الكود (STU-)، البريد، أو كود الكوبون..."
              className="w-full bg-surface border border-border-ui rounded-xl pr-10 pl-8 py-2 text-xs text-foreground placeholder:text-muted focus:outline-none focus:border-primary-500 transition-colors shadow-xs"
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

          {/* View Mode Toggle: Cards / Table */}
          <div className="flex items-center bg-surface-hover/80 p-0.5 rounded-xl border border-border-ui shrink-0 shadow-2xs">
            <button
              type="button"
              onClick={() => {
                setViewMode("cards");
                if (typeof window !== "undefined") localStorage.setItem("riwaq_students_view_mode", "cards");
              }}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                viewMode === "cards"
                  ? "bg-surface text-primary-600 dark:text-primary-400 shadow-xs"
                  : "text-muted hover:text-foreground"
              }`}
              title="عرض البطاقات (بدون سكرول أفقي)"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">بطاقات</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode("table");
                if (typeof window !== "undefined") localStorage.setItem("riwaq_students_view_mode", "table");
              }}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                viewMode === "table"
                  ? "bg-surface text-primary-600 dark:text-primary-400 shadow-xs"
                  : "text-muted hover:text-foreground"
              }`}
              title="عرض الجدول"
            >
              <List className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">جدول</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4. Students Table */}
      {filteredStudents.length === 0 ? (
        <div className="text-center py-12 space-y-2.5 border border-dashed border-border-ui rounded-2xl bg-surface-hover/30">
          <div className="w-12 h-12 rounded-xl bg-surface-hover flex items-center justify-center mx-auto border border-border-ui text-muted">
            <Users className="w-6 h-6 opacity-40" />
          </div>
          <p className="text-sm font-bold text-foreground">لا توجد نتائج مطابقة</p>
          <p className="text-xs text-muted max-w-xs mx-auto">
            {searchQuery ? "جرب البحث بكلمات أخرى أو كود مختلف." : "لا يوجد طلاب مسجلون في هذا التصنيف حالياً."}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {viewMode === "cards" ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredStudents.map((student) => {
                const isSuspended =
                  student.isSuspended ||
                  (student.enrollments && student.enrollments.some((e: any) => e.status === "SUSPENDED"));
                const pendingReceipts = (student.payments || [])
                  .filter((p: any) => p.status === "PENDING")
                  .concat(student.paymentReceipts || []);
                const hasEnrollments = student.enrollments && student.enrollments.length > 0;

                return (
                  <div
                    key={student.id}
                    className="bg-surface border border-border-ui rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 shadow-xs hover:border-primary-500/40 hover:shadow-sm transition-all"
                  >
                    {/* Header: Avatar, Name, Code, Status */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-primary-600 text-white font-bold text-sm flex items-center justify-center shrink-0 shadow-2xs">
                          {student.firstName ? student.firstName[0] : "ط"}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <Link
                              href={`/dashboard/students/${student.id}`}
                              className="font-black text-foreground text-sm hover:text-primary-600 dark:hover:text-primary-400 transition-colors truncate"
                              title="فتح ملف الطالب"
                            >
                              {student.firstName} {student.lastName}
                            </Link>
                            {hasFreeCoupon(student) && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-black shrink-0">
                                🎁 كود مجاني
                              </span>
                            )}
                          </div>

                          {/* Student Code STU-XXXX */}
                          <div className="mt-1 flex items-center gap-2">
                            {student.studentCode ? (
                              <button
                                onClick={() => handleCopyCode(student.studentCode)}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-surface-hover hover:bg-border-ui border border-border-ui text-primary-700 dark:text-primary-300 font-mono text-[11px] font-black transition-colors"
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
                              <span className="text-muted text-[11px] font-mono">—</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Status Badge */}
                      <div className="shrink-0">
                        <Badge variant={isSuspended ? "danger" : "success"} dot>
                          {isSuspended ? "موقوف" : "نشط"}
                        </Badge>
                      </div>
                    </div>

                    {/* Contact Details */}
                    <div className="space-y-1.5 text-xs text-muted border-t border-border-ui/60 pt-3">
                      <div className="flex items-center gap-2 font-mono text-[11px] truncate" dir="ltr">
                        <Mail className="w-3.5 h-3.5 text-muted shrink-0" />
                        <span className="truncate">{student.email}</span>
                      </div>
                      {student.phone && (
                        <div className="flex items-center gap-2 font-mono text-[11px]" dir="ltr">
                          <Phone className="w-3.5 h-3.5 text-muted shrink-0" />
                          <span>{student.phone}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-2 text-[11px]">
                        <Calendar className="w-3.5 h-3.5 text-muted shrink-0" />
                        <span>تاريخ التسجيل: {new Date(student.createdAt).toLocaleDateString("ar-EG")}</span>
                      </div>
                    </div>

                    {/* Courses & Enrollments */}
                    <div className="border-t border-border-ui/60 pt-3 space-y-2">
                      <span className="text-[11px] font-bold text-muted block">الكورسات والحصص:</span>
                      {hasEnrollments ? (
                        <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                          {student.enrollments.map((enr: any) => {
                            const couponPayment = (student.payments || []).find(
                              (p: any) =>
                                (p.courseId === enr.courseId || p.courseId === enr.course?.id) &&
                                p.coupon
                            );
                            const coupon = couponPayment?.coupon;
                            const isFree =
                              couponPayment &&
                              (Number(couponPayment.amount) === 0 ||
                                (coupon?.discountType === "PERCENTAGE" &&
                                  Number(coupon?.discountValue) === 100));

                            return (
                              <div
                                key={enr.id}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-surface-hover border border-border-ui text-[11px] font-bold text-foreground"
                              >
                                <span className="w-1.5 h-1.5 rounded-full bg-primary-500 shrink-0"></span>
                                <span className="truncate max-w-[160px]">{enr.course?.title || "كورس"}</span>
                                {coupon && (
                                  <span
                                    className={`text-[9px] px-1 py-0.2 rounded font-mono ${
                                      isFree
                                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                        : "bg-primary-500/10 text-primary-700 dark:text-primary-300"
                                    }`}
                                  >
                                    {coupon.code}
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : null}

                      {!hasEnrollments && pendingReceipts.length === 0 && (
                        <span className="text-muted text-[11px]">بدون اشتراكات</span>
                      )}

                      {pendingReceipts.length > 0 && (
                        <div className="space-y-1">
                          {pendingReceipts.map((pr: any) => (
                            <Link
                              key={pr.id}
                              href="/dashboard#pending-receipts"
                              className="flex items-center justify-between gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-700 dark:text-amber-300 text-[11px] font-bold hover:bg-amber-100 transition-colors"
                            >
                              <div className="flex items-center gap-1.5 truncate">
                                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse shrink-0"></span>
                                <span className="truncate">طلب معلق: {pr.course?.title || "كورس"}</span>
                              </div>
                              <span className="font-mono text-[10px]">{pr.amount} ج.م</span>
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Action Buttons */}
                    <div className="border-t border-border-ui/60 pt-3">
                      {userRole === "INSTRUCTOR" ? (
                        <Link
                          href={`/dashboard/students/${student.id}`}
                          className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-primary-500/10 text-primary-700 dark:text-primary-300 border border-primary-500/20 hover:bg-primary-500/20 transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>عرض الملف</span>
                        </Link>
                      ) : (
                        <div className="grid grid-cols-4 gap-1.5">
                          <Link
                            href={`/dashboard/students/${student.id}`}
                            className="flex items-center justify-center gap-1 p-2 rounded-xl bg-primary-500/10 hover:bg-primary-500/20 text-primary-700 dark:text-primary-300 border border-primary-500/20 transition-colors text-xs font-bold"
                            title="فتح ملف الطالب"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">الملف</span>
                          </Link>

                          <button
                            onClick={() => toggleStudentStatus(student.id)}
                            disabled={processingId === student.id}
                            className={`flex items-center justify-center gap-1 p-2 rounded-xl text-xs font-black transition-all border active:scale-95 ${
                              isSuspended
                                ? "bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600"
                                : "bg-surface-hover hover:bg-rose-500/10 text-muted hover:text-rose-600 dark:hover:text-rose-400 border-border-ui"
                            }`}
                            title={isSuspended ? "تنشيط الحساب" : "إيقاف الحساب مؤقتاً"}
                          >
                            <span>{processingId === student.id ? "..." : isSuspended ? "تنشيط" : "إيقاف"}</span>
                          </button>

                          <button
                            onClick={() => handleStartEdit(student)}
                            disabled={processingId === student.id}
                            className="flex items-center justify-center gap-1 p-2 rounded-xl bg-surface-hover hover:bg-border-ui text-muted hover:text-foreground border border-border-ui transition-colors active:scale-95 text-xs font-bold"
                            title="تعديل البيانات"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">تعديل</span>
                          </button>

                          <button
                            onClick={() => handleDeleteStudent(student.id, `${student.firstName} ${student.lastName}`)}
                            disabled={processingId === student.id}
                            className="flex items-center justify-center gap-1 p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/20 transition-colors active:scale-95 text-xs font-bold"
                            title="حذف الطالب نهائياً"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">حذف</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <DataTableShell label="قائمة الطلاب" minWidth="min-w-full sm:min-w-[620px]">
              <table className="min-w-full text-start border-separate border-spacing-0 text-xs">
                <thead>
                  <tr className="bg-surface-hover text-muted font-bold text-[11px]">
                    <th className="py-3.5 px-4 text-start whitespace-nowrap border-b border-border-ui">الطالب والكود</th>
                    <th className="py-3.5 px-4 text-start whitespace-nowrap border-b border-border-ui">الكورسات والحصص</th>
                    <th className="py-3.5 px-4 text-center whitespace-nowrap border-b border-border-ui">الحالة والتاريخ</th>
                    <th className="sticky left-0 z-20 bg-surface-hover py-3.5 px-4 text-center whitespace-nowrap min-w-[170px] border-b border-s border-border-ui shadow-[6px_0_16px_rgba(0,0,0,0.08)] dark:shadow-[6px_0_16px_rgba(0,0,0,0.35)]">
                      التحكم والإجراءات
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-surface">
                  {filteredStudents.map((student) => {
                    const isSuspended =
                      student.isSuspended ||
                      (student.enrollments && student.enrollments.some((e: any) => e.status === "SUSPENDED"));

                    return (
                      <tr key={student.id} className="group hover:bg-surface-hover/50 transition-colors">
                        {/* Student Info + Code */}
                        <td className="py-3.5 px-4 border-b border-border-ui">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-full bg-primary-600 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                              {student.firstName ? student.firstName[0] : "ط"}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <Link
                                  href={`/dashboard/students/${student.id}`}
                                  className="font-black text-foreground text-xs hover:text-primary-600 dark:hover:text-primary-400 transition-colors"
                                  title="فتح ملف الطالب"
                                >
                                  {student.firstName} {student.lastName}
                                </Link>
                                {hasFreeCoupon(student) && (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-black">
                                    🎁 كود مجاني
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-2 mt-1 flex-wrap">
                                {student.studentCode && (
                                  <button
                                    onClick={() => handleCopyCode(student.studentCode)}
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-surface-hover hover:bg-border-ui border border-border-ui text-primary-700 dark:text-primary-300 font-mono text-[10px] font-black transition-colors"
                                    title="انقر لنسخ الكود"
                                  >
                                    <span>{student.studentCode}</span>
                                    {copiedCode === student.studentCode ? (
                                      <Check className="w-2.5 h-2.5 text-emerald-600" />
                                    ) : (
                                      <Copy className="w-2.5 h-2.5 text-muted opacity-60" />
                                    )}
                                  </button>
                                )}
                                <span className="text-[11px] text-muted flex items-center gap-1 font-mono" dir="ltr">
                                  <Mail className="w-3 h-3 text-muted shrink-0" />
                                  <span className="truncate max-w-[140px]">{student.email}</span>
                                </span>
                                {student.phone && (
                                  <span className="text-[11px] text-muted flex items-center gap-1 font-mono" dir="ltr">
                                    <Phone className="w-3 h-3 text-muted shrink-0" />
                                    {student.phone}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Enrollments */}
                        <td className="py-3.5 px-4 border-b border-border-ui">
                          {student.enrollments && student.enrollments.length > 0 ? (
                            <div className="flex flex-col gap-1.5 max-w-xs">
                              {student.enrollments.map((enr: any) => {
                                const couponPayment = (student.payments || []).find(
                                  (p: any) =>
                                    (p.courseId === enr.courseId || p.courseId === enr.course?.id) &&
                                    p.coupon
                                );
                                const coupon = couponPayment?.coupon;
                                const isFree =
                                  couponPayment &&
                                  (Number(couponPayment.amount) === 0 ||
                                    (coupon?.discountType === "PERCENTAGE" &&
                                      Number(coupon?.discountValue) === 100));

                                return (
                                  <div key={enr.id} className="space-y-0.5">
                                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-surface-hover border border-border-ui text-foreground font-bold text-[11px]">
                                      <span className="w-1.5 h-1.5 rounded-full bg-primary-500 shrink-0"></span>
                                      <span className="truncate max-w-[140px]">{enr.course?.title || "كورس"}</span>
                                    </span>
                                    {coupon && (
                                      <div>
                                        <span
                                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-black border ${
                                            isFree
                                              ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800"
                                              : "bg-primary-50 dark:bg-primary-950/60 text-primary-700 dark:text-primary-300 border-primary-300 dark:border-primary-800"
                                          }`}
                                        >
                                          <span>{isFree ? "🎁 كود مجاني:" : "🏷️ كود خصم:"}</span>
                                          <span className="font-mono font-bold" dir="ltr">
                                            {coupon.code}
                                          </span>
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          ) : null}

                          {(() => {
                            const pendingReceipts = (student.payments || [])
                              .filter((p: any) => p.status === "PENDING")
                              .concat(student.paymentReceipts || []);
                            const hasEnrollments = student.enrollments && student.enrollments.length > 0;

                            return (
                              <>
                                {!hasEnrollments && pendingReceipts.length === 0 && (
                                  <span className="text-muted text-[11px]">بدون اشتراكات</span>
                                )}
                                {pendingReceipts.length > 0 && (
                                  <div className="flex flex-col gap-1 mt-1 max-w-xs">
                                    {pendingReceipts.map((pr: any) => (
                                      <Link
                                        key={pr.id}
                                        href="/dashboard#pending-receipts"
                                        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-700 dark:text-amber-300 text-[10px] font-bold hover:bg-amber-100 transition-colors"
                                        title="انقر لمراجعة واعتماد الإيصال"
                                      >
                                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse shrink-0"></span>
                                        <span className="truncate">طلب معلق: {pr.course?.title || "كورس"}</span>
                                        <span className="font-mono px-1 bg-amber-100 dark:bg-amber-900/50 rounded">{pr.amount} ج.م</span>
                                      </Link>
                                    ))}
                                  </div>
                                )}
                              </>
                            );
                          })()}
                        </td>

                        {/* Status & Join Date */}
                        <td className="py-3.5 px-4 text-center whitespace-nowrap border-b border-border-ui">
                          <div className="flex flex-col items-center gap-1">
                            <Badge variant={isSuspended ? "danger" : "success"} dot>
                              {isSuspended ? "موقوف مؤقتاً" : "نشط"}
                            </Badge>
                            <span className="inline-flex items-center gap-1 text-muted font-medium text-[10px]">
                              <Calendar className="w-2.5 h-2.5 text-muted" />
                              {new Date(student.createdAt).toLocaleDateString("ar-EG")}
                            </span>
                          </div>
                        </td>

                        {/* Actions (Sticky on left-0 so it NEVER disappears when zooming or scrolling) */}
                        <td className="sticky left-0 z-10 bg-surface group-hover:bg-surface-hover/95 transition-colors py-3 px-3 sm:px-4 text-center whitespace-nowrap min-w-[170px] border-b border-s border-border-ui shadow-[6px_0_16px_rgba(0,0,0,0.08)] dark:shadow-[6px_0_16px_rgba(0,0,0,0.35)]">
                          {userRole === "INSTRUCTOR" ? (
                            <div className="flex items-center justify-center">
                              <Link
                                href={`/dashboard/students/${student.id}`}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-primary-500/10 text-primary-700 dark:text-primary-300 border border-primary-500/20 hover:bg-primary-500/20 transition-colors shrink-0"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>عرض الملف</span>
                              </Link>
                            </div>
                          ) : (
                            <div className="flex items-center justify-center gap-1 sm:gap-1.5 shrink-0">
                              <Link
                                href={`/dashboard/students/${student.id}`}
                                className="p-1.5 sm:p-2 rounded-xl bg-primary-500/10 hover:bg-primary-500/20 text-primary-700 dark:text-primary-300 border border-primary-500/20 transition-colors shrink-0"
                                title="فتح ملف الطالب"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </Link>

                              <button
                                onClick={() => toggleStudentStatus(student.id)}
                                disabled={processingId === student.id}
                                className={`px-2.5 py-1.5 sm:px-3 rounded-xl text-xs font-black transition-all border active:scale-95 shrink-0 ${
                                  isSuspended
                                    ? "bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600 shadow-2xs"
                                    : "bg-surface-hover hover:bg-rose-500/10 text-muted hover:text-rose-600 dark:hover:text-rose-400 border-border-ui"
                                }`}
                                title={isSuspended ? "تنشيط الحساب" : "إيقاف الحساب مؤقتاً"}
                              >
                                {processingId === student.id ? "جاري..." : isSuspended ? "تنشيط" : "إيقاف"}
                              </button>

                              <button
                                onClick={() => handleStartEdit(student)}
                                disabled={processingId === student.id}
                                className="p-1.5 sm:p-2 rounded-xl bg-surface-hover hover:bg-border-ui text-muted hover:text-foreground border border-border-ui transition-colors active:scale-95 shrink-0"
                                title="تعديل البيانات"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>

                              <button
                                onClick={() => handleDeleteStudent(student.id, `${student.firstName} ${student.lastName}`)}
                                disabled={processingId === student.id}
                                className="p-1.5 sm:p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/20 transition-colors active:scale-95 shrink-0"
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
            </DataTableShell>
          )}
          <PaginationBar meta={meta} onPageChange={(p) => fetchStudents(p)} />
        </div>
      )}

      {/* ===== EDIT STUDENT MODAL ===== */}
      {editingStudent && mounted && createPortal(
        <div className="fixed inset-0 z-[99999] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-surface rounded-3xl p-6 sm:p-7 max-w-md w-full shadow-2xl border border-border-ui text-foreground space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex justify-between items-center border-b border-border-ui pb-3.5">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-primary-500/10 border border-primary-500/20 text-primary-600 dark:text-primary-400 flex items-center justify-center">
                  <Edit3 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-black text-foreground">تعديل بيانات الطالب</h3>
                  <p className="text-[11px] text-muted">تحديث الاسم ورقم الهاتف</p>
                </div>
              </div>
              <button
                onClick={() => setEditingStudent(null)}
                className="w-8 h-8 rounded-xl text-muted hover:text-foreground hover:bg-surface-hover flex items-center justify-center transition-colors"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            <div className="space-y-3.5">
              <div>
                <label className="text-xs font-bold text-foreground mb-1.5 block">الاسم الأول *</label>
                <input
                  type="text"
                  value={editForm.firstName}
                  onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })}
                  className="w-full bg-background border border-border-ui rounded-2xl px-4 py-2.5 text-xs font-medium focus:outline-none focus:border-primary-500 transition-colors shadow-2xs"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-foreground mb-1.5 block">الاسم الأخير / العائلة *</label>
                <input
                  type="text"
                  value={editForm.lastName}
                  onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })}
                  className="w-full bg-background border border-border-ui rounded-2xl px-4 py-2.5 text-xs font-medium focus:outline-none focus:border-primary-500 transition-colors shadow-2xs"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-foreground block">البريد الإلكتروني</label>
                  <span className="text-[10px] font-bold text-muted bg-surface-hover px-2 py-0.5 rounded-lg border border-border-ui">
                    🔒 هوية الحساب
                  </span>
                </div>
                <input
                  type="email"
                  value={editForm.email}
                  disabled
                  readOnly
                  className="w-full bg-surface-hover/70 border border-border-ui/80 rounded-2xl px-4 py-2.5 text-xs font-mono font-medium text-muted cursor-not-allowed select-all"
                  dir="ltr"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-foreground mb-1.5 block">رقم الهاتف</label>
                <input
                  type="text"
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className="w-full bg-background border border-border-ui rounded-2xl px-4 py-2.5 text-xs font-medium focus:outline-none focus:border-primary-500 transition-colors shadow-2xs font-mono"
                  dir="ltr"
                />
              </div>
            </div>

            <div className="flex items-center gap-2.5 pt-3.5 border-t border-border-ui/70">
              <button
                onClick={() => setEditingStudent(null)}
                className="flex-1 py-2.5 text-xs font-bold text-muted hover:bg-surface-hover rounded-2xl border border-border-ui transition-colors"
              >
                إلغاء
              </button>
              <button
                onClick={handleSaveEdit}
                disabled={saveLoading}
                className="flex-1 py-2.5 bg-primary-600 hover:bg-primary-700 text-white font-black rounded-2xl text-xs shadow-xs disabled:opacity-50 transition-all active:scale-98"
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
        <div className="fixed inset-0 z-[99999] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-surface rounded-3xl p-6 sm:p-7 max-w-sm w-full shadow-2xl border border-border-ui text-center space-y-4 animate-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center">
              {modalState.type === "success" && (
                <div className="w-full h-full rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/60 flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
              )}
              {modalState.type === "error" && (
                <div className="w-full h-full rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-border-ui flex items-center justify-center">
                  <XCircle className="w-6 h-6" />
                </div>
              )}
              {modalState.type === "info" && (
                <div className="w-full h-full rounded-2xl bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20 flex items-center justify-center">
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
              className="w-full py-2.5 bg-primary-600 hover:bg-primary-700 text-white font-black rounded-2xl text-xs transition-all shadow-xs active:scale-98"
            >
              حسناً، فهمت
            </button>
          </div>
        </div>,
        document.body
      )}

      {/* ===== CONFIRMATION DIALOG ===== */}
      {confirmAction && mounted && createPortal(
        <div className="fixed inset-0 z-[99999] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-surface rounded-3xl p-6 sm:p-7 max-w-sm w-full shadow-2xl border border-border-ui text-center space-y-4 animate-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-border-ui mx-auto flex items-center justify-center">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="space-y-1">
              <h3 className="text-base font-black text-foreground">{confirmAction.title}</h3>
              <p className="text-xs text-muted leading-relaxed">{confirmAction.message}</p>
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                onClick={() => setConfirmAction(null)}
                className="flex-1 py-2.5 bg-surface-hover hover:bg-border-ui text-muted font-bold rounded-2xl text-xs border border-border-ui transition-colors"
              >
                إلغاء
              </button>
              <button
                onClick={confirmAction.onConfirm}
                className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-black rounded-2xl text-xs transition-all shadow-xs active:scale-98"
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
