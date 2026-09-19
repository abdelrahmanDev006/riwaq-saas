"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import api from "@/lib/api";
import { ConfirmModal } from "@/components/ConfirmModal";
import { getTenantUrl, getTenantHost, getRootDomain } from "@/lib/tenantUrl";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import {
  Building2,
  Plus,
  RefreshCw,
  Search,
  ExternalLink,
  LogIn,
  Power,
  Trash2,
  BarChart3,
  ChevronLeft,
  X,
  ShieldCheck,
  Sparkles,
  Headphones,
  CheckCircle2,
  AlertTriangle,
  Layers,
  Wallet,
  CreditCard,
  Users,
  TrendingUp,
  BookOpen,
  Zap,
  Shield,
  FileText,
} from "lucide-react";

export default function SuperAdminPage() {
  const [metrics, setMetrics] = useState({
    totalTenants: 0,
    activeTenants: 0,
    suspendedTenants: 0,
    totalStudents: 0,
    totalTeachers: 0,
    totalCourses: 0,
    totalLessons: 0,
    totalRevenue: 0,
    totalSubscriptionRevenue: 0,
    pendingReceiptsCount: 0,
    pendingSubscriptionsCount: 0,
    openSupportTicketsCount: 0,
    planCounts: {
      FREE: 0,
      BASIC: 0,
      PRO: 0,
      ULTRA: 0,
    },
    recentTenants: [] as any[],
  });
  const [tenants, setTenants] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; name: string } | null>(null);

  // Create Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [name, setName] = useState("");
  const [subdomain, setSubdomain] = useState("");
  const [teacherName, setTeacherName] = useState("");
  const [teacherEmail, setTeacherEmail] = useState("");
  const [teacherPassword, setTeacherPassword] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");

  const hostSuffix = `.${getRootDomain()}`;

  const tenantHost = (subdomainStr: string) => getTenantHost(subdomainStr);
  const tenantUrl = (tenantSubdomain: string, path = "") => getTenantUrl(tenantSubdomain, path);

  useEffect(() => {
    fetchDataWithRetry();
    const interval = setInterval(() => {
      fetchDataWithRetry(1);
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  const fetchDataWithRetry = async (retries = 3) => {
    setRefreshing(true);
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        const [metricsRes, tenantsRes] = await Promise.allSettled([
          api.get("/admin/metrics"),
          api.get("/admin/tenants"),
        ]);

        let metricsData: any = null;
        let tenantsData: any[] = [];

        if (metricsRes.status === "fulfilled") {
          metricsData = metricsRes.value.data?.metrics;
          if (metricsData) {
            setMetrics((prev) => ({
              ...prev,
              ...metricsData,
              planCounts: metricsData.planCounts || prev.planCounts,
            }));
          }
        }
        if (tenantsRes.status === "fulfilled") {
          tenantsData = tenantsRes.value.data?.tenants || [];
        } else if (metricsData?.recentTenants) {
          tenantsData = metricsData.recentTenants;
        }

        setTenants(tenantsData);
        setLoading(false);
        setRefreshing(false);
        return;
      } catch (error: any) {
        console.error(`[AdminDashboard] Attempt ${attempt} failed:`, error?.response?.status, error?.message);
        if (error?.response?.status === 429) {
          console.warn("Admin metrics requests are rate limited. Preserving current dashboard state.");
          setLoading(false);
          setRefreshing(false);
          return;
        }
        if (attempt === retries) {
          setLoading(false);
          setRefreshing(false);
        } else {
          await new Promise((r) => setTimeout(r, 600));
        }
      }
    }
  };

  const toggleStatus = async (id: string, currentStatus: string) => {
    const newStatus = currentStatus === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    setProcessingId(id);

    try {
      await api.post(`/admin/tenants/${id}/toggle-status`, { status: newStatus });
      setTenants((prev) => prev.map((t) => (t.id === id ? { ...t, status: newStatus } : t)));
    } catch (error: any) {
      console.error("Failed to toggle status", error?.response?.status || error?.message);
    } finally {
      setProcessingId(null);
    }
  };

  const executeDeleteTenant = async () => {
    if (!deleteConfirm) return;
    const { id } = deleteConfirm;

    setProcessingId(id);
    try {
      await api.delete(`/admin/tenants/${id}`);
      setTenants((prev) => prev.filter((t) => t.id !== id));
      const metricsRes = await api.get("/admin/metrics");
      setMetrics(metricsRes.data.metrics);
      setDeleteConfirm(null);
    } catch (error: any) {
      console.error("Failed to delete tenant", error?.response?.status || error?.message);
    } finally {
      setProcessingId(null);
    }
  };

  const handleImpersonate = async (tenantId: string, subdomainStr: string) => {
    setProcessingId(tenantId);
    try {
      await api.post(`/admin/tenants/${tenantId}/impersonate`);
      const targetUrl = tenantUrl(subdomainStr, "/dashboard");
      window.open(targetUrl, "_blank");
    } catch (err: any) {
      alert(err.response?.data?.error || "فشل الدخول لحساب المعلم");
    } finally {
      setProcessingId(null);
    }
  };

  const handleCreateTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setCreateError("");

    try {
      await api.post("/admin/tenants", {
        name,
        subdomain,
        teacherName,
        teacherEmail,
        teacherPassword,
      });

      setShowCreateModal(false);
      setName("");
      setSubdomain("");
      setTeacherName("");
      setTeacherEmail("");
      setTeacherPassword("");
      fetchDataWithRetry();
    } catch (err: any) {
      setCreateError(err.response?.data?.error || "فشل إنشاء الأكاديمية. تأكد من البيانات.");
    } finally {
      setCreating(false);
    }
  };

  const renderPlanBadge = (plan?: string) => {
    switch (plan) {
      case "ULTRA":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20">
            <Sparkles className="w-3 h-3 text-purple-500" />
            <span>ألترا VIP</span>
          </span>
        );
      case "PRO":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-primary-500/10 text-primary-600 dark:text-primary-400 border border-primary-500/20">
            <Zap className="w-3 h-3 text-primary-500" />
            <span>برو PRO</span>
          </span>
        );
      case "BASIC":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
            <Shield className="w-3 h-3 text-emerald-500" />
            <span>أساسي</span>
          </span>
        );
      case "FREE":
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-secondary-500/10 text-secondary-600 dark:text-secondary-400 border border-secondary-500/20">
            <Layers className="w-3 h-3 text-muted" />
            <span>مجاني</span>
          </span>
        );
    }
  };

  const filteredTenants = tenants.filter(
    (t) =>
      t.name?.toLowerCase().includes(search.toLowerCase()) ||
      t.subdomain?.toLowerCase().includes(search.toLowerCase()) ||
      (t.users && t.users[0]?.email?.toLowerCase().includes(search.toLowerCase()))
  );

  const recentTenantsList = search ? filteredTenants : filteredTenants.slice(0, 6);

  const totalTenantsCount = Math.max(metrics.totalTenants, 1);
  const planCounts = metrics.planCounts || { FREE: 0, BASIC: 0, PRO: 0, ULTRA: 0 };
  const ultraCount = planCounts.ULTRA || 0;
  const proCount = planCounts.PRO || 0;
  const basicCount = planCounts.BASIC || 0;
  const freeCount = planCounts.FREE || 0;

  const ultraPct = Math.round((ultraCount / totalTenantsCount) * 100);
  const proPct = Math.round((proCount / totalTenantsCount) * 100);
  const basicPct = Math.round((basicCount / totalTenantsCount) * 100);
  const freePct = Math.round((freeCount / totalTenantsCount) * 100);

  const hasPendingActions =
    metrics.pendingSubscriptionsCount > 0 ||
    metrics.openSupportTicketsCount > 0 ||
    metrics.pendingReceiptsCount > 0;

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4">
        <div className="w-12 h-12 rounded-2xl border-3 border-primary-500/20 border-t-primary-600 animate-spin" />
        <p className="text-xs font-bold text-muted animate-pulse">جاري تحميل لوحة القيادة والمؤشرات العليا...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-16 text-foreground animate-in fade-in duration-300">
      {/* 1. Header & Live System Status */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-border-ui/60">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-black tracking-tight text-foreground">مركز القيادة والتحكم الإداري</h1>
            <div className="hidden sm:inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-bold">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span>النظام وقواعد البيانات تعمل بكفاءة</span>
            </div>
          </div>
          <p className="text-xs text-muted font-medium mt-1">
            الرؤية التنفيذية اللحظية لأداء منصة رِواق: نشاط الأكاديميات، تدفق الإيرادات، ومتابعة العمليات اليومية.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchDataWithRetry(1)}
            disabled={refreshing}
            className="shadow-2xs"
            title="تحديث البيانات اللحظية"
          >
            <RefreshCw className={`w-4 h-4 text-primary-600 ${refreshing ? "animate-spin" : ""}`} />
            <span>{refreshing ? "جاري التحديث..." : "تحديث"}</span>
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setShowCreateModal(true)}
            className="shadow-sm shadow-primary-500/20"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة أكاديمية جديدة</span>
          </Button>
        </div>
      </div>

      {/* 2. Executive 4-Card KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Academies */}
        <div className="bg-surface border border-border-ui rounded-2xl p-5 shadow-xs relative overflow-hidden flex flex-col justify-between hover:border-primary-500/30 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted">إجمالي الأكاديميات</span>
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center border border-blue-500/20">
              <Building2 className="w-5 h-5" />
            </div>
          </div>
          <div className="my-3">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-black text-foreground font-mono">{metrics.totalTenants}</span>
              <span className="text-xs font-bold text-muted">أكاديمية</span>
            </div>
            <div className="flex items-center gap-2 mt-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                {metrics.activeTenants} نشطة
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-md">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                {metrics.suspendedTenants} موقوفة
              </span>
            </div>
          </div>
          <Link
            href="/admin/tenants"
            className="text-[11px] font-black text-primary-600 hover:text-primary-700 dark:text-primary-400 inline-flex items-center gap-1 pt-2 border-t border-border-ui/50"
          >
            <span>دليل الأكاديميات الشامل</span>
            <ChevronLeft className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* KPI 2: Platform Community */}
        <div className="bg-surface border border-border-ui rounded-2xl p-5 shadow-xs relative overflow-hidden flex flex-col justify-between hover:border-primary-500/30 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted">مجتمع المنصة</span>
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center border border-indigo-500/20">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="my-3">
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-black text-foreground font-mono">
                {(metrics.totalStudents || 0).toLocaleString("ar-EG")}
              </span>
              <span className="text-xs font-bold text-muted">طالب نشط</span>
            </div>
            <p className="text-[11px] font-medium text-muted mt-2">
              <span className="font-bold text-foreground">{metrics.totalTeachers || 0}</span> معلماً عبر{" "}
              <span className="font-bold text-foreground">{metrics.totalCourses || 0}</span> دورة تعليمية
            </p>
          </div>
          <div className="text-[11px] font-medium text-muted pt-2 border-t border-border-ui/50 flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-indigo-500" />
            <span>{metrics.totalLessons || 0} درساً تعليمياً متاحاً</span>
          </div>
        </div>

        {/* KPI 3: SaaS Subscription Revenue */}
        <div className="bg-surface border border-border-ui rounded-2xl p-5 shadow-xs relative overflow-hidden flex flex-col justify-between hover:border-primary-500/30 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted">اشتراكات المنصة (SaaS)</span>
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/20">
              <CreditCard className="w-5 h-5" />
            </div>
          </div>
          <div className="my-3">
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
                {(metrics.totalSubscriptionRevenue || 0).toLocaleString("ar-EG")}
              </span>
              <span className="text-xs font-bold text-muted">ج.م</span>
            </div>
            <p className="text-[11px] font-medium text-muted mt-2">
              رسوم باقات وتراخيص المعلمين الشهرية والسنوية
            </p>
          </div>
          <Link
            href="/admin/subscriptions"
            className="text-[11px] font-black text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1 pt-2 border-t border-border-ui/50"
          >
            <span>مركز الاشتراكات والباقات</span>
            <ChevronLeft className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* KPI 4: GMV */}
        <div className="bg-surface border border-border-ui rounded-2xl p-5 shadow-xs relative overflow-hidden flex flex-col justify-between hover:border-primary-500/30 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted">حجم تعاملات الأكاديميات (GMV)</span>
            <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center border border-sky-500/20">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div className="my-3">
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl font-black text-foreground font-mono">
                {(metrics.totalRevenue || 0).toLocaleString("ar-EG")}
              </span>
              <span className="text-xs font-bold text-muted">ج.م</span>
            </div>
            <p className="text-[11px] font-medium text-muted mt-2">
              إجمالي مبيعات دورات المعلمين المحصلة والمعتمدة
            </p>
          </div>
          <Link
            href="/admin/finance"
            className="text-[11px] font-black text-sky-600 hover:text-sky-700 dark:text-sky-400 inline-flex items-center gap-1 pt-2 border-t border-border-ui/50"
          >
            <span>الرقابة المالية والتحويلات</span>
            <ChevronLeft className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* 3. Main Split Grid (2/3 vs 1/3) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        {/* MAIN COLUMN (2/3): High-Impact Academies List */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-surface border border-border-ui rounded-2xl p-6 shadow-xs space-y-5">
            {/* Card Header & Search */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border-ui/60">
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="text-base font-black text-foreground">أحدث الأكاديميات ونشاط المنصة</h2>
                  <Badge variant="primary">{tenants.length}</Badge>
                </div>
                <p className="text-xs text-muted font-medium mt-0.5">
                  المستأجرون الأحدث تسجيلاً، بيانات المعلم المسؤول، والتحكم السريع في الوصول والحالة.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-muted absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="ابحث السريع بالاسم أو المعلم..."
                    className="w-full text-xs py-2 ps-8 pe-3 rounded-xl bg-surface-hover border border-border-ui focus:border-primary-500 focus:outline-none transition-all font-medium"
                  />
                </div>
                <Link
                  href="/admin/tenants"
                  className="hidden sm:inline-flex items-center gap-1 text-xs font-black text-primary-600 dark:text-primary-400 hover:underline shrink-0"
                >
                  <span>عرض الكل</span>
                  <ChevronLeft className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* Academies Items List */}
            <div className="divide-y divide-border-ui/50">
              {recentTenantsList.length > 0 ? (
                recentTenantsList.map((t: any) => {
                  const teacher = t.users && t.users[0];
                  return (
                    <div
                      key={t.id}
                      className="py-4 first:pt-0 last:pb-0 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-surface-hover/30 p-2.5 rounded-xl transition-colors"
                    >
                      {/* Academy Identity & Host */}
                      <div className="flex items-start gap-3.5 min-w-0">
                        <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-primary-500/10 to-primary-600/20 text-primary-600 dark:text-primary-400 border border-primary-500/25 flex items-center justify-center font-black text-base shrink-0 shadow-2xs">
                          {(t.name || "؟").charAt(0)}
                        </div>
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-foreground font-black text-sm truncate">{t.name}</span>
                            {renderPlanBadge(t.plan)}
                            {t.status === "ACTIVE" ? (
                              <Badge variant="success">نشط</Badge>
                            ) : (
                              <Badge variant="danger">موقوف</Badge>
                            )}
                          </div>

                          <div className="flex items-center gap-3 text-[11px] text-muted flex-wrap">
                            <a
                              href={tenantUrl(t.subdomain)}
                              target="_blank"
                              rel="noreferrer"
                              className="text-primary-600 dark:text-primary-400 font-mono font-bold hover:underline inline-flex items-center gap-1"
                              dir="ltr"
                            >
                              <span>{tenantHost(t.subdomain)}</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                            <span>•</span>
                            <span className="font-medium text-foreground/80">
                              {teacher
                                ? `${teacher.firstName || ""} ${teacher.lastName || ""}`.trim() || "المعلم"
                                : "المعلم المسؤول"}
                            </span>
                            {teacher?.email && (
                              <span className="font-mono text-[10px] text-muted hidden sm:inline" dir="ltr">
                                ({teacher.email})
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Right Side: Stats & Action Tools */}
                      <div className="flex items-center justify-between md:justify-end gap-3 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-border-ui/40">
                        {/* Quick Stats */}
                        <div className="flex items-center gap-3 text-xs text-muted font-bold pe-2 border-e border-border-ui/50">
                          <div className="flex items-center gap-1" title="عدد الطلاب المسجلين">
                            <Users className="w-3.5 h-3.5 text-primary-600" />
                            <span className="font-mono text-foreground">{t._count?.users || 0}</span>
                          </div>
                          <div className="flex items-center gap-1" title="عدد الدورات">
                            <Layers className="w-3.5 h-3.5 text-indigo-500" />
                            <span className="font-mono text-foreground">{t._count?.courses || 0}</span>
                          </div>
                        </div>

                        {/* Control Actions */}
                        <div className="flex items-center gap-1.5">
                          {/* 1-Click Impersonate Button */}
                          <button
                            onClick={() => handleImpersonate(t.id, t.subdomain)}
                            disabled={processingId === t.id}
                            className="px-3 py-1.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 disabled:opacity-50 active:scale-95 cursor-pointer"
                            title="فتح لوحة تحكم المعلم فوراً في تبويب مستقل"
                          >
                            <LogIn className="w-3.5 h-3.5" />
                            <span>دخول كمعلم</span>
                          </button>

                          {/* Toggle Active / Suspended */}
                          <button
                            onClick={() => toggleStatus(t.id, t.status)}
                            disabled={processingId === t.id}
                            title={t.status === "ACTIVE" ? "إيقاف الأكاديمية مؤقتاً" : "إعادة تفعيل الأكاديمية"}
                            className={`p-2 rounded-xl border transition-all active:scale-95 disabled:opacity-50 cursor-pointer ${
                              t.status === "ACTIVE"
                                ? "text-amber-600 border-amber-500/20 bg-amber-500/10 hover:bg-amber-500 hover:text-white"
                                : "text-emerald-600 border-emerald-500/20 bg-emerald-500/10 hover:bg-emerald-500 hover:text-white"
                            }`}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>

                          {/* Delete Tenant */}
                          <button
                            onClick={() => setDeleteConfirm({ id: t.id, name: t.name })}
                            disabled={processingId === t.id}
                            className="p-2 text-rose-600 hover:bg-rose-500/10 border border-rose-500/20 rounded-xl transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                            title="حذف الأكاديمية"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="py-12 text-center space-y-2">
                  <Building2 className="w-8 h-8 text-muted mx-auto opacity-50" />
                  <p className="text-sm font-bold text-foreground">لا توجد أكاديميات مطابقة لمعايير البحث</p>
                  <p className="text-xs text-muted">جرب البحث بكلمات أخرى أو قم بإضافة أكاديمية جديدة.</p>
                </div>
              )}
            </div>

            {/* Bottom Directory Portal Link */}
            <div className="pt-4 border-t border-border-ui/60 flex flex-col sm:flex-row items-center justify-between gap-3 bg-surface-hover/40 p-4 rounded-xl">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-primary-500/10 text-primary-600 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <p className="text-xs text-muted font-medium">
                  هل تحتاج إلى البحث المتقدم، إدارة النطاقات المخصصة، أو ترقية باقات الأكاديميات؟
                </p>
              </div>
              <Link
                href="/admin/tenants"
                className="inline-flex items-center gap-1.5 text-xs font-black text-primary-600 hover:text-primary-700 dark:text-primary-400 bg-surface border border-border-ui hover:border-primary-500/40 px-3.5 py-1.5 rounded-xl transition-all shrink-0"
              >
                <span>فتح الدليل الشامل للأكاديميات</span>
                <ChevronLeft className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* SIDEBAR COLUMN (1/3): Attention Center & Distribution */}
        <div className="lg:col-span-1 space-y-6">
          {/* Widget 1: Action Required / Attention Center */}
          <div className="bg-surface border border-border-ui rounded-2xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-border-ui/60">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-black text-foreground">مركز العمليات العاجلة</h3>
              </div>
              {hasPendingActions ? (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 animate-pulse">
                  يتطلب انتباهك
                </span>
              ) : (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                  مكتمل ✓
                </span>
              )}
            </div>

            <div className="space-y-3">
              {/* Item 1: Pending Subscriptions */}
              {metrics.pendingSubscriptionsCount > 0 ? (
                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <CreditCard className="w-4 h-4 text-amber-600 shrink-0" />
                    <div>
                      <p className="text-xs font-black text-foreground">
                        {metrics.pendingSubscriptionsCount} طلب ترقية باقة معلق
                      </p>
                      <p className="text-[10px] text-muted font-medium">بانتظار التحقق والاعتماد</p>
                    </div>
                  </div>
                  <Link
                    href="/admin/subscriptions"
                    className="text-[11px] font-black px-2.5 py-1 bg-amber-600 text-white rounded-lg hover:bg-amber-700 transition-colors shrink-0"
                  >
                    مراجعة
                  </Link>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-surface-hover border border-border-ui/50 flex items-center gap-2 text-xs text-muted font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>لا توجد طلبات ترقية باقات معلقة</span>
                </div>
              )}

              {/* Item 2: Open Support Tickets */}
              {metrics.openSupportTicketsCount > 0 ? (
                <div className="p-3.5 rounded-xl bg-blue-500/10 border border-blue-500/25 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Headphones className="w-4 h-4 text-blue-600 shrink-0" />
                    <div>
                      <p className="text-xs font-black text-foreground">
                        {metrics.openSupportTicketsCount} تذكرة دعم مفتوحة
                      </p>
                      <p className="text-[10px] text-muted font-medium">تحتاج للرد وحل المشكلات</p>
                    </div>
                  </div>
                  <Link
                    href="/admin/support"
                    className="text-[11px] font-black px-2.5 py-1 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors shrink-0"
                  >
                    فتح
                  </Link>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-surface-hover border border-border-ui/50 flex items-center gap-2 text-xs text-muted font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>جميع تذاكر الدعم الفني محلولة</span>
                </div>
              )}

              {/* Item 3: Pending Receipts */}
              {metrics.pendingReceiptsCount > 0 ? (
                <div className="p-3.5 rounded-xl bg-indigo-500/10 border border-indigo-500/25 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <FileText className="w-4 h-4 text-indigo-600 shrink-0" />
                    <div>
                      <p className="text-xs font-black text-foreground">
                        {metrics.pendingReceiptsCount} إيصال دفع دورة معلق
                      </p>
                      <p className="text-[10px] text-muted font-medium">مدفوعات طلاب بانتظار الفحص</p>
                    </div>
                  </div>
                  <Link
                    href="/admin/finance"
                    className="text-[11px] font-black px-2.5 py-1 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors shrink-0"
                  >
                    فحص
                  </Link>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-surface-hover border border-border-ui/50 flex items-center gap-2 text-xs text-muted font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>كافة إيصالات دورات الطلاب معتمدة</span>
                </div>
              )}
            </div>
          </div>

          {/* Widget 2: Subscription Plan Distribution */}
          <div className="bg-surface border border-border-ui rounded-2xl p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-border-ui/60">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-primary-500/10 text-primary-600 flex items-center justify-center">
                  <BarChart3 className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-black text-foreground">توزيع باقات الاشتراكات</h3>
              </div>
              <Link
                href="/admin/subscriptions"
                className="text-[11px] font-bold text-primary-600 dark:text-primary-400 hover:underline"
              >
                إدارة الخطط
              </Link>
            </div>

            <div className="space-y-3.5 pt-1">
              {/* Ultra Plan */}
              <div>
                <div className="flex items-center justify-between text-xs font-bold mb-1">
                  <span className="flex items-center gap-1.5 text-purple-600 dark:text-purple-400">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>ألترا VIP</span>
                  </span>
                  <span className="font-mono text-muted">
                    {ultraCount} أكاديمية ({ultraPct}%)
                  </span>
                </div>
                <div className="w-full bg-surface-hover rounded-full h-2 overflow-hidden border border-border-ui/40">
                  <div
                    className="bg-gradient-to-r from-purple-500 to-purple-600 h-full rounded-full transition-all duration-500"
                    style={{ width: `${ultraPct}%` }}
                  />
                </div>
              </div>

              {/* Pro Plan */}
              <div>
                <div className="flex items-center justify-between text-xs font-bold mb-1">
                  <span className="flex items-center gap-1.5 text-primary-600 dark:text-primary-400">
                    <Zap className="w-3.5 h-3.5" />
                    <span>برو الاحترافية</span>
                  </span>
                  <span className="font-mono text-muted">
                    {proCount} أكاديمية ({proPct}%)
                  </span>
                </div>
                <div className="w-full bg-surface-hover rounded-full h-2 overflow-hidden border border-border-ui/40">
                  <div
                    className="bg-gradient-to-r from-primary-500 to-primary-600 h-full rounded-full transition-all duration-500"
                    style={{ width: `${proPct}%` }}
                  />
                </div>
              </div>

              {/* Basic Plan */}
              <div>
                <div className="flex items-center justify-between text-xs font-bold mb-1">
                  <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                    <Shield className="w-3.5 h-3.5" />
                    <span>الأساسية Basic</span>
                  </span>
                  <span className="font-mono text-muted">
                    {basicCount} أكاديمية ({basicPct}%)
                  </span>
                </div>
                <div className="w-full bg-surface-hover rounded-full h-2 overflow-hidden border border-border-ui/40">
                  <div
                    className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                    style={{ width: `${basicPct}%` }}
                  />
                </div>
              </div>

              {/* Free Plan */}
              <div>
                <div className="flex items-center justify-between text-xs font-bold mb-1">
                  <span className="flex items-center gap-1.5 text-muted">
                    <Layers className="w-3.5 h-3.5" />
                    <span>المجانية Free</span>
                  </span>
                  <span className="font-mono text-muted">
                    {freeCount} أكاديمية ({freePct}%)
                  </span>
                </div>
                <div className="w-full bg-surface-hover rounded-full h-2 overflow-hidden border border-border-ui/40">
                  <div
                    className="bg-secondary-400 h-full rounded-full transition-all duration-500"
                    style={{ width: `${freePct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Widget 3: Quick Command Hub */}
          <div className="bg-surface border border-border-ui rounded-2xl p-6 shadow-xs space-y-3">
            <h3 className="text-sm font-black text-foreground pb-2 border-b border-border-ui/60">
              روابط التحكم السريع
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <Link
                href="/admin/reports"
                className="p-3 rounded-xl bg-surface-hover hover:border-primary-500/40 border border-border-ui/60 transition-all flex flex-col gap-1.5 group"
              >
                <div className="w-7 h-7 rounded-lg bg-primary-500/10 text-primary-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                  <BarChart3 className="w-4 h-4" />
                </div>
                <span className="text-xs font-bold text-foreground">التقارير التحليلية</span>
                <span className="text-[10px] text-muted">مخططات النمو والأداء</span>
              </Link>

              <Link
                href="/admin/finance"
                className="p-3 rounded-xl bg-surface-hover hover:border-primary-500/40 border border-border-ui/60 transition-all flex flex-col gap-1.5 group"
              >
                <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                  <Wallet className="w-4 h-4" />
                </div>
                <span className="text-xs font-bold text-foreground">المالية والحسابات</span>
                <span className="text-[10px] text-muted">التحويلات والمحافظ</span>
              </Link>

              <Link
                href="/admin/support"
                className="p-3 rounded-xl bg-surface-hover hover:border-primary-500/40 border border-border-ui/60 transition-all flex flex-col gap-1.5 group"
              >
                <div className="w-7 h-7 rounded-lg bg-blue-500/10 text-blue-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                  <Headphones className="w-4 h-4" />
                </div>
                <span className="text-xs font-bold text-foreground">تذاكر الدعم</span>
                <span className="text-[10px] text-muted">مساعدة المعلمين</span>
              </Link>

              <Link
                href="/admin/settings"
                className="p-3 rounded-xl bg-surface-hover hover:border-primary-500/40 border border-border-ui/60 transition-all flex flex-col gap-1.5 group"
              >
                <div className="w-7 h-7 rounded-lg bg-indigo-500/10 text-indigo-600 flex items-center justify-center group-hover:scale-105 transition-transform">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <span className="text-xs font-bold text-foreground">أمان المنصة</span>
                <span className="text-[10px] text-muted">إعدادات 2FA والنسخ</span>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* CREATE ACADEMY MODAL */}
      {showCreateModal &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-[99999] bg-secondary-950/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 animate-in fade-in">
            <div className="bg-surface border border-border-ui rounded-2xl p-6 md:p-8 max-w-lg w-full shadow-2xl space-y-6 text-foreground relative">
              <div className="flex items-center justify-between border-b border-border-ui/70 pb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-primary-500/10 text-primary-600 dark:text-primary-400 border border-primary-500/20 flex items-center justify-center">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-foreground">إنشاء أكاديمية جديدة</h3>
                </div>
                <button
                  onClick={() => setShowCreateModal(false)}
                  className="w-8 h-8 flex items-center justify-center text-muted hover:text-foreground bg-surface-hover rounded-lg transition-colors cursor-pointer"
                  aria-label="إغلاق"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {createError && (
                <div className="bg-danger-500/10 border border-danger-500/25 text-danger-600 p-4 rounded-xl text-xs font-bold animate-in fade-in">
                  {createError}
                </div>
              )}

              <form onSubmit={handleCreateTenant} className="space-y-4 text-xs">
                <div className="space-y-1.5">
                  <label className="block font-bold text-foreground/80 ms-1">اسم الأكاديمية (الاسم التجاري)</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="مثال: أكاديمية النخبة للفيزياء"
                    required
                    className="w-full text-xs py-2.5 px-3.5 rounded-xl bg-surface border border-border-ui focus:border-primary-500 focus:outline-none transition-colors font-medium"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-foreground/80 ms-1">النطاق الفرعي (الرابط)</label>
                  <div className="flex items-center rounded-xl bg-surface border border-border-ui focus-within:border-primary-500 px-3.5 py-2 transition-colors">
                    <input
                      type="text"
                      value={subdomain}
                      onChange={(e) => setSubdomain(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                      placeholder="el-nokhba"
                      required
                      className="w-full bg-transparent border-none text-xs font-black font-mono focus:outline-none text-foreground"
                      dir="ltr"
                    />
                    <span className="text-xs text-muted font-mono font-bold shrink-0" dir="ltr">
                      {hostSuffix}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block font-bold text-foreground/80 ms-1">اسم المعلم</label>
                    <input
                      type="text"
                      value={teacherName}
                      onChange={(e) => setTeacherName(e.target.value)}
                      placeholder="أحمد علي"
                      required
                      className="w-full text-xs py-2.5 px-3.5 rounded-xl bg-surface border border-border-ui focus:border-primary-500 focus:outline-none transition-colors font-medium"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block font-bold text-foreground/80 ms-1">البريد الإلكتروني للمعلم</label>
                    <input
                      type="email"
                      value={teacherEmail}
                      onChange={(e) => setTeacherEmail(e.target.value)}
                      placeholder="teacher@elnokhba.com"
                      required
                      className="w-full text-xs py-2.5 px-3.5 rounded-xl bg-surface border border-border-ui focus:border-primary-500 focus:outline-none transition-colors font-mono"
                      dir="ltr"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block font-bold text-foreground/80 ms-1">كلمة المرور الافتراضية للمعلم</label>
                  <input
                    type="text"
                    value={teacherPassword}
                    onChange={(e) => setTeacherPassword(e.target.value)}
                    required
                    placeholder="Password123"
                    className="w-full text-xs py-2.5 px-3.5 rounded-xl bg-surface border border-border-ui focus:border-primary-500 focus:outline-none transition-colors font-mono"
                    dir="ltr"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-border-ui/70">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowCreateModal(false)}
                  >
                    إلغاء
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    isLoading={creating}
                  >
                    {creating ? "جاري الإنشاء..." : "إنشاء الأكاديمية"}
                  </Button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Custom Confirm Modal for Delete */}
      <ConfirmModal
        isOpen={!!deleteConfirm}
        title="تأكيد حذف الأكاديمية ⚠️"
        message={
          deleteConfirm
            ? `هل أنت متأكد بجدية من حذف أكاديمية "${deleteConfirm.name}" وكافة دوراتها ومستخدميها بالكامل؟ لا يمكن التراجع عن هذه الخطوة!`
            : ""
        }
        confirmText="نعم، احذف الأكاديمية"
        cancelText="تراجع"
        variant="danger"
        loading={!!processingId}
        onConfirm={executeDeleteTenant}
        onClose={() => setDeleteConfirm(null)}
      />
    </div>
  );
}
