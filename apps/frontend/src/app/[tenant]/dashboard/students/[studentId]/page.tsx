"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useParams } from "next/navigation";
import api from "@/lib/api";
import { resolveStorageUrl } from "@/lib/storage";
import PageHeader from "@/components/ui/PageHeader";
import { MetricStrip, type MetricItem } from "@/components/ui/MetricStrip";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import {
  ArrowRight,
  BookOpen,
  Wallet,
  Clock,
  ClipboardCheck,
  MessageSquare,
  Star,
  ThumbsUp,
  User,
  Lock,
  PlayCircle,
  Eye,
  CheckCircle2,
  XCircle,
  Copy,
  Check,
  Mail,
  Phone,
  Calendar,
  Layers,
  GraduationCap,
  Sparkles,
  ShieldAlert,
} from "lucide-react";

type Tab = "overview" | "payments" | "progress" | "quizzes" | "interactions";

const fmtMoney = (n?: number | null) => (n === null || n === undefined ? "—" : n.toLocaleString("ar-EG"));
const fmtDate = (v?: string | null) =>
  v ? new Date(v).toLocaleDateString("ar-EG", { year: "numeric", month: "short", day: "numeric" }) : "—";

const fmtDuration = (seconds?: number) => {
  const total = Math.max(0, Math.floor(seconds || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  if (h > 0) return `${h} س ${m} د`;
  if (m > 0) return `${m} دقيقة`;
  return `${total} ثانية`;
};

const statusChip = (status: string) => {
  switch (status) {
    case "APPROVED":
      return { label: "مقبول ومفعل", cls: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20" };
    case "PENDING":
      return { label: "قيد المراجعة", cls: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20" };
    case "REJECTED":
      return { label: "مرفوض", cls: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20" };
    case "REFUNDED":
      return { label: "مسترجع", cls: "bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20" };
    default:
      return { label: status, cls: "bg-surface-hover text-muted border border-border-ui" };
  }
};

export default function StudentProfilePage() {
  const params = useParams<{ tenant: string; studentId: string }>();
  const studentId = params?.studentId as string;

  const [profile, setProfile] = useState<any | null>(null);
  const [canViewPayments, setCanViewPayments] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (!studentId) return;
    setLoading(true);
    api
      .get(`/students/${studentId}/profile`)
      .then((res) => {
        setProfile(res.data.profile);
        setCanViewPayments(!!res.data.canViewPayments);
      })
      .catch((error) => {
        if (error.response?.status === 404) setNotFound(true);
        console.error("Failed to fetch student profile", error.response?.status || error.message);
      })
      .finally(() => setLoading(false));
  }, [studentId]);

  const copyStudentCode = (code: string) => {
    if (!code) return;
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <div className="relative w-16 h-16">
          <div className="absolute inset-0 rounded-full border-4 border-primary-500/20"></div>
          <div className="absolute inset-0 rounded-full border-4 border-primary-600 border-t-transparent animate-spin"></div>
        </div>
        <p className="text-sm font-bold text-muted animate-pulse">جاري تحميل ملف الطالب الأكاديمي...</p>
      </div>
    );
  }

  if (notFound || !profile) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-4 text-center p-8 bg-surface rounded-3xl border border-border-ui/70 my-8">
        <div className="w-16 h-16 rounded-2xl bg-rose-500/10 text-rose-600 flex items-center justify-center">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <div>
          <h2 className="text-xl font-black text-foreground">لم يتم العثور على هذا الطالب</h2>
          <p className="text-sm font-bold text-muted mt-1">قد يكون تم حذف الحساب أو نقله لأكاديمية أخرى.</p>
        </div>
        <Link 
          href="/dashboard/students" 
          className="mt-2 inline-flex items-center gap-2 px-6 py-2.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors"
        >
          العودة لدليل الطلاب
        </Link>
      </div>
    );
  }

  const student = profile.student;
  const overview = profile.overview;
  const fullName = `${student.firstName || ""} ${student.lastName || ""}`.trim() || "طالب";

  const kpiCard = (label: string, value: string, sub: string, icon: React.ReactNode, accent: string) => (
    <div className="relative bg-surface border border-border-ui/70 rounded-2xl overflow-hidden shadow-xs p-5 transition-all hover:border-primary-500/30">
      <span className={`absolute top-0 inset-x-0 h-1 ${accent}`}></span>
      <div className="flex items-center justify-between gap-2">
        <p className="text-muted font-bold text-xs">{label}</p>
        <div className="w-8 h-8 rounded-xl bg-surface-hover flex items-center justify-center shrink-0">
          {icon}
        </div>
      </div>
      <p className="text-2xl font-black tabular-nums tracking-tight mt-3 text-foreground font-mono">{value}</p>
      <p className="text-[11px] font-bold text-muted mt-1 truncate">{sub}</p>
    </div>
  );

  return (
    <div className="w-full space-y-8 pb-24 text-foreground pt-2">
      {/* 1. Page Header */}
      <PageHeader
        title={
          <div className="flex items-center gap-3 flex-wrap">
            <div className="w-10 h-10 rounded-xl bg-primary-50 dark:bg-primary-950/40 text-primary-700 dark:text-primary-300 border border-primary-200 dark:border-primary-800 flex items-center justify-center text-base font-bold shrink-0 font-mono">
              {fullName.charAt(0) || "S"}
            </div>
            <span className="truncate">{fullName}</span>
            <button
              type="button"
              onClick={() => copyStudentCode(student.studentCode)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-surface-hover border border-border-ui text-xs font-mono font-bold text-foreground hover:border-primary-500 transition-colors cursor-pointer"
              title="نسخ كود الطالب"
              dir="ltr"
            >
              <span>{student.studentCode || "بدون كود"}</span>
              {copiedCode ? (
                <Check className="w-3.5 h-3.5 text-emerald-500" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-muted hover:text-primary-600 dark:hover:text-primary-400" />
              )}
            </button>

            {student.isSuspended ? (
              <Badge variant="danger">حساب موقوف</Badge>
            ) : (
              <Badge variant="success">حساب نشط</Badge>
            )}

            {student.isDeleted && (
              <Badge variant="secondary">محذوف</Badge>
            )}

            {(profile.courses.some((c: any) => c.coupon?.isFree) ||
              profile.payments.some(
                (p: any) =>
                  p.coupon &&
                  (Number(p.amount) === 0 ||
                    (p.coupon.discountType === "PERCENTAGE" && Number(p.coupon.discountValue) === 100))
              )) && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-black bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                🎁 مسجل بكود مجاني
              </span>
            )}
          </div>
        }
        description={
          <div className="flex items-center gap-5 flex-wrap text-xs font-medium text-muted pt-1">
            <span className="flex items-center gap-1.5" dir="ltr">
              <Mail className="w-3.5 h-3.5 text-primary-600" />
              <span>{student.email}</span>
            </span>
            {student.phone && (
              <span className="flex items-center gap-1.5" dir="ltr">
                <Phone className="w-3.5 h-3.5 text-emerald-600" />
                <span>{student.phone}</span>
              </span>
            )}
            <span className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-indigo-600" />
              <span>انضم في {fmtDate(student.joinedAt)}</span>
            </span>
          </div>
        }
        actions={
          <Link
            href="/dashboard/students"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-border-ui text-xs font-bold text-muted hover:text-foreground hover:bg-surface-hover transition-colors"
          >
            <ArrowRight className="w-4 h-4" />
            <span>الرجوع لدليل الطلاب</span>
          </Link>
        }
      />

      {/* Modern Tabs Bar */}
      <div className="flex items-center gap-1.5 bg-surface border border-border-ui/70 rounded-2xl p-1.5 w-fit overflow-x-auto max-w-full shadow-xs">
        {(
          [
            { key: "overview", label: "نظرة عامة", icon: Layers, count: null },
            { key: "payments", label: "المدفوعات والإيصالات", icon: Wallet, count: profile.payments.length },
            { key: "progress", label: "المشاهدات والتقدم", icon: PlayCircle, count: profile.courses.length },
            { key: "quizzes", label: "نتائج الاختبارات", icon: ClipboardCheck, count: profile.quizzes.length },
            { key: "interactions", label: "التفاعل والتقييمات", icon: MessageSquare, count: null },
          ] as { key: Tab; label: string; icon: any; count: number | null }[]
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                isActive
                  ? "bg-primary-600 text-white shadow-sm"
                  : "text-muted hover:text-foreground hover:bg-surface-hover"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              {tab.count !== null && (
                <span className={`px-2 py-0.5 text-[10px] rounded-full font-mono font-bold ${
                  isActive ? "bg-white/20 text-white" : "bg-surface-hover text-muted border border-border-ui/60"
                }`}>
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Overview */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          {/* 5 KPI Metrics */}
          <MetricStrip
            items={[
              {
                label: "الكورسات المسجلة",
                value: `${overview.coursesCount}`,
                hint: `منها ${overview.activeCourses} نشط حالياً`,
              },
              {
                label: "إجمالي المدفوعات",
                value: overview.totalPaid === null ? "مخفي" : `${fmtMoney(overview.totalPaid)} ج.م`,
                tone: "positive",
                hint: overview.totalPaid === null ? "يتطلب صلاحية مالية" : `${overview.approvedReceipts} إيصال معتمد`,
              },
              {
                label: "الدروس المكتملة",
                value: `${overview.completedLessons}`,
                hint: `وقت المشاهدة: ${fmtDuration(overview.totalWatchSeconds)}`,
              },
              {
                label: "متوسط درجات الكويز",
                value: overview.quizAverage === null ? "—" : `${overview.quizAverage}%`,
                tone: overview.quizAverage && overview.quizAverage >= 60 ? "positive" : "neutral",
                hint: `من أصل ${overview.quizCount} اختبار مقدم`,
              },
              {
                label: "آخر تفاعل بالمنصة",
                value: fmtDate(overview.lastActivityAt),
                hint: overview.pendingReceipts > 0 ? `${overview.pendingReceipts} إيصال بانتظار الاعتماد` : "لا توجد طلبات معلقة",
              },
            ]}
            ariaLabel="إحصائيات الطالب"
          />

          {/* Courses & Progress Summary Cards */}
          <section className="bg-surface border border-border-ui/70 rounded-3xl overflow-hidden shadow-xs">
            <div className="px-6 py-5 border-b border-border-ui/60 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-black text-foreground">الكورسات ونسب الإنجاز</h2>
                <p className="text-xs text-muted font-medium mt-0.5">نسبة الإكمال محسوبة بدقة من إجمالي الدروس المكتملة ومشاهدات الفيديو.</p>
              </div>
            </div>

            {profile.courses.length === 0 ? (
              <div className="text-center py-16 text-muted font-bold text-sm">
                لم يشترك الطالب في أي دورة أو محاضرة حتى الآن.
              </div>
            ) : (
              <div className="divide-y divide-border-ui/50">
                {profile.courses.map((course: any) => (
                  <div key={course.id} className="p-6 space-y-3 hover:bg-surface-hover/40 transition-colors">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-primary-500/10 text-primary-600 flex items-center justify-center font-black shrink-0">
                          <BookOpen className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="text-sm font-black text-foreground">{course.title}</p>
                          <div className="flex items-center gap-1.5 flex-wrap mt-1">
                            <span className={`text-[10px] font-black px-2 py-0.5 rounded-full inline-block ${
                              course.status === "ACTIVE"
                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                                : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
                            }`}>
                              {course.status === "ACTIVE" ? "اشتراك نشط" : course.status}
                            </span>
                            {course.coupon && (
                              <span
                                className={`text-[10px] font-black px-2 py-0.5 rounded-md inline-flex items-center gap-1 border ${
                                  course.coupon.isFree
                                    ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800"
                                    : "bg-primary-50 dark:bg-primary-950/60 text-primary-700 dark:text-primary-300 border-primary-300 dark:border-primary-800"
                                }`}
                              >
                                <span>{course.coupon.isFree ? "🎁 كود مجاني:" : "🏷️ كود خصم:"}</span>
                                <span className="font-mono font-bold" dir="ltr">
                                  {course.coupon.code}
                                </span>
                                <span className="text-[9px] opacity-80">
                                  {course.coupon.isFree
                                    ? "(خصم 100%)"
                                    : `(${course.coupon.discountValue}${course.coupon.discountType === "PERCENTAGE" ? "%" : " ج.م"})`}
                                </span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="text-xs font-bold text-muted flex items-center gap-3">
                        <span>{course.completedLessons} من {course.totalLessons} درس مكتمل</span>
                        <span>•</span>
                        <span>إجمالي المشاهدة: {fmtDuration(course.watchSeconds)}</span>
                        {course.lastActivityAt && (
                          <>
                            <span>•</span>
                            <span>آخر نشاط: {fmtDate(course.lastActivityAt)}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-muted">نسبة التقدم الكلية:</span>
                        <span className="font-mono font-black text-primary-600 dark:text-primary-400">{course.progressPercent}%</span>
                      </div>
                      <div className="h-2.5 rounded-full bg-background overflow-hidden p-0.5 border border-border-ui/50">
                        <div 
                          className="h-full rounded-full gradient-primary transition-all duration-500 shadow-xs" 
                          style={{ width: `${course.progressPercent}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Tab 2: Payments */}
      {activeTab === "payments" && (
        <section className="bg-surface border border-border-ui/70 rounded-3xl overflow-hidden shadow-xs space-y-0">
          <div className="px-6 py-5 border-b border-border-ui/60 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-black text-foreground">سجل التحويلات والمدفوعات</h2>
              <p className="text-xs text-muted font-medium mt-0.5">
                {canViewPayments ? "كافة إيصالات التحويل البنكي والمحافظ الإلكترونية المسجلة للطالب." : "المبالغ وصور الإيصالات مقيدة للمدراء الماليين فقط."}
              </p>
            </div>
            {!canViewPayments && (
              <span className="inline-flex items-center gap-1.5 text-xs font-black text-muted bg-surface-hover px-3 py-1 rounded-xl border border-border-ui">
                <Lock className="w-3.5 h-3.5" /> مقيد الصلاحية
              </span>
            )}
          </div>

          {profile.payments.length === 0 ? (
            <div className="text-center py-16 text-muted font-bold text-sm">
              لا توجد مدفوعات مسجلة لهذا الطالب حتى الآن.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-start min-w-[750px]">
                <thead>
                  <tr className="text-muted text-xs font-black border-b border-border-ui/60 bg-background/50">
                    <th className="py-3.5 px-6 text-start">الكورس / المحاضرة</th>
                    <th className="py-3.5 px-6 text-start">المبلغ</th>
                    <th className="py-3.5 px-6 text-start">طريقة الدفع</th>
                    <th className="py-3.5 px-6 text-start">تاريخ التحويل</th>
                    <th className="py-3.5 px-6 text-center">صورة الإيصال</th>
                    <th className="py-3.5 px-6 text-center">حالة الاعتماد</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-ui/50">
                  {profile.payments.map((p: any) => {
                    const chip = statusChip(p.status);
                    const imageUrl = resolveStorageUrl(p.receiptImageUrl);
                    return (
                      <tr key={p.id} className="hover:bg-surface-hover/50 transition-colors">
                        <td className="py-4 px-6">
                          <div className="space-y-1">
                            <p className="text-xs font-black text-foreground">{p.course?.title || "دورة تعليمية"}</p>
                            {p.lesson && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-900/60">
                                حصة: {p.lesson.title}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-4 px-6 text-sm font-mono font-black text-primary-700 dark:text-primary-300">
                          {p.amount === null ? (
                            "——"
                          ) : Number(p.amount) === 0 ? (
                            <span className="text-emerald-600 dark:text-emerald-400 font-black font-sans text-xs bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800">
                              مجاني (0 ج.م)
                            </span>
                          ) : (
                            `${fmtMoney(Number(p.amount))} ج.م`
                          )}
                        </td>
                        <td className="py-4 px-6">
                          {p.coupon ? (
                            <div className="space-y-1">
                              <div>
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-black border ${
                                    Number(p.amount) === 0 ||
                                    (p.coupon.discountType === "PERCENTAGE" && Number(p.coupon.discountValue) === 100)
                                      ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800"
                                      : "bg-primary-50 dark:bg-primary-950/60 text-primary-700 dark:text-primary-300 border-primary-300 dark:border-primary-800"
                                  }`}
                                >
                                  <span>
                                    {Number(p.amount) === 0 ||
                                    (p.coupon.discountType === "PERCENTAGE" && Number(p.coupon.discountValue) === 100)
                                      ? "🎁 كود مجاني:"
                                      : "🏷️ كود خصم:"}
                                  </span>
                                  <span className="font-mono font-bold" dir="ltr">
                                    {p.coupon.code}
                                  </span>
                                </span>
                              </div>
                              <p className="text-[11px] font-bold text-muted">
                                {Number(p.amount) === 0 ||
                                (p.coupon.discountType === "PERCENTAGE" && Number(p.coupon.discountValue) === 100)
                                  ? "تسجيل مجاني 100%"
                                  : p.paymentMethod === "INSTAPAY"
                                  ? "إنستا باي (InstaPay)"
                                  : p.paymentMethod === "BANK_TRANSFER"
                                  ? "تحويل بنكي"
                                  : p.paymentMethod === "PAYMOB"
                                  ? "Paymob"
                                  : "محفظة إلكترونية"}
                              </p>
                              {p.referenceNumber && (
                                <p className="text-[10px] font-bold text-muted font-mono" dir="ltr">
                                  مرجع: {p.referenceNumber}
                                </p>
                              )}
                            </div>
                          ) : (
                            <>
                              <p className="text-xs font-bold text-foreground">
                                {p.paymentMethod === "INSTAPAY"
                                  ? "إنستا باي (InstaPay)"
                                  : p.paymentMethod === "BANK_TRANSFER"
                                  ? "تحويل بنكي"
                                  : p.paymentMethod === "PAYMOB"
                                  ? "Paymob"
                                  : "محفظة إلكترونية"}
                              </p>
                              <p className="text-[11px] font-bold text-muted mt-0.5" dir="ltr">
                                {p.senderPhone || "—"}
                              </p>
                              {p.referenceNumber && (
                                <p className="text-[10px] font-bold text-muted font-mono" dir="ltr">
                                  مرجع: {p.referenceNumber}
                                </p>
                              )}
                            </>
                          )}
                        </td>
                        <td className="py-4 px-6">
                          <p className="text-xs font-bold text-foreground">{fmtDate(p.createdAt)}</p>
                          {p.reviewedAt && (
                            <p className="text-[10px] font-bold text-muted mt-0.5">اعتمد في: {fmtDate(p.reviewedAt)}</p>
                          )}
                        </td>
                        <td className="py-4 px-6 text-center">
                          {p.receiptImageUrl === "AUTO_APPROVED_COUPON" ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-black border border-emerald-500/20">
                              اعتماد تلقائي للكود
                            </span>
                          ) : imageUrl ? (
                            <button
                              onClick={() => setSelectedImage(imageUrl)}
                              className="px-3 py-1.5 bg-primary-500/10 hover:bg-primary-500/20 text-primary-600 dark:text-primary-400 border border-primary-500/20 rounded-xl text-xs font-black transition-colors inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>معاينة</span>
                            </button>
                          ) : (
                            <span className="text-muted text-xs font-bold">—</span>
                          )}
                        </td>
                        <td className="py-4 px-6 text-center">
                          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black ${chip.cls}`}>
                            {chip.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Tab 3: Progress & Watch Time */}
      {activeTab === "progress" && (
        <div className="space-y-6">
          {profile.courses.length === 0 ? (
            <div className="text-center py-16 text-muted font-bold text-sm bg-surface rounded-3xl border border-border-ui/70">
              لا يوجد نشاط مشاهدة مسجل بعد.
            </div>
          ) : (
            profile.courses.map((course: any) => (
              <section key={course.id} className="bg-surface border border-border-ui/70 rounded-3xl overflow-hidden shadow-xs">
                <div className="px-6 py-5 border-b border-border-ui/60 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base font-black text-foreground">{course.title}</h2>
                      {course.coupon && (
                        <span
                          className={`text-[10px] font-black px-2 py-0.5 rounded-md inline-flex items-center gap-1 border ${
                            course.coupon.isFree
                              ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800"
                              : "bg-primary-50 dark:bg-primary-950/60 text-primary-700 dark:text-primary-300 border-primary-300 dark:border-primary-800"
                          }`}
                        >
                          <span>{course.coupon.isFree ? "🎁 كود مجاني:" : "🏷️ كود خصم:"}</span>
                          <span className="font-mono font-bold" dir="ltr">
                            {course.coupon.code}
                          </span>
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted font-medium mt-0.5">
                      {course.completedLessons} من {course.totalLessons} درس • إجمالي وقت المشاهدة {fmtDuration(course.watchSeconds)}
                    </p>
                  </div>
                  <span className="text-sm font-mono font-black text-primary-600 dark:text-primary-400 px-3 py-1 rounded-xl bg-primary-500/10 border border-primary-500/20">
                    {course.progressPercent}% إنجاز
                  </span>
                </div>

                {course.lessons.length === 0 ? (
                  <div className="text-center py-10 text-muted font-bold text-xs">
                    لم يبدأ الطالب في مشاهدة هذا الكورس بعد.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-start min-w-[650px]">
                      <thead>
                        <tr className="text-muted text-xs font-black border-b border-border-ui/60 bg-background/50">
                          <th className="py-3 px-6 text-start">عنوان الدرس</th>
                          <th className="py-3 px-6 text-center">مدة المشاهدة الفعلية</th>
                          <th className="py-3 px-6 text-center">حالة الإكمال</th>
                          <th className="py-3 px-6 text-end">آخر وقت مشاهدة</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border-ui/50">
                        {course.lessons.map((lesson: any) => (
                          <tr key={lesson.id} className="hover:bg-surface-hover/50 transition-colors">
                            <td className="py-3.5 px-6 text-xs font-black text-foreground">{lesson.title}</td>
                            <td className="py-3.5 px-6 text-center text-xs font-mono font-bold text-muted">{fmtDuration(lesson.watchedSeconds)}</td>
                            <td className="py-3.5 px-6 text-center">
                              {lesson.completed ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                  <CheckCircle2 className="w-3.5 h-3.5" /> مكتمل
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                                  <Clock className="w-3.5 h-3.5" /> قيد المتابعة
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-6 text-end text-xs font-bold text-muted">{fmtDate(lesson.lastActivityAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            ))
          )}
        </div>
      )}

      {/* Tab 4: Quizzes */}
      {activeTab === "quizzes" && (
        <section className="bg-surface border border-border-ui/70 rounded-3xl overflow-hidden shadow-xs">
          <div className="px-6 py-5 border-b border-border-ui/60">
            <h2 className="text-base font-black text-foreground">سجل نتائج الاختبارات والكويزات</h2>
            <p className="text-xs text-muted font-medium mt-0.5">درجات الطالب في جميع اختبارات الفصول والدروس مع تفاصيل النقاط.</p>
          </div>

          {profile.quizzes.length === 0 ? (
            <div className="text-center py-16 text-muted font-bold text-sm">
              لم يقدم الطالب أي اختبار أو كويز حتى الآن.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-start min-w-[650px]">
                <thead>
                  <tr className="text-muted text-xs font-black border-b border-border-ui/60 bg-background/50">
                    <th className="py-3.5 px-6 text-start">اسم الاختبار</th>
                    <th className="py-3.5 px-6 text-start">الدرس التابع له</th>
                    <th className="py-3.5 px-6 text-center">النسبة المئوية</th>
                    <th className="py-3.5 px-6 text-center">النقاط المحققة</th>
                    <th className="py-3.5 px-6 text-center">النتيجة</th>
                    <th className="py-3.5 px-6 text-end">تاريخ التقديم</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-ui/50">
                  {profile.quizzes.map((q: any) => (
                    <tr key={q.id} className="hover:bg-surface-hover/50 transition-colors">
                      <td className="py-4 px-6 text-xs font-black text-foreground">{q.title || "اختبار تقييمي"}</td>
                      <td className="py-4 px-6 text-xs font-bold text-muted">{q.lessonTitle || "—"}</td>
                      <td className="py-4 px-6 text-center text-sm font-mono font-black text-foreground">{q.score}%</td>
                      <td className="py-4 px-6 text-center text-xs font-mono font-bold text-muted">{q.earnedPoints} / {q.totalPoints}</td>
                      <td className="py-4 px-6 text-center">
                        {q.needsGrading ? (
                          <span className="text-[11px] font-black px-3 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                            بانتظار التصحيح
                          </span>
                        ) : q.passed ? (
                          <span className="text-[11px] font-black px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                            ناجح
                          </span>
                        ) : (
                          <span className="text-[11px] font-black px-3 py-1 rounded-full bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                            راسب
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-6 text-end text-xs font-bold text-muted">{fmtDate(q.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Tab 5: Interactions */}
      {activeTab === "interactions" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Comments Section */}
          <section className="bg-surface border border-border-ui/70 rounded-3xl overflow-hidden shadow-xs">
            <div className="px-6 py-5 border-b border-border-ui/60 flex items-center justify-between gap-2">
              <h2 className="text-base font-black inline-flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-primary-500" />
                <span>التعليقات والمناقشات</span>
              </h2>
              <span className="text-xs font-mono font-black text-muted">{profile.interactions.comments.length} تعليق</span>
            </div>

            {profile.interactions.comments.length === 0 ? (
              <div className="text-center py-16 text-muted font-bold text-xs">
                لا توجد تعليقات أو أسئلة من الطالب بعد.
              </div>
            ) : (
              <div className="divide-y divide-border-ui/50 max-h-[440px] overflow-y-auto">
                {profile.interactions.comments.map((c: any) => (
                  <div key={c.id} className="p-5 space-y-1.5 hover:bg-surface-hover/40 transition-colors">
                    <p className="text-xs font-bold text-foreground leading-relaxed">{c.content}</p>
                    <p className="text-[10px] font-bold text-muted flex items-center gap-2">
                      {c.isReply && <span className="text-primary-600 font-black">رد</span>}
                      <span>{c.lessonTitle || "درس"}</span>
                      <span>•</span>
                      <span>{fmtDate(c.createdAt)}</span>
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Reviews & Likes */}
          <div className="space-y-6">
            <section className="bg-surface border border-border-ui/70 rounded-3xl overflow-hidden shadow-xs">
              <div className="px-6 py-5 border-b border-border-ui/60 flex items-center justify-between gap-2">
                <h2 className="text-base font-black inline-flex items-center gap-2">
                  <Star className="w-4 h-4 text-amber-500" />
                  <span>التقييمات والآراء</span>
                </h2>
                <span className="text-xs font-mono font-black text-muted">{profile.interactions.reviews.length} تقييم</span>
              </div>

              {profile.interactions.reviews.length === 0 ? (
                <div className="text-center py-12 text-muted font-bold text-xs">
                  لا توجد تقييمات مسجلة من هذا الطالب.
                </div>
              ) : (
                <div className="divide-y divide-border-ui/50 max-h-[260px] overflow-y-auto">
                  {profile.interactions.reviews.map((r: any) => (
                    <div key={r.id} className="p-5 space-y-1 hover:bg-surface-hover/40 transition-colors">
                      <div className="flex items-center gap-1 text-amber-500 text-sm">
                        {"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}
                      </div>
                      {r.comment && <p className="text-xs font-bold text-foreground leading-relaxed mt-1">{r.comment}</p>}
                      <p className="text-[10px] font-bold text-muted mt-1">{r.courseTitle || "كورس"} • {fmtDate(r.createdAt)}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-surface border border-border-ui/70 rounded-3xl p-6 flex items-center gap-4 shadow-xs">
              <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <ThumbsUp className="w-6 h-6" />
              </div>
              <div>
                <p className="text-2xl font-mono font-black text-foreground">{profile.interactions.likesCount}</p>
                <p className="text-xs font-bold text-muted mt-0.5">إعجاب بالدروس والمحتوى الأكاديمي</p>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* Image Preview Modal (Lightbox) */}
      {selectedImage && typeof document !== "undefined" && createPortal(
        <div 
          className="fixed inset-0 z-[99999] bg-black/70 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200" 
          onClick={() => setSelectedImage(null)}
        >
          <div 
            className="relative max-w-2xl w-full bg-surface border border-border-ui rounded-3xl p-6 overflow-hidden shadow-2xl space-y-4 text-foreground" 
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center pb-3 border-b border-border-ui/60">
              <h3 className="text-base font-black text-foreground">معاينة إيصال التحويل المالي</h3>
              <button 
                onClick={() => setSelectedImage(null)} 
                className="w-8 h-8 flex items-center justify-center text-muted hover:text-foreground bg-surface-hover rounded-xl transition-all cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="max-h-[70vh] overflow-y-auto flex items-center justify-center rounded-2xl bg-background border border-border-ui/60 p-2">
              <img 
                src={selectedImage} 
                alt="إيصال التحويل" 
                className="max-w-full h-auto rounded-xl object-contain shadow-sm" 
              />
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
