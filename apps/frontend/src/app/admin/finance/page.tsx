"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import api from "@/lib/api";
import { resolveStorageUrl } from "@/lib/storage";
import { getTenantHost, getTenantUrl } from "@/lib/tenantUrl";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricStrip, type MetricItem } from "@/components/ui/MetricStrip";
import { DataTableShell } from "@/components/ui/DataTableShell";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import {
  Download,
  RotateCw,
  Search,
  Filter,
  ExternalLink,
  X,
  Eye,
  CreditCard,
  AlertCircle,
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

const fmt = (n?: number) => (n || 0).toLocaleString("ar-EG");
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

export default function AdminFinancePage() {
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>("students");
  const [rows, setRows] = useState<any[]>([]);
  const [meta, setMeta] = useState({ page: 1, limit: PAGE_SIZE, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [rowsLoading, setRowsLoading] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [imageError, setImageError] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Filters
  const [status, setStatus] = useState<Status>("");
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const searchDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  const getStorageUrl = (key?: string) => resolveStorageUrl(key) || "";
  const tenantHost = (subdomain?: string) => (subdomain ? getTenantHost(subdomain) : "-");

  const fetchSummary = useCallback(async () => {
    try {
      const res = await api.get("/admin/finance/summary");
      setSummary(res.data.summary || null);
    } catch (error) {
      console.error("Failed to fetch finance summary", error);
    }
  }, []);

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

  const financeMetrics: MetricItem[] = [
    {
      label: "إيرادات اشتراكات المنصة",
      value: `${fmt(platform?.total)} ج.م`,
      hint: `هذا الشهر: ${fmt(platform?.thisMonth)} ج.م${platform?.changePercent !== null && platform?.changePercent !== undefined ? ` • ${platform.changePercent >= 0 ? "+" : ""}${platform.changePercent}%` : ""}`,
      tone: "neutral",
    },
    {
      label: "مبيعات الأكاديميات (الكورسات)",
      value: `${fmt(academies?.total)} ج.م`,
      hint: `هذا الشهر: ${fmt(academies?.thisMonth)} ج.م${academies?.changePercent !== null && academies?.changePercent !== undefined ? ` • ${academies.changePercent >= 0 ? "+" : ""}${academies.changePercent}%` : ""}`,
      tone: "neutral",
    },
    {
      label: "بانتظار المراجعة",
      value: fmt(pendingTotal),
      hint: `اشتراكات: ${fmt(platform?.pendingCount)} • طلاب: ${fmt(academies?.pendingCount)}`,
      tone: pendingTotal > 0 ? "warning" : "neutral",
    },
    {
      label: "عمليات مقبولة",
      value: fmt(approvedTotal),
      hint: `اشتراكات: ${fmt(platform?.approvedCount)} • مبيعات: ${fmt(academies?.approvedCount)}`,
      tone: "positive",
    },
    {
      label: "عمليات مرفوضة",
      value: fmt(rejectedTotal),
      hint: `اشتراكات: ${fmt(platform?.rejectedCount)} • مبيعات: ${fmt(academies?.rejectedCount)}`,
      tone: rejectedTotal > 0 ? "danger" : "neutral",
    },
  ];

  return (
    <div className="space-y-7 pb-16 text-foreground animate-in fade-in duration-300">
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

      {/* KPI Metrics */}
      <MetricStrip items={financeMetrics} ariaLabel="مؤشرات الأداء المالي والتحويلات" />

      {/* 6-month comparison chart */}
      <section className="bg-surface border border-border-ui/80 rounded-2xl overflow-hidden shadow-xs p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border-ui/60 pb-4">
          <div>
            <h2 className="text-base font-black text-foreground">التدفق المالي — آخر 6 شهور</h2>
            <p className="text-xs text-muted font-medium mt-0.5">
              مقارنة بين اشتراكات المنصة ومبيعات الأكاديميات (إيصالات معتمدة).
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-black">
            <span className="inline-flex items-center gap-2 text-primary-600">
              <span className="w-3 h-3 rounded-md bg-primary-500 shadow-xs" />
              اشتراكات المنصة
            </span>
            <span className="inline-flex items-center gap-2 text-emerald-600">
              <span className="w-3 h-3 rounded-md bg-emerald-500 shadow-xs" />
              مبيعات الأكاديميات
            </span>
          </div>
        </div>

        <div className="flex items-end justify-between gap-4 h-48 pt-4">
          {(summary?.months || []).map((m, i, arr) => (
            <div key={i} className="flex-1 flex flex-col items-center gap-2.5 min-w-0">
              <div className="flex items-end justify-center gap-1.5 w-full max-w-16 flex-1">
                <div
                  className="w-1/2 rounded-t-xl bg-gradient-to-t from-primary-600 to-primary-400 hover:opacity-90 transition-all shadow-sm cursor-pointer"
                  style={{ height: `${Math.max((m.platform / maxMonth) * 100, m.platform > 0 ? 10 : 3)}%` }}
                  title={`اشتراكات ${m.label}: ${fmt(m.platform)} ج.م`}
                />
                <div
                  className="w-1/2 rounded-t-xl bg-gradient-to-t from-emerald-600 to-emerald-400 hover:opacity-90 transition-all shadow-sm cursor-pointer"
                  style={{ height: `${Math.max((m.academies / maxMonth) * 100, m.academies > 0 ? 10 : 3)}%` }}
                  title={`مبيعات ${m.label}: ${fmt(m.academies)} ج.م`}
                />
              </div>
              <span
                className={`text-[11px] font-black font-mono ${
                  i === arr.length - 1 ? "text-primary-600 dark:text-primary-400" : "text-muted"
                }`}
              >
                {m.label}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Tabs & Filters */}
      <div className="space-y-4">
        <div className="flex items-center gap-1.5 bg-surface border border-border-ui rounded-xl p-1.5 w-fit shadow-xs">
          <button
            onClick={() => setActiveTab("students")}
            className={`px-4 py-2 rounded-lg text-xs font-black transition-all ${
              activeTab === "students"
                ? "bg-primary-600 text-white shadow-xs"
                : "text-muted hover:text-foreground"
            }`}
          >
            تحويلات الطلاب ({fmt(academies?.pendingCount)} معلق)
          </button>
          <button
            onClick={() => setActiveTab("academies")}
            className={`px-4 py-2 rounded-lg text-xs font-black transition-all ${
              activeTab === "academies"
                ? "bg-primary-600 text-white shadow-xs"
                : "text-muted hover:text-foreground"
            }`}
          >
            اشتراكات الأكاديميات ({fmt(platform?.pendingCount)} معلق)
          </button>
        </div>

        {/* Filter Toolbar */}
        <section className="bg-surface border border-border-ui/80 rounded-2xl p-5 shadow-xs">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center gap-1.5 font-black text-muted ps-1">
              <Filter className="w-3.5 h-3.5" />
              <span>فلترة:</span>
            </div>

            <div className="relative flex-1 min-w-[220px]">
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
                className="w-full text-xs py-2.5 ps-9 pe-4 rounded-xl bg-surface-hover/60 border border-border-ui focus:border-primary-500 focus:bg-surface focus:outline-none transition-all font-medium"
              />
            </div>

            <select
              value={status}
              onChange={(e) => {
                const val = e.target.value as Status;
                setStatus(val);
                applyFilters({ status: val });
              }}
              className="bg-surface-hover/60 border border-border-ui rounded-xl px-3 py-2.5 text-xs font-bold text-foreground focus:outline-none focus:border-primary-500 cursor-pointer"
            >
              <option value="">كل الحالات</option>
              <option value="PENDING">معلق</option>
              <option value="APPROVED">مقبول</option>
              <option value="REJECTED">مرفوض</option>
              <option value="REFUNDED">مسترجع</option>
            </select>

            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-muted">من:</span>
              <input
                type="date"
                value={from}
                onChange={(e) => {
                  setFrom(e.target.value);
                  applyFilters({ from: e.target.value });
                }}
                className="bg-surface-hover/60 border border-border-ui rounded-xl px-3 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-primary-500"
              />
              <span className="text-[11px] font-bold text-muted">إلى:</span>
              <input
                type="date"
                value={to}
                onChange={(e) => {
                  setTo(e.target.value);
                  applyFilters({ to: e.target.value });
                }}
                className="bg-surface-hover/60 border border-border-ui rounded-xl px-3 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-primary-500"
              />
            </div>

            <button
              onClick={resetFilters}
              className="px-4 py-2.5 bg-surface-hover hover:bg-border-ui/40 border border-border-ui text-muted hover:text-foreground font-bold rounded-xl text-xs transition-colors shadow-2xs"
            >
              إلغاء الفلاتر
            </button>
          </div>
        </section>
      </div>

      {/* Table Section */}
      <section className="bg-surface border border-border-ui/80 rounded-2xl overflow-hidden shadow-xs">
        <div className="p-5 border-b border-border-ui/70 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-black text-foreground">
              {activeTab === "students" ? "سجل تحويلات الطلاب" : "سجل اشتراكات الأكاديميات"}
            </h2>
            <p className="text-xs text-muted font-medium mt-0.5">
              {activeTab === "students"
                ? "للعرض والرقابة العامة — اعتماد إيصالات الطلاب يتم بواسطة معلم كل أكاديمية."
                : "اشتراكات الأكاديميات المدفوعة للمنصة — تُدار وتُعتمد من صفحة الاشتراكات."}
            </p>
          </div>
          <Badge variant="primary">
            {fmt(meta.total)} سجل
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
                        <p className="text-primary-600 dark:text-primary-400 font-mono font-black text-sm mt-0.5">
                          {fmt(Number(r.amount || 0))} ج.م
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
                        <p className="text-muted font-mono text-[11px] mt-0.5" dir="ltr">
                          {r.senderPhone || "—"}
                        </p>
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
                              setSelectedImage(receiptUrl);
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
                        <p className="text-primary-600 dark:text-primary-400 font-mono font-black text-sm">
                          {fmt(Number(s.amount || 0))} ج.م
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
                        <span className="font-mono font-bold text-foreground" dir="ltr">
                          {s.senderPhone || "—"}
                        </span>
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
                              setSelectedImage(receiptUrl);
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
          )}
        </DataTableShell>

        {/* Pagination Bar */}
        {!rowsLoading && rows.length > 0 && (
          <div className="p-4 border-t border-border-ui/70 flex flex-wrap items-center justify-between gap-3 bg-surface/50">
            <p className="text-xs font-bold text-muted font-mono">
              صفحة {meta.page} من {meta.totalPages || 1} • إجمالي {fmt(meta.total)} سجل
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

      {/* Image Preview Modal */}
      {selectedImage &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[99999] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 animate-in fade-in"
            onClick={() => setSelectedImage(null)}
          >
            <div
              className="relative max-w-3xl w-full bg-surface border border-border-ui rounded-2xl p-5 overflow-hidden shadow-2xl space-y-4 text-foreground"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-center pb-3 border-b border-border-ui/70">
                <div className="flex items-center gap-2 font-black text-sm">
                  <CreditCard className="w-4 h-4 text-primary-600" />
                  <span>معاينة إيصال التحويل</span>
                </div>
                <button
                  onClick={() => setSelectedImage(null)}
                  className="w-8 h-8 flex items-center justify-center text-muted hover:text-foreground bg-surface-hover border border-border-ui rounded-full transition-all cursor-pointer"
                  aria-label="إغلاق"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="max-h-[75vh] overflow-y-auto flex items-center justify-center rounded-2xl bg-background/50 border border-border-ui p-4 min-h-[220px]">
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
                  <img
                    src={selectedImage}
                    alt="إيصال الدفع"
                    onError={() => setImageError(true)}
                    className="max-w-full h-auto rounded-xl object-contain shadow-sm"
                  />
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
