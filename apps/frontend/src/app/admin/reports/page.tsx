"use client";

import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";
import api from "@/lib/api";
import { getTenantUrl } from "@/lib/tenantUrl";
import {
  Download,
  RefreshCw,
  BarChart3,
  Table2,
  TrendingUp,
  TrendingDown,
  Clock,
  Wallet,
  Users,
  GraduationCap,
} from "lucide-react";

const PLANS: Record<string, { name: string; color: string }> = {
  FREE: { name: "المجانية", color: "bg-muted/40" },
  BASIC: { name: "الأساسية", color: "bg-info-500" },
  PRO: { name: "الاحترافية PRO", color: "bg-primary-500" },
  ULTRA: { name: "ULTRA", color: "bg-warning-500" },
};

const PLAN_COLORS: Record<string, string> = {
  FREE: "bg-muted/40 dark:bg-muted/30",
  BASIC: "bg-info-500",
  PRO: "bg-primary-500",
  ULTRA: "bg-warning-500",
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

const fmt = (n?: number) => (n || 0).toLocaleString("ar-EG");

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
        <div className="w-16 h-16 border-4 border-primary-500/30 border-t-primary-600 rounded-full animate-spin"></div>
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

  const changeChip = (value: number | null) => {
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
  };

  const kpiCard = (label: string, value: string, sub: string, icon: ReactNode, accent: string, chip?: ReactNode) => (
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
      ["الأكاديمية", "النطاق", "الباقة", "الحالة", "الطلاب", "الإيرادات"],
      data.topAcademies.map((t) => [t.name, t.subdomain, PLANS[t.plan]?.name || t.plan, t.status, t.students, t.revenue])
    );
  };

  return (
    <div className="space-y-6 pb-16 text-foreground pt-4 animate-in fade-in duration-500">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-black text-primary-600 dark:text-primary-400 mb-1">الرئيسية / التقارير</p>
          <h1 className="text-2xl font-black tracking-tight">تقارير المنصة</h1>
          <p className="text-sm text-muted font-medium mt-1">
            إيرادات المنصة ومبيعات الأكاديميات ونمو الأعضاء خلال آخر {monthsCount} شهور — مع إمكانية التصدير.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 bg-background border border-border-ui rounded-xl p-1">
            {[3, 6, 12].map((m) => (
              <button
                key={m}
                onClick={() => setMonthsCount(m)}
                className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all ${
                  monthsCount === m ? "bg-primary-600 text-white" : "text-muted hover:text-foreground"
                }`}
              >
                {m} شهور
              </button>
            ))}
          </div>
          <button
            onClick={() => {
              setRefreshing(true);
              fetchReports(monthsCount, true);
            }}
            disabled={refreshing}
            className="px-4 py-2.5 bg-surface border border-border-ui hover:bg-surface-hover text-foreground font-bold rounded-xl text-xs transition-all flex items-center gap-2 disabled:opacity-50"
            title="تحديث التقارير"
          >
            <RefreshCw className={`w-4 h-4 text-primary-500 ${refreshing ? "animate-spin" : ""}`} />
            تحديث
          </button>
        </div>
      </header>

      {/* KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
        {kpiCard(
          "إيرادات اشتراكات المنصة",
          `${fmt(data.totalSubscriptionRevenueAllTime)} ج.م`,
          `خلال المدة: ${fmt(data.totalSubscriptionRevenue)} ج.م`,
          <Wallet className="w-4 h-4 text-primary-500" />,
          "bg-primary-500/60",
          changeChip(platformChange)
        )}
        {kpiCard(
          "مبيعات الأكاديميات",
          `${fmt(data.totalRevenueAllTime)} ج.م`,
          `خلال المدة: ${fmt(data.totalRevenue)} ج.م`,
          <TrendingUp className="w-4 h-4 text-success-500" />,
          "bg-success-500/60",
          changeChip(academiesChange)
        )}
        {kpiCard(
          "إجمالي الإيرادات الكلية",
          `${fmt(grandTotal)} ج.م`,
          "اشتراكات + مبيعات (كل الوقت)",
          <BarChart3 className="w-4 h-4 text-info-500" />,
          "bg-info-500/60"
        )}
        {kpiCard(
          "طلاب جدد خلال المدة",
          fmt(totalStudents),
          `${fmt(totalTransfers)} عملية تحويل مسجلة`,
          <Users className="w-4 h-4 text-secondary-500" />,
          "bg-secondary-500/60",
          changeChip(studentsChange)
        )}
        {kpiCard(
          "بانتظار المراجعة",
          fmt(pendingStudent + pendingSubscriptions),
          `طلاب: ${fmt(pendingStudent)} • اشتراكات: ${fmt(pendingSubscriptions)}`,
          <Clock className="w-4 h-4 text-warning-500" />,
          "bg-warning-500/60"
        )}
      </div>

      {/* Revenue + Growth */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Revenue by month */}
        <section className="bg-surface border border-border-ui rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-border-ui/60 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-black text-foreground">الإيرادات الشهرية</h2>
              <p className="text-[11px] text-muted font-bold mt-0.5">إيصالات معتمدة فقط</p>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-3 text-[11px] font-bold text-muted">
                <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-primary-500"></span>اشتراكات</span>
                <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-success-500"></span>مبيعات</span>
              </div>
              <button
                onClick={exportMonthlyCsv}
                className="p-2 rounded-lg bg-surface-hover hover:bg-border-ui/40 text-muted transition-colors"
                title="تصدير الجدول الشهري CSV"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <div className="p-5">
            <div className="flex items-end justify-between gap-1.5 h-44">
              {data.months.map((m, i) => {
                const isCurrent = i === data.months.length - 1;
                return (
                  <div key={i} className="flex-1 flex flex-col items-center gap-2 min-w-0">
                    <span className="text-[9px] font-black text-muted tabular-nums truncate max-w-full">
                      {m.revenue + m.subscriptionRevenue > 0 ? fmt(m.revenue + m.subscriptionRevenue) : ""}
                    </span>
                    <div className="flex items-end justify-center gap-1 w-full max-w-12 flex-1">
                      <div
                        className={`w-1/2 rounded-t-md transition-colors ${isCurrent ? "bg-primary-500" : "bg-primary-500/50 hover:bg-primary-500/70"}`}
                        style={{ height: `${Math.max((m.subscriptionRevenue / maxRevenue) * 100, m.subscriptionRevenue > 0 ? 8 : 2)}%` }}
                        title={`اشتراكات ${m.label}: ${fmt(m.subscriptionRevenue)} ج.م`}
                      ></div>
                      <div
                        className={`w-1/2 rounded-t-md transition-colors ${isCurrent ? "bg-success-500" : "bg-success-500/50 hover:bg-success-500/70"}`}
                        style={{ height: `${Math.max((m.revenue / maxRevenue) * 100, m.revenue > 0 ? 8 : 2)}%` }}
                        title={`مبيعات ${m.label}: ${fmt(m.revenue)} ج.م`}
                      ></div>
                    </div>
                    <span className={`text-[11px] font-bold ${isCurrent ? "text-primary-600 dark:text-primary-400" : "text-muted"}`}>{m.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Users growth */}
        <section className="bg-surface border border-border-ui rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-border-ui/60 flex items-center justify-between gap-2">
            <h2 className="text-base font-black text-foreground">نمو الأعضاء</h2>
            <div className="flex items-center gap-3 text-[11px] font-bold text-muted">
              <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-info-500"></span>طلاب</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-secondary-500"></span>معلمين</span>
            </div>
          </div>
          <div className="p-5">
            <div className="flex items-end justify-between gap-2 h-44">
              {data.months.map((m, i) => (
                <div key={i} className="flex-1 flex flex-col items-center gap-2 min-w-0">
                  <span className="text-[10px] font-black text-muted tabular-nums">{m.students + m.teachers}</span>
                  <div className="flex items-end justify-center gap-1 w-full max-w-12 flex-1">
                    <div
                      className="w-1/3 max-w-3 rounded-t-md bg-info-500/80"
                      style={{ height: `${Math.max((m.students / maxUsers) * 100, m.students > 0 ? 8 : 2)}%` }}
                      title={`طلاب ${m.label}: ${m.students}`}
                    ></div>
                    <div
                      className="w-1/3 max-w-3 rounded-t-md bg-secondary-500/80"
                      style={{ height: `${Math.max((m.teachers / maxUsers) * 100, m.teachers > 0 ? 8 : 2)}%` }}
                      title={`معلمين ${m.label}: ${m.teachers}`}
                    ></div>
                  </div>
                  <span className="text-[11px] font-bold text-muted">{m.label}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* View toggle + monthly table */}
      <section className="bg-surface border border-border-ui rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-border-ui/60 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-black text-foreground">التفاصيل الشهرية</h2>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-background border border-border-ui rounded-lg p-0.5">
              <button
                onClick={() => setView("chart")}
                className={`px-3 py-1.5 rounded-md text-xs font-bold inline-flex items-center gap-1.5 transition-all ${view === "chart" ? "bg-primary-600 text-white" : "text-muted hover:text-foreground"}`}
              >
                <BarChart3 className="w-3.5 h-3.5" /> رسم بياني
              </button>
              <button
                onClick={() => setView("table")}
                className={`px-3 py-1.5 rounded-md text-xs font-bold inline-flex items-center gap-1.5 transition-all ${view === "table" ? "bg-primary-600 text-white" : "text-muted hover:text-foreground"}`}
              >
                <Table2 className="w-3.5 h-3.5" /> جدول
              </button>
            </div>
            <button
              onClick={exportMonthlyCsv}
              className="px-3 py-2 bg-surface border border-border-ui hover:bg-surface-hover text-foreground font-bold rounded-lg text-xs transition-colors inline-flex items-center gap-1.5"
              title="تصدير CSV"
            >
              <Download className="w-3.5 h-3.5" /> تصدير
            </button>
          </div>
        </div>

        {view === "chart" ? (
          <div className="p-5 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
            {data.months.map((m, i) => (
              <div key={i} className="bg-background border border-border-ui rounded-xl p-3.5 space-y-2">
                <p className="text-xs font-black text-foreground">{m.label}</p>
                <div className="space-y-1 text-[11px] font-bold">
                  <p className="flex justify-between gap-2"><span className="text-muted">اشتراكات</span><span className="tabular-nums text-primary-600 dark:text-primary-400">{fmt(m.subscriptionRevenue)}</span></p>
                  <p className="flex justify-between gap-2"><span className="text-muted">مبيعات</span><span className="tabular-nums text-success-600 dark:text-success-400">{fmt(m.revenue)}</span></p>
                  <p className="flex justify-between gap-2 border-t border-border-ui/50 pt-1"><span className="text-muted">الإجمالي</span><span className="tabular-nums">{fmt(m.revenue + m.subscriptionRevenue)}</span></p>
                  <p className="flex justify-between gap-2"><span className="text-muted">طلاب</span><span className="tabular-nums">{m.students}</span></p>
                  <p className="flex justify-between gap-2"><span className="text-muted">معلمين</span><span className="tabular-nums">{m.teachers}</span></p>
                  <p className="flex justify-between gap-2"><span className="text-muted">أكاديميات</span><span className="tabular-nums">{m.tenants}</span></p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start min-w-[750px]">
              <thead>
                <tr className="text-muted text-[11px] font-black border-b border-border-ui/60">
                  <th className="py-3 px-4 text-start">الشهر</th>
                  <th className="py-3 px-4 text-start">إيرادات الاشتراكات</th>
                  <th className="py-3 px-4 text-start">مبيعات الأكاديميات</th>
                  <th className="py-3 px-4 text-start">الإجمالي</th>
                  <th className="py-3 px-4 text-center">طلاب جدد</th>
                  <th className="py-3 px-4 text-center">معلمون جدد</th>
                  <th className="py-3 px-4 text-center">أكاديميات جديدة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-ui/40">
                {data.months.map((m, i) => (
                  <tr key={i} className="hover:bg-surface-hover/50 transition-colors">
                    <td className="py-3 px-4 text-sm font-black text-foreground">{m.label}</td>
                    <td className="py-3 px-4 text-sm font-bold tabular-nums text-primary-600 dark:text-primary-400">{fmt(m.subscriptionRevenue)} ج.م</td>
                    <td className="py-3 px-4 text-sm font-bold tabular-nums text-success-600 dark:text-success-400">{fmt(m.revenue)} ج.م</td>
                    <td className="py-3 px-4 text-sm font-black tabular-nums text-foreground">{fmt(m.revenue + m.subscriptionRevenue)} ج.م</td>
                    <td className="py-3 px-4 text-center text-sm font-bold tabular-nums">{m.students}</td>
                    <td className="py-3 px-4 text-center text-sm font-bold tabular-nums">{m.teachers}</td>
                    <td className="py-3 px-4 text-center text-sm font-bold tabular-nums">{m.tenants}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Plans distribution + Top academies */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Plans */}
        <section className="bg-surface border border-border-ui rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-border-ui/60 flex items-center justify-between gap-2">
            <h2 className="text-base font-black text-foreground">توزيع الباقات</h2>
            <span className="text-[11px] font-bold text-muted">{totalPlans} أكاديمية</span>
          </div>
          <div className="p-5 space-y-4">
            {(["FREE", "BASIC", "PRO", "ULTRA"] as const).map((plan) => {
              const count = data.plansDistribution[plan] || 0;
              const pct = totalPlans > 0 ? Math.round((count / totalPlans) * 100) : 0;
              return (
                <div key={plan}>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-sm font-bold text-foreground">{PLANS[plan].name}</span>
                    <span className="text-xs font-black tabular-nums text-muted">{count} · {pct}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-surface-hover overflow-hidden">
                    <div className={`h-full rounded-full ${PLAN_COLORS[plan]} transition-all`} style={{ width: `${pct}%` }}></div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Top academies */}
        <section className="bg-surface border border-border-ui rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-border-ui/60 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-black text-foreground">الأعلى إيراداً</h2>
              <p className="text-[11px] text-muted font-bold mt-0.5">إيصالات كورسات معتمدة</p>
            </div>
            {data.topAcademies.length > 0 && (
              <button
                onClick={exportTopAcademiesCsv}
                className="p-2 rounded-lg bg-surface-hover hover:bg-border-ui/40 text-muted transition-colors"
                title="تصدير القائمة CSV"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="divide-y divide-border-ui/40">
            {data.topAcademies.length === 0 ? (
              <p className="text-center text-muted font-bold py-12 text-sm">لا توجد إيرادات معتمدة بعد.</p>
            ) : (
              data.topAcademies.map((t, i) => (
                <div key={t.id} className="flex items-center gap-3 px-5 py-3.5 hover:bg-surface-hover/50 transition-colors">
                  <span className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${
                    i === 0
                      ? "bg-warning-50 dark:bg-warning-500/10 text-warning-600 dark:text-warning-400"
                      : i === 1
                        ? "bg-muted/15 text-muted"
                        : "bg-surface-hover text-muted"
                  }`}>{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-foreground truncate">{t.name}</p>
                      <span className={`text-[9px] font-black px-1.5 py-0.5 rounded text-white ${PLAN_COLORS[t.plan] || "bg-muted"}`}>
                        {PLANS[t.plan]?.name || t.plan}
                      </span>
                    </div>
                    <a
                      href={getTenantUrl(t.subdomain)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] text-primary-600 dark:text-primary-400 font-bold truncate hover:underline"
                      dir="ltr"
                    >
                      {t.subdomain}
                    </a>
                  </div>
                  <div className="text-center shrink-0">
                    <p className="text-sm font-black tabular-nums text-foreground">{t.students}</p>
                    <p className="text-[10px] font-bold text-muted">طالب</p>
                  </div>
                  <div className="text-end shrink-0 w-24">
                    <p className="text-sm font-black tabular-nums text-success-600 dark:text-success-400">{fmt(t.revenue)}</p>
                    <p className="text-[10px] font-bold text-muted">ج.م</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Transfers summary */}
      <section className="bg-surface border border-border-ui rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-border-ui/60 flex items-center justify-between gap-2">
          <h2 className="text-base font-black text-foreground">ملخص التحويلات</h2>
          <span className="text-[11px] font-bold text-muted">بجميع الحالات</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-border-ui/40">
          {[
            { title: "تحويلات الطلاب (الكورسات)", data: data.transferSummary.studentTransfers },
            { title: "اشتراكات الأكاديميات", data: data.transferSummary.academySubscriptions },
          ].map(({ title, data: tData }) => (
            <div key={title} className="p-5">
              <p className="text-xs font-black text-foreground mb-4">{title}</p>
              <div className="space-y-3">
                {(["APPROVED", "PENDING", "REJECTED", "REFUNDED"] as const).map((status) => {
                  const row = tData[status];
                  if (!row) return null;
                  return (
                    <div key={status} className="flex items-center justify-between gap-3 bg-background border border-border-ui rounded-xl px-4 py-2.5">
                      <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold ${
                        status === "APPROVED" ? "text-success-600 dark:text-success-400"
                        : status === "PENDING" ? "text-warning-600 dark:text-warning-400"
                        : status === "REFUNDED" ? "text-info-600 dark:text-info-400"
                        : "text-danger-600 dark:text-danger-500"
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${status === "APPROVED" ? "bg-success-500" : status === "PENDING" ? "bg-warning-500" : status === "REFUNDED" ? "bg-info-500" : "bg-danger-500"} ${status === "PENDING" ? "animate-pulse" : ""}`}></span>
                        {status === "APPROVED" ? "مقبول" : status === "PENDING" ? "معلق" : status === "REFUNDED" ? "مسترجع" : "مرفوض"}
                      </span>
                      <div className="text-end">
                        <p className="text-sm font-black tabular-nums text-foreground">{row.count} عملية</p>
                        {status === "APPROVED" && <p className="text-[11px] font-bold text-muted">{fmt(row.amount)} ج.م</p>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      <p className="text-[10px] font-bold text-muted text-center inline-flex items-center gap-1.5 w-full justify-center">
        <GraduationCap className="w-3.5 h-3.5" />
        الأرقام محسوبة من الإيصالات المعتمدة فقط، ويُنسب الإيراد لشهر الاعتماد.
      </p>
    </div>
  );
}
