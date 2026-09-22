"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  GraduationCap,
  Plus,
  Search,
  ShieldCheck,
  ShieldAlert,
  Edit2,
  Trash2,
  X,
  AlertCircle,
  UserCheck,
  UserX,
  ArrowRight,
  Mail,
  Phone,
  Lock,
  Key,
  CheckCircle2,
  Layers,
} from "lucide-react";
import api from "@/lib/api";
import PlanLockScreen from "@/components/PlanLockScreen";
import PageHeader from "@/components/ui/PageHeader";
import { DataTableShell } from "@/components/ui/DataTableShell";
import { MetricStrip, type MetricItem } from "@/components/ui/MetricStrip";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";

interface Instructor {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  permissions?: string[];
  isSuspended: boolean;
  createdAt: string;
}

const PERMISSION_OPTIONS = [
  {
    key: "manage_courses",
    label: "إدارة الكورسات والمحاضرات",
    tag: "الكورسات",
    description: "إضافة وتعديل وحذف الكورسات، الفصول، الدروس، رفع الفيديوهات والمذكرات",
  },
  {
    key: "manage_quizzes",
    label: "الاختبارات والتصحيح",
    tag: "الاختبارات",
    description: "إعداد الكويزات، مراجعة إجابات الطلاب، وتصحيح الأسئلة المقالية",
  },
  {
    key: "manage_payments",
    label: "مراجعة واعتماد الاشتراكات",
    tag: "المدفوعات",
    description: "فحص إيصالات المحافظ الإلكترونية وإنستاباي وقبول أو رفض طلبات الانضمام",
  },
  {
    key: "view_students",
    label: "شؤون الطلاب",
    tag: "الطلاب",
    description: "استعراض قائمة الطلاب المسجلين، بيانات التواصل، ومتابعة تقدمهم",
  },
  {
    key: "manage_coupons",
    label: "كوبونات الخصم",
    tag: "الكوبونات",
    description: "إنشاء وتوليد أكواد الخصم وتفعيلها أو إيقافها",
  },
];

