"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import api from "@/lib/api";
import PaginationBar from "@/components/PaginationBar";
import {
  Headphones,
  Search,
  CheckCircle2,
  MessageSquare,
  Building2,
  Flame,
  ChevronLeft,
  GraduationCap,
  RefreshCw,
  XCircle,
  Clock,
  ChevronDown,
  X,
  Users,
  ShieldCheck,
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
          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 inline-flex items-center gap-1 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
            بانتظار الرد
          </span>
        );
      case "IN_PROGRESS":
        return (
          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 inline-flex items-center gap-1 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
            قيد المتابعة
          </span>
        );
      case "RESOLVED":
        return (
          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 inline-flex items-center gap-1 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            تم الحل
          </span>
        );
      case "CLOSED":
        return (
          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-slate-500/10 text-slate-500 border border-slate-500/20 inline-flex items-center gap-1 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
            مغلقة
          </span>
        );
    }
  };

  const getPriorityBadge = (priority: SupportTicket["priority"]) => {
    switch (priority) {
      case "URGENT":
        return (
          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30 inline-flex items-center gap-1 whitespace-nowrap">
            <Flame className="w-2.5 h-2.5 fill-rose-500" />
            حرجة
          </span>
        );
      case "HIGH":
        return (
          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-600 dark:text-orange-400 border border-orange-500/30 whitespace-nowrap">
            عاجلة
          </span>
        );
      case "MEDIUM":
        return (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-surface-hover text-muted border border-border-ui whitespace-nowrap">
            متوسطة
          </span>
        );
      case "LOW":
        return (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-surface-hover text-muted border border-border-ui whitespace-nowrap">
            منخفضة
          </span>
        );
    }
  };

  return (
    <div className="space-y-5 max-w-[1400px] mx-auto pb-12 overflow-x-hidden">
      
      {/* 1. Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-primary-600 dark:text-primary-400 bg-primary-500/10 px-2.5 py-0.5 rounded-full inline-block">
              لوحة الإدارة • الدعم الفني
            </span>
            {stats.urgentCount > 0 && (
              <span className="text-[11px] font-black text-rose-600 dark:text-rose-400 bg-rose-500/10 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 animate-pulse">
                <Flame className="w-3 h-3 fill-rose-500" />
                {stats.urgentCount} تذاكر عاجلة
              </span>
            )}
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-foreground tracking-tight mt-1 flex items-center gap-2.5">
            <Headphones className="w-6 h-6 text-primary-600 dark:text-primary-400" />
            <span>إدارة تذاكر وشكاوى المعلمين والطلاب</span>
          </h1>
          <p className="text-xs text-muted font-medium mt-1">
            مركز موحد لمتابعة استفسارات وشكاوى المعلمين والطلاب عبر كافة الأكاديميات واتخاذ الإجراءات الفورية.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-center">
          <button
            onClick={() => fetchTickets(meta.page)}
            disabled={loading}
            className="px-3.5 py-2 rounded-xl border border-border-ui/80 bg-surface hover:bg-surface-hover text-foreground font-bold text-xs flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-primary-600 ${loading ? "animate-spin" : ""}`} />
            <span>تحديث التذاكر</span>
          </button>
        </div>
      </div>

      {/* 2. Slim Executive Metric Strip */}
      <div className="bg-surface border border-border-ui/80 rounded-2xl p-3 sm:p-4 shadow-xs">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-border-ui/60">
          
          {/* Segment 1: Teachers Platform Tickets */}
          <button
            onClick={() => setScopeFilter(scopeFilter === "teachers" ? "all" : "teachers")}
            className={`flex items-center gap-3 p-2 rounded-xl transition-all text-start cursor-pointer group ${
              scopeFilter === "teachers" ? "bg-indigo-500/10 ring-1 ring-indigo-500/30" : "hover:bg-surface-hover/60"
            }`}
          >
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-[11px] font-bold text-muted block truncate">شكاوى المعلمين</span>
              <div className="flex items-baseline gap-1.5 mt-0.5">
                <span className="text-xl font-black text-foreground font-sans tracking-tight" dir="ltr">
                  {stats.teachersCount}
                </span>
                <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400">للمنصة</span>
              </div>
            </div>
          </button>

          {/* Segment 2: Students Academy Tickets */}
          <button
            onClick={() => setScopeFilter(scopeFilter === "students" ? "all" : "students")}
            className={`flex items-center gap-3 p-2 pt-3 sm:pt-2 rounded-xl transition-all text-start cursor-pointer group ${
              scopeFilter === "students" ? "bg-teal-500/10 ring-1 ring-teal-500/30" : "hover:bg-surface-hover/60"
            }`}
          >
            <div className="w-10 h-10 rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-[11px] font-bold text-muted block truncate">استفسارات الطلاب</span>
              <div className="flex items-baseline gap-1.5 mt-0.5">
                <span className="text-xl font-black text-foreground font-sans tracking-tight" dir="ltr">
                  {stats.studentsCount}
                </span>
                <span className="text-[10px] font-bold text-teal-600 dark:text-teal-400">بالأكاديميات</span>
              </div>
            </div>
          </button>

          {/* Segment 3: Urgent & Critical Tickets */}
          <button
            onClick={() => setScopeFilter(scopeFilter === "urgent" ? "all" : "urgent")}
            className={`flex items-center gap-3 p-2 pt-3 sm:pt-2 rounded-xl transition-all text-start cursor-pointer group ${
              scopeFilter === "urgent" ? "bg-rose-500/10 ring-1 ring-rose-500/30" : "hover:bg-surface-hover/60"
            }`}
          >
            <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <Flame className="w-5 h-5 fill-rose-500/20" />
            </div>
            <div className="min-w-0">
              <span className="text-[11px] font-bold text-muted block truncate">تذاكر حرجة وعاجلة</span>
              <div className="flex items-baseline gap-1.5 mt-0.5">
                <span className={`text-xl font-black font-sans tracking-tight ${stats.urgentCount > 0 ? "text-rose-600 dark:text-rose-400" : "text-foreground"}`} dir="ltr">
                  {stats.urgentCount}
                </span>
                <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400">عاجل</span>
              </div>
            </div>
          </button>

          {/* Segment 4: Resolution & Rate */}
          <div className="flex items-center gap-3 p-2 pt-3 sm:pt-2">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-[11px] font-bold text-muted block truncate">نسبة الحل والمنجز</span>
              <div className="flex items-baseline gap-1.5 mt-0.5">
                <span className="text-xl font-black text-emerald-600 dark:text-emerald-400 font-sans tracking-tight" dir="ltr">
                  {stats.totalAllCount > 0 ? Math.round(((stats.resolvedCount + stats.closedCount) / stats.totalAllCount) * 100) : 100}%
                </span>
                <span className="text-[10px] font-bold text-muted">
                  ({stats.openCount} جديدة • {stats.inProgressCount} متابعة)
                </span>
              </div>
            </div>
          </div>

        </div>
      </div>

      {/* 3. Refined Filter & Search Controls */}
      <div className="bg-surface border border-border-ui/80 rounded-2xl p-3.5 sm:p-4 shadow-xs space-y-3.5">
        
        {/* Scope Tabs (Pill Segmented Control) */}
        <div className="flex items-center gap-1.5 bg-surface-hover/50 p-1 rounded-xl border border-border-ui/60 overflow-x-auto no-scrollbar">
          {[
            { key: "all", label: "كل التذاكر العامة", count: stats.totalAllCount },
            { key: "teachers", label: "شكاوى المعلمين (المنصة)", count: stats.teachersCount },
            { key: "students", label: "شكاوى الطلاب (الأكاديميات)", count: stats.studentsCount },
            { key: "urgent", label: "تذاكر عاجلة وحرجة", count: stats.urgentCount, isUrgent: true },
          ].map((tab) => {
            const isActive = scopeFilter === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setScopeFilter(tab.key as any)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs transition-all whitespace-nowrap cursor-pointer ${
                  isActive
                    ? "bg-primary-600 text-white shadow-xs font-black"
                    : "text-muted hover:text-foreground hover:bg-surface/80 font-bold"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                    isActive
                      ? "bg-white/25 text-white"
                      : tab.isUrgent && tab.count > 0
                      ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                      : "bg-surface-hover text-muted border border-border-ui/40"
                  }`}
                  dir="ltr"
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Inputs & Dropdowns Row */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5">
          {/* Search Input */}
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-muted absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="بحث برقم التذكرة، العنوان، اسم صاحب الطلب، أو البريد..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-10 text-xs ps-10 pe-9 rounded-xl bg-surface-hover/40 border border-border-ui/80 focus:border-primary-500 focus:bg-surface focus:outline-none transition-all font-medium text-foreground placeholder:text-muted"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute end-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground p-0.5 cursor-pointer"
                title="مسح البحث"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Academy Dropdown */}
          <div className="relative min-w-[190px]">
            <select
              value={selectedTenantId}
              onChange={(e) => setSelectedTenantId(e.target.value)}
              className="w-full h-10 text-xs ps-3.5 pe-9 rounded-xl bg-surface-hover/40 border border-border-ui/80 focus:border-primary-500 focus:bg-surface focus:outline-none transition-all font-bold text-foreground appearance-none cursor-pointer"
            >
              <option value="">كافة الأكاديميات (الكل)</option>
              {tenants.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-muted absolute end-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Category Dropdown */}
          <div className="relative min-w-[145px]">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full h-10 text-xs ps-3.5 pe-9 rounded-xl bg-surface-hover/40 border border-border-ui/80 focus:border-primary-500 focus:bg-surface focus:outline-none transition-all font-bold text-foreground appearance-none cursor-pointer"
            >
              <option value="ALL">كافة التصنيفات</option>
              <option value="TECHNICAL">مشاكل تقنية</option>
              <option value="FINANCIAL">مالية واشتراكات</option>
              <option value="ACADEMIC">أكاديمية</option>
              <option value="GENERAL">عام ومقترحات</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-muted absolute end-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Status Dropdown */}
          <div className="relative min-w-[155px]">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full h-10 text-xs ps-3.5 pe-9 rounded-xl bg-surface-hover/40 border border-border-ui/80 focus:border-primary-500 focus:bg-surface focus:outline-none transition-all font-bold text-foreground appearance-none cursor-pointer"
            >
              <option value="ALL">كافة الحالات</option>
              <option value="OPEN">بانتظار الرد ({stats.openCount})</option>
              <option value="IN_PROGRESS">قيد المتابعة ({stats.inProgressCount})</option>
              <option value="RESOLVED">تم الحل ({stats.resolvedCount})</option>
              <option value="CLOSED">مغلقة ({stats.closedCount})</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-muted absolute end-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Reset Filters */}
          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="h-10 px-3.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors shrink-0 cursor-pointer"
              title="إعادة ضبط الفلاتر"
            >
              <XCircle className="w-4 h-4" />
              <span>إلغاء التصفية</span>
            </button>
          )}

        </div>
      </div>

      {/* 4. Content Area (Loading / Empty State / Ticket Horizon Rows) */}
      {loading ? (
        <div className="bg-surface border border-border-ui/80 rounded-2xl p-16 text-center space-y-3 shadow-xs">
          <div className="w-10 h-10 border-3 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-muted font-bold">جاري تحميل وتحديث تذاكر الدعم الفني...</p>
        </div>
      ) : tickets.length === 0 ? (
        <div className="bg-surface border border-border-ui/80 rounded-2xl p-12 sm:p-16 text-center space-y-4 shadow-xs">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary-500/10 to-indigo-500/15 border border-primary-500/20 text-primary-600 dark:text-primary-400 flex items-center justify-center mx-auto shadow-inner">
            {hasActiveFilters ? (
              <Search className="w-7 h-7" />
            ) : (
              <ShieldCheck className="w-7 h-7 text-emerald-500" />
            )}
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="text-base font-black text-foreground">
              {hasActiveFilters ? "لم يتم العثور على تذاكر مطابقة لمعايير البحث" : "صندوق التذاكر فارغ ولا توجد أي شكاوى معلقة"}
            </h3>
            <p className="text-xs text-muted font-medium leading-relaxed">
              {hasActiveFilters
                ? "جرب إزالة معايير البحث أو اختيار تصنيف آخر للعثور على تذاكر أخرى."
                : "جميع استفسارات المعلمين والطلاب تمت معالجتها بالكامل ولا توجد أي تذاكر بحاجة للتدخل."}
            </p>
          </div>
          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-bold text-xs transition-colors shadow-xs cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>إعادة ضبط كل الفلاتر</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {tickets.map((ticket) => {
            const isTeacher =
              ticket.user.role === "TENANT_ADMIN" || ticket.user.role === "INSTRUCTOR";
            const authorName = `${ticket.user.firstName || ""} ${ticket.user.lastName || ""}`.trim() || "مستخدم";
            const authorAvatar = resolveStorageUrl(ticket.user.avatarUrl);
            const authorInitial = authorName.charAt(0) || "م";

            return (
              <div
                key={ticket.id}
                className="bg-surface border border-border-ui/80 hover:border-primary-500/40 rounded-2xl p-4 sm:p-5 shadow-xs hover:shadow-md transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-4 group"
              >
                {/* Right: Ticket Main Information */}
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  {/* User Avatar */}
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-primary-600 to-indigo-700 text-white flex items-center justify-center font-black text-base shadow-xs shrink-0 overflow-hidden border border-border-ui/60 relative mt-0.5">
                    <span className="select-none">{authorInitial}</span>
                    {authorAvatar && (
                      <img
                        src={authorAvatar}
                        alt={authorName}
                        className="absolute inset-0 w-full h-full object-cover"
                        onError={(e) => {
                          (e.currentTarget as HTMLElement).style.display = "none";
                        }}
                      />
                    )}
                  </div>

                  {/* Details Body */}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    {/* Meta Tags Bar */}
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {/* Ticket Number */}
                      <span className="font-mono text-[11px] font-black text-primary-600 dark:text-primary-400 bg-primary-500/10 px-2 py-0.5 rounded-md border border-primary-500/20" dir="ltr">
                        {ticket.ticketNumber}
                      </span>

                      {/* Status Badge */}
                      {getStatusBadge(ticket.status)}

                      {/* Priority Badge */}
                      {getPriorityBadge(ticket.priority)}

                      {/* Category Badge */}
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-surface-hover text-muted border border-border-ui">
                        {ticket.category === "TECHNICAL"
                          ? "مشكلة تقنية"
                          : ticket.category === "FINANCIAL"
                          ? "مالية واشتراكات"
                          : ticket.category === "ACADEMIC"
                          ? "أكاديمية"
                          : "عام ومقترحات"}
                      </span>

                      {/* Messages Count */}
                      {ticket._count?.messages ? (
                        <span className="flex items-center gap-1 text-[10px] text-muted font-bold bg-surface-hover px-2 py-0.5 rounded-md border border-border-ui">
                          <MessageSquare className="w-3 h-3 text-primary-600" />
                          <span>{ticket._count.messages}</span>
                        </span>
                      ) : null}

                      {/* Attachment */}
                      {ticket.attachmentUrl && (
                        <span className="text-[10px] text-teal-600 dark:text-teal-400 font-bold bg-teal-500/10 px-2 py-0.5 rounded-md border border-teal-500/20">
                          مرفق
                        </span>
                      )}
                    </div>

                    {/* Subject Title */}
                    <Link
                      href={`/admin/support/${ticket.id}`}
                      className="block font-black text-sm text-foreground group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors leading-snug"
                    >
                      {ticket.subject}
                    </Link>

                    {/* Description Snippet */}
                    <p className="text-xs text-muted font-medium line-clamp-1">
                      {ticket.description}
                    </p>

                    {/* Author Details & Academy */}
                    <div className="flex items-center gap-3 text-xs text-muted font-medium flex-wrap pt-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-foreground">{authorName}</span>
                        {isTeacher ? (
                          <span className="text-[10px] font-black px-1.5 py-0.2 rounded bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30">
                            معلم
                          </span>
                        ) : (
                          <span className="text-[10px] font-black px-1.5 py-0.2 rounded bg-teal-500/15 text-teal-600 dark:text-teal-400 border border-teal-500/30">
                            طالب
                          </span>
                        )}
                      </div>

                      {ticket.tenant ? (
                        <div className="flex items-center gap-1 text-muted">
                          <Building2 className="w-3.5 h-3.5 text-muted shrink-0" />
                          <span className="font-bold text-foreground/80">{ticket.tenant.name}</span>
                        </div>
                      ) : (
                        <span className="text-[10px] font-black text-purple-600 dark:text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded border border-purple-500/20">
                          موجهة للمنصة العامة
                        </span>
                      )}

                      <div className="flex items-center gap-1 text-[11px] font-mono text-muted">
                        <Clock className="w-3 h-3 text-muted shrink-0" />
                        <span>
                          {new Date(ticket.updatedAt).toLocaleDateString("ar-EG", {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                    </div>

                  </div>
                </div>

                {/* Left: Quick Status & Primary Action */}
                <div className="flex items-center gap-2.5 self-end lg:self-center shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-border-ui/60 w-full lg:w-auto justify-end">
                  {/* Quick Status Select */}
                  <div className="relative">
                    <select
                      disabled={updatingId === ticket.id}
                      value={ticket.status}
                      onChange={(e) => handleQuickStatusChange(ticket.id, e.target.value)}
                      className="h-9 text-[11px] font-bold ps-2.5 pe-7 rounded-xl bg-surface-hover/70 border border-border-ui text-foreground hover:bg-surface-hover cursor-pointer transition-colors appearance-none"
                      title="تغيير سريع للحالة"
                    >
                      <option value="OPEN">بانتظار الرد</option>
                      <option value="IN_PROGRESS">قيد المتابعة</option>
                      <option value="RESOLVED">تم الحل</option>
                      <option value="CLOSED">إغلاق التذكرة</option>
                    </select>
                    <ChevronDown className="w-3 h-3 text-muted absolute end-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>

                  {/* Open Ticket Button */}
                  <Link
                    href={`/admin/support/${ticket.id}`}
                    className="h-9 px-4 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs hover:shadow transition-all cursor-pointer"
                  >
                    <span>عرض ومتابعة</span>
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </Link>
                </div>

              </div>
            );
          })}

          {/* Pagination Bar */}
          {meta.totalPages > 1 && (
            <div className="pt-2">
              <PaginationBar meta={meta} onPageChange={(p) => fetchTickets(p)} />
            </div>
          )}
        </div>
      )}

    </div>
  );
}
