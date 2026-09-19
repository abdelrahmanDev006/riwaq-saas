"use client";

import { useCallback, useEffect, useState } from "react";
import api from "@/lib/api";
import { getTenantUrl } from "@/lib/tenantUrl";
import { PageHeader } from "@/components/ui/PageHeader";
import { DataTableShell } from "@/components/ui/DataTableShell";
import Button from "@/components/ui/Button";
import {
  Download,
  RefreshCw,
  BarChart3,
  Table2,
  GraduationCap,
  ExternalLink,
  Building2,
  Wallet,
  Users,
  Clock,
  TrendingUp,
  TrendingDown,
} from "lucide-react";

const PLANS: Record<string, { name: string; color: string }> = {
  FREE: { name: "المجانية", color: "bg-muted/40" },
  BASIC: { name: "الأساسية", color: "bg-blue-500" },
  PRO: { name: "الاحترافية PRO", color: "bg-primary-500" },
  ULTRA: { name: "ULTRA", color: "bg-amber-500" },
};

const PLAN_COLORS: Record<string, string> = {
  FREE: "bg-muted/40 dark:bg-muted/30",
  BASIC: "bg-blue-500",
  PRO: "bg-primary-500",
  ULTRA: "bg-amber-500",
};

interface MonthData {
  label: string;
  revenue: number;
  subscriptionRevenue: number;
  students: number;
  teachers: number;
  tenants: number;
}

interface ReportData {
  months: MonthData[];
  totalRevenue: number;
  totalRevenueAllTime: number;
  totalSubscriptionRevenue: number;
  totalSubscriptionRevenueAllTime: number;
  plansDistribution: Record<string, number>;
  transferSummary: {
    studentTransfers: Record<string, { count: number; amount: number }>;
    academySubscriptions: Record<string, { count: number; amount: number }>;
  };
  topAcademies: {
    id: string;
    name: string;
    subdomain: string;
    plan: string;
    status: string;
    students: number;
    revenue: number;
  }[];
}

const fmt = (n?: number) => (Number(n) || 0).toLocaleString("en-US");

const percentChange = (current: number, previous: number): number | null => {
  if (previous === 0) return current === 0 ? 0 : null;
  return Number((((current - previous) / previous) * 100).toFixed(1));
};

