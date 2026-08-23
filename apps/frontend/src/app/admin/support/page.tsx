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
    }, 400);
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

      // Update in local state
      setTickets((prev) =>
        prev.map((t) => (t.id === ticketId ? { ...t, status: res.data.ticket.status } : t))
      );

      // Re-fetch counts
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
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shadow-xs">
            <Clock className="w-3 h-3 animate-pulse" />
            بانتظار الرد
          </span>
        );
      case "IN_PROGRESS":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 shadow-xs">
            <MessageSquare className="w-3 h-3" />
            قيد المتابعة
          </span>
        );
      case "RESOLVED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shadow-xs">
            <CheckCircle2 className="w-3 h-3" />
            تم الحل
          </span>
        );
      case "CLOSED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20 shadow-xs">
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
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30">
            <Flame className="w-3 h-3 fill-rose-500 text-rose-500" />
            حرجة
          </span>
        );
      case "HIGH":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-orange-500/15 text-orange-600 dark:text-orange-400 border border-orange-500/30">
            <Zap className="w-3 h-3 text-orange-500" />
            عاجلة
          </span>
        );
      case "MEDIUM":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
            متوسطة
          </span>
        );
      case "LOW":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20">
            منخفضة
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-linear-to-r from-primary-900 via-primary-800 to-indigo-900 p-6 md:p-8 text-white shadow-xl">
        <div className="absolute -end-10 -top-10 w-64 h-64 bg-white/5 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md text-xs font-bold text-white/90 border border-white/10">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              مركز الدعم الفني العام لمنصة رِواق
            </div>
            <h1 className="text-2xl md:text-3xl font-black tracking-tight">
              إدارة شكاوى واستفسارات المعلمين والطلاب 🛡️
            </h1>
            <p className="text-sm text-white/80 max-w-2xl font-medium leading-relaxed">
              تحكم مركزي شامل لمتابعة كافة الشكاوى التقنية والمالية والأكاديمية، والرد المباشر بصفتك فريق الدعم الفني للإدارة العامة.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => fetchTickets(meta.page)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-all border border-white/15 backdrop-blur-md"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>تحديث البيانات</span>
            </button>
          </div>
        </div>
      </div>

      {/* Top 4 KPI Interactive Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Teachers Platform Tickets */}
        <button
          onClick={() => setScopeFilter(scopeFilter === "teachers" ? "all" : "teachers")}
          className={`text-start p-5 rounded-2xl border transition-all duration-300 relative overflow-hidden group shadow-sm ${
            scopeFilter === "teachers"
              ? "bg-primary-500/10 border-primary-500 ring-2 ring-primary-500/30"
              : "bg-surface border-border-ui hover:border-primary-500/50 hover:shadow-md"
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="w-11 h-11 rounded-xl bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center font-black group-hover:scale-110 transition-transform">
              👨‍🏫
            </div>
            <span className="text-[11px] font-black px-2 py-0.5 rounded-full bg-primary-500/10 text-primary-600 border border-primary-500/20">
              موجهة للمنصة
            </span>
          </div>
          <div className="mt-4">
            <span className="text-2xl font-black text-foreground tracking-tight">
              {stats.teachersCount}
            </span>
            <p className="text-xs font-bold text-muted mt-0.5">تذاكر المعلمين والمدراء</p>
          </div>
          <div className="mt-2 text-[10px] text-primary-600 dark:text-primary-400 font-bold flex items-center gap-1">
            <span>انقر للفلترة والتصفح</span>
            <ChevronLeft className="w-3 h-3" />
          </div>
        </button>

        {/* Students Academy Tickets */}
        <button
          onClick={() => setScopeFilter(scopeFilter === "students" ? "all" : "students")}
          className={`text-start p-5 rounded-2xl border transition-all duration-300 relative overflow-hidden group shadow-sm ${
            scopeFilter === "students"
              ? "bg-teal-500/10 border-teal-500 ring-2 ring-teal-500/30"
              : "bg-surface border-border-ui hover:border-teal-500/50 hover:shadow-md"
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="w-11 h-11 rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400 flex items-center justify-center font-black group-hover:scale-110 transition-transform">
              <GraduationCap className="w-6 h-6 text-teal-600" />
            </div>
            <span className="text-[11px] font-black px-2 py-0.5 rounded-full bg-teal-500/10 text-teal-600 border border-teal-500/20">
              تذاكر الطلاب
            </span>
          </div>
          <div className="mt-4">
            <span className="text-2xl font-black text-foreground tracking-tight">
              {stats.studentsCount}
            </span>
            <p className="text-xs font-bold text-muted mt-0.5">استفسارات وشكاوى الطلاب</p>
          </div>
          <div className="mt-2 text-[10px] text-teal-600 dark:text-teal-400 font-bold flex items-center gap-1">
            <span>انقر للفلترة والتصفح</span>
            <ChevronLeft className="w-3 h-3" />
          </div>
        </button>

        {/* Urgent & Critical Tickets */}
        <button
          onClick={() => setScopeFilter(scopeFilter === "urgent" ? "all" : "urgent")}
          className={`text-start p-5 rounded-2xl border transition-all duration-300 relative overflow-hidden group shadow-sm ${
            scopeFilter === "urgent"
              ? "bg-rose-500/10 border-rose-500 ring-2 ring-rose-500/30"
              : "bg-surface border-border-ui hover:border-rose-500/50 hover:shadow-md"
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="w-11 h-11 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center font-black group-hover:scale-110 transition-transform">
              <Flame className="w-6 h-6 fill-rose-500 text-rose-500 animate-pulse" />
            </div>
            <span className="text-[11px] font-black px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-600 border border-rose-500/20">
              تحتاج تدخل عاجل
            </span>
          </div>
          <div className="mt-4">
            <span className="text-2xl font-black text-rose-600 dark:text-rose-400 tracking-tight">
              {stats.urgentCount}
            </span>
            <p className="text-xs font-bold text-muted mt-0.5">تذاكر حرجة وعاجلة مفتوحة</p>
          </div>
          <div className="mt-2 text-[10px] text-rose-600 dark:text-rose-400 font-bold flex items-center gap-1">
            <span>عرض التذاكر العاجلة</span>
            <ChevronLeft className="w-3 h-3" />
          </div>
        </button>

        {/* Total & Resolution Rate */}
        <div className="p-5 rounded-2xl bg-surface border border-border-ui shadow-sm">
          <div className="flex items-center justify-between">
            <div className="w-11 h-11 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-black">
              <CheckCircle2 className="w-6 h-6 text-emerald-600" />
            </div>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-surface-hover text-muted">
              الإجمالي: {stats.totalAllCount}
            </span>
          </div>
          <div className="mt-4">
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-foreground tracking-tight">
                {stats.resolvedCount + stats.closedCount}
              </span>
              <span className="text-xs font-bold text-emerald-600">
                ({stats.totalAllCount > 0 ? Math.round(((stats.resolvedCount + stats.closedCount) / stats.totalAllCount) * 100) : 0}% تم الحل)
              </span>
            </div>
            <p className="text-xs font-bold text-muted mt-0.5">
              مفتوحة: <strong className="text-amber-600">{stats.openCount}</strong> | قيد المتابعة: <strong className="text-blue-600">{stats.inProgressCount}</strong>
            </p>
          </div>
        </div>
      </div>

      {/* Scope Navigation Tabs */}
      <div className="flex items-center gap-2 p-1.5 rounded-2xl bg-surface border border-border-ui overflow-x-auto scrollbar-none shadow-xs">
        {[
          { key: "all", label: "كل التذاكر العامة 📑", count: stats.totalAllCount },
          { key: "teachers", label: "شكاوى المعلمين الموجهة للمنصة 👨‍🏫", count: stats.teachersCount },
          { key: "students", label: "شكاوى واستفسارات الطلاب 🎓", count: stats.studentsCount },
          { key: "urgent", label: "تذاكر عاجلة وحرجة ⚡", count: stats.urgentCount },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setScopeFilter(tab.key as any)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black transition-all whitespace-nowrap ${
              scopeFilter === tab.key
                ? "bg-primary-600 text-white shadow-md shadow-primary-600/20"
                : "text-muted hover:text-foreground hover:bg-surface-hover"
            }`}
          >
            <span>{tab.label}</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                scopeFilter === tab.key
                  ? "bg-white/20 text-white"
                  : "bg-surface-hover text-muted border border-border-ui"
              }`}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Advanced Filters & Search Bar */}
      <div className="p-4 rounded-2xl bg-surface border border-border-ui shadow-sm space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Status Quick Filters */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0 scrollbar-none">
            {[
              { key: "ALL", label: "الكل", count: stats.totalAllCount },
              { key: "OPEN", label: "بانتظار الرد", count: stats.openCount },
              { key: "IN_PROGRESS", label: "قيد المتابعة", count: stats.inProgressCount },
              { key: "RESOLVED", label: "تم الحل", count: stats.resolvedCount },
              { key: "CLOSED", label: "مغلقة", count: stats.closedCount },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
                  statusFilter === tab.key
                    ? "bg-foreground text-background shadow-xs font-black"
                    : "bg-surface-hover text-muted hover:text-foreground"
                }`}
              >
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          {/* Academy, Category and Search */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Tenant Selector */}
            <div className="relative">
              <select
                value={selectedTenantId}
                onChange={(e) => setSelectedTenantId(e.target.value)}
                className="field-input text-xs py-2 px-3 rounded-xl font-bold w-auto bg-surface-hover border-border-ui pe-7"
              >
                <option value="">كافة الأكاديميات</option>
                {tenants.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.subdomain})
                  </option>
                ))}
              </select>
            </div>

            {/* Category Selector */}
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="field-input text-xs py-2 px-3 rounded-xl font-bold w-auto bg-surface-hover border-border-ui"
            >
              <option value="ALL">كافة التصنيفات</option>
              <option value="TECHNICAL">مشاكل تقنية ⚙️</option>
              <option value="FINANCIAL">مالية واشتراكات 💳</option>
              <option value="ACADEMIC">أكاديمية 📚</option>
              <option value="GENERAL">عام ومقترحات 💡</option>
            </select>

            {/* Search Input */}
            <div className="relative flex-1 sm:w-64">
              <input
                type="text"
                placeholder="بحث برقم التذكرة، الاسم، الإيميل، الأكاديمية..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="field-input text-xs py-2 ps-8 pe-3 rounded-xl font-medium w-full"
              />
              <Search className="w-3.5 h-3.5 text-muted absolute start-2.5 top-1/2 -translate-y-1/2" />
            </div>

            {/* Clear Filters Button */}
            {hasActiveFilters && (
              <button
                onClick={clearFilters}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 font-bold text-xs transition-colors"
                title="إلغاء جميع الفلاتر"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>إعادة ضبط</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Tickets List */}
      <div className="bg-surface rounded-3xl border border-border-ui shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-16 text-center space-y-3">
            <div className="w-10 h-10 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs text-muted font-bold">جاري تحميل وتحديث تذاكر الدعم الفني...</p>
          </div>
        ) : tickets.length === 0 ? (
          <div className="p-16 text-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-surface-hover text-muted flex items-center justify-center mx-auto">
              <Headphones className="w-7 h-7" />
            </div>
            <h3 className="text-base font-black text-foreground">لا توجد تذاكر تطابق معايير البحث الحالية</h3>
            <p className="text-xs text-muted font-medium max-w-sm mx-auto">
              جرب تغيير نوع التبويب أو تصفية الحالة أو إزالة معايير البحث للعثور على تذاكر أخرى.
            </p>
            {hasActiveFilters && (
              <button
                onClick={clearFilters}
                className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-600 text-white text-xs font-bold shadow-sm hover:bg-primary-700 transition-all"
              >
                <span>عرض كافة التذاكر</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse text-xs">
              <thead>
                <tr className="border-b border-border-ui bg-surface-hover/60 text-muted font-black text-[11px]">
                  <th className="py-3.5 px-4 text-start">رقم التذكرة والموضوع</th>
                  <th className="py-3.5 px-4 text-start">نوع المستخدم وصاحب الطلب</th>
                  <th className="py-3.5 px-4 text-start">الأكاديمية والجهة الموجهة</th>
                  <th className="py-3.5 px-4 text-start">التصنيف</th>
                  <th className="py-3.5 px-4 text-start">الأولوية</th>
                  <th className="py-3.5 px-4 text-start">الحالة</th>
                  <th className="py-3.5 px-4 text-start">آخر تحديث</th>
                  <th className="py-3.5 px-4 text-end">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-ui">
                {tickets.map((ticket) => {
                  const isTeacher =
                    ticket.user.role === "TENANT_ADMIN" || ticket.user.role === "INSTRUCTOR";
                  const isStudent = ticket.user.role === "STUDENT";

                  return (
                    <tr
                      key={ticket.id}
                      className="hover:bg-surface-hover/40 transition-colors group"
                    >
                      {/* Ticket Number & Subject */}
                      <td className="py-4 px-4 max-w-sm">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-[11px] font-black text-primary-600 dark:text-primary-400 bg-primary-500/10 px-2 py-0.5 rounded-md border border-primary-500/20">
                            {ticket.ticketNumber}
                          </span>
                          {ticket._count?.messages ? (
                            <span className="flex items-center gap-1 text-[10px] text-muted font-bold bg-surface-hover px-2 py-0.5 rounded-md border border-border-ui">
                              <MessageSquare className="w-3 h-3 text-primary-600" />
                              {ticket._count.messages} ردود
                            </span>
                          ) : null}
                          {ticket.attachmentUrl && (
                            <span className="text-[10px] text-primary-600 font-bold bg-primary-500/10 px-1.5 py-0.5 rounded">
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
                        <p className="text-[11px] text-muted truncate max-w-xs mt-0.5">
                          {ticket.description}
                        </p>
                      </td>

                      {/* Author & Role */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          {ticket.user.avatarUrl ? (
                            <img
                              src={resolveStorageUrl(ticket.user.avatarUrl)!}
                              alt=""
                              className="w-8 h-8 rounded-full object-cover border border-border-ui shadow-xs shrink-0"
                            />
                          ) : (
                            <div
                              className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs text-white shrink-0 shadow-xs ${
                                isTeacher ? "bg-indigo-600" : "bg-teal-600"
                              }`}
                            >
                              {ticket.user.firstName.charAt(0)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="font-bold text-foreground text-xs truncate">
                                {ticket.user.firstName} {ticket.user.lastName}
                              </p>
                              {isTeacher ? (
                                <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30">
                                  معلم 👨‍🏫
                                </span>
                              ) : (
                                <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-teal-500/15 text-teal-600 dark:text-teal-400 border border-teal-500/30">
                                  طالب 🎓
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-muted font-mono truncate flex items-center gap-1">
                              <Mail className="w-2.5 h-2.5" />
                              {ticket.user.email}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Tenant & Destination */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        {ticket.tenant ? (
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              <Building2 className="w-3.5 h-3.5 text-muted shrink-0" />
                              <span className="font-bold text-foreground truncate max-w-[140px]">
                                {ticket.tenant.name}
                              </span>
                            </div>
                            <p className="text-[10px] text-muted font-mono ps-5">
                              {ticket.tenant.subdomain}.riwaq-academy.org
                            </p>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-500/10 text-purple-600 dark:text-purple-400 font-bold text-[10px] border border-purple-500/20">
                            <span>إدارة المنصة العامة 🛡️</span>
                          </div>
                        )}
                      </td>

                      {/* Category */}
                      <td className="py-4 px-4 whitespace-nowrap font-bold">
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
                      <td className="py-4 px-4 whitespace-nowrap">{getPriorityBadge(ticket.priority)}</td>

                      {/* Status + Quick Status Dropdown */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          {getStatusBadge(ticket.status)}
                          <select
                            disabled={updatingId === ticket.id}
                            value={ticket.status}
                            onChange={(e) => handleQuickStatusChange(ticket.id, e.target.value)}
                            className="bg-transparent border-0 text-[10px] font-bold text-muted hover:text-foreground cursor-pointer focus:ring-0 p-0"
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
                      <td className="py-4 px-4 whitespace-nowrap text-muted text-[11px] font-mono">
                        {new Date(ticket.updatedAt).toLocaleDateString("ar-EG", {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>

                      {/* Action */}
                      <td className="py-4 px-4 text-end whitespace-nowrap">
                        <Link
                          href={`/admin/support/${ticket.id}`}
                          className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-black text-xs shadow-sm shadow-primary-600/20 transition-all hover:scale-105"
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
