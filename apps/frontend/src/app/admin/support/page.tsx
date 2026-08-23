"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import api from "@/lib/api";
import PaginationBar from "@/components/PaginationBar";
import {
  Headphones,
  Search,
  CheckCircle2,
  Clock,
  MessageSquare,
  Building2,
  Flame,
  CheckCircle,
  ChevronLeft,
  GraduationCap,
  Sparkles,
  Zap,
  RefreshCw,
  XCircle,
  Mail,
  Filter,
  Layers,
  ChevronDown,
} from "lucide-react";
import { resolveStorageUrl } from "@/lib/storage";

interface SupportTicket {
  id: string;
  ticketNumber: string;
  subject: string;
  description: string;
  category: "TECHNICAL" | "FINANCIAL" | "ACADEMIC" | "GENERAL";
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  status: "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";
  attachmentUrl: string | null;
  rating: number | null;
  createdAt: string;
  updatedAt: string;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    role: string;
    avatarUrl: string | null;
  };
  tenant?: {
    id: string;
    name: string;
    subdomain: string;
  } | null;
  _count?: {
    messages: number;
  };
}

interface AdminStats {
  teachersCount: number;
  studentsCount: number;
  openCount: number;
  inProgressCount: number;
  resolvedCount: number;
  closedCount: number;
  urgentCount: number;
  totalAllCount: number;
}

