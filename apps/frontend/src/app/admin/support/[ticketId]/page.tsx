"use client";

import { useState, useEffect, useRef, use } from "react";
import Link from "next/link";
import api from "@/lib/api";
import {
  ArrowRight,
  Send,
  Paperclip,
  Clock,
  CheckCircle2,
  AlertCircle,
  MessageSquare,
  ShieldCheck,
  CheckCircle,
  ExternalLink,
  RotateCcw,
  Check,
  Flame,
  Building2,
  Mail,
  User,
  GraduationCap,
  Sparkles,
  Zap,
  Tag,
  Calendar,
} from "lucide-react";
import { resolveStorageUrl } from "@/lib/storage";

interface SupportMessage {
  id: string;
  ticketId: string;
  senderId: string;
  message: string;
  attachmentUrl: string | null;
  isStaffReply: boolean;
  createdAt: string;
  sender: {
    id: string;
    firstName: string;
    lastName: string;
    role: string;
    avatarUrl: string | null;
  };
}

interface SupportTicketDetail {
  id: string;
  ticketNumber: string;
  subject: string;
  description: string;
  category: "TECHNICAL" | "FINANCIAL" | "ACADEMIC" | "GENERAL";
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  status: "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";
  attachmentUrl: string | null;
  rating: number | null;
  feedback: string | null;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
  userId: string;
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
  messages: SupportMessage[];
}

