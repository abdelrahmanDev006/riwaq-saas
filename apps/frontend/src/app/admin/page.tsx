"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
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
  RefreshCw,
  Search,
  ExternalLink,
  LogIn,
  Power,
  Trash2,
  BarChart3,
  ChevronLeft,
  X,
} from "lucide-react";

export default function SuperAdminPage() {
  const [metrics, setMetrics] = useState({
    totalTenants: 0,
    activeTenants: 0,
    suspendedTenants: 0,
    totalStudents: 0,
    totalTeachers: 0,
    totalCourses: 0,
    totalLessons: 0,
    totalRevenue: 0,
    totalSubscriptionRevenue: 0,
    pendingReceiptsCount: 0,
  });
  const [tenants, setTenants] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; name: string } | null>(null);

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
  const tenantUrl = (tenantSubdomain: string, path = "") => getTenantUrl(tenantSubdomain, path);

  useEffect(() => {
    fetchDataWithRetry();
    const interval = setInterval(() => {
      fetchDataWithRetry(1);
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  const fetchDataWithRetry = async (retries = 3) => {
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        const [metricsRes, tenantsRes] = await Promise.allSettled([
          api.get("/admin/metrics"),
          api.get("/admin/tenants"),
        ]);

        let metricsData = null;
        let tenantsData = [];

        if (metricsRes.status === "fulfilled") {
          metricsData = metricsRes.value.data?.metrics;
          if (metricsData) setMetrics(metricsData);
        }
        if (tenantsRes.status === "fulfilled") {
          tenantsData = tenantsRes.value.data?.tenants || [];
        } else if (metricsData?.recentTenants) {
          tenantsData = metricsData.recentTenants;
        }

        setTenants(tenantsData);
        setLoading(false);
        return;
      } catch (error: any) {
        console.error(`[AdminDashboard] Attempt ${attempt} failed:`, error?.response?.status, error?.message);
        if (error?.response?.status === 429) {
          console.warn("Admin metrics requests are rate limited. Preserving current dashboard state.");
          setLoading(false);
          return;
        }
        if (attempt === retries) {
          setLoading(false);
        } else {
          await new Promise((r) => setTimeout(r, 600));
        }
      }
    }
  };

  const toggleStatus = async (id: string, currentStatus: string) => {
    const newStatus = currentStatus === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    setProcessingId(id);

    try {
      await api.post(`/admin/tenants/${id}/toggle-status`, { status: newStatus });
      setTenants((prev) => prev.map((t) => (t.id === id ? { ...t, status: newStatus } : t)));
    } catch (error: any) {
      console.error("Failed to toggle status", error?.response?.status || error?.message);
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
      const metricsRes = await api.get("/admin/metrics");
      setMetrics(metricsRes.data.metrics);
      setDeleteConfirm(null);
    } catch (error: any) {
      console.error("Failed to delete tenant", error?.response?.status || error?.message);
    } finally {
      setProcessingId(null);
    }
  };

  const handleImpersonate = async (tenantId: string, subdomainStr: string) => {
    setProcessingId(tenantId);
    try {
      await api.post(`/admin/tenants/${tenantId}/impersonate`);
      const targetUrl = tenantUrl(subdomainStr, "/dashboard");
      window.open(targetUrl, "_blank");
    } catch (err: any) {
      alert(err.response?.data?.error || "فشل الدخول لحساب المعلم");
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
      fetchDataWithRetry();
    } catch (err: any) {
      setCreateError(err.response?.data?.error || "فشل إنشاء الأكاديمية. تأكد من البيانات.");
    } finally {
      setCreating(false);
    }
  };

  const filteredTenants = tenants.filter(
    (t) =>
      t.name.toLowerCase().includes(search.toLowerCase()) ||
      t.subdomain.toLowerCase().includes(search.toLowerCase()) ||
      (t.users && t.users[0]?.email?.toLowerCase().includes(search.toLowerCase()))
  );

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="w-12 h-12 rounded-2xl border-2 border-primary-500/20 border-t-primary-600 animate-spin" />
      </div>
    );
  }

  const overviewMetrics: MetricItem[] = [
    {
      label: "إجمالي الأكاديميات",
      value: String(metrics.totalTenants),
      tone: "neutral",
      hint: `${metrics.activeTenants} نشطة • ${metrics.suspendedTenants} موقوفة`,
    },
    {
      label: "الطلاب والمعلمون",
      value: (metrics.totalStudents || 0).toLocaleString("ar-EG"),
      tone: "neutral",
      hint: `${metrics.totalTeachers || 0} معلماً نشطاً`,
    },
    {
      label: "اشتراكات المنصة",
      value: `${(metrics.totalSubscriptionRevenue || 0).toLocaleString("ar-EG")} ج.م`,
      tone: "positive",
      hint: "رسوم باقات المعلمين",
    },
    {
      label: "مبيعات الأكاديميات (GMV)",
      value: `${(metrics.totalRevenue || 0).toLocaleString("ar-EG")} ج.م`,
      tone: "neutral",
      hint: "إجمالي مبيعات دورات المعلمين",
    },
  ];

  return (
    <div className="space-y-8 pb-16 text-foreground animate-in fade-in duration-300">
      <PageHeader
        title="نظرة عامة على المنصة"
        description="متابعة فورية للنشاط والأكاديميات والإيرادات وقنوات الاشتراك عبر الشبكة بالكامل."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchDataWithRetry(1)}
              title="تحديث البيانات"
            >
              <RefreshCw className="w-4 h-4 text-primary-600" />
              <span>تحديث</span>
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setShowCreateModal(true)}
            >
              <Plus className="w-4 h-4" />
              <span>إضافة أكاديمية</span>
            </Button>
          </div>
        }
      />

      <MetricStrip items={overviewMetrics} ariaLabel="مؤشرات أداء المنصة" />

      {/* Advanced Reports Quick Banner */}
      <Link
        href="/admin/reports"
        className="group flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface border border-border-ui rounded-2xl p-5 hover:border-primary-500/40 transition-colors shadow-xs"
      >
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-xl bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center shrink-0 border border-primary-500/20">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-black text-foreground">تقارير المنصة المالية والتحليلية المتقدمة</h3>
              <Badge variant="primary">PRO INSIGHTS</Badge>
            </div>
            <p className="text-xs text-muted font-medium mt-1">
              مخططات نمو الإيرادات الشهرية، معدل انضمام الطلاب والمعلمين، وتوزيع باقات المستأجرين.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-xs font-black text-primary-600 dark:text-primary-400 shrink-0">
          <span>عرض كل التقارير</span>
          <ChevronLeft className="w-4 h-4" />
        </div>
      </Link>

      {/* Academies Directory Section */}
      <section className="space-y-4">
        {/* Toolbar Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <h2 className="text-base font-black text-foreground">قائمة الأكاديميات</h2>
            <Badge variant="primary">{tenants.length}</Badge>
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

        {/* Table View */}
        <DataTableShell label="قائمة الأكاديميات">
          <table className="w-full text-start">
            <thead>
              <tr className="text-muted text-[11px] font-black border-b border-border-ui/70 bg-surface-hover/30">
                <th className="py-3.5 px-5 text-start">الأكاديمية والنطاق</th>
                <th className="py-3.5 px-5 text-start">المعلم المسؤول</th>
                <th className="py-3.5 px-5 text-center">الطلاب</th>
                <th className="py-3.5 px-5 text-center">الدورات</th>
                <th className="py-3.5 px-5 text-center">الحالة</th>
                <th className="py-3.5 px-5 text-end">إجراءات التحكم</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-ui/50 text-xs font-medium">
              {filteredTenants.length > 0 ? (
                filteredTenants.map((t: any) => {
                  const teacher = t.users && t.users[0];
                  return (
                    <tr key={t.id} className="hover:bg-surface-hover/40 transition-colors">
                      {/* Tenant Name & Host */}
                      <td className="py-4 px-5">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-primary-500/10 text-primary-600 dark:text-primary-400 border border-primary-500/20 flex items-center justify-center font-black text-sm shrink-0">
                            {(t.name || "؟").charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <p className="text-foreground font-black text-sm truncate">{t.name}</p>
                            <a
                              href={tenantUrl(t.subdomain)}
                              target="_blank"
                              rel="noreferrer"
                              className="text-primary-600 dark:text-primary-400 font-mono text-[11px] font-bold hover:underline inline-flex items-center gap-1 mt-0.5"
                              dir="ltr"
                            >
                              <span>{tenantHost(t.subdomain)}</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        </div>
                      </td>

                      {/* Teacher Profile */}
                      <td className="py-4 px-5">
                        <div className="min-w-0">
                          <p className="text-foreground font-black text-xs truncate">
                            {teacher
                              ? `${teacher.firstName || ""} ${teacher.lastName || ""}`.trim() || "غير معروف"
                              : "معلم الأكاديمية"}
                          </p>
                          <p className="text-muted font-mono text-[11px] mt-0.5 truncate" dir="ltr">
                            {teacher?.email || "-"}
                          </p>
                        </div>
                      </td>

                      {/* Student Count */}
                      <td className="py-4 px-5 text-center">
                        <span className="font-mono font-black text-sm text-foreground">
                          {t._count?.users || 0}
                        </span>
                      </td>

                      {/* Course Count */}
                      <td className="py-4 px-5 text-center">
                        <span className="font-mono font-black text-sm text-foreground">
                          {t._count?.courses || 0}
                        </span>
                      </td>

                      {/* Status Chip */}
                      <td className="py-4 px-5 text-center">
                        {t.status === "ACTIVE" ? (
                          <Badge variant="success">نشط</Badge>
                        ) : (
                          <Badge variant="danger">موقوف</Badge>
                        )}
                      </td>

                      {/* Action Tools */}
                      <td className="py-4 px-5 text-end">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleImpersonate(t.id, t.subdomain)}
                            disabled={processingId === t.id}
                            className="px-3 py-1.5 bg-primary-500/10 hover:bg-primary-600 text-primary-600 hover:text-white border border-primary-500/20 rounded-xl text-xs font-black transition-all whitespace-nowrap active:scale-95 disabled:opacity-50 flex items-center gap-1.5"
                            title="فتح حساب المعلم في تبويب جديد"
                          >
                            <LogIn className="w-3.5 h-3.5" />
                            <span>دخول كمعلم</span>
                          </button>

                          <button
                            onClick={() => toggleStatus(t.id, t.status)}
                            disabled={processingId === t.id}
                            title={t.status === "ACTIVE" ? "إيقاف الأكاديمية مؤقتاً" : "إعادة تفعيل الأكاديمية"}
                            className={`p-2 rounded-xl border transition-all active:scale-95 disabled:opacity-50 ${
                              t.status === "ACTIVE"
                                ? "text-amber-600 border-amber-500/20 bg-amber-500/10 hover:bg-amber-500 hover:text-white"
                                : "text-emerald-600 border-emerald-500/20 bg-emerald-500/10 hover:bg-emerald-500 hover:text-white"
                            }`}
                          >
                            <Power className="w-4 h-4" />
                          </button>

                          <button
                            onClick={() => setDeleteConfirm({ id: t.id, name: t.name })}
                            disabled={processingId === t.id}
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
                    <p className="text-muted font-bold text-sm">لا توجد أكاديميات مطابقة للبحث الحالي</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </DataTableShell>
      </section>

      {/* CREATE ACADEMY MODAL */}
      {showCreateModal &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-[99999] bg-secondary-950/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 animate-in fade-in">
            <div className="bg-surface border border-border-ui rounded-2xl p-6 md:p-8 max-w-lg w-full shadow-2xl space-y-6 text-foreground relative">
              <div className="flex items-center justify-between border-b border-border-ui/70 pb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-primary-500/10 text-primary-600 dark:text-primary-400 border border-primary-500/20 flex items-center justify-center">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-foreground">إنشاء أكاديمية جديدة</h3>
                </div>
                <button
                  onClick={() => setShowCreateModal(false)}
                  className="w-8 h-8 flex items-center justify-center text-muted hover:text-foreground bg-surface-hover rounded-lg transition-colors cursor-pointer"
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
                <div className="space-y-1.5">
                  <label className="block font-bold text-foreground/80 ms-1">اسم الأكاديمية (الاسم التجاري)</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="مثال: أكاديمية النخبة للفيزياء"
                    required
                    className="w-full text-xs py-2.5 px-3.5 rounded-xl bg-surface border border-border-ui focus:border-primary-500 focus:outline-none transition-colors font-medium"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-foreground/80 ms-1">النطاق الفرعي (الرابط)</label>
                  <div className="flex items-center rounded-xl bg-surface border border-border-ui focus-within:border-primary-500 px-3.5 py-2 transition-colors">
                    <input
                      type="text"
                      value={subdomain}
                      onChange={(e) => setSubdomain(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                      placeholder="el-nokhba"
                      required
                      className="w-full bg-transparent border-none text-xs font-black font-mono focus:outline-none text-foreground"
                      dir="ltr"
                    />
                    <span className="text-xs text-muted font-mono font-bold shrink-0" dir="ltr">
                      {hostSuffix}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block font-bold text-foreground/80 ms-1">اسم المعلم</label>
                    <input
                      type="text"
                      value={teacherName}
                      onChange={(e) => setTeacherName(e.target.value)}
                      placeholder="أحمد علي"
                      required
                      className="w-full text-xs py-2.5 px-3.5 rounded-xl bg-surface border border-border-ui focus:border-primary-500 focus:outline-none transition-colors font-medium"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block font-bold text-foreground/80 ms-1">البريد الإلكتروني للمعلم</label>
                    <input
                      type="email"
                      value={teacherEmail}
                      onChange={(e) => setTeacherEmail(e.target.value)}
                      placeholder="teacher@elnokhba.com"
                      required
                      className="w-full text-xs py-2.5 px-3.5 rounded-xl bg-surface border border-border-ui focus:border-primary-500 focus:outline-none transition-colors font-mono"
                      dir="ltr"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-foreground/80 ms-1">كلمة المرور الافتراضية للمعلم</label>
                  <input
                    type="text"
                    value={teacherPassword}
                    onChange={(e) => setTeacherPassword(e.target.value)}
                    required
                    placeholder="Password123"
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
