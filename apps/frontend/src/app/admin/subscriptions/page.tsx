"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import api from "@/lib/api";

const PLANS = {
  FREE: { name: "الباقة المجانية 🌱" },
  BASIC: { name: "باقة أساسية ⚡" },
  PRO: { name: "باقة PRO 💎" },
  ENTERPRISE: { name: "باقة ذهبية 👑" }
};

export default function AdminSubscriptionsPage() {
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [rejectModalId, setRejectModalId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");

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
      const res = await api.get("/admin/subscriptions?status=PENDING");
      setSubscriptions(res.data.subscriptions || []);
    } catch (error) {
      console.error("Failed to fetch subscriptions data", error);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (id: string) => {
    setProcessingId(id);
    try {
      await api.post(`/admin/subscriptions/${id}/approve`);
      setSubscriptions(prev => prev.filter(s => s.id !== id));
      alert("تم قبول الاشتراك وتفعيل الباقة بنجاح");
    } catch (error: any) {
      alert(error.response?.data?.error || "فشل قبول الاشتراك");
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectModalId) return;

    if (!rejectionReason.trim()) {
      alert("يرجى إدخال سبب الرفض");
      return;
    }

    setProcessingId(rejectModalId);
    try {
      await api.post(`/admin/subscriptions/${rejectModalId}/reject`, { reason: rejectionReason });
      setSubscriptions(prev => prev.filter(s => s.id !== rejectModalId));
      setRejectModalId(null);
      setRejectionReason("");
      alert("تم رفض الاشتراك");
    } catch (error: any) {
      alert(error.response?.data?.error || "فشل رفض الاشتراك");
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
    <div className="space-y-8 pb-24 text-foreground" dir="rtl">
      <header>
        <h1 className="text-4xl font-black text-foreground tracking-tight">اشتراكات المنصة 👑</h1>
        <p className="text-base text-muted font-medium mt-2">إدارة طلبات الترقية واشتراكات المعلمين والأكاديميات.</p>
      </header>

      <div className="bg-surface glass-panel rounded-[2.5rem] p-8 md:p-12 border border-border-ui shadow-sm overflow-hidden">
        <h2 className="text-2xl font-black text-foreground mb-8">طلبات الترقية المعلقة</h2>

        <div className="overflow-x-auto">
          <table className="w-full text-start border-separate border-spacing-y-3">
            <thead>
              <tr className="text-muted text-sm px-4">
                <th className="py-4 px-6 font-bold text-start">الأكاديمية</th>
                <th className="py-4 px-6 font-bold text-start">الباقة المطلوبة</th>
                <th className="py-4 px-6 font-bold text-start">المبلغ و وسيلة الدفع</th>
                <th className="py-4 px-6 font-bold text-start">رقم المحول منه</th>
                <th className="py-4 px-6 font-bold text-start">التاريخ</th>
                <th className="py-4 px-6 font-bold text-center">إيصال التحويل</th>
                <th className="py-4 px-6 font-bold text-end">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {subscriptions.map((s: any) => {
                const receiptUrl = getStorageUrl(s.receiptImageUrl);
                return (
                <tr key={s.id} className="bg-surface glass-panel hover:-translate-y-1 hover:shadow-lg transition-all duration-300 rounded-2xl group">
                  <td className="py-5 px-6">
                    <div className="flex flex-col">
                      <span className="text-foreground font-bold text-sm">{s.subscription?.tenant?.name || "أكاديمية"}</span>
                      <span className="text-muted font-bold text-xs" dir="ltr">{tenantHost(s.subscription?.tenant?.subdomain)}</span>
                    </div>
                  </td>
                  <td className="py-5 px-6">
                    <span className="text-primary-700 font-black text-sm">
                      {PLANS[s.requestedPlan as keyof typeof PLANS]?.name || s.requestedPlan}
                    </span>
                    <p className="text-[10px] font-bold text-muted mt-0.5">{s.billingCycle === "YEARLY" ? "سنوي" : "شهري"}</p>
                  </td>
                  <td className="py-5 px-6">
                    <div className="flex flex-col">
                      <span className="text-primary-700 font-black text-sm mt-0.5">
                        {s.amount.toLocaleString()} ج.م
                      </span>
                      <span className="text-muted font-bold text-xs">
                        {s.paymentMethod === "INSTAPAY" ? "إنستا باي" : "فودافون كاش"}
                      </span>
                    </div>
                  </td>
                  <td className="py-5 px-6 text-sm font-bold text-foreground" dir="ltr">
                    {s.senderPhone}
                  </td>
                  <td className="py-5 px-6 text-sm font-bold text-muted" dir="ltr">
                    {new Date(s.createdAt).toLocaleDateString('ar-EG')}
                  </td>
                  <td className="py-5 px-6 text-center">
                    {receiptUrl ? (
                      <button
                        onClick={() => setSelectedImage(receiptUrl)}
                        className="px-3.5 py-1.5 bg-primary-50 hover:bg-primary-100 text-primary-700 border border-primary-200 rounded-2xl font-bold text-xs transition-colors inline-flex items-center gap-1.5"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                        <span>عرض الصورة</span>
                      </button>
                    ) : (
                      <span className="text-muted text-xs">بدون صورة</span>
                    )}
                  </td>
                  <td className="py-5 px-6 text-end">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => handleApprove(s.id)}
                        disabled={processingId === s.id}
                        className="px-3.5 py-1.5 bg-primary-600 hover:bg-primary-700 text-white rounded-2xl font-bold text-xs transition-all disabled:opacity-50 shadow-sm"
                      >
                        قبول ✅
                      </button>
                      <button
                        onClick={() => setRejectModalId(s.id)}
                        disabled={processingId === s.id}
                        className="px-3.5 py-1.5 bg-danger-50 hover:bg-danger-100 text-danger-700 border border-danger-200 rounded-2xl font-bold text-xs transition-colors disabled:opacity-50 shadow-sm"
                      >
                        رفض ❌
                      </button>
                    </div>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
          {subscriptions.length === 0 && (
            <p className="text-center text-muted font-bold py-12">لا توجد طلبات اشتراك معلقة حالياً.</p>
          )}
        </div>
      </div>

      {/* Reject Modal */}
      {rejectModalId && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-md flex items-center justify-center p-6">
          <div className="bg-surface glass-panel border border-border-ui rounded-[2.5rem] p-8 max-w-md w-full shadow-2xl space-y-6 text-foreground">
            <h3 className="text-2xl font-black text-foreground">رفض الاشتراك</h3>
            <p className="text-sm font-bold text-muted">يرجى كتابة سبب الرفض ليظهر للأكاديمية:</p>
            <form onSubmit={handleReject} className="space-y-4">
              <textarea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="مثال: صورة الإيصال غير واضحة أو المبلغ غير مطابق"
                className="w-full bg-background border border-border-ui rounded-2xl p-4 text-sm font-bold text-foreground focus:outline-none focus:border-danger-600"
                rows={3}
                required
              />
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setRejectModalId(null)}
                  className="px-6 py-3 bg-surface-hover text-foreground rounded-2xl font-bold text-sm hover:bg-surface-hover transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={processingId === rejectModalId}
                  className="px-6 py-3 bg-danger-600 text-white rounded-2xl font-bold text-sm hover:bg-danger-700 shadow-md transition-all disabled:opacity-50"
                >
                  {processingId === rejectModalId ? "جاري الرفض..." : "تأكيد الرفض"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Image Preview Modal */}
      {selectedImage && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-6" onClick={() => setSelectedImage(null)}>
          <div className="relative max-w-3xl w-full bg-surface glass-panel border border-border-ui rounded-3xl p-4 overflow-hidden shadow-2xl flex flex-col max-h-screen text-foreground" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center px-4 pt-2 border-b border-border-ui pb-3 shrink-0">
              <h3 className="text-lg font-black text-foreground">معاينة إيصال التحويل البنكي 📑</h3>
              <button onClick={() => setSelectedImage(null)} className="text-muted hover:text-foreground p-2 text-xl font-bold rounded-full hover:bg-surface-hover transition-colors">
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-y-auto flex items-center justify-center rounded-2xl bg-background border border-border-ui mt-4 p-2 min-h-[300px]">
              <img 
                src={selectedImage} 
                alt="إيصال الدفع" 
                className="max-w-full max-h-[70vh] object-contain shadow-sm rounded-2xl"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = "/placeholder-receipt.png"; 
                  // If the image fails to load, maybe the backend static serving isn't working or CORS.
                  console.error("Failed to load image:", selectedImage);
                }}
              />
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
