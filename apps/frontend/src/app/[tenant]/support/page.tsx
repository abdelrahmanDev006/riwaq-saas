"use client";

import { useState, useEffect, useRef, use } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import api from "@/lib/api";
import TenantHeader from "@/components/TenantHeader";
import PaginationBar from "@/components/PaginationBar";
import {
  Headphones,
  PlusCircle,
  Search,
  CheckCircle2,
  Clock,
  MessageSquare,
  Paperclip,
  X,
  UploadCloud,
  ChevronLeft,
  CheckCircle,
} from "lucide-react";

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

export default function StudentSupportPage({
  params,
}: {
  params: Promise<{ tenant: string }>;
}) {
  const resolvedParams = use(params);
  const [tenantName, setTenantName] = useState("");
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [meta, setMeta] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");

  // Form Fields
  const [targetDestination, setTargetDestination] = useState<"ACADEMY" | "PLATFORM">("ACADEMY");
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
    const tenantSubdomain = resolvedParams.tenant || (typeof window !== "undefined" ? window.location.hostname.split(".")[0] : "");
    if (tenantSubdomain) {
      api
        .get(`/public/tenants/${tenantSubdomain}`)
        .then((res) => setTenantName(res.data.tenant.name))
        .catch(() => {});
    }
  }, [resolvedParams.tenant]);

  useEffect(() => {
    fetchTickets(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const fetchTickets = async (page = 1) => {
    try {
      setLoading(true);
      let queryUrl = `/support/tickets?page=${page}&limit=15`;
      if (statusFilter !== "ALL") queryUrl += `&status=${statusFilter}`;
      if (searchQuery.trim()) queryUrl += `&q=${encodeURIComponent(searchQuery.trim())}`;

      const res = await api.get(queryUrl);
      setTickets(res.data.tickets || []);
      if (res.data.meta) setMeta(res.data.meta);
    } catch (err) {
      console.error("Failed to load student tickets", err);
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
      const presignRes = await api.post("/uploads/presigned-attachment-url", {
        fileName: file.name,
        fileType: file.type || "image/jpeg",
        fileSize: file.size,
      });

      const { uploadUrl, key } = presignRes.data;

      const uploadRes = await fetch(uploadUrl, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": file.type || "image/jpeg" },
      });

      if (!uploadRes.ok) throw new Error("فشل رفع الملف إلى السيرفر");

      setAttachmentKey(key);
      if (file.type.startsWith("image/")) {
                if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = URL.createObjectURL(file);
        setAttachmentPreview(previewUrlRef.current);
      } else {
        setAttachmentPreview("FILE");
      }
    } catch (err: any) {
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
      setFormError("يرجى كتابة تفاصيل المشكلة أو السؤال بالتفصيل");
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
        target: targetDestination,
      });

      setFormSuccess("تم إرسال تذكرة الدعم بنجاح! سيتم الرد عليك قريباً.");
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
      setFormError(err.response?.data?.error || "حدث خطأ أثناء إرسال التذكرة");
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusBadge = (status: SupportTicket["status"]) => {
    switch (status) {
      case "OPEN":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
            <Clock className="w-3 h-3 animate-pulse" />
            بانتظار الرد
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
            <CheckCircle className="w-3 h-3" />
            مغلقة
          </span>
        );
    }
  };

  const getCategoryBadge = (category: SupportTicket["category"]) => {
    switch (category) {
      case "TECHNICAL":
        return <span className="text-xs font-bold text-primary-600 dark:text-primary-400">مشكلة تقنية</span>;
      case "FINANCIAL":
        return <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">إيصالات واشتراكات</span>;
      case "ACADEMIC":
        return <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">استفسار عن الدروس</span>;
      default:
        return <span className="text-xs font-bold text-muted">عام واقتراحات</span>;
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans" dir="rtl">
      <TenantHeader tenantName={tenantName} />

      <main className="flex-1 max-w-5xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6 pt-20">
        {/* Hero Header */}
        <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-tr from-primary-600/10 via-surface to-surface border border-border-ui shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-primary-600 to-teal-400 p-0.5 shadow-lg shrink-0">
              <div className="w-full h-full bg-slate-900 rounded-[14px] flex items-center justify-center text-primary-400">
                <Headphones className="w-7 h-7" />
              </div>
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-foreground tracking-tight flex items-center gap-2">
                مركز المساعدة والدعم الفني
              </h1>
              <p className="text-xs sm:text-sm text-muted font-medium mt-1">
                هل تواجه مشكلة في تشغيل المحاضرات أو لديك استفسار عن اشتراكك؟ نحن هنا لمساعدتك!
              </p>
            </div>
          </div>

          <button
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-primary-600 hover:bg-primary-700 text-white font-bold text-xs shadow-md shadow-primary-600/25 transition-all hover:scale-105 active:scale-95 shrink-0"
          >
            <PlusCircle className="w-4 h-4" />
            <span>فتح تذكرة دعم جديدة</span>
          </button>
        </div>

        {/* Filter Toolbar */}
        <div className="p-4 rounded-2xl bg-surface border border-border-ui shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
            {[
              { key: "ALL", label: "كافة التذاكر" },
              { key: "OPEN", label: "بانتظار الرد" },
              { key: "IN_PROGRESS", label: "قيد المتابعة" },
              { key: "RESOLVED", label: "تم الحل" },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                  statusFilter === tab.key
                    ? "bg-primary-600 text-white shadow-sm"
                    : "bg-surface-hover text-muted hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSearchSubmit} className="relative w-full sm:w-64">
            <input
              type="text"
              placeholder="بحث برقم التذكرة أو الموضوع..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="field-input text-xs py-2 ps-8 pe-3 rounded-xl font-medium w-full"
            />
            <Search className="w-3.5 h-3.5 text-muted absolute start-2.5 top-1/2 -translate-y-1/2" />
          </form>
        </div>

        {/* Tickets Cards List */}
        {loading ? (
          <div className="p-16 text-center space-y-3 bg-surface rounded-3xl border border-border-ui">
            <div className="w-10 h-10 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs text-muted font-bold">جاري تحميل تذاكر الدعم...</p>
          </div>
        ) : tickets.length === 0 ? (
          <div className="p-12 sm:p-16 text-center space-y-4 bg-surface rounded-3xl border border-border-ui shadow-sm">
            <div className="w-16 h-16 mx-auto rounded-3xl bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center">
              <Headphones className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-base font-black text-foreground">لا توجد لديك تذاكر دعم حالياً</h3>
              <p className="text-xs text-muted mt-1 max-w-sm mx-auto">
                إذا واجهتك أي صعوبة في الوصول للمحاضرات أو استفسار عن حسابك، لا تتردد في فتح تذكرة جديدة.
              </p>
            </div>
            <button
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-bold text-xs shadow-md transition-all"
            >
              <PlusCircle className="w-4 h-4" />
              <span>فتح أول تذكرة الآن</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {tickets.map((ticket) => (
              <Link
                key={ticket.id}
                href={`/support/${ticket.id}`}
                className="block p-4 sm:p-5 rounded-2xl bg-surface border border-border-ui hover:border-primary-500/40 hover:shadow-md transition-all group"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-[11px] font-black text-primary-600 dark:text-primary-400 bg-primary-500/10 px-2 py-0.5 rounded border border-primary-500/20">
                        {ticket.ticketNumber}
                      </span>
                      {getStatusBadge(ticket.status)}
                      <span className="text-[11px] text-muted font-bold">•</span>
                      {getCategoryBadge(ticket.category)}
                      <span className="text-[11px] text-muted font-bold">•</span>
                      {ticket.tenant ? (
                        <span className="text-[10px] font-black px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                          موجهة للأكاديمية 
                        </span>
                      ) : (
                        <span className="text-[10px] font-black px-2 py-0.5 rounded bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20">
                          موجهة لإدارة المنصة ️
                        </span>
                      )}
                    </div>
                    <h3 className="font-black text-sm text-foreground group-hover:text-primary-600 transition-colors truncate">
                      {ticket.subject}
                    </h3>
                    <p className="text-xs text-muted line-clamp-1 leading-relaxed">
                      {ticket.description}
                    </p>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-border-ui">
                    <div className="text-start sm:text-end text-[11px] text-muted">
                      <span className="block font-medium">آخر تحديث</span>
                      <span className="font-mono font-bold text-foreground">
                        {new Date(ticket.updatedAt).toLocaleDateString("ar-EG", {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>

                    <div className="w-8 h-8 rounded-xl bg-surface-hover group-hover:bg-primary-600 group-hover:text-white text-muted flex items-center justify-center transition-colors shrink-0">
                      <ChevronLeft className="w-4 h-4" />
                    </div>
                  </div>
                </div>
              </Link>
            ))}

            {meta.totalPages > 1 && (
              <div className="pt-4">
                <PaginationBar meta={meta} onPageChange={(p) => fetchTickets(p)} />
              </div>
            )}
          </div>
        )}
      </main>

      {/* Create Ticket Modal for Student */}
      {isModalOpen &&
        mounted &&
        createPortal(
          <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200" dir="rtl">
            <div className="bg-surface border border-border-ui rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-border-ui pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-primary-500/10 text-primary-600 flex items-center justify-center">
                    <Headphones className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-black text-foreground text-base">فتح تذكرة مساعدة</h3>
                    <p className="text-xs text-muted">سيقوم فريق الدعم والمعلم بالرد عليك في أقرب وقت</p>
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
                {/* Destination Selector */}
                <div className="space-y-2">
                  <label className="font-bold text-foreground block">توجيه التذكرة إلى: *</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setTargetDestination("ACADEMY")}
                      className={`p-3 rounded-2xl border text-start transition-all ${
                        targetDestination === "ACADEMY"
                          ? "bg-primary-500/10 border-primary-500 ring-2 ring-primary-500/25"
                          : "bg-surface-hover/50 border-border-ui hover:border-primary-500/40"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-base">‍</span>
                        <span className="font-black text-xs text-foreground">إدارة الأكاديمية (المعلم)</span>
                      </div>
                      <p className="text-[10px] text-muted font-medium mt-1 leading-relaxed">
                        للاستفسارات الخاصة بالدروس، الواجبات، ومراجعة إيصالات الاشتراك.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setTargetDestination("PLATFORM")}
                      className={`p-3 rounded-2xl border text-start transition-all ${
                        targetDestination === "PLATFORM"
                          ? "bg-purple-500/10 border-purple-500 ring-2 ring-purple-500/25"
                          : "bg-surface-hover/50 border-border-ui hover:border-purple-500/40"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-base">️</span>
                        <span className="font-black text-xs text-foreground">إدارة منصة رِواق العامة</span>
                      </div>
                      <p className="text-[10px] text-muted font-medium mt-1 leading-relaxed">
                        للمشاكل التقنية العامة أو شكوى سرية ومباشرة بحق الأكاديمية.
                      </p>
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-foreground">عنوان المشكلة أو السؤال *</label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: مشكلة في تشغيل الفيديو في الدرس الثاني"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="field-input text-xs py-2 px-3 rounded-xl font-medium w-full"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-bold text-foreground">نوع الاستفسار</label>
                    <select
                      value={category}
                      onChange={(e: any) => setCategory(e.target.value)}
                      className="field-input text-xs py-2 px-3 rounded-xl font-bold w-full bg-surface"
                    >
                      <option value="TECHNICAL">مشكلة تقنية / تشغيل فيديو</option>
                      <option value="FINANCIAL">استفسار عن إيصال أو اشتراك</option>
                      <option value="ACADEMIC">سؤال عن محتوى كورس</option>
                      <option value="GENERAL">استفسار عام</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-foreground">درجة الأهمية</label>
                    <select
                      value={priority}
                      onChange={(e: any) => setPriority(e.target.value)}
                      className="field-input text-xs py-2 px-3 rounded-xl font-bold w-full bg-surface"
                    >
                      <option value="LOW">عادية</option>
                      <option value="MEDIUM">متوسطة</option>
                      <option value="HIGH">عاجلة</option>
                      <option value="URGENT">حرجة / لا أستطيع المتابعة </option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-foreground">تفاصيل المشكلة *</label>
                  <textarea
                    required
                    rows={4}
                    placeholder="اشرح المشكلة بالتفصيل لمساعدتنا في حلها سريعاً..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="field-input text-xs py-2 px-3 rounded-xl font-medium w-full resize-none"
                  />
                </div>

                {/* Attachment */}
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
                        {uploadingAttachment ? "جاري رفع الملف..." : "اضغط لاختيار صورة للمشكلة"}
                      </span>
                    </button>
                  )}
                </div>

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
