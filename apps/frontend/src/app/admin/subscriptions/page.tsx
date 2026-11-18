"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import api from "@/lib/api";
import { resolveStorageUrl } from "@/lib/storage";
import { getTenantHost } from "@/lib/tenantUrl";
import {
  CreditCard,
  Clock,
  CheckCircle2,
  XCircle,
  Eye,
  Check,
  X,
  AlertCircle,
  Phone,
  Calendar,
  Building2,
  ExternalLink,
} from "lucide-react";

const PLANS = {
  FREE: { name: "تجربة مجانية" },
  BASIC: { name: "الباقة الأساسية" },
  PRO: { name: "الباقة الاحترافية PRO" },
  ULTRA: { name: "باقة ULTRA" },
};

export default function AdminSubscriptionsPage() {
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [rejectModalId, setRejectModalId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");

  const getStorageUrl = (key?: string) => resolveStorageUrl(key) || "";

  const tenantHost = (subdomainStr?: string) => {
    if (!subdomainStr) return "-";
    return getTenantHost(subdomainStr);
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
      setSubscriptions((prev) => prev.filter((s) => s.id !== id));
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
      setSubscriptions((prev) => prev.filter((s) => s.id !== rejectModalId));
      setRejectModalId(null);
      setRejectionReason("");
      alert("تم رفض الاشتراك");
    } catch (error: any) {
      alert(error.response?.data?.error || "فشل رفض الاشتراك");
    } finally {
      setProcessingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="w-12 h-12 rounded-2xl border-2 border-primary-500/20 border-t-primary-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-7 pb-16 text-foreground animate-in fade-in duration-300" dir="rtl">
      {/* Page Header */}
      <div className="relative overflow-hidden rounded-3xl bg-surface border border-border-ui/80 p-6 md:p-8 shadow-sm">
        <div className="absolute top-0 end-0 w-80 h-80 bg-gradient-to-br from-primary-500/10 via-amber-500/5 to-transparent rounded-full blur-3xl -z-10 pointer-events-none" />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-black text-primary-600 dark:text-primary-400 bg-primary-500/10 px-2.5 py-0.5 rounded-lg border border-primary-500/20">
                SUBSCRIPTIONS
              </span>
              <span className="text-xs text-muted font-bold">بوابة مدفوعات المعلمين والاشتراكات</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-black tracking-tight text-foreground">
              مراجعة اشتراكات وترقيات الأكاديميات
            </h1>
            <p className="text-xs md:text-sm text-muted font-medium">
              فحص إيصالات التحويل البنكي أو المحافظ الإلكترونية، وقبول أو رفض طلبات الترقية بنقرة واحدة.
            </p>
          </div>

          <div className="flex items-center gap-2 px-4 py-2 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 text-xs font-black self-start sm:self-center">
            <Clock className="w-4 h-4 animate-pulse" />
            <span>{subscriptions.length} طلب بانتظار الاعتماد</span>
          </div>
        </div>
      </div>

      {/* Pending Requests Queue */}
      <section className="bg-surface border border-border-ui/80 rounded-3xl overflow-hidden shadow-sm">
        <div className="p-5 border-b border-border-ui/70 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-black text-foreground">طلبات الترقية المعلقة</h2>
            <span className="px-2.5 py-0.5 bg-amber-500/10 text-amber-600 border border-amber-500/20 rounded-full text-xs font-black font-mono">
              {subscriptions.length}
            </span>
          </div>
          <p className="text-xs text-muted font-medium">مراجعة الإيصال وقبول أو رفض الطلب</p>
        </div>

        <div className="overflow-x-auto">
          {subscriptions.length === 0 ? (
            <div className="py-20 text-center space-y-3">
              <div className="w-14 h-14 rounded-3xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h3 className="text-base font-black text-foreground">لا توجد طلبات اشتراك معلقة</h3>
              <p className="text-xs text-muted font-medium">تم فحص ومراجعة كافة طلبات الترقية بنجاح.</p>
            </div>
          ) : (
            <table className="w-full text-start min-w-[800px]">
              <thead>
                <tr className="text-muted text-[11px] font-black border-b border-border-ui/70 bg-surface-hover/30">
                  <th className="py-3.5 px-5 text-start">الأكاديمية</th>
                  <th className="py-3.5 px-5 text-start">الباقة المطلوبة</th>
                  <th className="py-3.5 px-5 text-start">المبلغ والدفع</th>
                  <th className="py-3.5 px-5 text-start">رقم المحول</th>
                  <th className="py-3.5 px-5 text-start">التاريخ</th>
                  <th className="py-3.5 px-5 text-center">الإيصال</th>
                  <th className="py-3.5 px-5 text-end">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-ui/50 text-xs font-medium">
                {subscriptions.map((s: any) => {
                  const receiptUrl = getStorageUrl(s.receiptImageUrl);
                  return (
                    <tr key={s.id} className="hover:bg-surface-hover/40 transition-colors">
                      <td className="py-4 px-5">
                        <div className="min-w-0">
                          <p className="text-foreground font-black text-sm truncate">
                            {s.subscription?.tenant?.name || "أكاديمية"}
                          </p>
                          <p className="text-muted font-mono text-[11px] mt-0.5 truncate" dir="ltr">
                            {tenantHost(s.subscription?.tenant?.subdomain)}
                          </p>
                        </div>
                      </td>

                      <td className="py-4 px-5">
                        <span className="px-2.5 py-1 bg-primary-500/10 text-primary-600 border border-primary-500/20 rounded-full text-[11px] font-black">
                          {PLANS[s.requestedPlan as keyof typeof PLANS]?.name || s.requestedPlan}
                        </span>
                        <p className="text-[10px] font-bold text-muted mt-1">
                          {s.billingCycle === "YEARLY" ? "اشتراك سنوي" : "اشتراك شهري"}
                        </p>
                      </td>

                      <td className="py-4 px-5">
                        <p className="text-primary-600 dark:text-primary-400 font-mono font-black text-sm">
                          {s.amount.toLocaleString()} ج.م
                        </p>
                        <p className="text-muted font-bold text-[10px] mt-0.5">
                          {s.paymentMethod === "INSTAPAY" ? "إنستا باي" : "محفظة إلكترونية"}
                        </p>
                      </td>

                      <td className="py-4 px-5">
                        <span className="font-mono font-bold text-foreground" dir="ltr">
                          {s.senderPhone}
                        </span>
                      </td>

                      <td className="py-4 px-5">
                        <span className="font-mono text-muted text-[11px]">
                          {new Date(s.createdAt).toLocaleDateString("ar-EG", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </span>
                      </td>

                      <td className="py-4 px-5 text-center">
                        {receiptUrl ? (
                          <button
                            onClick={() => setSelectedImage(receiptUrl)}
                            className="px-3 py-1.5 bg-surface-hover hover:bg-primary-500/10 text-primary-600 border border-border-ui rounded-xl text-xs font-black transition-all inline-flex items-center gap-1.5 active:scale-95"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>معاينة الإيصال</span>
                          </button>
                        ) : (
                          <span className="text-muted text-[11px] font-bold">بدون صورة</span>
                        )}
                      </td>

                      <td className="py-4 px-5 text-end">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleApprove(s.id)}
                            disabled={processingId === s.id}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black transition-all shadow-md shadow-emerald-600/20 active:scale-95 disabled:opacity-50 flex items-center gap-1"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>قبول</span>
                          </button>
                          <button
                            onClick={() => setRejectModalId(s.id)}
                            disabled={processingId === s.id}
                            className="px-3 py-1.5 bg-rose-500/10 hover:bg-rose-500 hover:text-white text-rose-600 border border-rose-500/20 rounded-xl text-xs font-black transition-all active:scale-95 disabled:opacity-50 flex items-center gap-1"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>رفض</span>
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
      {rejectModalId &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-[99999] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 animate-in fade-in">
            <div className="bg-surface border border-border-ui rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-5 text-foreground relative overflow-hidden">
              <div className="flex items-center justify-between border-b border-border-ui/70 pb-4">
                <div className="flex items-center gap-2 text-rose-600">
                  <AlertCircle className="w-5 h-5" />
                  <h3 className="text-base font-black text-foreground">رفض طلب الاشتراك</h3>
                </div>
                <button
                  onClick={() => setRejectModalId(null)}
                  className="w-8 h-8 flex items-center justify-center text-muted hover:text-foreground bg-surface-hover rounded-full transition-all"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs font-bold text-muted">يرجى كتابة سبب الرفض ليظهر للأكاديمية وتعديل البيانات:</p>

              <form onSubmit={handleReject} className="space-y-4">
                <textarea
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="مثال: صورة الإيصال غير واضحة، أو رقم التحويل غير مطابق..."
                  className="w-full text-xs py-3 px-4 rounded-2xl bg-surface-hover/60 border border-border-ui focus:border-rose-500 focus:bg-surface focus:outline-none transition-all font-medium resize-none leading-relaxed"
                  rows={3}
                  required
                />

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setRejectModalId(null)}
                    className="px-5 py-2.5 text-xs font-bold text-muted hover:bg-surface-hover rounded-2xl transition-colors"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={processingId === rejectModalId}
                    className="px-6 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-2xl text-xs font-black transition-all shadow-md shadow-rose-600/25 active:scale-95 disabled:opacity-50"
                  >
                    {processingId === rejectModalId ? "جاري الرفض..." : "تأكيد الرفض"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Image Preview Modal */}
      {selectedImage &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[99999] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 animate-in fade-in"
            onClick={() => setSelectedImage(null)}
          >
            <div
              className="relative max-w-3xl w-full bg-surface border border-border-ui rounded-3xl p-5 overflow-hidden shadow-2xl flex flex-col max-h-[90vh] text-foreground"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-center pb-4 border-b border-border-ui/70 shrink-0">
                <div className="flex items-center gap-2 font-black text-sm text-foreground">
                  <CreditCard className="w-4 h-4 text-primary-600" />
                  <span>معاينة إيصال التحويل المالي</span>
                </div>
                <button
                  onClick={() => setSelectedImage(null)}
                  className="w-8 h-8 flex items-center justify-center text-muted hover:text-foreground bg-surface-hover rounded-full transition-all"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto flex items-center justify-center rounded-2xl bg-background/50 border border-border-ui mt-4 p-3 min-h-[300px]">
                <img
                  src={selectedImage}
                  alt="إيصال الدفع"
                  className="max-w-full max-h-[65vh] object-contain rounded-xl shadow-sm"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = "/placeholder-receipt.png";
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
