"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import api from "@/lib/api";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import {
  ArrowRight,
  Send,
  Paperclip,
  Clock,
  CheckCircle2,
  AlertCircle,
  Flame,
  MessageSquare,
  ShieldCheck,
  Star,
  Check,
  RotateCcw,
  ExternalLink,
  X,
  FileText,
  User,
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
  const tenant = (params?.tenant as string) || "";
  const backUrl = tenant ? `/${tenant}/dashboard/support` : "/dashboard/support";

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
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-3">
        <div className="w-12 h-12 rounded-2xl border-2 border-primary-500/20 border-t-primary-600 animate-spin" />
        <p className="text-sm font-bold text-muted animate-pulse">جاري تحميل تفاصيل تذكرة الدعم...</p>
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="p-12 text-center space-y-4 bg-surface rounded-3xl border border-border-ui shadow-sm max-w-xl mx-auto">
        <div className="w-14 h-14 rounded-2xl bg-danger-500/10 text-danger-500 flex items-center justify-center mx-auto">
          <AlertCircle className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-black text-foreground">لم يتم العثور على التذكرة</h2>
        <p className="text-sm text-muted">ربما تم حذفها أو ليس لديك صلاحية للوصول إليها.</p>
        <Link
          href={backUrl}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-black shadow-lg shadow-primary-500/20 transition-all"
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
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shadow-sm">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping" />
            بانتظار المراجعة
          </span>
        );
      case "IN_PROGRESS":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 shadow-sm">
            <MessageSquare className="w-3.5 h-3.5" />
            قيد المعالجة
          </span>
        );
      case "RESOLVED":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shadow-sm">
            <CheckCircle2 className="w-3.5 h-3.5" />
            تم الحل
          </span>
        );
      case "CLOSED":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20 shadow-sm">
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
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-black bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/25">
            <Flame className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
            حرجة / فورية
          </span>
        );
      case "HIGH":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/25">
            <AlertCircle className="w-3.5 h-3.5" />
            عاجلة
          </span>
        );
      case "MEDIUM":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
            متوسطة
          </span>
        );
      case "LOW":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold bg-slate-500/10 text-muted border border-border-ui">
            منخفضة
          </span>
        );
    }
  };

  const getCategoryLabel = (category: SupportTicketDetail["category"]) => {
    switch (category) {
      case "TECHNICAL":
        return "مشكلة تقنية";
      case "FINANCIAL":
        return "مالية واشتراكات";
      case "ACADEMIC":
        return "أكاديمية";
      default:
        return "عام ومقترحات";
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12 animate-in fade-in duration-300">
      <div className="flex items-center justify-between gap-4">
        <Link
          href={backUrl}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-muted hover:text-foreground transition-colors"
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة لمركز الدعم</span>
        </Link>
      </div>

      <PageHeader
        title={ticket.subject}
        description={`${ticket.ticketNumber} • ${new Date(ticket.createdAt).toLocaleDateString("ar-EG", { year: "numeric", month: "long", day: "numeric" })} • ${getCategoryLabel(ticket.category)}`}
        actions={
          <div className="flex items-center gap-2.5">
            {ticket.status === "OPEN" || ticket.status === "IN_PROGRESS" ? (
              <>
                <Button
                  disabled={statusUpdating}
                  variant="primary"
                  onClick={() => handleStatusChange("RESOLVED")}
                >
                  <Check className="w-4 h-4 ml-2" />
                  <span>تعليم كمحلولة</span>
                </Button>
                <Button
                  disabled={statusUpdating}
                  variant="secondary"
                  onClick={() => handleStatusChange("CLOSED")}
                >
                  <CheckCircle2 className="w-4 h-4 ml-2" />
                  <span>إغلاق</span>
                </Button>
              </>
            ) : (
              <Button
                disabled={statusUpdating}
                variant="primary"
                onClick={() => handleStatusChange("IN_PROGRESS")}
              >
                <RotateCcw className="w-4 h-4 ml-2" />
                <span>إعادة فتح التذكرة</span>
              </Button>
            )}
          </div>
        }
      />

      {/* Ribbon Meta Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-surface border border-border-ui rounded-xl p-5 text-xs">
        <div>
          <span className="text-[11px] font-bold text-muted block mb-1.5">الحالة الحالية</span>
          {getStatusBadge(ticket.status)}
        </div>
        <div>
          <span className="text-[11px] font-bold text-muted block mb-1.5">مستوى الأولوية</span>
          {getPriorityBadge(ticket.priority)}
        </div>
        <div>
          <span className="text-[11px] font-bold text-muted block mb-1.5">صاحب التذكرة</span>
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 rounded-full bg-primary-500/10 text-primary-600 flex items-center justify-center font-bold text-[10px]">
              <User className="w-3 h-3" />
            </div>
            <span className="font-black text-foreground truncate">
              {ticket.user.firstName} {ticket.user.lastName}
            </span>
            <span className="text-[10px] text-muted font-bold">
              ({ticket.user.role === "STUDENT" ? "طالب" : "معلم"})
            </span>
          </div>
        </div>
        <div>
          <span className="text-[11px] font-bold text-muted block mb-1.5">البريد المسجل</span>
          <span className="font-mono text-foreground font-bold truncate block">{ticket.user.email}</span>
        </div>
      </div>

      {/* Main Chat Container */}
      <div className="bg-surface rounded-xl border border-border-ui shadow-xs overflow-hidden flex flex-col min-h-[500px]">
        {/* Messages Feed */}
        <div className="flex-1 p-6 space-y-5 overflow-y-auto max-h-[600px] bg-background/30">
          {/* Initial Problem Card */}
          <div className="p-5 rounded-xl bg-surface border border-border-ui space-y-3 relative overflow-hidden">
            <div className="absolute top-0 start-0 w-1.5 h-full bg-primary-500" />
            
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {ticket.user.avatarUrl ? (
                  <img
                    src={resolveStorageUrl(ticket.user.avatarUrl)!}
                    alt=""
                    className="w-9 h-9 rounded-xl object-cover border border-border-ui"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-xl bg-primary-600 text-white flex items-center justify-center font-black text-sm shadow-xs">
                    {ticket.user.firstName.charAt(0)}
                  </div>
                )}
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-black text-foreground text-sm">
                      {ticket.user.firstName} {ticket.user.lastName}
                    </span>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-primary-500/10 text-primary-600 border border-primary-500/20">
                      مقدم الطلب
                    </span>
                  </div>
                  <span className="text-[11px] text-muted font-mono block">
                    {new Date(ticket.createdAt).toLocaleTimeString("ar-EG", {
                      hour: "2-digit",
                      minute: "2-digit",
                      hour12: true,
                    })}
                  </span>
                </div>
              </div>
            </div>

            <p className="text-xs text-foreground leading-relaxed whitespace-pre-wrap font-medium">
              {ticket.description}
            </p>

            {/* Original Attachment */}
            {ticket.attachmentUrl && (
              <div className="pt-3 border-t border-border-ui/60">
                {ticket.attachmentUrl.match(/\.(png|jpg|jpeg|webp|gif)($|\?)/i) ? (
                  <a
                    href={resolveStorageUrl(ticket.attachmentUrl)!}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block group relative rounded-2xl overflow-hidden border border-border-ui bg-background/50 p-1 hover:border-primary-500/50 transition-colors"
                  >
                    <img
                      src={resolveStorageUrl(ticket.attachmentUrl)!}
                      alt="مرفق التذكرة"
                      className="max-h-64 rounded-xl object-contain group-hover:scale-[1.01] transition-transform"
                    />
                    <div className="mt-1 px-2 py-1 flex items-center gap-1.5 text-[11px] font-black text-primary-600">
                      <Paperclip className="w-3.5 h-3.5" />
                      <span>عرض المرفق بحجم كامل</span>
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
                    <span>معاينة المستند المرفق (PDF)</span>
                    <ExternalLink className="w-3.5 h-3.5 text-muted group-hover:text-primary-600" />
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Messages Divider */}
          {ticket.messages.length > 0 && (
            <div className="relative flex items-center justify-center my-4">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-border-ui/60" />
              </div>
              <span className="relative bg-surface px-4 py-1 rounded-full border border-border-ui text-[11px] font-bold text-muted shadow-sm">
                المحادثة والردود ({ticket.messages.length})
              </span>
            </div>
          )}

          {/* Chronological Message Feed */}
          {ticket.messages.map((msg) => {
            const isMe = currentUser?.id === msg.senderId;
            const senderRole = msg.sender.role;

            const isStaff = senderRole === "SUPER_ADMIN";
            const isTeacher = senderRole === "TENANT_ADMIN" || senderRole === "INSTRUCTOR";

            const getSenderTitle = () => {
              if (isStaff) return "فريق دعم منصة رِواق";
              if (isTeacher) return `المعلم: ${msg.sender.firstName} ${msg.sender.lastName}`;
              return `الطالب: ${msg.sender.firstName} ${msg.sender.lastName}`;
            };

            return (
              <div
                key={msg.id}
                className={`flex gap-3.5 text-xs ${isMe ? "justify-start flex-row-reverse" : "justify-start"}`}
              >
                {/* Avatar Icon */}
                {isStaff ? (
                  <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center font-black text-xs shrink-0 shadow-xs">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                ) : isTeacher ? (
                  msg.sender.avatarUrl ? (
                    <img
                      src={resolveStorageUrl(msg.sender.avatarUrl)!}
                      alt=""
                      className="w-9 h-9 rounded-2xl object-cover border-2 border-primary-500 shrink-0 shadow-sm"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-2xl bg-primary-600 text-white flex items-center justify-center font-black text-xs shrink-0 shadow-md ring-2 ring-primary-500/30">
                      {msg.sender.firstName.charAt(0)}
                    </div>
                  )
                ) : msg.sender.avatarUrl ? (
                  <img
                    src={resolveStorageUrl(msg.sender.avatarUrl)!}
                    alt=""
                    className="w-9 h-9 rounded-2xl object-cover border border-border-ui shrink-0 shadow-sm"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-2xl bg-surface-hover border border-border-ui text-foreground flex items-center justify-center font-black text-xs shrink-0 shadow-sm">
                    {msg.sender.firstName.charAt(0)}
                  </div>
                )}

                {/* Bubble Container */}
                <div
                  className={`max-w-xl rounded-3xl p-4 space-y-2 shadow-sm ${
                    isStaff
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
                    <span className={`text-[10px] font-mono ${isStaff || isMe ? "text-white/80" : "text-muted"}`}>
                      {new Date(msg.createdAt).toLocaleTimeString("ar-EG", {
                        hour: "2-digit",
                        minute: "2-digit",
                        hour12: true,
                      })}
                    </span>
                  </div>

                  <p className="whitespace-pre-wrap leading-relaxed text-xs font-medium">{msg.message}</p>

                  {/* Attachment if present */}
                  {msg.attachmentUrl && (
                    <div className="pt-2">
                      {msg.attachmentUrl.match(/\.(png|jpg|jpeg|webp|gif)($|\?)/i) ? (
                        <a
                          href={resolveStorageUrl(msg.attachmentUrl)!}
                          target="_blank"
                          rel="noreferrer"
                          className="block rounded-2xl overflow-hidden border border-white/20 shadow-sm group"
                        >
                          <img
                            src={resolveStorageUrl(msg.attachmentUrl)!}
                            alt="مرفق الرسالة"
                            className="max-h-52 rounded-xl object-contain group-hover:opacity-95 transition-opacity bg-black/10"
                          />
                          <span
                            className={`inline-flex items-center gap-1 mt-1 text-[10px] font-black ${
                              isMe || isStaff ? "text-white/80" : "text-primary-600"
                            }`}
                          >
                            <Paperclip className="w-3 h-3" />
                            <span>عرض المرفق</span>
                          </span>
                        </a>
                      ) : (
                        <a
                          href={resolveStorageUrl(msg.attachmentUrl)!}
                          target="_blank"
                          rel="noreferrer"
                          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-black transition-all ${
                            isMe || isStaff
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

        {/* Closed Banner */}
        {ticket.status === "CLOSED" && (
          <div className="p-4 bg-surface-hover border-t border-border-ui text-center text-xs text-muted font-bold flex items-center justify-center gap-2">
            <AlertCircle className="w-4 h-4 text-muted" />
            <span>هذه التذكرة مغلقة حالياً. إرسال أي رد جديد سيعيد فتح التذكرة لمتابعتها.</span>
          </div>
        )}

        {/* Composer Form */}
        <form onSubmit={handleSendReply} className="p-4 border-t border-border-ui bg-surface space-y-3">
          {replyAttachmentKey && (
            <div className="flex items-center justify-between px-3 py-2 rounded-2xl bg-primary-500/10 border border-primary-500/20 text-xs">
              <span className="font-black text-primary-600 flex items-center gap-2">
                <Paperclip className="w-4 h-4" />
                تم إرفاق الملف وجاهز للإرسال
              </span>
              <button
                type="button"
                onClick={() => setReplyAttachmentKey(null)}
                className="p-1 text-danger-500 hover:text-danger-600 rounded-lg hover:bg-danger-500/10 transition-colors"
                title="إزالة المرفق"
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
              title="إرفاق صورة أو مستند"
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
                placeholder="اكتب ردك أو استفسارك هنا..."
                className="w-full text-xs py-2.5 px-4 rounded-2xl bg-surface-hover/60 border border-border-ui focus:border-primary-500 focus:bg-surface focus:outline-none transition-all resize-none font-medium leading-relaxed"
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
              className="px-5 py-3 rounded-2xl bg-primary-600 hover:bg-primary-700 text-white font-black text-xs shadow-lg shadow-primary-500/25 disabled:opacity-50 flex items-center gap-2 shrink-0 transition-all active:scale-95"
            >
              <Send className="w-3.5 h-3.5 rotate-180" />
              <span>{replying ? "جاري الإرسال..." : "إرسال"}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Satisfaction Rating Card (Only for Author when Resolved/Closed) */}
      {isAuthor && (ticket.status === "RESOLVED" || ticket.status === "CLOSED") && (
        <div className="relative overflow-hidden p-6 rounded-xl bg-surface border border-border-ui shadow-xs space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
              <Star className="w-5 h-5 fill-amber-500" />
            </div>
            <div>
              <h3 className="font-black text-foreground text-sm">تقييم مستوى خدمة الدعم الفني</h3>
              <p className="text-xs text-muted font-medium">رأيك يهمنا لمساعدتنا في تطوير وتحسين تجربة المنصة باستمرار</p>
            </div>
          </div>

          {ratingSubmitted ? (
            <div className="p-4 bg-emerald-500/10 border border-emerald-500/25 rounded-2xl text-emerald-600 dark:text-emerald-400 font-bold text-xs flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>شكراً جزيلاً لتقييمك! تم حفظ تقييمك بنجاح ({selectedRating}/5 نجوم).</span>
            </div>
          ) : (
            <form onSubmit={handleRateSubmit} className="space-y-4 pt-1">
              <div className="flex items-center gap-2.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setSelectedRating(star)}
                    className="p-1.5 transition-transform hover:scale-125 focus:outline-none"
                  >
                    <Star
                      className={`w-7 h-7 transition-colors ${
                        star <= selectedRating
                          ? "text-amber-500 fill-amber-500"
                          : "text-slate-300 dark:text-slate-700"
                      }`}
                    />
                  </button>
                ))}
                <span className="text-xs font-black text-foreground ms-2 px-3 py-1 rounded-xl bg-surface-hover border border-border-ui">
                  {selectedRating === 5
                    ? "ممتاز جداً 🌟"
                    : selectedRating === 4
                    ? "جيد جداً 👍"
                    : selectedRating === 3
                    ? "متوسط 😐"
                    : selectedRating === 2
                    ? "يحتاج تحسين ⚠️"
                    : "غير راضٍ ❌"}
                </span>
              </div>

              <input
                type="text"
                placeholder="ملاحظات أو تعليق إضافي حول تجربة الدعم (اختياري)..."
                value={feedbackText}
                onChange={(e) => setFeedbackText(e.target.value)}
                className="w-full text-xs py-2.5 px-4 rounded-2xl bg-surface-hover/50 border border-border-ui focus:border-primary-500 focus:bg-surface focus:outline-none transition-all font-medium"
              />

              <button
                type="submit"
                disabled={submittingRating}
                className="px-5 py-2.5 rounded-2xl bg-primary-600 hover:bg-primary-700 text-white font-black text-xs shadow-lg shadow-primary-500/20 transition-all active:scale-95 disabled:opacity-50"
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