export default function InstructorsPage() {
  const [instructors, setInstructors] = useState<Instructor[]>([]);
  const [loading, setLoading] = useState(true);
  const [planLocked, setPlanLocked] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [mounted, setMounted] = useState(false);

  // Add Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [addForm, setAddForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    phone: "",
    permissions: PERMISSION_OPTIONS.map((p) => p.key) as string[],
  });
  const [addLoading, setAddLoading] = useState(false);
  const [addError, setAddError] = useState("");

  // Edit Modal State
  const [editingInstructor, setEditingInstructor] = useState<Instructor | null>(null);
  const [editForm, setEditForm] = useState({
    firstName: "",
    lastName: "",
    phone: "",
    password: "",
    isSuspended: false,
    permissions: [] as string[],
  });
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState("");

  // Delete Modal State
  const [deletingInstructor, setDeletingInstructor] = useState<Instructor | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    setMounted(true);
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const init = async () => {
    try {
      setLoading(true);
      const meRes = await api.get("/auth/me").catch(() => null);
      if (meRes?.data?.user?.role === "INSTRUCTOR") {
        window.location.href = "/dashboard";
        return;
      }
      const statsRes = await api.get("/tenant/stats").catch(() => null);
      if (statsRes?.data?.planLimits && statsRes.data.planLimits.allowInstructors === false) {
        setPlanLocked(true);
        setLoading(false);
        return;
      }

      await fetchInstructors();
    } catch (err) {
      console.error("Failed to initialize instructors page", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchInstructors = async () => {
    try {
      const res = await api.get("/tenant/instructors");
      if (res.data?.isAllowed === false) {
        setPlanLocked(true);
        return;
      }
      setInstructors(res.data?.instructors || []);
    } catch (err: any) {
      if (err?.response?.status === 403) {
        setPlanLocked(true);
      }
    }
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError("");
    setAddLoading(true);

    try {
      const res = await api.post("/tenant/instructors", addForm);
      setInstructors((prev) => [res.data.instructor, ...prev]);
      setShowAddModal(false);
      setAddForm({
        firstName: "",
        lastName: "",
        email: "",
        password: "",
        phone: "",
        permissions: PERMISSION_OPTIONS.map((p) => p.key),
      });
    } catch (err: any) {
      setAddError(err?.response?.data?.error || "حدث خطأ أثناء إضافة المحاضر.");
    } finally {
      setAddLoading(false);
    }
  };

  const handleOpenEdit = (inst: Instructor) => {
    setEditingInstructor(inst);
    setEditForm({
      firstName: inst.firstName,
      lastName: inst.lastName,
      phone: inst.phone || "",
      password: "",
      isSuspended: inst.isSuspended,
      permissions:
        Array.isArray(inst.permissions)
          ? inst.permissions
          : PERMISSION_OPTIONS.map((p) => p.key),
    });
    setEditError("");
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingInstructor) return;
    setEditError("");
    setEditLoading(true);

    try {
      const payload: any = {
        firstName: editForm.firstName,
        lastName: editForm.lastName,
        phone: editForm.phone || null,
        isSuspended: editForm.isSuspended,
        permissions: editForm.permissions,
      };
      if (editForm.password.trim()) {
        payload.password = editForm.password;
      }

      const res = await api.put(`/tenant/instructors/${editingInstructor.id}`, payload);
      setInstructors((prev) =>
        prev.map((item) => (item.id === editingInstructor.id ? res.data.instructor : item))
      );
      setEditingInstructor(null);
    } catch (err: any) {
      setEditError(err?.response?.data?.error || "حدث خطأ أثناء تحديث بيانات المحاضر.");
    } finally {
      setEditLoading(false);
    }
  };

  const handleDeleteSubmit = async () => {
    if (!deletingInstructor) return;
    setDeleteLoading(true);

    try {
      await api.delete(`/tenant/instructors/${deletingInstructor.id}`);
      setInstructors((prev) => prev.filter((item) => item.id !== deletingInstructor.id));
      setDeletingInstructor(null);
    } catch (err: any) {
      alert(err?.response?.data?.error || "حدث خطأ أثناء حذف المحاضر.");
    } finally {
      setDeleteLoading(false);
    }
  };

  const filteredInstructors = instructors.filter((inst) => {
    const term = searchQuery.toLowerCase();
    const fullName = `${inst.firstName} ${inst.lastName}`.toLowerCase();
    const email = inst.email.toLowerCase();
    const phone = inst.phone ? inst.phone.toLowerCase() : "";
    return fullName.includes(term) || email.includes(term) || phone.includes(term);
  });

  const activeCount = instructors.filter((i) => !i.isSuspended).length;
  const suspendedCount = instructors.filter((i) => i.isSuspended).length;

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <div className="relative w-16 h-16">
          <div className="absolute inset-0 rounded-full border-4 border-primary-500/20"></div>
          <div className="absolute inset-0 rounded-full border-4 border-primary-600 border-t-transparent animate-spin"></div>
        </div>
        <p className="text-sm font-bold text-muted animate-pulse">جاري تحميل فريق المعلمين والمساعدين...</p>
      </div>
    );
  }

  if (planLocked) {
    return (
      <PlanLockScreen
        title="ميزة إدارة فريق المعلمين غير متاحة في باقتك الحالية"
        description="أضف معلمين ومحاضرين مساعدين لمشاركتك في إدارة الكورسات ورفع الدروس وتصحيح الاختبارات التفاعلية والتواصل مع الطلاب."
        planLabel="BASIC (الأساسية)"
      />
    );
  }

  const instructorMetrics: MetricItem[] = [
    {
      label: "إجمالي فريق العمل",
      value: instructors.length.toLocaleString("ar-EG"),
    },
    {
      label: "الحسابات النشطة",
      value: activeCount.toLocaleString("ar-EG"),
      tone: "positive",
    },
    {
      label: "الحسابات الموقوفة",
      value: suspendedCount.toLocaleString("ar-EG"),
      tone: suspendedCount > 0 ? "danger" : "neutral",
    },
  ];

  return (
    <div className="w-full space-y-8">
      {/* 1. Page Header */}
      <PageHeader
        title="فريق المعلمين والمساعدين"
        description="عيّن مساعدين لمشاركتك في إدارة الكورسات، تصحيح الاختبارات، مراجعة إيصالات الدفع، وإدارة شؤون الطلاب."
        actions={
          <Button
            onClick={() => {
              setAddError("");
              setShowAddModal(true);
            }}
          >
            <Plus className="w-4 h-4" />
            <span>إضافة محاضر جديد</span>
          </Button>
        }
      />

      {/* 2. Metric Strip */}
      <MetricStrip items={instructorMetrics} ariaLabel="إحصائيات فريق المعلمين" />

      {/* 3. Search and Actions Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
        <div className="relative w-full sm:w-96">
          <Search className="w-4 h-4 text-muted absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="البحث بالاسم، البريد أو رقم الهاتف..."
            className="w-full pl-4 pr-10 py-2 bg-surface border border-border-ui rounded-xl text-xs font-bold text-foreground focus:outline-none focus:border-primary-600 transition-colors"
          />
        </div>

        <span className="text-xs font-mono font-bold text-muted">
          عرض {filteredInstructors.length} من أصل {instructors.length} محاضر
        </span>
      </div>

      {/* 4. Instructors Table */}
      {filteredInstructors.length === 0 ? (
        <div className="p-16 text-center space-y-4 border border-border-ui rounded-2xl bg-surface">
          <div className="w-16 h-16 rounded-2xl bg-surface-hover text-muted flex items-center justify-center mx-auto">
            <GraduationCap className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <p className="text-base font-black text-foreground">لا يوجد محاضرون مضافون حالياً</p>
            <p className="text-xs font-bold text-muted max-w-sm mx-auto">
              {searchQuery ? "لم يتم العثور على نتائج تطابق بحثك." : "ابدأ ببناء فريقك التعليمي وإضافة المحاضرين المساعدين الآن."}
            </p>
          </div>
          {!searchQuery && (
            <Button
              onClick={() => {
                setAddError("");
                setShowAddModal(true);
              }}
              className="mt-2"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة أول محاضر</span>
            </Button>
          )}
        </div>
      ) : (
        <DataTableShell label="قائمة المعلمين والمساعدين" minWidth="min-w-[780px]">
          <table className="w-full text-start">
            <thead>
              <tr className="text-muted text-xs font-bold border-b border-border-ui bg-surface-hover/40">
                <th className="py-3.5 px-6 text-start">المحاضر</th>
                <th className="py-3.5 px-6 text-start">البريد ورقم الهاتف</th>
                <th className="py-3.5 px-6 text-start">صلاحيات النظام</th>
                <th className="py-3.5 px-6 text-center">حالة الحساب</th>
                <th className="py-3.5 px-6 text-start">تاريخ الانضمام</th>
                <th className="sticky left-0 z-20 bg-surface-hover/95 py-3.5 px-6 text-center border-s border-border-ui shadow-[6px_0_16px_rgba(0,0,0,0.08)] dark:shadow-[6px_0_16px_rgba(0,0,0,0.35)]">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-ui/50">
              {filteredInstructors.map((inst) => (
                <tr key={inst.id} className="group hover:bg-surface-hover/30 transition-colors">
                  <td className="py-4 px-6">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-primary-50 dark:bg-primary-950/40 text-primary-700 dark:text-primary-300 font-bold text-sm flex items-center justify-center shrink-0 border border-primary-200 dark:border-primary-800">
                        {inst.firstName.charAt(0)}
                      </div>
                      <div>
                        <p className="text-foreground font-bold text-xs">
                          {inst.firstName} {inst.lastName}
                        </p>
                        <span className="text-[10px] font-medium text-primary-600 dark:text-primary-400">مدرس مساعد</span>
                      </div>
                    </div>
                  </td>

                  <td className="py-4 px-6">
                    <p className="text-xs font-bold text-foreground font-mono" dir="ltr">{inst.email}</p>
                    <p className="text-[10px] font-medium text-muted mt-0.5" dir="ltr">{inst.phone || "بدون هاتف"}</p>
                  </td>

                  <td className="py-4 px-6">
                    {inst.permissions && inst.permissions.length === PERMISSION_OPTIONS.length ? (
                      <Badge variant="primary">
                        كامل الصلاحيات ({PERMISSION_OPTIONS.length})
                      </Badge>
                    ) : !inst.permissions || inst.permissions.length === 0 ? (
                      <Badge variant="danger">
                        لا توجد صلاحيات
                      </Badge>
                    ) : (
                      <div className="flex flex-wrap gap-1 max-w-[220px]">
                        {inst.permissions.map((permKey) => {
                          const p = PERMISSION_OPTIONS.find((opt) => opt.key === permKey);
                          if (!p) return null;
                          return (
                            <span
                              key={permKey}
                              className="px-2 py-0.5 rounded text-[10px] font-medium bg-surface-hover text-foreground/80 border border-border-ui"
                            >
                              {p.tag}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </td>

                  <td className="py-4 px-6 text-center">
                    {inst.isSuspended ? (
                      <Badge variant="danger">
                        <ShieldAlert className="w-3.5 h-3.5" />
                        <span>موقوف</span>
                      </Badge>
                    ) : (
                      <Badge variant="success">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>نشط</span>
                      </Badge>
                    )}
                  </td>

                  <td className="py-4 px-6 text-xs font-medium text-muted">
                    {new Date(inst.createdAt).toLocaleDateString("ar-EG", {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </td>

                  <td className="sticky left-0 z-10 bg-surface group-hover:bg-surface-hover/95 transition-colors py-4 px-6 text-center border-s border-border-ui shadow-[6px_0_16px_rgba(0,0,0,0.08)] dark:shadow-[6px_0_16px_rgba(0,0,0,0.35)]">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        onClick={() => handleOpenEdit(inst)}
                        className="p-2 rounded-lg text-muted hover:text-foreground hover:bg-surface-hover border border-transparent hover:border-border-ui transition-all cursor-pointer"
                        title="تعديل البيانات والصلاحيات"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setDeletingInstructor(inst)}
                        className="p-2 rounded-lg text-danger-600 hover:text-danger-700 hover:bg-danger-50 dark:hover:bg-danger-950/20 transition-colors cursor-pointer"
                        title="حذف المحاضر"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </DataTableShell>
      )}

      {/* Add Instructor Modal */}
      {mounted &&
        showAddModal &&
        createPortal(
          <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-200">
            <div className="bg-surface border border-border-ui/70 rounded-3xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
              <div className="p-6 border-b border-border-ui/60 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-primary-500/10 text-primary-600 flex items-center justify-center">
                    <Plus className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-foreground">إضافة مدرس مساعد جديد</h3>
                    <p className="text-xs text-muted font-medium">بيانات الدخول وتعيين الصلاحيات</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowAddModal(false)}
                  className="w-8 h-8 rounded-xl bg-surface-hover text-muted hover:text-foreground flex items-center justify-center transition-colors font-black text-sm cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleAddSubmit} className="p-6 md:p-8 space-y-4 overflow-y-auto flex-1">
                {addError && (
                  <div className="p-3.5 bg-rose-500/10 border border-rose-500/20 rounded-2xl text-rose-600 dark:text-rose-400 font-bold text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{addError}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-black text-foreground">الاسم الأول *</label>
                    <input
                      type="text"
                      required
                      value={addForm.firstName}
                      onChange={(e) => setAddForm({ ...addForm, firstName: e.target.value })}
                      placeholder="مثال: د. أحمد"
                      className="w-full px-4 py-2.5 bg-background border border-border-ui rounded-2xl text-xs font-bold text-foreground focus:outline-none focus:border-primary-500 shadow-inner"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-black text-foreground">اسم العائلة *</label>
                    <input
                      type="text"
                      required
                      value={addForm.lastName}
                      onChange={(e) => setAddForm({ ...addForm, lastName: e.target.value })}
                      placeholder="مثال: الشناوي"
                      className="w-full px-4 py-2.5 bg-background border border-border-ui rounded-2xl text-xs font-bold text-foreground focus:outline-none focus:border-primary-500 shadow-inner"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-black text-foreground">البريد الإلكتروني (لتسجيل الدخول) *</label>
                  <input
                    type="email"
                    required
                    value={addForm.email}
                    onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
                    placeholder="assistant@academy.com"
                    dir="ltr"
                    className="w-full px-4 py-2.5 bg-background border border-border-ui rounded-2xl text-xs font-mono font-bold text-foreground focus:outline-none focus:border-primary-500 shadow-inner"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-black text-foreground">رقم الهاتف (اختياري)</label>
                  <input
                    type="tel"
                    value={addForm.phone}
                    onChange={(e) => setAddForm({ ...addForm, phone: e.target.value })}
                    placeholder="010xxxxxxxx"
                    dir="ltr"
                    className="w-full px-4 py-2.5 bg-background border border-border-ui rounded-2xl text-xs font-mono font-bold text-foreground focus:outline-none focus:border-primary-500 shadow-inner"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-black text-foreground">كلمة المرور الابتدائية *</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={addForm.password}
                    onChange={(e) => setAddForm({ ...addForm, password: e.target.value })}
                    placeholder="••••••••"
                    dir="ltr"
                    className="w-full px-4 py-2.5 bg-background border border-border-ui rounded-2xl text-xs font-mono font-bold text-foreground focus:outline-none focus:border-primary-500 shadow-inner"
                  />
                  <p className="text-[11px] text-muted font-medium">
                    يجب ألا تقل عن 8 أحرف. (التحكم في كلمة المرور حصراً من قبلك كمعلم مالك للمنصة).
                  </p>
                </div>

                {/* Granular Permissions Section */}
                <div className="space-y-3 pt-3 border-t border-border-ui/60">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-black text-foreground">
                      صلاحيات المساعد ({addForm.permissions.length}/{PERMISSION_OPTIONS.length})
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setAddForm((prev) => ({
                            ...prev,
                            permissions: PERMISSION_OPTIONS.map((p) => p.key),
                          }))
                        }
                        className="text-xs font-black text-primary-600 hover:underline cursor-pointer"
                      >
                        تحديد الكل
                      </button>
                      <span className="text-muted text-xs">•</span>
                      <button
                        type="button"
                        onClick={() => setAddForm((prev) => ({ ...prev, permissions: [] }))}
                        className="text-xs font-black text-muted hover:text-foreground transition-colors cursor-pointer"
                      >
                        إلغاء الكل
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2 max-h-48 overflow-y-auto pr-0.5">
                    {PERMISSION_OPTIONS.map((opt) => {
                      const isChecked = addForm.permissions.includes(opt.key);
                      return (
                        <label
                          key={opt.key}
                          className={`flex items-start gap-3 p-3 rounded-2xl border transition-all cursor-pointer ${
                            isChecked
                              ? "bg-primary-500/5 border-primary-500/30 text-foreground shadow-xs"
                              : "bg-background border-border-ui text-muted hover:border-border-ui/80"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setAddForm((prev) => ({
                                ...prev,
                                permissions: checked
                                  ? [...prev.permissions, opt.key]
                                  : prev.permissions.filter((k) => k !== opt.key),
                              }));
                            }}
                            className="mt-0.5 rounded text-primary-600 focus:ring-primary-500 shrink-0 cursor-pointer accent-primary-600"
                          />
                          <div className="space-y-0.5 flex-1">
                            <span className="text-xs font-black block text-foreground">
                              {opt.label}
                            </span>
                            <span className="text-[11px] font-medium block text-muted leading-tight">
                              {opt.description}
                            </span>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-3 border-t border-border-ui/60 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="px-5 py-2.5 rounded-xl border border-border-ui text-xs font-bold text-muted hover:text-foreground hover:bg-surface-hover transition-colors cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={addLoading}
                    className="px-6 py-2.5 bg-primary-600 hover:bg-primary-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
                  >
                    {addLoading ? "جاري الإضافة..." : "إضافة المحاضر"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Edit Instructor Modal */}
      {mounted &&
        editingInstructor &&
        createPortal(
          <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-200">
            <div className="bg-surface border border-border-ui/70 rounded-3xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
              <div className="p-6 border-b border-border-ui/60 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-primary-500/10 text-primary-600 flex items-center justify-center">
                    <Edit2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-foreground">تعديل بيانات المحاضر</h3>
                    <p className="text-xs text-muted font-medium">{editingInstructor.firstName} {editingInstructor.lastName}</p>
                  </div>
                </div>
                <button
                  onClick={() => setEditingInstructor(null)}
                  className="w-8 h-8 rounded-xl bg-surface-hover text-muted hover:text-foreground flex items-center justify-center transition-colors font-black text-sm cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleEditSubmit} className="p-6 md:p-8 space-y-4 overflow-y-auto flex-1">
                {editError && (
                  <div className="p-3.5 bg-rose-500/10 border border-rose-500/20 rounded-2xl text-rose-600 dark:text-rose-400 font-bold text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{editError}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-black text-foreground">الاسم الأول *</label>
                    <input
                      type="text"
                      required
                      value={editForm.firstName}
                      onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })}
                      className="w-full px-4 py-2.5 bg-background border border-border-ui rounded-2xl text-xs font-bold text-foreground focus:outline-none focus:border-primary-500 shadow-inner"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-black text-foreground">اسم العائلة *</label>
                    <input
                      type="text"
                      required
                      value={editForm.lastName}
                      onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })}
                      className="w-full px-4 py-2.5 bg-background border border-border-ui rounded-2xl text-xs font-bold text-foreground focus:outline-none focus:border-primary-500 shadow-inner"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-black text-foreground">رقم الهاتف</label>
                  <input
                    type="tel"
                    value={editForm.phone}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                    dir="ltr"
                    className="w-full px-4 py-2.5 bg-background border border-border-ui rounded-2xl text-xs font-mono font-bold text-foreground focus:outline-none focus:border-primary-500 shadow-inner"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-black text-foreground">تعيين كلمة مرور جديدة (اختياري)</label>
                  <input
                    type="password"
                    minLength={8}
                    value={editForm.password}
                    onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                    placeholder="اتركه فارغاً إذا كنت لا ترغب في التغيير"
                    dir="ltr"
                    className="w-full px-4 py-2.5 bg-background border border-border-ui rounded-2xl text-xs font-mono font-bold text-foreground focus:outline-none focus:border-primary-500 shadow-inner"
                  />
                  <p className="text-[11px] text-muted font-medium">
                    يمكنك إعادة تعيين كلمة المرور للمساعد في أي وقت من هنا.
                  </p>
                </div>

                <div className="p-4 bg-background border border-border-ui rounded-2xl flex items-center justify-between shadow-inner">
                  <div className="space-y-0.5">
                    <p className="text-xs font-black text-foreground">حالة الحساب</p>
                    <p className="text-[11px] text-muted font-medium">
                      {editForm.isSuspended ? "الحساب موقوف ولا يمكنه تسجيل الدخول" : "الحساب نشط ويمتلك الصلاحيات المحددة"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditForm({ ...editForm, isSuspended: !editForm.isSuspended })}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-colors cursor-pointer border ${
                      editForm.isSuspended
                        ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20"
                        : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                    }`}
                  >
                    {editForm.isSuspended ? "موقوف (اضغط للتفعيل)" : "نشط (اضغط للإيقاف)"}
                  </button>
                </div>

                {/* Granular Permissions Section */}
                <div className="space-y-3 pt-3 border-t border-border-ui/60">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-black text-foreground">
                      صلاحيات المساعد ({editForm.permissions.length}/{PERMISSION_OPTIONS.length})
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setEditForm((prev) => ({
                            ...prev,
                            permissions: PERMISSION_OPTIONS.map((p) => p.key),
                          }))
                        }
                        className="text-xs font-black text-primary-600 hover:underline cursor-pointer"
                      >
                        تحديد الكل
                      </button>
                      <span className="text-muted text-xs">•</span>
                      <button
                        type="button"
                        onClick={() => setEditForm((prev) => ({ ...prev, permissions: [] }))}
                        className="text-xs font-black text-muted hover:text-foreground transition-colors cursor-pointer"
                      >
                        إلغاء الكل
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2 max-h-48 overflow-y-auto pr-0.5">
                    {PERMISSION_OPTIONS.map((opt) => {
                      const isChecked = editForm.permissions.includes(opt.key);
                      return (
                        <label
                          key={opt.key}
                          className={`flex items-start gap-3 p-3 rounded-2xl border transition-all cursor-pointer ${
                            isChecked
                              ? "bg-primary-500/5 border-primary-500/30 text-foreground shadow-xs"
                              : "bg-background border-border-ui text-muted hover:border-border-ui/80"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setEditForm((prev) => ({
                                ...prev,
                                permissions: checked
                                  ? [...prev.permissions, opt.key]
                                  : prev.permissions.filter((k) => k !== opt.key),
                              }));
                            }}
                            className="mt-0.5 rounded text-primary-600 focus:ring-primary-500 shrink-0 cursor-pointer accent-primary-600"
                          />
                          <div className="space-y-0.5 flex-1">
                            <span className="text-xs font-black block text-foreground">
                              {opt.label}
                            </span>
                            <span className="text-[11px] font-medium block text-muted leading-tight">
                              {opt.description}
                            </span>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-3 border-t border-border-ui/60 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setEditingInstructor(null)}
                    className="px-5 py-2.5 rounded-xl border border-border-ui text-xs font-bold text-muted hover:text-foreground hover:bg-surface-hover transition-colors cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={editLoading}
                    className="px-6 py-2.5 bg-primary-600 hover:bg-primary-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
                  >
                    {editLoading ? "جاري الحفظ..." : "حفظ التعديلات"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Delete Confirmation Modal */}
      {mounted &&
        deletingInstructor &&
        createPortal(
          <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-200">
            <div className="bg-surface border border-border-ui/70 rounded-3xl w-full max-w-md p-6 md:p-8 space-y-6 shadow-2xl text-center">
              <div className="w-14 h-14 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto border border-rose-500/20 shadow-xs">
                <Trash2 className="w-7 h-7" />
              </div>

              <div className="space-y-2">
                <h3 className="text-lg font-black text-foreground">تأكيد حذف المحاضر</h3>
                <p className="text-xs font-medium text-muted leading-relaxed">
                  هل أنت متأكد من رغبتك في حذف حساب المحاضر{" "}
                  <strong className="text-foreground">
                    {deletingInstructor.firstName} {deletingInstructor.lastName}
                  </strong>
                  ؟ سيتم إلغاء صلاحيات دخوله إلى المنصة فوراً.
                </p>
              </div>

              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setDeletingInstructor(null)}
                  className="flex-1 py-2.5 rounded-xl border border-border-ui text-xs font-bold text-muted hover:text-foreground hover:bg-surface-hover transition-colors cursor-pointer"
                >
                  تراجع
                </button>
                <button
                  type="button"
                  onClick={handleDeleteSubmit}
                  disabled={deleteLoading}
                  className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 active:scale-98 disabled:opacity-50 text-white text-xs font-black rounded-xl shadow-md shadow-rose-600/20 transition-all cursor-pointer"
                >
                  {deleteLoading ? "جاري الحذف..." : "نعم، احذف الحساب"}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
