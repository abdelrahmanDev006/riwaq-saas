"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import api from "@/lib/api";
import { resolveStorageUrl } from "@/lib/storage";
import { getTenantHost, getTenantUrl } from "@/lib/tenantUrl";
import { PageHeader } from "@/components/ui/PageHeader";
import { DataTableShell } from "@/components/ui/DataTableShell";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import {
  Download,
  RotateCw,
  ZoomIn,
  ZoomOut,
  Copy,
  CheckCheck,
  Search,
  Filter,
  ExternalLink,
  X,
  Eye,
  Check,
  CreditCard,
  AlertCircle,
  Building2,
  GraduationCap,
  Clock,
  CheckCircle2,
  TrendingUp,
  TrendingDown,
  Calendar,
  ChevronDown,
} from "lucide-react";

type Tab = "students" | "academies";
type Status = "" | "PENDING" | "APPROVED" | "REJECTED" | "REFUNDED";

interface SummaryStream {
  total: number;
  thisMonth: number;
  lastMonth: number;
  changePercent: number | null;
  approvedCount: number;
  pendingCount: number;
  rejectedCount: number;
}

interface FinanceSummary {
  platform: SummaryStream;
  academies: SummaryStream;
  months: { label: string; platform: number; academies: number }[];
}

const PAGE_SIZE = 50;

const fmtNumber = (n?: number) => (Number(n) || 0).toLocaleString("en-US");
const fmtDate = (value?: string | null) =>
  value
    ? new Date(value).toLocaleDateString("ar-EG", { year: "numeric", month: "short", day: "numeric" })
    : "—";

const statusLabel = (status: string) => {
  switch (status) {
    case "APPROVED":
      return {
        label: "معتمد",
        variant: "success" as const,
      };
    case "PENDING":
      return {
        label: "معلق",
        variant: "warning" as const,
        dot: true,
      };
    case "REJECTED":
      return {
        label: "مرفوض",
        variant: "danger" as const,
      };
    case "REFUNDED":
      return {
        label: "مسترجع",
        variant: "primary" as const,
      };
    default:
      return { label: status, variant: "default" as const };
  }
};

const QUICK_REJECTION_REASONS = [
  "صورة الإيصال غير واضحة أو مقطوعة",
  "المبلغ المحول غير مطابق لسعر الباقة",
  "رقم محفظة التحويل غير مسجل أو غير مطابق",
  "التحويل لم يصل إلى الحساب البنكي / المحفظة بعد",
];

