"use client";

import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import api from "@/lib/api";
import PaginationBar from "@/components/PaginationBar";
import { PageHeader } from "@/components/ui/PageHeader";
import { MetricStrip } from "@/components/ui/MetricStrip";
import { DataTableShell } from "@/components/ui/DataTableShell";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import {
  Headphones,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  MessageSquare,
  Paperclip,
  X,
  UploadCloud,
  ChevronLeft,
  LifeBuoy,
  Flame,
  ShieldCheck,
  GraduationCap,
  ArrowRight,
  Filter,
  RefreshCw,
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

interface SupportMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  studentsCount?: number;
  platformCount?: number;
}

export default function SupportTicketsPage() {
  const [scope, setScope] = useState<"students" | "platform">("students");
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [meta, setMeta] = useState<SupportMeta>({ page: 1, limit: 15, total: 0, totalPages: 1, studentsCount: 0, platformCount: 0 });
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");

  // Form Fields
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<"TECHNICAL" | "FINANCIAL" | "ACADEMIC" | "GENERAL">("TECHNICAL");
  const [priority, setPriority] = useState<"LOW" | "MEDIUM" | "HIGH" | "URGENT">("MEDIUM");
  const [attachmentKey, setAttachmentKey] = useState<string | null>(null);
  const [attachmentPreview, setAttachmentPreview] = useState<string | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
  }, []);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const fetchTickets = async (page = 1, currentScope = scope) => {
    try {
      setLoading(true);
      let queryUrl = `/support/tickets?page=${page}&limit=15&scope=${currentScope}`;
      if (statusFilter !== "ALL") queryUrl += `&status=${statusFilter}`;
      if (categoryFilter !== "ALL") queryUrl += `&category=${categoryFilter}`;
      if (searchQuery.trim()) queryUrl += `&q=${encodeURIComponent(searchQuery.trim())}`;

      const res = await api.get(queryUrl);
      setTickets(res.data.tickets || []);
      if (res.data.meta) setMeta(res.data.meta);
    } catch (err) {
      console.error("Failed to load tickets", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTickets(1, scope);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, categoryFilter, scope]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchTickets(1, scope);
  };

  const handleFileUpload = async (file: File) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setFormError("حجم الملف يجب ألا يتجاوز 10 ميجابايت.");
      return;
    }

    setUploadingAttachment(true);
    setFormError("");

    try {
      const presignRes = await api.post("/uploads/presigned-attachment-url", {
        fileName: file.name,
        fileType: file.type || "image/jpeg",
        fileSize: file.size,
      });

      const { uploadUrl, key } = presignRes.data;

      const uploadRes = await fetch(uploadUrl, {
        method: "PUT",
        body: file,
        headers: {
          "Content-Type": file.type || "image/jpeg",
        },
      });

      if (!uploadRes.ok) {
        throw new Error("فشل رفع الملف إلى السيرفر");
      }

      setAttachmentKey(key);
      if (file.type.startsWith("image/")) {
        if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = URL.createObjectURL(file);
        setAttachmentPreview(previewUrlRef.current);
      } else {
        setAttachmentPreview("FILE");
      }
    } catch (err: any) {
      console.error("Upload error", err);
      setFormError(err.message || "حدث خطأ أثناء رفع المرفق");
    } finally {
      setUploadingAttachment(false);
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setFormSuccess("");

    if (!subject.trim() || subject.trim().length < 3) {
      setFormError("يرجى إدخال عنوان واضح للتذكرة (3 أحرف على الأقل).");
      return;
    }

    if (!description.trim() || description.trim().length < 5) {
      setFormError("يرجى كتابة تفاصيل المشكلة أو الاستفسار بالتفصيل.");
      return;
    }

    setSubmitting(true);
    try {
      await api.post("/support/tickets", {
        subject: subject.trim(),
        description: description.trim(),
        category,
        priority,
        attachmentUrl: attachmentKey || null,
      });

      setFormSuccess("تم إرسال تذكرة الدعم إلى إدارة المنصة بنجاح!");
      setSubject("");
      setDescription("");
      setAttachmentKey(null);
      setAttachmentPreview(null);
      setTimeout(() => {
        setIsModalOpen(false);
        setFormSuccess("");
        setScope("platform");
        fetchTickets(1, "platform");
      }, 1000);
    } catch (err: any) {
      setFormError(err.response?.data?.error || "حدث خطأ أثناء إنشاء التذكرة");
    } finally {
      setSubmitting(false);
    }
  };

  // KPIs
  const totalCount = meta.total || tickets.length;
  const openCount = tickets.filter((t) => t.status === "OPEN").length;
  const inProgressCount = tickets.filter((t) => t.status === "IN_PROGRESS").length;
  const resolvedCount = tickets.filter((t) => t.status === "RESOLVED" || t.status === "CLOSED").length;

  const getStatusBadge = (status: SupportTicket["status"]) => {
    switch (status) {
      case "OPEN":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/60">
            <Clock className="w-3 h-3 animate-pulse" />
            <span>بانتظار المراجعة</span>
          </span>
        );
      case "IN_PROGRESS":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20">
            <MessageSquare className="w-3 h-3" />
            <span>قيد المتابعة</span>
          </span>
        );
      case "RESOLVED":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="w-3 h-3" />
            <span>تم الحل</span>
          </span>
        );
      case "CLOSED":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20">
            <CheckCircle2 className="w-3 h-3" />
            <span>مغلقة</span>
          </span>
        );
    }
  };

  const getPriorityBadge = (priority: SupportTicket["priority"]) => {
    switch (priority) {
      case "URGENT":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-black bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
            <Flame className="w-3 h-3 text-rose-500" />
            <span>حرجة / فورية</span>
          </span>
        );
      case "HIGH":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-black bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/60">
            <AlertCircle className="w-3 h-3" />
            <span>عاجلة</span>
          </span>
        );
      case "MEDIUM":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-primary-500/10 text-primary-600 dark:text-primary-400 border border-primary-500/20">
            متوسطة
          </span>
        );
      case "LOW":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-500/10 text-muted border border-border-ui">
            منخفضة
          </span>
        );
    }
  };

  const getCategoryBadge = (category: SupportTicket["category"]) => {
    switch (category) {
      case "TECHNICAL":
        return <span className="text-xs font-black text-primary-600 dark:text-primary-400">مشكلة تقنية</span>;
      case "FINANCIAL":
        return <span className="text-xs font-black text-emerald-600 dark:text-emerald-400">مالية واشتراكات</span>;
      case "ACADEMIC":
        return <span className="text-xs font-black text-indigo-600 dark:text-indigo-400">استفسار أكاديمي</span>;
      default:
        return <span className="text-xs font-black text-muted">عام ومقترحات</span>;
    }
  };

  return (
    <div className="space-y-8 pb-24 text-foreground pt-2">
      <PageHeader
        title="مركز الدعم الفني والتذاكر"
        description="الرد على استفسارات وشكاوي طلابك، والتواصل الفوري المباشر مع إدارة منصة رِواق."
        actions={
          <Button
            variant="primary"
            onClick={() => setIsModalOpen(true)}
          >
            <ShieldCheck className="w-4 h-4 ml-2" />
            <span>فتح تذكرة لإدارة المنصة</span>
          </Button>
        }
      />

      {/* Main Scope Switcher Tabs */}
      <div className="flex items-center gap-2 p-1.5 bg-surface rounded-xl border border-border-ui">
        <button
          onClick={() => {
            setScope("students");
            fetchTickets(1, "students");
          }}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg font-black text-xs transition-all cursor-pointer ${
            scope === "students"
              ? "bg-primary-600 text-white shadow-xs"
              : "text-muted hover:text-foreground hover:bg-surface-hover"
          }`}
        >
          <GraduationCap className="w-4 h-4" />
          <span>استفسارات وشكاوى طلاب أكاديميتك</span>
          {meta.studentsCount !== undefined && meta.studentsCount > 0 && (
            <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold ${
              scope === "students" ? "bg-white/20 text-white" : "bg-primary-500/10 text-primary-600"
            }`}>
              {meta.studentsCount}
            </span>
          )}
        </button>

        <button
          onClick={() => {
            setScope("platform");
            fetchTickets(1, "platform");
          }}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg font-black text-xs transition-all cursor-pointer ${
            scope === "platform"
              ? "bg-teal-600 text-white shadow-xs"
              : "text-muted hover:text-foreground hover:bg-surface-hover"
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>تذاكري المرفوعة لإدارة رِواق</span>
          {meta.platformCount !== undefined && meta.platformCount > 0 && (
            <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold ${
              scope === "platform" ? "bg-white/20 text-white" : "bg-teal-500/10 text-teal-600"
            }`}>
              {meta.platformCount}
            </span>
          )}
        </button>
      </div>

      {/* Scope Context Alert */}
      <div className={`p-4 rounded-xl border text-xs font-bold flex items-center justify-between gap-3 ${
        scope === "students"
          ? "bg-primary-500/5 border-primary-500/20 text-primary-700 dark:text-primary-300"
          : "bg-teal-500/5 border-teal-500/20 text-teal-700 dark:text-teal-300"
      }`}>
        <div className="flex items-center gap-2.5">
          {scope === "students" ? (
            <>
              <GraduationCap className="w-4 h-4 shrink-0 text-primary-600" />
              <span>أنت تشاهد استفسارات وشكاوي طلاب أكاديميتك — يمكنك الرد المباشر عليهم ومساعدتهم.</span>
            </>
          ) : (
            <>
              <ShieldCheck className="w-4 h-4 shrink-0 text-teal-600" />
              <span>أنت تشاهد تذاكرك المرفوعة لإدارة منصة رِواق — لمتابعة الدعم الفني وترقيات الباقات.</span>
            </>
          )}
        </div>
      </div>

      {/* KPI Metric Strip */}
      <MetricStrip
        ariaLabel="إحصائيات تذاكر الدعم الفني"
        items={[
          { label: "إجمالي التذاكر", value: totalCount },
          { label: "بانتظار المراجعة", value: openCount, tone: openCount > 0 ? "danger" : "neutral" },
          { label: "قيد المعالجة", value: inProgressCount, tone: "neutral" },
          { label: "تم حلها", value: resolvedCount, tone: "positive" },
        ]}
      />

      {/* Filter Tabs & Search Bar */}
      <div className="bg-surface border border-border-ui rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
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
              className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all whitespace-nowrap cursor-pointer ${
                statusFilter === tab.key
                  ? "bg-primary-600 text-white shadow-xs"
                  : "bg-background text-muted hover:text-foreground border border-border-ui/60"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="bg-background border border-border-ui rounded-xl px-3 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-primary-500"
          >
            <option value="ALL">كافة التصنيفات</option>
            <option value="TECHNICAL">مشاكل تقنية</option>
            <option value="FINANCIAL">مالية واشتراكات</option>
            <option value="ACADEMIC">أكاديمية</option>
            <option value="GENERAL">عام ومقترحات</option>
          </select>

          <form onSubmit={handleSearchSubmit} className="relative flex-1 sm:w-64">
            <input
              type="text"
              placeholder="بحث برقم التذكرة أو الموضوع..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-background border border-border-ui rounded-xl pl-3 pr-9 py-2 text-xs font-bold text-foreground focus:outline-none focus:border-primary-500 shadow-inner"
            />
            <Search className="w-3.5 h-3.5 text-muted absolute right-3 top-1/2 -translate-y-1/2" />
          </form>
        </div>
      </div>

      {/* Tickets Table Card */}
      <div className="bg-surface border border-border-ui/70 rounded-3xl overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-16 text-center space-y-3">
            <div className="w-10 h-10 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs text-muted font-bold">جاري تحميل تذاكر الدعم...</p>
          </div>
        ) : tickets.length === 0 ? (
          <div className="p-16 text-center space-y-4">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-surface-hover text-muted flex items-center justify-center">
              {scope === "students" ? <GraduationCap className="w-8 h-8" /> : <ShieldCheck className="w-8 h-8" />}
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-black text-foreground">
                {scope === "students" ? "لا توجد تذاكر أو استفسارات من الطلاب حالياً" : "لم تقم بفتح أي تذاكر مع إدارة المنصة"}
              </h3>
              <p className="text-xs text-muted max-w-md mx-auto">
                {scope === "students"
                  ? "عندما يقوم أحد طلابك بفتح تذكرة استفسار، ستظهر هنا فوراً لتتمكن من الرد عليه ومساعدته."
                  : "عند مواجهة أي استفسار أو مشكلة، يمكنك فتح تذكرة وسيرد فريق دعم رِواق عليك في أسرع وقت."}
              </p>
            </div>
            {scope === "platform" && (
              <button
                onClick={() => setIsModalOpen(true)}
                className="mt-2 inline-flex items-center gap-2 px-6 py-2.5 bg-teal-600 hover:bg-teal-700 text-white font-black text-xs rounded-xl shadow-md transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>فتح تذكرة للمنصة الآن</span>
              </button>
            )}
          </div>
        ) : (
          <DataTableShell label="قائمة تذاكر الدعم الفني">
            <table className="w-full text-start min-w-[780px]">
              <thead>
                <tr className="border-b border-border-ui/60 bg-background/50 text-muted font-bold text-xs">
                  <th className="py-3.5 px-6 text-start">رقم التذكرة والموضوع</th>
                  <th className="py-3.5 px-6 text-start">صاحب الطلب</th>
                  <th className="py-3.5 px-6 text-start">التصنيف</th>
                  <th className="py-3.5 px-6 text-start">الأولوية</th>
                  <th className="py-3.5 px-6 text-start">الحالة</th>
                  <th className="py-3.5 px-6 text-start">آخر نشاط</th>
                  <th className="py-3.5 px-6 text-end">الإجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-ui/50">
                {tickets.map((ticket) => (
                  <tr key={ticket.id} className="hover:bg-surface-hover/50 transition-colors group">
                    <td className="py-4 px-6 max-w-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-black text-primary-600 dark:text-primary-400 bg-primary-500/10 px-2 py-0.5 rounded-lg border border-primary-500/20" dir="ltr">
                          {ticket.ticketNumber}
                        </span>
                        {ticket._count?.messages ? (
                          <span className="flex items-center gap-1 text-[11px] text-muted font-mono font-bold bg-background px-2 py-0.5 rounded-md border border-border-ui">
                            <MessageSquare className="w-3 h-3 text-primary-600" />
                            <span>{ticket._count.messages}</span>
                          </span>
                        ) : null}
                      </div>
                      <p className="font-black text-foreground text-xs mt-1 truncate group-hover:text-primary-600 transition-colors">
                        {ticket.subject}
                      </p>
                      <p className="text-[11px] text-muted truncate max-w-xs mt-0.5">{ticket.description}</p>
                    </td>

                    <td className="py-4 px-6">
                      <div className="flex items-center gap-2.5">
                        {ticket.user.avatarUrl ? (
                          <img
                            src={resolveStorageUrl(ticket.user.avatarUrl)!}
                            alt=""
                            className="w-7 h-7 rounded-xl object-cover border border-border-ui"
                          />
                        ) : (
                          <div className={`w-7 h-7 rounded-xl text-white flex items-center justify-center font-black text-xs font-mono shadow-xs ${
                            ticket.user.role === "STUDENT" ? "bg-primary-600" : "bg-teal-600"
                          }`}>
                            {ticket.user.firstName.charAt(0)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-black text-foreground text-xs leading-tight truncate">
                            {ticket.user.firstName} {ticket.user.lastName}
                          </p>
                          <span className="text-[10px] text-muted font-bold">
                            {ticket.user.role === "STUDENT" ? "طالب" : "أنت (المعلم)"}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td className="py-4 px-6 whitespace-nowrap">{getCategoryBadge(ticket.category)}</td>
                    <td className="py-4 px-6 whitespace-nowrap">{getPriorityBadge(ticket.priority)}</td>
                    <td className="py-4 px-6 whitespace-nowrap">{getStatusBadge(ticket.status)}</td>

                    <td className="py-4 px-6 whitespace-nowrap text-muted text-xs font-mono">
                      {new Date(ticket.updatedAt).toLocaleDateString("ar-EG", {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>

                    <td className="py-4 px-6 text-end whitespace-nowrap">
                      <Link
                        href={`/dashboard/support/${ticket.id}`}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-black text-xs transition-all border shadow-xs ${
                          scope === "students"
                            ? "bg-primary-600 hover:bg-primary-700 text-white border-primary-600"
                            : "bg-surface hover:bg-teal-600 hover:text-white text-foreground border-border-ui"
                        }`}
                      >
                        <span>{scope === "students" ? "متابعة والرد" : "فتح التذكرة"}</span>
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataTableShell>
        )}

        {meta.totalPages > 1 && (
          <div className="p-4 border-t border-border-ui/60">
            <PaginationBar
              meta={meta}
              onPageChange={(p) => fetchTickets(p, scope)}
            />
          </div>
        )}
      </div>

      {/* Create Ticket Modal */}
      {isModalOpen &&
        mounted &&
        createPortal(
          <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-200">
            <div className="bg-surface border border-border-ui/70 rounded-3xl max-w-lg w-full p-6 md:p-8 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-border-ui/60 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-teal-500/10 text-teal-600 flex items-center justify-center">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-black text-foreground text-base">فتح تذكرة لإدارة منصة رِواق</h3>
                    <p className="text-xs text-muted mt-0.5">سيقوم فريق الدعم الفني بمراجعة طلبك والرد السريع</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="w-8 h-8 rounded-xl bg-surface-hover text-muted hover:text-foreground flex items-center justify-center transition-colors font-black text-sm cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {formError && (
                <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {formSuccess && (
                <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{formSuccess}</span>
                </div>
              )}

              <form onSubmit={handleCreateTicket} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-black text-foreground">
                    عنوان التذكرة أو المشكلة *
                  </label>
                  <input
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="مثال: استفسار حول ترقية باقة الأكاديمية إلى Pro"
                    className="w-full bg-background border border-border-ui rounded-2xl px-4 py-2.5 text-xs font-bold text-foreground focus:outline-none focus:border-teal-500 shadow-inner"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-black text-foreground">التصنيف</label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as any)}
                      className="w-full bg-background border border-border-ui rounded-2xl px-3 py-2.5 text-xs font-bold text-foreground focus:outline-none focus:border-teal-500"
                    >
                      <option value="TECHNICAL">مشكلة تقنية</option>
                      <option value="FINANCIAL">مالية واشتراكات</option>
                      <option value="ACADEMIC">أكاديمية ودورات</option>
                      <option value="GENERAL">عام ومقترحات</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-black text-foreground">مستوى الأولوية</label>
                    <select
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as any)}
                      className="w-full bg-background border border-border-ui rounded-2xl px-3 py-2.5 text-xs font-bold text-foreground focus:outline-none focus:border-teal-500"
                    >
                      <option value="LOW">منخفضة</option>
                      <option value="MEDIUM">متوسطة</option>
                      <option value="HIGH">عاجلة</option>
                      <option value="URGENT">حرجة / فورية</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-black text-foreground">
                    تفاصيل التذكرة *
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="اشرح مشكلتك أو استفسارك بالتفصيل..."
                    className="w-full bg-background border border-border-ui rounded-2xl p-3.5 text-xs font-medium text-foreground focus:outline-none focus:border-teal-500 shadow-inner resize-none leading-relaxed"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-black text-foreground">إرفاق لقطة شاشة / ملف (اختياري)</label>
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0])}
                    className="hidden"
                    accept="image/*,.pdf"
                  />

                  {attachmentKey ? (
                    <div className="flex items-center justify-between p-3.5 rounded-2xl bg-background border border-border-ui shadow-inner">
                      <div className="flex items-center gap-2.5">
                        {attachmentPreview && attachmentPreview !== "FILE" ? (
                          <img src={attachmentPreview} alt="Preview" className="w-10 h-10 rounded-xl object-cover" />
                        ) : (
                          <Paperclip className="w-5 h-5 text-primary-600" />
                        )}
                        <span className="text-xs font-bold text-foreground">تم إرفاق الملف بنجاح</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setAttachmentKey(null);
                          setAttachmentPreview(null);
                        }}
                        className="text-rose-500 hover:text-rose-600 text-xs font-black cursor-pointer"
                      >
                        حذف
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={uploadingAttachment}
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full border-2 border-dashed border-border-ui hover:border-teal-500 rounded-2xl p-5 text-center transition-colors flex flex-col items-center justify-center gap-1.5 text-muted hover:text-teal-600 cursor-pointer bg-background"
                    >
                      {uploadingAttachment ? (
                        <div className="flex items-center gap-2">
                          <div className="w-5 h-5 border-2 border-teal-600 border-t-transparent rounded-full animate-spin" />
                          <span className="text-xs font-bold">جاري رفع المرفق...</span>
                        </div>
                      ) : (
                        <>
                          <UploadCloud className="w-6 h-6" />
                          <span className="text-xs font-black">اضغط هنا لرفع صورة المشكلة</span>
                          <span className="text-[10px] text-muted">PNG أو JPG أو PDF (بحد أقصى 10MB)</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-border-ui/60">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-5 py-2.5 rounded-xl border border-border-ui text-xs font-bold text-muted hover:text-foreground hover:bg-surface-hover transition-colors cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || uploadingAttachment}
                    className="px-6 py-2.5 bg-teal-600 hover:bg-teal-700 active:scale-98 disabled:opacity-50 text-white font-black text-xs rounded-xl shadow-md shadow-teal-600/20 transition-all cursor-pointer"
                  >
                    {submitting ? "جاري الإرسال..." : "إرسال التذكرة للمنصة"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
