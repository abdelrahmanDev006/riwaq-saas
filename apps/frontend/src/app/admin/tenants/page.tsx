"use client";

import { useState, useEffect } from "react";
import api from "@/lib/api";
import { ConfirmModal } from "@/components/ConfirmModal";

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
  const hostSuffix = typeof window !== "undefined" 
    ? (window.location.hostname === "localhost" ? ".localhost:3000" : `.${window.location.host}`) 
    : ".localhost:3000";
  const getTenantUrl = (subdomainStr: string, path = "") => {
    if (typeof window === "undefined") return "#";
    const proto = window.location.protocol;
    const root = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000";
    const baseDomain = root.split(":")[0];
    const port = window.location.port ? `:${window.location.port}` : (root.includes(":") ? `:${root.split(":")[1]}` : "");
    if (baseDomain === "localhost") {
      return `${proto}//${subdomainStr}.localhost${port}${path}`;
    }
    return `${proto}//${subdomainStr}.${baseDomain}${port}${path}`;
  };

  const tenantHost = (subdomainStr: string) => {
    if (typeof window === "undefined") return `${subdomainStr}.localhost:3000`;
    const root = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000";
    const baseDomain = root.split(":")[0];
    const port = window.location.port ? `:${window.location.port}` : (root.includes(":") ? `:${root.split(":")[1]}` : "");
    if (baseDomain === "localhost") {
      return `${subdomainStr}.localhost${port}`;
    }
    return `${subdomainStr}.${baseDomain}${port}`;
  };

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
      setTenants(prev => prev.map(t => t.id === id ? { ...t, status: newStatus } : t));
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
      setTenants(prev => prev.filter(t => t.id !== id));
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
        teacherPassword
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
      setTenants(prev => prev.map(t => t.id === id ? { ...t, plan } : t));
    } catch (error: any) {
      alert(error.response?.data?.error || "فشل تغيير الباقة.");
    } finally {
      setProcessingId(null);
    }
  };

  const filteredTenants = tenants.filter(t => 
    t.name.toLowerCase().includes(search.toLowerCase()) ||
    t.subdomain.toLowerCase().includes(search.toLowerCase()) ||
    (t.users && t.users[0]?.email?.toLowerCase().includes(search.toLowerCase()))
  );

  if (loading) return (
    <div className="flex h-96 items-center justify-center">
      <div className="w-16 h-16 border-4 border-primary-500/30 border-t-primary-600 rounded-full animate-spin"></div>
    </div>
  );

  return (
    <div className="space-y-6 pb-16 text-foreground pt-4 animate-in fade-in duration-500">
      {/* Page Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-black text-primary-600 dark:text-primary-400 mb-1">الرئيسية / الأكاديميات</p>
          <h1 className="text-2xl font-black tracking-tight">إدارة الأكاديميات</h1>
          <p className="text-sm text-muted font-medium mt-1">التحكم الكامل في الأكاديميات المسجلة، الباقات، وتفعيلها أو إيقافها.</p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="px-4 py-2.5 bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-xl text-xs transition-all shadow-sm shadow-primary-600/20 flex items-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
          إضافة أكاديمية
        </button>
      </header>

      {errorMessage && (
        <div className="p-4 rounded-xl bg-danger-500/10 border border-danger-500/30 text-danger-600 text-xs font-bold flex items-center justify-between">
          <span>⚠️ {errorMessage}</span>
          <button onClick={() => setErrorMessage("")} className="text-danger-600 hover:underline">✕</button>
        </div>
      )}

      {/* Tenants Panel */}
      <section className="bg-surface border border-border-ui rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-border-ui/60 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-black text-foreground">الأكاديميات المسجلة</h2>
            <span className="px-2 py-0.5 bg-primary-50 dark:bg-primary-500/10 text-primary-700 dark:text-primary-400 border border-primary-200 dark:border-primary-500/30 rounded-full text-[11px] font-black">
              {tenants.length}
            </span>
          </div>
          <div className="flex items-center gap-2 bg-background border border-border-ui rounded-lg px-3 py-2 w-full sm:w-72 focus-within:border-primary-400 transition-colors">
            <svg className="w-4 h-4 text-muted shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث بالاسم أو النطاق أو البريد..."
              className="bg-transparent border-none text-foreground text-sm focus:outline-none w-full font-bold placeholder:text-muted/60"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-start">
            <thead>
              <tr className="text-muted text-[11px] font-black border-b border-border-ui/60">
                <th className="py-3 px-4 text-start">الأكاديمية</th>
                <th className="py-3 px-4 text-start">المعلم</th>
                <th className="py-3 px-4 text-center">الطلاب</th>
                <th className="py-3 px-4 text-center">الباقة</th>
                <th className="py-3 px-4 text-center">الحالة</th>
                <th className="py-3 px-4 text-end">أدوات التحكم</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-ui/40">
              {filteredTenants.length > 0 ? (
                filteredTenants.map((tenant, idx) => {
                  const teacher = tenant.users && tenant.users[0];
                  const avatarColors = [
                    "bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400",
                    "bg-success-50 dark:bg-success-500/10 text-success-600 dark:text-success-400",
                    "bg-info-50 dark:bg-info-500/10 text-info-600 dark:text-info-400",
                    "bg-accent-50 dark:bg-accent-500/10 text-accent-600 dark:text-accent-400",
                    "bg-secondary-50 dark:bg-secondary-500/10 text-secondary-600 dark:text-secondary-400",
                    "bg-warning-50 dark:bg-warning-500/10 text-warning-600 dark:text-warning-400",
                  ];
                  return (
                    <tr key={tenant.id} className="hover:bg-surface-hover/50 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-lg flex items-center justify-center font-black text-sm shrink-0 ${avatarColors[idx % avatarColors.length]}`}>
                            {(tenant.name || "؟").charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <p className="text-foreground font-bold text-sm truncate">{tenant.name}</p>
                            <a
                              href={getTenantUrl(tenant.subdomain)}
                              target="_blank"
                              rel="noreferrer"
                              className="text-primary-600 dark:text-primary-400 font-bold text-[11px] hover:underline inline-flex items-center gap-1"
                              dir="ltr"
                            >
                              <span>{tenantHost(tenant.subdomain)}</span>
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" /></svg>
                            </a>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="min-w-0">
                          <p className="text-foreground font-bold text-xs truncate">
                            {teacher ? `${teacher.firstName || ""} ${teacher.lastName || ""}`.trim() || "المعلم" : "غير مسجل"}
                          </p>
                          <p className="text-muted font-bold text-[11px] mt-0.5 truncate" dir="ltr">{teacher?.email || "-"}</p>
                          {teacher?.phone && <p className="text-primary-600 dark:text-primary-400 font-mono text-[10px] mt-0.5" dir="ltr">{teacher.phone}</p>}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span className="text-sm font-black tabular-nums text-foreground">{tenant._count?.users || 0}</span>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <select
                          value={tenant.plan || "FREE"}
                          onChange={(e) => updatePlan(tenant.id, e.target.value)}
                          disabled={processingId === tenant.id}
                          className="bg-background border border-border-ui text-foreground font-bold text-[11px] px-2.5 py-1.5 rounded-lg focus:outline-none focus:border-primary-500 cursor-pointer disabled:opacity-50"
                        >
                          <option value="FREE">FREE (1 كورس / 50 طالب)</option>
                          <option value="BASIC">BASIC (5 / 500)</option>
                          <option value="PRO">PRO (25 / 3000)</option>
                          <option value="ENTERPRISE">ENTERPRISE (غير محدود)</option>
                        </select>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        {tenant.status === "ACTIVE" ? (
                          <span className="inline-flex items-center gap-1.5 bg-success-50 dark:bg-success-500/10 text-success-700 dark:text-success-400 px-2.5 py-1 rounded-full text-[11px] font-bold">
                            <span className="w-1.5 h-1.5 rounded-full bg-success-500"></span>
                            نشط
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 bg-danger-50 dark:bg-danger-500/10 text-danger-700 dark:text-danger-500 px-2.5 py-1 rounded-full text-[11px] font-bold">
                            <span className="w-1.5 h-1.5 rounded-full bg-danger-500"></span>
                            موقوف
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-end">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => toggleStatus(tenant.id, tenant.status)}
                            disabled={processingId === tenant.id}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all border disabled:opacity-50 whitespace-nowrap ${
                              tenant.status === "ACTIVE"
                                ? "bg-warning-50 hover:bg-warning-100 text-warning-800 border-warning-200 dark:bg-warning-500/10 dark:border-warning-500/30 dark:text-warning-500"
                                : "bg-success-50 hover:bg-success-100 text-success-800 border-success-200 dark:bg-success-500/10 dark:border-success-500/30 dark:text-success-500"
                            }`}
                          >
                            {tenant.status === "ACTIVE" ? "إيقاف مؤقت" : "إعادة تفعيل"}
                          </button>
                          <button
                            onClick={() => setDeleteConfirm({ id: tenant.id, name: tenant.name })}
                            disabled={processingId === tenant.id}
                            className="p-2 text-danger-600 dark:text-danger-400 hover:bg-danger-50 dark:hover:bg-danger-500/10 rounded-lg transition-colors disabled:opacity-50"
                            title="حذف الأكاديمية بالكامل"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="py-12 text-center">
                    <p className="text-muted font-bold text-sm">لا يوجد أكاديميات مطابقة للبحث 🔍</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* CREATE ACADEMY MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 animate-in fade-in">
          <div className="bg-surface border border-border-ui rounded-2xl p-6 md:p-8 max-w-lg w-full shadow-2xl space-y-5 text-foreground relative overflow-hidden">
            <div className="flex items-center justify-between border-b border-border-ui/50 pb-4">
              <h3 className="text-lg font-black text-foreground">إضافة أكاديمية جديدة 🚀</h3>
              <button
                onClick={() => setShowCreateModal(false)}
                className="w-9 h-9 flex items-center justify-center text-muted hover:text-foreground bg-surface hover:bg-surface-hover rounded-full transition-all shadow-sm"
              >
                ✕
              </button>
            </div>

            {createError && (
              <div className="bg-danger-50 dark:bg-danger-500/10 border border-danger-200 dark:border-danger-500/20 text-danger-700 dark:text-danger-500 p-4 rounded-2xl text-xs font-bold">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateTenant} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="block text-[11px] font-bold text-muted uppercase tracking-wider ms-1">اسم الأكاديمية *</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="مثال: أكاديمية التفوق"
                    required
                    className="w-full bg-background border border-border-ui rounded-xl px-4 py-3 text-sm text-foreground focus:outline-none focus:border-primary-500"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-[11px] font-bold text-muted uppercase tracking-wider ms-1">النطاق الفرعي *</label>
                  <div className="flex items-center bg-background border border-border-ui rounded-xl px-4 py-3">
                    <input
                      type="text"
                      value={subdomain}
                      onChange={(e) => setSubdomain(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                      placeholder="tafawok"
                      required
                      className="w-full bg-transparent border-none text-sm text-foreground focus:outline-none font-mono"
                      dir="ltr"
                    />
                    <span className="text-xs text-muted font-mono shrink-0" dir="ltr">{hostSuffix}</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="block text-[11px] font-bold text-muted uppercase tracking-wider ms-1">اسم المعلم *</label>
                  <input
                    type="text"
                    value={teacherName}
                    onChange={(e) => setTeacherName(e.target.value)}
                    placeholder="محمد أحمد"
                    required
                    className="w-full bg-background border border-border-ui rounded-xl px-4 py-3 text-sm text-foreground focus:outline-none focus:border-primary-500"
                  />
                </div>

                <div className="space-y-2">
                  <label className="block text-[11px] font-bold text-muted uppercase tracking-wider ms-1">بريد المعلم *</label>
                  <input
                    type="email"
                    value={teacherEmail}
                    onChange={(e) => setTeacherEmail(e.target.value)}
                    placeholder="teacher@tafawok.com"
                    required
                    className="w-full bg-background border border-border-ui rounded-xl px-4 py-3 text-sm text-foreground focus:outline-none focus:border-primary-500 font-mono"
                    dir="ltr"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-[11px] font-bold text-muted uppercase tracking-wider ms-1">كلمة المرور الافتراضية</label>
                <input
                  type="text"
                  value={teacherPassword}
                  onChange={(e) => setTeacherPassword(e.target.value)}
                  required
                  className="w-full bg-background border border-border-ui rounded-xl px-4 py-3 text-sm text-foreground focus:outline-none focus:border-primary-500 font-mono"
                  dir="ltr"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-5 border-t border-border-ui/50">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-5 py-3 text-sm font-bold text-muted hover:bg-surface-hover rounded-xl transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-6 py-3 bg-primary-600 hover:bg-primary-700 text-white font-black rounded-xl text-sm transition-all shadow-sm disabled:opacity-50"
                >
                  {creating ? "جاري الإنشاء..." : "إنشاء الأكاديمية 🚀"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Custom Confirm Modal for Delete */}
      <ConfirmModal
        isOpen={!!deleteConfirm}
        title="تأكيد حذف الأكاديمية ⚠️"
        message={deleteConfirm ? `هل أنت متأكد بجدية من حذف أكاديمية "${deleteConfirm.name}" وكافة دوراتها ومستخدميها بالكامل؟ لا يمكن التراجع عن هذه الخطوة!` : ""}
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