export default function AdminFinancePage() {
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>("students");
  const [rows, setRows] = useState<any[]>([]);
  const [meta, setMeta] = useState({ page: 1, limit: PAGE_SIZE, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [rowsLoading, setRowsLoading] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [imageRotation, setImageRotation] = useState(0);
  const [imageZoom, setImageZoom] = useState(1);
  const [imageError, setImageError] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [rejectModalItem, setRejectModalItem] = useState<any | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [activePreviewRow, setActivePreviewRow] = useState<any | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Auto dismiss feedback toast
  useEffect(() => {
    if (!feedback) return;
    const t = setTimeout(() => setFeedback(null), 5000);
    return () => clearTimeout(t);
  }, [feedback]);

  // Filters
  const [status, setStatus] = useState<Status>("");
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const searchDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  const getStorageUrl = (key?: string) => resolveStorageUrl(key) || "";
  const tenantHost = (subdomain?: string) => (subdomain ? getTenantHost(subdomain) : "-");

  const copyToClipboard = (text: string, id: string) => {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  const fetchSummary = useCallback(async () => {
    try {
      const res = await api.get("/admin/finance/summary");
      setSummary(res.data.summary || null);
    } catch (error) {
      console.error("Failed to fetch finance summary", error);
    }
  }, []);

  const handleApproveSubscription = async (id: string) => {
    setProcessingId(id);
    try {
      await api.post(`/admin/subscriptions/${id}/approve`);
      setRows((prev) =>
        prev.map((r) =>
          r.id === id ? { ...r, status: "APPROVED", reviewedAt: new Date().toISOString() } : r
        )
      );
      fetchSummary();
      if (activePreviewRow?.id === id) {
        setActivePreviewRow((prev: any) => (prev ? { ...prev, status: "APPROVED" } : null));
      }
      setFeedback({ type: "success", message: "تم قبول وتفعيل الباقة بنجاح! ✨" });
    } catch (error: any) {
      setFeedback({ type: "error", message: error.response?.data?.error || "فشل قبول الاشتراك" });
    } finally {
      setProcessingId(null);
    }
  };

  const handleRejectSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectModalItem) return;
    if (!rejectionReason.trim()) {
      setFeedback({ type: "error", message: "يرجى كتابة أو اختيار سبب الرفض." });
      return;
    }
    const id = rejectModalItem.id;
    setProcessingId(id);
    try {
      await api.post(`/admin/subscriptions/${id}/reject`, { reason: rejectionReason.trim() });
      setRows((prev) =>
        prev.map((r) =>
          r.id === id ? { ...r, status: "REJECTED", reviewedAt: new Date().toISOString() } : r
        )
      );
      fetchSummary();
      if (activePreviewRow?.id === id) {
        setActivePreviewRow((prev: any) => (prev ? { ...prev, status: "REJECTED" } : null));
      }
      setRejectModalItem(null);
      setRejectionReason("");
      setFeedback({ type: "success", message: "تم رفض طلب الاشتراك بنجاح." });
    } catch (error: any) {
      setFeedback({ type: "error", message: error.response?.data?.error || "فشل رفض الاشتراك" });
    } finally {
      setProcessingId(null);
    }
  };

  const fetchRows = useCallback(
    async (tab: Tab, page: number, filters: { status: Status; q: string; from: string; to: string }) => {
      setRowsLoading(true);
      try {
        const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
        if (filters.status) params.set("status", filters.status);
        if (filters.q.trim()) params.set("q", filters.q.trim());
        if (filters.from) params.set("from", filters.from);
        if (filters.to) params.set("to", filters.to);

        const endpoint = tab === "students" ? "/admin/payments" : "/admin/subscriptions";
        const res = await api.get(`${endpoint}?${params.toString()}`);
        setRows((tab === "students" ? res.data.receipts : res.data.subscriptions) || []);
        if (res.data.meta) setMeta(res.data.meta);
      } catch (error) {
        console.error("Failed to fetch finance rows", error);
      } finally {
        setRowsLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    fetchSummary().finally(() => setLoading(false));
  }, [fetchSummary]);

  useEffect(() => {
    fetchRows(activeTab, 1, { status, q: search, from, to });
    setMeta((m) => ({ ...m, page: 1 }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const applyFilters = useCallback(
    (overrides: Partial<{ status: Status; q: string; from: string; to: string }>) => {
      const next = { status, q: search, from, to, ...overrides };
      fetchRows(activeTab, 1, next);
      setMeta((m) => ({ ...m, page: 1 }));
    },
    [activeTab, status, search, from, to, fetchRows]
  );

  const resetFilters = () => {
    setStatus("");
    setSearch("");
    setFrom("");
    setTo("");
    fetchRows(activeTab, 1, { status: "", q: "", from: "", to: "" });
  };

  const goToPage = (page: number) => {
    if (page < 1 || (meta.totalPages && page > meta.totalPages)) return;
    setMeta((m) => ({ ...m, page }));
    fetchRows(activeTab, page, { status, q: search, from, to });
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const params = new URLSearchParams({ export: "1" });
      if (status) params.set("status", status);
      if (search.trim()) params.set("q", search.trim());
      if (from) params.set("from", from);
      if (to) params.set("to", to);

      const endpoint = activeTab === "students" ? "/admin/payments" : "/admin/subscriptions";
      const res = await api.get(`${endpoint}?${params.toString()}`);
      const source: any[] = (activeTab === "students" ? res.data.receipts : res.data.subscriptions) || [];

      const mapped: Record<string, unknown>[] = source.map((r) =>
        activeTab === "students"
          ? {
              الطالب: `${r.student?.firstName || ""} ${r.student?.lastName || ""}`.trim(),
              البريد: r.student?.email || "",
              الأكاديمية: r.tenant?.name || "",
              الكورس: r.course?.title || "",
              المحتوى: r.module?.title || r.lesson?.title || "",
              المبلغ: Number(r.amount || 0),
              "طريقة الدفع": r.paymentMethod || "",
              "رقم المحول": r.senderPhone || "",
              "الرقم المرجعي": r.referenceNumber || "",
              الحالة: statusLabel(r.status).label,
              "تاريخ التقديم": r.createdAt ? new Date(r.createdAt).toLocaleString("ar-EG") : "",
              "تاريخ الاعتماد": r.reviewedAt ? new Date(r.reviewedAt).toLocaleString("ar-EG") : "",
            }
          : {
              الأكاديمية: r.subscription?.tenant?.name || "",
              النطاق: r.subscription?.tenant?.subdomain || "",
              الباقة: r.requestedPlan || "",
              الدورة: r.billingCycle === "YEARLY" ? "سنوي" : "شهري",
              المبلغ: Number(r.amount || 0),
              "طريقة الدفع": r.paymentMethod || "",
              "رقم المحول": r.senderPhone || "",
              الحالة: statusLabel(r.status).label,
              "تاريخ التقديم": r.createdAt ? new Date(r.createdAt).toLocaleString("ar-EG") : "",
              "تاريخ الاعتماد": r.reviewedAt ? new Date(r.reviewedAt).toLocaleString("ar-EG") : "",
            }
      );

      const headers = Object.keys(mapped[0] || {});
      const escape = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`;
      const csv =
        "\uFEFF" +
        [headers.join(","), ...mapped.map((row) => headers.map((h) => escape(row[h])).join(","))].join("\n");

      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `riwaq-${activeTab}-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Failed to export finance CSV", error);
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="w-12 h-12 rounded-2xl border-2 border-primary-500/20 border-t-primary-600 animate-spin" />
      </div>
    );
  }

  const platform = summary?.platform;
  const academies = summary?.academies;
  const pendingTotal = (platform?.pendingCount || 0) + (academies?.pendingCount || 0);
  const approvedTotal = (platform?.approvedCount || 0) + (academies?.approvedCount || 0);
  const rejectedTotal = (platform?.rejectedCount || 0) + (academies?.rejectedCount || 0);
  const maxMonth = Math.max(...(summary?.months || []).map((m) => Math.max(m.platform, m.academies)), 1);

  return (
    <div className="space-y-7 pb-16 text-foreground animate-in fade-in duration-300">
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

      {/* Header */}
      <PageHeader
        title="المالية والتحويلات المركزية"
        description="نظرة شاملة على إيرادات اشتراكات المنصة ومبيعات الأكاديميات وسجل التحويلات الكامل."
        actions={
          <div className="flex items-center gap-3">
            <Button
              onClick={exportCsv}
              disabled={exporting || rows.length === 0}
              size="sm"
            >
              <Download className="w-4 h-4 ms-2" />
              {exporting ? "جاري التصدير..." : "تصدير CSV"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                fetchSummary();
                fetchRows(activeTab, meta.page, { status, q: search, from, to });
              }}
            >
              <RotateCw className={`w-4 h-4 ms-2 text-primary-600 ${rowsLoading ? "animate-spin" : ""}`} />
              تحديث
            </Button>
          </div>
        }
      />

      {/* Executive Metric Cards (4 Balanced Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: إيرادات اشتراكات المنصة */}
        <div className="bg-surface border border-border-ui/80 hover:border-border-ui rounded-2xl p-5 shadow-xs transition-all hover:shadow-sm relative overflow-hidden flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-muted">إيرادات اشتراكات المنصة</span>
              <div className="w-9 h-9 rounded-xl bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center shrink-0">
                <Building2 className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-1.5">
              <span className="text-2xl font-black text-foreground tracking-tight" dir="ltr">
                {fmtNumber(platform?.total)}
              </span>
              <span className="text-xs font-bold text-muted">ج.م</span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-border-ui/60 flex items-center justify-between text-xs">
            <span className="text-muted font-medium">
              هذا الشهر: <strong className="text-foreground" dir="ltr">{fmtNumber(platform?.thisMonth)}</strong> ج.م
            </span>
            {platform?.changePercent !== null && platform?.changePercent !== undefined && (
              <span
                className={`inline-flex items-center gap-0.5 text-[11px] font-black px-2 py-0.5 rounded-full ${
                  platform.changePercent >= 0
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                    : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                }`}
                dir="ltr"
              >
                {platform.changePercent >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                {platform.changePercent >= 0 ? "+" : ""}
                {platform.changePercent}%
              </span>
            )}
          </div>
        </div>

        {/* Card 2: مبيعات الأكاديميات */}
        <div className="bg-surface border border-border-ui/80 hover:border-border-ui rounded-2xl p-5 shadow-xs transition-all hover:shadow-sm relative overflow-hidden flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-muted">مبيعات الأكاديميات (الكورسات)</span>
              <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <GraduationCap className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-1.5">
              <span className="text-2xl font-black text-foreground tracking-tight" dir="ltr">
                {fmtNumber(academies?.total)}
              </span>
              <span className="text-xs font-bold text-muted">ج.م</span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-border-ui/60 flex items-center justify-between text-xs">
            <span className="text-muted font-medium">
              هذا الشهر: <strong className="text-foreground" dir="ltr">{fmtNumber(academies?.thisMonth)}</strong> ج.م
            </span>
            {academies?.changePercent !== null && academies?.changePercent !== undefined && (
              <span
                className={`inline-flex items-center gap-0.5 text-[11px] font-black px-2 py-0.5 rounded-full ${
                  academies.changePercent >= 0
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                    : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                }`}
                dir="ltr"
              >
                {academies.changePercent >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                {academies.changePercent >= 0 ? "+" : ""}
                {academies.changePercent}%
              </span>
            )}
          </div>
        </div>

        {/* Card 3: بانتظار المراجعة */}
        <div className="bg-surface border border-border-ui/80 hover:border-border-ui rounded-2xl p-5 shadow-xs transition-all hover:shadow-sm relative overflow-hidden flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-muted">بانتظار المراجعة والاعتماد</span>
              <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span
                className={`text-2xl font-black tracking-tight ${
                  pendingTotal > 0 ? "text-amber-600 dark:text-amber-400" : "text-foreground"
                }`}
                dir="ltr"
              >
                {fmtNumber(pendingTotal)}
              </span>
              <span className="text-xs font-bold text-muted">طلب معلق</span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-border-ui/60 flex items-center justify-between text-xs text-muted font-medium">
            <span>اشتراكات: <strong className="text-foreground" dir="ltr">{fmtNumber(platform?.pendingCount)}</strong></span>
            <span>طلاب: <strong className="text-foreground" dir="ltr">{fmtNumber(academies?.pendingCount)}</strong></span>
          </div>
        </div>

        {/* Card 4: العمليات المنفذة والمرفوضة */}
        <div className="bg-surface border border-border-ui/80 hover:border-border-ui rounded-2xl p-5 shadow-xs transition-all hover:shadow-sm relative overflow-hidden flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-muted">العمليات المنفذة والمرفوضة</span>
              <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2 flex-wrap">
              <div className="inline-flex items-baseline gap-1">
                <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400 tracking-tight" dir="ltr">
                  {fmtNumber(approvedTotal)}
                </span>
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">مقبولة</span>
              </div>
              <span className="text-border-ui font-light">|</span>
              <div className="inline-flex items-baseline gap-1">
                <span className="text-xl font-black text-rose-500 tracking-tight" dir="ltr">
                  {fmtNumber(rejectedTotal)}
                </span>
                <span className="text-xs font-bold text-rose-600 dark:text-rose-400">مرفوضة</span>
              </div>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-border-ui/60 flex items-center justify-between text-xs text-muted font-medium">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
              اشتراكات: <strong className="text-foreground" dir="ltr">{fmtNumber(platform?.approvedCount)}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-primary-500"></span>
              طلاب: <strong className="text-foreground" dir="ltr">{fmtNumber(academies?.approvedCount)}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* 6-month comparison chart */}
      <section className="bg-surface border border-border-ui/80 rounded-2xl overflow-hidden shadow-xs p-5 sm:p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border-ui/60 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-black text-foreground">التدفق المالي — آخر 6 شهور</h2>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-surface-hover text-muted border border-border-ui">
                مقارنة شهرية
              </span>
            </div>
            <p className="text-xs text-muted font-medium mt-1">
              مقارنة الإيرادات المحققة بين اشتراكات المنصة ومبيعات الأكاديميات (إيصالات معتمدة).
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-black self-start sm:self-auto">
            <span className="inline-flex items-center gap-2 text-primary-600 dark:text-primary-400">
              <span className="w-3 h-3 rounded-md bg-primary-500 shadow-xs" />
              اشتراكات المنصة
            </span>
            <span className="inline-flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
              <span className="w-3 h-3 rounded-md bg-emerald-500 shadow-xs" />
              مبيعات الأكاديميات
            </span>
          </div>
        </div>

        {/* Chart Canvas with Guide Lines */}
        <div className="relative pt-2">
          {/* Background Grid Lines & Scale */}
          <div className="absolute inset-x-0 top-2 bottom-8 flex flex-col justify-between pointer-events-none text-[10px] font-mono text-muted/60">
            <div className="w-full border-b border-dashed border-border-ui/60 flex items-center justify-between pe-1">
              <span>{fmtNumber(maxMonth)} ج.م</span>
            </div>
            <div className="w-full border-b border-dashed border-border-ui/40 flex items-center justify-between pe-1">
              <span>{fmtNumber(Math.round(maxMonth / 2))} ج.م</span>
            </div>
            <div className="w-full border-b border-border-ui/70 flex items-center justify-between pe-1">
              <span>0 ج.م</span>
            </div>
          </div>

          {/* Bar Columns */}
          <div className="relative flex items-end justify-between gap-2 sm:gap-6 h-52 pt-4 pb-8 z-10">
            {(summary?.months || []).map((m, i, arr) => {
              const isCurrentMonth = i === arr.length - 1;
              const pHeight = maxMonth > 0 && m.platform > 0 ? Math.max((m.platform / maxMonth) * 100, 8) : 0;
              const aHeight = maxMonth > 0 && m.academies > 0 ? Math.max((m.academies / maxMonth) * 100, 8) : 0;

              return (
                <div key={i} className="flex-1 flex flex-col items-center h-full justify-end group min-w-0">
                  {/* Bars Container */}
                  <div className="flex items-end justify-center gap-1.5 sm:gap-2 w-full max-w-[72px] h-[calc(100%-28px)] px-1">
                    {/* Platform Bar Track */}
                    <div
                      className="w-1/2 h-full rounded-xl bg-surface-hover/70 flex items-end justify-center p-0.5 border border-border-ui/40 group-hover:border-primary-500/40 transition-all relative"
                      title={`اشتراكات المنصة (${m.label}): ${fmtNumber(m.platform)} ج.م`}
                    >
                      {m.platform > 0 ? (
                        <div
                          className="w-full rounded-lg bg-gradient-to-t from-primary-600 to-primary-400 shadow-xs transition-all duration-500 hover:brightness-110"
                          style={{ height: `${pHeight}%` }}
                        />
                      ) : (
                        <div className="w-full h-1 rounded-full bg-border-ui/50" />
                      )}
                    </div>

                    {/* Academies Bar Track */}
                    <div
                      className="w-1/2 h-full rounded-xl bg-surface-hover/70 flex items-end justify-center p-0.5 border border-border-ui/40 group-hover:border-emerald-500/40 transition-all relative"
                      title={`مبيعات الأكاديميات (${m.label}): ${fmtNumber(m.academies)} ج.م`}
                    >
                      {m.academies > 0 ? (
                        <div
                          className="w-full rounded-lg bg-gradient-to-t from-emerald-600 to-emerald-400 shadow-xs transition-all duration-500 hover:brightness-110"
                          style={{ height: `${aHeight}%` }}
                        />
                      ) : (
                        <div className="w-full h-1 rounded-full bg-border-ui/50" />
                      )}
                    </div>
                  </div>

                  {/* Month Label */}
                  <div className="mt-2 text-center">
                    <span
                      className={`text-[11px] font-black transition-colors block ${
                        isCurrentMonth
                          ? "text-primary-600 dark:text-primary-400 bg-primary-500/10 px-2 py-0.5 rounded-md border border-primary-500/20"
                          : "text-muted group-hover:text-foreground"
                      }`}
                    >
                      {m.label}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Tabs & Filters */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 bg-surface border border-border-ui/80 rounded-2xl p-1.5 w-fit shadow-xs">
          <button
            onClick={() => setActiveTab("students")}
            className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all inline-flex items-center gap-2 cursor-pointer ${
              activeTab === "students"
                ? "bg-primary-600 text-white shadow-sm"
                : "text-muted hover:text-foreground hover:bg-surface-hover"
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            <span>تحويلات الطلاب</span>
            {(academies?.pendingCount || 0) > 0 && (
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                  activeTab === "students" ? "bg-white/20 text-white" : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                }`}
              >
                {fmtNumber(academies?.pendingCount)} معلق
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab("academies")}
            className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all inline-flex items-center gap-2 cursor-pointer ${
              activeTab === "academies"
                ? "bg-primary-600 text-white shadow-sm"
                : "text-muted hover:text-foreground hover:bg-surface-hover"
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>اشتراكات الأكاديميات</span>
            {(platform?.pendingCount || 0) > 0 && (
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                  activeTab === "academies" ? "bg-white/20 text-white" : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                }`}
              >
                {fmtNumber(platform?.pendingCount)} معلق
              </span>
            )}
          </button>
        </div>

        {/* Filter Toolbar */}
        <section className="bg-surface border border-border-ui/80 rounded-2xl p-4 sm:p-5 shadow-xs">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center gap-1.5 font-black text-muted ps-1">
              <Filter className="w-3.5 h-3.5 text-primary-600" />
              <span>تصفية:</span>
            </div>

            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-muted absolute start-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearch(val);
                  if (searchDebounce.current) clearTimeout(searchDebounce.current);
                  searchDebounce.current = setTimeout(() => applyFilters({ q: val }), 350);
                }}
                placeholder={
                  activeTab === "students"
                    ? "ابحث بالطالب أو البريد أو الأكاديمية أو الكورس..."
                    : "ابحث بالأكاديمية أو النطاق أو رقم المحول..."
                }
                className="w-full text-xs py-2.5 ps-9 pe-8 rounded-xl bg-surface-hover/60 border border-border-ui focus:border-primary-500 focus:bg-surface focus:outline-none transition-all font-medium"
              />
              {search && (
                <button
                  onClick={() => {
                    setSearch("");
                    applyFilters({ q: "" });
                  }}
                  className="absolute end-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full flex items-center justify-center text-muted hover:text-foreground bg-border-ui/40 hover:bg-border-ui transition-colors cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            <div className="relative">
              <select
                value={status}
                onChange={(e) => {
                  const val = e.target.value as Status;
                  setStatus(val);
                  applyFilters({ status: val });
                }}
                className="appearance-none bg-surface-hover/60 border border-border-ui rounded-xl ps-3 pe-8 py-2.5 text-xs font-bold text-foreground focus:outline-none focus:border-primary-500 cursor-pointer"
              >
                <option value="">كل الحالات</option>
                <option value="PENDING">معلق (بانتظار المراجعة)</option>
                <option value="APPROVED">مقبول</option>
                <option value="REJECTED">مرفوض</option>
                <option value="REFUNDED">مسترجع</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-muted pointer-events-none absolute end-2.5 top-1/2 -translate-y-1/2" />
            </div>

            <div className="flex items-center gap-2 bg-surface-hover/60 border border-border-ui rounded-xl px-3 py-1.5">
              <Calendar className="w-3.5 h-3.5 text-muted shrink-0" />
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold text-muted">من:</span>
                <input
                  type="date"
                  value={from}
                  onChange={(e) => {
                    setFrom(e.target.value);
                    applyFilters({ from: e.target.value });
                  }}
                  className="bg-transparent text-xs font-bold text-foreground focus:outline-none cursor-pointer"
                />
              </div>
              <span className="text-border-ui">|</span>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold text-muted">إلى:</span>
                <input
                  type="date"
                  value={to}
                  onChange={(e) => {
                    setTo(e.target.value);
                    applyFilters({ to: e.target.value });
                  }}
                  className="bg-transparent text-xs font-bold text-foreground focus:outline-none cursor-pointer"
                />
              </div>
            </div>

            {(status || search || from || to) && (
              <button
                onClick={resetFilters}
                className="px-3.5 py-2.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/20 font-bold rounded-xl text-xs transition-colors shadow-2xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>إلغاء التصفية</span>
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Table Section */}
      <section className="bg-surface border border-border-ui/80 rounded-2xl overflow-hidden shadow-xs">
        <div className="p-5 border-b border-border-ui/70 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-3">
              <h2 className="text-base font-black text-foreground">
                {activeTab === "students" ? "سجل تحويلات الطلاب" : "سجل اشتراكات الأكاديميات"}
              </h2>
              {activeTab === "academies" && (
                <Link
                  href="/admin/subscriptions"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-primary-500/10 hover:bg-primary-500/20 text-primary-600 dark:text-primary-400 text-xs font-black border border-primary-500/20 transition-all"
                >
                  <span>بوابة الاشتراكات السريعة</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              )}
            </div>
            <p className="text-xs text-muted font-medium mt-0.5">
              {activeTab === "students"
                ? "للعرض والرقابة العامة — اعتماد إيصالات الطلاب يتم بواسطة معلم كل أكاديمية."
                : "اشتراكات الأكاديميات المدفوعة للمنصة — يمكنك الاعتماد والرفض المباشر من الجدول أدناه."}
            </p>
          </div>
          <Badge variant="primary">
            {fmtNumber(meta.total)} سجل
          </Badge>
        </div>

        <DataTableShell label={activeTab === "students" ? "سجل تحويلات الطلاب" : "سجل اشتراكات الأكاديميات"} minWidth="min-w-[950px]">
          {rowsLoading ? (
            <div className="flex h-60 items-center justify-center">
              <div className="w-10 h-10 border-2 border-primary-500/20 border-t-primary-600 rounded-full animate-spin" />
            </div>
          ) : rows.length === 0 ? (
            <div className="py-16 text-center text-muted font-bold text-sm">
              لا توجد سجلات مطابقة للفلاتر الحالية
            </div>
          ) : activeTab === "students" ? (
            <table className="w-full text-start min-w-[950px]">
              <thead>
                <tr className="text-muted text-[11px] font-black border-b border-border-ui/70 bg-surface-hover/30">
                  <th className="py-3.5 px-5 text-start">الطالب</th>
                  <th className="py-3.5 px-5 text-start">الأكاديمية</th>
                  <th className="py-3.5 px-5 text-start">الكورس والمبلغ</th>
                  <th className="py-3.5 px-5 text-start">تفاصيل التحويل</th>
                  <th className="py-3.5 px-5 text-start">التاريخ</th>
                  <th className="py-3.5 px-5 text-center">الإيصال</th>
                  <th className="py-3.5 px-5 text-center">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-ui/50 text-xs font-medium">
                {rows.map((r) => {
                  const receiptUrl = getStorageUrl(r.receiptImageUrl || r.receiptUrl);
                  const st = statusLabel(r.status);
                  return (
                    <tr key={r.id} className="hover:bg-surface-hover/40 transition-colors">
                      <td className="py-4 px-5">
                        <p className="text-foreground font-black text-sm truncate">
                          {r.student ? `${r.student.firstName || ""} ${r.student.lastName || ""}`.trim() : "طالب"}
                        </p>
                        <p className="text-muted font-mono text-[11px] mt-0.5 truncate" dir="ltr">
                          {r.student?.email || "-"}
                        </p>
                      </td>
                      <td className="py-4 px-5">
                        <p className="text-foreground font-black text-xs truncate">{r.tenant?.name || "أكاديمية"}</p>
                        <a
                          href={r.tenant?.subdomain ? getTenantUrl(r.tenant.subdomain) : "#"}
                          target="_blank"
                          rel="noreferrer"
                          className="text-primary-600 dark:text-primary-400 font-mono text-[11px] font-bold hover:underline inline-flex items-center gap-1 mt-0.5"
                          dir="ltr"
                        >
                          <span>{tenantHost(r.tenant?.subdomain)}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </td>
                      <td className="py-4 px-5">
                        <p className="text-foreground font-bold text-xs truncate">{r.course?.title || "دورة تعليمية"}</p>
                        {(r.module || r.lesson) && <p className="text-muted text-xs truncate">{r.module?.title ?? r.lesson?.title}</p>}
                        <p className="text-primary-600 dark:text-primary-400 font-black text-sm mt-0.5">
                          <span dir="ltr" className="font-mono">{fmtNumber(Number(r.amount || 0))}</span>
                          <span className="text-[11px] font-bold text-muted ms-1">ج.م</span>
                        </p>
                      </td>
                      <td className="py-4 px-5">
                        <p className="text-foreground font-bold text-[11px]">
                          {r.paymentMethod === "INSTAPAY"
                            ? "إنستا باي"
                            : r.paymentMethod === "BANK_TRANSFER"
                            ? "تحويل بنكي"
                            : "محفظة إلكترونية"}
                        </p>
                        {r.senderPhone ? (
                          <button
                            type="button"
                            onClick={() => copyToClipboard(r.senderPhone, r.id)}
                            title="انقر لنسخ الرقم"
                            className="inline-flex items-center gap-1 text-muted hover:text-foreground font-mono text-[11px] mt-0.5"
                            dir="ltr"
                          >
                            {copiedId === r.id ? (
                              <CheckCheck className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <Copy className="w-3 h-3 text-muted/60" />
                            )}
                            <span>{r.senderPhone}</span>
                          </button>
                        ) : (
                          <p className="text-muted font-mono text-[11px] mt-0.5" dir="ltr">
                            —
                          </p>
                        )}
                        {r.referenceNumber && (
                          <p className="text-muted font-mono text-[10px] mt-0.5" dir="ltr">
                            مرجع: {r.referenceNumber}
                          </p>
                        )}
                      </td>
                      <td className="py-4 px-5">
                        <p className="text-foreground font-mono text-[11px]">{fmtDate(r.createdAt)}</p>
                        {r.reviewedAt && (
                          <p className="text-muted font-mono text-[10px] mt-0.5">اعتماد: {fmtDate(r.reviewedAt)}</p>
                        )}
                      </td>
                      <td className="py-4 px-5 text-center">
                        {r.receiptImageUrl === "AUTO_APPROVED_COUPON" ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-black border border-emerald-500/20">
                            اعتماد تلقائي للكود
                          </span>
                        ) : receiptUrl ? (
                          <button
                            onClick={() => {
                              setImageError(false);
                              setImageRotation(0);
                              setImageZoom(1);
                              setSelectedImage(receiptUrl);
                              setActivePreviewRow(r);
                            }}
                            className="px-3 py-1.5 bg-surface-hover hover:bg-primary-500/10 text-primary-600 dark:text-primary-400 border border-border-ui rounded-xl text-xs font-black transition-all inline-flex items-center gap-1.5 active:scale-95 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>معاينة</span>
                          </button>
                        ) : (
                          <span className="text-muted text-[11px] font-bold">بدون صورة</span>
                        )}
                      </td>
                      <td className="py-4 px-5 text-center">
                        <Badge variant={st.variant} dot={st.dot}>
                          {st.label}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-start min-w-[950px]">
              <thead>
                <tr className="text-muted text-[11px] font-black border-b border-border-ui/70 bg-surface-hover/30">
                  <th className="py-3.5 px-5 text-start">الأكاديمية</th>
                  <th className="py-3.5 px-5 text-start">الباقة</th>
                  <th className="py-3.5 px-5 text-start">المبلغ والدفع</th>
                  <th className="py-3.5 px-5 text-start">رقم المحول</th>
                  <th className="py-3.5 px-5 text-start">التاريخ</th>
                  <th className="py-3.5 px-5 text-center">الإيصال</th>
                  <th className="py-3.5 px-5 text-center">الحالة</th>
                  <th className="py-3.5 px-5 text-end">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-ui/50 text-xs font-medium">
                {rows.map((s) => {
                  const receiptUrl = getStorageUrl(s.receiptImageUrl);
                  const st = statusLabel(s.status);
                  return (
                    <tr key={s.id} className="hover:bg-surface-hover/40 transition-colors">
                      <td className="py-4 px-5">
                        <p className="text-foreground font-black text-sm truncate">
                          {s.subscription?.tenant?.name || "أكاديمية"}
                        </p>
                        <a
                          href={s.subscription?.tenant?.subdomain ? getTenantUrl(s.subscription.tenant.subdomain) : "#"}
                          target="_blank"
                          rel="noreferrer"
                          className="text-primary-600 dark:text-primary-400 font-mono text-[11px] font-bold hover:underline inline-flex items-center gap-1 mt-0.5"
                          dir="ltr"
                        >
                          <span>{tenantHost(s.subscription?.tenant?.subdomain)}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </td>
                      <td className="py-4 px-5">
                        <Badge variant="primary">
                          {s.requestedPlan}
                        </Badge>
                        <p className="text-[10px] font-bold text-muted mt-1">
                          {s.billingCycle === "YEARLY" ? "سنوي" : "شهري"}
                        </p>
                      </td>
                      <td className="py-4 px-5">
                        <p className="text-primary-600 dark:text-primary-400 font-black text-sm">
                          <span dir="ltr" className="font-mono">{fmtNumber(Number(s.amount || 0))}</span>
                          <span className="text-[11px] font-bold text-muted ms-1">ج.م</span>
                        </p>
                        <p className="text-muted font-bold text-[10px] mt-0.5">
                          {s.paymentMethod === "INSTAPAY"
                            ? "إنستا باي"
                            : s.paymentMethod === "BANK_TRANSFER"
                            ? "تحويل بنكي"
                            : "محفظة إلكترونية"}
                        </p>
                      </td>
                      <td className="py-4 px-5">
                        {s.senderPhone ? (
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
                        ) : (
                          <span className="font-mono text-muted text-xs">—</span>
                        )}
                      </td>
                      <td className="py-4 px-5">
                        <p className="text-foreground font-mono text-[11px]">{fmtDate(s.createdAt)}</p>
                        {s.reviewedAt && (
                          <p className="text-muted font-mono text-[10px] mt-0.5">اعتماد: {fmtDate(s.reviewedAt)}</p>
                        )}
                      </td>
                      <td className="py-4 px-5 text-center">
                        {receiptUrl ? (
                          <button
                            onClick={() => {
                              setImageError(false);
                              setImageRotation(0);
                              setImageZoom(1);
                              setSelectedImage(receiptUrl);
                              setActivePreviewRow(s);
                            }}
                            className="px-3 py-1.5 bg-surface-hover hover:bg-primary-500/10 text-primary-600 dark:text-primary-400 border border-border-ui rounded-xl text-xs font-black transition-all inline-flex items-center gap-1.5 active:scale-95 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>معاينة</span>
                          </button>
                        ) : (
                          <span className="text-muted text-[11px] font-bold">بدون صورة</span>
                        )}
                      </td>
                      <td className="py-4 px-5 text-center">
                        <Badge variant={st.variant} dot={st.dot}>
                          {st.label}
                        </Badge>
                      </td>
                      <td className="py-4 px-5 text-end">
                        {s.status === "PENDING" ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleApproveSubscription(s.id)}
                              disabled={processingId === s.id}
                              className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs inline-flex items-center gap-1 shadow-xs transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                              title="قبول وتفعيل الباقة مباشرة"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>{processingId === s.id ? "جاري..." : "قبول"}</span>
                            </button>
                            <button
                              onClick={() => {
                                setRejectModalItem(s);
                                setRejectionReason("");
                              }}
                              disabled={processingId === s.id}
                              className="px-2.5 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/20 font-black text-xs inline-flex items-center gap-1 transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                              title="رفض الطلب مع سبب"
                            >
                              <X className="w-3.5 h-3.5" />
                              <span>رفض</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-muted font-bold text-[11px]">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </DataTableShell>

        {/* Pagination Bar */}
        {!rowsLoading && rows.length > 0 && (
          <div className="p-4 border-t border-border-ui/70 flex flex-wrap items-center justify-between gap-3 bg-surface/50">
            <p className="text-xs font-bold text-muted font-mono">
              صفحة {meta.page} من {meta.totalPages || 1} • إجمالي {fmtNumber(meta.total)} سجل
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => goToPage(meta.page - 1)}
                disabled={meta.page <= 1}
              >
                السابق
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => goToPage(meta.page + 1)}
                disabled={meta.totalPages ? meta.page >= meta.totalPages : rows.length < PAGE_SIZE}
              >
                التالي
              </Button>
            </div>
          </div>
        )}
      </section>

      {/* Enhanced Image Preview Modal with Rotate, Zoom & Download */}
      {selectedImage &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[99999] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 animate-in fade-in"
            onClick={() => {
              setSelectedImage(null);
              setActivePreviewRow(null);
              setImageRotation(0);
              setImageZoom(1);
            }}
          >
            <div
              className="relative max-w-4xl w-full bg-surface border border-border-ui rounded-3xl p-5 overflow-hidden shadow-2xl flex flex-col max-h-[92vh] text-foreground"
              onClick={(e) => e.stopPropagation()}
            >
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
                    onClick={() => {
                      setSelectedImage(null);
                      setActivePreviewRow(null);
                      setImageRotation(0);
                      setImageZoom(1);
                    }}
                    className="w-8 h-8 flex items-center justify-center text-muted hover:text-foreground bg-surface-hover rounded-full transition-all cursor-pointer ms-1"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Viewport */}
              <div className="flex-1 overflow-auto flex items-center justify-center rounded-2xl bg-black/40 border border-border-ui mt-3 p-4 min-h-[350px]">
                {imageError ? (
                  <div className="flex flex-col items-center justify-center p-8 text-center space-y-2">
                    <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center justify-center">
                      <AlertCircle className="w-6 h-6" />
                    </div>
                    <p className="text-sm font-black text-foreground">تعذر تحميل صورة الإيصال</p>
                    <p className="text-xs text-muted max-w-xs">
                      قد يكون الإيصال معتمداً تلقائياً عبر كوبون أو أن ملف الصورة غير متوفر.
                    </p>
                  </div>
                ) : (
                  <div
                    className="transition-transform duration-200 flex items-center justify-center"
                    style={{
                      transform: `rotate(${imageRotation}deg) scale(${imageZoom})`,
                    }}
                  >
                    <img
                      src={selectedImage}
                      alt="إيصال الدفع"
                      onError={() => setImageError(true)}
                      className="max-w-full max-h-[65vh] object-contain rounded-xl shadow-lg select-none"
                    />
                  </div>
                )}
              </div>

              {/* Controls bar */}
              <div className="flex items-center justify-between text-[11px] text-muted pt-2 border-t border-border-ui/50 mt-2">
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
                  className="text-primary-600 hover:underline font-bold cursor-pointer"
                >
                  إعادة ضبط العرض
                </button>
              </div>

              {/* Quick Actions Footer inside Modal for Pending Subscriptions */}
              {activePreviewRow && activePreviewRow.status === "PENDING" && activeTab === "academies" && (
                <div className="pt-3 border-t border-border-ui/70 flex flex-wrap items-center justify-between gap-3 mt-1">
                  <div className="text-xs font-bold text-muted">
                    طلب ترقية باقة <span className="text-foreground font-black">{activePreviewRow.requestedPlan}</span> بمبلغ{" "}
                    <span className="text-primary-600 font-mono font-black" dir="ltr">{fmtNumber(activePreviewRow.amount)}</span> ج.م
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleApproveSubscription(activePreviewRow.id)}
                      disabled={processingId === activePreviewRow.id}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black rounded-xl shadow-xs inline-flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                    >
                      <Check className="w-4 h-4" />
                      <span>{processingId === activePreviewRow.id ? "جاري الاعتماد..." : "قبول وتفعيل الباقة"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRejectModalItem(activePreviewRow);
                        setRejectionReason("");
                      }}
                      disabled={processingId === activePreviewRow.id}
                      className="px-4 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/20 text-xs font-black rounded-xl inline-flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                    >
                      <X className="w-4 h-4" />
                      <span>رفض الطلب</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>,
          document.body
        )}

      {/* Reject Reason Modal with Quick Suggestions */}
      {rejectModalItem &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[100000] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in"
            onClick={() => setRejectModalItem(null)}
          >
            <div
              className="relative max-w-md w-full bg-surface border border-border-ui rounded-3xl p-6 shadow-2xl space-y-4 text-foreground"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-border-ui pb-3">
                <div className="flex items-center gap-2 font-black text-sm text-rose-600 dark:text-rose-400">
                  <AlertCircle className="w-4 h-4" />
                  <span>رفض طلب الاشتراك</span>
                </div>
                <button
                  type="button"
                  onClick={() => setRejectModalItem(null)}
                  className="w-7 h-7 flex items-center justify-center text-muted hover:text-foreground rounded-full hover:bg-surface-hover transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="text-xs space-y-1">
                <p className="font-black text-foreground">
                  أكاديمية: {rejectModalItem.subscription?.tenant?.name || "المعلم"}
                </p>
                <p className="text-muted">
                  الباقة: {rejectModalItem.requestedPlan} · المبلغ: {fmtNumber(rejectModalItem.amount)} ج.م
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

              <form onSubmit={handleRejectSubscription} className="space-y-4">
                <div className="space-y-1">
                  <label htmlFor="finance-rejection-reason" className="block text-xs font-bold text-muted">
                    سبب الرفض (يظهر للمعلم):
                  </label>
                  <textarea
                    id="finance-rejection-reason"
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    placeholder="مثال: رقم المحول غير مطابق، الصورة غير واضحة، المبلغ ناقص..."
                    required
                    rows={3}
                    className="w-full text-xs p-3.5 rounded-2xl bg-surface-hover/70 border border-border-ui focus:border-primary-500 focus:bg-surface focus:outline-none transition-all font-medium resize-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setRejectModalItem(null)}
                    className="px-4 py-2 rounded-xl text-xs font-bold border border-border-ui hover:bg-surface-hover transition-colors cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={processingId === rejectModalItem.id || !rejectionReason.trim()}
                    className="px-4 py-2 rounded-xl text-xs font-black bg-rose-600 hover:bg-rose-700 text-white transition-all cursor-pointer disabled:opacity-50"
                  >
                    {processingId === rejectModalItem.id ? "جاري الحفظ..." : "تأكيد الرفض"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
