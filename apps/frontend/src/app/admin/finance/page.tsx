"use client";

import { useState, useEffect } from "react";
import api from "@/lib/api";

export default function AdminFinancePage() {
  const [metrics, setMetrics] = useState({
    totalRevenue: 0,
    pendingReceiptsCount: 0
  });
  const [activeTab, setActiveTab] = useState<"students" | "academies">("students");
  const [receipts, setReceipts] = useState<any[]>([]);
  const [academiesPayments, setAcademiesPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const storageBaseUrl = process.env.NEXT_PUBLIC_STORAGE_BASE_URL || "http://localhost:4000/uploads";
  const getStorageUrl = (key?: string) => {
    if (!key) return "";
    if (key.startsWith("http://") || key.startsWith("https://")) return key;
    const cleanKey = key.replace(/^\//, "");
    if (cleanKey.startsWith("uploads/")) {
      return `http://localhost:4000/${cleanKey}`;
    }
    const base = storageBaseUrl.replace(/\/$/, "");
    return `${base}/${cleanKey}`;
  };

  const tenantHost = (subdomainStr?: string) => {
    if (!subdomainStr) return "-";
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
      const [metricsRes, receiptsRes, academiesRes] = await Promise.allSettled([
        api.get("/admin/metrics"),
        api.get("/admin/payments"),
        api.get("/admin/subscriptions")
      ]);
      if (metricsRes.status === "fulfilled") setMetrics(metricsRes.value.data.metrics);
      if (receiptsRes.status === "fulfilled") setReceipts(receiptsRes.value.data.receipts || []);
      if (academiesRes.status === "fulfilled") setAcademiesPayments(academiesRes.value.data.subscriptions || []);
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
      <div className="w-16 h-16 border-4 border-primary-500/30 border-t-primary-600 rounded-full animate-spin"></div>
    </div>
  );

  return (
    <div className="space-y-6 pb-16 text-foreground pt-4 animate-in fade-in duration-500">
      {/* Page Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-black text-primary-600 dark:text-primary-400 mb-1">الرئيسية / المالية</p>
          <h1 className="text-2xl font-black tracking-tight">المالية والتحويلات</h1>
          <p className="text-sm text-muted font-medium mt-1">مراجعة إيصالات تحويلات الطلاب واشتراكات الأكاديميات.</p>
        </div>
        <button
          onClick={fetchData}
          className="px-4 py-2.5 bg-surface border border-border-ui hover:bg-surface-hover text-foreground font-bold rounded-xl text-xs transition-all flex items-center gap-2"
          title="تحديث البيانات"
        >
          <svg className="w-4 h-4 text-primary-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
          تحديث
        </button>
      </header>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="relative bg-surface border border-border-ui rounded-2xl overflow-hidden">
          <span className="absolute top-0 inset-x-0 h-0.5 bg-success-500/60"></span>
          <div className="px-5 py-4">
            <p className="text-muted font-bold text-[11px]">إجمالي الإيرادات المقبولة</p>
            <div className="flex items-center justify-between gap-2 mt-2">
              <p className="text-2xl font-black tabular-nums tracking-tight">{(metrics.totalRevenue || 0).toLocaleString()}<span className="text-xs text-muted ms-1">ج.م</span></p>
              <span className="w-9 h-9 rounded-lg bg-success-50 dark:bg-success-500/10 text-success-600 dark:text-success-400 flex items-center justify-center shrink-0">
                <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm.31-8.86c-1.77-.45-2.34-.94-2.34-1.67 0-.84.79-1.43 2.1-1.43 1.38 0 1.9.66 1.94 1.64h1.71c-.05-1.34-.87-2.57-2.49-2.97V5H10.9v1.69c-1.51.32-2.72 1.3-2.72 2.81 0 1.79 1.49 2.69 3.66 3.21 1.95.46 2.34 1.15 2.34 1.87 0 .53-.39 1.64-2.25 1.64-1.74 0-2.1-.96-2.11-1.66H8.1c.04 1.52 1.04 2.73 2.8 3.1V19h2.33v-1.7c1.63-.35 2.78-1.46 2.78-2.96 0-2.32-2.15-2.82-3.7-3.2z" /></svg>
              </span>
            </div>
          </div>
        </div>

        <div className="relative bg-surface border border-border-ui rounded-2xl overflow-hidden">
          <span className="absolute top-0 inset-x-0 h-0.5 bg-warning-500/60"></span>
          <div className="px-5 py-4">
            <p className="text-muted font-bold text-[11px]">إيصالات بانتظار مراجعتك</p>
            <div className="flex items-center justify-between gap-2 mt-2">
              <p className="text-2xl font-black tabular-nums tracking-tight text-warning-600 dark:text-warning-400">
                {metrics.pendingReceiptsCount || 0}
                <span className="text-xs text-muted ms-1">طلب</span>
              </p>
              <span className="w-9 h-9 rounded-lg bg-warning-50 dark:bg-warning-500/10 text-warning-600 dark:text-warning-400 flex items-center justify-center shrink-0">
                <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
              </span>
            </div>
          </div>
        </div>

        <div className="relative bg-surface border border-border-ui rounded-2xl overflow-hidden">
          <span className="absolute top-0 inset-x-0 h-0.5 bg-info-500/60"></span>
          <div className="px-5 py-4">
            <p className="text-muted font-bold text-[11px]">إجمالي عمليات التحويل المسجلة</p>
            <div className="flex items-center justify-between gap-2 mt-2">
              <p className="text-2xl font-black tabular-nums tracking-tight">{receipts.length}<span className="text-xs text-muted ms-1">عملية</span></p>
              <span className="w-9 h-9 rounded-lg bg-info-50 dark:bg-info-500/10 text-info-600 dark:text-info-400 flex items-center justify-center shrink-0">
                <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" /></svg>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 bg-background border border-border-ui rounded-xl p-1 w-fit">
        <button
          onClick={() => setActiveTab("students")}
          className={`px-4 py-2 rounded-lg text-xs font-black transition-all ${
            activeTab === "students"
              ? "bg-primary-600 text-white shadow-sm"
              : "text-muted hover:text-foreground font-bold"
          }`}
        >
          تحويلات الطلاب (الكورسات)
        </button>
        <button
          onClick={() => setActiveTab("academies")}
          className={`px-4 py-2 rounded-lg text-xs font-black transition-all ${
            activeTab === "academies"
              ? "bg-primary-600 text-white shadow-sm"
              : "text-muted hover:text-foreground font-bold"
          }`}
        >
          تحويلات الأكاديميات (الاشتراكات)
        </button>
      </div>

      {/* Table Panel */}
      <section className="bg-surface border border-border-ui rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-border-ui/60 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-black text-foreground">
              {activeTab === "students" ? "سجل تحويلات الطلاب" : "سجل تحويلات الأكاديميات"}
            </h2>
            {activeTab === "students" ? (
              <p className="text-xs text-muted font-medium mt-0.5">للعرض والرصد فقط — المراجعة تتم بواسطة المعلم صاحب الأكاديمية.</p>
            ) : (
              <p className="text-xs text-muted font-medium mt-0.5">اشتراكات الأكاديميات — بحاجة لمراجعتك وموافقتك.</p>
            )}
          </div>
          <span className="px-2.5 py-1 bg-primary-50 dark:bg-primary-500/10 text-primary-700 dark:text-primary-400 border border-primary-200 dark:border-primary-500/30 rounded-full text-[11px] font-black">
            {activeTab === "students" ? receipts.length : academiesPayments.length} سجل
          </span>
        </div>

        <div className="overflow-x-auto">
          {activeTab === "students" ? (
            receipts.length === 0 ? (
              <p className="text-center text-muted font-bold py-12 text-sm">لا توجد عمليات تحويل للطلاب مسجلة حالياً.</p>
            ) : (
              <table className="w-full text-start">
                <thead>
                  <tr className="text-muted text-[11px] font-black border-b border-border-ui/60">
                    <th className="py-3 px-4 text-start">الطالب</th>
                    <th className="py-3 px-4 text-start">الأكاديمية</th>
                    <th className="py-3 px-4 text-start">الدورة والمبلغ</th>
                    <th className="py-3 px-4 text-center">الإيصال</th>
                    <th className="py-3 px-4 text-center">الحالة</th>
                    <th className="py-3 px-4 text-end">الصلاحية</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-ui/40">
                  {receipts.map((r: any) => {
                    const receiptUrl = getStorageUrl(r.receiptImageUrl || r.receiptUrl);
                    return (
                      <tr key={r.id} className="hover:bg-surface-hover/50 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="min-w-0">
                            <p className="text-foreground font-bold text-sm truncate">
                              {r.student ? `${r.student.firstName || ""} ${r.student.lastName || ""}`.trim() : "طالب"}
                            </p>
                            <p className="text-muted font-bold text-[11px] mt-0.5 truncate" dir="ltr">{r.student?.email || "-"}</p>
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="min-w-0">
                            <p className="text-foreground font-bold text-xs truncate">{r.tenant?.name || "أكاديمية"}</p>
                            <p className="text-muted font-bold text-[11px] mt-0.5 truncate" dir="ltr">{tenantHost(r.tenant?.subdomain)}</p>
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="min-w-0">
                            <p className="text-foreground font-bold text-xs truncate">{r.course?.title || "دورة تعليمية"}</p>
                            <p className="text-primary-700 dark:text-primary-400 font-black text-sm mt-0.5">{(r.amount || r.course?.price || 0).toLocaleString()} ج.م</p>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          {receiptUrl ? (
                            <button
                              onClick={() => setSelectedImage(receiptUrl)}
                              className="px-2.5 py-1.5 bg-primary-50 dark:bg-primary-500/10 hover:bg-primary-100 dark:hover:bg-primary-500/20 text-primary-700 dark:text-primary-400 border border-primary-200 dark:border-primary-500/30 rounded-lg text-[11px] font-bold transition-colors inline-flex items-center gap-1.5"
                            >
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                              عرض الإيصال
                            </button>
                          ) : (
                            <span className="text-muted text-[11px] font-bold">بدون صورة</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          {r.status === "APPROVED" && (
                            <span className="inline-flex items-center gap-1.5 bg-success-50 dark:bg-success-500/10 text-success-700 dark:text-success-400 px-2.5 py-1 rounded-full text-[11px] font-bold">
                              مقبول
                            </span>
                          )}
                          {r.status === "PENDING" && (
                            <span className="inline-flex items-center gap-1.5 bg-warning-50 dark:bg-warning-500/10 text-warning-700 dark:text-warning-400 px-2.5 py-1 rounded-full text-[11px] font-bold">
                              <span className="w-1.5 h-1.5 rounded-full bg-warning-500 animate-pulse"></span>
                              معلق
                            </span>
                          )}
                          {r.status === "REJECTED" && (
                            <span className="inline-flex items-center gap-1.5 bg-danger-50 dark:bg-danger-500/10 text-danger-700 dark:text-danger-500 px-2.5 py-1 rounded-full text-[11px] font-bold">
                              مرفوض
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-end">
                          <span className="px-2.5 py-1 bg-surface-hover text-muted border border-border-ui rounded-full text-[11px] font-bold inline-flex items-center gap-1">
                            عرض ورصد (خاص بالمعلم)
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )
          ) : (
            academiesPayments.length === 0 ? (
              <p className="text-center text-muted font-bold py-12 text-sm">لا توجد اشتراكات أكاديميات مسجلة حالياً.</p>
            ) : (
              <table className="w-full text-start">
                <thead>
                  <tr className="text-muted text-[11px] font-black border-b border-border-ui/60">
                    <th className="py-3 px-4 text-start">الأكاديمية</th>
                    <th className="py-3 px-4 text-start">الباقة</th>
                    <th className="py-3 px-4 text-start">المبلغ والطريقة</th>
                    <th className="py-3 px-4 text-start">رقم المحول</th>
                    <th className="py-3 px-4 text-start">تاريخ التحويل</th>
                    <th className="py-3 px-4 text-center">الإيصال</th>
                    <th className="py-3 px-4 text-center">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-ui/40">
                  {academiesPayments.map((s: any) => {
                    const receiptUrl = getStorageUrl(s.receiptImageUrl);
                    return (
                      <tr key={s.id} className="hover:bg-surface-hover/50 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="min-w-0">
                            <p className="text-foreground font-bold text-sm truncate">{s.subscription?.tenant?.name || "أكاديمية"}</p>
                            <p className="text-muted font-bold text-[11px] mt-0.5 truncate" dir="ltr">{tenantHost(s.subscription?.tenant?.subdomain)}</p>
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="px-2.5 py-1 bg-primary-50 dark:bg-primary-500/10 text-primary-700 dark:text-primary-400 border border-primary-200 dark:border-primary-500/30 rounded-full text-[11px] font-black">
                            {s.requestedPlan}
                          </span>
                          <p className="text-[10px] font-bold text-muted mt-1">{s.billingCycle === "YEARLY" ? "سنوي" : "شهري"}</p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="text-primary-700 dark:text-primary-400 font-black text-sm">{s.amount.toLocaleString()} ج.م</p>
                          <p className="text-muted font-bold text-[11px] mt-0.5">{s.paymentMethod === "INSTAPAY" ? "إنستا باي" : "فودافون كاش"}</p>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="text-sm font-bold text-foreground" dir="ltr">{s.senderPhone}</span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="text-sm font-bold text-muted" dir="ltr">{new Date(s.createdAt).toLocaleDateString('ar-EG')}</span>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          {receiptUrl ? (
                            <button
                              onClick={() => setSelectedImage(receiptUrl)}
                              className="px-2.5 py-1.5 bg-primary-50 dark:bg-primary-500/10 hover:bg-primary-100 dark:hover:bg-primary-500/20 text-primary-700 dark:text-primary-400 border border-primary-200 dark:border-primary-500/30 rounded-lg text-[11px] font-bold transition-colors inline-flex items-center gap-1.5"
                            >
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                              عرض الصورة
                            </button>
                          ) : (
                            <span className="text-muted text-[11px] font-bold">بدون صورة</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          {s.status === "APPROVED" && (
                            <span className="inline-flex items-center gap-1.5 bg-success-50 dark:bg-success-500/10 text-success-700 dark:text-success-400 px-2.5 py-1 rounded-full text-[11px] font-bold">
                              مقبول
                            </span>
                          )}
                          {s.status === "PENDING" && (
                            <span className="inline-flex items-center gap-1.5 bg-warning-50 dark:bg-warning-500/10 text-warning-700 dark:text-warning-400 px-2.5 py-1 rounded-full text-[11px] font-bold">
                              <span className="w-1.5 h-1.5 rounded-full bg-warning-500 animate-pulse"></span>
                              معلق
                            </span>
                          )}
                          {s.status === "REJECTED" && (
                            <span className="inline-flex items-center gap-1.5 bg-danger-50 dark:bg-danger-500/10 text-danger-700 dark:text-danger-500 px-2.5 py-1 rounded-full text-[11px] font-bold">
                              مرفوض
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )
          )}
        </div>
      </section>

      {/* Image Preview Modal */}
      {selectedImage && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-6" onClick={() => setSelectedImage(null)}>
          <div className="relative max-w-3xl w-full bg-surface border border-border-ui rounded-2xl p-4 overflow-hidden shadow-2xl space-y-4 text-foreground" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center px-4 pt-2 border-b border-border-ui/50 pb-3">
              <h3 className="text-base font-black text-foreground">معاينة إيصال التحويل البنكي</h3>
              <button onClick={() => setSelectedImage(null)} className="w-9 h-9 flex items-center justify-center text-muted hover:text-foreground bg-surface hover:bg-surface-hover rounded-full transition-all shadow-sm">
                ✕
              </button>
            </div>
            <div className="max-h-[75vh] overflow-y-auto flex items-center justify-center rounded-xl bg-background border border-border-ui p-2">
              <img src={selectedImage} alt="إيصال الدفع" className="max-w-full h-auto rounded-xl object-contain shadow-sm" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
