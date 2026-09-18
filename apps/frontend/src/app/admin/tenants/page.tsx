"use client";

import { useState, useEffect } from "react";
import api from "@/lib/api";
import { ConfirmModal } from "@/components/ConfirmModal";
import { getTenantUrl, getTenantHost, getRootDomain } from "@/lib/tenantUrl";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricStrip, type MetricItem } from "@/components/ui/MetricStrip";
import { DataTableShell } from "@/components/ui/DataTableShell";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import {
  Building2,
  Plus,
  Search,
  ExternalLink,
  Trash2,
  AlertCircle,
  X,
  ChevronDown,
} from "lucide-react";

export default function AdminTenantsPage() {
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

  const tenantMetrics: MetricItem[] = [
    {
      label: "إجمالي الأكاديميات",
      value: String(tenants.length),
      tone: "neutral",
    },
    {
      label: "الأكاديميات النشطة",
      value: String(activeCount),
      tone: "positive",
    },
    {
      label: "الأكاديميات الموقوفة",
      value: String(suspendedCount),
      tone: suspendedCount > 0 ? "danger" : "neutral",
    },
  ];

  return (
    <div className="space-y-8 pb-16 text-foreground animate-in fade-in duration-300">
      <PageHeader
        title="إدارة الأكاديميات المشتركة"
        description="التحكم في الأكاديميات، ترقية الباقات فورياً، مراقبة النشاط، وإيقاف أو حذف الحسابات."
        actions={
          <Button
            variant="primary"
            size="sm"
            onClick={() => setShowCreateModal(true)}
          >
            <Plus className="w-4 h-4" />
            <span>إضافة أكاديمية جديدة</span>
          </Button>
        }
      />

      <MetricStrip items={tenantMetrics} ariaLabel="إحصائيات الأكاديميات" />

      {errorMessage && (
        <div className="p-4 rounded-xl bg-danger-500/10 border border-danger-500/25 text-danger-600 text-xs font-bold flex items-center justify-between animate-in fade-in">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button onClick={() => setErrorMessage("")} className="text-danger-600 hover:text-danger-700" aria-label="إغلاق">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Tenants Table Section */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-black text-foreground">الأكاديميات المسجلة</h2>
            <Badge variant="primary">{filteredTenants.length}</Badge>
          </div>

          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-muted absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث بالاسم أو النطاق أو البريد..."
              className="w-full text-xs py-2.5 ps-9 pe-4 rounded-xl bg-surface border border-border-ui focus:border-primary-500 focus:outline-none transition-all font-medium"
            />
          </div>
        </div>

        <DataTableShell label="الأكاديميات المسجلة">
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
                    "bg-purple-500/10 text-purple-600 border-purple-500/20",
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
                          <Badge variant="success">نشط</Badge>
                        ) : (
                          <Badge variant="danger">موقوف</Badge>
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
                          <button
                            onClick={() => setDeleteConfirm({ id: tenant.id, name: tenant.name })}
                            disabled={processingId === tenant.id}
                            className="p-2 text-rose-600 hover:bg-rose-500/10 border border-rose-500/20 rounded-xl transition-all active:scale-95 disabled:opacity-50"
                            title="حذف الأكاديمية بالكامل"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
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
        </DataTableShell>
      </section>

      {/* CREATE ACADEMY MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-secondary-950/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 animate-in fade-in">
          <div className="bg-surface border border-border-ui rounded-2xl p-6 md:p-8 max-w-lg w-full shadow-xl space-y-6 text-foreground relative">
            <div className="flex items-center justify-between border-b border-border-ui/70 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-primary-500/10 text-primary-600 flex items-center justify-center">
                  <Building2 className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-foreground">إضافة أكاديمية جديدة</h3>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="w-8 h-8 flex items-center justify-center text-muted hover:text-foreground bg-surface-hover rounded-lg transition-colors"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {createError && (
              <div className="bg-danger-500/10 border border-danger-500/25 text-danger-600 p-4 rounded-xl text-xs font-bold animate-in fade-in">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateTenant} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block font-bold text-foreground/80 ms-1">اسم الأكاديمية *</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="مثال: أكاديمية التفوق"
                    required
                    className="w-full text-xs py-2.5 px-3.5 rounded-xl bg-surface border border-border-ui focus:border-primary-500 focus:outline-none transition-colors font-medium"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-foreground/80 ms-1">النطاق الفرعي *</label>
                  <div className="flex items-center rounded-xl bg-surface border border-border-ui focus-within:border-primary-500 px-3.5 py-2 transition-colors">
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
                  <label className="block font-bold text-foreground/80 ms-1">اسم المعلم *</label>
                  <input
                    type="text"
                    value={teacherName}
                    onChange={(e) => setTeacherName(e.target.value)}
                    placeholder="محمد أحمد"
                    required
                    className="w-full text-xs py-2.5 px-3.5 rounded-xl bg-surface border border-border-ui focus:border-primary-500 focus:outline-none transition-colors font-medium"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-foreground/80 ms-1">بريد المعلم *</label>
                  <input
                    type="email"
                    value={teacherEmail}
                    onChange={(e) => setTeacherEmail(e.target.value)}
                    placeholder="teacher@tafawok.com"
                    required
                    className="w-full text-xs py-2.5 px-3.5 rounded-xl bg-surface border border-border-ui focus:border-primary-500 focus:outline-none transition-colors font-mono"
                    dir="ltr"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block font-bold text-foreground/80 ms-1">كلمة المرور الافتراضية</label>
                <input
                  type="text"
                  value={teacherPassword}
                  onChange={(e) => setTeacherPassword(e.target.value)}
                  required
                  className="w-full text-xs py-2.5 px-3.5 rounded-xl bg-surface border border-border-ui focus:border-primary-500 focus:outline-none transition-colors font-mono"
                  dir="ltr"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-border-ui/70">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowCreateModal(false)}
                >
                  إلغاء
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={creating}
                >
                  {creating ? "جاري الإنشاء..." : "إنشاء الأكاديمية"}
                </Button>
              </div>
            </form>
          </div>
        </div>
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