export default function AdminTicketDetailPage({
  params,
}: {
  params: Promise<{ ticketId: string }>;
}) {
  const resolvedParams = use(params);
  const ticketId = resolvedParams.ticketId;

  const [ticket, setTicket] = useState<SupportTicketDetail | null>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [replyMessage, setReplyMessage] = useState("");
  const [replying, setReplying] = useState(false);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [replyAttachmentKey, setReplyAttachmentKey] = useState<string | null>(null);
  const [statusUpdating, setStatusUpdating] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchTicket();
    api.get("/auth/me").then((res) => setCurrentUser(res.data.user)).catch(() => {});
  }, [ticketId]);

  useEffect(() => {
    scrollToBottom();
  }, [ticket?.messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const fetchTicket = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/support/tickets/${ticketId}`);
      setTicket(res.data.ticket);
    } catch (err) {
      console.error("Failed to load ticket details", err);
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (file: File) => {
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      alert("حجم الملف يجب ألا يتجاوز 15 ميجابايت");
      return;
    }

    setUploadingAttachment(true);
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

      setReplyAttachmentKey(key);
    } catch (err: any) {
      alert(err.message || "حدث خطأ أثناء رفع المرفق");
    } finally {
      setUploadingAttachment(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyMessage.trim() && !replyAttachmentKey) return;

    setReplying(true);
    try {
      const res = await api.post(`/support/tickets/${ticketId}/messages`, {
        message: replyMessage.trim(),
        attachmentUrl: replyAttachmentKey || null,
      });

      setReplyMessage("");
      setReplyAttachmentKey(null);

      if (ticket && res.data.reply) {
        setTicket({
          ...ticket,
          status: res.data.status || ticket.status,
          messages: [...ticket.messages, res.data.reply],
        });
      }
    } catch (err: any) {
      alert(err.response?.data?.error || "حدث خطأ أثناء إرسال الرد");
    } finally {
      setReplying(false);
    }
  };

  const handleAttributeChange = async (updates: {
    status?: string;
    priority?: string;
    category?: string;
  }) => {
    setStatusUpdating(true);
    try {
      const res = await api.put(`/support/tickets/${ticketId}/status`, updates);
      if (ticket) {
        setTicket({
          ...ticket,
          ...res.data.ticket,
          messages: ticket.messages,
        });
      }
    } catch (err: any) {
      alert(err.response?.data?.error || "حدث خطأ أثناء تحديث التذكرة");
    } finally {
      setStatusUpdating(false);
    }
  };

  const getStatusBadge = (status: SupportTicketDetail["status"]) => {
    switch (status) {
      case "OPEN":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shadow-xs">
            <Clock className="w-3.5 h-3.5 animate-pulse" />
            بانتظار الرد
          </span>
        );
      case "IN_PROGRESS":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 shadow-xs">
            <MessageSquare className="w-3.5 h-3.5" />
            قيد المتابعة
          </span>
        );
      case "RESOLVED":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shadow-xs">
            <CheckCircle2 className="w-3.5 h-3.5" />
            تم الحل
          </span>
        );
      case "CLOSED":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20 shadow-xs">
            <CheckCircle className="w-3.5 h-3.5" />
            مغلقة
          </span>
        );
    }
  };

  const getPriorityBadge = (priority: SupportTicketDetail["priority"]) => {
    switch (priority) {
      case "URGENT":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-black bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30">
            <Flame className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
            حرجة / فورية
          </span>
        );
      case "HIGH":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-black bg-orange-500/15 text-orange-600 dark:text-orange-400 border border-orange-500/30">
            <Zap className="w-3.5 h-3.5 text-orange-500" />
            عاجلة
          </span>
        );
      case "MEDIUM":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
            متوسطة
          </span>
        );
      case "LOW":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20">
            منخفضة
          </span>
        );
    }
  };

  if (loading) {
    return (
      <div className="p-20 text-center space-y-3">
        <div className="w-12 h-12 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-xs text-muted font-bold">جاري تحميل وتجهيز تفاصيل التذكرة والمحادثة...</p>
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="max-w-xl mx-auto p-12 text-center space-y-4 bg-surface rounded-3xl border border-border-ui">
        <AlertCircle className="w-10 h-10 text-danger-500 mx-auto" />
        <h2 className="text-base font-black text-foreground">لم يتم العثور على التذكرة</h2>
        <Link
          href="/admin/support"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-primary-600 text-white text-xs font-bold"
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة لمركز التذاكر العام</span>
        </Link>
      </div>
    );
  }

  const isTeacher = ticket.user.role === "TENANT_ADMIN" || ticket.user.role === "INSTRUCTOR";
  const isStudent = ticket.user.role === "STUDENT";

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-in fade-in duration-300">
      {/* Top Breadcrumb & Status Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-3xl bg-surface border border-border-ui shadow-sm">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/support"
            className="w-10 h-10 rounded-2xl bg-surface-hover hover:bg-primary-600 hover:text-white flex items-center justify-center transition-all text-muted shrink-0 shadow-xs"
            title="رجوع لمركز التذاكر"
          >
            <ArrowRight className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-xs font-black text-primary-600 dark:text-primary-400 bg-primary-500/10 px-2.5 py-0.5 rounded-md border border-primary-500/20">
                {ticket.ticketNumber}
              </span>
              {getStatusBadge(ticket.status)}
              {getPriorityBadge(ticket.priority)}
              {isTeacher ? (
                <span className="text-xs font-black px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30 flex items-center gap-1">
                  👨‍🏫 تذكرة من معلم
                </span>
              ) : (
                <span className="text-xs font-black px-2 py-0.5 rounded-md bg-teal-500/15 text-teal-600 dark:text-teal-400 border border-teal-500/30 flex items-center gap-1">
                  <GraduationCap className="w-3.5 h-3.5" />
                  🎓 تذكرة من طالب
                </span>
              )}
              {ticket.tenant && (
                <span className="text-xs font-bold text-muted bg-surface-hover px-2 py-0.5 rounded-md border border-border-ui flex items-center gap-1">
                  <Building2 className="w-3 h-3 text-muted" />
                  أكاديمية {ticket.tenant.name}
                </span>
              )}
            </div>
            <h1 className="text-lg font-black text-foreground mt-1 tracking-tight">
              {ticket.subject}
            </h1>
          </div>
        </div>

        {/* Quick Status Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          {ticket.status !== "RESOLVED" && ticket.status !== "CLOSED" ? (
            <>
              <button
                disabled={statusUpdating}
                onClick={() => handleAttributeChange({ status: "RESOLVED" })}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-600 text-emerald-600 hover:text-white font-black text-xs border border-emerald-500/20 transition-all shadow-xs"
              >
                <Check className="w-3.5 h-3.5" />
                <span>تعليم كمحلولة</span>
              </button>
              <button
                disabled={statusUpdating}
                onClick={() => handleAttributeChange({ status: "CLOSED" })}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-hover hover:bg-slate-700 hover:text-white text-muted font-bold text-xs border border-border-ui transition-all"
              >
                <CheckCircle className="w-3.5 h-3.5" />
                <span>إغلاق</span>
              </button>
            </>
          ) : (
            <button
              disabled={statusUpdating}
              onClick={() => handleAttributeChange({ status: "IN_PROGRESS" })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-500/10 hover:bg-blue-600 text-blue-600 hover:text-white font-black text-xs border border-blue-500/20 transition-all shadow-xs"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>إعادة فتح التذكرة</span>
            </button>
          )}
        </div>
      </div>

      {/* Grid Layout: Main Conversation + Side Control Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Main Conversation (2 Columns) */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-surface rounded-3xl border border-border-ui shadow-sm overflow-hidden flex flex-col min-h-[500px]">
            {/* Messages Scroll Area */}
            <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[600px]">
              {/* Initial Ticket Problem Description */}
              <div className="p-5 rounded-2xl bg-surface-hover/80 border border-border-ui space-y-3 shadow-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    {ticket.user.avatarUrl ? (
                      <img
                        src={resolveStorageUrl(ticket.user.avatarUrl)!}
                        alt=""
                        className="w-8 h-8 rounded-full object-cover border border-border-ui"
                      />
                    ) : (
                      <div
                        className={`w-8 h-8 rounded-full text-white flex items-center justify-center font-bold text-xs ${
                          isTeacher ? "bg-indigo-600" : "bg-teal-600"
                        }`}
                      >
                        {ticket.user.firstName.charAt(0)}
                      </div>
                    )}
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-black text-foreground text-xs">
                          {ticket.user.firstName} {ticket.user.lastName}
                        </span>
                        <span className="text-[10px] text-muted">
                          ({isTeacher ? "معلم" : "طالب"})
                        </span>
                      </div>
                      <span className="text-[10px] text-muted font-mono">
                        {new Date(ticket.createdAt).toLocaleDateString("ar-EG", {
                          month: "long",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                          hour12: true,
                        })}
                      </span>
                    </div>
                  </div>
                  <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-primary-500/10 text-primary-600 font-black border border-primary-500/20">
                    منشئ التذكرة ✍️
                  </span>
                </div>

                <div className="text-xs text-foreground/95 whitespace-pre-wrap leading-relaxed pe-2 font-medium">
                  {ticket.description}
                </div>

                {/* Initial Attachment */}
                {ticket.attachmentUrl && (
                  <div className="pt-3 border-t border-border-ui">
                    {ticket.attachmentUrl.match(/\.(png|jpg|jpeg|webp|gif)($|\?)/i) ? (
                      <a
                        href={resolveStorageUrl(ticket.attachmentUrl)!}
                        target="_blank"
                        rel="noreferrer"
                        className="block group"
                      >
                        <img
                          src={resolveStorageUrl(ticket.attachmentUrl)!}
                          alt="مرفق التذكرة"
                          className="max-h-64 rounded-2xl object-contain border border-border-ui shadow-sm group-hover:opacity-90 transition-opacity bg-black/5 dark:bg-white/5"
                        />
                        <span className="inline-flex items-center gap-1.5 mt-1.5 text-[11px] font-black text-teal-600 dark:text-teal-400">
                          <Paperclip className="w-3.5 h-3.5" />
                          <span>فتح لقطة الشاشة بالحجم الكامل</span>
                          <ExternalLink className="w-3 h-3" />
                        </span>
                      </a>
                    ) : (
                      <a
                        href={resolveStorageUrl(ticket.attachmentUrl)!}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-background hover:bg-primary-50 text-primary-600 font-bold text-xs border border-border-ui transition-colors group"
                      >
                        <Paperclip className="w-3.5 h-3.5 text-primary-600" />
                        <span>معاينة المرفق / المستند</span>
                        <ExternalLink className="w-3 h-3 text-muted group-hover:text-primary-600" />
                      </a>
                    )}
                  </div>
                )}
              </div>

              {/* Chronological Message Thread */}
              {ticket.messages.map((msg) => {
                const isMe = currentUser?.id === msg.senderId;
                const isStaffReply = msg.isStaffReply;
                const senderRole = msg.sender.role;

                const getSenderTitle = () => {
                  if (senderRole === "SUPER_ADMIN" || isStaffReply) {
                    return "فريق الدعم الفني - منصة رِواق 🛡️";
                  }
                  if (senderRole === "TENANT_ADMIN" || senderRole === "INSTRUCTOR") {
                    return `المعلم: ${msg.sender.firstName} ${msg.sender.lastName} 👨‍🏫`;
                  }
                  return `الطالب: ${msg.sender.firstName} ${msg.sender.lastName} 🎓`;
                };

                return (
                  <div
                    key={msg.id}
                    className={`flex gap-3 text-xs ${isMe ? "justify-start flex-row-reverse" : "justify-start"}`}
                  >
                    {/* Avatar */}
                    {senderRole === "SUPER_ADMIN" || isStaffReply ? (
                      <div className="w-8 h-8 rounded-full bg-teal-600 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-sm">
                        <ShieldCheck className="w-4 h-4" />
                      </div>
                    ) : msg.sender.avatarUrl ? (
                      <img
                        src={resolveStorageUrl(msg.sender.avatarUrl)!}
                        alt=""
                        className="w-8 h-8 rounded-full object-cover border border-border-ui shrink-0 shadow-sm"
                      />
                    ) : (
                      <div
                        className={`w-8 h-8 rounded-full text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-sm ${
                          senderRole === "TENANT_ADMIN" || senderRole === "INSTRUCTOR"
                            ? "bg-indigo-600"
                            : "bg-teal-600"
                        }`}
                      >
                        {msg.sender.firstName.charAt(0)}
                      </div>
                    )}

                    {/* Message Bubble */}
                    <div
                      className={`max-w-lg rounded-2xl p-4 space-y-2 shadow-sm ${
                        senderRole === "SUPER_ADMIN" || isStaffReply
                          ? "bg-teal-600 text-white rounded-tr-none"
                          : "bg-surface-hover border border-border-ui text-foreground rounded-tl-none"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3 text-[11px]">
                        <div className="flex items-center gap-1.5 font-black">
                          <span>{getSenderTitle()}</span>
                          {isMe && (
                            <span className="text-[9px] px-1.5 py-0.2 rounded font-black bg-white/20 text-white">
                              (أنت)
                            </span>
                          )}
                        </div>
                        <span
                          className={`text-[10px] font-mono ${
                            senderRole === "SUPER_ADMIN" || isStaffReply
                              ? "text-white/80"
                              : "text-muted"
                          }`}
                        >
                          {new Date(msg.createdAt).toLocaleTimeString("ar-EG", {
                            hour: "2-digit",
                            minute: "2-digit",
                            hour12: true,
                          })}
                        </span>
                      </div>

                      <p className="whitespace-pre-wrap leading-relaxed text-xs font-medium">
                        {msg.message}
                      </p>

                      {msg.attachmentUrl && (
                        <div className="pt-2">
                          {msg.attachmentUrl.match(/\.(png|jpg|jpeg|webp|gif)($|\?)/i) ? (
                            <a
                              href={resolveStorageUrl(msg.attachmentUrl)!}
                              target="_blank"
                              rel="noreferrer"
                              className="block mt-1 group"
                            >
                              <img
                                src={resolveStorageUrl(msg.attachmentUrl)!}
                                alt="مرفق الرسالة"
                                className="max-h-48 rounded-xl object-contain border border-white/20 shadow-md group-hover:opacity-95 transition-opacity bg-black/10"
                              />
                              <span
                                className={`inline-flex items-center gap-1 mt-1 text-[10px] font-bold ${
                                  isMe ? "text-white/80" : "text-teal-600 dark:text-teal-400"
                                }`}
                              >
                                <Paperclip className="w-3 h-3" />
                                <span>عرض الصورة بالحجم الكامل</span>
                              </span>
                            </a>
                          ) : (
                            <a
                              href={resolveStorageUrl(msg.attachmentUrl)!}
                              target="_blank"
                              rel="noreferrer"
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                                isMe
                                  ? "bg-white/20 hover:bg-white/30 text-white"
                                  : "bg-background hover:bg-surface text-primary-600 border border-border-ui"
                              }`}
                            >
                              <Paperclip className="w-3 h-3" />
                              <span>معاينة المرفق (PDF / مستند)</span>
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            {/* Reply Form */}
            <form
              onSubmit={handleSendReply}
              className="p-4 border-t border-border-ui bg-surface space-y-2.5"
            >
              {currentUser && (
                <div className="flex items-center gap-2 text-[11px] text-muted font-bold px-1">
                  <ShieldCheck className="w-4 h-4 text-teal-600" />
                  <span>
                    أنت ترد كـ{" "}
                    <strong className="text-foreground">
                      {currentUser.firstName} {currentUser.lastName}
                    </strong>{" "}
                    (فريق الدعم الفني للإدارة العامة للمنصة 🛡️)
                  </span>
                </div>
              )}

              {replyAttachmentKey && (
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-surface-hover border border-border-ui text-xs">
                  <span className="font-bold text-teal-600 dark:text-teal-400 flex items-center gap-1.5">
                    <Paperclip className="w-3.5 h-3.5" />
                    تم إرفاق لقطة الشاشة بنجاح
                  </span>
                  <button
                    type="button"
                    onClick={() => setReplyAttachmentKey(null)}
                    className="text-danger-500 hover:text-danger-600 font-bold"
                  >
                    إزالة
                  </button>
                </div>
              )}

              <div className="flex items-end gap-2">
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0])}
                  className="hidden"
                  accept="image/*,.pdf"
                />

                <button
                  type="button"
                  disabled={uploadingAttachment || replying}
                  onClick={() => fileInputRef.current?.click()}
                  className="p-3 rounded-2xl border border-border-ui hover:bg-surface-hover text-muted hover:text-primary-600 transition-colors shrink-0 shadow-xs"
                  title="إرفاق لقطة شاشة أو صورة"
                >
                  <Paperclip className="w-4 h-4" />
                </button>

                <textarea
                  rows={2}
                  value={replyMessage}
                  onChange={(e) => setReplyMessage(e.target.value)}
                  placeholder="اكتب رد الدعم الفني للإدارة العامة هنا..."
                  className="field-input text-xs py-2.5 px-3.5 rounded-2xl flex-1 resize-none font-medium"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSendReply(e);
                    }
                  }}
                />

                <button
                  type="submit"
                  disabled={replying || (!replyMessage.trim() && !replyAttachmentKey)}
                  className="px-5 py-3 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-black text-xs shadow-md shadow-teal-600/20 disabled:opacity-50 flex items-center gap-1.5 shrink-0 transition-all hover:scale-105"
                >
                  <Send className="w-3.5 h-3.5 rotate-180" />
                  <span>{replying ? "إرسال..." : "إرسال الرد"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Side Control & Profile Panel (1 Column) */}
        <div className="space-y-4">
          {/* User Profile Card */}
          <div className="p-5 rounded-3xl bg-surface border border-border-ui shadow-sm space-y-4">
            <h3 className="text-xs font-black text-foreground flex items-center gap-2">
              <User className="w-4 h-4 text-primary-600" />
              بيانات صاحب التذكرة
            </h3>

            <div className="flex items-center gap-3 p-3 rounded-2xl bg-surface-hover/70 border border-border-ui">
              {ticket.user.avatarUrl ? (
                <img
                  src={resolveStorageUrl(ticket.user.avatarUrl)!}
                  alt=""
                  className="w-12 h-12 rounded-2xl object-cover border border-border-ui shadow-xs"
                />
              ) : (
                <div
                  className={`w-12 h-12 rounded-2xl text-white flex items-center justify-center font-black text-lg ${
                    isTeacher ? "bg-indigo-600" : "bg-teal-600"
                  }`}
                >
                  {ticket.user.firstName.charAt(0)}
                </div>
              )}
              <div className="min-w-0">
                <p className="font-black text-foreground text-sm truncate">
                  {ticket.user.firstName} {ticket.user.lastName}
                </p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  {isTeacher ? (
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30">
                      معلم / صاحب أكاديمية 👨‍🏫
                    </span>
                  ) : (
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-600 dark:text-teal-400 border border-teal-500/30">
                      طالب مسجل 🎓
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between p-2 rounded-xl bg-surface-hover/40 border border-border-ui">
                <span className="text-muted font-bold">البريد الإلكتروني:</span>
                <span className="font-mono text-foreground font-bold text-[11px] truncate max-w-[180px]">
                  {ticket.user.email}
                </span>
              </div>

              {ticket.tenant && (
                <div className="p-3 rounded-2xl bg-surface-hover/40 border border-border-ui space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-muted font-bold">الأكاديمية التابع لها:</span>
                    <span className="font-black text-foreground">{ticket.tenant.name}</span>
                  </div>
                  <div className="text-[11px] text-muted font-mono flex items-center justify-between">
                    <span>النطاق:</span>
                    <a
                      href={`https://${ticket.tenant.subdomain}.riwaq-academy.org`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary-600 font-bold hover:underline flex items-center gap-1"
                    >
                      <span>{ticket.tenant.subdomain}</span>
                      <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Ticket Settings & Management Card */}
          <div className="p-5 rounded-3xl bg-surface border border-border-ui shadow-sm space-y-4">
            <h3 className="text-xs font-black text-foreground flex items-center gap-2">
              <Tag className="w-4 h-4 text-primary-600" />
              إعدادات وتحكم التذكرة
            </h3>

            <div className="space-y-3 text-xs">
              {/* Status Selector */}
              <div>
                <label className="text-[11px] font-bold text-muted block mb-1">
                  حالة التذكرة
                </label>
                <select
                  disabled={statusUpdating}
                  value={ticket.status}
                  onChange={(e) => handleAttributeChange({ status: e.target.value })}
                  className="field-input text-xs py-2 px-3 rounded-xl font-bold w-full bg-surface-hover border-border-ui"
                >
                  <option value="OPEN">بانتظار الرد (مفتوحة)</option>
                  <option value="IN_PROGRESS">قيد المتابعة والمعالجة</option>
                  <option value="RESOLVED">تم الحل بنجاح</option>
                  <option value="CLOSED">إغلاق التذكرة نهائياً</option>
                </select>
              </div>

              {/* Priority Selector */}
              <div>
                <label className="text-[11px] font-bold text-muted block mb-1">
                  مستوى الأولوية
                </label>
                <select
                  disabled={statusUpdating}
                  value={ticket.priority}
                  onChange={(e) => handleAttributeChange({ priority: e.target.value })}
                  className="field-input text-xs py-2 px-3 rounded-xl font-bold w-full bg-surface-hover border-border-ui"
                >
                  <option value="LOW">منخفضة</option>
                  <option value="MEDIUM">متوسطة</option>
                  <option value="HIGH">عاجلة ⚡</option>
                  <option value="URGENT">حرجة / فورية 🔥</option>
                </select>
              </div>

              {/* Category Selector */}
              <div>
                <label className="text-[11px] font-bold text-muted block mb-1">التصنيف</label>
                <select
                  disabled={statusUpdating}
                  value={ticket.category}
                  onChange={(e) => handleAttributeChange({ category: e.target.value })}
                  className="field-input text-xs py-2 px-3 rounded-xl font-bold w-full bg-surface-hover border-border-ui"
                >
                  <option value="TECHNICAL">مشاكل تقنية ⚙️</option>
                  <option value="FINANCIAL">مالية واشتراكات 💳</option>
                  <option value="ACADEMIC">أكاديمية 📚</option>
                  <option value="GENERAL">عام ومقترحات 💡</option>
                </select>
              </div>
            </div>

            {/* Timestamps */}
            <div className="pt-3 border-t border-border-ui space-y-1.5 text-[11px] text-muted">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  تاريخ الإنشاء:
                </span>
                <span className="font-mono">
                  {new Date(ticket.createdAt).toLocaleDateString("ar-EG")}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  آخر نشاط:
                </span>
                <span className="font-mono">
                  {new Date(ticket.updatedAt).toLocaleTimeString("ar-EG", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
