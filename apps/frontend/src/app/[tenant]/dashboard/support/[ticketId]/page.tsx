"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import api from "@/lib/api";
import {
  ArrowRight,
  Headphones,
  Send,
  Paperclip,
  Clock,
  CheckCircle2,
  AlertCircle,
  Flame,
  MessageSquare,
  ShieldCheck,
  User,
  Star,
  Check,
  CheckCircle,
  RotateCcw,
  ExternalLink,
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
    phone: string | null;
    role: string;
    avatarUrl: string | null;
  };
  assignedTo?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  messages: SupportMessage[];
}

export default function TicketDetailPage() {
  const params = useParams();
  const ticketId = (params?.ticketId as string) || "";

  const [ticket, setTicket] = useState<SupportTicketDetail | null>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [replyMessage, setReplyMessage] = useState("");
  const [replying, setReplying] = useState(false);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [replyAttachmentKey, setReplyAttachmentKey] = useState<string | null>(null);
  const [statusUpdating, setStatusUpdating] = useState(false);

  // Rating State
  const [selectedRating, setSelectedRating] = useState<number>(5);
  const [feedbackText, setFeedbackText] = useState("");
  const [submittingRating, setSubmittingRating] = useState(false);
  const [ratingSubmitted, setRatingSubmitted] = useState(false);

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
      if (res.data.ticket?.rating) {
        setSelectedRating(res.data.ticket.rating);
        setFeedbackText(res.data.ticket.feedback || "");
        setRatingSubmitted(true);
      }
    } catch (err) {
      console.error("Failed to load ticket details", err);
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (file: File) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      alert("حجم الملف يجب ألا يتجاوز 10 ميجابايت");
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

      if (!uploadRes.ok) throw new Error("فشل رفع الملف");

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

      // Append new reply to list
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

  const handleStatusChange = async (newStatus: "IN_PROGRESS" | "RESOLVED" | "CLOSED" | "OPEN") => {
    setStatusUpdating(true);
    try {
      const res = await api.patch(`/support/tickets/${ticketId}/status`, { status: newStatus });
      if (ticket && res.data.ticket) {
        setTicket({
          ...ticket,
          status: res.data.ticket.status,
        });
      }
    } catch (err: any) {
      alert(err.response?.data?.error || "حدث خطأ أثناء تحديث حالة التذكرة");
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleRateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingRating(true);
    try {
      await api.post(`/support/tickets/${ticketId}/rate`, {
        rating: selectedRating,
        feedback: feedbackText.trim() || null,
      });
      setRatingSubmitted(true);
    } catch (err: any) {
      alert(err.response?.data?.error || "حدث خطأ أثناء حفظ التقييم");
    } finally {
      setSubmittingRating(false);
    }
  };

  if (loading) {
    return (
      <div className="p-16 text-center space-y-3">
        <div className="w-10 h-10 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-xs text-muted font-bold">جاري تحميل تفاصيل تذكرة الدعم...</p>
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="p-12 text-center space-y-4 bg-surface rounded-2xl border border-border-ui">
        <AlertCircle className="w-10 h-10 text-danger-500 mx-auto" />
        <h2 className="text-base font-black text-foreground">لم يتم العثور على التذكرة</h2>
        <p className="text-xs text-muted">ربما تم حذفها أو ليس لديك صلاحية للوصول إليها.</p>
        <Link
          href="/dashboard/support"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary-600 text-white text-xs font-bold"
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة لمركز الدعم</span>
        </Link>
      </div>
    );
  }

  const isAuthor = currentUser?.id === ticket.userId;

  const getStatusBadge = (status: SupportTicketDetail["status"]) => {
    switch (status) {
      case "OPEN":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
            <Clock className="w-3.5 h-3.5 animate-pulse" />
            بانتظار المراجعة
          </span>
        );
      case "IN_PROGRESS":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
            <MessageSquare className="w-3.5 h-3.5" />
            قيد المعالجة
          </span>
        );
      case "RESOLVED":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="w-3.5 h-3.5" />
            تم الحل
          </span>
        );
      case "CLOSED":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20">
            <CheckCircle2 className="w-3.5 h-3.5" />
            مغلقة
          </span>
        );
    }
  };

  const getPriorityBadge = (priority: SupportTicketDetail["priority"]) => {
    switch (priority) {
      case "URGENT":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-black bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
            <Flame className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
            حرجة / فورية
          </span>
        );
      case "HIGH":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20">
            <AlertCircle className="w-3.5 h-3.5" />
            عاجلة
          </span>
        );
      case "MEDIUM":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
            متوسطة
          </span>
        );
      case "LOW":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20">
            منخفضة
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto animate-in fade-in duration-300">
      {/* Top Breadcrumb & Action Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-surface border border-border-ui shadow-sm">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/support"
            className="w-9 h-9 rounded-xl bg-surface-hover hover:bg-primary-600 hover:text-white flex items-center justify-center transition-colors text-muted shrink-0"
            title="رجوع للقائمة"
          >
            <ArrowRight className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-black text-primary-600 dark:text-primary-400 bg-primary-500/10 px-2 py-0.5 rounded border border-primary-500/20">
                {ticket.ticketNumber}
              </span>
              <span className="text-xs text-muted font-bold">
                {new Date(ticket.createdAt).toLocaleDateString("ar-EG", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </span>
            </div>
            <h1 className="text-base font-black text-foreground mt-0.5">{ticket.subject}</h1>
          </div>
        </div>

        {/* Status Actions */}
        <div className="flex items-center gap-2">
          {ticket.status === "OPEN" || ticket.status === "IN_PROGRESS" ? (
            <>
              <button
                disabled={statusUpdating}
                onClick={() => handleStatusChange("RESOLVED")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500 text-emerald-600 hover:text-white font-bold text-xs border border-emerald-500/20 transition-all"
              >
                <Check className="w-3.5 h-3.5" />
                <span>تعليم كمحلولة</span>
              </button>
              <button
                disabled={statusUpdating}
                onClick={() => handleStatusChange("CLOSED")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-hover hover:bg-slate-700 hover:text-white text-muted font-bold text-xs border border-border-ui transition-all"
              >
                <CheckCircle className="w-3.5 h-3.5" />
                <span>إغلاق</span>
              </button>
            </>
          ) : (
            <button
              disabled={statusUpdating}
              onClick={() => handleStatusChange("IN_PROGRESS")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-500/10 hover:bg-blue-500 text-blue-600 hover:text-white font-bold text-xs border border-blue-500/20 transition-all"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>إعادة فتح التذكرة</span>
            </button>
          )}
        </div>
      </div>

      {/* Ticket Meta Details Ribbon */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-xl bg-surface border border-border-ui text-xs">
        <div>
          <span className="text-[10px] font-bold text-muted block mb-1">الحالة الحالية</span>
          {getStatusBadge(ticket.status)}
        </div>
        <div>
          <span className="text-[10px] font-bold text-muted block mb-1">الأولوية</span>
          {getPriorityBadge(ticket.priority)}
        </div>
        <div>
          <span className="text-[10px] font-bold text-muted block mb-1">صاحب الطلب</span>
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-foreground truncate">
              {ticket.user.firstName} {ticket.user.lastName}
            </span>
            <span className="text-[10px] text-muted">({ticket.user.role === "STUDENT" ? "طالب" : "معلم"})</span>
          </div>
        </div>
        <div>
          <span className="text-[10px] font-bold text-muted block mb-1">التصنيف</span>
          <span className="font-bold text-primary-600">
            {ticket.category === "TECHNICAL"
              ? "مشكلة تقنية"
              : ticket.category === "FINANCIAL"
              ? "مالية واشتراكات"
              : ticket.category === "ACADEMIC"
              ? "أكاديمية"
              : "عام ومقترحات"}
          </span>
        </div>
      </div>

      {/* Main Conversation Box */}
      <div className="bg-surface rounded-2xl border border-border-ui shadow-sm overflow-hidden flex flex-col min-h-[450px]">
        {/* Messages Scroll Area */}
        <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[550px]">
          {/* Initial Ticket Problem Description */}
          <div className="p-4 rounded-2xl bg-surface-hover/70 border border-border-ui space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {ticket.user.avatarUrl ? (
                  <img
                    src={resolveStorageUrl(ticket.user.avatarUrl)!}
                    alt=""
                    className="w-7 h-7 rounded-full object-cover border border-border-ui"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-primary-600 text-white flex items-center justify-center font-bold text-xs">
                    {ticket.user.firstName.charAt(0)}
                  </div>
                )}
                <div>
                  <span className="font-bold text-foreground text-xs">
                    {ticket.user.firstName} {ticket.user.lastName}
                  </span>
                  <span className="text-[10px] text-muted ms-2">
                    {new Date(ticket.createdAt).toLocaleTimeString("ar-EG", {
                      hour: "2-digit",
                      minute: "2-digit",
                      hour12: true,
                    })}
                  </span>
                </div>
              </div>
              <span className="text-[10px] px-2 py-0.5 rounded bg-primary-500/10 text-primary-600 font-bold border border-primary-500/20">
                منشئ التذكرة
              </span>
            </div>

            <div className="text-xs text-foreground/90 whitespace-pre-wrap leading-relaxed pe-2">
              {ticket.description}
            </div>

            {/* Original Attachment */}
            {ticket.attachmentUrl && (
              <div className="pt-2 border-t border-border-ui">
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
                      className="max-h-60 rounded-xl object-contain border border-border-ui shadow-sm group-hover:opacity-90 transition-opacity bg-black/5 dark:bg-white/5"
                    />
                    <span className="inline-flex items-center gap-1 mt-1 text-[11px] font-bold text-primary-600 dark:text-primary-400">
                      <Paperclip className="w-3 h-3" />
                      <span>عرض الصورة بالحجم الكامل</span>
                    </span>
                  </a>
                ) : (
                  <a
                    href={resolveStorageUrl(ticket.attachmentUrl)!}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-background hover:bg-primary-50 dark:hover:bg-primary-950/30 text-primary-600 font-bold text-xs border border-border-ui transition-colors group"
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
              if (senderRole === "SUPER_ADMIN") {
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
                {senderRole === "SUPER_ADMIN" ? (
                  <div className="w-8 h-8 rounded-full bg-teal-600 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-sm">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                ) : senderRole === "TENANT_ADMIN" || senderRole === "INSTRUCTOR" ? (
                  msg.sender.avatarUrl ? (
                    <img
                      src={resolveStorageUrl(msg.sender.avatarUrl)!}
                      alt=""
                      className="w-8 h-8 rounded-full object-cover border-2 border-primary-500 shrink-0 shadow-sm"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-primary-600 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-sm ring-2 ring-primary-500/30">
                      {msg.sender.firstName.charAt(0)}
                    </div>
                  )
                ) : msg.sender.avatarUrl ? (
                  <img
                    src={resolveStorageUrl(msg.sender.avatarUrl)!}
                    alt=""
                    className="w-8 h-8 rounded-full object-cover border border-border-ui shrink-0 shadow-sm"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-surface-hover border border-border-ui text-foreground flex items-center justify-center font-bold text-xs shrink-0 shadow-sm">
                    {msg.sender.firstName.charAt(0)}
                  </div>
                )}

                {/* Message Bubble */}
                <div
                  className={`max-w-lg rounded-2xl p-4 space-y-1.5 shadow-sm ${
                    senderRole === "SUPER_ADMIN"
                      ? "bg-teal-600 text-white rounded-tr-none"
                      : isMe
                      ? "bg-primary-600 text-white rounded-tr-none"
                      : "bg-surface-hover border border-border-ui text-foreground rounded-tl-none"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 text-[11px]">
                    <div className="flex items-center gap-1.5 font-bold">
                      <span>{getSenderTitle()}</span>
                      {isMe && (
                        <span className="text-[9px] px-1.5 py-0.2 rounded font-black bg-white/20 text-white">
                          (أنت)
                        </span>
                      )}
                    </div>
                    <span className={`text-[10px] font-mono ${senderRole === "SUPER_ADMIN" || isMe ? "text-white/80" : "text-muted"}`}>
                      {new Date(msg.createdAt).toLocaleTimeString("ar-EG", {
                        hour: "2-digit",
                        minute: "2-digit",
                        hour12: true,
                      })}
                    </span>
                  </div>

                  <p className="whitespace-pre-wrap leading-relaxed text-xs">{msg.message}</p>

                  {/* Attachment if present */}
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
                          <span className={`inline-flex items-center gap-1 mt-1 text-[10px] font-bold ${
                            isMe ? "text-white/80" : "text-primary-600 dark:text-primary-400"
                          }`}>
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

        {/* Reply Box or Closed Banner */}
        {ticket.status === "CLOSED" ? (
          <div className="p-4 bg-surface-hover border-t border-border-ui text-center text-xs text-muted font-bold space-y-1">
            <p>هذه التذكرة مغلقة حالياً. إذا كانت لديك استفسارات إضافية يمكنك كتابة رد لإعادة فتحها تلقائياً.</p>
          </div>
        ) : null}

        {/* Reply Input Form */}
        <form onSubmit={handleSendReply} className="p-4 border-t border-border-ui bg-surface space-y-2">
          {replyAttachmentKey && (
            <div className="flex items-center justify-between p-2 rounded-xl bg-surface-hover border border-border-ui text-xs">
              <span className="font-bold text-primary-600 flex items-center gap-1.5">
                <Paperclip className="w-3.5 h-3.5" />
                تم إرفاق الملف بنجاح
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
              className="p-2.5 rounded-xl border border-border-ui hover:bg-surface-hover text-muted hover:text-primary-600 transition-colors shrink-0"
              title="إرفاق صورة أو سكرين شوت"
            >
              <Paperclip className="w-4 h-4" />
            </button>

            <textarea
              rows={2}
              value={replyMessage}
              onChange={(e) => setReplyMessage(e.target.value)}
              placeholder="اكتب ردك أو استفسارك هنا..."
              className="field-input text-xs py-2 px-3 rounded-xl flex-1 resize-none"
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
              className="px-4 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-bold text-xs shadow-md disabled:opacity-50 flex items-center gap-1.5 shrink-0 transition-all"
            >
              <Send className="w-3.5 h-3.5 rotate-180" />
              <span>{replying ? "إرسال..." : "إرسال الرد"}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Satisfaction Rating Card (Only for Author when Resolved/Closed) */}
      {isAuthor && (ticket.status === "RESOLVED" || ticket.status === "CLOSED") && (
        <div className="p-5 rounded-2xl bg-gradient-to-tr from-primary-500/10 via-surface to-surface border border-primary-500/20 shadow-sm space-y-3">
          <div className="flex items-center gap-2.5">
            <Star className="w-5 h-5 text-amber-500 fill-amber-500" />
            <div>
              <h3 className="font-bold text-foreground text-sm">تقييم مستوى خدمة الدعم الفني</h3>
              <p className="text-xs text-muted">رأيك يهمنا لمساعدتنا في تطوير وتحسين تجربة المنصة باستمرار</p>
            </div>
          </div>

          {ratingSubmitted ? (
            <div className="p-3 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 rounded-xl text-emerald-600 dark:text-emerald-400 font-bold text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>شكراً جزيلاً لتقييمك! تم حفظ تقييمك بنجاح ({selectedRating}/5 نجوم).</span>
            </div>
          ) : (
            <form onSubmit={handleRateSubmit} className="space-y-3 pt-1">
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setSelectedRating(star)}
                    className="p-1 transition-transform hover:scale-125 focus:outline-none"
                  >
                    <Star
                      className={`w-6 h-6 transition-colors ${
                        star <= selectedRating
                          ? "text-amber-500 fill-amber-500"
                          : "text-slate-300 dark:text-slate-700"
                      }`}
                    />
                  </button>
                ))}
                <span className="text-xs font-bold text-foreground ms-2">
                  {selectedRating === 5
                    ? "ممتاز جداً ⭐⭐⭐⭐⭐"
                    : selectedRating === 4
                    ? "جيد جداً ⭐⭐⭐⭐"
                    : selectedRating === 3
                    ? "متوسط ⭐⭐⭐"
                    : selectedRating === 2
                    ? "يحتاج تحسين ⭐⭐"
                    : "غير راضٍ ⭐"}
                </span>
              </div>

              <input
                type="text"
                placeholder="ملاحظات أو تعليق إضافي حول تجربة الدعم (اختياري)..."
                value={feedbackText}
                onChange={(e) => setFeedbackText(e.target.value)}
                className="field-input text-xs py-2 px-3 rounded-xl font-medium w-full"
              />

              <button
                type="submit"
                disabled={submittingRating}
                className="px-4 py-2 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-bold text-xs shadow-sm transition-all"
              >
                {submittingRating ? "جاري الحفظ..." : "إرسال التقييم"}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
