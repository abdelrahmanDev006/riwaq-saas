"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import api from "@/lib/api";

const PLANS = {
  FREE: { name: "تجربة مجانية 🎁" },
  BASIC: { name: "الباقة الأساسية ⚡" },
  PRO: { name: "الباقة الاحترافية PRO 💎" },
  ENTERPRISE: { name: "الباقة الشاملة 👑" }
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
    <div className="space-y-6 pb-16 text-foreground pt-4 animate-in fade-in duration-500" dir="rtl">
      {/* Page Header */}
      <header>
        <p className="text-[11px] font-black text-primary-600 dark:text-primary-400 mb-1">الرئيسية / الاشتراكات</p>
        <h1 className="text-2xl font-black tracking-tight">اشتراكات المنصة</h1>
        <p className="text-sm text-muted font-medium mt-1">إدارة طلبات الترقية واشتراكات المعلمين والأكاديميات.</p>
      </header>

      {/* Pending Requests Panel */}
      <section className="bg-surface border border-border-ui rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-border-ui/60 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-black text-foreground">طلبات الترقية المعلقة</h2>
            <span className="px-2 py-0.5 bg-warning-50 dark:bg-warning-500/10 text-warning-700 dark:text-warning-400 border border-warning-200 dark:border-warning-500/30 rounded-full text-[11px] font-black">
              {subscriptions.length}
            </span>
          </div>
          <p className="text-xs text-muted font-medium">مراجعة الإيصال وقبول أو رفض الطلب ⏳</p>
        </div>

        <div className="overflow-x-auto">
          {subscriptions.length === 0 ? (
            <p className="text-center text-muted font-bold py-14 text-sm">لا توجد طلبات اشتراك معلقة حالياً ✅</p>
          ) : (
            <table className="w-full text-start">
              <thead>
                <tr className="text-muted text-[11px] font-black border-b border-border-ui/60">
                  <th className="py-3 px-4 text-start">الأكاديمية</th>
                  <th className="py-3 px-4 text-start">الباقة المطلوبة</th>
                  <th className="py-3 px-4 text-start">المبلغ والدفع</th>
                  <th className="py-3 px-4 text-start">رقم المحول منه</th>
                  <th className="py-3 px-4 text-start">التاريخ</th>
                  <th className="py-3 px-4 text-center">الإيصال</th>
                  <th className="py-3 px-4 text-end">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-ui/40">
                {subscriptions.map((s: any) => {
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
                          {PLANS[s.requestedPlan as keyof typeof PLANS]?.name || s.requestedPlan}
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
                      <td className="py-3.5 px-4 text-end">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleApprove(s.id)}
                            disabled={processingId === s.id}
                            className="px-3 py-2 bg-success-600 hover:bg-success-700 text-white rounded-lg text-[11px] font-bold transition-all shadow-sm disabled:opacity-50"
                          >
                            قبول
                          </button>
                          <button
                            onClick={() => setRejectModalId(s.id)}
                            disabled={processingId === s.id}
                            className="px-3 py-2 bg-danger-50 hover:bg-danger-100 text-danger-700 dark:text-danger-400 border border-danger-200 dark:border-danger-500/30 rounded-lg text-[11px] font-bold transition-colors disabled:opacity-50"
                          >
                            رفض
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Reject Modal */}
      {rejectModalId && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-4 sm:p-6">
          <div className="bg-surface border border-border-ui rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-5 text-foreground">
            <div className="flex items-center justify-between border-b border-border-ui/50 pb-4">
              <h3 className="text-lg font-black text-foreground">رفض الاشتراك</h3>
              <button onClick={() => setRejectModalId(null)} className="w-9 h-9 flex items-center justify-center text-muted hover:text-foreground bg-surface hover:bg-surface-hover rounded-full transition-all shadow-sm">
                ✕
              </button>
            </div>
            <p className="text-sm font-bold text-muted">يرجى كتابة سبب الرفض ليظهر للأكاديمية:</p>
            <form onSubmit={handleReject} className="space-y-4">
              <textarea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="مثال: صورة الإيصال غير واضحة أو المبلغ غير مطابق"
                className="w-full bg-background border border-border-ui rounded-xl p-4 text-sm font-bold text-foreground focus:outline-none focus:border-danger-500"
                rows={3}
                required
              />
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setRejectModalId(null)}
                  className="px-5 py-3 text-sm font-bold text-muted hover:bg-surface-hover rounded-xl transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={processingId === rejectModalId}
                  className="px-5 py-3 bg-danger-600 hover:bg-danger-700 text-white rounded-xl text-sm font-black transition-all shadow-sm disabled:opacity-50"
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
        <div className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-md flex items-center justify-center p-6" onClick={() => setSelectedImage(null)}>
          <div className="relative max-w-3xl w-full bg-surface border border-border-ui rounded-2xl p-4 overflow-hidden shadow-2xl flex flex-col max-h-screen text-foreground" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center px-4 pt-2 border-b border-border-ui/50 pb-3 shrink-0">
              <h3 className="text-base font-black text-foreground">معاينة إيصال التحويل البنكي</h3>
              <button onClick={() => setSelectedImage(null)} className="w-9 h-9 flex items-center justify-center text-muted hover:text-foreground bg-surface hover:bg-surface-hover rounded-full transition-all shadow-sm">
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-y-auto flex items-center justify-center rounded-xl bg-background border border-border-ui mt-4 p-2 min-h-[300px]">
              <img
                src={selectedImage}
                alt="إيصال الدفع"
                className="max-w-full max-h-[70vh] object-contain shadow-sm rounded-xl"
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
