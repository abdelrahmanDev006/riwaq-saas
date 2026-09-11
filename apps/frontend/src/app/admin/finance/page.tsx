"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import api from "@/lib/api";
import { resolveStorageUrl } from "@/lib/storage";
import { getTenantHost, getTenantUrl } from "@/lib/tenantUrl";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Clock,
  CheckCircle2,
  XCircle,
  Download,
  RotateCw,
  Search,
  Filter,
  ExternalLink,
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
      return { label: "مقبول", cls: "bg-success-50 dark:bg-success-500/10 text-success-700 dark:text-success-400" };
    case "PENDING":
      return { label: "معلق", cls: "bg-warning-50 dark:bg-warning-500/10 text-warning-700 dark:text-warning-400" };
    case "REJECTED":
      return { label: "مرفوض", cls: "bg-danger-50 dark:bg-danger-500/10 text-danger-700 dark:text-danger-500" };
    case "REFUNDED":
      return { label: "مسترجع", cls: "bg-info-50 dark:bg-info-500/10 text-info-700 dark:text-info-400" };
    default:
      return { label: status, cls: "bg-surface-hover text-muted" };
  }
};

function ChangeChip({ value }: { value: number | null }) {
  if (value === null || value === undefined) {
    return <span className="text-[10px] font-bold text-muted">—</span>;
  }
  const positive = value >= 0;
  return (
    <span
      className={`inline-flex items-center gap-1 text-[10px] font-black px-1.5 py-0.5 rounded-md ${
        positive
          ? "bg-success-50 dark:bg-success-500/10 text-success-600 dark:text-success-400"
          : "bg-danger-50 dark:bg-danger-500/10 text-danger-600 dark:text-danger-400"
      }`}
      title="مقارنة بالشهر السابق"
    >
      {positive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
      {Math.abs(value)}%
    </span>
  );
}

export default function AdminFinancePage() {
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>("students");
  const [rows, setRows] = useState<any[]>([]);
  const [meta, setMeta] = useState({ page: 1, limit: PAGE_SIZE, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [rowsLoading, setRowsLoading] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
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
        <div className="w-16 h-16 border-4 border-primary-500/30 border-t-primary-600 rounded-full animate-spin"></div>
      </div>
    );
  }

  const platform = summary?.platform;
  const academies = summary?.academies;
  const pendingTotal = (platform?.pendingCount || 0) + (academies?.pendingCount || 0);
  const approvedTotal = (platform?.approvedCount || 0) + (academies?.approvedCount || 0);
  const rejectedTotal = (platform?.rejectedCount || 0) + (academies?.rejectedCount || 0);
  const maxMonth = Math.max(...(summary?.months || []).map((m) => Math.max(m.platform, m.academies)), 1);

  const kpiCard = (
    label: string,
    value: string,
    sub: string,
    icon: ReactNode,
    accent: string,
    chip?: ReactNode
  ) => (
    <div className="relative bg-surface border border-border-ui rounded-2xl overflow-hidden">
      <span className={`absolute top-0 inset-x-0 h-0.5 ${accent}`}></span>
      <div className="px-5 py-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-muted font-bold text-[11px]">{label}</p>
          {icon}
        </div>
        <div className="flex items-center gap-2 mt-2">
          <p className="text-xl font-black tabular-nums tracking-tight">{value}</p>
          {chip}
        </div>
        <p className="text-[10px] font-bold text-muted mt-1">{sub}</p>
      </div>
    </div>
  );

  return (
    <div className="space-y-6 pb-16 text-foreground pt-4 animate-in fade-in duration-500">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-black text-primary-600 dark:text-primary-400 mb-1">الرئيسية / المالية</p>
          <h1 className="text-2xl font-black tracking-tight">المالية والتحويلات</h1>
          <p className="text-sm text-muted font-medium mt-1">
            نظرة شاملة على إيرادات اشتراكات المنصة ومبيعات الأكاديميات، مع سجل كامل للتحويلات.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={exportCsv}
            disabled={exporting || rows.length === 0}
            className="px-4 py-2.5 bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-xl text-xs transition-all flex items-center gap-2 disabled:opacity-50"
            title="تصدير النتائج المفلترة إلى Excel/CSV"
          >
            <Download className="w-4 h-4" />
            {exporting ? "جاري التصدير..." : "تصدير CSV"}
          </button>
          <button
            onClick={() => {
              fetchSummary();
              fetchRows(activeTab, meta.page, { status, q: search, from, to });
            }}
            className="px-4 py-2.5 bg-surface border border-border-ui hover:bg-surface-hover text-foreground font-bold rounded-xl text-xs transition-all flex items-center gap-2"
            title="تحديث البيانات"
          >
            <RotateCw className={`w-4 h-4 text-primary-500 ${rowsLoading ? "animate-spin" : ""}`} />
            تحديث
          </button>
        </div>
      </header>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
        {kpiCard(
          "إيرادات اشتراكات المنصة",
          `${fmt(platform?.total)} ج.م`,
          `هذا الشهر: ${fmt(platform?.thisMonth)} ج.م`,
          <Wallet className="w-4 h-4 text-primary-500" />,
          "bg-primary-500/60",
          <ChangeChip value={platform?.changePercent ?? null} />
        )}
        {kpiCard(
          "مبيعات الأكاديميات (الكورسات)",
          `${fmt(academies?.total)} ج.م`,
          `هذا الشهر: ${fmt(academies?.thisMonth)} ج.م`,
          <TrendingUp className="w-4 h-4 text-success-500" />,
          "bg-success-500/60",
          <ChangeChip value={academies?.changePercent ?? null} />
        )}
        {kpiCard(
          "بانتظار المراجعة",
          `${fmt(pendingTotal)}`,
          `طلاب: ${fmt(platform?.pendingCount)} • اشتراكات: ${fmt(academies?.pendingCount)}`,
          <Clock className="w-4 h-4 text-warning-500" />,
          "bg-warning-500/60"
        )}
        {kpiCard(
          "عمليات مقبولة",
          `${fmt(approvedTotal)}`,
          `اشتراكات: ${fmt(platform?.approvedCount)} • مبيعات: ${fmt(academies?.approvedCount)}`,
          <CheckCircle2 className="w-4 h-4 text-success-500" />,
          "bg-success-500/60"
        )}
        {kpiCard(
          "عمليات مرفوضة",
          `${fmt(rejectedTotal)}`,
          `اشتراكات: ${fmt(platform?.rejectedCount)} • مبيعات: ${fmt(academies?.rejectedCount)}`,
          <XCircle className="w-4 h-4 text-danger-500" />,
          "bg-danger-500/60"
        )}
      </div>

      {/* 6-month comparison */}
      <section className="bg-surface border border-border-ui rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-border-ui/60 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-black text-foreground">التدفق المالي — آخر 6 شهور</h2>
            <p className="text-[11px] text-muted font-medium mt-0.5">مقارنة بين اشتراكات المنصة ومبيعات الأكاديميات (إيصالات معتمدة).</p>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-bold text-muted">
            <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-primary-500"></span>اشتراكات</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-success-500"></span>مبيعات</span>
          </div>
        </div>
        <div className="p-5">
          <div className="flex items-end justify-between gap-3 h-40">
            {(summary?.months || []).map((m, i, arr) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-2 min-w-0">
                <div className="flex items-end justify-center gap-1 w-full max-w-14 flex-1">
                  <div
                    className="w-1/2 rounded-t-md bg-primary-500/80 hover:bg-primary-500 transition-colors"
                    style={{ height: `${Math.max((m.platform / maxMonth) * 100, m.platform > 0 ? 8 : 2)}%` }}
                    title={`اشتراكات ${m.label}: ${fmt(m.platform)} ج.م`}
                  ></div>
                  <div
                    className="w-1/2 rounded-t-md bg-success-500/80 hover:bg-success-500 transition-colors"
                    style={{ height: `${Math.max((m.academies / maxMonth) * 100, m.academies > 0 ? 8 : 2)}%` }}
                    title={`مبيعات ${m.label}: ${fmt(m.academies)} ج.م`}
                  ></div>
                </div>
                <span className={`text-[11px] font-bold ${i === arr.length - 1 ? "text-primary-600 dark:text-primary-400" : "text-muted"}`}>
                  {m.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Tabs */}
      <div className="flex items-center gap-1 bg-background border border-border-ui rounded-xl p-1 w-fit">
        <button
          onClick={() => setActiveTab("students")}
          className={`px-4 py-2 rounded-lg text-xs font-black transition-all ${
            activeTab === "students" ? "bg-primary-600 text-white shadow-sm" : "text-muted hover:text-foreground font-bold"
          }`}
        >
          تحويلات الطلاب ({fmt(academies?.pendingCount)} معلق)
        </button>
        <button
          onClick={() => setActiveTab("academies")}
          className={`px-4 py-2 rounded-lg text-xs font-black transition-all ${
            activeTab === "academies" ? "bg-primary-600 text-white shadow-sm" : "text-muted hover:text-foreground font-bold"
          }`}
        >
          اشتراكات الأكاديميات ({fmt(platform?.pendingCount)} معلق)
        </button>
      </div>

      {/* Filters */}
      <section className="bg-surface border border-border-ui rounded-2xl p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex items-center gap-2 text-xs font-black text-muted pb-2.5">
            <Filter className="w-3.5 h-3.5" />
            فلترة
          </div>
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-muted absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                const value = e.target.value;
                setSearch(value);
                if (searchDebounce.current) clearTimeout(searchDebounce.current);
                searchDebounce.current = setTimeout(() => applyFilters({ q: value }), 350);
              }}
              placeholder={activeTab === "students" ? "ابحث باسم الطالب أو الإيميل أو الأكاديمية أو الكورس..." : "ابحث باسم الأكاديمية أو النطاق أو رقم المحول..."}
              className="w-full bg-background border border-border-ui rounded-xl pr-10 pl-4 py-2.5 text-xs text-foreground placeholder:text-muted focus:outline-none focus:border-primary-500"
            />
          </div>
          <select
            value={status}
            onChange={(e) => {
              const value = e.target.value as Status;
              setStatus(value);
              applyFilters({ status: value });
            }}
            className="bg-background border border-border-ui rounded-xl px-3 py-2.5 text-xs font-bold text-foreground focus:outline-none focus:border-primary-500 cursor-pointer"
          >
            <option value="">كل الحالات</option>
            <option value="PENDING">معلق</option>
            <option value="APPROVED">مقبول</option>
            <option value="REJECTED">مرفوض</option>
            <option value="REFUNDED">مسترجع</option>
          </select>
          <div className="flex items-center gap-2">
            <label className="text-[10px] font-bold text-muted">من</label>
            <input
              type="date"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                applyFilters({ from: e.target.value });
              }}
              className="bg-background border border-border-ui rounded-xl px-3 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-primary-500"
            />
            <label className="text-[10px] font-bold text-muted">إلى</label>
            <input
              type="date"
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                applyFilters({ to: e.target.value });
              }}
              className="bg-background border border-border-ui rounded-xl px-3 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-primary-500"
            />
          </div>
          <button
            onClick={resetFilters}
            className="px-3.5 py-2.5 bg-surface-hover hover:bg-border-ui/40 text-muted font-bold rounded-xl text-xs transition-colors"
          >
            تفريغ الفلاتر
          </button>
        </div>
      </section>

      {/* Table */}
      <section className="bg-surface border border-border-ui rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-border-ui/60 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-black text-foreground">
              {activeTab === "students" ? "سجل تحويلات الطلاب" : "سجل اشتراكات الأكاديميات"}
            </h2>
            <p className="text-xs text-muted font-medium mt-0.5">
              {activeTab === "students"
                ? "للعرض والرصد — اعتماد إيصالات الطلاب يتم بواسطة معلم الأكاديمية."
                : "اشتراكات الأكاديميات المدفوعة للمنصة — تُدار من صفحة الاشتراكات."}
            </p>
          </div>
          <span className="px-2.5 py-1 bg-primary-50 dark:bg-primary-500/10 text-primary-700 dark:text-primary-400 border border-primary-200 dark:border-primary-500/30 rounded-full text-[11px] font-black">
            {fmt(meta.total)} سجل
          </span>
        </div>

        <div className="overflow-x-auto">
          {rowsLoading ? (
            <div className="flex h-56 items-center justify-center">
              <div className="w-10 h-10 border-4 border-primary-500/30 border-t-primary-600 rounded-full animate-spin"></div>
            </div>
          ) : rows.length === 0 ? (
            <p className="text-center text-muted font-bold py-12 text-sm">لا توجد سجلات مطابقة للفلاتر الحالية.</p>
          ) : activeTab === "students" ? (
            <table className="w-full text-start min-w-[900px]">
              <thead>
                <tr className="text-muted text-[11px] font-black border-b border-border-ui/60">
                  <th className="py-3 px-4 text-start">الطالب</th>
                  <th className="py-3 px-4 text-start">الأكاديمية</th>
                  <th className="py-3 px-4 text-start">الكورس والمبلغ</th>
                  <th className="py-3 px-4 text-start">تفاصيل الدفع</th>
                  <th className="py-3 px-4 text-start">التاريخ</th>
                  <th className="py-3 px-4 text-center">الإيصال</th>
                  <th className="py-3 px-4 text-center">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-ui/40">
                {rows.map((r) => {
                  const receiptUrl = getStorageUrl(r.receiptImageUrl || r.receiptUrl);
                  const st = statusLabel(r.status);
                  return (
                    <tr key={r.id} className="hover:bg-surface-hover/50 transition-colors">
                      <td className="py-3.5 px-4">
                        <p className="text-foreground font-bold text-sm truncate">
                          {r.student ? `${r.student.firstName || ""} ${r.student.lastName || ""}`.trim() : "طالب"}
                        </p>
                        <p className="text-muted font-bold text-[11px] mt-0.5 truncate" dir="ltr">{r.student?.email || "-"}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="text-foreground font-bold text-xs truncate">{r.tenant?.name || "أكاديمية"}</p>
                        <a
                          href={r.tenant?.subdomain ? getTenantUrl(r.tenant.subdomain) : "#"}
                          target="_blank"
                          rel="noreferrer"
                          className="text-primary-600 dark:text-primary-400 font-bold text-[11px] hover:underline inline-flex items-center gap-1"
                          dir="ltr"
                        >
                          {tenantHost(r.tenant?.subdomain)}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="text-foreground font-bold text-xs truncate">{r.course?.title || "دورة تعليمية"}</p>
                        <p className="text-primary-700 dark:text-primary-400 font-black text-sm mt-0.5">{fmt(Number(r.amount || 0))} ج.م</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="text-foreground font-bold text-[11px]">{r.paymentMethod === "INSTAPAY" ? "إنستا باي" : r.paymentMethod === "BANK_TRANSFER" ? "تحويل بنكي" : "فودافون كاش"}</p>
                        <p className="text-muted font-bold text-[11px] mt-0.5" dir="ltr">{r.senderPhone || "—"}</p>
                        {r.referenceNumber && <p className="text-muted font-bold text-[10px] mt-0.5" dir="ltr">مرجع: {r.referenceNumber}</p>}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="text-foreground font-bold text-[11px]">{fmtDate(r.createdAt)}</p>
                        {r.reviewedAt && <p className="text-muted font-bold text-[10px] mt-0.5">اعتماد: {fmtDate(r.reviewedAt)}</p>}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        {receiptUrl ? (
                          <button
                            onClick={() => setSelectedImage(receiptUrl)}
                            className="px-2.5 py-1.5 bg-primary-50 dark:bg-primary-500/10 hover:bg-primary-100 dark:hover:bg-primary-500/20 text-primary-700 dark:text-primary-400 border border-primary-200 dark:border-primary-500/30 rounded-lg text-[11px] font-bold transition-colors"
                          >
                            عرض الإيصال
                          </button>
                        ) : (
                          <span className="text-muted text-[11px] font-bold">بدون صورة</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${st.cls}`}>
                          {r.status === "PENDING" && <span className="w-1.5 h-1.5 rounded-full bg-warning-500 animate-pulse"></span>}
                          {st.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-start min-w-[950px]">
              <thead>
                <tr className="text-muted text-[11px] font-black border-b border-border-ui/60">
                  <th className="py-3 px-4 text-start">الأكاديمية</th>
                  <th className="py-3 px-4 text-start">الباقة</th>
                  <th className="py-3 px-4 text-start">المبلغ والطريقة</th>
                  <th className="py-3 px-4 text-start">رقم المحول</th>
                  <th className="py-3 px-4 text-start">التاريخ</th>
                  <th className="py-3 px-4 text-center">الإيصال</th>
                  <th className="py-3 px-4 text-center">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-ui/40">
                {rows.map((s) => {
                  const receiptUrl = getStorageUrl(s.receiptImageUrl);
                  const st = statusLabel(s.status);
                  return (
                    <tr key={s.id} className="hover:bg-surface-hover/50 transition-colors">
                      <td className="py-3.5 px-4">
                        <p className="text-foreground font-bold text-sm truncate">{s.subscription?.tenant?.name || "أكاديمية"}</p>
                        <a
                          href={s.subscription?.tenant?.subdomain ? getTenantUrl(s.subscription.tenant.subdomain) : "#"}
                          target="_blank"
                          rel="noreferrer"
                          className="text-primary-600 dark:text-primary-400 font-bold text-[11px] hover:underline inline-flex items-center gap-1"
                          dir="ltr"
                        >
                          {tenantHost(s.subscription?.tenant?.subdomain)}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2.5 py-1 bg-primary-50 dark:bg-primary-500/10 text-primary-700 dark:text-primary-400 border border-primary-200 dark:border-primary-500/30 rounded-full text-[11px] font-black">
                          {s.requestedPlan}
                        </span>
                        <p className="text-[10px] font-bold text-muted mt-1">{s.billingCycle === "YEARLY" ? "سنوي" : "شهري"}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="text-primary-700 dark:text-primary-400 font-black text-sm">{fmt(Number(s.amount || 0))} ج.م</p>
                        <p className="text-muted font-bold text-[11px] mt-0.5">
                          {s.paymentMethod === "INSTAPAY" ? "إنستا باي" : s.paymentMethod === "BANK_TRANSFER" ? "تحويل بنكي" : "فودافون كاش"}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="text-sm font-bold text-foreground" dir="ltr">{s.senderPhone || "—"}</span>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="text-foreground font-bold text-[11px]">{fmtDate(s.createdAt)}</p>
                        {s.reviewedAt && <p className="text-muted font-bold text-[10px] mt-0.5">اعتماد: {fmtDate(s.reviewedAt)}</p>}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        {receiptUrl ? (
                          <button
                            onClick={() => setSelectedImage(receiptUrl)}
                            className="px-2.5 py-1.5 bg-primary-50 dark:bg-primary-500/10 hover:bg-primary-100 dark:hover:bg-primary-500/20 text-primary-700 dark:text-primary-400 border border-primary-200 dark:border-primary-500/30 rounded-lg text-[11px] font-bold transition-colors"
                          >
                            عرض الصورة
                          </button>
                        ) : (
                          <span className="text-muted text-[11px] font-bold">بدون صورة</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${st.cls}`}>
                          {s.status === "PENDING" && <span className="w-1.5 h-1.5 rounded-full bg-warning-500 animate-pulse"></span>}
                          {st.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination */}
        {!rowsLoading && rows.length > 0 && (
          <div className="px-5 py-3.5 border-t border-border-ui/60 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[11px] font-bold text-muted">
              صفحة {meta.page} من {meta.totalPages || 1} • إجمالي {fmt(meta.total)} سجل
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => goToPage(meta.page - 1)}
                disabled={meta.page <= 1}
                className="px-3.5 py-2 bg-surface-hover hover:bg-border-ui/40 text-foreground font-bold rounded-lg text-xs transition-colors disabled:opacity-40"
              >
                السابق
              </button>
              <button
                onClick={() => goToPage(meta.page + 1)}
                disabled={meta.totalPages ? meta.page >= meta.totalPages : rows.length < PAGE_SIZE}
                className="px-3.5 py-2 bg-surface-hover hover:bg-border-ui/40 text-foreground font-bold rounded-lg text-xs transition-colors disabled:opacity-40"
              >
                التالي
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Image Preview Modal */}
      {selectedImage && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-6" onClick={() => setSelectedImage(null)}>
          <div className="relative max-w-3xl w-full bg-surface border border-border-ui rounded-2xl p-4 overflow-hidden shadow-2xl space-y-4 text-foreground" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center px-4 pt-2 border-b border-border-ui/50 pb-3">
              <h3 className="text-base font-black text-foreground">معاينة إيصال التحويل</h3>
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
