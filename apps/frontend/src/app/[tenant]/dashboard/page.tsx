"use client";

import { useEffect, useState } from "react";
import TeacherOnboarding from "@/components/TeacherOnboarding";
import PendingReceiptReview from "@/components/PendingReceiptReview";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import api from "@/lib/api";
import { getTenantUrl } from "@/lib/tenantUrl";
import {
  Users,
  BookOpen,
  Wallet,
  Clock,
  Plus,
  ExternalLink,
  ChevronLeft,
  ArrowUpRight,
} from "lucide-react";

interface DashboardStats {
  totalCourses: number;
  totalStudents: number;
  totalRevenue: number;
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
  const [pendingReceiptsCount, setPendingReceiptsCount] = useState(0);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [usage, setUsage] = useState<UsageLimits | null>(null);
  const [teacherName, setTeacherName] = useState<string>("");
  const [userRole, setUserRole] = useState<string>("");
  const [userPermissions, setUserPermissions] = useState<string[]>([]);
  const [academySubdomain, setAcademySubdomain] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [isFrozen, setIsFrozen] = useState(false);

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

      const [statsRes, coursesRes] = await Promise.all([
        api.get("/tenant/stats").catch(() => ({ data: { stats: { totalCourses: 0, totalStudents: 0, totalRevenue: 0 }, usage: null } })),
        api.get("/courses?page=1&limit=6").catch(() => ({ data: { courses: [] } })),
      ]);

      if (statsRes.data?.stats) setStats(statsRes.data.stats);
      setIsFrozen(Boolean(statsRes.data?.lifecycle?.isFrozen));
      if (statsRes.data?.usage) setUsage(statsRes.data.usage);
      if (statsRes.data?.tenant?.subdomain) setAcademySubdomain(statsRes.data.tenant.subdomain);

      const coursesData = coursesRes.data?.courses || coursesRes.data || [];
      setCourses(Array.isArray(coursesData) ? coursesData : []);
    } catch (err) {
      console.error("Dashboard fetch error:", err);
    } finally {
      setLoading(false);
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
            label: "الدورات المتاحة للبيع",
            value: usage ? usage.coursesUsed : courses.length,
            suffix: usage && usage.coursesLimit < 999999 ? `/ ${usage.coursesLimit}` : "",
            badge: `${courses.filter((c) => c.isPublished).length} دورات منشورة`,
            badgeClass: "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900/60",
            icon: BookOpen,
            href: "/dashboard/courses",
            linkText: "إدارة الكورسات",
            progress: usage && usage.coursesLimit < 999999 ? Math.min(100, (usage.coursesUsed / (usage.coursesLimit || 1)) * 100) : null,
            isMaxed: usage ? usage.coursesUsed >= usage.coursesLimit && usage.coursesLimit < 999999 : false,
            subtext: "المسودات والأرشيف لا يستهلكان أماكن البيع",
          },
        ]
      : []),
    ...(userRole !== "INSTRUCTOR" || userPermissions.includes("manage_payments")
      ? [
          {
            label: "طلبات التحويل المعلقة",
            value: pendingReceiptsCount,
            suffix: "طلب",
            badge: pendingReceiptsCount > 0 ? "بانتظار التأكيد" : "محدث بالكامل",
            badgeClass: pendingReceiptsCount > 0 ? "bg-blue-600 text-white animate-pulse shadow-xs shadow-blue-600/30" : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300",
            icon: Clock,
            href: pendingReceiptsCount > 0 ? "/dashboard/receipts" : undefined,
            linkText: "مراجعة الإيصالات",
            progress: null,
            subtext: pendingReceiptsCount > 0 ? "يوجد تحويلات يدوية تحتاج موافقتك" : "لا توجد طلبات متأخرة أو معلقة",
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

      <TeacherOnboarding tenant={academySubdomain || tenant} role={userRole} frozen={isFrozen} />

      {/* ===== 2. 4 UNIFIED RIWAQ BLUE KPI CARDS ===== */}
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
      <PendingReceiptReview onResolved={fetchData} onCountChange={setPendingReceiptsCount} />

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
    </div>
  );
}
