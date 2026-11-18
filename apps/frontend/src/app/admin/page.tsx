"use client";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import api from "@/lib/api";
import { ConfirmModal } from "@/components/ConfirmModal";
import { getTenantUrl, getTenantHost, getRootDomain } from "@/lib/tenantUrl";
import { resolveStorageUrl } from "@/lib/storage";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import Modal from "@/components/ui/Modal";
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
  Info,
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
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "SUSPENDED">("ALL");
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; name: string } | null>(null);
  const [deleteBlockedError, setDeleteBlockedError] = useState<{
    name: string;
    message: string;
    tenantId: string;
    status: string;
  } | null>(null);
  const [suspendModal, setSuspendModal] = useState<{ id: string; name: string; reason: string } | null>(null);
  const [planModalTenant, setPlanModalTenant] = useState<any | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<string>("PRO");
  const [updatingPlan, setUpdatingPlan] = useState(false);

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

  const toggleStatus = async (id: string, currentStatus: string, reason?: string) => {
    const newStatus = currentStatus === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    setProcessingId(id);

    try {
      const res = await api.post(`/admin/tenants/${id}/toggle-status`, {
        status: newStatus,
        ...(newStatus === "SUSPENDED" && reason ? { reason } : {}),
      });
      const updated = res.data?.tenant;
      setTenants((prev) =>
        prev.map((t) =>
          t.id === id
            ? {
                ...t,
                status: newStatus,
                suspensionReason:
                  updated?.suspensionReason ??
                  (newStatus === "SUSPENDED" ? (reason?.trim() || null) : null),
              }
            : t
        )
      );
    } catch (error: any) {
      console.error("Failed to toggle status", error?.response?.status || error?.message);
    } finally {
      setProcessingId(null);
      setSuspendModal(null);
    }
  };

  const executeDeleteTenant = async () => {
    if (!deleteConfirm) return;
    const { id, name } = deleteConfirm;

    setProcessingId(id);
    try {
      await api.delete(`/admin/tenants/${id}`);
      setTenants((prev) => prev.filter((t) => t.id !== id));
      const metricsRes = await api.get("/admin/metrics");
      setMetrics(metricsRes.data.metrics);
      setDeleteConfirm(null);
    } catch (error: any) {
      const serverMessage =
        error?.response?.data?.error ||
        "تعذر حذف الأكاديمية. قد يكون للأكاديمية سجل مالي معتمد يمنع حذفها.";
      const target = tenants.find((t) => t.id === id);
      setDeleteConfirm(null);
      setDeleteBlockedError({
        name,
        message: serverMessage,
        tenantId: id,
        status: target?.status || "ACTIVE",
      });
    } finally {
      setProcessingId(null);
    }
  };

  const handleUpdatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!planModalTenant) return;
    setUpdatingPlan(true);
    try {
      await api.post(`/admin/tenants/${planModalTenant.id}/plan`, { plan: selectedPlan });
      setTenants((prev) =>
        prev.map((t) => (t.id === planModalTenant.id ? { ...t, plan: selectedPlan } : t))
      );
      setPlanModalTenant(null);
    } catch (err: any) {
      alert(err.response?.data?.error || "فشل تحديث باقة الأكاديمية");
    } finally {
      setUpdatingPlan(false);
    }
  };

  const handleImpersonate = async (tenantId: string, subdomainStr: string) => {
    setProcessingId(tenantId);
    try {
      const res = await api.post(`/admin/tenants/${tenantId}/impersonate`);
      const handoffCode = res.data?.handoffCode;
      const targetUrl = tenantUrl(subdomainStr, handoffCode ? `/dashboard?handoffCode=${handoffCode}` : "/dashboard");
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
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
            <Sparkles className="w-3 h-3 text-amber-500" />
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

  const filteredTenants = tenants.filter((t) => {
    const matchesSearch =
      !search ||
      t.name?.toLowerCase().includes(search.toLowerCase()) ||
      t.subdomain?.toLowerCase().includes(search.toLowerCase()) ||
      (t.users && t.users[0]?.email?.toLowerCase().includes(search.toLowerCase()));

    const matchesStatus =
      statusFilter === "ALL" ||
      (statusFilter === "ACTIVE" && t.status === "ACTIVE") ||
      (statusFilter === "SUSPENDED" && t.status === "SUSPENDED");

    return matchesSearch && matchesStatus;
  });

  const hasPendingActions =
    metrics.pendingSubscriptionsCount > 0 ||
    metrics.openSupportTicketsCount > 0 ||
    metrics.pendingReceiptsCount > 0;

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4">
        <div className="w-12 h-12 rounded-2xl border-3 border-primary-500/20 border-t-primary-600 animate-spin" />
        <p className="text-xs font-bold text-muted animate-pulse">جاري تحميل بيانات الأكاديميات...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-16 text-foreground animate-in fade-in duration-300 max-w-7xl mx-auto">
      {/* 1. Clean Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border-ui/60">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-foreground">إدارة الأكاديميات</h1>
          <p className="text-xs text-muted font-medium mt-1">
            إدارة كافة أكاديميات المنصة، المعلمين، والدخول المباشر لحساب أي أكاديمية بضغطة زر واحدة.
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

      {/* 2. Slim Executive Metric Strip (No Clunky Cards, Correct Numbers) */}
      <div className="bg-surface border border-border-ui/80 rounded-2xl p-4 sm:p-5 shadow-xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-border-ui/60 gap-4 sm:gap-0">
          {/* KPI 1: Academies */}
          <div className="flex items-center gap-3.5 sm:px-5 first:pe-5 first:ps-0">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center border border-blue-500/20 shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-bold text-muted block">الأكاديميات</span>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-xl font-black text-foreground font-mono">{metrics.totalTenants}</span>
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">{metrics.activeTenants} نشطة</span>
                {metrics.suspendedTenants > 0 && (
                  <span className="text-xs font-bold text-amber-600 dark:text-amber-400">• {metrics.suspendedTenants} موقوفة</span>
                )}
              </div>
            </div>
          </div>

          {/* KPI 2: Community */}
          <div className="flex items-center gap-3.5 sm:px-5 pt-3 sm:pt-0">
            <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center border border-sky-500/20 shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-bold text-muted block">مجتمع الطلاب والمعلمين</span>
              <div className="flex items-baseline gap-1.5 mt-0.5">
                <span className="text-xl font-black text-foreground font-mono">
                  {(metrics.totalStudents || 0).toLocaleString("en-US")}
                </span>
                <span className="text-xs font-bold text-muted">طالب</span>
                <span className="text-muted">•</span>
                <span className="text-xs font-bold text-muted">{metrics.totalTeachers || 0} معلماً</span>
              </div>
            </div>
          </div>

          {/* KPI 3: Financial */}
          <div className="flex items-center gap-3.5 sm:px-5 pt-3 sm:pt-0 last:pe-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/20 shrink-0">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-bold text-muted block">إجمالي الإيرادات المحصلة</span>
              <div className="flex items-baseline gap-1.5 mt-0.5">
                <span className="text-xl font-black text-emerald-600 dark:text-emerald-400 font-sans tracking-tight" dir="ltr">
                  {(Number(metrics.totalSubscriptionRevenue || 0) + Number(metrics.totalRevenue || 0)).toLocaleString("en-US")}
                </span>
                <span className="text-xs font-bold text-muted">ج.م</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Smart Alert Banner (Only when actions are required) */}
      {hasPendingActions && (
        <div className="bg-amber-500/10 border border-amber-500/25 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs animate-in fade-in">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div className="flex items-center gap-4 flex-wrap font-bold text-foreground">
              <span className="text-amber-800 dark:text-amber-300">يوجد عمليات تتطلب مراجعتك:</span>
              {metrics.pendingSubscriptionsCount > 0 && (
                <Link
                  href="/admin/finance"
                  className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 hover:underline bg-amber-500/10 px-2 py-0.5 rounded-lg border border-amber-500/20"
                >
                  <span>{metrics.pendingSubscriptionsCount} طلب ترقية باقة</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              )}
              {metrics.openSupportTicketsCount > 0 && (
                <Link
                  href="/admin/support"
                  className="inline-flex items-center gap-1 text-blue-700 dark:text-blue-400 hover:underline bg-blue-500/10 px-2 py-0.5 rounded-lg border border-blue-500/20"
                >
                  <span>{metrics.openSupportTicketsCount} تذكرة دعم مفتوحة</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              )}
              {metrics.pendingReceiptsCount > 0 && (
                <Link
                  href="/admin/finance"
                  className="inline-flex items-center gap-1 text-primary-700 dark:text-primary-400 hover:underline bg-primary-500/10 px-2 py-0.5 rounded-lg border border-primary-500/20"
                >
                  <span>{metrics.pendingReceiptsCount} إيصال دفع معلق</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 4. Academies Cards Grid (Model A) */}
      <div className="space-y-4">
        {/* Toolbar Header (Search & Filter Pills) */}
        <div className="bg-surface border border-border-ui rounded-2xl p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {/* Status Filter Tabs */}
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-surface-hover border border-border-ui/60 text-xs font-bold w-fit">
            <button
              onClick={() => setStatusFilter("ALL")}
              className={`px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                statusFilter === "ALL"
                  ? "bg-surface text-foreground shadow-2xs font-black"
                  : "text-muted hover:text-foreground"
              }`}
            >
              الكل ({tenants.length})
            </button>
            <button
              onClick={() => setStatusFilter("ACTIVE")}
              className={`px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                statusFilter === "ACTIVE"
                  ? "bg-surface text-emerald-600 dark:text-emerald-400 shadow-2xs font-black"
                  : "text-muted hover:text-foreground"
              }`}
            >
              النشطة ({metrics.activeTenants})
            </button>
            <button
              onClick={() => setStatusFilter("SUSPENDED")}
              className={`px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                statusFilter === "SUSPENDED"
                  ? "bg-surface text-amber-600 dark:text-amber-400 shadow-2xs font-black"
                  : "text-muted hover:text-foreground"
              }`}
            >
              الموقوفة ({metrics.suspendedTenants})
            </button>
          </div>

          {/* Search Input */}
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-muted absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث باسم الأكاديمية أو المعلم..."
              className="w-full text-xs py-2 ps-10 pe-3 rounded-xl bg-surface-hover border border-border-ui focus:border-primary-500 focus:outline-none transition-all font-medium placeholder:text-muted"
            />
          </div>
        </div>

        {/* Academies Horizon Rows (Zero Horizontal Scroll Guaranteed) */}
        {filteredTenants.length > 0 ? (
          <div className="space-y-3 w-full">
            {filteredTenants.map((t: any) => {
              const teacher = t.users && t.users[0];
              const teacherName = teacher
                ? `${teacher.firstName || ""} ${teacher.lastName || ""}`.trim() || "غير معروف"
                : "معلم الأكاديمية";
              const rawAvatar = teacher?.avatarUrl || t.avatarUrl || null;
              const avatar = resolveStorageUrl(rawAvatar);
              const cleanName = (t.name || "؟").replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, "").replace(/[^\p{L}\p{N}]/gu, "").trim();
              const firstLetter = String((cleanName ? Array.from(cleanName)[0] : Array.from((t.name || "؟").trim())[0]) || "أ");

              return (
                <div
                  key={t.id}
                  className="bg-surface border border-border-ui/80 hover:border-primary-500/40 rounded-2xl p-4 sm:p-5 shadow-xs hover:shadow-md transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-4 w-full overflow-hidden group"
                >
                  {/* Right Side: Identity */}
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary-600 to-primary-800 text-white flex items-center justify-center font-black text-xl shadow-xs shrink-0 overflow-hidden border border-border-ui/60 relative">
                      <span className="select-none">{firstLetter}</span>
                      {avatar && (
                        <img
                          src={avatar}
                          alt={teacherName}
                          className="absolute inset-0 w-full h-full object-cover"
                          onError={(e) => {
                            (e.currentTarget as HTMLElement).style.display = "none";
                          }}
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-black text-base text-foreground group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors truncate">
                          {t.name}
                        </h3>
                        {t.status === "ACTIVE" ? (
                          <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full inline-block">
                            ● نشطة
                          </span>
                        ) : (
                          <span
                            className="text-[11px] font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 cursor-default"
                            title={t.suspensionReason ? `سبب الإيقاف: ${t.suspensionReason}` : "تم إيقاف الأكاديمية بدون إبداء سبب مخصص"}
                          >
                            <span>● موقوفة</span>
                            {t.suspensionReason && <Info className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />}
                          </span>
                        )}
                        {renderPlanBadge(t.plan)}
                        <button
                          onClick={() => {
                            setPlanModalTenant(t);
                            setSelectedPlan(t.plan || "FREE");
                          }}
                          className="text-[10px] text-muted hover:text-primary-600 dark:hover:text-primary-400 font-bold px-1.5 py-0.5 rounded-md hover:bg-surface-hover border border-transparent hover:border-border-ui transition-all cursor-pointer"
                          title="تعديل وتعيين باقة الأكاديمية يدوياً"
                        >
                          تغيير الباقة
                        </button>
                      </div>

                      <div className="flex items-center gap-3 text-xs text-muted mt-1 flex-wrap">
                        <span className="font-medium">
                          المعلم: <strong className="text-foreground font-bold">{teacherName}</strong>
                        </span>
                        <span>•</span>
                        <a
                          href={tenantUrl(t.subdomain)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-primary-600 dark:text-primary-400 hover:underline font-mono text-[11px] font-semibold inline-flex items-center gap-1"
                          dir="ltr"
                          title="زيارة رابط الأكاديمية"
                        >
                          <span>{tenantHost(t.subdomain)}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      </div>

                      {t.status === "SUSPENDED" && t.suspensionReason && (
                        <div className="mt-1.5 text-[11px] font-medium text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 rounded-lg flex items-center gap-1.5 w-fit">
                          <Info className="w-3.5 h-3.5 shrink-0" />
                          <span>سبب الإيقاف: {t.suspensionReason}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Middle Stats */}
                  <div className="flex items-center gap-4 text-xs font-bold shrink-0 self-start lg:self-center bg-surface-hover/60 px-4 py-2 rounded-xl border border-border-ui/40">
                    <div className="text-center">
                      <span className="text-[10px] text-muted block font-medium">الطلاب</span>
                      <span className="font-mono font-black text-sm text-foreground">{t._count?.users || 0}</span>
                    </div>
                    <span className="text-border-ui">|</span>
                    <div className="text-center">
                      <span className="text-[10px] text-muted block font-medium">الدورات</span>
                      <span className="font-mono font-black text-sm text-foreground">{t._count?.courses || 0}</span>
                    </div>
                  </div>

                  {/* Left Side: Actions */}
                  <div className="flex items-center gap-2 shrink-0 self-stretch sm:self-auto justify-end">
                    <button
                      onClick={() => handleImpersonate(t.id, t.subdomain)}
                      disabled={processingId === t.id}
                      className="flex-1 sm:flex-initial px-4 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-black text-xs flex items-center justify-center gap-2 shadow-xs transition-all active:scale-98 disabled:opacity-50 cursor-pointer"
                      title="فتح لوحة تحكم المعلم فوراً في تبويب مستقل"
                    >
                      <LogIn className="w-4 h-4" />
                      <span>دخول كمعلم</span>
                      <span className="text-sm">↗</span>
                    </button>

                    <button
                      onClick={() => {
                        if (t.status === "ACTIVE") {
                          setSuspendModal({ id: t.id, name: t.name, reason: "" });
                        } else {
                          toggleStatus(t.id, t.status);
                        }
                      }}
                      disabled={processingId === t.id}
                      title={t.status === "ACTIVE" ? "إيقاف الأكاديمية مؤقتاً" : "إعادة تفعيل الأكاديمية"}
                      className={`p-2.5 rounded-xl border transition-all active:scale-95 disabled:opacity-50 cursor-pointer ${
                        t.status === "ACTIVE"
                          ? "text-amber-600 border-amber-500/20 bg-amber-500/10 hover:bg-amber-500 hover:text-white"
                          : "text-emerald-600 border-emerald-500/20 bg-emerald-500/10 hover:bg-emerald-500 hover:text-white"
                      }`}
                    >
                      <Power className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => setDeleteConfirm({ id: t.id, name: t.name })}
                      disabled={processingId === t.id}
                      className="p-2.5 text-rose-600 hover:bg-rose-500/10 border border-rose-500/20 rounded-xl transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                      title="حذف الأكاديمية"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="bg-surface border border-border-ui rounded-2xl p-12 text-center shadow-xs">
            <div className="w-12 h-12 rounded-2xl bg-surface-hover flex items-center justify-center mx-auto text-muted mb-3">
              <Search className="w-6 h-6" />
            </div>
            <h3 className="font-black text-sm text-foreground">لا توجد أكاديميات مطابقة</h3>
            <p className="text-xs text-muted font-bold mt-1">
              جرب تغيير كلمة البحث أو اختيار فلتر آخر من الأعلى.
            </p>
          </div>
        )}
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

      {/* Change Plan Modal */}
      {planModalTenant &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[99999] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in"
            onClick={() => setPlanModalTenant(null)}
          >
            <div
              className="relative max-w-md w-full bg-surface border border-border-ui rounded-3xl p-6 shadow-2xl space-y-4 text-foreground"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-border-ui pb-3">
                <div className="flex items-center gap-2 font-black text-sm">
                  <Sparkles className="w-4 h-4 text-primary-600" />
                  <span>تعديل باقة الأكاديمية يدوياً</span>
                </div>
                <button
                  onClick={() => setPlanModalTenant(null)}
                  className="w-7 h-7 flex items-center justify-center text-muted hover:text-foreground rounded-full hover:bg-surface-hover transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-muted font-medium">
                تحديد باقة اشتراك جديدة لأكاديمية <strong className="text-foreground">{planModalTenant.name}</strong>:
              </p>

              <form onSubmit={handleUpdatePlan} className="space-y-4">
                <div className="space-y-2">
                  {[
                    { id: "FREE", name: "المجانية (Free Trial)", desc: "1 دورة تدريبية • حتى 25 طالب" },
                    { id: "BASIC", name: "الأساسية (Basic)", desc: "5 دورات • حتى 150 طالب" },
                    { id: "PRO", name: "الاحترافية (PRO)", desc: "دورات غير محدودة • طلاب غير محدودين • نطاق مخصص" },
                    { id: "ULTRA", name: "ألترا (Ultra VIP)", desc: "كافة الميزات الاحترافية مع أولوية دعم وأعلى كفاءة" },
                  ].map((p) => (
                    <label
                      key={p.id}
                      onClick={() => setSelectedPlan(p.id)}
                      className={`flex items-start gap-3 p-3 rounded-2xl border cursor-pointer transition-all ${
                        selectedPlan === p.id
                          ? "bg-primary-500/10 border-primary-500/40 text-foreground"
                          : "bg-surface-hover/50 border-border-ui/70 hover:border-border-ui text-muted"
                      }`}
                    >
                      <input
                        type="radio"
                        name="plan"
                        value={p.id}
                        checked={selectedPlan === p.id}
                        onChange={() => setSelectedPlan(p.id)}
                        className="mt-1 accent-primary-600"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="font-black text-xs text-foreground">{p.name}</span>
                          {planModalTenant.plan === p.id && (
                            <span className="text-[10px] font-bold text-muted bg-surface px-1.5 py-0.2 rounded border border-border-ui">
                              الحالية
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-muted mt-0.5">{p.desc}</p>
                      </div>
                    </label>
                  ))}
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-border-ui">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setPlanModalTenant(null)}
                  >
                    إلغاء
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={updatingPlan}
                  >
                    {updatingPlan ? "جاري التحديث..." : "حفظ الباقة الجديدة"}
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

      {/* Delete Blocked (Financial Records Safeguard) Modal */}
      {deleteBlockedError && (
        <Modal
          open={!!deleteBlockedError}
          onClose={() => setDeleteBlockedError(null)}
          title="تعذر حذف الأكاديمية ⚠️"
          size="md"
          footer={
            <div className="flex items-center justify-end gap-2.5 w-full">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDeleteBlockedError(null)}
              >
                إغلاق
              </Button>
              {deleteBlockedError.status === "ACTIVE" && (
                <Button
                  variant="secondary"
                  size="sm"
                  className="text-amber-600 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/10"
                  onClick={() => {
                    const tId = deleteBlockedError.tenantId;
                    const tName = deleteBlockedError.name;
                    setDeleteBlockedError(null);
                    setSuspendModal({ id: tId, name: tName, reason: "" });
                  }}
                >
                  <Power className="w-4 h-4 me-1.5" />
                  تعليق الأكاديمية الآن (Suspend)
                </Button>
              )}
            </div>
          }
        >
          <div className="space-y-3 py-2 text-right">
            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-300 text-xs leading-relaxed flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
              <div className="space-y-1">
                <p className="font-black text-sm">
                  أكاديمية &quot;{deleteBlockedError.name}&quot;
                </p>
                <p className="font-medium text-foreground/90">
                  {deleteBlockedError.message}
                </p>
              </div>
            </div>
            <p className="text-[11px] text-muted leading-relaxed">
              لحماية السجلات المالية والمحاسبية يمنع النظام حذف أي أكاديمية تمت فيها عمليات شراء أو اشتراك معتمدة. يمكنك تعليق الأكاديمية لإيقاف نشاطها فوراً مع صيانة فواتير الطلاب.
            </p>
          </div>
        </Modal>
      )}

      {/* Suspend Academy Modal with Optional Reason */}
      {suspendModal && (
        <Modal
          open={!!suspendModal}
          onClose={() => setSuspendModal(null)}
          title="تعليق الأكاديمية مؤقتاً ⚠️"
          size="md"
          footer={
            <div className="flex items-center justify-end gap-2.5 w-full">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSuspendModal(null)}
                disabled={processingId === suspendModal.id}
              >
                إلغاء
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="bg-amber-600 hover:bg-amber-700 text-white font-bold border-amber-600 hover:border-amber-700"
                disabled={processingId === suspendModal.id}
                onClick={() => toggleStatus(suspendModal.id, "ACTIVE", suspendModal.reason)}
              >
                <Power className="w-4 h-4 me-1.5" />
                {processingId === suspendModal.id ? "جاري الإيقاف..." : "تأكيد تعليق الأكاديمية"}
              </Button>
            </div>
          }
        >
          <div className="space-y-4 py-2 text-right">
            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-800 dark:text-amber-300 text-xs leading-relaxed flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
              <div className="space-y-1">
                <p className="font-black text-sm">
                  أنت على وشك إيقاف أكاديمية &quot;{suspendModal.name}&quot;
                </p>
                <p className="font-medium text-foreground/80">
                  عند التعليق، لن يتمكن الطلاب والزوار من تصفح الدورات، وسيظهر سبب الإيقاف للمعلم عند تسجيل الدخول ليتمكن من معالجة المشكلة.
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-foreground">
                سبب الإيقاف (اختياري - سيظهر للمعلم حصراً):
              </label>
              <textarea
                rows={3}
                value={suspendModal.reason}
                onChange={(e) => setSuspendModal({ ...suspendModal, reason: e.target.value })}
                placeholder="مثال: يرجى التواصل مع إدارة رواق لمراجعة خطة الاشتراك وسداد الرسوم المستحقة..."
                className="field-input w-full text-xs font-medium resize-none p-3 rounded-xl border border-border-ui bg-surface text-foreground"
                dir="rtl"
              />
              <p className="text-[11px] text-muted leading-relaxed">
                إذا تركت هذا الحقل فارغاً، سيتم تعليق الأكاديمية مع إشعار افتراضي مهذب يطلب من المعلم التواصل مع الدعم الفني دون ذكر أسباب خاصة.
              </p>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
