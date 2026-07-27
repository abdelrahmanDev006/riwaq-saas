"use client";

import { useState, useEffect } from "react";
import api from "@/lib/api";

export default function AdminFinancePage() {
  const [metrics, setMetrics] = useState({
    totalRevenue: 0,
    pendingReceiptsCount: 0
  });
  const [receipts, setReceipts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost";
  const isLocalHost = rootDomain.includes("localhost");
  const hostSuffix = isLocalHost ? ".localhost:3000" : `.${rootDomain}`;
  const storageBaseUrl = process.env.NEXT_PUBLIC_STORAGE_BASE_URL || "";
  const tenantHost = (tenantSubdomain?: string) => tenantSubdomain ? `${tenantSubdomain}${hostSuffix}` : "-";
  const getStorageUrl = (key?: string) => {
    if (!key) return "";
    if (key.startsWith("http://") || key.startsWith("https://")) return key;
    if (!storageBaseUrl) return "";
    return `${storageBaseUrl.replace(/\/$/, "")}/${key}`;
  };

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [metricsRes, receiptsRes] = await Promise.all([
        api.get("/admin/metrics"),
        api.get("/admin/payments")
      ]);
      setMetrics(metricsRes.data.metrics);
      setReceipts(receiptsRes.data.receipts || []);
    } catch (error) {
      console.error("Failed to fetch finance data", error);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (id: string, newStatus: "APPROVED" | "REJECTED") => {
    setProcessingId(id);
    try {
      await api.post(`/admin/payments/${id}/status`, { status: newStatus });
      setReceipts(prev => prev.map(r => r.id === id ? { ...r, status: newStatus } : r));
      // Refresh metrics after approval
      const res = await api.get("/admin/metrics");
      setMetrics(res.data.metrics);
    } catch (error: any) {
      alert(error.response?.data?.error || "فشل تحديث حالة التحويل");
    } finally {
      setProcessingId(null);
    }
  };

  if (loading) return (
    <div className="flex h-96 items-center justify-center">
      <div className="w-16 h-16 border-4 border-emerald-500/30 border-t-emerald-600 rounded-full animate-spin"></div>
    </div>
  );

  return (
    <div className="space-y-8 pb-24 text-slate-800">
      <header>
        <h1 className="text-4xl font-black text-slate-900 tracking-tight">المالية والتحويلات البنكية 💰</h1>
        <p className="text-base text-slate-600 font-medium mt-2">إدارة المراجعات والإيصالات المالية لجميع الدورات والطلاب عبر كافة الأكاديميات.</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-[2rem] p-8 border border-slate-200/80 shadow-sm relative overflow-hidden group">
          <div className="absolute top-0 end-0 p-8 text-emerald-500/10 group-hover:text-emerald-500/20 transition-colors">
             <svg className="w-20 h-20" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm.31-8.86c-1.77-.45-2.34-.94-2.34-1.67 0-.84.79-1.43 2.1-1.43 1.38 0 1.9.66 1.94 1.64h1.71c-.05-1.34-.87-2.57-2.49-2.97V5H10.9v1.69c-1.51.32-2.72 1.3-2.72 2.81 0 1.79 1.49 2.69 3.66 3.21 1.95.46 2.34 1.15 2.34 1.87 0 .53-.39 1.64-2.25 1.64-1.74 0-2.1-.96-2.11-1.66H8.1c.04 1.52 1.04 2.73 2.8 3.1V19h2.33v-1.7c1.63-.35 2.78-1.46 2.78-2.96 0-2.32-2.15-2.82-3.7-3.2z"></path></svg>
          </div>
          <p className="text-slate-500 font-bold text-sm relative z-10">إجمالي الإيرادات المقبولة</p>
          <p className="text-4xl font-black text-slate-900 mt-3 tracking-tight relative z-10">{(metrics.totalRevenue || 0).toLocaleString()} <span className="text-xl text-slate-500">ج.م</span></p>
        </div>

        <div className="bg-white rounded-[2rem] p-8 border border-slate-200/80 shadow-sm relative overflow-hidden group">
          <div className="absolute top-0 end-0 p-8 text-amber-500/10 group-hover:text-amber-500/20 transition-colors">
            <svg className="w-20 h-20" fill="currentColor" viewBox="0 0 24 24"><path d="M19 14V6c0-1.1-.9-2-2-2H3c-1.1 0-2 .9-2 2v8c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zm-2 0H3V6h14v8zm-7-7c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3zm13 0v11c0 1.1-.9 2-2 2H4v-2h17V7h2z"></path></svg>
          </div>
          <p className="text-slate-500 font-bold text-sm relative z-10">إيصالات التحويل المعلقة للمراجعة</p>
          <p className="text-4xl font-black text-amber-600 mt-3 tracking-tight relative z-10">{metrics.pendingReceiptsCount || 0} <span className="text-xl text-slate-500">طلب</span></p>
        </div>

        <div className="bg-white rounded-[2rem] p-8 border border-slate-200/80 shadow-sm relative overflow-hidden group">
          <div className="absolute top-0 end-0 p-8 text-blue-500/10 group-hover:text-blue-500/20 transition-colors">
            <svg className="w-20 h-20" fill="currentColor" viewBox="0 0 24 24"><path d="M4 6h16v2H4zm0 5h16v2H4zm0 5h16v2H4z"></path></svg>
          </div>
          <p className="text-slate-500 font-bold text-sm relative z-10">إجمالي عمليات التحويل المسجلة</p>
          <p className="text-4xl font-black text-slate-900 mt-3 tracking-tight relative z-10">{receipts.length} <span className="text-xl text-slate-500">عملية</span></p>
        </div>
      </div>

      <div className="bg-white rounded-[2.5rem] p-8 md:p-12 border border-slate-200/80 shadow-sm overflow-hidden">
        <h2 className="text-2xl font-black text-slate-900 mb-8">سجل التحويلات المالية والإيصالات</h2>

        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 text-sm">
                <th className="py-4 px-6 font-bold text-start">الطالب / البيانات</th>
                <th className="py-4 px-6 font-bold text-start">الأكاديمية والسرعة</th>
                <th className="py-4 px-6 font-bold text-start">الدورة والمبلغ</th>
                <th className="py-4 px-6 font-bold text-center">إيصال التحويل</th>
                <th className="py-4 px-6 font-bold text-center">الحالة</th>
                <th className="py-4 px-6 font-bold text-end">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {receipts.map((r: any) => {
                const receiptUrl = getStorageUrl(r.receiptImageUrl || r.receiptUrl);
                return (
                <tr key={r.id} className="hover:bg-slate-50 transition-colors">
                  <td className="py-5 px-6">
                    <div className="flex flex-col">
                      <span className="text-slate-900 font-black text-sm">
                        {r.student ? `${r.student.firstName || ""} ${r.student.lastName || ""}`.trim() : "طالب"}
                      </span>
                      <span className="text-slate-500 font-medium text-xs mt-0.5" dir="ltr">{r.student?.email || "-"}</span>
                      {r.student?.phone && <span className="text-emerald-600 font-mono text-xs mt-0.5" dir="ltr">{r.student.phone}</span>}
                    </div>
                  </td>
                  <td className="py-5 px-6">
                    <div className="flex flex-col">
                      <span className="text-slate-800 font-bold text-sm">{r.tenant?.name || "أكاديمية"}</span>
                      <span className="text-slate-500 font-bold text-xs" dir="ltr">{tenantHost(r.tenant?.subdomain)}</span>
                    </div>
                  </td>
                  <td className="py-5 px-6">
                    <div className="flex flex-col">
                      <span className="text-slate-800 font-bold text-sm">{r.course?.title || "دورة تعليمية"}</span>
                      <span className="text-emerald-700 font-black text-sm mt-0.5">
                        {(r.amount || r.course?.price || 0).toLocaleString()} ج.م
                      </span>
                    </div>
                  </td>
                  <td className="py-5 px-6 text-center">
                    {receiptUrl ? (
	                      <button
	                        onClick={() => setSelectedImage(receiptUrl)}
                        className="px-3.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-xl font-bold text-xs transition-colors inline-flex items-center gap-1.5"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                        <span>عرض الصورة</span>
                      </button>
                    ) : (
                      <span className="text-slate-400 text-xs">بدون صورة</span>
                    )}
                  </td>
                  <td className="py-5 px-6 text-center">
                    {r.status === "APPROVED" && (
                      <span className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1 rounded-full text-xs font-bold">
                        مقبول ✓
                      </span>
                    )}
                    {r.status === "PENDING" && (
                      <span className="inline-flex items-center gap-1.5 bg-amber-50 text-amber-700 border border-amber-200 px-3 py-1 rounded-full text-xs font-bold animate-pulse">
                        معلق ⏳
                      </span>
                    )}
                    {r.status === "REJECTED" && (
                      <span className="inline-flex items-center gap-1.5 bg-rose-50 text-rose-700 border border-rose-200 px-3 py-1 rounded-full text-xs font-bold">
                        مرفوض ✕
                      </span>
                    )}
                  </td>
                  <td className="py-5 px-6 text-end">
                    <div className="flex items-center justify-end gap-2">
                      {r.status !== "APPROVED" && (
                        <button
                          onClick={() => handleUpdateStatus(r.id, "APPROVED")}
                          disabled={processingId === r.id}
                          className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs transition-all disabled:opacity-50 shadow-sm"
                        >
                          قبول
                        </button>
                      )}
                      {r.status !== "REJECTED" && (
                        <button
                          onClick={() => handleUpdateStatus(r.id, "REJECTED")}
                          disabled={processingId === r.id}
                          className="px-3.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl font-bold text-xs transition-colors disabled:opacity-50 shadow-sm"
                        >
                          رفض
                        </button>
                      )}
                    </div>
                  </td>
	                </tr>
                );
              })}
            </tbody>
          </table>
          {receipts.length === 0 && (
            <p className="text-center text-slate-500 font-bold py-12">لا توجد عمليات تحويل مسجلة حالياً.</p>
          )}
        </div>
      </div>

      {/* Image Preview Modal */}
      {selectedImage && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-md flex items-center justify-center p-6" onClick={() => setSelectedImage(null)}>
          <div className="relative max-w-3xl w-full bg-white border border-slate-200 rounded-3xl p-4 overflow-hidden shadow-2xl space-y-4 text-slate-800" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center px-4 pt-2 border-b border-slate-100 pb-3">
              <h3 className="text-lg font-black text-slate-900">معاينة إيصال التحويل البنكي 📑</h3>
              <button onClick={() => setSelectedImage(null)} className="text-slate-400 hover:text-slate-700 p-2 text-xl font-bold">
                ✕
              </button>
            </div>
            <div className="max-h-[75vh] overflow-y-auto flex items-center justify-center rounded-2xl bg-slate-50 border border-slate-200 p-2">
              <img src={selectedImage} alt="إيصال الدفع" className="max-w-full h-auto rounded-xl object-contain shadow-sm" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
