"use client";

import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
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
  Flame,
  ShieldCheck,
  GraduationCap,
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
            قيد المتابعة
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
            <CheckCircle2 className="w-3 h-3" />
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
              متابعة استفسارات وشكاوي طلابك، والتواصل المباشر مع إدارة منصة رِواق
            </p>
          </div>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs shadow-md shadow-teal-600/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
        >
          <ShieldCheck className="w-4 h-4" />
          <span>فتح تذكرة دعم لإدارة المنصة</span>
        </button>
      </div>

      {/* Main Scope Switcher Tabs (Students vs Platform) */}
      <div className="flex items-center gap-2 p-1.5 bg-surface rounded-2xl border border-border-ui shadow-sm">
        <button
          onClick={() => {
            setScope("students");
            fetchTickets(1, "students");
          }}
          className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-black text-xs transition-all ${
            scope === "students"
              ? "bg-primary-600 text-white shadow-md shadow-primary-600/20"
              : "text-muted hover:text-foreground hover:bg-surface-hover"
          }`}
        >
          <GraduationCap className="w-4 h-4" />
          <span>استفسارات وشكاوى الطلاب</span>
          {meta.studentsCount !== undefined && meta.studentsCount > 0 && (
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                scope === "students"
                  ? "bg-white/20 text-white"
                  : "bg-primary-500/10 text-primary-600 dark:text-primary-400"
              }`}
            >
              {meta.studentsCount}
            </span>
          )}
        </button>

        <button
          onClick={() => {
            setScope("platform");
            fetchTickets(1, "platform");
          }}
          className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-black text-xs transition-all ${
            scope === "platform"
              ? "bg-teal-600 text-white shadow-md shadow-teal-600/20"
              : "text-muted hover:text-foreground hover:bg-surface-hover"
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>تذاكري مع إدارة منصة رِواق</span>
          {meta.platformCount !== undefined && meta.platformCount > 0 && (
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                scope === "platform"
                  ? "bg-white/20 text-white"
                  : "bg-teal-500/10 text-teal-600 dark:text-teal-400"
              }`}
            >
              {meta.platformCount}
            </span>
          )}
        </button>
      </div>

      {/* Scope Context Banner */}
      <div
        className={`p-3.5 rounded-xl border text-xs font-bold flex items-center justify-between gap-3 ${
          scope === "students"
            ? "bg-primary-500/5 border-primary-500/20 text-primary-600 dark:text-primary-400"
            : "bg-teal-500/5 border-teal-500/20 text-teal-600 dark:text-teal-400"
        }`}
      >
        <div className="flex items-center gap-2">
          {scope === "students" ? (
            <>
              <GraduationCap className="w-4 h-4 shrink-0" />
              <span>أنت تشاهد تذاكر واستفسارات طلاب أكاديميتك — يمكنك الرد المباشر عليهم ومساعدتهم.</span>
            </>
          ) : (
            <>
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>أنت تشاهد تذاكرك المرفوعة لإدارة منصة رِواق — لمتابعة طلبات الدعم الفني وترقية الباقات.</span>
            </>
          )}
        </div>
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
              {scope === "students" ? <GraduationCap className="w-7 h-7" /> : <ShieldCheck className="w-7 h-7" />}
            </div>
            <div>
              <h3 className="text-sm font-bold text-foreground">
                {scope === "students" ? "لا توجد استفسارات أو شكاوى من الطلاب حالياً" : "لم تقم بفتح أي تذاكر مع إدارة المنصة"}
              </h3>
              <p className="text-xs text-muted mt-1 max-w-sm mx-auto">
                {scope === "students"
                  ? "عندما يقوم أحد طلابك بفتح تذكرة استفسار، ستظهر هنا فوراً لتتمكن من الرد عليه ومساعدته."
                  : "عند مواجهة أي مشكلة تقنية أو الرغبة في ترقية الباقة، يمكنك فتح تذكرة وسيرد فريق دعم رِواق عليك فوراً."}
              </p>
            </div>
            {scope === "platform" && (
              <button
                onClick={() => setIsModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs shadow-md transition-all"
              >
                <PlusCircle className="w-4 h-4" />
                <span>فتح تذكرة للمنصة الآن</span>
              </button>
            )}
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
                          <div className={`w-6 h-6 rounded-full text-white flex items-center justify-center font-bold text-[10px] ${
                            ticket.user.role === "STUDENT" ? "bg-primary-600" : "bg-teal-600"
                          }`}>
                            {ticket.user.firstName.charAt(0)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-bold text-foreground text-xs leading-tight truncate">
                            {ticket.user.firstName} {ticket.user.lastName}
                          </p>
                          <span className="text-[10px] text-muted font-medium">
                            {ticket.user.role === "STUDENT" ? " طالب" : "‍ أنت (المعلم)"}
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
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold text-xs transition-colors border shadow-sm ${
                          scope === "students"
                            ? "bg-primary-600 hover:bg-primary-700 text-white border-primary-600"
                            : "bg-surface-hover hover:bg-teal-600 hover:text-white text-foreground border-border-ui"
                        }`}
                      >
                        <span>{scope === "students" ? "متابعة والرد على الطالب" : "متابعة التذكرة"}</span>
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
              onPageChange={(p) => fetchTickets(p, scope)}
            />
          </div>
        )}
      </div>

      {/* Create Ticket Modal (Directed to Riwaq Platform) */}
      {isModalOpen &&
        mounted &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-surface border border-border-ui rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-border-ui pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-teal-500/10 text-teal-600 dark:text-teal-400 flex items-center justify-center">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-black text-foreground text-base">فتح تذكرة لإدارة منصة رِواق</h3>
                    <p className="text-xs text-muted">سيقوم فريق الدعم الفني للإدارة العامة بمراجعة طلبك والرد السريع</p>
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
                <div className="p-3 rounded-xl bg-danger-500/10 border border-danger-500/20 text-danger-600 dark:text-danger-400 text-xs font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {formSuccess && (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{formSuccess}</span>
                </div>
              )}

              <form onSubmit={handleCreateTicket} className="space-y-4 text-xs">
                <div>
                  <label className="block text-xs font-bold text-foreground mb-1">
                    عنوان التذكرة <span className="text-danger-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="مثال: استفسار حول ترقية باقة الأكاديمية إلى Pro"
                    className="field-input text-xs py-2 px-3 rounded-xl w-full"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-foreground mb-1">التصنيف</label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as any)}
                      className="field-input text-xs py-2 px-3 rounded-xl w-full"
                    >
                      <option value="TECHNICAL">مشكلة تقنية</option>
                      <option value="FINANCIAL">مالية واشتراكات</option>
                      <option value="ACADEMIC">أكاديمية ودورات</option>
                      <option value="GENERAL">عام ومقترحات</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-foreground mb-1">مستوى الأولوية</label>
                    <select
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as any)}
                      className="field-input text-xs py-2 px-3 rounded-xl w-full"
                    >
                      <option value="LOW">منخفضة</option>
                      <option value="MEDIUM">متوسطة (عادي)</option>
                      <option value="HIGH">عاجلة</option>
                      <option value="URGENT">حرجة / فورية</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-foreground mb-1">
                    تفاصيل التذكرة <span className="text-danger-500">*</span>
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="اشرح مشكلتك أو استفسارك بالتفصيل..."
                    className="field-input text-xs py-2 px-3 rounded-xl w-full resize-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-foreground mb-1">إرفاق لقطة شاشة / ملف (اختياري)</label>
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0])}
                    className="hidden"
                    accept="image/*,.pdf"
                  />

                  {attachmentKey ? (
                    <div className="flex items-center justify-between p-3 rounded-xl bg-surface-hover border border-border-ui">
                      <div className="flex items-center gap-2">
                        {attachmentPreview && attachmentPreview !== "FILE" ? (
                          <img src={attachmentPreview} alt="Preview" className="w-10 h-10 rounded-lg object-cover" />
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
                        className="text-danger-500 hover:text-danger-600 text-xs font-bold"
                      >
                        حذف
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={uploadingAttachment}
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full border-2 border-dashed border-border-ui hover:border-teal-500 rounded-xl p-4 text-center transition-colors flex flex-col items-center justify-center gap-1.5 text-muted hover:text-teal-600"
                    >
                      {uploadingAttachment ? (
                        <div className="flex items-center gap-2">
                          <div className="w-4 h-4 border-2 border-teal-600 border-t-transparent rounded-full animate-spin" />
                          <span>جاري رفع المرفق...</span>
                        </div>
                      ) : (
                        <>
                          <UploadCloud className="w-6 h-6" />
                          <span className="font-bold">اضغط هنا لرفع صورة المشكلة</span>
                          <span className="text-[10px] text-muted">PNG, JPG, PDF (بحد أقصى 10MB)</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border-ui">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-surface-hover hover:bg-surface text-muted hover:text-foreground font-bold text-xs transition-colors"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || uploadingAttachment}
                    className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white font-bold text-xs shadow-md shadow-teal-600/20 transition-all"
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
