"use client";

import { useEffect, useState } from "react";
import TeacherOnboarding from "@/components/TeacherOnboarding";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import api from "@/lib/api";
import { resolveStorageUrl } from "@/lib/storage";
import { getTenantUrl } from "@/lib/tenantUrl";
import {
  Users,
  BookOpen,
  Wallet,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  TrendingUp,
  Plus,
  ExternalLink,
  Phone,
  Eye,
  Check,
  X,
  Receipt,
  ChevronLeft,
  ShieldCheck,
  Loader2,
  Sparkles,
  ArrowUpRight,
  Star,
} from "lucide-react";

interface DashboardStats {
  totalCourses: number;
  totalStudents: number;
  totalRevenue: number;
}

interface PendingEnrollment {
  id: string;
  amount: number | string;
  provider?: string;
  paymentMethod?: string;
  senderPhone?: string;
  instapayReference?: string;
  receiptUrl?: string;
  receiptImageUrl?: string;
  createdAt: string;
  user?: {
    id?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    phone?: string;
  };
  student?: {
    id?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    phone?: string;
  };
  course?: {
    id: string;
    title: string;
    price: number;
  };
  lessonId?: string | null;
  module?: { id: string; title: string } | null;
  lesson?: {
    id: string;
    title: string;
    price?: number | null;
  } | null;
  coupon?: {
    code: string;
    discountType: string;
    discountValue: number;
  } | null;
}

interface CourseItem {
  id: string;
  title: string;
  isPublished: boolean;
  price: number;
  enrollmentsCount?: number;
  updatedAt: string;
}

interface UsageLimits {
  coursesUsed: number;
  coursesLimit: number;
  studentsUsed: number;
  studentsLimit: number;
}

