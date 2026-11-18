"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { createPortal } from "react-dom";
import api from "@/lib/api";
import { resolveStorageUrl } from "@/lib/storage";
import { getTenantHost } from "@/lib/tenantUrl";
import PaginationBar from "@/components/PaginationBar";
import {
  CreditCard,
  Clock,
  CheckCircle2,
  XCircle,
  Eye,
  Check,
  X,
  AlertCircle,
  ExternalLink,
  Search,
  RotateCw,
  ZoomIn,
  ZoomOut,
  RefreshCw,
  Download,
  Copy,
  CheckCheck,
  TrendingUp,
} from "lucide-react";

type SubscriptionStatus = "PENDING" | "APPROVED" | "REJECTED" | "";

const PLANS: Record<string, { name: string; color: string; bg: string; border: string }> = {
  FREE: { name: "تجربة مجانية", color: "text-muted", bg: "bg-surface-hover", border: "border-border-ui" },
  BASIC: { name: "الباقة الأساسية", color: "text-blue-600 dark:text-blue-400", bg: "bg-blue-500/10", border: "border-blue-500/20" },
  PRO: { name: "الباقة الاحترافية PRO", color: "text-primary-600 dark:text-primary-400", bg: "bg-primary-500/10", border: "border-primary-500/20" },
  ULTRA: { name: "باقة ULTRA", color: "text-amber-600 dark:text-amber-400", bg: "bg-amber-500/10", border: "border-amber-500/20" },
};

const QUICK_REJECTION_REASONS = [
  "صورة الإيصال غير واضحة أو مقطوعة",
  "المبلغ المحول غير مطابق لسعر الباقة",
  "رقم محفظة التحويل غير مسجل أو غير مطابق",
  "التحويل لم يصل إلى الحساب البنكي / المحفظة بعد",
];

