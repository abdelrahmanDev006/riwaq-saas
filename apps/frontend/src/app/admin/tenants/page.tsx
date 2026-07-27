"use client";

import { useState, useEffect } from "react";
import api from "@/lib/api";

export default function AdminTenantsPage() {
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
  const protocol = typeof window !== "undefined" ? window.location.protocol : "http:";
  const port = typeof window !== "undefined" && window.location.port ? `:${window.location.port}` : "";
  const hostSuffix = isLocalHost ? `.localhost:3000` : `.${rootDomain}${port}`;
  const tenantHost = (tenantSubdomain: string) => `${tenantSubdomain}${hostSuffix}`;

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

  const handleDeleteTenant = async (id: string, tenantName: string) => {
    if (!window.confirm(`هل أنت تأكد بجدية من حذف أكاديمية "${tenantName}" وكافة دوراتها ومستخدميها بالكامل؟ لا يمكن التراجع عن هذه الخطوة!`)) return;

    setProcessingId(id);
    try {
      await api.delete(`/admin/tenants/${id}`);
      setTenants(prev => prev.filter(t => t.id !== id));
    } catch (error: any) {
      alert(error.response?.data?.error || "فشل حذف الأكاديمية");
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
      <div className="w-16 h-16 border-4 border-emerald-500/30 border-t-emerald-600 rounded-full animate-spin"></div>
    </div>
  );

  return (
    <div className="space-y-8 pb-24 text-slate-800">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-black text-slate-900 tracking-tight">إدارة الأكاديميات (Tenants) 🏢</h1>
          <p className="text-base text-slate-600 font-medium mt-2">التحكم الكامل في جميع الأكاديميات المسجلة على المنصة وإضافة أكاديميات جديدة.</p>
        </div>
        <button 
          onClick={() => setShowCreateModal(true)} 
          className="px-6 py-3.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold rounded-2xl text-sm transition-all shadow-lg shadow-emerald-600/20 flex items-center gap-2"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
          إضافة أكاديمية جديدة
        </button>
      </header>

      {/* Filter & Search Bar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex items-center gap-4">
        <svg className="w-5 h-5 text-slate-400 ms-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ابحث باسم الأكاديمية، النطاق (Subdomain)، أو بريد المعلم..."
          className="bg-transparent border-none text-slate-900 text-sm focus:outline-none w-full placeholder:text-slate-400 font-medium"
        />
      </div>

      <div className="bg-white rounded-[2.5rem] p-8 md:p-12 border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 text-sm">
                <th className="py-4 px-6 font-bold text-start">الأكاديمية (Subdomain)</th>
                <th className="py-4 px-6 font-bold text-start">المعلم صاحب الأكاديمية</th>
                <th className="py-4 px-6 font-bold text-center">الطلاب</th>
                <th className="py-4 px-6 font-bold text-center">الباقة والحدود</th>
                <th className="py-4 px-6 font-bold text-center">الحالة</th>
                <th className="py-4 px-6 font-bold text-end">الإجراءات والتحكم</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTenants.map(tenant => {
                const teacher = tenant.users && tenant.users[0];
                return (
                  <tr key={tenant.id} className="hover:bg-slate-50 transition-colors group">
                    <td className="py-5 px-6">
                      <div className="flex flex-col">
                        <span className="text-slate-900 font-black text-base">{tenant.name}</span>
                        <a
                          href={`${protocol}://${tenantHost(tenant.subdomain)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-emerald-600 font-bold text-xs mt-1 hover:underline inline-flex items-center gap-1"
                          dir="ltr"
                        >
                          <span>{tenantHost(tenant.subdomain)}</span>
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" /></svg>
                        </a>
                      </div>
                    </td>
                    <td className="py-5 px-6">
                      <div className="flex flex-col">
                        <span className="text-slate-800 font-bold text-sm">
                          {teacher ? `${teacher.firstName || ""} ${teacher.lastName || ""}`.trim() || "المعلم" : "غير مسجل"}
                        </span>
                        <span className="text-slate-500 font-medium text-xs mt-0.5" dir="ltr">{teacher?.email || "-"}</span>
                        {teacher?.phone && <span className="text-emerald-600 font-mono text-xs mt-0.5" dir="ltr">📞 {teacher.phone}</span>}
                      </div>
                    </td>
                    <td className="py-5 px-6 text-center text-slate-700 font-bold">
                      {tenant._count?.users || 0}
                    </td>
                    <td className="py-5 px-6 text-center">
                      <select
                        value={tenant.plan || "FREE"}
                        onChange={(e) => updatePlan(tenant.id, e.target.value)}
                        disabled={processingId === tenant.id}
                        className="bg-slate-50 border border-slate-200 text-slate-900 font-black text-xs px-3 py-1.5 rounded-xl focus:outline-none focus:border-emerald-600 cursor-pointer"
                      >
                        <option value="FREE">FREE (1 كورس / 20 طالب)</option>
                        <option value="BASIC">BASIC (5 كورسات / 250 طالب)</option>
                        <option value="PRO">PRO (20 كورس / 2000 طالب)</option>
                        <option value="ENTERPRISE">ENTERPRISE (غير محدود)</option>
                      </select>
                    </td>
                    <td className="py-5 px-6 text-center">
                      {tenant.status === "ACTIVE" ? (
                        <span className="inline-flex items-center gap-2 bg-emerald-50 text-emerald-700 border border-emerald-200 px-4 py-1.5 rounded-full text-xs font-black">
                          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                          نشط
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-2 bg-rose-50 text-rose-700 border border-rose-200 px-4 py-1.5 rounded-full text-xs font-black">
                          <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                          موقوف
                        </span>
                      )}
                    </td>
                    <td className="py-5 px-6 text-end">
                      <div className="flex items-center justify-end gap-2">
                        <button 
                          onClick={() => toggleStatus(tenant.id, tenant.status)}
                          disabled={processingId === tenant.id}
                          className={`px-4 py-2 rounded-xl font-bold transition-all disabled:opacity-50 text-xs shadow-sm border ${
                            tenant.status === "ACTIVE" 
                              ? "bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100" 
                              : "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
                          }`}
                        >
                          {tenant.status === "ACTIVE" ? "إيقاف الأكاديمية" : "تفعيل الأكاديمية"}
                        </button>

                        <button 
                          onClick={() => handleDeleteTenant(tenant.id, tenant.name)}
                          disabled={processingId === tenant.id}
                          className="px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl font-bold transition-all disabled:opacity-50 text-xs shadow-sm"
                        >
                          حذف الأكاديمية 🗑️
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
                  placeholder="مثال: أكاديمية التفوق"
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
                    placeholder="tafawok"
                    required
                    className="w-full bg-transparent border-none text-sm text-slate-900 focus:outline-none font-mono"
	                    dir="ltr"
	                  />
	                  <span className="text-xs text-slate-400 font-mono" dir="ltr">{hostSuffix}</span>
	                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">اسم المعلم *</label>
                <input
                  type="text"
                  value={teacherName}
                  onChange={(e) => setTeacherName(e.target.value)}
                  placeholder="محمد أحمد"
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
                  placeholder="teacher@tafawok.com"
                  required
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
                  dir="ltr"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">كلمة المرور الافتراضية</label>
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
                  className="px-6 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-bold rounded-xl text-sm shadow-md disabled:opacity-50"
                >
                  {creating ? "جاري الإنشاء..." : "إنشاء الأكاديمية فوراً 🚀"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
