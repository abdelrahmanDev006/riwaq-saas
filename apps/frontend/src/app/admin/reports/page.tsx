"use client";

import { useState, useEffect } from "react";
import api from "@/lib/api";

const PLANS: Record<string, { name: string; color: string }> = {
  FREE: { name: "تجربة مجانية", color: "bg-muted/30" },
  BASIC: { name: "الباقة الأساسية", color: "bg-info-500" },
  PRO: { name: "الباقة الاحترافية", color: "bg-primary-500" },
  ENTERPRISE: { name: "الباقة الشاملة", color: "bg-success-500" },
};

const PLAN_COLORS: Record<string, string> = {
  FREE: "bg-muted/40 dark:bg-muted/30",
  BASIC: "bg-info-500",
  PRO: "bg-primary-500",
  ENTERPRISE: "bg-success-500",
};

interface MonthData {
  label: string;
  revenue: number;
  students: number;
  teachers: number;
  tenants: number;
}

interface ReportData {
  months: MonthData[];
  totalRevenue: number;
  totalRevenueAllTime: number;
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

const formatMoney = (n: number) => n.toLocaleString();

export default function AdminReportsPage() {
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchReports = async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const res = await api.get(quiet ? "/admin/reports?fresh=1" : "/admin/reports");
      setData(res.data.reports);
    } catch (error) {
      console.error("Failed to fetch reports", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  if (loading || !data) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="w-16 h-16 border-4 border-primary-500/30 border-t-primary-600 rounded-full animate-spin"></div>
      </div>
    );
  }

  const maxRevenue = Math.max(...data.months.map((m) => m.revenue), 1);
  const maxUsers = Math.max(...data.months.map((m) => Math.max(m.students, m.teachers)), 1);
  const totalStudents = data.months.reduce((s, m) => s + m.students, 0);
  const totalPlans = Object.values(data.plansDistribution).reduce((s, c) => s + c, 0);
  const pendingStudent = data.transferSummary.studentTransfers["PENDING"]?.count || 0;
  const pendingSubscriptions = data.transferSummary.academySubscriptions["PENDING"]?.count || 0;
  const totalTransfers =
    Object.values(data.transferSummary.studentTransfers).reduce((s, t) => s + t.count, 0) +
    Object.values(data.transferSummary.academySubscriptions).reduce((s, t) => s + t.count, 0);

  const statChip = (label: string, value: string, color: string, pulse = false) => (
    <div className="flex items-center gap-3 px-5">
      <span className={`w-2 h-2 rounded-full ${color} ${pulse ? "animate-pulse" : ""}`}></span>
      <div>
        <p className="text-lg font-black tabular-nums text-foreground leading-tight">{value}</p>
        <p className="text-[11px] font-bold text-muted">{label}</p>
      </div>
    </div>
  );