export default function SuperAdminSupportPage() {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [meta, setMeta] = useState<{
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    adminStats?: AdminStats;
  }>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });

  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Filters
  const [scopeFilter, setScopeFilter] = useState<"all" | "teachers" | "students" | "urgent">("all");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [selectedTenantId, setSelectedTenantId] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [tenants, setTenants] = useState<any[]>([]);

  useEffect(() => {
    fetchTenants();
  }, []);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const fetchTenants = async () => {
    try {
      const res = await api.get("/admin/tenants?limit=100");
      setTenants(res.data.tenants || []);
    } catch (err) {
      console.error("Failed to load tenants", err);
    }
  };

  const fetchTickets = useCallback(
    async (page = 1) => {
      try {
        setLoading(true);
        let queryUrl = `/support/tickets?page=${page}&limit=20`;

        if (scopeFilter !== "all") queryUrl += `&scope=${scopeFilter}`;
        if (statusFilter !== "ALL") queryUrl += `&status=${statusFilter}`;
        if (categoryFilter !== "ALL") queryUrl += `&category=${categoryFilter}`;
        if (selectedTenantId) queryUrl += `&tenantId=${selectedTenantId}`;
        if (debouncedSearch.trim()) queryUrl += `&q=${encodeURIComponent(debouncedSearch.trim())}`;

        const res = await api.get(queryUrl);
        setTickets(res.data.tickets || []);
        if (res.data.meta) setMeta(res.data.meta);
      } catch (err) {
        console.error("Failed to load admin support tickets", err);
      } finally {
        setLoading(false);
      }
    },
    [scopeFilter, statusFilter, categoryFilter, selectedTenantId, debouncedSearch]
  );

  useEffect(() => {
    fetchTickets(1);
  }, [fetchTickets]);

  const handleQuickStatusChange = async (ticketId: string, newStatus: string) => {
    setUpdatingId(ticketId);
    try {
      const res = await api.put(`/support/tickets/${ticketId}/status`, {
        status: newStatus,
      });

      setTickets((prev) =>
        prev.map((t) => (t.id === ticketId ? { ...t, status: res.data.ticket.status } : t))
      );

      fetchTickets(meta.page);
    } catch (err: any) {
      alert(err.response?.data?.error || "فشل تحديث حالة التذكرة");
    } finally {
      setUpdatingId(null);
    }
  };

  const clearFilters = () => {
    setScopeFilter("all");
    setStatusFilter("ALL");
    setCategoryFilter("ALL");
    setSelectedTenantId("");
    setSearchQuery("");
    setDebouncedSearch("");
  };

  const stats = meta.adminStats || {
    teachersCount: 0,
    studentsCount: 0,
    openCount: 0,
    inProgressCount: 0,
    resolvedCount: 0,
    closedCount: 0,
    urgentCount: 0,
    totalAllCount: meta.total,
  };

  const hasActiveFilters =
    scopeFilter !== "all" ||
    statusFilter !== "ALL" ||
    categoryFilter !== "ALL" ||
    Boolean(selectedTenantId) ||
    Boolean(searchQuery);

  const getStatusBadge = (status: SupportTicket["status"]) => {
    switch (status) {
      case "OPEN":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 whitespace-nowrap">
            <Clock className="w-3 h-3 animate-pulse" />
            بانتظار الرد
          </span>
        );
      case "IN_PROGRESS":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 whitespace-nowrap">
            <MessageSquare className="w-3 h-3" />
            قيد المتابعة
          </span>
        );
      case "RESOLVED":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 whitespace-nowrap">
            <CheckCircle2 className="w-3 h-3" />
            تم الحل
          </span>
        );
      case "CLOSED":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20 whitespace-nowrap">
            <CheckCircle className="w-3 h-3" />
            مغلقة
          </span>
        );
    }
  };

  const getPriorityBadge = (priority: SupportTicket["priority"]) => {
    switch (priority) {
      case "URGENT":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[10px] font-black bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30 whitespace-nowrap">
            <Flame className="w-3 h-3 fill-rose-500 text-rose-500" />
            حرجة
          </span>
        );
      case "HIGH":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[10px] font-black bg-orange-500/15 text-orange-600 dark:text-orange-400 border border-orange-500/30 whitespace-nowrap">
            <Zap className="w-3 h-3 text-orange-500" />
            عاجلة
          </span>
        );
      case "MEDIUM":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 whitespace-nowrap">
            متوسطة
          </span>
        );
      case "LOW":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[10px] font-bold bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20 whitespace-nowrap">
            منخفضة
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto">
      {/* Top Banner Header */}
      <div className="relative overflow-hidden rounded-3xl bg-linear-to-r from-primary-900 via-primary-800 to-indigo-900 p-6 md:p-8 text-white shadow-xl">
        <div className="absolute -end-10 -top-10 w-64 h-64 bg-white/5 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md text-xs font-bold text-white/90 border border-white/10">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              مركز الدعم الفني العام لمنصة رِواق
            </div>
            <h1 className="text-2xl md:text-3xl font-black tracking-tight">
              إدارة تذاكر وشكاوى المعلمين والطلاب 🛡️
            </h1>
            <p className="text-xs md:text-sm text-white/80 max-w-2xl font-medium leading-relaxed">
              مركز موحد للرد على استفسارات وشكاوى المعلمين الموجهة للمنصة ومتابعة تذاكر الطلاب في الأكاديميات.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => fetchTickets(meta.page)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-all border border-white/15 backdrop-blur-md"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>تحديث التذاكر</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4 Interactive KPI Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Teachers Platform Tickets */}
        <button
          onClick={() => setScopeFilter(scopeFilter === "teachers" ? "all" : "teachers")}
          className={`text-start p-5 rounded-2xl border transition-all duration-200 relative overflow-hidden group shadow-sm ${
            scopeFilter === "teachers"
              ? "bg-indigo-500/10 border-indigo-500 ring-2 ring-indigo-500/30"
              : "bg-surface border-border-ui hover:border-indigo-500/40 hover:shadow-md"
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-black text-lg group-hover:scale-105 transition-transform">
              👨‍🏫
            </div>
            <span className="text-[11px] font-black px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30">
              موجهة للمنصة
            </span>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-black text-foreground tracking-tight">
              {stats.teachersCount}
            </span>
            <p className="text-xs font-bold text-muted mt-0.5">شكاوى المعلمين والمدراء</p>
          </div>
        </button>

        {/* Students Academy Tickets */}
        <button
          onClick={() => setScopeFilter(scopeFilter === "students" ? "all" : "students")}
          className={`text-start p-5 rounded-2xl border transition-all duration-200 relative overflow-hidden group shadow-sm ${
            scopeFilter === "students"
              ? "bg-teal-500/10 border-teal-500 ring-2 ring-teal-500/30"
              : "bg-surface border-border-ui hover:border-teal-500/40 hover:shadow-md"
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400 flex items-center justify-center font-black group-hover:scale-105 transition-transform">
              <GraduationCap className="w-5 h-5 text-teal-600" />
            </div>
            <span className="text-[11px] font-black px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-600 dark:text-teal-400 border border-teal-500/30">
              داخل الأكاديميات
            </span>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-black text-foreground tracking-tight">
              {stats.studentsCount}
            </span>
            <p className="text-xs font-bold text-muted mt-0.5">استفسارات وشكاوى الطلاب</p>
          </div>
        </button>

        {/* Urgent & Critical Tickets */}
        <button
          onClick={() => setScopeFilter(scopeFilter === "urgent" ? "all" : "urgent")}
          className={`text-start p-5 rounded-2xl border transition-all duration-200 relative overflow-hidden group shadow-sm ${
            scopeFilter === "urgent"
              ? "bg-rose-500/10 border-rose-500 ring-2 ring-rose-500/30"
              : "bg-surface border-border-ui hover:border-rose-500/40 hover:shadow-md"
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center font-black group-hover:scale-105 transition-transform">
              <Flame className="w-5 h-5 fill-rose-500 text-rose-500" />
            </div>
            <span className="text-[11px] font-black px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30">
              تحتاج تدخل عاجل
            </span>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-black text-rose-600 dark:text-rose-400 tracking-tight">
              {stats.urgentCount}
            </span>
            <p className="text-xs font-bold text-muted mt-0.5">تذاكر حرجة وعاجلة مفتوحة</p>
          </div>
        </button>

        {/* Total & Resolution Rate */}
        <div className="p-5 rounded-2xl bg-surface border border-border-ui shadow-sm">
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-black">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            </div>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-surface-hover text-muted">
              الإجمالي: {stats.totalAllCount}
            </span>
          </div>
          <div className="mt-3">
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-foreground tracking-tight">
                {stats.resolvedCount + stats.closedCount}
              </span>
              <span className="text-xs font-bold text-emerald-600">
                ({stats.totalAllCount > 0 ? Math.round(((stats.resolvedCount + stats.closedCount) / stats.totalAllCount) * 100) : 0}% منجز)
              </span>
            </div>
            <p className="text-xs font-bold text-muted mt-0.5">
              مفتوحة: <strong className="text-amber-600">{stats.openCount}</strong> | متابعة: <strong className="text-blue-600">{stats.inProgressCount}</strong>
            </p>
          </div>
        </div>
      </div>

      {/* Main Unified Control & Filter Box */}
      <div className="bg-surface rounded-3xl border border-border-ui shadow-sm p-4 space-y-4">
        {/* Row 1: Main Scope Tabs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 bg-surface-hover/60 p-1.5 rounded-2xl border border-border-ui">
          {[
            { key: "all", label: "كل التذاكر العامة", icon: "📑", count: stats.totalAllCount },
            { key: "teachers", label: "شكاوى المعلمين (المنصة)", icon: "👨‍🏫", count: stats.teachersCount },
            { key: "students", label: "شكاوى الطلاب (الأكاديميات)", icon: "🎓", count: stats.studentsCount },
            { key: "urgent", label: "تذاكر عاجلة وحرجة", icon: "⚡", count: stats.urgentCount },
          ].map((tab) => {
            const isActive = scopeFilter === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setScopeFilter(tab.key as any)}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-black transition-all ${
                  isActive
                    ? "bg-primary-600 text-white shadow-md shadow-primary-600/25"
                    : "text-muted hover:text-foreground hover:bg-surface/80"
                }`}
              >
                <div className="flex items-center gap-1.5 truncate">
                  <span>{tab.icon}</span>
                  <span className="truncate">{tab.label}</span>
                </div>
                <span
                  className={`ms-2 px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                    isActive
                      ? "bg-white/20 text-white"
                      : "bg-surface text-muted border border-border-ui"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Row 2: Search, Status, Category, and Tenant Filters (Uniform Grid) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
          {/* Search Box (4 cols) */}
          <div className="lg:col-span-4 relative">
            <Search className="w-4 h-4 text-muted absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="بحث برقم التذكرة، الاسم، الإيميل، الأكاديمية..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="field-input h-10 text-xs ps-10 pe-3 rounded-xl font-medium w-full bg-surface-hover/50 border-border-ui"
            />
          </div>

          {/* Academy Dropdown (3 cols) */}
          <div className="lg:col-span-3 relative">
            <Building2 className="w-4 h-4 text-muted absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={selectedTenantId}
              onChange={(e) => setSelectedTenantId(e.target.value)}
              className="field-input h-10 text-xs ps-10 pe-8 rounded-xl font-bold w-full bg-surface-hover/50 border-border-ui appearance-none cursor-pointer"
            >
              <option value="">كافة الأكاديميات (الكل)</option>
              {tenants.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.subdomain})
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-muted absolute end-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Category Dropdown (2 cols) */}
          <div className="lg:col-span-2 relative">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="field-input h-10 text-xs px-3 pe-8 rounded-xl font-bold w-full bg-surface-hover/50 border-border-ui appearance-none cursor-pointer"
            >
              <option value="ALL">كافة التصنيفات</option>
              <option value="TECHNICAL">مشاكل تقنية ⚙️</option>
              <option value="FINANCIAL">مالية واشتراكات 💳</option>
              <option value="ACADEMIC">أكاديمية 📚</option>
              <option value="GENERAL">عام ومقترحات 💡</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-muted absolute end-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Status Dropdown (2 cols) */}
          <div className="lg:col-span-2 relative">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="field-input h-10 text-xs px-3 pe-8 rounded-xl font-bold w-full bg-surface-hover/50 border-border-ui appearance-none cursor-pointer"
            >
              <option value="ALL">كافة الحالات ({stats.totalAllCount})</option>
              <option value="OPEN">بانتظار الرد ({stats.openCount})</option>
              <option value="IN_PROGRESS">قيد المتابعة ({stats.inProgressCount})</option>
              <option value="RESOLVED">تم الحل ({stats.resolvedCount})</option>
              <option value="CLOSED">مغلقة ({stats.closedCount})</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-muted absolute end-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Reset Filters (1 col) */}
          <div className="lg:col-span-1 flex items-center justify-end">
            {hasActiveFilters ? (
              <button
                onClick={clearFilters}
                className="w-full h-10 inline-flex items-center justify-center gap-1 px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 font-black text-xs transition-colors"
                title="إعادة ضبط الفلاتر"
              >
                <XCircle className="w-4 h-4" />
                <span className="hidden sm:inline lg:hidden">إعادة ضبط</span>
              </button>
            ) : (
              <div className="w-full h-10 flex items-center justify-center text-muted text-xs">
                <Filter className="w-4 h-4" />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tickets List Container */}
      <div className="bg-surface rounded-3xl border border-border-ui shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-20 text-center space-y-3">
            <div className="w-12 h-12 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs text-muted font-bold">جاري تحميل وتحديث تذاكر الدعم الفني...</p>
          </div>
        ) : tickets.length === 0 ? (
          <div className="p-16 text-center space-y-3">
            <div className="w-16 h-16 rounded-2xl bg-surface-hover text-muted flex items-center justify-center mx-auto">
              <Headphones className="w-8 h-8" />
            </div>
            <h3 className="text-base font-black text-foreground">لا توجد تذاكر تطابق معايير البحث الحالية</h3>
            <p className="text-xs text-muted font-medium max-w-md mx-auto">
              جرب تغيير التبويب أو تصفية الحالة أو إزالة معايير البحث للعثور على تذاكر أخرى.
            </p>
            {hasActiveFilters && (
              <button
                onClick={clearFilters}
                className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-600 text-white text-xs font-bold shadow-md hover:bg-primary-700 transition-all"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>عرض كافة التذاكر العامة</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse text-xs min-w-[1000px]">
              <thead>
                <tr className="border-b border-border-ui bg-surface-hover/70 text-muted font-black text-[11px]">
                  <th className="py-4 px-5 text-start">رقم التذكرة والموضوع</th>
                  <th className="py-4 px-5 text-start">نوع المستخدم وصاحب الطلب</th>
                  <th className="py-4 px-5 text-start">الأكاديمية والجهة الموجهة</th>
                  <th className="py-4 px-5 text-start">التصنيف</th>
                  <th className="py-4 px-5 text-start">الأولوية</th>
                  <th className="py-4 px-5 text-start">الحالة</th>
                  <th className="py-4 px-5 text-start">آخر تحديث</th>
                  <th className="py-4 px-5 text-end">الإجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-ui">
                {tickets.map((ticket) => {
                  const isTeacher =
                    ticket.user.role === "TENANT_ADMIN" || ticket.user.role === "INSTRUCTOR";

                  return (
                    <tr
                      key={ticket.id}
                      className="hover:bg-surface-hover/40 transition-colors group"
                    >
                      {/* Ticket Number & Subject */}
                      <td className="py-4 px-5 max-w-xs">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-black text-primary-600 dark:text-primary-400 bg-primary-500/10 px-2.5 py-0.5 rounded-md border border-primary-500/20 whitespace-nowrap">
                            {ticket.ticketNumber}
                          </span>
                          {ticket._count?.messages ? (
                            <span className="flex items-center gap-1 text-[10px] text-muted font-bold bg-surface-hover px-2 py-0.5 rounded-md border border-border-ui whitespace-nowrap">
                              <MessageSquare className="w-3 h-3 text-primary-600" />
                              {ticket._count.messages} ردود
                            </span>
                          ) : null}
                          {ticket.attachmentUrl && (
                            <span className="text-[10px] text-teal-600 dark:text-teal-400 font-bold bg-teal-500/10 px-1.5 py-0.5 rounded whitespace-nowrap">
                              📎 مرفق
                            </span>
                          )}
                        </div>
                        <Link
                          href={`/admin/support/${ticket.id}`}
                          className="block font-black text-foreground text-xs mt-1.5 truncate group-hover:text-primary-600 transition-colors"
                        >
                          {ticket.subject}
                        </Link>
                        <p className="text-[11px] text-muted truncate max-w-xs mt-0.5 font-medium">
                          {ticket.description}
                        </p>
                      </td>

                      {/* Author & Role */}
                      <td className="py-4 px-5 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          {ticket.user.avatarUrl ? (
                            <img
                              src={resolveStorageUrl(ticket.user.avatarUrl)!}
                              alt=""
                              className="w-9 h-9 rounded-full object-cover border border-border-ui shadow-xs shrink-0"
                            />
                          ) : (
                            <div
                              className={`w-9 h-9 rounded-full flex items-center justify-center font-black text-xs text-white shrink-0 shadow-xs ${
                                isTeacher ? "bg-indigo-600" : "bg-teal-600"
                              }`}
                            >
                              {ticket.user.firstName.charAt(0)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="font-black text-foreground text-xs truncate">
                                {ticket.user.firstName} {ticket.user.lastName}
                              </p>
                              {isTeacher ? (
                                <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30 whitespace-nowrap">
                                  معلم 👨‍🏫
                                </span>
                              ) : (
                                <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-teal-500/15 text-teal-600 dark:text-teal-400 border border-teal-500/30 whitespace-nowrap">
                                  طالب 🎓
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-muted font-mono truncate flex items-center gap-1 mt-0.5">
                              <Mail className="w-2.5 h-2.5" />
                              {ticket.user.email}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Tenant & Destination */}
                      <td className="py-4 px-5 whitespace-nowrap">
                        {ticket.tenant ? (
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              <Building2 className="w-3.5 h-3.5 text-muted shrink-0" />
                              <span className="font-bold text-foreground truncate max-w-[150px]">
                                {ticket.tenant.name}
                              </span>
                            </div>
                            <p className="text-[10px] text-muted font-mono ps-5">
                              {ticket.tenant.subdomain}.riwaq-academy.org
                            </p>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400 font-black text-[10px] border border-purple-500/20">
                            <span>إدارة المنصة العامة 🛡️</span>
                          </div>
                        )}
                      </td>

                      {/* Category */}
                      <td className="py-4 px-5 whitespace-nowrap font-bold">
                        <span className="text-foreground/90">
                          {ticket.category === "TECHNICAL"
                            ? "مشكلة تقنية ⚙️"
                            : ticket.category === "FINANCIAL"
                            ? "مالية 💳"
                            : ticket.category === "ACADEMIC"
                            ? "أكاديمية 📚"
                            : "عام 💡"}
                        </span>
                      </td>

                      {/* Priority */}
                      <td className="py-4 px-5 whitespace-nowrap">{getPriorityBadge(ticket.priority)}</td>

                      {/* Status + Quick Select */}
                      <td className="py-4 px-5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          {getStatusBadge(ticket.status)}
                          <select
                            disabled={updatingId === ticket.id}
                            value={ticket.status}
                            onChange={(e) => handleQuickStatusChange(ticket.id, e.target.value)}
                            className="bg-surface-hover/80 hover:bg-surface-hover border border-border-ui text-[10px] font-bold text-muted hover:text-foreground rounded-lg px-2 py-1 cursor-pointer transition-colors"
                            title="تغيير سريع للحالة"
                          >
                            <option value="OPEN">بانتظار الرد</option>
                            <option value="IN_PROGRESS">قيد المتابعة</option>
                            <option value="RESOLVED">تم الحل</option>
                            <option value="CLOSED">إغلاق</option>
                          </select>
                        </div>
                      </td>

                      {/* Updated At */}
                      <td className="py-4 px-5 whitespace-nowrap text-muted text-[11px] font-mono">
                        {new Date(ticket.updatedAt).toLocaleDateString("ar-EG", {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>

                      {/* Action */}
                      <td className="py-4 px-5 text-end whitespace-nowrap">
                        <Link
                          href={`/admin/support/${ticket.id}`}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-black text-xs shadow-md shadow-primary-600/20 transition-all hover:scale-105"
                        >
                          <span>متابعة والرد</span>
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Bar */}
        {meta.totalPages > 1 && (
          <div className="p-4 border-t border-border-ui">
            <PaginationBar meta={meta} onPageChange={(p) => fetchTickets(p)} />
          </div>
        )}
      </div>
    </div>
  );
}