const downloadCsv = (filename: string, headers: string[], rows: (string | number)[][]) => {
  const escape = (value: unknown) => `"${String(value ?? "").replace(/"/g, '""')}"`;
  const csv = "\uFEFF" + [headers.join(","), ...rows.map((row) => row.map(escape).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};

export default function AdminReportsPage() {
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [monthsCount, setMonthsCount] = useState(6);
  const [view, setView] = useState<"chart" | "table">("chart");

  const fetchReports = useCallback(async (months: number, quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const res = await api.get(`/admin/reports?months=${months}${quiet ? "&fresh=1" : ""}`);
      setData(res.data.reports);
    } catch (error) {
      console.error("Failed to fetch reports", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchReports(monthsCount);
  }, [monthsCount, fetchReports]);

  if (loading || !data) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="w-12 h-12 rounded-2xl border-2 border-primary-500/20 border-t-primary-600 animate-spin" />
      </div>
    );
  }

  const maxRevenue = Math.max(...data.months.map((m) => Math.max(m.revenue, m.subscriptionRevenue)), 1);
  const maxUsers = Math.max(...data.months.map((m) => Math.max(m.students, m.teachers)), 1);
  const totalStudents = data.months.reduce((s, m) => s + m.students, 0);
  const totalPlans = Object.values(data.plansDistribution).reduce((s, c) => s + c, 0);
  const pendingStudent = data.transferSummary.studentTransfers["PENDING"]?.count || 0;
  const pendingSubscriptions = data.transferSummary.academySubscriptions["PENDING"]?.count || 0;
  const totalTransfers =
    Object.values(data.transferSummary.studentTransfers).reduce((s, t) => s + t.count, 0) +
    Object.values(data.transferSummary.academySubscriptions).reduce((s, t) => s + t.count, 0);

  const lastMonth = data.months[data.months.length - 1];
  const prevMonth = data.months[data.months.length - 2];
  const platformChange = percentChange(lastMonth?.subscriptionRevenue || 0, prevMonth?.subscriptionRevenue || 0);
  const academiesChange = percentChange(lastMonth?.revenue || 0, prevMonth?.revenue || 0);
  const studentsChange = percentChange(lastMonth?.students || 0, prevMonth?.students || 0);
  const grandTotal = (data.totalRevenueAllTime || 0) + (data.totalSubscriptionRevenueAllTime || 0);

  const topAcademies = [...(data.topAcademies || [])]
    .filter((t) => t.revenue > 0)
    .sort((a, b) => b.revenue - a.revenue || b.students - a.students);
  const maxTopRevenue = Math.max(...topAcademies.map((a) => a.revenue), 1);

  const exportMonthlyCsv = () => {
    downloadCsv(
      `riwaq-monthly-report-${new Date().toISOString().slice(0, 10)}.csv`,
      ["الشهر", "إيرادات الاشتراكات", "مبيعات الأكاديميات", "الإجمالي", "طلاب جدد", "معلمون جدد", "أكاديميات جديدة"],
      data.months.map((m) => [
        m.label,
        m.subscriptionRevenue,
        m.revenue,
        m.subscriptionRevenue + m.revenue,
        m.students,
        m.teachers,
        m.tenants,
      ])
    );
  };

  const exportTopAcademiesCsv = () => {
    downloadCsv(
      `riwaq-top-academies-${new Date().toISOString().slice(0, 10)}.csv`,
      ["الترتيب", "الأكاديمية", "النطاق", "الباقة", "الحالة", "الطلاب", "الإيرادات"],
      topAcademies.map((t, i) => [i + 1, t.name, t.subdomain, PLANS[t.plan]?.name || t.plan, t.status, t.students, t.revenue])
    );
  };

  return (
    <div className="space-y-8 pb-16 text-foreground animate-in fade-in duration-300">
      <PageHeader
        title="تقارير الأداء والنمو"
        description={`إيرادات المنصة ومبيعات الأكاديميات ونمو الأعضاء خلال آخر ${monthsCount} شهور مع إمكانية التصدير.`}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1 bg-surface-hover border border-border-ui rounded-xl p-1">
              {[3, 6, 12].map((m) => (
                <button
                  key={m}
                  onClick={() => setMonthsCount(m)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                    monthsCount === m
                      ? "bg-primary-600 text-white shadow-xs"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  {m} شهور
                </button>
              ))}
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setRefreshing(true);
                fetchReports(monthsCount, true);
              }}
              disabled={refreshing}
              title="تحديث التقارير"
            >
              <RefreshCw className={`w-4 h-4 text-primary-600 ${refreshing ? "animate-spin" : ""}`} />
              <span>تحديث</span>
            </Button>
          </div>
        }
      />

      {/* Executive Metric Cards (4 Balanced Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: إيرادات اشتراكات المنصة */}
        <div className="bg-surface border border-border-ui/80 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-muted">اشتراكات المنصة (كل الوقت)</span>
              <div className="w-9 h-9 rounded-xl bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center shrink-0">
                <Building2 className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-1.5">
              <span className="text-2xl font-black text-foreground tracking-tight" dir="ltr">
                {fmt(data.totalSubscriptionRevenueAllTime)}
              </span>
              <span className="text-xs font-bold text-muted">ج.م</span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-border-ui/60 flex items-center justify-between text-xs">
            <span className="text-muted font-medium">
              خلال المدة: <strong className="text-foreground" dir="ltr">{fmt(data.totalSubscriptionRevenue)}</strong> ج.م
            </span>
            {platformChange !== null && (
              <span
                className={`inline-flex items-center gap-0.5 text-[11px] font-black px-2 py-0.5 rounded-full ${
                  platformChange >= 0
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                    : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                }`}
                dir="ltr"
              >
                {platformChange >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                {platformChange >= 0 ? "+" : ""}
                {platformChange}%
              </span>
            )}
          </div>
        </div>

        {/* Card 2: مبيعات الأكاديميات */}
        <div className="bg-surface border border-border-ui/80 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-muted">مبيعات الأكاديميات (الكورسات)</span>
              <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <GraduationCap className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-1.5">
              <span className="text-2xl font-black text-foreground tracking-tight" dir="ltr">
                {fmt(data.totalRevenueAllTime)}
              </span>
              <span className="text-xs font-bold text-muted">ج.م</span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-border-ui/60 flex items-center justify-between text-xs">
            <span className="text-muted font-medium">
              خلال المدة: <strong className="text-foreground" dir="ltr">{fmt(data.totalRevenue)}</strong> ج.م
            </span>
            {academiesChange !== null && (
              <span
                className={`inline-flex items-center gap-0.5 text-[11px] font-black px-2 py-0.5 rounded-full ${
                  academiesChange >= 0
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                    : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                }`}
                dir="ltr"
              >
                {academiesChange >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                {academiesChange >= 0 ? "+" : ""}
                {academiesChange}%
              </span>
            )}
          </div>
        </div>

        {/* Card 3: إجمالي الإيرادات الكلية */}
        <div className="bg-surface border border-border-ui/80 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-muted">إجمالي الإيرادات الكلية</span>
              <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <Wallet className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-1.5">
              <span className="text-2xl font-black text-foreground tracking-tight" dir="ltr">
                {fmt(grandTotal)}
              </span>
              <span className="text-xs font-bold text-muted">ج.م</span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-border-ui/60 text-xs text-muted font-medium">
            اشتراكات + مبيعات المعلمين (تاريخي)
          </div>
        </div>

        {/* Card 4: الطلاب الجدد والعمليات المعلقة */}
        <div className="bg-surface border border-border-ui/80 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-muted">الطلاب الجدد والعمليات</span>
              <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <Users className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-black text-foreground tracking-tight" dir="ltr">
                {fmt(totalStudents)}
              </span>
              <span className="text-xs font-bold text-muted">طالب جديد</span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-border-ui/60 flex items-center justify-between text-xs text-muted font-medium">
            <span>{fmt(totalTransfers)} تحويل كلي</span>
            {pendingStudent + pendingSubscriptions > 0 ? (
              <span className="font-bold text-amber-600 dark:text-amber-400">
                {fmt(pendingStudent + pendingSubscriptions)} معلق
              </span>
            ) : (
              <span className="font-bold text-emerald-600">كل العمليات معتمدة</span>
            )}
          </div>
        </div>
      </div>

      {/* Revenue + Growth Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Revenue by month */}
        <section className="bg-surface border border-border-ui/80 rounded-2xl p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-ui/60 pb-4">
            <div>
              <h2 className="text-base font-black text-foreground">الإيرادات الشهرية</h2>
              <p className="text-xs text-muted font-medium mt-0.5">إيصالات وتحويلات معتمدة فقط</p>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-3 text-xs font-black">
                <span className="inline-flex items-center gap-1.5 text-primary-600">
                  <span className="w-2.5 h-2.5 rounded-full bg-primary-500" />
                  اشتراكات
                </span>
                <span className="inline-flex items-center gap-1.5 text-emerald-600">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  مبيعات
                </span>
              </div>
              <button
                onClick={exportMonthlyCsv}
                className="p-2 rounded-xl bg-surface-hover hover:bg-border-ui/40 text-muted transition-colors"
                title="تصدير الجدول الشهري CSV"
              >
                <Download className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex items-end justify-between gap-2 h-48 pt-2">
            {data.months.map((m, i) => {
              const isCurrent = i === data.months.length - 1;
              return (
                <div key={i} className="flex-1 flex flex-col items-center gap-2 min-w-0">
                  <span className="text-[10px] font-black text-muted font-mono truncate max-w-full">
                    {m.revenue + m.subscriptionRevenue > 0 ? fmt(m.revenue + m.subscriptionRevenue) : ""}
                  </span>
                  <div className="flex items-end justify-center gap-1 w-full max-w-14 flex-1">
                    <div
                      className={`w-1/2 rounded-t-xl transition-all ${
                        isCurrent
                          ? "bg-primary-600 shadow-xs"
                          : "bg-primary-500/50 hover:bg-primary-500/70"
                      }`}
                      style={{
                        height: `${Math.max(
                          (m.subscriptionRevenue / maxRevenue) * 100,
                          m.subscriptionRevenue > 0 ? 8 : 2
                        )}%`,
                      }}
                      title={`اشتراكات ${m.label}: ${fmt(m.subscriptionRevenue)} ج.م`}
                    />
                    <div
                      className={`w-1/2 rounded-t-xl transition-all ${
                        isCurrent
                          ? "bg-emerald-600 shadow-xs"
                          : "bg-emerald-500/50 hover:bg-emerald-500/70"
                      }`}
                      style={{
                        height: `${Math.max((m.revenue / maxRevenue) * 100, m.revenue > 0 ? 8 : 2)}%`,
                      }}
                      title={`مبيعات ${m.label}: ${fmt(m.revenue)} ج.م`}
                    />
                  </div>
                  <span
                    className={`text-[11px] font-black ${
                      isCurrent ? "text-primary-600 dark:text-primary-400" : "text-muted"
                    }`}
                  >
                    {m.label}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Users growth */}
        <section className="bg-surface border border-border-ui rounded-2xl p-6 shadow-xs space-y-5">
          <div className="flex items-center justify-between gap-2 border-b border-border-ui/60 pb-4">
            <div>
              <h2 className="text-base font-black text-foreground">نمو الأعضاء بالمنصة</h2>
              <p className="text-xs text-muted font-medium mt-0.5">تسجيل الطلاب والمعلمين الجدد شهرياً</p>
            </div>
            <div className="flex items-center gap-3 text-xs font-black">
              <span className="inline-flex items-center gap-1.5 text-blue-600">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                طلاب
              </span>
              <span className="inline-flex items-center gap-1.5 text-indigo-600">
                <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
                معلمين
              </span>
            </div>
          </div>

          <div className="flex items-end justify-between gap-2 h-48 pt-2">
            {data.months.map((m, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-2 min-w-0">
                <span className="text-[10px] font-black text-muted font-mono">{m.students + m.teachers}</span>
                <div className="flex items-end justify-center gap-1 w-full max-w-14 flex-1">
                  <div
                    className="w-1/2 rounded-t-xl bg-blue-500/80 hover:bg-blue-500 transition-colors"
                    style={{ height: `${Math.max((m.students / maxUsers) * 100, m.students > 0 ? 8 : 2)}%` }}
                    title={`طلاب ${m.label}: ${m.students}`}
                  />
                  <div
                    className="w-1/2 rounded-t-xl bg-indigo-500/80 hover:bg-indigo-500 transition-colors"
                    style={{ height: `${Math.max((m.teachers / maxUsers) * 100, m.teachers > 0 ? 8 : 2)}%` }}
                    title={`معلمين ${m.label}: ${m.teachers}`}
                  />
                </div>
                <span className="text-[11px] font-black text-muted">{m.label}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Monthly Details Switcher Section */}
      <section className="bg-surface border border-border-ui rounded-2xl overflow-hidden shadow-xs">
        <div className="p-5 border-b border-border-ui/70 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-black text-foreground">التفاصيل الشهرية المفصلة</h2>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-surface-hover/70 border border-border-ui rounded-xl p-1">
              <button
                onClick={() => setView("chart")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                  view === "chart"
                    ? "bg-primary-600 text-white shadow-xs"
                    : "text-muted hover:text-foreground"
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>كروت</span>
              </button>
              <button
                onClick={() => setView("table")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                  view === "table"
                    ? "bg-primary-600 text-white shadow-xs"
                    : "text-muted hover:text-foreground"
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                <span>جدول</span>
              </button>
            </div>
            <button
              onClick={exportMonthlyCsv}
              className="px-3.5 py-2 bg-surface hover:bg-surface-hover border border-border-ui text-foreground font-bold rounded-xl text-xs transition-colors inline-flex items-center gap-1.5"
              title="تصدير CSV"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تصدير</span>
            </button>
          </div>
        </div>

        {view === "chart" ? (
          <div className="p-6 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
            {data.months.map((m, i) => (
              <div key={i} className="bg-surface-hover/50 border border-border-ui rounded-xl p-4 space-y-2.5">
                <p className="text-xs font-black text-foreground">{m.label}</p>
                <div className="space-y-1.5 text-[11px] font-bold">
                  <div className="flex justify-between gap-2">
                    <span className="text-muted">اشتراكات</span>
                    <span className="font-mono text-primary-600 dark:text-primary-400 font-black">
                      {fmt(m.subscriptionRevenue)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted">مبيعات</span>
                    <span className="font-mono text-emerald-600 dark:text-emerald-400 font-black">
                      {fmt(m.revenue)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 border-t border-border-ui/60 pt-1.5">
                    <span className="text-muted font-black">الإجمالي</span>
                    <span className="font-mono font-black text-foreground">
                      {fmt(m.revenue + m.subscriptionRevenue)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 pt-1 border-t border-border-ui/40 text-[10px]">
                    <span className="text-muted">طلاب</span>
                    <span className="font-mono">{m.students}</span>
                  </div>
                  <div className="flex justify-between gap-2 text-[10px]">
                    <span className="text-muted">معلمين</span>
                    <span className="font-mono">{m.teachers}</span>
                  </div>
                  <div className="flex justify-between gap-2 text-[10px]">
                    <span className="text-muted">أكاديميات</span>
                    <span className="font-mono">{m.tenants}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <DataTableShell label="الأداء المالي والنمو الشهري">
            <table className="w-full text-start min-w-[750px]">
              <thead>
                <tr className="text-muted text-[11px] font-black border-b border-border-ui/70 bg-surface-hover/30">
                  <th className="py-3.5 px-5 text-start">الشهر</th>
                  <th className="py-3.5 px-5 text-start">إيرادات الاشتراكات</th>
                  <th className="py-3.5 px-5 text-start">مبيعات الأكاديميات</th>
                  <th className="py-3.5 px-5 text-start">الإجمالي</th>
                  <th className="py-3.5 px-5 text-center">طلاب جدد</th>
                  <th className="py-3.5 px-5 text-center">معلمون جدد</th>
                  <th className="py-3.5 px-5 text-center">أكاديميات جديدة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-ui/50 text-xs font-medium">
                {data.months.map((m, i) => (
                  <tr key={i} className="hover:bg-surface-hover/40 transition-colors">
                    <td className="py-4 px-5 text-sm font-black text-foreground">{m.label}</td>
                    <td className="py-4 px-5 font-mono font-black text-primary-600 dark:text-primary-400">
                      {fmt(m.subscriptionRevenue)} ج.م
                    </td>
                    <td className="py-4 px-5 font-mono font-black text-emerald-600 dark:text-emerald-400">
                      {fmt(m.revenue)} ج.م
                    </td>
                    <td className="py-4 px-5 font-mono font-black text-foreground">
                      {fmt(m.revenue + m.subscriptionRevenue)} ج.م
                    </td>
                    <td className="py-4 px-5 text-center font-mono font-bold">{m.students}</td>
                    <td className="py-4 px-5 text-center font-mono font-bold">{m.teachers}</td>
                    <td className="py-4 px-5 text-center font-mono font-bold">{m.tenants}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataTableShell>
        )}
      </section>

      {/* Plans distribution & Top academies */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Plans Distribution */}
        <section className="bg-surface border border-border-ui rounded-2xl p-6 shadow-xs space-y-5">
          <div className="flex items-center justify-between gap-2 border-b border-border-ui/60 pb-4">
            <div>
              <h2 className="text-base font-black text-foreground">توزيع باقات المستأجرين</h2>
              <p className="text-xs text-muted font-medium mt-0.5">نسبة وتناسب الاشتراكات عبر المنصة</p>
            </div>
            <span className="text-xs font-black font-mono bg-surface-hover px-2.5 py-1 rounded-lg border border-border-ui">
              {totalPlans} أكاديمية
            </span>
          </div>
          <div className="space-y-4">
            {(["FREE", "BASIC", "PRO", "ULTRA"] as const).map((plan) => {
              const count = data.plansDistribution[plan] || 0;
              const pct = totalPlans > 0 ? Math.round((count / totalPlans) * 100) : 0;
              return (
                <div key={plan} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-black text-foreground">{PLANS[plan].name}</span>
                    <span className="font-mono font-black text-muted">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-surface-hover overflow-hidden">
                    <div
                      className={`h-full rounded-full ${PLAN_COLORS[plan]} transition-all`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Top Academies */}
        <section className="bg-surface border border-border-ui rounded-2xl p-6 shadow-xs space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-ui/60 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-black text-foreground">الأعلى إيراداً</h2>
                <span className="text-[10px] font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                  {topAcademies.length} أكاديمية
                </span>
              </div>
              <p className="text-xs text-muted font-medium mt-0.5">أكاديميات حققت مبيعات كورسات معتمدة</p>
            </div>
            {topAcademies.length > 0 && (
              <button
                onClick={exportTopAcademiesCsv}
                className="p-2 rounded-xl bg-surface-hover hover:bg-border-ui/40 text-muted transition-colors"
                title="تصدير القائمة CSV"
              >
                <Download className="w-4 h-4" />
              </button>
            )}
          </div>

          {topAcademies.length > 0 && (
            <div className="flex items-center justify-between text-[11px] font-black text-muted px-2 pb-1 border-b border-border-ui/40">
              <span>الأكاديمية والترتيب</span>
              <div className="flex items-center gap-6 sm:gap-10">
                <span>الطلاب</span>
                <span className="w-24 text-end">إيراد المبيعات</span>
              </div>
            </div>
          )}

          <div className="divide-y divide-border-ui/50">
            {topAcademies.length === 0 ? (
              <p className="text-center text-muted font-bold py-12 text-sm">لا توجد مبيعات كورسات معتمدة حتى الآن.</p>
            ) : (
              topAcademies.map((t, i) => (
                <div key={t.id} className="flex items-center gap-3 py-3 hover:bg-surface-hover/40 transition-colors rounded-xl px-2">
                  <span
                    className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black shrink-0 ${
                      i === 0
                        ? "bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 ring-2 ring-amber-500/10 shadow-xs"
                        : i === 1
                        ? "bg-slate-400/15 text-slate-700 dark:text-slate-300 border border-slate-400/30 ring-1 ring-slate-400/10"
                        : i === 2
                        ? "bg-orange-500/15 text-orange-700 dark:text-orange-400 border border-orange-500/30"
                        : "bg-surface-hover text-muted border border-border-ui/50"
                    }`}
                    title={i === 0 ? "المركز الأول" : i === 1 ? "المركز الثاني" : i === 2 ? "المركز الثالث" : `المركز ${i + 1}`}
                  >
                    {i === 0 ? "🥇 1" : i === 1 ? "🥈 2" : i === 2 ? "🥉 3" : i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <bdi className="text-xs font-black text-foreground truncate block max-w-[180px] sm:max-w-xs" title={t.name}>
                        {t.name}
                      </bdi>
                      <span
                        className={`text-[9px] font-black px-1.5 py-0.5 rounded text-white shrink-0 ${
                          PLAN_COLORS[t.plan] || "bg-muted"
                        }`}
                      >
                        {PLANS[t.plan]?.name || t.plan}
                      </span>
                    </div>
                    <a
                      href={getTenantUrl(t.subdomain)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] text-primary-600 dark:text-primary-400 font-mono font-bold truncate hover:underline inline-flex items-center gap-1"
                      dir="ltr"
                    >
                      <span>{t.subdomain}</span>
                      <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  </div>
                  <div className="text-center shrink-0 px-2.5 py-1 rounded-lg bg-surface-hover/70 border border-border-ui/60">
                    <span className="text-xs font-mono font-black text-foreground">{fmt(t.students)}</span>
                    <span className="text-[10px] font-bold text-muted ms-1">طالب</span>
                  </div>
                  <div className="text-end shrink-0 min-w-[110px] flex flex-col items-end">
                    <div className="flex items-baseline gap-1" dir="ltr">
                      <span className="text-xs font-mono font-black text-emerald-600 dark:text-emerald-400">
                        {fmt(t.revenue)}
                      </span>
                      <span className="text-[10px] font-bold text-muted">ج.م</span>
                    </div>
                    <div className="w-20 h-1.5 rounded-full bg-surface-hover mt-1.5 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all"
                        style={{ width: `${Math.max(Math.round((t.revenue / maxTopRevenue) * 100), 8)}%` }}
                        title={`${Math.round((t.revenue / maxTopRevenue) * 100)}% من إجمالي المتصدر`}
                      />
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      <p className="text-[11px] font-bold text-muted text-center inline-flex items-center gap-2 w-full justify-center">
        <GraduationCap className="w-4 h-4 text-primary-600" />
        <span>الأرقام محسوبة من الإيصالات المعتمدة فقط، ويُنسب الإيراد لشهر الاعتماد المالي.</span>
      </p>
    </div>
  );
}
