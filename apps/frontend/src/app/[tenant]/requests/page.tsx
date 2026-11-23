"use client";

import { useEffect, useState, use, useMemo } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import {
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  BookOpen,
  ArrowLeft,
  Receipt,
  Phone,
  Calendar,
  Eye,
  Sparkles,
  CreditCard,
  Wallet,
  Building,
  HelpCircle,
  Layers,
  X,
  RefreshCw,
  ExternalLink,
} from "lucide-react";
import api from "@/lib/api";
import { resolveStorageUrl } from "@/lib/storage";
import TenantHeader from "../../../components/TenantHeader";

interface CourseInfo {
  id?: string;
  title?: string;
  thumbnailUrl?: string | null;
  price?: number | string | null;
  description?: string | null;
}

interface RequestItem {
  id: string;
  amount: number | string;
  currency?: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "REFUNDED";
  notes?: string | null;
  rejectionReason?: string | null;
  createdAt: string;
  receiptImageUrl?: string | null;
  courseId?: string | null;
  course?: CourseInfo | null;
  module?: { id: string; title: string } | null;
  lesson?: { id: string; title: string } | null;
  paymentMethod?: "VODAFONE_CASH" | "INSTAPAY" | "BANK_TRANSFER" | "PAYMOB" | string;
  senderPhone?: string | null;
  referenceNumber?: string | null;
}

type FilterStatus = "ALL" | "PENDING" | "APPROVED" | "REJECTED";