export default function TeacherDashboardPage() {
  const params = useParams();
  const router = useRouter();
  const tenant = (params?.tenant as string) || "";

  const [stats, setStats] = useState<DashboardStats>({
    totalCourses: 0,
    totalStudents: 0,
    totalRevenue: 0,
  });
  const [enrollments, setEnrollments] = useState<PendingEnrollment[]>([]);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [usage, setUsage] = useState<UsageLimits | null>(null);
  const [teacherName, setTeacherName] = useState<string>("");
  const [userRole, setUserRole] = useState<string>("");
  const [userPermissions, setUserPermissions] = useState<string[]>([]);
  const [academySubdomain, setAcademySubdomain] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [isFrozen, setIsFrozen] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [modalState, setModalState] = useState<{ title: string; message: string; type: "success" | "error" | "info" } | null>(null);
  const [selectedReceipt, setSelectedReceipt] = useState<PendingEnrollment | null>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);

      const meRes = await api.get("/auth/me").catch(() => null);
      if (meRes?.data?.user) {
        const u = meRes.data.user;
        setTeacherName(u.firstName ? `${u.firstName} ${u.lastName || ""}`.trim() : "");
        setUserRole(u.role || "");
        setUserPermissions(u.permissions || []);
        if (u.subdomain) setAcademySubdomain(u.subdomain);
      }

      const [statsRes, enrollmentsRes, coursesRes] = await Promise.all([
        api.get("/tenant/stats").catch(() => ({ data: { stats: { totalCourses: 0, totalStudents: 0, totalRevenue: 0 }, usage: null } })),
        api.get("/payments/pending").catch(() => ({ data: { pendingEnrollments: [] } })),
        api.get("/courses?page=1&limit=6").catch(() => ({ data: { courses: [] } })),
      ]);

      if (statsRes.data?.stats) setStats(statsRes.data.stats);
      setIsFrozen(Boolean(statsRes.data?.lifecycle?.isFrozen));
      if (statsRes.data?.usage) setUsage(statsRes.data.usage);
      if (statsRes.data?.tenant?.subdomain) setAcademySubdomain(statsRes.data.tenant.subdomain);

      const rawEnrollments =
        enrollmentsRes.data?.receipts ||
        enrollmentsRes.data?.pendingEnrollments ||
        enrollmentsRes.data?.enrollments ||
        (Array.isArray(enrollmentsRes.data) ? enrollmentsRes.data : []);
      setEnrollments(Array.isArray(rawEnrollments) ? rawEnrollments : []);

      const coursesData = coursesRes.data?.courses || coursesRes.data || [];
      setCourses(Array.isArray(coursesData) ? coursesData : []);
    } catch (err) {
      console.error("Dashboard fetch error:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (id: string) => {
    setProcessingId(id);
    try {
      await api.post(`/payments/${id}/approve`);
      setEnrollments((prev) => prev.filter((e) => e.id !== id));
      if (selectedReceipt?.id === id) setSelectedReceipt(null);
      const statsRes = await api.get("/tenant/stats");
      if (statsRes.data.stats) setStats(statsRes.data.stats);
      if (statsRes.data?.usage) {
        setUsage(statsRes.data.usage);
        window.dispatchEvent(new Event("riwaq:planUpdated"));
      }
      setModalState({
        title: "تم تأكيد الانضمام بنجاح",
        message: "تم تفعيل حساب الطالب وإضافته للكورس فوراً.",
        type: "success",
      });
    } catch (err: any) {
      setModalState({
        title: "تعذر الاعتماد",
        message: err.response?.data?.error || "حدث خطأ أثناء معالجة الطلب.",
        type: "error",
      });
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (id: string) => {
    setProcessingId(id);
    try {
      await api.post(`/payments/${id}/reject`);
      setEnrollments((prev) => prev.filter((e) => e.id !== id));
      if (selectedReceipt?.id === id) setSelectedReceipt(null);
      setModalState({
        title: "تم رفض الطلب",
        message: "تم رفض طلب الانضمام والإيصال المرفق.",
        type: "info",
      });
    } catch (err: any) {
      setModalState({
        title: "تعذر الرفض",
        message: err.response?.data?.error || "حدث خطأ أثناء معالجة الطلب.",
        type: "error",
      });
    } finally {
      setProcessingId(null);
    }
  };

  const getTimeGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "صباح الخير";
    if (hour < 17) return "مساء الخير";
    return "أهلاً بك";
  };

  const formatRelativeTime = (iso: string) => {
    // eslint-disable-next-line react-hooks/purity
    const diff = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "الآن";
    if (mins < 60) return `منذ ${mins} دقيقة`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `منذ ${hours} ساعة`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `منذ ${days} يوم`;
    return `منذ ${Math.floor(days / 30)} شهر`;
  };

  const Modal = () => {
    if (!modalState) return null;
    return createPortal(
      <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-150">
        <div className="max-w-sm w-full p-6 rounded-3xl bg-surface border border-border-ui shadow-2xl text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-2xl flex items-center justify-center">
            {modalState.type === "success" && (
              <div className="w-full h-full rounded-2xl bg-blue-600/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
            )}
            {modalState.type === "error" && (
              <div className="w-full h-full rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 flex items-center justify-center">
                <XCircle className="w-6 h-6" />
              </div>
            )}
            {modalState.type === "info" && (
              <div className="w-full h-full rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-border-ui flex items-center justify-center">
                <AlertCircle className="w-6 h-6" />
              </div>
            )}
          </div>
          <h3 className="text-base font-black text-foreground">{modalState.title}</h3>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 leading-relaxed">{modalState.message}</p>
          <button
            onClick={() => setModalState(null)}
            className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black transition-all shadow-xs"
          >
            حسناً، فهمت
          </button>
        </div>
      </div>,
      document.body
    );
  };

  if (loading) {
    return (
      <div className="space-y-6 w-full animate-pulse font-sans">
        <div className="h-28 bg-surface-hover/70 rounded-3xl border border-border-ui/60" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-36 bg-surface-hover/70 rounded-3xl border border-border-ui/60" />
          ))}
        </div>
        <div className="h-80 bg-surface-hover/70 rounded-3xl border border-border-ui/60" />
      </div>
    );
  }

  // 100% Riwaq Blue KPI Cards - No mixed rainbow colors
  const kpiCards = [
    ...(userRole !== "INSTRUCTOR"
      ? [
          {
            label: "إجمالي المبيعات المؤكدة",
            value: `${stats.totalRevenue.toLocaleString()}`,
            suffix: "ج.م",
            badge: "تحصيل مباشر 100%",
            badgeClass: "bg-blue-600 text-white shadow-2xs",
            icon: Wallet,
            href: "/dashboard/subscription",
            linkText: "التحصيلات والاشتراك",
            progress: null,
            subtext: "إجمالي أرباح الدورات المحصلة",
          },
        ]
      : []),
    ...(userRole !== "INSTRUCTOR" || userPermissions.includes("view_students")
      ? [
          {
            label: "الطلاب المشتركين",
            value: stats.totalStudents,
            suffix: usage && usage.studentsLimit < 999999 ? `/ ${usage.studentsLimit}` : "",
            badge: usage && usage.studentsLimit < 999999 ? `مستخدم ${usage.studentsUsed}` : "غير محدود",
            badgeClass: "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900/60",
            icon: Users,
            href: "/dashboard/students",
            linkText: "شؤون الطلاب",
            progress: usage && usage.studentsLimit < 999999 ? Math.min(100, (usage.studentsUsed / usage.studentsLimit) * 100) : null,
            isMaxed: usage ? usage.studentsUsed >= usage.studentsLimit && usage.studentsLimit < 999999 : false,
            subtext: usage && usage.studentsLimit < 999999 ? `المتبقي: ${Math.max(0, usage.studentsLimit - usage.studentsUsed)} طالب في باقتك` : "جميع الطلاب المسجلين بالأكاديمية",
          },
        ]
      : []),
    ...(userRole !== "INSTRUCTOR" || userPermissions.includes("manage_courses")
      ? [
          {
            label: "الدورات والمحاضرات",
            value: usage ? usage.coursesUsed : courses.length,
            suffix: usage && usage.coursesLimit < 999999 ? `/ ${usage.coursesLimit}` : "",
            badge: `${courses.filter((c) => c.isPublished).length} دورات منشورة`,
            badgeClass: "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900/60",
            icon: BookOpen,
            href: "/dashboard/courses",
            linkText: "إدارة الكورسات",
            progress: usage && usage.coursesLimit < 999999 ? Math.min(100, (usage.coursesUsed / (usage.coursesLimit || 1)) * 100) : null,
            isMaxed: usage ? usage.coursesUsed >= usage.coursesLimit && usage.coursesLimit < 999999 : false,
            subtext: `${courses.length} كورس إجمالي في الأكاديمية`,
          },
        ]
      : []),
    ...(userRole !== "INSTRUCTOR" || userPermissions.includes("manage_payments")
      ? [
          {
            label: "طلبات التحويل المعلقة",
            value: enrollments.length,
            suffix: "طلب",
            badge: enrollments.length > 0 ? "بانتظار التأكيد" : "محدث بالكامل",
            badgeClass: enrollments.length > 0 ? "bg-blue-600 text-white animate-pulse shadow-xs shadow-blue-600/30" : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300",
            icon: Clock,
            href: enrollments.length > 0 ? "#pending-receipts" : undefined,
            linkText: "مراجعة الإيصالات",
            progress: null,
            subtext: enrollments.length > 0 ? "يوجد تحويلات يدوية تحتاج موافقتك" : "لا توجد طلبات متأخرة أو معلقة",
          },
        ]
      : []),
  ];

  return (
    <div className="w-full space-y-6 sm:space-y-8 font-sans">
      {/* ===== 1. 100% RIWAQ BLUE HERO BANNER ===== */}
      <section className="relative overflow-hidden p-6 sm:p-8 rounded-3xl bg-surface border border-blue-200/60 dark:border-blue-950/80 shadow-sm">
        {/* Subtle Blue Brand Ambient Glow */}
        <div className="absolute top-0 end-0 w-80 h-80 bg-blue-600/8 dark:bg-blue-600/12 rounded-full blur-3xl pointer-events-none -me-20 -mt-20" />
        <div className="absolute bottom-0 start-1/3 w-60 h-60 bg-blue-400/5 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          {/* Greeting info */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-xl sm:text-2xl lg:text-3xl font-black text-foreground tracking-tight">
                {getTimeGreeting()}، {teacherName || "المعلم"}
              </h1>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900/60 text-xs font-black">
                <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse"></span>
                {isFrozen ? "التسجيل والمبيعات الجديدة متوقفة" : "الأكاديمية متصلة ومباشرة"}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium max-w-xl leading-relaxed">
              لوحة تحكم منصة رِواق الذكية. تابع أداء طلابك، راجع إيصالات التحويل (محفظة إلكترونية وإنستا باي)، وأدر دوراتك الأكاديمية بنقرة واحدة.
            </p>
          </div>

          {/* Quick Blue CTAs */}
          <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
            {!isFrozen && (userRole !== "INSTRUCTOR" || userPermissions.includes("manage_courses")) && (
              <Link
                href="/dashboard/courses"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-98 text-white text-xs font-black shadow-sm shadow-blue-600/25 transition-all duration-150"
              >
                <Plus className="w-4 h-4 stroke-[3]" />
                <span>إضافة كورس جديد</span>
              </Link>
            )}

            {!isFrozen && (userRole !== "INSTRUCTOR" || userPermissions.includes("manage_coupons")) && (
              <Link
                href="/dashboard/coupons"
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-surface hover:bg-blue-50/50 dark:hover:bg-blue-950/30 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all border border-border-ui hover:border-blue-300 dark:hover:border-blue-900 active:scale-98"
              >
                <span>إنشاء كوبون</span>
              </Link>
            )}

            {academySubdomain && (
              <a
                href={getTenantUrl(academySubdomain)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-blue-50/50 dark:bg-blue-950/20 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-xs font-bold transition-all border border-blue-200/80 dark:border-blue-900/50 active:scale-98"
                title="معاينة واجهة متجر الطلاب"
              >
                <ExternalLink className="w-3.5 h-3.5 text-blue-600" />
                <span>متجر الأكاديمية</span>
              </a>
            )}
          </div>
        </div>
      </section>

      {/* ===== 2. 4 UNIFIED RIWAQ BLUE KPI CARDS ===== */}
      <TeacherOnboarding tenant={academySubdomain || tenant} role={userRole} frozen={isFrozen} />
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((card, i) => {
          const IconComp = card.icon;
          return (
            <div
              key={i}
              className="group p-5 rounded-3xl bg-surface border border-border-ui shadow-2xs hover:border-blue-500/40 hover:shadow-md hover:shadow-blue-600/5 transition-all duration-200 flex flex-col justify-between space-y-4"
            >
              {/* Header: Unified Blue Icon & Badge */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/60 flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105">
                    <IconComp className="w-5 h-5 stroke-[2.5]" />
                  </div>
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400">{card.label}</span>
                </div>

                <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full shrink-0 ${card.badgeClass}`}>
                  {card.badge}
                </span>
              </div>

              {/* Value & Suffix */}
              <div className="space-y-1">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-2xl sm:text-3xl font-black text-foreground font-mono tabular-nums tracking-tight">
                    {card.value}
                  </span>
                  {card.suffix && (
                    <span className="text-xs font-bold text-slate-500 font-mono">{card.suffix}</span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">{card.subtext}</p>
              </div>

              {/* Bottom: Progress or Link */}
              <div className="pt-2 border-t border-border-ui/60">
                {card.progress !== null ? (
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[10px] font-bold text-slate-500 font-mono">
                      <span>نسبة الاستهلاك</span>
                      <span>{Math.round(card.progress)}%</span>
                    </div>
                    <div className="w-full bg-slate-200/80 dark:bg-slate-800 rounded-full h-1.5 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          card.isMaxed ? "bg-rose-500" : "bg-blue-600"
                        }`}
                        style={{ width: `${Math.max(4, card.progress)}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  card.href && (
                    <Link
                      href={card.href}
                      className="inline-flex items-center gap-1 text-xs font-black text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors group/link"
                    >
                      <span>{card.linkText}</span>
                      <ChevronLeft className="w-3.5 h-3.5 transition-transform group-hover/link:-translate-x-1" />
                    </Link>
                  )
                )}
              </div>
            </div>
          );
        })}
      </section>

      {/* ===== 3. PENDING TRANSFERS REVIEW CENTER ===== */}
      <section id="pending-receipts" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-xs shadow-blue-600/25">
              <Receipt className="w-4.5 h-4.5 stroke-[2.5]" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-foreground tracking-tight flex items-center gap-2">
                <span>طلبات التحويل والإيصالات المعلقة</span>
                {enrollments.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-black font-mono">
                    {enrollments.length}
                  </span>
                )}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                تحويلات المحفظة الإلكترونية وإنستا باي اليدوية التي تنتظر مراجعة الإيصال واعتماد الكورس
              </p>
            </div>
          </div>
        </div>

        {enrollments.length === 0 ? (
          <div className="p-8 sm:p-12 rounded-3xl bg-surface border border-border-ui text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-3xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-900/60 flex items-center justify-center">
              <ShieldCheck className="w-7 h-7 stroke-[2]" />
            </div>
            <h3 className="text-base font-black text-foreground">جميع التحويلات والاشتراكات مؤكدة</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
              لا توجد أي إيصالات تحويل معلقة حالياً. عند قيام أي طالب بالتحويل عبر المحفظة الإلكترونية أو إنستا باي، ستظهر بياناته وصورة الإيصال هنا فوراً للاعتماد.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {enrollments.map((item) => {
              const isProcessing = processingId === item.id;
              const method = item.paymentMethod || item.provider;
              const providerLabel =
                method === "VODAFONE_CASH"
                  ? "محفظة إلكترونية"
                  : method === "INSTAPAY"
                  ? "إنستا باي"
                  : method === "BANK_TRANSFER"
                  ? "تحويل بنكي"
                  : method || "تحويل يدوي";
              const student = item.student || item.user;
              const studentName = student?.firstName
                ? `${student.firstName} ${student.lastName || ""}`.trim()
                : "طالب";
              const receiptImg = item.receiptImageUrl || item.receiptUrl;

              return (
                <div
                  key={item.id}
                  className="p-5 rounded-3xl bg-surface border border-border-ui hover:border-blue-500/40 shadow-2xs hover:shadow-md hover:shadow-blue-600/5 transition-all flex flex-col justify-between space-y-4"
                >
                  {/* Top Bar: Method & Time */}
                  <div className="flex items-center justify-between gap-2 border-b border-border-ui/60 pb-3">
                    <span className="text-[11px] font-black px-2.5 py-1 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900/60">
                      {providerLabel}
                    </span>
                    <span className="text-[10px] font-bold text-slate-500 font-mono">
                      {formatRelativeTime(item.createdAt)}
                    </span>
                  </div>

                  {/* Student & Course Details */}
                  <div className="space-y-2">
                    <div>
                      <h4 className="text-sm font-black text-foreground">
                        {studentName}
                      </h4>
                      <p className="text-xs text-slate-500 truncate">{student?.email}</p>
                      {student?.phone && (
                        <p className="text-xs font-mono text-slate-500 flex items-center gap-1 mt-0.5" dir="ltr">
                          <Phone className="w-3 h-3 text-blue-600" />
                          <span>{student.phone}</span>
                        </p>
                      )}
                    </div>

                    <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-border-ui space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-slate-500">نوع الطلب:</span>
                        {item.lesson || item.module ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-900/60">
                            {item.lesson ? "حصة منفردة" : "وحدة مستقلة"}
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900/60">
                            كورس كامل
                          </span>
                        )}
                      </div>

                      {(item.lesson || item.module) && (
                        <div>
                          <p className="text-[11px] text-sky-600 dark:text-sky-400 font-bold">{item.lesson ? "الحصة المطلوبة:" : "الوحدة المطلوبة:"}</p>
                          <p className="text-xs font-black text-foreground line-clamp-1">{item.lesson?.title ?? item.module?.title}</p>
                        </div>
                      )}

                      <div>
                        <p className="text-[11px] text-slate-500">{item.lesson || item.module ? "من كورس:" : "الكورس المطلوب:"}</p>
                        <p className="text-xs font-black text-foreground line-clamp-1">{item.course?.title}</p>
                      </div>

                      <div className="flex items-center justify-between pt-1 text-xs">
                        <span className="text-slate-500 font-bold">المبلغ المطلوب:</span>
                        <span className="font-black text-blue-600 dark:text-blue-400 font-mono text-sm">
                          {item.amount} ج.م
                        </span>
                      </div>
                      {item.coupon && (
                        <div className="pt-1 text-[11px] flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold">
                          <span>كوبون مستخدم:</span>
                          <span className="font-mono px-1.5 py-0.5 bg-emerald-50 dark:bg-emerald-950/50 rounded border border-emerald-200 dark:border-emerald-800">{item.coupon.code}</span>
                        </div>
                      )}
                    </div>

                    {/* Sender phone or reference */}
                    {item.senderPhone && (
                      <p className="text-[11px] text-slate-600 dark:text-slate-400 font-mono">
                        رقم المحول: <span className="font-bold">{item.senderPhone}</span>
                      </p>
                    )}
                    {item.instapayReference && (
                      <p className="text-[11px] text-slate-600 dark:text-slate-400 font-mono">
                        مرجع إنستا باي: <span className="font-bold">{item.instapayReference}</span>
                      </p>
                    )}
                  </div>

                  {/* Receipt Preview & Action Buttons */}
                  <div className="space-y-3 pt-2">
                    {receiptImg && (
                      <button
                        onClick={() => setSelectedReceipt(item)}
                        className="w-full py-2 px-3 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-blue-700 dark:text-blue-300 text-xs font-black border border-blue-200 dark:border-blue-800/60 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                      >
                        <Eye className="w-4 h-4 text-blue-600" />
                        <span>معاينة صورة الإيصال</span>
                      </button>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        disabled={isProcessing}
                        onClick={() => handleApprove(item.id)}
                        className="py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-xs flex items-center justify-center gap-1.5 transition-all disabled:opacity-50"
                      >
                        {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4 stroke-[3]" />}
                        <span>تأكيد واعتماد</span>
                      </button>

                      <button
                        disabled={isProcessing}
                        onClick={() => handleReject(item.id)}
                        className="py-2.5 px-3 rounded-xl bg-surface hover:bg-rose-500/10 text-slate-600 dark:text-slate-300 hover:text-rose-600 border border-border-ui text-xs font-bold flex items-center justify-center gap-1.5 transition-all disabled:opacity-50"
                      >
                        {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <X className="w-4 h-4 stroke-[2]" />}
                        <span>رفض</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ===== 4. COURSES PERFORMANCE & QUICK ACCESS ===== */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-blue-600/10 dark:bg-blue-600/20 text-blue-600 dark:text-blue-400 border border-blue-500/20 flex items-center justify-center">
              <BookOpen className="w-4.5 h-4.5 stroke-[2.5]" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-foreground tracking-tight">
                أحدث الدورات والمحاضرات
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                متابعة سريعة لحالة نشر الكورسات والطلاب المسجلين
              </p>
            </div>
          </div>

          <Link
            href="/dashboard/courses"
            className="text-xs font-black text-blue-600 dark:text-blue-400 hover:text-blue-700 flex items-center gap-1"
          >
            <span>عرض كافة الدورات</span>
            <ChevronLeft className="w-3.5 h-3.5" />
          </Link>
        </div>

        {courses.length === 0 ? (
          <div className="p-8 rounded-3xl bg-surface border border-border-ui text-center space-y-3">
            <BookOpen className="w-10 h-10 text-slate-400 mx-auto" />
            <h3 className="text-sm font-black text-foreground">لم تقم بإنشاء أي دورات بعد</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              ابدأ الآن بإنشاء أول دورة تعليمية، وقم برفع الدروس وتحديد سعرها للطلاب.
            </p>
            <Link
              href="/dashboard/courses"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-black shadow-xs"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>إضافة كورس جديد</span>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {courses.slice(0, 6).map((c) => (
              <div
                key={c.id}
                className="p-5 rounded-3xl bg-surface border border-border-ui hover:border-blue-500/40 shadow-2xs hover:shadow-md hover:shadow-blue-600/5 transition-all flex flex-col justify-between space-y-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[10px] font-black px-2.5 py-0.5 rounded-full ${
                        c.isPublished
                          ? "bg-blue-600 text-white shadow-2xs"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                      }`}
                    >
                      {c.isPublished ? "منشور للطلاب" : "مسودة غير منشورة"}
                    </span>
                    <span className="text-xs font-black text-blue-600 dark:text-blue-400 font-mono">
                      {c.price > 0 ? `${c.price} ج.م` : "مجاني"}
                    </span>
                  </div>
                  <h3 className="text-sm font-black text-foreground line-clamp-1">{c.title}</h3>
                </div>

                <div className="pt-2 border-t border-border-ui/60 flex items-center justify-between text-xs">
                  <span className="text-slate-500 font-bold">
                    {c.enrollmentsCount !== undefined ? `${c.enrollmentsCount} طالب مسجل` : "الدورة نشطة"}
                  </span>
                  <Link
                    href={`/dashboard/courses/${c.id}`}
                    className="inline-flex items-center gap-1 font-black text-blue-600 hover:text-blue-700"
                  >
                    <span>إدارة المحتوى</span>
                    <ArrowUpRight className="w-3.5 h-3.5 rtl:rotate-90" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ===== 5. RECEIPT IMAGE PREVIEW MODAL ===== */}
      {selectedReceipt && (selectedReceipt.receiptImageUrl || selectedReceipt.receiptUrl) && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in"
          onClick={() => setSelectedReceipt(null)}
        >
          <div
            className="max-w-2xl w-full p-6 rounded-3xl bg-surface border border-border-ui shadow-2xl space-y-4 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border-ui pb-3">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-blue-600" />
                <h3 className="text-sm font-black text-foreground flex items-center gap-2 flex-wrap">
                  <span>إيصال تحويل: {(selectedReceipt.student || selectedReceipt.user)?.firstName} {(selectedReceipt.student || selectedReceipt.user)?.lastName}</span>
                  {selectedReceipt.lesson && (
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-900/60">
                      حصة: {selectedReceipt.lesson.title}
                    </span>
                  )}
                </h3>
              </div>
              <button
                onClick={() => setSelectedReceipt(null)}
                className="w-8 h-8 rounded-xl bg-surface-hover text-slate-400 hover:text-foreground flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto rounded-2xl border border-border-ui bg-slate-950 flex items-center justify-center p-2">
              <img
                src={
                  (() => {
                    const img = selectedReceipt.receiptImageUrl || selectedReceipt.receiptUrl;
                    if (!img) return "";
                    if (img.startsWith("http://") || img.startsWith("https://")) return img;
                    return resolveStorageUrl(img) || "";
                  })()
                }
                alt="إيصال التحويل"
                className="max-h-[55vh] max-w-full object-contain rounded-lg"
              />
            </div>

            <div className="flex items-center justify-between gap-3 pt-2">
              <div className="text-xs font-mono">
                <span className="text-slate-500">المبلغ: </span>
                <span className="font-black text-blue-600 text-sm">{selectedReceipt.amount} ج.م</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  disabled={processingId === selectedReceipt.id}
                  onClick={() => handleApprove(selectedReceipt.id)}
                  className="py-2 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-xs flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span>اعتماد الانضمام</span>
                </button>
                <button
                  disabled={processingId === selectedReceipt.id}
                  onClick={() => handleReject(selectedReceipt.id)}
                  className="py-2 px-4 rounded-xl bg-surface hover:bg-rose-500/10 text-rose-600 border border-border-ui text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                >
                  <X className="w-4 h-4" />
                  <span>رفض الطلب</span>
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      <Modal />
    </div>
  );
}