  return (
    <div className="space-y-6 pb-16 text-foreground pt-4 animate-in fade-in duration-500">
      {/* Page Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-black text-primary-600 dark:text-primary-400 mb-1">الرئيسية / التقارير</p>
          <h1 className="text-2xl font-black tracking-tight">تقارير المنصة</h1>
          <p className="text-sm text-muted font-medium mt-1">تحليلات متقدمة للإيرادات، النمو، وتوزيع الباقات على مستوى المنصة.</p>
        </div>
        <button
          onClick={() => {
            setRefreshing(true);
            fetchReports(true);
          }}
          disabled={refreshing}
          className="px-4 py-2.5 bg-surface border border-border-ui hover:bg-surface-hover text-foreground font-bold rounded-xl text-xs transition-all flex items-center gap-2 disabled:opacity-50"
          title="تحديث التقارير"
        >
          <svg className={`w-4 h-4 text-primary-500 ${refreshing ? "animate-spin" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
          تحديث
        </button>
      </header>

      {/* Summary strip (no boxes) */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-4 bg-surface border border-border-ui rounded-2xl py-4 px-5">
        {statChip("إيرادات آخر ٦ شهور", `${formatMoney(data.totalRevenue)} ج.م`, "bg-success-500")}
        <span className="hidden sm:block w-px h-10 bg-border-ui"></span>
        {statChip("الإيرادات الكلية", `${formatMoney(data.totalRevenueAllTime || 0)} ج.م`, "bg-success-500")}
        <span className="hidden sm:block w-px h-10 bg-border-ui"></span>
        {statChip("طلاب جدد", formatMoney(totalStudents), "bg-info-500")}
        <span className="hidden sm:block w-px h-10 bg-border-ui"></span>
        {statChip("أكاديميات", formatMoney(totalPlans), "bg-primary-500")}
        <span className="hidden sm:block w-px h-10 bg-border-ui"></span>
        {statChip("إجمالي التحويلات", formatMoney(totalTransfers), "bg-accent-500")}
        <span className="hidden sm:block w-px h-10 bg-border-ui"></span>
        {statChip("طلبات بانتظار المراجعة", `${pendingStudent + pendingSubscriptions}`, "bg-warning-500", true)}
      </div>

      {/* Revenue + Growth */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Revenue by month */}
        <section className="bg-surface border border-border-ui rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-border-ui/60 flex items-center justify-between gap-2">
            <h2 className="text-base font-black text-foreground">الإيرادات الشهرية</h2>
            <span className="text-[11px] font-bold text-muted">إيصالات معتمدة فقط</span>
          </div>
          <div className="p-5">
            <div className="flex items-end justify-between gap-2 h-44">
              {data.months.map((m, i) => {
                const isCurrent = i === data.months.length - 1;
                const h = Math.max((m.revenue / maxRevenue) * 100, m.revenue > 0 ? 8 : 2);
                return (
                  <div key={i} className="flex-1 flex flex-col items-center gap-2 min-w-0">
                    <span className="text-[10px] font-black text-muted tabular-nums truncate max-w-full">
                      {m.revenue > 0 ? formatMoney(m.revenue) : ""}
                    </span>
                    <div className={`w-full max-w-12 rounded-t-md ${isCurrent ? "bg-primary-500" : "bg-primary-500/50 hover:bg-primary-500/70 transition-colors"}`} style={{ height: `${h}%` }}></div>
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
                    <div className="w-1/3 max-w-3 rounded-t-md bg-info-500/80" style={{ height: `${Math.max((m.students / maxUsers) * 100, m.students > 0 ? 8 : 2)}%` }}></div>
                    <div className="w-1/3 max-w-3 rounded-t-md bg-secondary-500/80" style={{ height: `${Math.max((m.teachers / maxUsers) * 100, m.teachers > 0 ? 8 : 2)}%` }}></div>
                  </div>
                  <span className="text-[11px] font-bold text-muted">{m.label}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Plans distribution + Top academies */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Plans */}
        <section className="bg-surface border border-border-ui rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-border-ui/60 flex items-center justify-between gap-2">
            <h2 className="text-base font-black text-foreground">توزيع الباقات</h2>
            <span className="text-[11px] font-bold text-muted">{totalPlans} أكاديمية</span>
          </div>
          <div className="p-5 space-y-4">
            {(["FREE", "BASIC", "PRO", "ENTERPRISE"] as const).map((plan) => {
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
          <div className="px-5 py-4 border-b border-border-ui/60 flex items-center justify-between gap-2">
            <h2 className="text-base font-black text-foreground">الأعلى إيراداً</h2>
            <span className="text-[11px] font-bold text-muted">إيصالات معتمدة</span>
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
                    <p className="text-sm font-bold text-foreground truncate">{t.name}</p>
                    <p className="text-[11px] text-muted font-bold truncate" dir="ltr">{t.subdomain}</p>
                  </div>
                  <div className="text-center shrink-0">
                    <p className="text-sm font-black tabular-nums text-foreground">{t.students}</p>
                    <p className="text-[10px] font-bold text-muted">طالب</p>
                  </div>
                  <div className="text-end shrink-0 w-24">
                    <p className="text-sm font-black tabular-nums text-success-600 dark:text-success-400">{formatMoney(t.revenue)}</p>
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
                {(["APPROVED", "PENDING", "REJECTED"] as const).map((status) => {
                  const row = tData[status];
                  if (!row) return null;
                  return (
                    <div key={status} className="flex items-center justify-between gap-3 bg-background border border-border-ui rounded-xl px-4 py-2.5">
                      <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold ${
                        status === "APPROVED" ? "text-success-600 dark:text-success-400"
                        : status === "PENDING" ? "text-warning-600 dark:text-warning-400"
                        : "text-danger-600 dark:text-danger-500"
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${status === "APPROVED" ? "bg-success-500" : status === "PENDING" ? "bg-warning-500" : "bg-danger-500"} ${status === "PENDING" ? "animate-pulse" : ""}`}></span>
                        {status === "APPROVED" ? "مقبول" : status === "PENDING" ? "معلق" : "مرفوض"}
                      </span>
                      <div className="text-end">
                        <p className="text-sm font-black tabular-nums text-foreground">{row.count} عملية</p>
                        {status === "APPROVED" && <p className="text-[11px] font-bold text-muted">{formatMoney(row.amount)} ج.م</p>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
