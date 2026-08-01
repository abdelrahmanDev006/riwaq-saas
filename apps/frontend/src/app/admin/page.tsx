"use client";

import { useState, useEffect } from "react";
import api from "@/lib/api";
import { ConfirmModal } from "@/components/ConfirmModal";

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
    pendingReceiptsCount: 0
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

  const tenantUrl = (tenantSubdomain: string, path = "") => getTenantUrl(tenantSubdomain, path);

  useEffect(() => {
    fetchDataWithRetry();
    const interval = setInterval(() => {
      fetchDataWithRetry(1);
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  const fetchDataWithRetry = async (retries = 3) => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('riwaq_admin_token') : null;
    console.log('[AdminDashboard] fetchDataWithRetry called, token exists:', !!token, 'token prefix:', token?.substring(0, 20));
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        const [metricsRes, tenantsRes] = await Promise.all([
          api.get("/admin/metrics"),
          api.get("/admin/tenants")
        ]);
        console.log('[AdminDashboard] API success:', { metrics: metricsRes.data?.metrics, tenants: tenantsRes.data?.tenants?.length });
        if (metricsRes.data?.metrics) {
          setMetrics(metricsRes.data.metrics);
        }
        const fetchedTenants = tenantsRes.data?.tenants || metricsRes.data?.metrics?.recentTenants || [];
        setTenants(fetchedTenants);
        setLoading(false);
        return;
      } catch (error: any) {
        console.error(`[AdminDashboard] Attempt ${attempt} failed:`, error?.response?.status, error?.response?.data, error?.message);
        if (error?.response?.status === 429) {
          console.warn("Admin metrics requests are rate limited. Preserving current dashboard state.");
          setLoading(false);
          return;
        }
        if (attempt === retries) {
          setLoading(false);
        } else {
          await new Promise(r => setTimeout(r, 600));
        }
      }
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
      const metricsRes = await api.get("/admin/metrics");
      setMetrics(metricsRes.data.metrics);
      setDeleteConfirm(null);
    } catch (error: any) {
      console.error("Failed to delete tenant", error);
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
        teacherPassword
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

  const filteredTenants = tenants.filter(t =>
    t.name.toLowerCase().includes(search.toLowerCase()) ||
    t.subdomain.toLowerCase().includes(search.toLowerCase()) ||
    (t.users && t.users[0]?.email?.toLowerCase().includes(search.toLowerCase()))
  );

  if (loading) return (
    <div className="flex min-h-[70vh] items-center justify-center">
      <div className="w-16 h-16 border-4 border-primary-500/30 border-t-primary-600 rounded-full animate-spin shadow-lg shadow-primary-500/20"></div>
    </div>
  );

  return (
    <div className="space-y-12 pb-24 text-foreground relative animate-in fade-in duration-700 pt-6">
      {/* Header Banner */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
        <div>
          <h1 className="text-4xl md:text-5xl font-black text-foreground tracking-tight flex items-center gap-4">
            العقل الرئيسي 🌍
          </h1>
          <p className="text-base text-muted font-medium mt-3">التحكم الشامل في الأكاديميات، المبيعات، ومراقبة نشاط المنصة.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => fetchDataWithRetry(1)}
            className="px-5 py-3.5 glass-panel hover:bg-surface-hover text-foreground font-bold rounded-2xl text-sm transition-all shadow-sm flex items-center gap-2"
            title="تحديث البيانات"
          >
            <svg className="w-4 h-4 text-primary-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
            تحديث
          </button>
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-6 py-3.5 gradient-primary hover:gradient-primary-hover text-white font-bold rounded-2xl text-sm transition-all shadow-lg shadow-primary-600/30 flex items-center gap-2 animate-glow"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
            إضافة أكاديمية جديدة
          </button>
        </div>
      </header>

      {/* Global Metrics Bento Grid */}
      <div className="bento-grid relative z-10">
        <div className="glass-card rounded-[3rem] p-8 relative overflow-hidden group">
          <div className="absolute top-0 end-0 p-8 text-primary-500/10 group-hover:scale-125 transition-transform duration-500">
             <svg className="w-24 h-24" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm.31-8.86c-1.77-.45-2.34-.94-2.34-1.67 0-.84.79-1.43 2.1-1.43 1.38 0 1.9.66 1.94 1.64h1.71c-.05-1.34-.87-2.57-2.49-2.97V5H10.9v1.69c-1.51.32-2.72 1.3-2.72 2.81 0 1.79 1.49 2.69 3.66 3.21 1.95.46 2.34 1.15 2.34 1.87 0 .53-.39 1.64-2.25 1.64-1.74 0-2.1-.96-2.11-1.66H8.1c.04 1.52 1.04 2.73 2.8 3.1V19h2.33v-1.7c1.63-.35 2.78-1.46 2.78-2.96 0-2.32-2.15-2.82-3.7-3.2z"></path></svg>
          </div>
          <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-primary-500/10 rounded-full blur-3xl group-hover:bg-primary-500/20 transition-colors"></div>
          <p className="text-muted font-bold text-sm relative z-10">إجمالي إيرادات المنصة</p>
          <p className="text-4xl lg:text-5xl font-black text-foreground mt-3 tracking-tight relative z-10">{(metrics.totalRevenue || 0).toLocaleString()} <span className="text-xl text-muted">ج.م</span></p>
        </div>

        <div className="glass-card rounded-[3rem] p-8 relative overflow-hidden group">
          <div className="absolute top-0 end-0 p-8 text-secondary-500/10 group-hover:scale-125 transition-transform duration-500">
            <svg className="w-24 h-24" fill="currentColor" viewBox="0 0 24 24"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-9 14l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"></path></svg>
          </div>
          <div className="absolute -top-10 -left-10 w-40 h-40 bg-secondary-500/10 rounded-full blur-3xl group-hover:bg-secondary-500/20 transition-colors"></div>
          <p className="text-muted font-bold text-sm relative z-10">الأكاديميات المسجلة</p>
          <p className="text-4xl lg:text-5xl font-black text-foreground mt-3 tracking-tight relative z-10">
            {metrics.totalTenants} <span className="text-lg text-secondary-600 dark:text-secondary-400 font-bold font-sans tracking-normal">({metrics.activeTenants} نشطة)</span>
          </p>
        </div>

        <div className="glass-card rounded-[3rem] p-8 relative overflow-hidden group">
          <div className="absolute top-0 end-0 p-8 text-info-500/10 group-hover:scale-125 transition-transform duration-500">
            <svg className="w-24 h-24" fill="currentColor" viewBox="0 0 24 24"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"></path></svg>
          </div>
          <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-info-500/10 rounded-full blur-3xl group-hover:bg-info-500/20 transition-colors"></div>
          <p className="text-muted font-bold text-sm relative z-10">إجمالي الطلاب والمعلمين</p>
          <p className="text-4xl lg:text-5xl font-black text-foreground mt-3 tracking-tight relative z-10">
            {(metrics.totalStudents + metrics.totalTeachers).toLocaleString()} <span className="text-lg text-muted font-bold tracking-normal">مستخدم</span>
          </p>
        </div>

        <div className="glass-card rounded-[3rem] p-8 relative overflow-hidden group">
          <div className="absolute top-0 end-0 p-8 text-accent-500/10 group-hover:scale-125 transition-transform duration-500">
            <svg className="w-24 h-24" fill="currentColor" viewBox="0 0 24 24"><path d="M4 6h16v2H4zm0 5h16v2H4zm0 5h16v2H4z"></path></svg>
          </div>
          <div className="absolute -top-10 -right-10 w-40 h-40 bg-accent-500/10 rounded-full blur-3xl group-hover:bg-accent-500/20 transition-colors"></div>
          <p className="text-muted font-bold text-sm relative z-10">إجمالي الدورات</p>
          <p className="text-4xl lg:text-5xl font-black text-foreground mt-3 tracking-tight relative z-10">
            {metrics.totalCourses} <span className="text-lg text-accent-600 dark:text-accent-400 font-bold font-sans tracking-normal">({metrics.totalLessons} درس)</span>
          </p>
        </div>
      </div>

      {/* Master Academies Table Section */}
      <div className="glass-panel rounded-[3rem] p-6 md:p-10 relative overflow-hidden z-10">
        <div className="absolute inset-0 bg-mesh opacity-5 mix-blend-overlay"></div>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8 relative z-10">
          <div>
            <h2 className="text-2xl md:text-3xl font-black text-foreground tracking-tight">قائمة الأكاديميات 🏢</h2>
            <p className="text-sm text-muted font-medium mt-2">إدارة حسابات المعلمين والتحكم في تفعيل أو إيقاف الأكاديميات.</p>
          </div>

          {/* Search Bar */}
          <div className="glass-card rounded-full px-5 py-3 flex items-center gap-3 w-full md:w-96 shadow-inner focus-within:border-primary-500/50 focus-within:ring-2 focus-within:ring-primary-500/20 transition-all">
            <svg className="w-5 h-5 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث باسم الأكاديمية أو النطاق..."
              className="bg-transparent border-none text-foreground text-sm focus:outline-none w-full font-bold placeholder:text-muted/60"
            />
          </div>
        </div>

        <div className="overflow-x-auto relative z-10">
          <table className="w-full text-start border-collapse">
            <thead>
              <tr className="border-b border-border-ui/50 text-muted text-xs uppercase tracking-wider">
                <th className="py-5 px-6 font-bold text-start">الأكاديمية</th>
                <th className="py-5 px-6 font-bold text-start">حساب المعلم</th>
                <th className="py-5 px-6 font-bold text-center">الإحصائيات</th>
                <th className="py-5 px-6 font-bold text-center">الحالة</th>
                <th className="py-5 px-6 font-bold text-end">أدوات التحكم</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-ui/30">
              {filteredTenants.length > 0 ? (
                filteredTenants.map((t: any) => {
                  const teacher = t.users && t.users[0];
                  return (
                    <tr key={t.id} className="hover:bg-surface-hover/80 transition-colors group">
                      <td className="py-6 px-6">
                        <div className="flex flex-col">
                            <span className="text-foreground font-black text-lg">{t.name}</span>
                            <a
                              href={tenantUrl(t.subdomain)}
                              target="_blank"
                              rel="noreferrer"
                              className="text-primary-600 dark:text-primary-400 font-bold text-xs mt-1.5 hover:underline inline-flex items-center gap-1.5"
                              dir="ltr"
                            >
                              <span>{tenantHost(t.subdomain)}</span>
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" /></svg>
                            </a>
                        </div>
                      </td>
                      <td className="py-6 px-6">
                        <div className="flex flex-col">
                          <span className="text-foreground font-bold text-sm">
                            {teacher ? `${teacher.firstName || ""} ${teacher.lastName || ""}`.trim() || "غير معروف" : "معلم الأكاديمية"}
                          </span>
                          <span className="text-muted font-bold text-xs mt-1" dir="ltr">{teacher?.email || "-"}</span>
                          {teacher?.phone && <span className="text-primary-600 dark:text-primary-400 font-mono text-[11px] mt-1" dir="ltr">{teacher.phone}</span>}
                        </div>
                      </td>
                      <td className="py-6 px-6 text-center">
                        <div className="flex items-center justify-center gap-4">
                           <div className="text-center">
                             <p className="text-xs font-bold text-muted">الطلاب</p>
                             <p className="text-sm font-black text-foreground">{t._count?.users || 0}</p>
                           </div>
                           <div className="text-center border-s border-border-ui ps-4">
                             <p className="text-xs font-bold text-muted">الدورات</p>
                             <p className="text-sm font-black text-foreground">{t._count?.courses || 0}</p>
                           </div>
                        </div>
                      </td>
                      <td className="py-6 px-6 text-center">
                        {t.status === "ACTIVE" ? (
                          <span className="inline-flex items-center gap-2 bg-success-50 dark:bg-success-500/10 text-success-700 dark:text-success-400 border border-success-200 dark:border-success-500/20 px-3 py-1.5 rounded-full text-xs font-bold shadow-sm">
                            <span className="w-2 h-2 rounded-full bg-success-500 animate-pulse"></span>
                            نشط
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-2 bg-danger-50 dark:bg-danger-500/10 text-danger-700 dark:text-danger-500 border border-danger-200 dark:border-danger-500/20 px-3 py-1.5 rounded-full text-xs font-bold shadow-sm">
                            <span className="w-2 h-2 rounded-full bg-danger-500"></span>
                            موقوف
                          </span>
                        )}
                      </td>
                      <td className="py-6 px-6 text-end">
                        <div className="flex items-center justify-end gap-2 opacity-80 group-hover:opacity-100 transition-opacity">
                          {/* Impersonate Button */}
                          <button
                            onClick={() => handleImpersonate(t.id, t.subdomain)}
                            disabled={processingId === t.id}
                            className="px-4 py-2.5 bg-primary-50 dark:bg-primary-500/10 hover:bg-primary-100 dark:hover:bg-primary-500/20 text-primary-700 dark:text-primary-400 border border-primary-200 dark:border-primary-500/30 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm disabled:opacity-50"
                            title="دخول سري مباشر لحساب المعلم"
                          >
                            <span>👑</span>
                            <span>دخول كمعلم</span>
                          </button>

                          {/* Toggle Status */}
                          <button
                            onClick={() => toggleStatus(t.id, t.status)}
                            disabled={processingId === t.id}
                            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all border shadow-sm disabled:opacity-50 ${
                              t.status === "ACTIVE"
                                ? "bg-warning-50 hover:bg-warning-100 text-warning-800 border-warning-200 dark:bg-warning-500/10 dark:border-warning-500/20 dark:text-warning-500"
                                : "bg-success-50 hover:bg-success-100 text-success-800 border-success-200 dark:bg-success-500/10 dark:border-success-500/20 dark:text-success-500"
                            }`}
                          >
                            {t.status === "ACTIVE" ? "إيقاف مؤقت" : "إعادة تفعيل"}
                          </button>

                          {/* Delete Tenant */}
                          <button
                            onClick={() => setDeleteConfirm({ id: t.id, name: t.name })}
                            disabled={processingId === t.id}
                            className="p-2.5 bg-danger-50 hover:bg-danger-100 dark:bg-danger-500/10 dark:hover:bg-danger-500/20 text-danger-700 dark:text-danger-500 border border-danger-200 dark:border-danger-500/30 rounded-xl text-xs font-bold transition-all shadow-sm disabled:opacity-50"
                            title="حذف الأكاديمية بالكامل"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5} className="py-16 text-center text-muted font-bold text-sm bg-surface-hover/30 rounded-3xl m-4">
                    لا يوجد أكاديميات مطابقة للبحث 🔍
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* CREATE ACADEMY MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 animate-in fade-in">
          <div className="glass-panel border-2 border-primary-500/20 rounded-[3rem] p-8 md:p-10 max-w-lg w-full shadow-2xl space-y-6 text-foreground relative overflow-hidden">
             <div className="absolute inset-0 bg-mesh opacity-10 mix-blend-overlay"></div>
            <div className="flex items-center justify-between border-b border-border-ui/50 pb-6 relative z-10">
              <h3 className="text-2xl font-black text-foreground">إنشاء أكاديمية جديدة 🚀</h3>
              <button
                onClick={() => setShowCreateModal(false)}
                className="w-10 h-10 flex items-center justify-center text-muted hover:text-foreground bg-surface hover:bg-surface-hover rounded-full transition-all shadow-sm"
              >
                ✕
              </button>
            </div>

            {createError && (
              <div className="bg-danger-50 dark:bg-danger-500/10 border border-danger-200 dark:border-danger-500/20 text-danger-700 dark:text-danger-500 p-4 rounded-2xl text-xs font-bold shadow-sm relative z-10">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateTenant} className="space-y-5 relative z-10">
              <div className="space-y-2">
                <label className="block text-[11px] font-bold text-muted uppercase tracking-wider ms-1">اسم الأكاديمية (الاسم التجاري)</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثال: أكاديمية النخبة للفيزياء"
                  required
                  className="w-full glass-card border border-border-ui rounded-2xl px-4 py-3.5 text-sm font-bold text-foreground focus:outline-none focus:border-primary-500 shadow-inner transition-colors"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-[11px] font-bold text-muted uppercase tracking-wider ms-1">النطاق الفرعي (الرابط)</label>
                <div className="flex items-center glass-card border border-border-ui rounded-2xl px-4 py-3 shadow-inner focus-within:border-primary-500 transition-colors">
                  <input
                    type="text"
                    value={subdomain}
                    onChange={(e) => setSubdomain(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                    placeholder="el-nokhba"
                    required
                    className="w-full bg-transparent border-none text-sm font-bold text-foreground focus:outline-none font-mono placeholder:text-muted/50"
                    dir="ltr"
                  />
	                  <span className="text-xs text-muted font-mono font-bold" dir="ltr">{hostSuffix}</span>
	                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-[11px] font-bold text-muted uppercase tracking-wider ms-1">اسم المعلم مدير الأكاديمية</label>
                <input
                  type="text"
                  value={teacherName}
                  onChange={(e) => setTeacherName(e.target.value)}
                  placeholder="أحمد علي"
                  required
                  className="w-full glass-card border border-border-ui rounded-2xl px-4 py-3.5 text-sm font-bold text-foreground focus:outline-none focus:border-primary-500 shadow-inner transition-colors"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-[11px] font-bold text-muted uppercase tracking-wider ms-1">البريد الإلكتروني للمعلم (لتسجيل الدخول)</label>
                <input
                  type="email"
                  value={teacherEmail}
                  onChange={(e) => setTeacherEmail(e.target.value)}
                  placeholder="teacher@elnokhba.com"
                  required
                  className="w-full glass-card border border-border-ui rounded-2xl px-4 py-3.5 text-sm font-bold text-foreground focus:outline-none focus:border-primary-500 shadow-inner transition-colors font-mono placeholder:text-muted/50"
                  dir="ltr"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-[11px] font-bold text-muted uppercase tracking-wider ms-1">كلمة المرور المؤقتة للمعلم</label>
                <input
                  type="text"
                  value={teacherPassword}
                  onChange={(e) => setTeacherPassword(e.target.value)}
                  required
                  placeholder="********"
                  className="w-full glass-card border border-border-ui rounded-2xl px-4 py-3.5 text-sm font-bold text-foreground focus:outline-none focus:border-primary-500 shadow-inner transition-colors font-mono placeholder:text-muted/50"
                  dir="ltr"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-6 border-t border-border-ui/50">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-6 py-3.5 text-sm font-bold text-muted hover:bg-surface-hover rounded-2xl transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="flex-1 py-3.5 gradient-primary hover:gradient-primary-hover text-white font-black rounded-2xl text-sm transition-all shadow-lg shadow-primary-600/30 disabled:opacity-50"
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
