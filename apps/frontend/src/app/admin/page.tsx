"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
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
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        const [metricsRes, tenantsRes] = await Promise.allSettled([
          api.get("/admin/metrics"),
          api.get("/admin/tenants")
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
    <div className="space-y-6 pb-16 text-foreground pt-4 animate-in fade-in duration-500">
      {/* Page Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-black text-primary-600 dark:text-primary-400 mb-1">الرئيسية / لوحة التحكم</p>
          <h1 className="text-2xl font-black tracking-tight">إدارة المنصة</h1>
          <p className="text-sm text-muted font-medium mt-1">
            {metrics.totalTenants} أكاديمية •
            {" "}{(metrics.totalStudents || 0).toLocaleString()} طالب •
            {" "}{(metrics.totalRevenue || 0).toLocaleString()} ج.م إيرادات
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => fetchDataWithRetry(1)}
            className="px-4 py-2.5 bg-surface border border-border-ui hover:bg-surface-hover text-foreground font-bold rounded-xl text-xs transition-all flex items-center gap-2"
            title="تحديث البيانات"
          >
            <svg className="w-4 h-4 text-primary-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
            تحديث
          </button>
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2.5 bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-xl text-xs transition-all shadow-sm shadow-primary-600/20 flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
            إضافة أكاديمية
          </button>
        </div>
      </header>

      {/* Reports CTA */}
      <Link
        href="/admin/reports"
        className="flex items-center justify-between gap-4 bg-surface border border-border-ui rounded-2xl px-5 py-4 hover:border-primary-400/60 transition-colors group"
      >
        <div className="flex items-center gap-4 min-w-0">
          <span className="w-10 h-10 rounded-lg bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center shrink-0">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
          </span>
          <div className="min-w-0">
            <p className="text-sm font-black text-foreground">تقارير المنصة المتقدمة</p>
            <p className="text-xs text-muted font-medium mt-0.5">الإيرادات الشهرية، نمو الأعضاء، توزيع الباقات، والأعلى إيراداً.</p>
          </div>
        </div>
        <span className="flex items-center gap-1.5 text-xs font-black text-primary-600 dark:text-primary-400 shrink-0">
          فتح التقارير
          <svg className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7" /></svg>
        </span>
      </Link>

      {/* Academies Panel */}
      <section className="bg-surface border border-border-ui rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-border-ui/60 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-black text-foreground">الأكاديميات</h2>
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
                <th className="py-3 px-4 text-center">الدورات</th>
                <th className="py-3 px-4 text-center">الحالة</th>
                <th className="py-3 px-4 text-end">أدوات التحكم</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-ui/40">
              {filteredTenants.length > 0 ? (
                filteredTenants.map((t: any, idx: number) => {
                  const teacher = t.users && t.users[0];
                  const avatarColors = [
                    "bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400",
                    "bg-success-50 dark:bg-success-500/10 text-success-600 dark:text-success-400",
                    "bg-info-50 dark:bg-info-500/10 text-info-600 dark:text-info-400",
                    "bg-accent-50 dark:bg-accent-500/10 text-accent-600 dark:text-accent-400",
                    "bg-secondary-50 dark:bg-secondary-500/10 text-secondary-600 dark:text-secondary-400",
                    "bg-warning-50 dark:bg-warning-500/10 text-warning-600 dark:text-warning-400",
                  ];
                  return (
                    <tr key={t.id} className="hover:bg-surface-hover/50 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-lg flex items-center justify-center font-black text-sm shrink-0 ${avatarColors[idx % avatarColors.length]}`}>
                            {(t.name || "؟").charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <p className="text-foreground font-bold text-sm truncate">{t.name}</p>
                            <a
                              href={tenantUrl(t.subdomain)}
                              target="_blank"
                              rel="noreferrer"
                              className="text-primary-600 dark:text-primary-400 font-bold text-[11px] hover:underline inline-flex items-center gap-1"
                              dir="ltr"
                            >
                              <span>{tenantHost(t.subdomain)}</span>
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" /></svg>
                            </a>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="min-w-0">
                          <p className="text-foreground font-bold text-xs truncate">
                            {teacher ? `${teacher.firstName || ""} ${teacher.lastName || ""}`.trim() || "غير معروف" : "معلم الأكاديمية"}
                          </p>
                          <p className="text-muted font-bold text-[11px] mt-0.5 truncate" dir="ltr">{teacher?.email || "-"}</p>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <div className="inline-flex flex-col items-center">
                          <span className="text-sm font-black tabular-nums text-foreground">{t._count?.users || 0}</span>
                          <span className="text-[10px] font-bold text-muted mt-0.5">طالب</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <div className="inline-flex flex-col items-center">
                          <span className="text-sm font-black tabular-nums text-foreground">{t._count?.courses || 0}</span>
                          <span className="text-[10px] font-bold text-muted mt-0.5">دورة</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        {t.status === "ACTIVE" ? (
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
                            onClick={() => handleImpersonate(t.id, t.subdomain)}
                            disabled={processingId === t.id}
                            className="px-2.5 py-1.5 bg-primary-50 dark:bg-primary-500/10 hover:bg-primary-100 dark:hover:bg-primary-500/20 text-primary-700 dark:text-primary-400 border border-primary-200 dark:border-primary-500/30 rounded-lg text-[11px] font-bold transition-all whitespace-nowrap disabled:opacity-50"
                            title="فتح حساب المعلم في تبويب جديد"
                          >
                            دخول كمعلم
                          </button>
                          <button
                            onClick={() => toggleStatus(t.id, t.status)}
                            disabled={processingId === t.id}
                            title={t.status === "ACTIVE" ? "إيقاف الأكاديمية مؤقتاً" : "إعادة تفعيل الأكاديمية"}
                            className={`p-2 rounded-lg transition-all border disabled:opacity-50 ${
                              t.status === "ACTIVE"
                                ? "text-warning-700 dark:text-warning-400 border-warning-200 dark:border-warning-500/30 bg-warning-50 dark:bg-warning-500/10 hover:bg-warning-100 dark:hover:bg-warning-500/20"
                                : "text-success-700 dark:text-success-400 border-success-200 dark:border-success-500/30 bg-success-50 dark:bg-success-500/10 hover:bg-success-100 dark:hover:bg-success-500/20"
                            }`}
                          >
                            {t.status === "ACTIVE" ? (
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" /></svg>
                            ) : (
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                            )}
                          </button>
                          <button
                            onClick={() => setDeleteConfirm({ id: t.id, name: t.name })}
                            disabled={processingId === t.id}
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
            <div className="flex items-center justify-between border-b border-border-ui/50 pb-4 relative z-10">
              <h3 className="text-lg font-black text-foreground">إنشاء أكاديمية جديدة 🚀</h3>
              <button
                onClick={() => setShowCreateModal(false)}
                className="w-9 h-9 flex items-center justify-center text-muted hover:text-foreground bg-surface hover:bg-surface-hover rounded-full transition-all shadow-sm"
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
