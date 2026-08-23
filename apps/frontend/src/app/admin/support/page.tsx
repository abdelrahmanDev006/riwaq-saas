"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import api from "@/lib/api";
import PaginationBar from "@/components/PaginationBar";
import {
  Headphones,
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  MessageSquare,
  Building2,
  Flame,
  CheckCircle,
  ExternalLink,
  ChevronLeft,
  Filter,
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

export default function SuperAdminSupportPage() {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [meta, setMeta] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [tenants, setTenants] = useState<any[]>([]);
  const [selectedTenantId, setSelectedTenantId] = useState<string>("");

  useEffect(() => {
    fetchTenants();
  }, []);

  useEffect(() => {
    fetchTickets(1);
  }, [statusFilter, categoryFilter, selectedTenantId]);

  const fetchTenants = async () => {
    try {
      const res = await api.get("/admin/tenants?limit=100");
      setTenants(res.data.tenants || []);
    } catch (err) {
      console.error("Failed to load tenants", err);
    }
  };

  const fetchTickets = async (page = 1) => {
    try {
      setLoading(true);
      let queryUrl = `/support/tickets?page=${page}&limit=20`;
      if (statusFilter !== "ALL") queryUrl += `&status=${statusFilter}`;
      if (categoryFilter !== "ALL") queryUrl += `&category=${categoryFilter}`;
      if (selectedTenantId) queryUrl += `&tenantId=${selectedTenantId}`;
      if (searchQuery.trim()) queryUrl += `&q=${encodeURIComponent(searchQuery.trim())}`;

      const res = await api.get(queryUrl);
      setTickets(res.data.tickets || []);
      if (res.data.meta) setMeta(res.data.meta);
    } catch (err) {
      console.error("Failed to load admin support tickets", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchTickets(1);
  };

  const getStatusBadge = (status: SupportTicket["status"]) => {
    switch (status) {
      case "OPEN":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
            <Clock className="w-3 h-3 animate-pulse" />
            بانتظار الرد
          </span>
        );
      case "IN_PROGRESS":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
            <MessageSquare className="w-3 h-3" />
            قيد المتابعة
          </span>
        );
      case "RESOLVED":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="w-3 h-3" />
            تم الحل
          </span>
        );
      case "CLOSED":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20">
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
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-black bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
            <Flame className="w-3 h-3 text-rose-500 fill-rose-500" />
            حرجة
          </span>
        );
      case "HIGH":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20">
            عاجلة
          </span>
        );
      case "MEDIUM":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
            متوسطة
          </span>
        );
      case "LOW":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20">
            منخفضة
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-surface border border-border-ui shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-primary-600 text-white flex items-center justify-center shadow-md shadow-primary-600/20 shrink-0">
            <Headphones className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-black text-foreground tracking-tight">إدارة تذاكر الدعم الفني العامة</h1>
            <p className="text-xs text-muted font-medium mt-0.5">
              متابعة وحل مشاكل واستفسارات المعلمين والطلاب في كافة الأكاديميات التابعة للمنصة
            </p>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 rounded-xl bg-surface border border-border-ui shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3.5">
        {/* Status Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
          {[
            { key: "ALL", label: "كافة التذاكر" },
            { key: "OPEN", label: "المفتوحة" },
            { key: "IN_PROGRESS", label: "قيد المعالجة" },
            { key: "RESOLVED", label: "تم الحل" },
            { key: "CLOSED", label: "المغلقة" },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                statusFilter === tab.key
                  ? "bg-primary-600 text-white shadow-sm"
                  : "bg-surface-hover text-muted hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Filters and Search Input */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Tenant Selector */}
          <select
            value={selectedTenantId}
            onChange={(e) => setSelectedTenantId(e.target.value)}
            className="field-input text-xs py-1.5 px-3 rounded-lg font-bold w-auto bg-surface-hover"
          >
            <option value="">كافة الأكاديميات</option>
            {tenants.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.subdomain})
              </option>
            ))}
          </select>

          {/* Category Selector */}
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="field-input text-xs py-1.5 px-3 rounded-lg font-bold w-auto bg-surface-hover"
          >
            <option value="ALL">كافة التصنيفات</option>
            <option value="TECHNICAL">مشاكل تقنية</option>
            <option value="FINANCIAL">مالية واشتراكات</option>
            <option value="ACADEMIC">أكاديمية</option>
            <option value="GENERAL">عام ومقترحات</option>
          </select>

          <form onSubmit={handleSearchSubmit} className="relative flex-1 sm:w-60">
            <input
              type="text"
              placeholder="بحث برقم التذكرة أو الموضوع..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="field-input text-xs py-1.5 ps-8 pe-3 rounded-lg font-medium w-full"
            />
            <Search className="w-3.5 h-3.5 text-muted absolute start-2.5 top-1/2 -translate-y-1/2" />
          </form>
        </div>
      </div>

      {/* Tickets List Table */}
      <div className="bg-surface rounded-2xl border border-border-ui shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-10 h-10 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs text-muted font-bold">جاري تحميل تذاكر الدعم الفني...</p>
          </div>
        ) : tickets.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <Headphones className="w-10 h-10 text-muted mx-auto" />
            <h3 className="text-sm font-bold text-foreground">لا توجد تذاكر تطابق معايير البحث</h3>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse text-xs">
              <thead>
                <tr className="border-b border-border-ui bg-surface-hover/50 text-muted font-bold text-[11px]">
                  <th className="py-3 px-4 text-start">رقم التذكرة والموضوع</th>
                  <th className="py-3 px-4 text-start">الأكاديمية</th>
                  <th className="py-3 px-4 text-start">صاحب الطلب</th>
                  <th className="py-3 px-4 text-start">التصنيف</th>
                  <th className="py-3 px-4 text-start">الأولوية</th>
                  <th className="py-3 px-4 text-start">الحالة</th>
                  <th className="py-3 px-4 text-start">آخر نشاط</th>
                  <th className="py-3 px-4 text-end">الإجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-ui">
                {tickets.map((ticket) => (
                  <tr key={ticket.id} className="hover:bg-surface-hover/40 transition-colors group">
                    {/* Ticket Number & Subject */}
                    <td className="py-3.5 px-4 max-w-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-black text-primary-600 dark:text-primary-400 bg-primary-500/10 px-2 py-0.5 rounded border border-primary-500/20">
                          {ticket.ticketNumber}
                        </span>
                        {ticket._count?.messages ? (
                          <span className="flex items-center gap-0.5 text-[10px] text-muted font-bold bg-surface-hover px-1.5 py-0.5 rounded">
                            <MessageSquare className="w-3 h-3 text-primary-600" />
                            {ticket._count.messages}
                          </span>
                        ) : null}
                      </div>
                      <p className="font-bold text-foreground text-xs mt-1 truncate group-hover:text-primary-600 transition-colors">
                        {ticket.subject}
                      </p>
                      <p className="text-[11px] text-muted truncate max-w-xs">{ticket.description}</p>
                    </td>

                    {/* Tenant */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {ticket.tenant ? (
                        <div className="flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5 text-muted shrink-0" />
                          <span className="font-bold text-foreground truncate max-w-[130px]">
                            {ticket.tenant.name}
                          </span>
                        </div>
                      ) : (
                        <span className="text-muted font-medium">المنصة العامة</span>
                      )}
                    </td>

                    {/* Author */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        {ticket.user.avatarUrl ? (
                          <img
                            src={resolveStorageUrl(ticket.user.avatarUrl)!}
                            alt=""
                            className="w-6 h-6 rounded-full object-cover border border-border-ui"
                          />
                        ) : (
                          <div className="w-6 h-6 rounded-full bg-primary-600 text-white flex items-center justify-center font-bold text-[10px]">
                            {ticket.user.firstName.charAt(0)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-bold text-foreground text-xs leading-tight truncate">
                            {ticket.user.firstName} {ticket.user.lastName}
                          </p>
                          <span className="text-[10px] text-muted font-medium">
                            {ticket.user.role === "STUDENT" ? "طالب" : "معلم / مدير"}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Category */}
                    <td className="py-3.5 px-4 whitespace-nowrap font-bold text-primary-600">
                      {ticket.category === "TECHNICAL"
                        ? "مشكلة تقنية"
                        : ticket.category === "FINANCIAL"
                        ? "مالية"
                        : ticket.category === "ACADEMIC"
                        ? "أكاديمية"
                        : "عام"}
                    </td>

                    {/* Priority */}
                    <td className="py-3.5 px-4 whitespace-nowrap">{getPriorityBadge(ticket.priority)}</td>

                    {/* Status */}
                    <td className="py-3.5 px-4 whitespace-nowrap">{getStatusBadge(ticket.status)}</td>

                    {/* Updated At */}
                    <td className="py-3.5 px-4 whitespace-nowrap text-muted text-[11px] font-mono">
                      {new Date(ticket.updatedAt).toLocaleDateString("ar-EG", {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>

                    {/* Action */}
                    <td className="py-3.5 px-4 text-end whitespace-nowrap">
                      <Link
                        href={ticket.tenant ? `/${ticket.tenant.subdomain}/dashboard/support/${ticket.id}` : `/dashboard/support/${ticket.id}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-white font-bold text-xs shadow-sm transition-all"
                      >
                        <span>متابعة والرد</span>
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {meta.totalPages > 1 && (
          <div className="p-4 border-t border-border-ui">
            <PaginationBar
              meta={meta}
              onPageChange={(p) => fetchTickets(p)}
            />
          </div>
        )}
      </div>
    </div>
  );
}
