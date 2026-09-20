"use client";

import { useState, useEffect, useRef, use } from "react";
import Link from "next/link";
import api from "@/lib/api";
import { PageHeader } from "@/components/ui/PageHeader";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import {
  ArrowRight,
  Send,
  Paperclip,
  Clock,
  AlertCircle,
  ShieldCheck,
  ExternalLink,
  RotateCcw,
  Check,
  Building2,
  User,
  Tag,
  Calendar,
  X,
  FileText,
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
        return <Badge variant="warning" dot>بانتظار الرد</Badge>;
      case "IN_PROGRESS":
        return <Badge variant="primary">قيد المتابعة</Badge>;
      case "RESOLVED":
        return <Badge variant="success">تم الحل</Badge>;
      case "CLOSED":
        return <Badge variant="default">مغلقة</Badge>;
    }
  };

  const getPriorityBadge = (priority: SupportTicketDetail["priority"]) => {
    switch (priority) {
      case "URGENT":
        return <Badge variant="danger">حرجة / فورية</Badge>;
      case "HIGH":
        return <Badge variant="warning">عاجلة</Badge>;
      case "MEDIUM":
        return <Badge variant="secondary">متوسطة</Badge>;
      case "LOW":
        return <Badge variant="default">منخفضة</Badge>;
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="w-12 h-12 rounded-2xl border-2 border-primary-500/20 border-t-primary-600 animate-spin" />
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="max-w-xl mx-auto p-12 text-center space-y-4 bg-surface rounded-2xl border border-border-ui shadow-sm">
        <div className="w-14 h-14 rounded-2xl bg-danger-500/10 text-danger-500 flex items-center justify-center mx-auto">
          <AlertCircle className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-black text-foreground">لم يتم العثور على التذكرة</h2>
        <Link
          href="/admin/support"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-primary-600 text-white text-xs font-black shadow-lg shadow-primary-500/20 transition-all"
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة لمركز التذاكر العام</span>
        </Link>
      </div>
    );
  }

  const isTeacher = ticket.user.role === "TENANT_ADMIN" || ticket.user.role === "INSTRUCTOR";

  return (
    <div className="space-y-7 max-w-7xl mx-auto pb-16 animate-in fade-in duration-300">
      {/* Top Header & Navigation */}
      <div>
        <Link
          href="/admin/support"
          className="inline-flex items-center gap-2 text-xs font-bold text-muted hover:text-foreground transition-colors mb-3"
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة لمركز التذاكر العام</span>
        </Link>
        <PageHeader
          title={ticket.subject}
          description={
            <div className="flex items-center gap-2 flex-wrap mt-2">
              <span className="font-mono text-xs font-black text-primary-600 dark:text-primary-400 bg-primary-500/10 px-2.5 py-0.5 rounded-lg border border-primary-500/20">
                {ticket.ticketNumber}
              </span>
              {getStatusBadge(ticket.status)}
              {getPriorityBadge(ticket.priority)}
              {isTeacher ? (
                <Badge variant="primary">تذكرة معلم</Badge>
              ) : (
                <Badge variant="secondary">تذكرة طالب</Badge>
              )}
              {ticket.tenant && (
                <span className="text-xs font-bold text-muted bg-surface-hover px-2.5 py-0.5 rounded-lg border border-border-ui flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5" />
                  <span>أكاديمية {ticket.tenant.name}</span>
                </span>
              )}
            </div>
          }
          actions={
            <div className="flex items-center gap-2.5">
              {ticket.status !== "RESOLVED" && ticket.status !== "CLOSED" ? (
                <>
                  <Button
                    size="sm"
                    disabled={statusUpdating}
                    onClick={() => handleAttributeChange({ status: "RESOLVED" })}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    <Check className="w-4 h-4 ms-1" />
                    <span>تعليم كمحلولة</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={statusUpdating}
                    onClick={() => handleAttributeChange({ status: "CLOSED" })}
                  >
                    <span>إغلاق التذكرة</span>
                  </Button>
                </>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={statusUpdating}
                  onClick={() => handleAttributeChange({ status: "IN_PROGRESS" })}
                >
                  <RotateCcw className="w-4 h-4 ms-1 text-primary-600" />
                  <span>إعادة فتح</span>
                </Button>
              )}
            </div>
          }
        />
      </div>

      {/* Grid Layout: Main Conversation + Side Control Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Main Conversation (2 Columns) */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-surface rounded-2xl border border-border-ui shadow-sm overflow-hidden flex flex-col min-h-[500px]">
            {/* Messages Scroll Area */}
            <div className="flex-1 p-6 space-y-5 overflow-y-auto max-h-[600px] bg-background/30">
              {/* Initial Ticket Problem Description */}
              <div className="p-5 rounded-2xl bg-surface border border-border-ui/80 space-y-3 shadow-xs relative overflow-hidden">
                <div className="absolute top-0 start-0 w-1.5 h-full bg-primary-500" />
                
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {ticket.user.avatarUrl ? (
                      <img
                        src={resolveStorageUrl(ticket.user.avatarUrl)!}
                        alt=""
                        className="w-9 h-9 rounded-2xl object-cover border border-border-ui"
                      />
                    ) : (
                      <div
                        className={`w-9 h-9 rounded-2xl text-white flex items-center justify-center font-black text-sm shadow-xs ${
                          isTeacher ? "bg-primary-600" : "bg-teal-600"
                        }`}
                      >
                        {ticket.user.firstName.charAt(0)}
                      </div>
                    )}
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-black text-foreground text-xs">
                          {ticket.user.firstName} {ticket.user.lastName}
                        </span>
                        <span className="text-[10px] font-bold text-muted">
                          ({isTeacher ? "معلم" : "طالب"})
                        </span>
                      </div>
                      <span className="text-[10px] text-muted font-mono block">
                        {new Date(ticket.createdAt).toLocaleDateString("ar-EG", {
                          month: "long",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  </div>
                  <span className="text-[10px] px-2.5 py-0.5 rounded-lg bg-primary-500/10 text-primary-600 font-black border border-primary-500/20">
                    منشئ التذكرة
                  </span>
                </div>

                <p className="text-xs text-foreground/95 whitespace-pre-wrap leading-relaxed pe-2 font-medium">
                  {ticket.description}
                </p>

                {/* Initial Attachment */}
                {ticket.attachmentUrl && (
                  <div className="pt-3 border-t border-border-ui/60">
                    {ticket.attachmentUrl.match(/\.(png|jpg|jpeg|webp|gif)($|\?)/i) ? (
                      <a
                        href={resolveStorageUrl(ticket.attachmentUrl)!}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-block group rounded-2xl overflow-hidden border border-border-ui bg-background/50 p-1 hover:border-primary-500/50 transition-colors"
                      >
                        <img
                          src={resolveStorageUrl(ticket.attachmentUrl)!}
                          alt="مرفق التذكرة"
                          className="max-h-64 rounded-xl object-contain group-hover:scale-[1.01] transition-transform"
                        />
                        <div className="mt-1 px-2 py-1 flex items-center gap-1.5 text-[11px] font-black text-primary-600">
                          <Paperclip className="w-3.5 h-3.5" />
                          <span>فتح لقطة الشاشة بالحجم الكامل</span>
                          <ExternalLink className="w-3 h-3" />
                        </div>
                      </a>
                    ) : (
                      <a
                        href={resolveStorageUrl(ticket.attachmentUrl)!}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-surface-hover hover:bg-primary-500/10 text-primary-600 font-bold text-xs border border-border-ui transition-all group"
                      >
                        <FileText className="w-4 h-4 text-primary-600" />
                        <span>معاينة المرفق / المستند</span>
                        <ExternalLink className="w-3.5 h-3.5 text-muted group-hover:text-primary-600" />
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

                const isPlatformAdmin = senderRole === "SUPER_ADMIN" || isStaffReply;

                const getSenderTitle = () => {
                  if (isPlatformAdmin) {
                    return "فريق الدعم الفني - منصة رِواق";
                  }
                  if (senderRole === "TENANT_ADMIN" || senderRole === "INSTRUCTOR") {
                    return `المعلم: ${msg.sender.firstName} ${msg.sender.lastName}`;
                  }
                  return `الطالب: ${msg.sender.firstName} ${msg.sender.lastName}`;
                };

                return (
                  <div
                    key={msg.id}
                    className={`flex gap-3.5 text-xs ${isMe ? "justify-start flex-row-reverse" : "justify-start"}`}
                  >
                    {/* Avatar */}
                    {isPlatformAdmin ? (
                      <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-600 text-white flex items-center justify-center font-black text-xs shrink-0 shadow-md ring-2 ring-teal-500/20">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                    ) : msg.sender.avatarUrl ? (
                      <img
                        src={resolveStorageUrl(msg.sender.avatarUrl)!}
                        alt=""
                        className="w-9 h-9 rounded-2xl object-cover border border-border-ui shrink-0 shadow-xs"
                      />
                    ) : (
                      <div
                        className={`w-9 h-9 rounded-2xl text-white flex items-center justify-center font-black text-xs shrink-0 shadow-xs ${
                          senderRole === "TENANT_ADMIN" || senderRole === "INSTRUCTOR"
                            ? "bg-primary-600"
                            : "bg-teal-600"
                        }`}
                      >
                        {msg.sender.firstName.charAt(0)}
                      </div>
                    )}

                    {/* Message Bubble */}
                    <div
                      className={`max-w-xl rounded-2xl p-4 space-y-2 shadow-sm ${
                        isPlatformAdmin
                          ? "bg-teal-600 text-white rounded-tr-none"
                          : isMe
                          ? "bg-primary-600 text-white rounded-tr-none"
                          : "bg-surface border border-border-ui text-foreground rounded-tl-none"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-4 text-[11px] pb-1 border-b border-white/10">
                        <div className="flex items-center gap-1.5 font-black">
                          <span>{getSenderTitle()}</span>
                          {isMe && (
                            <span className="text-[9px] px-1.5 py-0.2 rounded font-black bg-white/20 text-white">
                              أنت
                            </span>
                          )}
                        </div>
                        <span
                          className={`text-[10px] font-mono ${
                            isPlatformAdmin || isMe ? "text-white/80" : "text-muted"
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
                              className="block rounded-2xl overflow-hidden border border-white/20 shadow-xs group"
                            >
                              <img
                                src={resolveStorageUrl(msg.attachmentUrl)!}
                                alt="مرفق الرسالة"
                                className="max-h-48 rounded-xl object-contain group-hover:opacity-95 transition-opacity bg-black/10"
                              />
                              <span
                                className={`inline-flex items-center gap-1 mt-1 text-[10px] font-black ${
                                  isPlatformAdmin || isMe ? "text-white/80" : "text-primary-600"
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
                              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-black transition-all ${
                                isPlatformAdmin || isMe
                                  ? "bg-white/15 hover:bg-white/25 text-white"
                                  : "bg-surface-hover hover:bg-surface text-primary-600 border border-border-ui"
                              }`}
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>معاينة المستند المرفق</span>
                              <ExternalLink className="w-3 h-3" />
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

            {/* Reply Composer */}
            <form onSubmit={handleSendReply} className="p-4 border-t border-border-ui bg-surface space-y-3">
              {currentUser && (
                <div className="flex items-center gap-2 text-[11px] text-muted font-bold px-1">
                  <ShieldCheck className="w-4 h-4 text-teal-600" />
                  <span>
                    الرد باسم:{" "}
                    <strong className="text-foreground">
                      {currentUser.firstName} {currentUser.lastName}
                    </strong>{" "}
                    (إدارة المنصة المركزية)
                  </span>
                </div>
              )}

              {replyAttachmentKey && (
                <div className="flex items-center justify-between px-3 py-2 rounded-2xl bg-teal-500/10 border border-teal-500/20 text-xs">
                  <span className="font-black text-teal-600 dark:text-teal-400 flex items-center gap-2">
                    <Paperclip className="w-4 h-4" />
                    تم إرفاق الملف بنجاح
                  </span>
                  <button
                    type="button"
                    onClick={() => setReplyAttachmentKey(null)}
                    className="p-1 text-danger-500 hover:text-danger-600 rounded-lg hover:bg-danger-500/10 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              <div className="flex items-end gap-2.5">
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
                  className="p-3 rounded-2xl border border-border-ui hover:bg-surface-hover text-muted hover:text-primary-600 transition-all shrink-0 active:scale-95 disabled:opacity-50"
                  title="إرفاق لقطة شاشة أو صورة"
                >
                  {uploadingAttachment ? (
                    <div className="w-4 h-4 border-2 border-primary-600 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Paperclip className="w-4 h-4" />
                  )}
                </button>

                <div className="flex-1 relative">
                  <textarea
                    rows={2}
                    value={replyMessage}
                    onChange={(e) => setReplyMessage(e.target.value)}
                    placeholder="اكتب رد الدعم الفني للإدارة العامة هنا..."
                    className="w-full text-xs py-2.5 px-4 rounded-2xl bg-surface-hover/60 border border-border-ui focus:border-teal-500 focus:bg-surface focus:outline-none transition-all resize-none font-medium leading-relaxed"
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleSendReply(e);
                      }
                    }}
                  />
                </div>

                <button
                  type="submit"
                  disabled={replying || (!replyMessage.trim() && !replyAttachmentKey)}
                  className="px-5 py-3 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-black text-xs shadow-lg shadow-teal-600/20 disabled:opacity-50 flex items-center gap-2 shrink-0 transition-all active:scale-95"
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
          <div className="p-6 rounded-2xl bg-surface border border-border-ui/80 shadow-sm space-y-4">
            <h3 className="text-xs font-black text-foreground flex items-center gap-2">
              <User className="w-4 h-4 text-primary-600" />
              بيانات صاحب التذكرة
            </h3>

            <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-surface-hover/70 border border-border-ui">
              {ticket.user.avatarUrl ? (
                <img
                  src={resolveStorageUrl(ticket.user.avatarUrl)!}
                  alt=""
                  className="w-12 h-12 rounded-2xl object-cover border border-border-ui shadow-xs"
                />
              ) : (
                <div
                  className={`w-12 h-12 rounded-2xl text-white flex items-center justify-center font-black text-base ${
                    isTeacher ? "bg-primary-600" : "bg-teal-600"
                  }`}
                >
                  {ticket.user.firstName.charAt(0)}
                </div>
              )}
              <div className="min-w-0">
                <p className="font-black text-foreground text-sm truncate">
                  {ticket.user.firstName} {ticket.user.lastName}
                </p>
                <div className="flex items-center gap-1.5 mt-1">
                  {isTeacher ? (
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-primary-500/15 text-primary-600 dark:text-primary-400 border border-primary-500/30">
                      معلم / صاحب أكاديمية
                    </span>
                  ) : (
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-teal-500/15 text-teal-600 dark:text-teal-400 border border-teal-500/30">
                      طالب مسجل
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-surface-hover/40 border border-border-ui">
                <span className="text-muted font-bold">البريد الإلكتروني:</span>
                <span className="font-mono text-foreground font-bold text-[11px] truncate max-w-[180px]">
                  {ticket.user.email}
                </span>
              </div>

              {ticket.tenant && (
                <div className="p-3 rounded-2xl bg-surface-hover/40 border border-border-ui space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-muted font-bold">الأكاديمية:</span>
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
          <div className="p-6 rounded-2xl bg-surface border border-border-ui/80 shadow-sm space-y-4">
            <h3 className="text-xs font-black text-foreground flex items-center gap-2">
              <Tag className="w-4 h-4 text-primary-600" />
              إعدادات وتحكم التذكرة
            </h3>

            <div className="space-y-3 text-xs">
              {/* Status Selector */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-muted block ms-1">حالة التذكرة</label>
                <select
                  disabled={statusUpdating}
                  value={ticket.status}
                  onChange={(e) => handleAttributeChange({ status: e.target.value })}
                  className="w-full text-xs py-2.5 px-3 rounded-xl bg-surface-hover/70 border border-border-ui font-bold text-foreground focus:outline-none focus:border-primary-500 cursor-pointer"
                >
                  <option value="OPEN">بانتظار الرد (مفتوحة)</option>
                  <option value="IN_PROGRESS">قيد المتابعة والمعالجة</option>
                  <option value="RESOLVED">تم الحل بنجاح</option>
                  <option value="CLOSED">إغلاق التذكرة نهائياً</option>
                </select>
              </div>

              {/* Priority Selector */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-muted block ms-1">مستوى الأولوية</label>
                <select
                  disabled={statusUpdating}
                  value={ticket.priority}
                  onChange={(e) => handleAttributeChange({ priority: e.target.value })}
                  className="w-full text-xs py-2.5 px-3 rounded-xl bg-surface-hover/70 border border-border-ui font-bold text-foreground focus:outline-none focus:border-primary-500 cursor-pointer"
                >
                  <option value="LOW">منخفضة</option>
                  <option value="MEDIUM">متوسطة</option>
                  <option value="HIGH">عاجلة</option>
                  <option value="URGENT">حرجة / فورية</option>
                </select>
              </div>

              {/* Category Selector */}
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-muted block ms-1">التصنيف</label>
                <select
                  disabled={statusUpdating}
                  value={ticket.category}
                  onChange={(e) => handleAttributeChange({ category: e.target.value })}
                  className="w-full text-xs py-2.5 px-3 rounded-xl bg-surface-hover/70 border border-border-ui font-bold text-foreground focus:outline-none focus:border-primary-500 cursor-pointer"
                >
                  <option value="TECHNICAL">مشاكل تقنية</option>
                  <option value="FINANCIAL">مالية واشتراكات</option>
                  <option value="ACADEMIC">أكاديمية</option>
                  <option value="GENERAL">عام ومقترحات</option>
                </select>
              </div>
            </div>

            {/* Timestamps */}
            <div className="pt-3 border-t border-border-ui/60 space-y-1.5 text-[11px] text-muted">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1 font-medium">
                  <Calendar className="w-3 h-3 text-muted/70" />
                  تاريخ الإنشاء:
                </span>
                <span className="font-mono font-bold text-foreground/80">
                  {new Date(ticket.createdAt).toLocaleDateString("ar-EG")}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1 font-medium">
                  <Clock className="w-3 h-3 text-muted/70" />
                  آخر نشاط:
                </span>
                <span className="font-mono font-bold text-foreground/80">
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
