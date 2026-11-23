"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import api from "@/lib/api";
import { useAdminRole } from "@/lib/adminIdentity";
import { ConfirmModal } from "@/components/ConfirmModal";
import { getTenantUrl, getTenantHost, getRootDomain } from "@/lib/tenantUrl";
import {
  Building2,
  Plus,
  Search,
  ExternalLink,
  Power,
  Trash2,
  AlertCircle,
  X,
  Sparkles,
  Users,
  Layers,
  ChevronDown,
} from "lucide-react";

export default function AdminTenantsPage() {
  const isOwner = useAdminRole() === "OWNER";
  const [tenants, setTenants] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; name: string } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string>("");

  // Create Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [name, setName] = useState("");
  const [subdomain, setSubdomain] = useState("");
  const [teacherName, setTeacherName] = useState("");
  const [teacherEmail, setTeacherEmail] = useState("");
  const [teacherPassword, setTeacherPassword] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");

  const hostSuffix = `.${getRootDomain()}`;
  const tenantHost = (subdomainStr: string) => getTenantHost(subdomainStr);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const res = await api.get("/admin/tenants");
      setTenants(res.data.tenants || []);
    } catch (error) {
      console.error("Failed to fetch tenants", error);
    } finally {
      setLoading(false);
    }
  };

  const toggleStatus = async (id: string, currentStatus: string) => {
    const newStatus = currentStatus === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    setProcessingId(id);

    try {
      await api.post(`/admin/tenants/${id}/toggle-status`, { status: newStatus });
      setTenants((prev) => prev.map((t) => (t.id === id ? { ...t, status: newStatus } : t)));
    } catch (error) {
      console.error("Failed to toggle status", error);
    } finally {
      setProcessingId(null);
    }
  };

  const executeDeleteTenant = async () => {
    if (!deleteConfirm) return;
    const { id } = deleteConfirm;

    setProcessingId(id);
    try {
      await api.delete(`/admin/tenants/${id}`);
      setTenants((prev) => prev.filter((t) => t.id !== id));
      setDeleteConfirm(null);
    } catch (error: any) {
      setErrorMessage(error.response?.data?.error || "فشل حذف الأكاديمية");
    } finally {
      setProcessingId(null);
    }
  };

  const handleCreateTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setCreateError("");

    try {
      await api.post("/admin/tenants", {
        name,
        subdomain,
        teacherName,
        teacherEmail,
        teacherPassword,
      });

      setShowCreateModal(false);
      setName("");
      setSubdomain("");
      setTeacherName("");
      setTeacherEmail("");
      setTeacherPassword("");
      fetchData();
    } catch (err: any) {
      setCreateError(err.response?.data?.error || "فشل إنشاء الأكاديمية. تأكد من البيانات.");
    } finally {
      setCreating(false);
    }
  };

  const updatePlan = async (id: string, plan: string) => {
    setProcessingId(id);
    try {
      await api.post(`/admin/tenants/${id}/plan`, { plan });
      setTenants((prev) => prev.map((t) => (t.id === id ? { ...t, plan } : t)));
    } catch (error: any) {
      alert(error.response?.data?.error || "فشل تغيير الباقة.");
    } finally {
      setProcessingId(null);
    }
  };

  const filteredTenants = tenants.filter(
    (t) =>
      t.name.toLowerCase().includes(search.toLowerCase()) ||
      t.subdomain.toLowerCase().includes(search.toLowerCase()) ||
      (t.users && t.users[0]?.email?.toLowerCase().includes(search.toLowerCase()))
  );

  const activeCount = tenants.filter((t) => t.status === "ACTIVE").length;
  const suspendedCount = tenants.filter((t) => t.status === "SUSPENDED").length;

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="w-12 h-12 rounded-2xl border-2 border-primary-500/20 border-t-primary-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-7 pb-16 text-foreground animate-in fade-in duration-300">
      {/* Page Header */}
      <div className="relative overflow-hidden rounded-3xl bg-surface border border-border-ui/80 p-6 md:p-8 shadow-sm">
        <div className="absolute top-0 end-0 w-80 h-80 bg-gradient-to-br from-primary-500/10 via-blue-500/5 to-transparent rounded-full blur-3xl -z-10 pointer-events-none" />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-black text-primary-600 dark:text-primary-400 bg-primary-500/10 px-2.5 py-0.5 rounded-lg border border-primary-500/20">
                TENANTS
              </span>
              <span className="text-xs text-muted font-bold">بوابة المستأجرين والأكاديميات</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-black tracking-tight text-foreground">
              إدارة الأكاديميات المشتركة
            </h1>
            <p className="text-xs md:text-sm text-muted font-medium">
              التحكم في الأكاديميات، ترقية الباقات فورياً، مراقبة النشاط، وإيقاف أو حذف الحسابات.
            </p>
          </div>

          <button
            onClick={() => setShowCreateModal(true)}
            className="px-5 py-2.5 bg-primary-600 hover:bg-primary-700 text-white font-black rounded-2xl text-xs transition-all shadow-lg shadow-primary-500/25 flex items-center gap-2 self-start sm:self-center active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة أكاديمية جديدة</span>
          </button>
        </div>

        {/* Quick Ribbon Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-6 pt-5 border-t border-border-ui/60 text-xs">
          <div>
            <span className="text-[11px] font-bold text-muted block mb-1">إجمالي الأكاديميات</span>
            <span className="font-mono font-black text-base text-foreground">{tenants.length} أكاديمية</span>
          </div>
          <div>
            <span className="text-[11px] font-bold text-muted block mb-1">الأكاديميات النشطة</span>
            <span className="font-mono font-black text-base text-emerald-600 dark:text-emerald-400">{activeCount} نشطة</span>
          </div>
          <div>
            <span className="text-[11px] font-bold text-muted block mb-1">الأكاديميات الموقوفة</span>
            <span className="font-mono font-black text-base text-rose-600 dark:text-rose-400">{suspendedCount} موقوفة</span>
          </div>
        </div>
      </div>

      {errorMessage && (
        <div className="p-4 rounded-2xl bg-danger-500/10 border border-danger-500/25 text-danger-600 text-xs font-black flex items-center justify-between animate-in fade-in">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button onClick={() => setErrorMessage("")} className="text-danger-600 hover:text-danger-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Tenants Table Section */}
      <section className="bg-surface border border-border-ui/80 rounded-3xl overflow-hidden shadow-sm">
        <div className="p-5 border-b border-border-ui/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-black text-foreground">الأكاديميات المسجلة</h2>
            <span className="px-2.5 py-0.5 bg-primary-500/10 text-primary-600 border border-primary-500/20 rounded-full text-xs font-black font-mono">
              {filteredTenants.length}
            </span>
          </div>

          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-muted absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث بالاسم أو النطاق أو البريد..."
              className="w-full text-xs py-2.5 ps-9 pe-4 rounded-2xl bg-surface-hover/60 border border-border-ui focus:border-primary-500 focus:bg-surface focus:outline-none transition-all font-medium"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-start min-w-[760px]">
            <thead>
              <tr className="text-muted text-[11px] font-black border-b border-border-ui/70 bg-surface-hover/30">
                <th className="py-3.5 px-5 text-start">الأكاديمية والنطاق</th>
                <th className="py-3.5 px-5 text-start">المعلم المسؤول</th>
                <th className="py-3.5 px-5 text-center">الطلاب</th>
                <th className="py-3.5 px-5 text-center">الباقة الحالية</th>
                <th className="py-3.5 px-5 text-center">الحالة</th>
                <th className="py-3.5 px-5 text-end">أدوات التحكم</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-ui/50 text-xs font-medium">
              {filteredTenants.length > 0 ? (
                filteredTenants.map((tenant, idx) => {
                  const teacher = tenant.users && tenant.users[0];
                  const avatarColors = [
                    "bg-primary-500/10 text-primary-600 border-primary-500/20",
                    "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
                    "bg-blue-500/10 text-blue-600 border-blue-500/20",
                    "bg-sky-500/10 text-sky-600 border-sky-500/20",
                    "bg-amber-500/10 text-amber-600 border-amber-500/20",
                  ];
                  return (
                    <tr key={tenant.id} className="hover:bg-surface-hover/40 transition-colors">
                      <td className="py-4 px-5">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-10 h-10 rounded-2xl flex items-center justify-center font-black text-sm shrink-0 border ${
                              avatarColors[idx % avatarColors.length]
                            }`}
                          >
                            {(tenant.name || "؟").charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <p className="text-foreground font-black text-sm truncate">{tenant.name}</p>
                            <a
                              href={getTenantUrl(tenant.subdomain)}
                              target="_blank"
                              rel="noreferrer"
                              className="text-primary-600 dark:text-primary-400 font-mono text-[11px] font-bold hover:underline inline-flex items-center gap-1 mt-0.5"
                              dir="ltr"
                            >
                              <span>{tenantHost(tenant.subdomain)}</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-5">
                        <div className="min-w-0">
                          <p className="text-foreground font-black text-xs truncate">
                            {teacher
                              ? `${teacher.firstName || ""} ${teacher.lastName || ""}`.trim() || "المعلم"
                              : "غير مسجل"}
                          </p>
                          <p className="text-muted font-mono text-[11px] mt-0.5 truncate" dir="ltr">
                            {teacher?.email || "-"}
                          </p>
                          {teacher?.phone && (
                            <p className="text-primary-600 font-mono text-[10px] mt-0.5" dir="ltr">
                              {teacher.phone}
                            </p>
                          )}
                        </div>
                      </td>

                      <td className="py-4 px-5 text-center">
                        <span className="font-mono font-black text-sm text-foreground">
                          {tenant._count?.users || 0}
                        </span>
                      </td>

                      <td className="py-4 px-5 text-center">
                        <div className="inline-block relative">
                          <select
                            value={tenant.plan || "FREE"}
                            onChange={(e) => updatePlan(tenant.id, e.target.value)}
                            disabled={processingId === tenant.id}
                            className="bg-surface-hover/70 border border-border-ui text-foreground font-bold text-[11px] px-3 py-1.5 rounded-xl focus:outline-none focus:border-primary-500 cursor-pointer disabled:opacity-50 appearance-none pe-7"
                          >
                            <option value="FREE">FREE (1 كورس / 50 طالب)</option>
                            <option value="BASIC">BASIC (3 / 150)</option>
                            <option value="PRO">PRO (10 / 500)</option>
                            <option value="ULTRA">ULTRA (20 / 1000)</option>
                          </select>
                          <ChevronDown className="w-3.5 h-3.5 text-muted absolute end-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
                      </td>

                      <td className="py-4 px-5 text-center">
                        {tenant.status === "ACTIVE" ? (
                          <span className="inline-flex items-center gap-1.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 px-3 py-1 rounded-full text-[11px] font-black">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            نشط
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 px-3 py-1 rounded-full text-[11px] font-black">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                            موقوف
                          </span>
                        )}
                      </td>

                      <td className="py-4 px-5 text-end">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => toggleStatus(tenant.id, tenant.status)}
                            disabled={processingId === tenant.id}
                            className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all border active:scale-95 disabled:opacity-50 whitespace-nowrap ${
                              tenant.status === "ACTIVE"
                                ? "bg-amber-500/10 hover:bg-amber-500 hover:text-white text-amber-600 border-amber-500/20"
                                : "bg-emerald-500/10 hover:bg-emerald-500 hover:text-white text-emerald-600 border-emerald-500/20"
                            }`}
                          >
                            {tenant.status === "ACTIVE" ? "إيقاف مؤقت" : "إعادة تفعيل"}
                          </button>
                          {isOwner && (
                            <button
                              onClick={() => setDeleteConfirm({ id: tenant.id, name: tenant.name })}
                              disabled={processingId === tenant.id}
                              className="p-2 text-rose-600 hover:bg-rose-500/10 border border-rose-500/20 rounded-xl transition-all active:scale-95 disabled:opacity-50"
                              title="حذف الأكاديمية بالكامل"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="py-16 text-center">
                    <p className="text-muted font-bold text-sm">لا توجد أكاديميات مطابقة للبحث</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* CREATE ACADEMY MODAL */}
      {showCreateModal && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[99999] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 animate-in fade-in">
          <div className="bg-surface border border-border-ui rounded-3xl p-6 md:p-8 max-w-lg w-full shadow-2xl space-y-6 text-foreground relative overflow-hidden">
            <div className="flex items-center justify-between border-b border-border-ui/70 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-primary-500/10 text-primary-600 flex items-center justify-center">
                  <Building2 className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-black text-foreground">إضافة أكاديمية جديدة</h3>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="w-8 h-8 flex items-center justify-center text-muted hover:text-foreground bg-surface-hover rounded-full transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {createError && (
              <div className="bg-danger-500/10 border border-danger-500/25 text-danger-600 p-4 rounded-2xl text-xs font-bold animate-in fade-in">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateTenant} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block font-black text-foreground/80 ms-1">اسم الأكاديمية *</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="مثال: أكاديمية التفوق"
                    required
                    className="w-full text-xs py-3 px-4 rounded-2xl bg-surface-hover/60 border border-border-ui focus:border-primary-500 focus:bg-surface focus:outline-none transition-all font-bold"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block font-black text-foreground/80 ms-1">النطاق الفرعي *</label>
                  <div className="flex items-center rounded-2xl bg-surface-hover/60 border border-border-ui focus-within:border-primary-500 focus-within:bg-surface px-4 py-2 transition-all">
                    <input
                      type="text"
                      value={subdomain}
                      onChange={(e) => setSubdomain(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                      placeholder="tafawok"
                      required
                      className="w-full bg-transparent border-none text-xs font-black font-mono focus:outline-none text-foreground"
                      dir="ltr"
                    />
                    <span className="text-xs text-muted font-mono font-bold shrink-0" dir="ltr">
                      {hostSuffix}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block font-black text-foreground/80 ms-1">اسم المعلم *</label>
                  <input
                    type="text"
                    value={teacherName}
                    onChange={(e) => setTeacherName(e.target.value)}
                    placeholder="محمد أحمد"
                    required
                    className="w-full text-xs py-3 px-4 rounded-2xl bg-surface-hover/60 border border-border-ui focus:border-primary-500 focus:bg-surface focus:outline-none transition-all font-bold"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block font-black text-foreground/80 ms-1">بريد المعلم *</label>
                  <input
                    type="email"
                    value={teacherEmail}
                    onChange={(e) => setTeacherEmail(e.target.value)}
                    placeholder="teacher@tafawok.com"
                    required
                    className="w-full text-xs py-3 px-4 rounded-2xl bg-surface-hover/60 border border-border-ui focus:border-primary-500 focus:bg-surface focus:outline-none transition-all font-mono"
                    dir="ltr"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block font-black text-foreground/80 ms-1">كلمة المرور الافتراضية</label>
                <input
                  type="text"
                  value={teacherPassword}
                  onChange={(e) => setTeacherPassword(e.target.value)}
                  required
                  className="w-full text-xs py-3 px-4 rounded-2xl bg-surface-hover/60 border border-border-ui focus:border-primary-500 focus:bg-surface focus:outline-none transition-all font-mono"
                  dir="ltr"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-border-ui/70">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-5 py-2.5 text-xs font-bold text-muted hover:bg-surface-hover rounded-2xl transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-6 py-2.5 bg-primary-600 hover:bg-primary-700 text-white font-black rounded-2xl text-xs transition-all shadow-lg shadow-primary-500/25 active:scale-95 disabled:opacity-50"
                >
                  {creating ? "جاري الإنشاء..." : "إنشاء الأكاديمية"}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Custom Confirm Modal for Delete */}
      <ConfirmModal
        isOpen={!!deleteConfirm}
        title="تأكيد حذف الأكاديمية ⚠️"
        message={
          deleteConfirm
            ? `هل أنت متأكد بجدية من حذف أكاديمية "${deleteConfirm.name}" وكافة دوراتها ومستخدميها بالكامل؟ لا يمكن التراجع عن هذه الخطوة!`
            : ""
        }
        confirmText="نعم، احذف الأكاديمية"
        cancelText="تراجع"
        variant="danger"
        loading={!!processingId}
        onConfirm={executeDeleteTenant}
        onClose={() => setDeleteConfirm(null)}
      />
    </div>
  );
}
