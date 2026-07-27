"use client";

import { useState, useEffect } from "react";
import api from "@/lib/api";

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

  // Create Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [name, setName] = useState("");
  const [subdomain, setSubdomain] = useState("");
  const [teacherName, setTeacherName] = useState("");
  const [teacherEmail, setTeacherEmail] = useState("");
  const [teacherPassword, setTeacherPassword] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost";
  const isLocalHost = rootDomain.includes("localhost");
  const protocol = isLocalHost ? "http" : "https";
  const hostSuffix = isLocalHost ? ".localhost:3000" : `.${rootDomain}`;
  const tenantHost = (tenantSubdomain: string) => `${tenantSubdomain}${hostSuffix}`;

  useEffect(() => {
    fetchDataWithRetry();
  }, []);

  const fetchDataWithRetry = async (retries = 3) => {
    setLoading(true);
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        const [metricsRes, tenantsRes] = await Promise.all([
          api.get("/admin/metrics"),
          api.get("/admin/tenants")
        ]);
        setMetrics(metricsRes.data.metrics);
        setTenants(tenantsRes.data.tenants || []);
        setLoading(false);
        return;
      } catch (error) {
        console.error(`Attempt ${attempt} failed to fetch admin data`, error);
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

  const handleDeleteTenant = async (id: string, tenantName: string) => {
    if (!window.confirm(`هل أنت تأكد بجدية من حذف أكاديمية "${tenantName}" وكافة دوراتها ومستخدميها بالكامل؟ لا يمكن التراجع عن هذه الخطوة!`)) return;

    setProcessingId(id);
    try {
      await api.delete(`/admin/tenants/${id}`);
      setTenants(prev => prev.filter(t => t.id !== id));
      const metricsRes = await api.get("/admin/metrics");
      setMetrics(metricsRes.data.metrics);
    } catch (error: any) {
      alert(error.response?.data?.error || "فشل حذف الأكاديمية");
    } finally {
      setProcessingId(null);
    }
  };

  const handleImpersonate = async (tenantId: string, subdomainStr: string) => {
    setProcessingId(tenantId);
    try {
      await api.post(`/admin/tenants/${tenantId}/impersonate`);
      const targetUrl = `${protocol}://${tenantHost(subdomainStr)}/dashboard`;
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
    <div className="flex h-96 items-center justify-center">
      <div className="w-16 h-16 border-4 border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin"></div>
    </div>
  );

  return (
    <div className="space-y-10 pb-24 text-slate-800">
      {/* Header Banner */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-black text-slate-900 tracking-tight">العقل الرئيسي للمنصة (Master Control) 🌍</h1>
          <p className="text-base text-slate-600 font-medium mt-2">التحكم الكامل والشامل في جميع الأكاديميات، المعلمين، الإيرادات والتحويلات.</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => fetchDataWithRetry(1)}
            className="px-4 py-3.5 bg-white hover:bg-slate-100 text-slate-700 font-bold rounded-2xl text-sm transition-all border border-slate-200 shadow-sm flex items-center gap-2"
            title="تحديث البيانات"
          >
            <svg className="w-4 h-4 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
            تحديث
          </button>
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-6 py-3.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold rounded-2xl text-sm transition-all shadow-lg shadow-emerald-600/20 flex items-center gap-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
            + إضافة أكاديمية جديدة
          </button>
        </div>
      </header>

      {/* Global Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        <div className="bg-white rounded-[2rem] p-8 border border-slate-200/80 shadow-sm relative overflow-hidden group">
          <div className="absolute top-0 end-0 p-8 text-emerald-500/10 group-hover:text-emerald-500/20 transition-colors">
             <svg className="w-20 h-20" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm.31-8.86c-1.77-.45-2.34-.94-2.34-1.67 0-.84.79-1.43 2.1-1.43 1.38 0 1.9.66 1.94 1.64h1.71c-.05-1.34-.87-2.57-2.49-2.97V5H10.9v1.69c-1.51.32-2.72 1.3-2.72 2.81 0 1.79 1.49 2.69 3.66 3.21 1.95.46 2.34 1.15 2.34 1.87 0 .53-.39 1.64-2.25 1.64-1.74 0-2.1-.96-2.11-1.66H8.1c.04 1.52 1.04 2.73 2.8 3.1V19h2.33v-1.7c1.63-.35 2.78-1.46 2.78-2.96 0-2.32-2.15-2.82-3.7-3.2z"></path></svg>
          </div>
          <p className="text-slate-500 font-bold text-sm relative z-10">إجمالي الإيرادات المقبولة</p>
          <p className="text-4xl font-black text-slate-900 mt-3 tracking-tight relative z-10">{(metrics.totalRevenue || 0).toLocaleString()} <span className="text-xl text-slate-500">ج.م</span></p>
        </div>

        <div className="bg-white rounded-[2rem] p-8 border border-slate-200/80 shadow-sm relative overflow-hidden group">
          <div className="absolute top-0 end-0 p-8 text-indigo-500/10 group-hover:text-indigo-500/20 transition-colors">
            <svg className="w-20 h-20" fill="currentColor" viewBox="0 0 24 24"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-9 14l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"></path></svg>
          </div>
          <p className="text-slate-500 font-bold text-sm relative z-10">الأكاديميات المسجلة</p>
          <p className="text-4xl font-black text-slate-900 mt-3 tracking-tight relative z-10">
            {metrics.totalTenants} <span className="text-base text-emerald-700 font-bold font-sans">({metrics.activeTenants} نشطة)</span>
          </p>
        </div>

        <div className="bg-white rounded-[2rem] p-8 border border-slate-200/80 shadow-sm relative overflow-hidden group">
          <div className="absolute top-0 end-0 p-8 text-blue-500/10 group-hover:text-blue-500/20 transition-colors">
            <svg className="w-20 h-20" fill="currentColor" viewBox="0 0 24 24"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"></path></svg>
          </div>
          <p className="text-slate-500 font-bold text-sm relative z-10">إجمالي الطلاب والمعلمين</p>
          <p className="text-4xl font-black text-slate-900 mt-3 tracking-tight relative z-10">
            {(metrics.totalStudents + metrics.totalTeachers).toLocaleString()} <span className="text-sm text-slate-500">مستخدم</span>
          </p>
        </div>

        <div className="bg-white rounded-[2rem] p-8 border border-slate-200/80 shadow-sm relative overflow-hidden group">
          <div className="absolute top-0 end-0 p-8 text-purple-500/10 group-hover:text-purple-500/20 transition-colors">
            <svg className="w-20 h-20" fill="currentColor" viewBox="0 0 24 24"><path d="M4 6h16v2H4zm0 5h16v2H4zm0 5h16v2H4z"></path></svg>
          </div>
          <p className="text-slate-500 font-bold text-sm relative z-10">إجمالي الدورات والدروس</p>
          <p className="text-4xl font-black text-slate-900 mt-3 tracking-tight relative z-10">
            {metrics.totalCourses} <span className="text-base text-purple-700 font-bold font-sans">({metrics.totalLessons} درس)</span>
          </p>
        </div>
      </div>

      {/* Master Academies Table Section */}
      <div className="bg-white rounded-[2.5rem] p-8 md:p-10 border border-slate-200/80 shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-black text-slate-900">جميع الأكاديميات المسجلة على المنصة 🏢</h2>
            <p className="text-xs text-slate-500 font-medium mt-1">يمكنك الدخول لحساب أي معلم، إيقاف/تفعيل الأكاديمية، أو زيارة موقعها مباشرة.</p>
          </div>

          {/* Search Bar */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl px-4 py-2.5 flex items-center gap-3 w-full md:w-80">
            <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث باسم الأكاديمية أو النطاق..."
              className="bg-transparent border-none text-slate-900 text-xs focus:outline-none w-full font-medium placeholder:text-slate-400"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 text-sm">
                <th className="py-4 px-6 font-bold text-start">الأكاديمية (Subdomain)</th>
                <th className="py-4 px-6 font-bold text-start">اسم المعلم / البريد</th>
                <th className="py-4 px-6 font-bold text-center">الطلاب</th>
                <th className="py-4 px-6 font-bold text-center">الدورات</th>
                <th className="py-4 px-6 font-bold text-center">الحالة</th>
                <th className="py-4 px-6 font-bold text-end">التحكم المباشر</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTenants.length > 0 ? (
                filteredTenants.map((t: any) => {
                  const teacher = t.users && t.users[0];
                  return (
                    <tr key={t.id} className="hover:bg-slate-50 transition-colors group">
                      <td className="py-5 px-6">
                        <div className="flex flex-col">
	                          <span className="text-slate-900 font-black text-base">{t.name}</span>
	                          <a
	                            href={`${protocol}://${tenantHost(t.subdomain)}`}
	                            target="_blank"
	                            rel="noreferrer"
	                            className="text-emerald-600 font-bold text-xs mt-1 hover:underline inline-flex items-center gap-1"
	                            dir="ltr"
	                          >
	                            <span>{tenantHost(t.subdomain)}</span>
	                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" /></svg>
	                          </a>
                        </div>
                      </td>
                      <td className="py-5 px-6">
                        <div className="flex flex-col">
                          <span className="text-slate-800 font-bold text-sm">
                            {teacher ? `${teacher.firstName || ""} ${teacher.lastName || ""}`.trim() || "غير معروف" : "معلم الأكاديمية"}
                          </span>
                          <span className="text-slate-500 font-medium text-xs mt-0.5" dir="ltr">{teacher?.email || "-"}</span>
                          {teacher?.phone && <span className="text-emerald-600 font-mono text-xs" dir="ltr">{teacher.phone}</span>}
                        </div>
                      </td>
                      <td className="py-5 px-6 text-center font-bold text-slate-700">
                        {t._count?.users || 0}
                      </td>
                      <td className="py-5 px-6 text-center font-bold text-slate-700">
                        {t._count?.courses || 0}
                      </td>
                      <td className="py-5 px-6 text-center">
                        {t.status === "ACTIVE" ? (
                          <span className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1 rounded-full text-xs font-bold">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                            نشط
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 bg-rose-50 text-rose-700 border border-rose-200 px-3 py-1 rounded-full text-xs font-bold">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                            موقوف
                          </span>
                        )}
                      </td>
                      <td className="py-5 px-6 text-end">
                        <div className="flex items-center justify-end gap-2">
                          {/* Impersonate Button */}
                          <button
                            onClick={() => handleImpersonate(t.id, t.subdomain)}
                            disabled={processingId === t.id}
                            className="px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm"
                            title="دخول سري مباشر لحساب المعلم"
                          >
                            <span>👑</span>
                            <span>دخول كمعلم</span>
                          </button>

                          {/* Toggle Status */}
                          <button
                            onClick={() => toggleStatus(t.id, t.status)}
                            disabled={processingId === t.id}
                            className={`px-3 py-2 rounded-xl text-xs font-bold transition-all border shadow-sm ${
                              t.status === "ACTIVE"
                                ? "bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200"
                                : "bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200"
                            }`}
                          >
                            {t.status === "ACTIVE" ? "إيقاف" : "تفعيل"}
                          </button>

                          {/* Delete Tenant */}
                          <button
                            onClick={() => handleDeleteTenant(t.id, t.name)}
                            disabled={processingId === t.id}
                            className="p-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold transition-all"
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
                  <td colSpan={6} className="py-12 text-center text-slate-500 font-bold">
                    لا يوجد أكاديميات مطابقة للبحث
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* CREATE ACADEMY MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-md flex items-center justify-center p-6 animate-in fade-in">
          <div className="bg-white border border-slate-200 rounded-[2.5rem] p-8 md:p-10 max-w-lg w-full shadow-2xl space-y-6 text-slate-800 relative">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h3 className="text-2xl font-black text-slate-900">إضافة أكاديمية جديدة 🚀</h3>
              <button
                onClick={() => setShowCreateModal(false)}
                className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl"
              >
                ✕
              </button>
            </div>

            {createError && (
              <div className="bg-rose-50 border border-rose-200 text-rose-600 p-4 rounded-xl text-xs font-bold">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateTenant} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">اسم الأكاديمية *</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثال: أكاديمية النخبة للفيزياء"
                  required
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">النطاق الفرعي (Subdomain) *</label>
                <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl px-4 py-3">
                  <input
                    type="text"
                    value={subdomain}
                    onChange={(e) => setSubdomain(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                    placeholder="el-nokhba"
                    required
                    className="w-full bg-transparent border-none text-sm text-slate-900 focus:outline-none font-mono"
                    dir="ltr"
                  />
	                  <span className="text-xs text-slate-400 font-mono" dir="ltr">{hostSuffix}</span>
	                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">اسم المعلم صاحب الأكاديمية *</label>
                <input
                  type="text"
                  value={teacherName}
                  onChange={(e) => setTeacherName(e.target.value)}
                  placeholder="أحمد علي"
                  required
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">البريد الإلكتروني للمعلم *</label>
                <input
                  type="email"
                  value={teacherEmail}
                  onChange={(e) => setTeacherEmail(e.target.value)}
                  placeholder="teacher@elnokhba.com"
                  required
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                  dir="ltr"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">كلمة المرور الافتراضية للمعلم</label>
                <input
                  type="text"
                  value={teacherPassword}
                  onChange={(e) => setTeacherPassword(e.target.value)}
                  required
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 focus:outline-none focus:border-emerald-600 font-mono"
                  dir="ltr"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-5 py-3 text-sm font-bold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="flex-1 py-3.5 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-bold rounded-xl text-xs transition-all shadow-lg shadow-emerald-500/20 disabled:opacity-50"
                >
                  {creating ? "جاري الإنشاء..." : "إنشاء الأكاديمية للمعلم"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
