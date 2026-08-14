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
    <div className="space-y-8 pb-24 text-foreground">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-black text-foreground tracking-tight">إدارة الأكاديميات (Tenants) 🏢</h1>
          <p className="text-base text-muted font-medium mt-2">التحكم الكامل في جميع الأكاديميات المسجلة على المنصة وإضافة أكاديميات جديدة.</p>
        </div>
        <button 
          onClick={() => setShowCreateModal(true)} 
          className="px-6 py-3.5 gradient-primary hover:gradient-primary-hover text-white font-bold rounded-2xl text-sm transition-all shadow-lg shadow-primary-500/20 flex items-center gap-2"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
          إضافة أكاديمية جديدة
        </button>
      </header>

      {/* Filter & Search Bar */}
      <div className="bg-surface glass-panel rounded-2xl p-4 border border-border-ui shadow-sm flex items-center gap-4">
        <svg className="w-5 h-5 text-muted ms-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ابحث باسم الأكاديمية، النطاق (Subdomain)، أو بريد المعلم..."
          className="bg-transparent border-none text-foreground text-sm focus:outline-none w-full placeholder:text-muted font-medium"
        />
      </div>

      <div className="bg-surface glass-panel rounded-[2.5rem] p-8 md:p-12 border border-border-ui shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-start border-separate border-spacing-y-3">
            <thead>
              <tr className="text-muted text-sm px-4">
                <th className="py-4 px-6 font-bold text-start">الأكاديمية (Subdomain)</th>
                <th className="py-4 px-6 font-bold text-start">المعلم صاحب الأكاديمية</th>
                <th className="py-4 px-6 font-bold text-center">الطلاب</th>
                <th className="py-4 px-6 font-bold text-center">الباقة والحدود</th>
                <th className="py-4 px-6 font-bold text-center">الحالة</th>
                <th className="py-4 px-6 font-bold text-end">الإجراءات والتحكم</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-ui/30">
              {filteredTenants.map(tenant => {
                const teacher = tenant.users && tenant.users[0];
                return (
                  <tr key={tenant.id} className="bg-surface glass-panel hover:-translate-y-1 hover:shadow-lg transition-all duration-300 rounded-2xl group">
                    <td className="py-5 px-6">
                      <div className="flex flex-col">
                        <span className="text-foreground font-black text-base">{tenant.name}</span>
                        <a
                          href={getTenantUrl(tenant.subdomain)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-primary-600 dark:text-primary-400 font-bold text-xs mt-1 hover:underline inline-flex items-center gap-1"
                          dir="ltr"
                        >
                          <span>{tenantHost(tenant.subdomain)}</span>
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" /></svg>
                        </a>
                      </div>
                    </td>
                    <td className="py-5 px-6">
                      <div className="flex flex-col">
                        <span className="text-foreground font-bold text-sm">
                          {teacher ? `${teacher.firstName || ""} ${teacher.lastName || ""}`.trim() || "المعلم" : "غير مسجل"}
                        </span>
                        <span className="text-muted font-medium text-xs mt-0.5" dir="ltr">{teacher?.email || "-"}</span>
                        {teacher?.phone && <span className="text-primary-600 dark:text-primary-400 font-mono text-xs mt-0.5" dir="ltr">📞 {teacher.phone}</span>}
                      </div>
                    </td>
                    <td className="py-5 px-6 text-center text-foreground font-bold">
                      {tenant._count?.users || 0}
                    </td>
                    <td className="py-5 px-6 text-center">
                      <select
                        value={tenant.plan || "FREE"}
                        onChange={(e) => updatePlan(tenant.id, e.target.value)}
                        disabled={processingId === tenant.id}
                        className="bg-background border border-border-ui text-foreground font-black text-xs px-3 py-1.5 rounded-2xl focus:outline-none focus:border-primary-600 dark:focus:border-primary-400 cursor-pointer"
                      >
                        <option value="FREE">FREE (1 كورس / 20 طالب)</option>
                        <option value="BASIC">BASIC (5 كورسات / 250 طالب)</option>
                        <option value="PRO">PRO (20 كورس / 2000 طالب)</option>
                        <option value="ENTERPRISE">ENTERPRISE (غير محدود)</option>
                      </select>
                    </td>
                    <td className="py-5 px-6 text-center">
                      {tenant.status === "ACTIVE" ? (
                        <span className="inline-flex items-center gap-2 bg-primary-50 dark:bg-primary-500/10 text-primary-700 dark:text-primary-400 border border-primary-200 dark:border-primary-500/20 px-4 py-1.5 rounded-full text-xs font-black">
                          <span className="w-2 h-2 rounded-full bg-primary-500 animate-pulse"></span>
                          نشط
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-2 bg-danger-50 dark:bg-danger-500/10 text-danger-700 dark:text-danger-400 border border-danger-200 dark:border-danger-500/20 px-4 py-1.5 rounded-full text-xs font-black">
                          <span className="w-2 h-2 rounded-full bg-danger-500"></span>
                          موقوف
                        </span>
                      )}
                    </td>
                    <td className="py-5 px-6 text-end">
                      <div className="flex items-center justify-end gap-2">
                        <button 
                          onClick={() => toggleStatus(tenant.id, tenant.status)}
                          disabled={processingId === tenant.id}
                          className={`px-4 py-2 rounded-2xl font-bold transition-all disabled:opacity-50 text-xs shadow-sm border ${
                            tenant.status === "ACTIVE" 
                              ? "bg-warning-50 dark:bg-warning-500/10 text-warning-800 dark:text-warning-500 border-warning-200 dark:border-warning-500/20 hover:bg-warning-100 dark:hover:bg-warning-500/20" 
                              : "bg-primary-50 dark:bg-primary-500/10 text-primary-800 dark:text-primary-400 border-primary-200 dark:border-primary-500/20 hover:bg-primary-100 dark:hover:bg-primary-500/20"
                          }`}
                        >
                          {tenant.status === "ACTIVE" ? "إيقاف الأكاديمية" : "تفعيل الأكاديمية"}
                        </button>

                        <button
                          onClick={() => setDeleteConfirm({ id: tenant.id, name: tenant.name })}
                          disabled={processingId === tenant.id}
                          className="px-3.5 py-1.5 bg-danger-500/10 hover:bg-danger-500/20 text-danger-600 dark:text-danger-400 border border-danger-500/20 rounded-2xl font-bold text-xs transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <span>حذف الأكاديمية</span>
                          <span>🗑️</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* CREATE ACADEMY MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 dark:bg-black/60 backdrop-blur-md flex items-center justify-center p-6 animate-in fade-in">
          <div className="bg-surface glass-panel border border-border-ui rounded-[2.5rem] p-8 md:p-10 max-w-xl w-full shadow-2xl space-y-6 text-foreground relative">
            <div className="flex items-center justify-between border-b border-border-ui pb-4">
              <h3 className="text-2xl font-black text-foreground">إضافة أكاديمية جديدة 🚀</h3>
              <button 
                onClick={() => setShowCreateModal(false)}
                className="p-2 text-muted hover:text-foreground hover:bg-surface-hover rounded-2xl"
              >
                ✕
              </button>
            </div>

            {createError && (
              <div className="bg-danger-50 dark:bg-danger-500/10 border border-danger-200 dark:border-danger-500/20 text-danger-600 dark:text-danger-400 p-4 rounded-2xl text-xs font-bold">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateTenant} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-muted mb-1.5">اسم الأكاديمية *</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="مثال: أكاديمية التفوق"
                    required
                    className="w-full bg-background border border-border-ui rounded-2xl px-4 py-3 text-sm text-foreground focus:outline-none focus:border-primary-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-muted mb-1.5">النطاق الفرعي (Subdomain) *</label>
                  <div className="flex items-center bg-background border border-border-ui rounded-2xl px-4 py-3">
                    <input
                      type="text"
                      value={subdomain}
                      onChange={(e) => setSubdomain(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                      placeholder="tafawok"
                      required
                      className="w-full bg-transparent border-none text-sm text-foreground focus:outline-none font-mono"
                      dir="ltr"
                    />
                    <span className="text-xs text-muted font-mono" dir="ltr">{hostSuffix}</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-muted mb-1.5">اسم المعلم *</label>
                  <input
                    type="text"
                    value={teacherName}
                    onChange={(e) => setTeacherName(e.target.value)}
                    placeholder="محمد أحمد"
                    required
                    className="w-full bg-background border border-border-ui rounded-2xl px-4 py-3 text-sm text-foreground focus:outline-none focus:border-primary-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-muted mb-1.5">البريد الإلكتروني للمعلم *</label>
                  <input
                    type="email"
                    value={teacherEmail}
                    onChange={(e) => setTeacherEmail(e.target.value)}
                    placeholder="teacher@tafawok.com"
                    required
                    className="w-full bg-background border border-border-ui rounded-2xl px-4 py-3 text-sm text-foreground focus:outline-none focus:border-primary-600"
                    dir="ltr"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-muted mb-1.5">كلمة المرور الافتراضية</label>
                <input
                  type="text"
                  value={teacherPassword}
                  onChange={(e) => setTeacherPassword(e.target.value)}
                  required
                  className="w-full bg-background border border-border-ui rounded-2xl px-4 py-3 text-sm text-foreground focus:outline-none focus:border-primary-600 font-mono"
                  dir="ltr"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-border-ui">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-5 py-3 text-sm font-bold text-muted hover:bg-surface-hover rounded-2xl"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-6 py-3 bg-gradient-to-r from-primary-600 to-primary-500 hover:from-primary-700 hover:to-primary-600 text-white font-bold rounded-2xl text-sm shadow-md disabled:opacity-50 transition-all"
                >
                  {creating ? "جاري الإنشاء..." : "إنشاء الأكاديمية فوراً 🚀"}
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