export default function StudentRequestsPage({
  params,
}: {
  params: Promise<{ tenant: string }>;
}) {
  const resolvedParams = use(params);
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [tenantName, setTenantName] = useState("");
  const [activeFilter, setActiveFilter] = useState<FilterStatus>("ALL");
  const [viewReceiptUrl, setViewReceiptUrl] = useState<string | null>(null);
  const [failedThumbnails, setFailedThumbnails] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const tenantSubdomain =
      resolvedParams.tenant ||
      (typeof window !== "undefined" ? window.location.hostname.split(".")[0] : "");

    if (tenantSubdomain) {
      api
        .get(`/public/tenants/${tenantSubdomain}`)
        .then((res) => setTenantName(res.data?.tenant?.name || ""))
        .catch(() => undefined);
    }

    fetchRequests();
  }, [resolvedParams.tenant]);

  const fetchRequests = () => {
    setLoading(true);
    api
      .get("/students/my-requests")
      .then((res) => {
        setRequests(res.data?.requests || []);
      })
      .catch((err) => {
        console.error("Failed to load requests", err);
      })
      .finally(() => {
        setLoading(false);
      });
  };

  const handleThumbnailError = (id: string) => {
    setFailedThumbnails((prev) => ({ ...prev, [id]: true }));
  };

  const stats = useMemo(() => {
    const total = requests.length;
    const pending = requests.filter((r) => r.status === "PENDING").length;
    const approved = requests.filter((r) => r.status === "APPROVED").length;
    const rejected = requests.filter((r) => r.status === "REJECTED").length;
    return { total, pending, approved, rejected };
  }, [requests]);

  const filteredRequests = useMemo(() => {
    if (activeFilter === "ALL") return requests;
    return requests.filter((r) => r.status === activeFilter);
  }, [requests, activeFilter]);

  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleDateString("ar-EG", {
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return dateStr;
    }
  };

  const getPaymentMethodBadge = (method?: string) => {
    switch (method) {
      case "INSTAPAY":
        return {
          label: "إنستا باي (InstaPay)",
          icon: <Phone className="w-3.5 h-3.5" />,
          classes:
            "bg-primary-50 text-primary-700 dark:bg-primary-500/10 dark:text-primary-400 border-primary-200 dark:border-primary-500/20",
        };
      case "BANK_TRANSFER":
        return {
          label: "تحويل بنكي",
          icon: <Building className="w-3.5 h-3.5" />,
          classes:
            "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400 border-blue-200 dark:border-blue-500/20",
        };
      case "PAYMOB":
        return {
          label: "دفع إلكتروني",
          icon: <CreditCard className="w-3.5 h-3.5" />,
          classes:
            "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/20",
        };
      case "VODAFONE_CASH":
      default:
        return {
          label: "محفظة إلكترونية",
          icon: <Wallet className="w-3.5 h-3.5" />,
          classes:
            "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-400 border-rose-200 dark:border-rose-500/20",
        };
    }
  };

  return (
    <main className="relative flex flex-col min-h-screen bg-background text-foreground pb-24 overflow-x-hidden selection:bg-primary-500/30">
      {/* Background Glow */}
      <div
        className="absolute inset-0 z-0 opacity-25 dark:opacity-10 pointer-events-none"
        style={{
          backgroundImage:
            "radial-gradient(at 0% 0%, rgba(var(--color-primary-500-rgb), 0.12) 0px, transparent 50%), radial-gradient(at 100% 100%, rgba(var(--color-secondary-500-rgb), 0.1) 0px, transparent 50%)",
        }}
      />
      <div className="absolute top-20 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-gradient-to-b from-primary-500/10 to-transparent blur-[120px] pointer-events-none z-0" />

      <div className="relative z-20">
        <TenantHeader tenantName={tenantName || "أكاديمية تعليمية"} />
      </div>

      <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 pt-10 pb-16 relative z-10 space-y-8 animate-in fade-in duration-500">
        {/* Page Hero Header */}
        <header className="text-center space-y-3.5 max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary-500/10 border border-primary-500/20 text-primary-600 dark:text-primary-400 text-xs font-black shadow-sm">
            <Sparkles className="w-3.5 h-3.5 text-primary-500" />
            <span>سجل التحويلات والاشتراكات</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-foreground tracking-tight">
            طلباتي وفواتيري 
          </h1>
          <p className="text-xs sm:text-sm text-muted font-medium leading-relaxed">
            تابع حالة فواتيرك وإيصالات الدفع للكورسات المسجلة، واطلع على حالة المراجعة والتفعيل فوراً.
          </p>
        </header>

        {/* Statistics Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-surface border border-border-ui/80 p-4 sm:p-5 rounded-2xl shadow-sm space-y-1">
            <div className="flex items-center justify-between text-muted">
              <span className="text-[11px] font-black">إجمالي الطلبات</span>
              <Layers className="w-4 h-4 text-primary-500" />
            </div>
            <p className="text-2xl font-black text-foreground">{stats.total}</p>
          </div>

          <div className="bg-amber-500/5 border border-amber-500/20 p-4 sm:p-5 rounded-2xl shadow-sm space-y-1">
            <div className="flex items-center justify-between text-amber-600 dark:text-amber-400">
              <span className="text-[11px] font-black">قيد المراجعة</span>
              <Clock className="w-4 h-4" />
            </div>
            <p className="text-2xl font-black text-amber-700 dark:text-amber-400">{stats.pending}</p>
          </div>

          <div className="bg-emerald-500/5 border border-emerald-500/20 p-4 sm:p-5 rounded-2xl shadow-sm space-y-1">
            <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400">
              <span className="text-[11px] font-black">مقبولة ومفعلة</span>
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <p className="text-2xl font-black text-emerald-700 dark:text-emerald-400">{stats.approved}</p>
          </div>

          <div className="bg-rose-500/5 border border-rose-500/20 p-4 sm:p-5 rounded-2xl shadow-sm space-y-1">
            <div className="flex items-center justify-between text-rose-600 dark:text-rose-400">
              <span className="text-[11px] font-black">مرفوضة</span>
              <XCircle className="w-4 h-4" />
            </div>
            <p className="text-2xl font-black text-rose-700 dark:text-rose-400">{stats.rejected}</p>
          </div>
        </div>

        {/* Filter Tabs & Refresh Action */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-surface border border-border-ui p-1.5 sm:p-2 rounded-2xl shadow-sm">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setActiveFilter("ALL")}
              className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all ${
                activeFilter === "ALL"
                  ? "bg-primary-600 text-white shadow-md shadow-primary-500/25"
                  : "text-muted hover:text-foreground hover:bg-surface-hover"
              }`}
            >
              الكل ({stats.total})
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter("PENDING")}
              className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all ${
                activeFilter === "PENDING"
                  ? "bg-amber-500 text-white shadow-md shadow-amber-500/25"
                  : "text-muted hover:text-foreground hover:bg-surface-hover"
              }`}
            >
              قيد المراجعة ({stats.pending})
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter("APPROVED")}
              className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all ${
                activeFilter === "APPROVED"
                  ? "bg-emerald-600 text-white shadow-md shadow-emerald-500/25"
                  : "text-muted hover:text-foreground hover:bg-surface-hover"
              }`}
            >
              المقبولة ({stats.approved})
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter("REJECTED")}
              className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all ${
                activeFilter === "REJECTED"
                  ? "bg-rose-600 text-white shadow-md shadow-rose-500/25"
                  : "text-muted hover:text-foreground hover:bg-surface-hover"
              }`}
            >
              المرفوضة ({stats.rejected})
            </button>
          </div>

          <button
            type="button"
            onClick={fetchRequests}
            disabled={loading}
            className="px-3 py-2 text-xs font-bold text-muted hover:text-foreground bg-surface-hover rounded-xl border border-border-ui flex items-center gap-1.5 transition-all active:scale-95 disabled:opacity-50"
            title="تحديث البيانات"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-primary-500" : ""}`} />
            <span className="hidden sm:inline">تحديث</span>
          </button>
        </div>

        {/* Request List Section */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 space-y-4">
            <div className="w-12 h-12 border-3 border-primary-500/30 border-t-primary-600 rounded-full animate-spin shadow-md shadow-primary-500/20" />
            <p className="text-xs font-bold text-muted animate-pulse">جاري تحميل طلباتك...</p>
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="bg-surface border border-border-ui rounded-3xl p-12 sm:p-16 text-center shadow-sm flex flex-col items-center justify-center space-y-4">
            <div className="w-20 h-20 bg-surface-hover text-muted rounded-3xl flex items-center justify-center border border-border-ui shadow-inner">
              <Receipt className="w-10 h-10 text-muted/80" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-black text-foreground">
                {activeFilter === "ALL"
                  ? "لا توجد طلبات اشتراك بعد"
                  : activeFilter === "PENDING"
                  ? "لا توجد طلبات قيد المراجعة حالياً"
                  : activeFilter === "APPROVED"
                  ? "لا توجد طلبات مقبولة ضمن هذا التصنيف"
                  : "لا توجد طلبات مرفوضة"}
              </h3>
              <p className="text-xs font-bold text-muted max-w-sm mx-auto">
                {activeFilter === "ALL"
                  ? "لم تقم بالاشتراك في أي كورسات حتى الآن. تصفح الكورسات المتاحة وابدأ رحلتك التعليمية."
                  : "يمكنك التحقق من باقي التصنيفات من خلال الأزرار بالأعلى."}
              </p>
            </div>
            {activeFilter === "ALL" ? (
              <Link
                href="/"
                className="px-6 py-3 gradient-primary hover:gradient-primary-hover text-white text-xs font-black rounded-xl shadow-lg shadow-primary-500/25 transition-all hover:scale-105 inline-flex items-center gap-2"
              >
                <span>تصفح الكورسات المتاحة</span>
                <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setActiveFilter("ALL")}
                className="px-5 py-2.5 bg-surface-hover text-foreground text-xs font-bold rounded-xl border border-border-ui hover:border-primary-500/50 transition-all"
              >
                عرض جميع الطلبات
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {filteredRequests.map((request) => {
              const courseTitle = request.course?.title || "كورس تعليمي";
              const targetCourseId = request.courseId || request.course?.id;
              const coursePath = `/courses/${targetCourseId}`;
              const purchasePath = request.lesson
                ? `${coursePath}/lessons/${request.lesson.id}`
                : request.module ? `${coursePath}?module=${encodeURIComponent(request.module.id)}` : coursePath;
              const rawThumb = request.course?.thumbnailUrl;
              const resolvedThumb = rawThumb ? resolveStorageUrl(rawThumb) : null;
              const hasFailedThumb = failedThumbnails[request.id];
              const paymentBadge = getPaymentMethodBadge(request.paymentMethod);
              const receiptUrl = request.receiptImageUrl
                ? resolveStorageUrl(request.receiptImageUrl)
                : null;
              const rejectionText = request.notes || request.rejectionReason;

              return (
                <div
                  key={request.id}
                  className="bg-surface border border-border-ui rounded-3xl p-5 sm:p-6 shadow-sm hover:shadow-md hover:border-primary-500/30 transition-all duration-200 flex flex-col md:flex-row gap-5 items-stretch group"
                >
                  {/* Course Thumbnail Image Box */}
                  <div className="relative w-full md:w-48 h-40 md:h-auto min-h-[140px] rounded-2xl overflow-hidden bg-surface-hover shrink-0 border border-border-ui/60 shadow-inner flex items-center justify-center">
                    {resolvedThumb && !hasFailedThumb ? (
                      <Image
                        src={resolvedThumb}
                        alt={courseTitle}
                        fill
                        unoptimized={resolvedThumb.startsWith("http://localhost")}
                        onError={() => handleThumbnailError(request.id)}
                        className="object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-primary-500/10 via-surface to-secondary-500/10 p-4 text-center">
                        <div className="w-12 h-12 rounded-2xl bg-primary-600 text-white flex items-center justify-center shadow-md">
                          <BookOpen className="w-6 h-6 text-white" />
                        </div>
                        <span className="text-[10px] font-black text-muted line-clamp-1">
                          {courseTitle}
                        </span>
                      </div>
                    )}

                    {/* Price Ribbon */}
                    <div className="absolute top-2.5 start-2.5 bg-black/75 backdrop-blur-md text-white px-2.5 py-1 rounded-lg text-[11px] font-mono font-black shadow-md border border-white/10">
                      {Number(request.amount)} {request.currency || "ج.م"}
                    </div>
                  </div>

                  {/* Main Content Details */}
                  <div className="flex-1 flex flex-col justify-between space-y-4">
                    {/* Top Row: Title + Status Badge */}
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div>
                        {targetCourseId ? (
                          <Link
                            href={purchasePath}
                            className="text-base sm:text-lg font-black text-foreground hover:text-primary-600 dark:hover:text-primary-400 transition-colors line-clamp-2 leading-snug flex items-center gap-1.5"
                          >
                            <span>{courseTitle}</span>
                            <ExternalLink className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                          </Link>
                        ) : (
                          <h3 className="text-base sm:text-lg font-black text-foreground line-clamp-2 leading-snug">
                            {courseTitle}
                          </h3>
                        )}
                        {(request.module || request.lesson) && (
                          <p className="mt-1 text-xs font-bold text-muted">{request.module?.title ?? request.lesson?.title}</p>
                        )}
                        {request.course?.description && (
                          <p className="text-xs text-muted font-medium line-clamp-1 mt-1">
                            {request.course.description}
                          </p>
                        )}
                      </div>

                      {/* Status Badge */}
                      <div className="shrink-0">
                        {request.status === "PENDING" && (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30 rounded-xl text-xs font-black shadow-sm">
                            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                            <span>قيد المراجعة</span>
                          </span>
                        )}

                        {request.status === "APPROVED" && (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 rounded-xl text-xs font-black shadow-sm">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                            <span>مقبول ومفعل</span>
                          </span>
                        )}

                        {request.status === "REFUNDED" && (
                          <span className="rounded-xl border border-border-ui bg-surface-hover px-3 py-1.5 text-xs font-bold text-muted">
                            تم اعتماد الاسترداد
                          </span>
                        )}
                        {request.status === "REJECTED" && (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/30 rounded-xl text-xs font-black shadow-sm">
                            <XCircle className="w-3.5 h-3.5 text-rose-500" />
                            <span>طلب مرفوض</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Metadata Badges Strip */}
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-muted">
                      {/* Payment Method */}
                      <div
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border ${paymentBadge.classes}`}
                      >
                        {paymentBadge.icon}
                        <span>{paymentBadge.label}</span>
                      </div>

                      {/* Sender Phone */}
                      {request.senderPhone && (
                        <div
                          className="inline-flex items-center gap-1.5 bg-surface-hover px-3 py-1.5 rounded-xl border border-border-ui text-foreground font-mono"
                          dir="ltr"
                        >
                          <Phone className="w-3.5 h-3.5 text-muted" />
                          <span>{request.senderPhone}</span>
                        </div>
                      )}

                      {/* Reference Number */}
                      {request.referenceNumber && (
                        <div className="inline-flex items-center gap-1.5 bg-surface-hover px-3 py-1.5 rounded-xl border border-border-ui text-muted font-mono">
                          <span>مرجع: {request.referenceNumber}</span>
                        </div>
                      )}

                      {/* Date */}
                      <div className="inline-flex items-center gap-1.5 bg-surface-hover px-3 py-1.5 rounded-xl border border-border-ui text-muted">
                        <Calendar className="w-3.5 h-3.5 text-muted" />
                        <span>{formatDate(request.createdAt)}</span>
                      </div>

                      {/* View Receipt Button (if present) */}
                      {receiptUrl && (
                        <button
                          type="button"
                          onClick={() => setViewReceiptUrl(receiptUrl)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary-500/10 hover:bg-primary-500/20 text-primary-700 dark:text-primary-300 border border-primary-500/30 rounded-xl text-[11px] font-black transition-all hover:scale-105 active:scale-95 cursor-pointer ms-auto"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>معاينة الإيصال</span>
                        </button>
                      )}
                    </div>

                    {/* Rejection Note Alert */}
                    {request.status === "REJECTED" && (
                      <div className="p-4 bg-rose-500/10 border border-rose-500/25 rounded-2xl space-y-1.5">
                        <div className="flex items-center gap-2 text-rose-700 dark:text-rose-400 text-xs font-black">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>ملاحظة من إدارة الأكاديمية بخصوص الرفض:</span>
                        </div>
                        <p className="text-xs font-bold text-foreground leading-relaxed ps-6">
                          {rejectionText ||
                            "تعذر التحقق من الإيصال أو تطابق التحويل. يرجى التواصل مع الدعم أو إعادة إرسال إيصال صحيح."}
                        </p>
                      </div>
                    )}

                    {/* Bottom Action Row */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border-ui/60">
                      {request.status === "APPROVED" && targetCourseId && (
                        <Link
                          href={purchasePath}
                          className="px-5 py-2.5 gradient-primary hover:gradient-primary-hover text-white text-xs font-black rounded-xl shadow-md shadow-primary-500/20 transition-all hover:scale-105 inline-flex items-center gap-2"
                        >
                          <BookOpen className="w-4 h-4" />
                          <span>مشاهدة المحتوى</span>
                          <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" />
                        </Link>
                      )}

                      {request.status === "PENDING" && (
                        <p className="text-[11px] font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                          <span>فريق الأكاديمية بيراجع الإيصال. هيتفعّل المحتوى بعد الموافقة.</span>
                        </p>
                      )}

                      {request.status === "REJECTED" && targetCourseId && (
                        <Link
                          href={purchasePath}
                          className="px-4 py-2 bg-surface-hover hover:bg-surface border border-border-ui text-xs font-black text-foreground rounded-xl transition-all inline-flex items-center gap-1.5"
                        >
                          <span>إعادة المحاولة والاشتراك</span>
                          <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" />
                        </Link>
                      )}

                      <span className="text-[10px] font-mono font-bold text-muted ms-auto">
                        رقم الطلب: #{request.id.slice(0, 8).toUpperCase()}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Support Callout Banner */}
        <section className="bg-gradient-to-br from-primary-500/5 via-surface to-secondary-500/5 border border-primary-500/20 rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-start shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-primary-500/10 text-primary-500 flex items-center justify-center shrink-0">
              <HelpCircle className="w-6 h-6" />
            </div>
            <div className="space-y-0.5">
              <h4 className="text-sm font-black text-foreground">هل لديك استفسار حول طلبك؟</h4>
              <p className="text-xs text-muted font-bold">
                فريق الدعم الفني جاهز لمساعدتك في أي وقت لحل أي مشكلة تتعلق بالدفع والتفعيل.
              </p>
            </div>
          </div>
          <Link
            href="/support"
            className="px-5 py-2.5 bg-surface hover:bg-surface-hover border border-border-ui text-foreground text-xs font-black rounded-xl shadow-sm transition-all hover:scale-105 shrink-0"
          >
            تواصل مع الدعم
          </Link>
        </section>
      </div>

      {/* Receipt Image Preview Modal */}
      {viewReceiptUrl && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[99999] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setViewReceiptUrl(null)}
        >
          <div
            className="relative max-w-2xl w-full bg-surface border border-border-ui rounded-3xl overflow-hidden shadow-2xl p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border-ui/60 pb-3 px-1">
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-primary-500" />
                <h4 className="text-sm font-black text-foreground">إيصال التحويل المرفوع</h4>
              </div>
              <button
                type="button"
                onClick={() => setViewReceiptUrl(null)}
                className="w-8 h-8 rounded-full bg-surface-hover hover:bg-border-ui flex items-center justify-center text-muted hover:text-foreground transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative w-full h-[65vh] rounded-2xl overflow-hidden bg-black/10 border border-border-ui/50 flex items-center justify-center">
              {viewReceiptUrl.toLowerCase().endsWith(".pdf") ? (
                <iframe src={viewReceiptUrl} className="w-full h-full rounded-2xl" title="PDF Receipt" />
              ) : (
                <Image
                  src={viewReceiptUrl}
                  alt="إيصال التحويل"
                  fill
                  unoptimized={viewReceiptUrl.startsWith("http://localhost")}
                  className="object-contain"
                />
              )}
            </div>

            <div className="flex justify-end pt-1">
              <a
                href={viewReceiptUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 bg-primary-600 hover:bg-primary-500 text-white text-xs font-black rounded-xl transition-all inline-flex items-center gap-1.5 shadow-md shadow-primary-500/20"
              >
                <span>فتح في نافذة جديدة</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>,
        document.body
      )}
    </main>
  );
}