export default function AdminSubscriptionsPage() {
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statusTab, setStatusTab] = useState<SubscriptionStatus>("PENDING");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  // Pagination
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ page: 1, limit: 20, total: 0 });

  // Processing & Modals
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [rejectModalItem, setRejectModalItem] = useState<any | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");

  // Enhanced Image Preview Modal
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [imageRotation, setImageRotation] = useState(0);
  const [imageZoom, setImageZoom] = useState(1);

  // Toast / Feedback State
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Auto dismiss toast
  useEffect(() => {
    if (!feedback) return;
    const t = setTimeout(() => setFeedback(null), 5000);
    return () => clearTimeout(t);
  }, [feedback]);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  const getStorageUrl = (key?: string) => resolveStorageUrl(key) || "";

  const tenantHost = (subdomainStr?: string) => {
    if (!subdomainStr) return "-";
    return getTenantHost(subdomainStr);
  };

  const copyToClipboard = (text: string, id: string) => {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  // Fetch Subscriptions
  const fetchData = useCallback(
    async (isQuiet = false) => {
      if (!isQuiet) setLoading(true);
      else setRefreshing(true);

      try {
        const params: Record<string, string | number> = {
          page,
          limit: 20,
        };
        if (statusTab) params.status = statusTab;
        if (debouncedSearch) params.q = debouncedSearch;

        const res = await api.get("/admin/subscriptions", { params });
        setSubscriptions(res.data.subscriptions || []);
        if (res.data.meta) {
          setMeta({
            page: res.data.meta.page || 1,
            limit: res.data.meta.limit || 20,
            total: res.data.meta.total || 0,
          });
        }
      } catch (error: any) {
        setFeedback({
          type: "error",
          message: error.response?.data?.error || "تعذّر جلب بيانات الاشتراكات.",
        });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [page, statusTab, debouncedSearch]
  );

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Quick stats computed from current list or meta
  const stats = useMemo(() => {
    const pending = subscriptions.filter((s) => s.status === "PENDING").length;
    const approved = subscriptions.filter((s) => s.status === "APPROVED").length;
    const totalRev = subscriptions
      .filter((s) => s.status === "APPROVED")
      .reduce((sum, s) => sum + (Number(s.amount) || 0), 0);

    return { pending, approved, totalRev };
  }, [subscriptions]);

  // Approve Subscription
  const handleApprove = async (id: string, academyName: string, planName: string) => {
    setProcessingId(id);
    try {
      await api.post(`/admin/subscriptions/${id}/approve`);
      setFeedback({
        type: "success",
        message: `تم قبول وتفعيل ${planName} لأكاديمية «${academyName}» بنجاح! ✨`,
      });
      fetchData(true);
    } catch (error: any) {
      setFeedback({
        type: "error",
        message: error.response?.data?.error || "فشل قبول الاشتراك. يرجى المحاولة ثانية.",
      });
    } finally {
      setProcessingId(null);
    }
  };

  // Reject Subscription
  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectModalItem) return;

    if (!rejectionReason.trim()) {
      setFeedback({ type: "error", message: "يرجى كتابة أو اختيار سبب الرفض." });
      return;
    }

    setProcessingId(rejectModalItem.id);
    try {
      await api.post(`/admin/subscriptions/${rejectModalItem.id}/reject`, { reason: rejectionReason.trim() });
      setFeedback({
        type: "success",
        message: `تم رفض طلب الاشتراك لأكاديمية «${rejectModalItem.subscription?.tenant?.name || "الأكاديمية"}».`,
      });
      setRejectModalItem(null);
      setRejectionReason("");
      fetchData(true);
    } catch (error: any) {
      setFeedback({
        type: "error",
        message: error.response?.data?.error || "فشل رفض الاشتراك.",
      });
    } finally {
      setProcessingId(null);
    }
  };

  // CSV Export
  const handleExportCsv = () => {
    if (subscriptions.length === 0) return;
    const headers = ["الأكاديمية", "الدومين", "الباقة المطلوبة", "المبلغ (ج.م)", "طريقة الدفع", "رقم المحول", "الحالة", "التاريخ"];
    const rows = subscriptions.map((s) => [
      `"${s.subscription?.tenant?.name || ""}"`,
      `"${s.subscription?.tenant?.subdomain || ""}"`,
      `"${s.requestedPlan || ""}"`,
      s.amount || 0,
      s.paymentMethod || "",
      `"${s.senderPhone || ""}"`,
      s.status || "",
      new Date(s.createdAt).toISOString(),
    ]);

    const csvContent = "\uFEFF" + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `subscriptions_${statusTab || "all"}_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Close image modal & reset transforms
  const closeImageModal = () => {
    setSelectedImage(null);
    setImageRotation(0);
    setImageZoom(1);
  };

  return (
    <div className="space-y-6 pb-16 text-foreground animate-in fade-in duration-300" dir="rtl">
      {/* Toast Feedback Notification */}
      {feedback && (
        <div
          className={`fixed bottom-6 start-6 z-[99999] max-w-md p-4 rounded-2xl border shadow-xl flex items-center justify-between gap-3 text-xs font-bold transition-all animate-in slide-in-from-bottom-5 ${
            feedback.type === "success"
              ? "bg-emerald-50 dark:bg-emerald-950/80 border-emerald-500/30 text-emerald-800 dark:text-emerald-300"
              : "bg-rose-50 dark:bg-rose-950/80 border-rose-500/30 text-rose-800 dark:text-rose-300"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {feedback.type === "success" ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
            )}
            <p className="leading-relaxed">{feedback.message}</p>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-muted hover:text-foreground transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header Banner */}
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
              فحص إيصالات التحويل البنكي أو المحافظ الإلكترونية، واعتماد أو رفض الترقية مع حفظ كامل السجل المحاسبي.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-center">
            <button
              type="button"
              disabled={refreshing || loading}
              onClick={() => fetchData(true)}
              className="px-3.5 py-2 rounded-xl border border-border-ui bg-surface hover:bg-surface-hover text-xs font-bold transition-all flex items-center gap-1.5 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin text-primary-600" : ""}`} />
              <span className="hidden sm:inline">تحديث القائمة</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={subscriptions.length === 0}
              className="px-3.5 py-2 rounded-xl border border-border-ui bg-surface hover:bg-surface-hover text-xs font-bold transition-all flex items-center gap-1.5 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-muted" />
              <span className="hidden sm:inline">تصدير CSV</span>
            </button>
          </div>
        </div>
      </div>

      {/* Top 3 Quick KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="p-4 rounded-2xl border border-border-ui bg-surface shadow-2xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted">طلبات بانتظار المراجعة</span>
            <div className="w-7 h-7 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <p className="text-2xl font-black text-foreground font-mono">
              {statusTab === "PENDING" ? meta.total : stats.pending}
            </p>
            <span className="text-[11px] text-amber-600 dark:text-amber-400 font-bold">تحتاج إجراء</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl border border-border-ui bg-surface shadow-2xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted">الاشتراكات المعتمدة</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <p className="text-2xl font-black text-foreground font-mono">
              {statusTab === "APPROVED" ? meta.total : stats.approved}
            </p>
            <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold">باقات مفعلة</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl border border-border-ui bg-surface shadow-2xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted">إجمالي المبالغ في الصفحة</span>
            <div className="w-7 h-7 rounded-lg bg-primary-500/10 text-primary-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <p className="text-2xl font-black text-foreground font-mono">
              {stats.totalRev.toLocaleString("ar-EG")} <span className="text-xs font-sans text-muted">ج.م</span>
            </p>
          </div>
        </div>
      </div>

      {/* Tabs & Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-surface p-3.5 rounded-2xl border border-border-ui shadow-2xs">
        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1 bg-surface-hover/50 p-1 rounded-xl border border-border-ui/60 text-xs">
          {[
            { id: "PENDING", label: "بانتظار المراجعة", count: statusTab === "PENDING" ? meta.total : null },
            { id: "APPROVED", label: "الاشتراكات المعتمدة", count: statusTab === "APPROVED" ? meta.total : null },
            { id: "REJECTED", label: "الطلبات المرفوضة", count: statusTab === "REJECTED" ? meta.total : null },
            { id: "", label: "كافة السجلات", count: statusTab === "" ? meta.total : null },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setStatusTab(tab.id as SubscriptionStatus);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                statusTab === tab.id
                  ? "bg-primary-600 text-white shadow-2xs"
                  : "text-muted hover:text-foreground hover:bg-surface-hover"
              }`}
            >
              <span>{tab.label}</span>
              {tab.count !== null && (
                <span
                  className={`text-[10px] font-mono font-black px-1.5 py-0.2 rounded-full ${
                    statusTab === tab.id ? "bg-white/20 text-white" : "bg-border-ui/60 text-muted"
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative min-w-[240px] flex-1 sm:flex-initial">
          <Search className="w-3.5 h-3.5 absolute start-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث باسم الأكاديمية أو رقم المحول..."
            className="w-full h-9 ps-8 pe-3 rounded-xl bg-surface-hover/40 border border-border-ui text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary-500 placeholder:text-muted/70"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute end-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-foreground"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Main Table Section */}
      <section className="bg-surface border border-border-ui/80 rounded-3xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          {loading ? (
            <div className="py-24 text-center space-y-3">
              <div className="w-10 h-10 rounded-2xl border-2 border-primary-500/20 border-t-primary-600 animate-spin mx-auto" />
              <p className="text-xs text-muted font-bold">جاري تحميل سجلات الاشتراكات...</p>
            </div>
          ) : subscriptions.length === 0 ? (
            <div className="py-20 text-center space-y-3">
              <div className="w-14 h-14 rounded-3xl bg-surface-hover text-muted flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h3 className="text-base font-black text-foreground">
                {statusTab === "PENDING"
                  ? "لا توجد طلبات اشتراك بانتظار المراجعة"
                  : "لا توجد سجلات مطابقة للفلتر المختار"}
              </h3>
              <p className="text-xs text-muted font-medium">
                {statusTab === "PENDING"
                  ? "تم فحص واعتماد كافة طلبات الترقية بنجاح."
                  : "جرب تغيير التبويب أو تعديل كلمة البحث."}
              </p>
            </div>
          ) : (
            <table className="w-full text-start min-w-[850px]">
              <thead>
                <tr className="text-muted text-[11px] font-black border-b border-border-ui/70 bg-surface-hover/30">
                  <th className="py-3.5 px-5 text-start">الأكاديمية</th>
                  <th className="py-3.5 px-5 text-start">الباقة والدورة</th>
                  <th className="py-3.5 px-5 text-start">المبلغ وطريقة التحويل</th>
                  <th className="py-3.5 px-5 text-start">رقم المحول</th>
                  <th className="py-3.5 px-5 text-start">التاريخ والحالة</th>
                  <th className="py-3.5 px-5 text-center">الإيصال</th>
                  <th className="py-3.5 px-5 text-end">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-ui/50 text-xs font-medium">
                {subscriptions.map((s: any) => {
                  const receiptUrl = getStorageUrl(s.receiptImageUrl);
                  const planInfo = PLANS[s.requestedPlan as keyof typeof PLANS] || {
                    name: s.requestedPlan,
                    color: "text-foreground",
                    bg: "bg-surface-hover",
                    border: "border-border-ui",
                  };
                  const isPending = s.status === "PENDING";
                  const isApproved = s.status === "APPROVED";
                  const isRejected = s.status === "REJECTED";

                  return (
                    <tr key={s.id} className="hover:bg-surface-hover/40 transition-colors">
                      {/* Academy Info */}
                      <td className="py-4 px-5">
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-foreground font-black text-sm truncate">
                            {s.subscription?.tenant?.name || "أكاديمية غير معروفة"}
                          </p>
                          <a
                            href={`https://${s.subscription?.tenant?.subdomain}.riwaq-academy.org`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-muted hover:text-primary-600 font-mono text-[11px] inline-flex items-center gap-1 transition-colors"
                            dir="ltr"
                          >
                            <span>{tenantHost(s.subscription?.tenant?.subdomain)}</span>
                            <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                          </a>
                        </div>
                      </td>

                      {/* Requested Plan */}
                      <td className="py-4 px-5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-black border ${planInfo.bg} ${planInfo.color} ${planInfo.border}`}
                        >
                          {planInfo.name}
                        </span>
                        <p className="text-[10px] font-bold text-muted mt-1">
                          {s.billingCycle === "YEARLY" ? "اشتراك سنوي" : "اشتراك شهري"}
                        </p>
                      </td>

                      {/* Amount & Method */}
                      <td className="py-4 px-5">
                        <p className="text-foreground font-mono font-black text-sm">
                          {Number(s.amount).toLocaleString("ar-EG")} <span className="text-[11px] font-sans text-muted">ج.م</span>
                        </p>
                        <p className="text-muted font-bold text-[10px] mt-0.5">
                          {s.paymentMethod === "INSTAPAY" ? "إنستا باي" : "محفظة إلكترونية"}
                        </p>
                      </td>

                      {/* Sender Phone with Click-to-Copy */}
                      <td className="py-4 px-5">
                        <button
                          type="button"
                          onClick={() => copyToClipboard(s.senderPhone, s.id)}
                          title="انقر لنسخ الرقم"
                          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-surface-hover/60 hover:bg-surface-hover border border-border-ui text-foreground font-mono text-xs transition-colors"
                          dir="ltr"
                        >
                          {copiedId === s.id ? (
                            <CheckCheck className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3 text-muted" />
                          )}
                          <span>{s.senderPhone}</span>
                        </button>
                      </td>

                      {/* Date & Status */}
                      <td className="py-4 px-5">
                        <div className="space-y-1">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black ${
                              isApproved
                                ? "bg-emerald-500/10 text-emerald-600"
                                : isPending
                                ? "bg-amber-500/10 text-amber-600"
                                : "bg-rose-500/10 text-rose-600"
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isApproved ? "bg-emerald-500" : isPending ? "bg-amber-500 animate-pulse" : "bg-rose-500"
                              }`}
                            />
                            <span>{isApproved ? "معتمد" : isPending ? "قيد المراجعة" : "مرفوض"}</span>
                          </span>
                          <p className="font-mono text-muted text-[11px]">
                            {new Date(s.createdAt).toLocaleDateString("ar-EG", {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}
                          </p>
                          {isRejected && s.rejectionReason && (
                            <p className="text-[10px] text-rose-600 line-clamp-1" title={s.rejectionReason}>
                              السبب: {s.rejectionReason}
                            </p>
                          )}
                        </div>
                      </td>

                      {/* Receipt Preview Button */}
                      <td className="py-4 px-5 text-center">
                        {receiptUrl ? (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedImage(receiptUrl);
                              setImageRotation(0);
                              setImageZoom(1);
                            }}
                            className="px-3 py-1.5 bg-surface-hover hover:bg-primary-500/10 text-primary-600 border border-border-ui rounded-xl text-xs font-black transition-all inline-flex items-center gap-1.5 active:scale-95 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>معاينة</span>
                          </button>
                        ) : (
                          <span className="text-muted text-[11px] font-bold">بدون إيصال</span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-4 px-5 text-end">
                        {isPending ? (
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                handleApprove(
                                  s.id,
                                  s.subscription?.tenant?.name || "الأكاديمية",
                                  planInfo.name
                                )
                              }
                              disabled={processingId === s.id}
                              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black transition-all shadow-xs active:scale-95 disabled:opacity-50 flex items-center gap-1 cursor-pointer"
                            >
                              {processingId === s.id ? (
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Check className="w-3.5 h-3.5" />
                              )}
                              <span>قبول وتفعيل</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRejectModalItem(s);
                                setRejectionReason("");
                              }}
                              disabled={processingId === s.id}
                              className="px-3 py-1.5 bg-rose-500/10 hover:bg-rose-500 hover:text-white text-rose-600 border border-rose-500/20 rounded-xl text-xs font-black transition-all active:scale-95 disabled:opacity-50 flex items-center gap-1 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                              <span>رفض</span>
                            </button>
                          </div>
                        ) : isApproved ? (
                          <span className="inline-flex items-center gap-1 text-emerald-600 text-xs font-bold">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>مفعل بالفعل</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-muted text-xs font-bold">
                            <XCircle className="w-4 h-4 text-rose-500" />
                            <span>تم رفضه</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination Bar */}
        {!loading && meta.total > meta.limit && (
          <div className="p-4 border-t border-border-ui/60 bg-surface/50">
            <PaginationBar meta={meta} onPageChange={(p) => setPage(p)} />
          </div>
        )}
      </section>

      {/* Modern Reject Modal with Quick Reasons */}
      {rejectModalItem &&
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
                  type="button"
                  onClick={() => setRejectModalItem(null)}
                  className="w-8 h-8 flex items-center justify-center text-muted hover:text-foreground bg-surface-hover rounded-full transition-all cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="text-xs space-y-1">
                <p className="font-black text-foreground">
                  طلب أكاديمية: {rejectModalItem.subscription?.tenant?.name || "أكاديمية"}
                </p>
                <p className="text-muted">
                  الباقة: {rejectModalItem.requestedPlan} · المبلغ: {rejectModalItem.amount} ج.م
                </p>
              </div>

              {/* Quick Reason Suggestions */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold text-muted">أسباب شائعة (انقر للاختيار):</span>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_REJECTION_REASONS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRejectionReason(r)}
                      className={`text-[11px] px-2.5 py-1 rounded-lg border transition-all text-start cursor-pointer ${
                        rejectionReason === r
                          ? "bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-300 font-bold"
                          : "bg-surface-hover border-border-ui text-muted hover:text-foreground"
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={handleReject} className="space-y-4">
                <div className="space-y-1">
                  <label htmlFor="rejection-reason" className="block text-xs font-bold text-muted">
                    سبب الرفض (يظهر لصاحب الأكاديمية):
                  </label>
                  <textarea
                    id="rejection-reason"
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="اكتب سبب الرفض هنا ليتمكن المعلم من تصحيح التحويل..."
                    className="w-full text-xs py-3 px-4 rounded-2xl bg-surface-hover/60 border border-border-ui focus:border-rose-500 focus:bg-surface focus:outline-none transition-all font-medium resize-none leading-relaxed"
                    rows={3}
                    required
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setRejectModalItem(null)}
                    className="px-5 py-2.5 text-xs font-bold text-muted hover:bg-surface-hover rounded-2xl transition-colors cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={processingId === rejectModalItem.id || !rejectionReason.trim()}
                    className="px-6 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-2xl text-xs font-black transition-all shadow-md shadow-rose-600/25 active:scale-95 disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                  >
                    {processingId === rejectModalItem.id ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>جاري الرفض...</span>
                      </>
                    ) : (
                      <span>تأكيد الرفض</span>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Advanced Image Preview Modal with Rotate, Zoom & Download */}
      {selectedImage &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[99999] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 animate-in fade-in"
            onClick={closeImageModal}
          >
            <div
              className="relative max-w-4xl w-full bg-surface border border-border-ui rounded-3xl p-5 overflow-hidden shadow-2xl flex flex-col max-h-[92vh] text-foreground"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header with Tools */}
              <div className="flex flex-wrap justify-between items-center pb-3 border-b border-border-ui/70 gap-3 shrink-0">
                <div className="flex items-center gap-2 font-black text-sm text-foreground">
                  <CreditCard className="w-4 h-4 text-primary-600" />
                  <span>معاينة إيصال التحويل المالي</span>
                </div>

                {/* Image Toolbar */}
                <div className="flex items-center gap-2">
                  {/* Rotate 90 deg */}
                  <button
                    type="button"
                    onClick={() => setImageRotation((r) => (r + 90) % 360)}
                    title="تدوير الصورة 90 درجة"
                    className="p-1.5 rounded-lg bg-surface-hover hover:bg-primary-500/10 text-muted hover:text-primary-600 border border-border-ui transition-colors cursor-pointer"
                  >
                    <RotateCw className="w-4 h-4" />
                  </button>

                  {/* Zoom In */}
                  <button
                    type="button"
                    onClick={() => setImageZoom((z) => Math.min(2.5, z + 0.25))}
                    title="تكبير"
                    className="p-1.5 rounded-lg bg-surface-hover hover:bg-primary-500/10 text-muted hover:text-primary-600 border border-border-ui transition-colors cursor-pointer"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>

                  {/* Zoom Out */}
                  <button
                    type="button"
                    onClick={() => setImageZoom((z) => Math.max(0.5, z - 0.25))}
                    title="تصغير"
                    className="p-1.5 rounded-lg bg-surface-hover hover:bg-primary-500/10 text-muted hover:text-primary-600 border border-border-ui transition-colors cursor-pointer"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>

                  {/* Download Image */}
                  <a
                    href={selectedImage}
                    target="_blank"
                    rel="noreferrer"
                    download="receipt_image"
                    title="تحميل الإيصال بالجودة الكاملة"
                    className="p-1.5 rounded-lg bg-surface-hover hover:bg-primary-500/10 text-muted hover:text-primary-600 border border-border-ui transition-colors inline-flex items-center"
                  >
                    <Download className="w-4 h-4" />
                  </a>

                  {/* Close */}
                  <button
                    type="button"
                    onClick={closeImageModal}
                    className="w-8 h-8 flex items-center justify-center text-muted hover:text-foreground bg-surface-hover rounded-full transition-all cursor-pointer ms-1"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Viewport */}
              <div className="flex-1 overflow-auto flex items-center justify-center rounded-2xl bg-black/40 border border-border-ui mt-3 p-4 min-h-[350px]">
                <div
                  className="transition-transform duration-200 flex items-center justify-center"
                  style={{
                    transform: `rotate(${imageRotation}deg) scale(${imageZoom})`,
                  }}
                >
                  <img
                    src={selectedImage}
                    alt="إيصال الدفع"
                    className="max-w-full max-h-[65vh] object-contain rounded-xl shadow-lg select-none"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = "/placeholder-receipt.png";
                    }}
                  />
                </div>
              </div>

              {/* Modal Footer Controls info */}
              <div className="flex items-center justify-between text-[11px] text-muted pt-3 border-t border-border-ui/50 mt-3">
                <span className="flex items-center gap-2">
                  <span>التكبير: {Math.round(imageZoom * 100)}%</span>
                  <span>·</span>
                  <span>التدوير: {imageRotation}°</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setImageRotation(0);
                    setImageZoom(1);
                  }}
                  className="text-primary-600 hover:underline font-bold"
                >
                  إعادة ضبط العرض
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
