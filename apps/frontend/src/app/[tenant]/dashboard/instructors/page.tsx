"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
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
} from "lucide-react";
import api from "@/lib/api";
import PlanLockScreen from "@/components/PlanLockScreen";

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
    description: "فحص إيصالات فودافون كاش وإنستاباي وقبول أو رفض طلبات الانضمام",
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
      <div className="p-6 md:p-10 max-w-7xl mx-auto space-y-6">
        <div className="h-8 w-48 bg-surface-hover animate-pulse rounded-lg" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 bg-surface-hover animate-pulse rounded-2xl" />
          ))}
        </div>
        <div className="h-80 bg-surface-hover animate-pulse rounded-2xl" />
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

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-surface border border-border-ui p-6 rounded-2xl shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center">
              <GraduationCap className="w-5 h-5" />
            </div>
            <h1 className="text-2xl font-black text-foreground tracking-tight">فريق المعلمين والمحاضرين</h1>
          </div>
          <p className="text-xs md:text-sm font-bold text-muted">
            إضافة وإدارة حسابات المدرسين المساعدين وتمكينهم من إدارة الكورسات والدروس والكويزات.
          </p>
        </div>

        <button
          onClick={() => {
            setAddError("");
            setShowAddModal(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-primary-600 hover:bg-primary-700 active:scale-95 text-white font-bold text-xs md:text-sm rounded-xl shadow-md shadow-primary-600/20 transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة محاضر جديد</span>
        </button>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-surface border border-border-ui p-5 rounded-2xl shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center shrink-0">
            <GraduationCap className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-bold text-muted">إجمالي المحاضرين</p>
            <p className="text-2xl font-black text-foreground">{instructors.length}</p>
          </div>
        </div>

        <div className="bg-surface border border-border-ui p-5 rounded-2xl shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-success-50 dark:bg-success-500/10 text-success-600 dark:text-success-400 flex items-center justify-center shrink-0">
            <UserCheck className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-bold text-muted">المحاضرون النشطون</p>
            <p className="text-2xl font-black text-foreground">{activeCount}</p>
          </div>
        </div>

        <div className="bg-surface border border-border-ui p-5 rounded-2xl shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-warning-50 dark:bg-warning-500/10 text-warning-600 dark:text-warning-400 flex items-center justify-center shrink-0">
            <UserX className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-bold text-muted">الحسابات الموقوفة</p>
            <p className="text-2xl font-black text-foreground">{suspendedCount}</p>
          </div>
        </div>
      </div>

      {/* Search & List */}
      <div className="bg-surface border border-border-ui rounded-2xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-border-ui flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-muted absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="البحث بالاسم، البريد أو الهاتف..."
              className="w-full pl-4 pr-10 py-2.5 bg-surface-hover border border-border-ui rounded-xl text-xs font-bold focus:outline-none focus:border-primary-500 transition-colors"
            />
          </div>

          <span className="text-xs font-bold text-muted self-end sm:self-center">
            عرض {filteredInstructors.length} من أصل {instructors.length} محاضر
          </span>
        </div>

        {filteredInstructors.length === 0 ? (
          <div className="p-12 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-surface-hover text-muted flex items-center justify-center mx-auto">
              <GraduationCap className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <p className="text-base font-black text-foreground">لا يوجد محاضرون مضافون حالياً</p>
              <p className="text-xs font-bold text-muted">
                {searchQuery ? "لم يتم العثور على نتائج تطابق بحثك." : "ابدأ ببناء فريقك التعليمي وإضافة المحاضرين المساعدين."}
              </p>
            </div>
            {!searchQuery && (
              <button
                onClick={() => {
                  setAddError("");
                  setShowAddModal(true);
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary-600 hover:bg-primary-700 text-white font-bold text-xs rounded-xl shadow-sm transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة أول محاضر</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse text-xs min-w-[720px]">
              <thead className="bg-surface-hover/50 text-muted font-black border-b border-border-ui">
                <tr>
                  <th className="py-3.5 px-4">المحاضر</th>
                  <th className="py-3.5 px-4">البريد الإلكتروني</th>
                  <th className="py-3.5 px-4">رقم الهاتف</th>
                  <th className="py-3.5 px-4">الصلاحيات</th>
                  <th className="py-3.5 px-4">الحالة</th>
                  <th className="py-3.5 px-4">تاريخ الانضمام</th>
                  <th className="py-3.5 px-4 text-center">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-ui font-bold">
                {filteredInstructors.map((inst) => (
                  <tr key={inst.id} className="hover:bg-surface-hover/30 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-primary-100 dark:bg-primary-500/20 text-primary-700 dark:text-primary-300 font-black text-sm flex items-center justify-center shrink-0">
                          {inst.firstName.charAt(0)}
                        </div>
                        <div>
                          <p className="text-foreground font-black text-xs">
                            {inst.firstName} {inst.lastName}
                          </p>
                          <span className="text-[10px] text-primary-600 dark:text-primary-400">مدرس مساعد</span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-foreground/80 font-mono" dir="ltr">
                      {inst.email}
                    </td>
                    <td className="py-3.5 px-4 text-foreground/80 font-mono" dir="ltr">
                      {inst.phone || "—"}
                    </td>
                    <td className="py-3.5 px-4">
                      {inst.permissions && inst.permissions.length === PERMISSION_OPTIONS.length ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-black bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                          كامل الصلاحيات ({PERMISSION_OPTIONS.length})
                        </span>
                      ) : !inst.permissions || inst.permissions.length === 0 ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-black bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                          لا توجد صلاحيات (0)
                        </span>
                      ) : (
                        <div className="flex flex-wrap gap-1 max-w-[200px]">
                          {inst.permissions.map((permKey) => {
                            const p = PERMISSION_OPTIONS.find((opt) => opt.key === permKey);
                            if (!p) return null;
                            return (
                              <span
                                key={permKey}
                                className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-surface-hover text-foreground/80 border border-border-ui"
                              >
                                {p.tag}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      {inst.isSuspended ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black bg-danger-50 dark:bg-danger-500/10 text-danger-600 dark:text-danger-400 border border-danger-500/20">
                          <ShieldAlert className="w-3 h-3" />
                          <span>موقوف</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black bg-success-50 dark:bg-success-500/10 text-success-600 dark:text-success-400 border border-success-500/20">
                          <ShieldCheck className="w-3 h-3" />
                          <span>نشط</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-muted">
                      {new Date(inst.createdAt).toLocaleDateString("ar-EG", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => handleOpenEdit(inst)}
                          className="p-2 rounded-lg text-muted hover:text-foreground hover:bg-surface-hover transition-colors"
                          title="تعديل البيانات"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeletingInstructor(inst)}
                          className="p-2 rounded-lg text-danger-500 hover:text-danger-700 hover:bg-danger-50 dark:hover:bg-danger-500/10 transition-colors"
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
          </div>
        )}
      </div>

      {/* Add Instructor Modal */}
      {mounted &&
        showAddModal &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-surface border border-border-ui rounded-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
              <div className="p-5 border-b border-border-ui flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-primary-50 dark:bg-primary-500/10 text-primary-600 flex items-center justify-center">
                    <Plus className="w-4 h-4" />
                  </div>
                  <h3 className="text-base font-black text-foreground">إضافة مدرس مساعد جديد للأكاديمية</h3>
                </div>
                <button
                  onClick={() => setShowAddModal(false)}
                  className="w-8 h-8 rounded-lg text-muted hover:text-foreground hover:bg-surface-hover flex items-center justify-center transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleAddSubmit} className="p-6 space-y-4 overflow-y-auto flex-1">
                {addError && (
                  <div className="p-3.5 bg-danger-50 dark:bg-danger-500/10 border border-danger-200 dark:border-danger-500/20 rounded-xl text-danger-600 dark:text-danger-400 font-bold text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{addError}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-muted">الاسم الأول *</label>
                    <input
                      type="text"
                      required
                      value={addForm.firstName}
                      onChange={(e) => setAddForm({ ...addForm, firstName: e.target.value })}
                      placeholder="مثال: د. محمد"
                      className="w-full px-3.5 py-2.5 bg-surface-hover border border-border-ui rounded-xl text-xs font-bold focus:outline-none focus:border-primary-500"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-muted">اسم العائلة *</label>
                    <input
                      type="text"
                      required
                      value={addForm.lastName}
                      onChange={(e) => setAddForm({ ...addForm, lastName: e.target.value })}
                      placeholder="مثال: الفقي"
                      className="w-full px-3.5 py-2.5 bg-surface-hover border border-border-ui rounded-xl text-xs font-bold focus:outline-none focus:border-primary-500"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-muted">البريد الإلكتروني (لتسجيل الدخول) *</label>
                  <input
                    type="email"
                    required
                    value={addForm.email}
                    onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
                    placeholder="instructor@academy.com"
                    dir="ltr"
                    className="w-full px-3.5 py-2.5 bg-surface-hover border border-border-ui rounded-xl text-xs font-bold focus:outline-none focus:border-primary-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-muted">رقم الهاتف (اختياري)</label>
                  <input
                    type="tel"
                    value={addForm.phone}
                    onChange={(e) => setAddForm({ ...addForm, phone: e.target.value })}
                    placeholder="01012345678"
                    dir="ltr"
                    className="w-full px-3.5 py-2.5 bg-surface-hover border border-border-ui rounded-xl text-xs font-bold focus:outline-none focus:border-primary-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-muted">كلمة المرور الابتدائية *</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={addForm.password}
                    onChange={(e) => setAddForm({ ...addForm, password: e.target.value })}
                    placeholder="••••••••"
                    dir="ltr"
                    className="w-full px-3.5 py-2.5 bg-surface-hover border border-border-ui rounded-xl text-xs font-bold focus:outline-none focus:border-primary-500"
                  />
                  <p className="text-[10px] text-muted font-bold">
                    يجب ألا تقل عن 8 أحرف. (يتم التحكم في كلمة المرور وتغييرها حصراً من قبلك كمعلم، ولا يملك المساعد صلاحية تغييرها بنفسه).
                  </p>
                </div>

                {/* Granular Permissions Section */}
                <div className="space-y-2.5 pt-3 border-t border-border-ui">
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
                        className="text-[11px] font-black text-primary-600 dark:text-primary-400 hover:underline"
                      >
                        تحديد الكل
                      </button>
                      <span className="text-muted text-[10px]">•</span>
                      <button
                        type="button"
                        onClick={() => setAddForm((prev) => ({ ...prev, permissions: [] }))}
                        className="text-[11px] font-black text-muted hover:text-foreground transition-colors"
                      >
                        إلغاء الكل
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] text-muted font-bold">
                    حدد المهام والأقسام المسموح للمساعد بالوصول إليها وإدارتها في المنصة
                  </p>

                  <div className="space-y-2 max-h-48 overflow-y-auto pr-0.5">
                    {PERMISSION_OPTIONS.map((opt) => {
                      const isChecked = addForm.permissions.includes(opt.key);
                      return (
                        <label
                          key={opt.key}
                          className={`flex items-start gap-3 p-2.5 rounded-xl border transition-all cursor-pointer ${
                            isChecked
                              ? "bg-primary-50/40 dark:bg-primary-500/10 border-primary-500/40 text-foreground"
                              : "bg-surface-hover/50 border-border-ui text-muted hover:border-border-ui/80"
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
                            className="mt-0.5 rounded border-border-ui text-primary-600 focus:ring-primary-500 shrink-0 cursor-pointer"
                          />
                          <div className="space-y-0.5 flex-1">
                            <span className="text-xs font-black block text-foreground">
                              {opt.label}
                            </span>
                            <span className="text-[10px] font-normal block text-muted leading-tight">
                              {opt.description}
                            </span>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-3 border-t border-border-ui flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="px-5 py-2.5 rounded-xl border border-border-ui text-xs font-bold text-muted hover:text-foreground hover:bg-surface-hover transition-colors"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={addLoading}
                    className="px-6 py-2.5 bg-primary-600 hover:bg-primary-700 active:scale-95 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-sm transition-all"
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
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-surface border border-border-ui rounded-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
              <div className="p-5 border-b border-border-ui flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-primary-50 dark:bg-primary-500/10 text-primary-600 flex items-center justify-center">
                    <Edit2 className="w-4 h-4" />
                  </div>
                  <h3 className="text-base font-black text-foreground">تعديل بيانات المحاضر</h3>
                </div>
                <button
                  onClick={() => setEditingInstructor(null)}
                  className="w-8 h-8 rounded-lg text-muted hover:text-foreground hover:bg-surface-hover flex items-center justify-center transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleEditSubmit} className="p-6 space-y-4 overflow-y-auto flex-1">
                {editError && (
                  <div className="p-3.5 bg-danger-50 dark:bg-danger-500/10 border border-danger-200 dark:border-danger-500/20 rounded-xl text-danger-600 dark:text-danger-400 font-bold text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{editError}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-muted">الاسم الأول *</label>
                    <input
                      type="text"
                      required
                      value={editForm.firstName}
                      onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-surface-hover border border-border-ui rounded-xl text-xs font-bold focus:outline-none focus:border-primary-500"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-muted">اسم العائلة *</label>
                    <input
                      type="text"
                      required
                      value={editForm.lastName}
                      onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-surface-hover border border-border-ui rounded-xl text-xs font-bold focus:outline-none focus:border-primary-500"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-muted">رقم الهاتف</label>
                  <input
                    type="tel"
                    value={editForm.phone}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                    dir="ltr"
                    className="w-full px-3.5 py-2.5 bg-surface-hover border border-border-ui rounded-xl text-xs font-bold focus:outline-none focus:border-primary-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-muted">تعيين كلمة مرور جديدة للمساعد (اختياري)</label>
                  <input
                    type="password"
                    minLength={8}
                    value={editForm.password}
                    onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                    placeholder="اتركه فارغاً إذا كنت لا ترغب في التغيير"
                    dir="ltr"
                    className="w-full px-3.5 py-2.5 bg-surface-hover border border-border-ui rounded-xl text-xs font-bold focus:outline-none focus:border-primary-500"
                  />
                  <p className="text-[10px] text-muted font-bold">
                    يمكنك تغيير كلمة المرور للمساعد في أي وقت من هنا. لا يملك المساعد خيار تغييرها بنفسه.
                  </p>
                </div>

                <div className="p-4 bg-surface-hover/50 border border-border-ui rounded-xl flex items-center justify-between">
                  <div className="space-y-0.5">
                    <p className="text-xs font-black text-foreground">حالة الحساب</p>
                    <p className="text-[11px] text-muted font-bold">
                      {editForm.isSuspended ? "الحساب موقوف ولا يمكنه تسجيل الدخول" : "الحساب نشط ويمتلك الصلاحيات المحددة"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditForm({ ...editForm, isSuspended: !editForm.isSuspended })}
                    className={`px-3 py-1.5 rounded-lg text-xs font-black transition-colors ${
                      editForm.isSuspended
                        ? "bg-danger-50 dark:bg-danger-500/15 text-danger-600 dark:text-danger-400 border border-danger-500/30"
                        : "bg-success-50 dark:bg-success-500/15 text-success-600 dark:text-success-400 border border-success-500/30"
                    }`}
                  >
                    {editForm.isSuspended ? "موقوف (اضغط للتفعيل)" : "نشط (اضغط للإيقاف)"}
                  </button>
                </div>

                {/* Granular Permissions Section */}
                <div className="space-y-2.5 pt-3 border-t border-border-ui">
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
                        className="text-[11px] font-black text-primary-600 dark:text-primary-400 hover:underline"
                      >
                        تحديد الكل
                      </button>
                      <span className="text-muted text-[10px]">•</span>
                      <button
                        type="button"
                        onClick={() => setEditForm((prev) => ({ ...prev, permissions: [] }))}
                        className="text-[11px] font-black text-muted hover:text-foreground transition-colors"
                      >
                        إلغاء الكل
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] text-muted font-bold">
                    حدد المهام والأقسام المسموح للمساعد بالوصول إليها وإدارتها في المنصة
                  </p>

                  <div className="space-y-2 max-h-48 overflow-y-auto pr-0.5">
                    {PERMISSION_OPTIONS.map((opt) => {
                      const isChecked = editForm.permissions.includes(opt.key);
                      return (
                        <label
                          key={opt.key}
                          className={`flex items-start gap-3 p-2.5 rounded-xl border transition-all cursor-pointer ${
                            isChecked
                              ? "bg-primary-50/40 dark:bg-primary-500/10 border-primary-500/40 text-foreground"
                              : "bg-surface-hover/50 border-border-ui text-muted hover:border-border-ui/80"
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
                            className="mt-0.5 rounded border-border-ui text-primary-600 focus:ring-primary-500 shrink-0 cursor-pointer"
                          />
                          <div className="space-y-0.5 flex-1">
                            <span className="text-xs font-black block text-foreground">
                              {opt.label}
                            </span>
                            <span className="text-[10px] font-normal block text-muted leading-tight">
                              {opt.description}
                            </span>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-3 border-t border-border-ui flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setEditingInstructor(null)}
                    className="px-5 py-2.5 rounded-xl border border-border-ui text-xs font-bold text-muted hover:text-foreground hover:bg-surface-hover transition-colors"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={editLoading}
                    className="px-6 py-2.5 bg-primary-600 hover:bg-primary-700 active:scale-95 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-sm transition-all"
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
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-surface border border-border-ui rounded-2xl w-full max-w-md p-6 space-y-5 shadow-2xl text-center animate-in zoom-in-95 duration-200">
              <div className="w-14 h-14 rounded-2xl bg-danger-50 dark:bg-danger-500/10 text-danger-600 dark:text-danger-400 flex items-center justify-center mx-auto border border-danger-500/20">
                <Trash2 className="w-7 h-7" />
              </div>

              <div className="space-y-2">
                <h3 className="text-lg font-black text-foreground">تأكيد حذف المحاضر</h3>
                <p className="text-xs font-bold text-muted leading-relaxed">
                  هل أنت متأكد من رغبتك في حذف حساب المحاضر{" "}
                  <strong className="text-foreground">
                    {deletingInstructor.firstName} {deletingInstructor.lastName}
                  </strong>
                  ؟ سيتم إلغاء صلاحيات دخوله إلى لوحة التحكم فوراً.
                </p>
              </div>

              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setDeletingInstructor(null)}
                  className="px-5 py-2.5 rounded-xl border border-border-ui text-xs font-bold text-muted hover:text-foreground hover:bg-surface-hover transition-colors"
                >
                  تراجع
                </button>
                <button
                  type="button"
                  onClick={handleDeleteSubmit}
                  disabled={deleteLoading}
                  className="px-6 py-2.5 bg-danger-600 hover:bg-danger-700 active:scale-95 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-md shadow-danger-600/20 transition-all"
                >
                  {deleteLoading ? "جاري الحذف..." : "نعم، احذف المحاضر"}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
