"use client";

import { useState, useEffect } from "react";
import api from "@/lib/api";

export default function SuperAdminPage() {
  const [metrics, setMetrics] = useState({
    totalTenants: 0,
    activeTenants: 0,
    totalStudents: 0,
    totalRevenue: 0
  });
  const [tenants, setTenants] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [metricsRes, tenantsRes] = await Promise.all([
        api.get("/admin/metrics"),
        api.get("/admin/tenants")
      ]);
      setMetrics(metricsRes.data.metrics);
      setTenants(tenantsRes.data.tenants);
    } catch (error) {
      console.error("Failed to fetch admin data", error);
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

  if (loading) return (
    <div className="flex h-96 items-center justify-center">
      <div className="w-16 h-16 border-4 border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin"></div>
    </div>
  );

  return (
    <div className="space-y-12 pb-24">
      <header>
        <h1 className="text-4xl font-black text-white tracking-tight">إحصائيات النظام الشاملة 🌍</h1>
        <p className="text-lg text-slate-400 font-medium mt-2">نظرة عامة على أداء المنصة (SaaS) وجميع الأكاديميات المسجلة.</p>
      </header>

      {/* Global Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        <div className="bg-slate-900/60 backdrop-blur-xl rounded-[2rem] p-8 border border-white/10 shadow-lg relative overflow-hidden group">
          <div className="absolute top-0 end-0 p-8 text-emerald-500/20 group-hover:text-emerald-500/40 transition-colors">
             <svg className="w-20 h-20" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm.31-8.86c-1.77-.45-2.34-.94-2.34-1.67 0-.84.79-1.43 2.1-1.43 1.38 0 1.9.66 1.94 1.64h1.71c-.05-1.34-.87-2.57-2.49-2.97V5H10.9v1.69c-1.51.32-2.72 1.3-2.72 2.81 0 1.79 1.49 2.69 3.66 3.21 1.95.46 2.34 1.15 2.34 1.87 0 .53-.39 1.64-2.25 1.64-1.74 0-2.1-.96-2.11-1.66H8.1c.04 1.52 1.04 2.73 2.8 3.1V19h2.33v-1.7c1.63-.35 2.78-1.46 2.78-2.96 0-2.32-2.15-2.82-3.7-3.2z"></path></svg>
          </div>
          <p className="text-slate-400 font-bold text-sm relative z-10">إجمالي الإيرادات (المكتملة)</p>
          <p className="text-4xl font-black text-white mt-3 tracking-tight relative z-10">{metrics.totalRevenue.toLocaleString()} <span className="text-xl text-slate-500">رس</span></p>
        </div>

        <div className="bg-slate-900/60 backdrop-blur-xl rounded-[2rem] p-8 border border-white/10 shadow-lg relative overflow-hidden group">
          <div className="absolute top-0 end-0 p-8 text-blue-500/20 group-hover:text-blue-500/40 transition-colors">
            <svg className="w-20 h-20" fill="currentColor" viewBox="0 0 24 24"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"></path></svg>
          </div>
          <p className="text-slate-400 font-bold text-sm relative z-10">إجمالي الطلاب المسجلين</p>
          <p className="text-4xl font-black text-white mt-3 tracking-tight relative z-10">{metrics.totalStudents.toLocaleString()}</p>
        </div>

        <div className="bg-slate-900/60 backdrop-blur-xl rounded-[2rem] p-8 border border-white/10 shadow-lg relative overflow-hidden group">
          <div className="absolute top-0 end-0 p-8 text-indigo-500/20 group-hover:text-indigo-500/40 transition-colors">
            <svg className="w-20 h-20" fill="currentColor" viewBox="0 0 24 24"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-9 14l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"></path></svg>
          </div>
          <p className="text-slate-400 font-bold text-sm relative z-10">الأكاديميات النشطة</p>
          <p className="text-4xl font-black text-white mt-3 tracking-tight relative z-10">{metrics.activeTenants}</p>
        </div>

        <div className="bg-slate-900/60 backdrop-blur-xl rounded-[2rem] p-8 border border-white/10 shadow-lg relative overflow-hidden group">
          <div className="absolute top-0 end-0 p-8 text-purple-500/20 group-hover:text-purple-500/40 transition-colors">
            <svg className="w-20 h-20" fill="currentColor" viewBox="0 0 24 24"><path d="M4 6h16v2H4zm0 5h16v2H4zm0 5h16v2H4z"></path></svg>
          </div>
          <p className="text-slate-400 font-bold text-sm relative z-10">إجمالي الأكاديميات</p>
          <p className="text-4xl font-black text-white mt-3 tracking-tight relative z-10">{metrics.totalTenants}</p>
        </div>
      </div>

      {/* Tenant Management Table */}
      <div className="bg-slate-900/60 backdrop-blur-2xl rounded-[2.5rem] p-8 md:p-12 border border-white/10 shadow-xl overflow-hidden">
        <div className="flex justify-between items-center mb-10">
          <h2 className="text-2xl font-black text-white">إدارة الأكاديميات (Tenants)</h2>
          <button className="px-6 py-2.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-xl font-bold hover:bg-emerald-500/20 transition-colors">
            + إضافة أكاديمية جديدة
          </button>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-slate-400 text-sm">
                <th className="py-4 px-6 font-bold text-start">الأكاديمية (Subdomain)</th>
                <th className="py-4 px-6 font-bold text-center">الحالة</th>
                <th className="py-4 px-6 font-bold text-start">تاريخ التسجيل</th>
                <th className="py-4 px-6 font-bold text-end">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {tenants.map(tenant => (
                <tr key={tenant.id} className="hover:bg-white/5 transition-colors group">
                  <td className="py-5 px-6">
                    <div className="flex flex-col">
                      <span className="text-white font-black">{tenant.name}</span>
                      <span className="text-indigo-400 font-bold text-xs mt-1" dir="ltr">{tenant.subdomain}.riwaq.com</span>
                    </div>
                  </td>
                  <td className="py-5 px-6 text-center">
                    {tenant.status === "ACTIVE" ? (
                      <span className="inline-flex items-center gap-2 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-4 py-1.5 rounded-full text-xs font-black">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                        نشط
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-2 bg-rose-500/10 text-rose-400 border border-rose-500/20 px-4 py-1.5 rounded-full text-xs font-black">
                        <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                        موقوف
                      </span>
                    )}
                  </td>
                  <td className="py-5 px-6 text-slate-400 font-medium">
                    {new Date(tenant.createdAt).toLocaleDateString("ar-EG")}
                  </td>
                  <td className="py-5 px-6 text-end">
                    <button 
                      onClick={() => toggleStatus(tenant.id, tenant.status)}
                      disabled={processingId === tenant.id}
                      className={`px-5 py-2 rounded-xl font-bold transition-all disabled:opacity-50 text-sm ${
                        tenant.status === "ACTIVE" 
                          ? "bg-rose-500/10 text-rose-400 hover:bg-rose-500/20" 
                          : "bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20"
                      }`}
                    >
                      {processingId === tenant.id ? "جاري التحديث..." : tenant.status === "ACTIVE" ? "إيقاف الأكاديمية" : "تفعيل الأكاديمية"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {tenants.length === 0 && (
            <p className="text-center text-slate-500 font-bold py-10">لا توجد أكاديميات مسجلة حالياً.</p>
          )}
        </div>
      </div>
    </div>
  );
}
