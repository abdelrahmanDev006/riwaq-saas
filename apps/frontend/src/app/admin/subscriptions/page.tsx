"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import api from "@/lib/api";
import { resolveStorageUrl } from "@/lib/storage";
import { getTenantHost } from "@/lib/tenantUrl";
import { PageHeader } from "@/components/ui/PageHeader";
import { DataTableShell } from "@/components/ui/DataTableShell";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import {
  CreditCard,
  CheckCircle2,
  Eye,
  Check,
  X,
  AlertCircle,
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
      <PageHeader
        title="مراجعة اشتراكات وترقيات الأكاديميات"
        description="فحص إيصالات التحويل البنكي أو المحافظ الإلكترونية، وقبول أو رفض طلبات الترقية بنقرة واحدة."
        actions={
          <Badge variant={subscriptions.length > 0 ? "warning" : "default"} dot={subscriptions.length > 0}>
            {subscriptions.length} طلب بانتظار الاعتماد
          </Badge>
        }
      />

      {/* Pending Requests Queue */}
      <section className="bg-surface border border-border-ui/80 rounded-2xl overflow-hidden shadow-xs">
        <div className="p-5 border-b border-border-ui/70 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-black text-foreground">طلبات الترقية المعلقة</h2>
            <Badge variant="warning">{subscriptions.length}</Badge>
          </div>
          <p className="text-xs text-muted font-medium">مراجعة الإيصال وقبول أو رفض الطلب</p>
        </div>

        <DataTableShell label="طلبات الترقية المعلقة" minWidth="min-w-[800px]">
          {subscriptions.length === 0 ? (
            <div className="py-20 text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center mx-auto">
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
                        <Badge variant="primary">
                          {PLANS[s.requestedPlan as keyof typeof PLANS]?.name || s.requestedPlan}
                        </Badge>
                        <p className="text-[10px] font-bold text-muted mt-1">
                          {s.billingCycle === "YEARLY" ? "اشتراك سنوي" : "اشتراك شهري"}
                        </p>
                      </td>

                      <td className="py-4 px-5">
                        <p className="text-primary-600 dark:text-primary-400 font-mono font-black text-sm">
                          {s.amount.toLocaleString()} ج.م
                        </p>
                        <p className="text-muted font-bold text-[10px] mt-0.5">
                          {s.paymentMethod === "INSTAPAY" ? "إنستا باي" : "فودافون كاش"}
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
                          <Button
                            onClick={() => handleApprove(s.id)}
                            disabled={processingId === s.id}
                            size="sm"
                            className="bg-emerald-600 hover:bg-emerald-700 text-white"
                          >
                            <Check className="w-3.5 h-3.5 ms-1" />
                            <span>قبول</span>
                          </Button>
                          <Button
                            onClick={() => setRejectModalId(s.id)}
                            disabled={processingId === s.id}
                            variant="danger"
                            size="sm"
                          >
                            <X className="w-3.5 h-3.5 ms-1" />
                            <span>رفض</span>
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </DataTableShell>
      </section>

      {/* Reject Modal */}
      {rejectModalId && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 animate-in fade-in">
          <div className="bg-surface border border-border-ui rounded-2xl p-6 max-w-md w-full shadow-xl space-y-5 text-foreground relative overflow-hidden">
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
                className="w-full text-xs py-3 px-4 rounded-xl bg-surface-hover/60 border border-border-ui focus:border-rose-500 focus:bg-surface focus:outline-none transition-all font-medium resize-none leading-relaxed"
                rows={3}
                required
              />

              <div className="flex items-center justify-end gap-3 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setRejectModalId(null)}
                >
                  إلغاء
                </Button>
                <Button
                  type="submit"
                  variant="danger"
                  size="sm"
                  disabled={processingId === rejectModalId}
                >
                  {processingId === rejectModalId ? "جاري الرفض..." : "تأكيد الرفض"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Image Preview Modal */}
      {selectedImage &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 animate-in fade-in"
            onClick={() => setSelectedImage(null)}
          >
            <div
              className="relative max-w-3xl w-full bg-surface border border-border-ui rounded-2xl p-5 overflow-hidden shadow-xl flex flex-col max-h-[90vh] text-foreground"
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
              <div className="flex-1 overflow-y-auto flex items-center justify-center rounded-xl bg-background/50 border border-border-ui mt-4 p-3 min-h-[300px]">
                <img
                  src={selectedImage}
                  alt="إيصال الدفع"
                  className="max-w-full max-h-[65vh] object-contain rounded-lg shadow-sm"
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
