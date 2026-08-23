"use client";

import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useParams } from "next/navigation";
import api from "@/lib/api";
import PaginationBar from "@/components/PaginationBar";
import {
  Headphones,
  PlusCircle,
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
  ShieldAlert,
  Flame,
  ArrowUpRight,
  Filter,
  CheckCircle,
  HelpCircle,
  User,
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

export default function SupportTicketsPage() {
  const params = useParams();
  const tenant = (params?.tenant as string) || "";

  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [meta, setMeta] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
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

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    fetchTickets(1);
  }, [statusFilter, categoryFilter]);

  const fetchTickets = async (page = 1) => {
    try {
      setLoading(true);
      let queryUrl = `/support/tickets?page=${page}&limit=15`;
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

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchTickets(1);
  };

  const handleFileUpload = async (file: File) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setFormError("حجم الملف يجب ألا يتجاوز 10 ميجابايت");
      return;
    }

    setUploadingAttachment(true);
    setFormError("");

    try {
      // 1. Get presigned upload URL
      const presignRes = await api.post("/uploads/presigned-attachment-url", {
        fileName: file.name,
        fileType: file.type || "image/jpeg",
        fileSize: file.size,
      });

      const { uploadUrl, key } = presignRes.data;

      // 2. Direct upload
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
        setAttachmentPreview(URL.createObjectURL(file));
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
      setFormError("يرجى إدخال عنوان واضح للتذكرة (3 أحرف على الأقل)");
      return;
    }

    if (!description.trim() || description.trim().length < 5) {
      setFormError("يرجى كتابة تفاصيل المشكلة أو الاستفسار بالتفصيل");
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

      setFormSuccess("تم إنشاء تذكرة الدعم الفني بنجاح!");
      setSubject("");
      setDescription("");
      setAttachmentKey(null);
      setAttachmentPreview(null);
      setTimeout(() => {
        setIsModalOpen(false);
        setFormSuccess("");
        fetchTickets(1);
      }, 1200);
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
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
            <Clock className="w-3 h-3 animate-pulse" />
            بانتظار المراجعة
          </span>
        );
      case "IN_PROGRESS":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
            <MessageSquare className="w-3 h-3" />
            قيد المعالجة
          </span>
        );
      case "RESOLVED":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="w-3 h-3" />
            تم الحل
          </span>
        );
      case "CLOSED":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20">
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
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-black bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
            <Flame className="w-3 h-3 text-rose-500 fill-rose-500" />
            حرجة / فورية
          </span>
        );
      case "HIGH":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20">
            <AlertCircle className="w-3 h-3" />
            عاجلة
          </span>
        );
      case "MEDIUM":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
            متوسطة
          </span>
        );
      case "LOW":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20">
            منخفضة
          </span>
        );
    }
  };

  const getCategoryBadge = (category: SupportTicket["category"]) => {
    switch (category) {
      case "TECHNICAL":
        return <span className="text-xs font-bold text-primary-600 dark:text-primary-400">مشكلة تقنية</span>;
      case "FINANCIAL":
        return <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">مالية واشتراكات</span>;
      case "ACADEMIC":
        return <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">استفسار أكاديمي</span>;
      default:
        return <span className="text-xs font-bold text-muted">عام ومقترحات</span>;
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Top Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-surface border border-border-ui shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-primary-600 to-teal-400 p-0.5 shadow-md flex-shrink-0">
            <div className="w-full h-full bg-slate-900 rounded-[10px] flex items-center justify-center text-primary-400">
              <Headphones className="w-6 h-6" />
            </div>
          </div>
          <div>
            <h1 className="text-xl font-black text-foreground tracking-tight flex items-center gap-2">
              مركز الدعم الفني والتذاكر
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-primary-500/10 text-primary-600 dark:text-primary-400 font-bold border border-primary-500/20">
                خدمة 24/7
              </span>
            </h1>
            <p className="text-xs text-muted font-medium mt-0.5">
              متابعة تذاكر الدعم الفني، وتقديم طلبات المساعدة لإدارة المنصة أو متابعة مشاكل طلاب أكاديميتك
            </p>
          </div>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-bold text-xs shadow-md shadow-primary-600/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
        >
          <PlusCircle className="w-4 h-4" />
          <span>فتح تذكرة دعم جديدة</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-xl bg-surface border border-border-ui shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center shrink-0">
            <LifeBuoy className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-muted">إجمالي التذاكر</p>
            <p className="text-lg font-black text-foreground">{totalCount}</p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-surface border border-border-ui shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-muted">بانتظار المراجعة</p>
            <p className="text-lg font-black text-foreground">{openCount}</p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-surface border border-border-ui shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <MessageSquare className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-muted">قيد المعالجة</p>
            <p className="text-lg font-black text-foreground">{inProgressCount}</p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-surface border border-border-ui shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-muted">تم حلها بنجاح</p>
            <p className="text-lg font-black text-foreground">{resolvedCount}</p>
          </div>
        </div>
      </div>

      {/* Filter Tabs & Search Toolbar */}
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

        {/* Category & Search */}
        <div className="flex items-center gap-2">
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

          <form onSubmit={handleSearchSubmit} className="relative flex-1 sm:w-64">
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

      {/* Tickets List */}
      <div className="bg-surface rounded-2xl border border-border-ui shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-10 h-10 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs text-muted font-bold">جاري تحميل تذاكر الدعم الفني...</p>
          </div>
        ) : tickets.length === 0 ? (
          <div className="p-12 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center">
              <Headphones className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-foreground">لا توجد تذاكر دعم فني حالياً</h3>
              <p className="text-xs text-muted mt-1 max-w-sm mx-auto">
                عند مواجهة أي استفسار أو مشكلة تقنية، يمكنك فتح تذكرة جديدة وسيقوم فريق الدعم بالرد الفوري عليك.
              </p>
            </div>
            <button
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-bold text-xs shadow-md transition-all"
            >
              <PlusCircle className="w-4 h-4" />
              <span>فتح أول تذكرة الآن</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse text-xs">
              <thead>
                <tr className="border-b border-border-ui bg-surface-hover/50 text-muted font-bold text-[11px]">
                  <th className="py-3 px-4 text-start">رقم التذكرة والموضوع</th>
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
                    {/* Ticket & Subject */}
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

                    {/* Author */}
                    <td className="py-3.5 px-4">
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
                            {ticket.user.role === "STUDENT" ? "طالب" : "معلم / مسؤول"}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Category */}
                    <td className="py-3.5 px-4 whitespace-nowrap">{getCategoryBadge(ticket.category)}</td>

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
                        href={`/dashboard/support/${ticket.id}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-hover hover:bg-primary-600 hover:text-white text-foreground font-bold text-xs transition-colors border border-border-ui shadow-sm"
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

      {/* Create Ticket Modal */}
      {isModalOpen &&
        mounted &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-surface border border-border-ui rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-border-ui pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center">
                    <Headphones className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-black text-foreground text-base">فتح تذكرة دعم فني جديدة</h3>
                    <p className="text-xs text-muted">سيقوم فريق الدعم الفني بمراجعة طلبك والرد بأسرع وقت</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="w-8 h-8 rounded-lg text-muted hover:text-foreground hover:bg-surface-hover flex items-center justify-center transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {formError && (
                <div className="p-3 bg-danger-50 dark:bg-danger-500/10 border border-danger-200 dark:border-danger-500/20 rounded-xl text-danger-600 dark:text-danger-400 font-bold text-xs">
                  {formError}
                </div>
              )}

              {formSuccess && (
                <div className="p-3 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 rounded-xl text-emerald-600 dark:text-emerald-400 font-bold text-xs">
                  {formSuccess}
                </div>
              )}

              <form onSubmit={handleCreateTicket} className="space-y-4 text-xs">
                {/* Subject */}
                <div className="space-y-1">
                  <label className="font-bold text-foreground">عنوان التذكرة / المشكلة *</label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: استفسار بخصوص رفع المحاضرات بجودة 1080p"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="field-input text-xs py-2 px-3 rounded-xl font-medium w-full"
                  />
                </div>

                {/* Category & Priority Grid */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-bold text-foreground">نوع الاستفسار / التصنيف</label>
                    <select
                      value={category}
                      onChange={(e: any) => setCategory(e.target.value)}
                      className="field-input text-xs py-2 px-3 rounded-xl font-bold w-full bg-surface"
                    >
                      <option value="TECHNICAL">مشكلة تقنية</option>
                      <option value="FINANCIAL">استفسار مالي واشتراكات</option>
                      <option value="ACADEMIC">استفسار أكاديمي</option>
                      <option value="GENERAL">اقتراح أو استفسار عام</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-foreground">درجة الأهمية / الأولوية</label>
                    <select
                      value={priority}
                      onChange={(e: any) => setPriority(e.target.value)}
                      className="field-input text-xs py-2 px-3 rounded-xl font-bold w-full bg-surface"
                    >
                      <option value="LOW">منخفضة (استفسار عادي)</option>
                      <option value="MEDIUM">متوسطة</option>
                      <option value="HIGH">عاجلة (تؤثر على الطلاب)</option>
                      <option value="URGENT">حرجة / فورية 🔴</option>
                    </select>
                  </div>
                </div>

                {/* Description */}
                <div className="space-y-1">
                  <label className="font-bold text-foreground">تفاصيل المشكلة أو الرسالة *</label>
                  <textarea
                    required
                    rows={4}
                    placeholder="يرجى كتابة تفاصيل المشكلة بدقة، والخطوات التي قمت بها..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="field-input text-xs py-2 px-3 rounded-xl font-medium w-full resize-none"
                  />
                </div>

                {/* File Attachment */}
                <div className="space-y-1.5">
                  <label className="font-bold text-foreground flex items-center justify-between">
                    <span>إرفاق صورة أو سكرين شوت (اختياري)</span>
                    <span className="text-[10px] text-muted font-normal">الحد الأقصى 10 ميجابايت</span>
                  </label>

                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0])}
                    className="hidden"
                    accept="image/*,.pdf"
                  />

                  {attachmentPreview ? (
                    <div className="flex items-center justify-between p-2.5 rounded-xl bg-surface-hover border border-border-ui">
                      <div className="flex items-center gap-2 min-w-0">
                        <Paperclip className="w-4 h-4 text-primary-600 shrink-0" />
                        <span className="text-xs font-bold text-foreground truncate">تم إرفاق الملف بنجاح</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setAttachmentKey(null);
                          setAttachmentPreview(null);
                        }}
                        className="text-danger-500 hover:text-danger-600 text-xs font-bold"
                      >
                        إزالة
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={uploadingAttachment}
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full py-3 px-4 rounded-xl border border-dashed border-border-ui hover:border-primary-500 bg-surface-hover/50 hover:bg-surface-hover text-muted hover:text-foreground flex items-center justify-center gap-2 transition-all"
                    >
                      <UploadCloud className="w-4 h-4 text-primary-600" />
                      <span className="font-bold">
                        {uploadingAttachment ? "جاري رفع الملف..." : "اضغط لاختيار صورة أو لقطة شاشة"}
                      </span>
                    </button>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border-ui">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-surface-hover text-muted hover:text-foreground font-bold"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || uploadingAttachment}
                    className="px-5 py-2 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-bold shadow-md disabled:opacity-50 transition-all"
                  >
                    {submitting ? "جاري الإرسال..." : "إرسال التذكرة"}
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
