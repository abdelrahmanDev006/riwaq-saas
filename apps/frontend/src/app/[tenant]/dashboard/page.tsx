"use client";

import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import api from "@/lib/api";
import { resolveStorageUrl } from "@/lib/storage";
import {
  Users,
  Wallet,
  BookOpen,
  Clock,
  ArrowUpRight,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Eye,
  Star,
  Sparkles,
  Plus,
  TrendingUp,
  AlertCircle,
  ExternalLink,
  Layers,
  PlayCircle,
  GraduationCap,
  Check,
  X,
  FileText,
  Phone,
  Mail,
  Receipt,
  ChevronLeft,
  ShieldCheck,
} from "lucide-react";

interface DashboardStats {
  totalStudents: number;
  totalRevenue: number;
}

interface Usage {
  coursesUsed: number;
  coursesLimit: number;
  studentsUsed: number;
  studentsLimit: number;
}

export default function TeacherDashboardPage() {
  const [enrollments, setEnrollments] = useState<any[]>([]);
  const [stats, setStats] = useState({ totalStudents: 0, totalRevenue: 0 } as DashboardStats);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [courses, setCourses] = useState<any[]>([]);
  const [recentStudents, setRecentStudents] = useState<any[]>([]);
  const [recentReviews, setRecentReviews] = useState<any[]>([]);
  const [teacherName, setTeacherName] = useState("");
  const [academySubdomain, setAcademySubdomain] = useState("");
  const [now, setNow] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [modalState, setModalState] = useState<{ title: string; message: string; type: "success" | "error" | "info" } | null>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    setNow(Date.now());
  }, []);

  const fetchData = async () => {
    try {
      const meRes = await api.get("/auth/me");
      const me = meRes.data?.user;
      const role = me?.role;
      if (role !== "TENANT_ADMIN" && role !== "INSTRUCTOR") {
        window.location.href = "/login";
        return;
      }
      setTeacherName(`${me.firstName || ""} ${me.lastName || ""}`.trim());
      if (me.subdomain) setAcademySubdomain(me.subdomain);

      const [enrollRes, statsRes, coursesRes, studentsRes, reviewsRes] = await Promise.all([
        api.get("/payments/pending").catch(() => ({ data: { receipts: [] } })),
        api.get("/tenant/stats").catch(() => ({ data: {} })),
        api.get("/courses?page=1&limit=4").catch(() => ({ data: { courses: [] } })),
        api.get("/students?page=1&limit=5").catch(() => ({ data: { students: [] } })),
        api.get("/courses/reviews").catch(() => ({ data: { reviews: [] } })),
      ]);

      setEnrollments(enrollRes?.data?.receipts || enrollRes?.data?.enrollments || []);
      if (statsRes?.data?.stats) setStats(statsRes.data.stats);
      if (statsRes?.data?.usage) {
        setUsage({
          coursesUsed: statsRes.data.usage.coursesUsed || 0,
          coursesLimit: statsRes.data.usage.coursesLimit || 1,
          studentsUsed: statsRes.data.usage.studentsUsed || 0,
          studentsLimit: statsRes.data.usage.studentsLimit || 999999,
        });
      }
      setCourses(coursesRes?.data?.courses || coursesRes?.data?.items || []);
      setRecentStudents(studentsRes?.data?.students || []);
      setRecentReviews(reviewsRes?.data?.reviews || []);
    } catch (error: any) {
      console.error("Failed to fetch dashboard data", error);
      if (error.response?.status === 401 || error.response?.status === 403) {
        window.location.href = "/login";
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchDataRef = useRef<() => Promise<void>>(fetchData);
  useEffect(() => {
    fetchDataRef.current = fetchData;
  });

  useEffect(() => {
    const onPlanUpdated = () => fetchDataRef.current();
    const onVisible = () => {
      if (document.visibilityState === "visible") fetchDataRef.current();
    };
    window.addEventListener("riwaq:planUpdated", onPlanUpdated);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("riwaq:planUpdated", onPlanUpdated);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const handleApprove = async (id: string) => {
    setProcessingId(id);
    try {
      await api.post(`/payments/${id}/approve`);
      setEnrollments((prev) => prev.filter((e) => e.id !== id));
      const statsRes = await api.get("/tenant/stats");
      if (statsRes.data.stats) setStats(statsRes.data.stats);
      if (statsRes.data?.usage) {
        setUsage({
          coursesUsed: statsRes.data.usage.coursesUsed || 0,
          coursesLimit: statsRes.data.usage.coursesLimit || 1,
          studentsUsed: statsRes.data.usage.studentsUsed || 0,
          studentsLimit: statsRes.data.usage.studentsLimit || 999999,
        });
      }
      window.dispatchEvent(new Event("riwaq:planUpdated"));
      setModalState({
        title: "تم القبول والاعتماد بنجاح",
        message: "تم اعتماد إيصال الدفع فوراً وأصبح المحتوى متاحاً للطالب الآن.",
        type: "success",
      });
    } catch (error: any) {
      console.error("Approval failed", error);
      setModalState({
        title: "حدث خطأ أثناء الاعتماد",
        message: error.response?.data?.error || "تعذر إتمام عملية الاعتماد. يرجى المحاولة مرة أخرى.",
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
      setModalState({
        title: "تم رفض الطلب",
        message: "تم رفض طلب الانضمام والإيصال المرفق وإشعار الطالب.",
        type: "info",
      });
    } catch (error: any) {
      console.error("Rejection failed", error);
      setModalState({
        title: "حدث خطأ",
        message: error.response?.data?.error || "حدث خطأ أثناء عملية الرفض.",
        type: "error",
      });
    } finally {
      setProcessingId(null);
    }
  };

  const getStorageUrl = (key?: string) => {
    return resolveStorageUrl(key) || "";
  };

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return "صباح الخير";
    if (h < 18) return "مساء الخير";
    return "مساء الخير";
  })();

  const timeAgo = (iso?: string, nowTimestamp?: number) => {
    if (!iso || !nowTimestamp) return "";
    const diff = nowTimestamp - new Date(iso).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "الآن";
    if (mins < 60) return `منذ ${mins} د`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `منذ ${hours} س`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `منذ ${days} ي`;
    return `منذ ${Math.floor(days / 30)} شهر`;
  };

  const Modal = () => {
    if (!modalState) return null;
    return createPortal(
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-200">
        <div className="max-w-md w-full p-7 rounded-3xl bg-surface border border-border-ui shadow-2xl relative overflow-hidden text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl flex items-center justify-center shadow-inner">
            {modalState.type === "success" && (
              <div className="w-full h-full rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8" />
              </div>
            )}
            {modalState.type === "error" && (
              <div className="w-full h-full rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 flex items-center justify-center">
                <XCircle className="w-8 h-8" />
              </div>
            )}
            {modalState.type === "info" && (
              <div className="w-full h-full rounded-2xl bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20 flex items-center justify-center">
                <AlertCircle className="w-8 h-8" />
              </div>
            )}
          </div>
          <h3 className="text-xl font-black text-foreground">{modalState.title}</h3>
          <p className="text-sm font-medium text-muted leading-relaxed">{modalState.message}</p>
          <button
            onClick={() => setModalState(null)}
            className="w-full py-3.5 bg-surface-hover hover:bg-border-ui text-foreground font-black rounded-2xl transition-all shadow-sm"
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
      <div className="space-y-8 max-w-7xl mx-auto p-4 md:p-8 animate-pulse font-sans">
        <div className="h-48 bg-surface-hover/70 rounded-3xl border border-border-ui"></div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-36 bg-surface-hover/70 rounded-3xl border border-border-ui"></div>
          ))}
        </div>
        <div className="h-80 bg-surface-hover/70 rounded-3xl border border-border-ui"></div>
      </div>
    );
  }

  const kpiCards = [
    {
      label: "طلبات معلقة للمراجعة",
      value: enrollments.length,
      badge: enrollments.length > 0 ? `${enrollments.length} إيصالات جديدة` : "مكتمل بالكامل",
      badgeColor:
        enrollments.length > 0
          ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30"
          : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
      icon: Clock,
      gradient: "from-amber-500/20 to-amber-600/5 text-amber-600 dark:text-amber-400 border-amber-500/30 shadow-amber-500/10",
      href: "#pending",
      linkText: enrollments.length > 0 ? "مراجعة واعتماد الطلبات" : "عرض السجل",
      progress: null,
    },
    {
      label: "الإيرادات المحققة",
      value: `${stats.totalRevenue.toLocaleString()}`,
      suffix: "ج.م",
      badge: "دفع مباشر 100%",
      badgeColor: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
      icon: Wallet,
      gradient: "from-emerald-500/20 to-emerald-600/5 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 shadow-emerald-500/10",
      href: "/dashboard/subscription",
      linkText: "تفاصيل الباقة والمبيعات",
      progress: null,
    },
    {
      label: "إجمالي الطلاب المسجلين",
      value: stats.totalStudents,
      badge: usage && usage.studentsLimit < 999999 ? `السعة: ${usage.studentsLimit}` : "غير محدود",
      badgeColor: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30",
      icon: Users,
      gradient: "from-indigo-500/20 to-indigo-600/5 text-indigo-600 dark:text-indigo-400 border-indigo-500/30 shadow-indigo-500/10",
      href: "/dashboard/students",
      linkText: "إدارة شؤون الطلاب",
      progress: usage && usage.studentsLimit < 999999 ? Math.min(100, (usage.studentsUsed / usage.studentsLimit) * 100) : null,
      isMaxed: usage ? usage.studentsUsed >= usage.studentsLimit && usage.studentsLimit < 999999 : false,
    },
    {
      label: "المحاضرات والكورسات",
      value: usage ? usage.coursesUsed : courses.length,
      badge: usage && usage.coursesLimit < 999999 ? `متاح ${usage.coursesLimit - usage.coursesUsed} إضافي` : "نشطة",
      badgeColor: "bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30",
      icon: BookOpen,
      gradient: "from-purple-500/20 to-purple-600/5 text-purple-600 dark:text-purple-400 border-purple-500/30 shadow-purple-500/10",
      href: "/dashboard/courses",
      linkText: "إدارة وبناء المحتوى",
      progress: usage && usage.coursesLimit < 999999 ? Math.min(100, (usage.coursesUsed / (usage.coursesLimit || 1)) * 100) : null,
      isMaxed: usage ? usage.coursesUsed >= usage.coursesLimit && usage.coursesLimit < 999999 : false,
    },
  ];

  return (
    <div className="space-y-8 max-w-7xl mx-auto p-4 md:p-8 font-sans selection:bg-primary-500/20">
      {/* ===== COMMAND CENTER HERO HEADER ===== */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-surface via-surface to-surface-hover/80 border border-border-ui shadow-xl p-6 md:p-8 backdrop-blur-xl">
        <div className="absolute top-0 right-0 w-96 h-96 bg-primary-500/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20"></div>
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none -ml-20 -mb-20"></div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary-500/10 border border-primary-500/20 text-xs font-black text-primary-700 dark:text-primary-300 shadow-xs">
              <span className="w-2 h-2 rounded-full bg-primary-500 animate-ping"></span>
              <span>لوحة القيادة المتقدمة • أكاديميتك الذكية</span>
            </div>

            <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-foreground tracking-tight">
              {greeting}، <span className="bg-gradient-to-r from-primary-600 via-indigo-600 to-primary-500 bg-clip-text text-transparent">{teacherName || "المحاضر"}</span> 👋
            </h1>

            <p className="text-sm font-medium text-muted max-w-2xl leading-relaxed">
              تابع تحصيلاتك المالية، اعتمد اشتراكات الطلاب فوراً، وأدر محاضراتك بأعلى معايير الحماية الرقمية.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/dashboard/courses"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-primary-600 hover:bg-primary-700 active:scale-95 text-white text-sm font-black shadow-lg shadow-primary-600/25 transition-all"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>إضافة كورس / محاضرة</span>
            </Link>

            <Link
              href="/dashboard/analytics"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-surface border border-border-ui hover:bg-surface-hover hover:border-primary-400 text-foreground text-sm font-bold shadow-xs transition-all"
            >
              <TrendingUp className="w-4 h-4 text-primary-600" />
              <span>التقارير والإحصائيات</span>
            </Link>

            {academySubdomain && (
              <a
                href={`https://${academySubdomain}.riwaq-academy.org`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-surface border border-border-ui hover:bg-surface-hover text-muted hover:text-foreground text-sm font-bold transition-all"
                title="عرض واجهة المتجر للطلاب"
              >
                <ExternalLink className="w-4 h-4 text-indigo-500" />
                <span className="hidden sm:inline">زيارة الأكاديمية</span>
              </a>
            )}
          </div>
        </div>
      </div>

      {/* ===== 4 REFINED KPI STATS CARDS ===== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 relative z-10">
        {kpiCards.map((card, i) => {
          const IconComp = card.icon;
          return (
            <div
              key={i}
              className="group relative rounded-3xl p-6 bg-surface/90 border border-border-ui hover:border-primary-500/40 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between overflow-hidden"
            >
              <div className="space-y-4">
                {/* Header: Label & Icon */}
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-black text-muted tracking-tight">{card.label}</span>
                  <div
                    className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${card.gradient} border flex items-center justify-center shadow-inner group-hover:scale-110 transition-transform duration-300`}
                  >
                    <IconComp className="w-6 h-6 stroke-[2.2]" />
                  </div>
                </div>

                {/* Big Metric Value */}
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl md:text-4xl font-black text-foreground tracking-tight font-sans">
                    {card.value}
                  </span>
                  {card.suffix && <span className="text-sm font-bold text-muted">{card.suffix}</span>}
                </div>

                {/* Status Pill Badge */}
                <div className="flex items-center gap-2">
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black border ${card.badgeColor}`}>
                    {card.label.includes("معلقة") && enrollments.length > 0 && (
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                    )}
                    {card.badge}
                  </span>
                </div>

                {/* Capacity Progress Bar if applicable */}
                {card.progress !== null && (
                  <div className="space-y-1.5 pt-1">
                    <div className="w-full bg-border-ui/60 rounded-full h-2 overflow-hidden p-0.5">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          card.isMaxed ? "bg-rose-500" : "bg-gradient-to-r from-primary-500 to-indigo-500"
                        }`}
                        style={{ width: `${Math.max(4, card.progress)}%` }}
                      ></div>
                    </div>
                  </div>
                )}
              </div>

              {/* Bottom Quick Action Link */}
              {card.href && (
                <div className="pt-4 mt-3 border-t border-border-ui/50 flex items-center justify-between">
                  <Link
                    href={card.href}
                    className="inline-flex items-center gap-1.5 text-xs font-black text-primary-600 dark:text-primary-400 group-hover:underline"
                  >
                    <span>{card.linkText}</span>
                    <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-1 transition-transform" />
                  </Link>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* ===== RECENT STUDENTS & RECENT REVIEWS SPLIT GRID ===== */}
      {(recentStudents.length > 0 || recentReviews.length > 0) && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 relative z-10">
          {/* Card: Recent Students */}
          {recentStudents.length > 0 && (
            <div className="rounded-3xl p-6 bg-surface/90 border border-border-ui shadow-sm hover:shadow-md transition-all space-y-4">
              <div className="flex items-center justify-between border-b border-border-ui/60 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 flex items-center justify-center">
                    <GraduationCap className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-black text-foreground">أحدث الطلاب المنضمين</h2>
                    <p className="text-xs text-muted font-medium">سجل بآخر الطلاب المشتركين في دوراتك</p>
                  </div>
                </div>
                <Link
                  href="/dashboard/students"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-surface-hover hover:bg-border-ui text-xs font-black text-foreground transition-all"
                >
                  <span>عرض الكل</span>
                  <ChevronLeft className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="space-y-2.5">
                {recentStudents.slice(0, 5).map((student: any) => (
                  <Link
                    key={student.id}
                    href="/dashboard/students"
                    className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-surface-hover/50 hover:bg-surface-hover border border-border-ui/50 hover:border-primary-500/30 transition-all group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-primary-600 to-indigo-600 text-white flex items-center justify-center font-black text-sm shrink-0 shadow-sm">
                        {(student.firstName || "ط")[0]}
                      </div>
                      <div className="min-w-0">
                        <p className="font-black text-foreground text-sm truncate group-hover:text-primary-600 transition-colors">
                          {student.firstName} {student.lastName}
                        </p>
                        <p className="text-xs font-medium text-muted truncate" dir="ltr">
                          {student.email}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] font-bold text-muted bg-surface px-2.5 py-1 rounded-full border border-border-ui">
                        {timeAgo(student.createdAt, now)}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Card: Recent Reviews */}
          {recentReviews.length > 0 && (
            <div className="rounded-3xl p-6 bg-surface/90 border border-border-ui shadow-sm hover:shadow-md transition-all space-y-4">
              <div className="flex items-center justify-between border-b border-border-ui/60 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center justify-center">
                    <Star className="w-5 h-5 fill-amber-500 text-amber-500" />
                  </div>
                  <div>
                    <h2 className="text-base font-black text-foreground">تقييمات وآراء الطلاب</h2>
                    <p className="text-xs text-muted font-medium">معدلات الرضا والتعليقات على الكورسات</p>
                  </div>
                </div>
                <Link
                  href="/dashboard/analytics"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-surface-hover hover:bg-border-ui text-xs font-black text-foreground transition-all"
                >
                  <span>التحليلات</span>
                  <ChevronLeft className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="space-y-2.5">
                {recentReviews.slice(0, 5).map((rev: any) => (
                  <div
                    key={rev.id}
                    className="p-3.5 rounded-2xl bg-surface-hover/50 border border-border-ui/50 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-black text-foreground text-sm truncate">
                          {rev.studentName || (rev.student ? `${rev.student.firstName} ${rev.student.lastName}` : "طالب")}
                        </p>
                        <p className="text-xs font-bold text-muted truncate">{rev.course?.title || "دورة تعليمية"}</p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0 bg-amber-500/10 px-2 py-1 rounded-xl border border-amber-500/20">
                        <span className="text-xs font-black text-amber-600 dark:text-amber-400">{rev.rating}.0</span>
                        <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                      </div>
                    </div>

                    {rev.comment && (
                      <p className="text-xs font-medium text-muted bg-surface p-2.5 rounded-xl border border-border-ui/60 leading-relaxed italic">
                        «{rev.comment.length > 120 ? rev.comment.slice(0, 120) + "..." : rev.comment}»
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===== RECENT COURSES SHOWCASE ===== */}
      {courses.length > 0 && (
        <div className="space-y-5 relative z-10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 flex items-center justify-center">
                <BookOpen className="w-4 h-4" />
              </div>
              <h2 className="text-xl font-black text-foreground">المحاضرات والكورسات النشطة</h2>
            </div>

            <Link
              href="/dashboard/courses"
              className="inline-flex items-center gap-1.5 text-xs font-black text-primary-600 dark:text-primary-400 hover:underline"
            >
              <span>إدارة كافة الكورسات ({courses.length})</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
            {courses.map((course) => {
              const lessonsCount = (course.modules || []).reduce(
                (acc: number, m: any) => acc + (m.lessons?.length || m._count?.lessons || 0),
                0
              );
              return (
                <Link
                  key={course.id}
                  href={`/dashboard/courses/${course.id}`}
                  className="group rounded-3xl p-5 bg-surface/90 border border-border-ui hover:border-primary-500/50 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 text-[11px] font-black px-2.5 py-1 rounded-full border ${
                          course.isPublished
                            ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20"
                            : "bg-surface-hover text-muted border-border-ui"
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            course.isPublished ? "bg-emerald-500 animate-pulse" : "bg-muted"
                          }`}
                        ></span>
                        {course.isPublished ? "منشور نشط" : "مسودة مؤقتة"}
                      </span>

                      <span className="text-xs font-black text-foreground bg-surface-hover px-2.5 py-1 rounded-xl border border-border-ui/60">
                        {course.price ? `${course.price} ج.م` : "مجانية"}
                      </span>
                    </div>

                    <h3 className="font-black text-foreground text-base leading-snug group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors line-clamp-2">
                      {course.title}
                    </h3>

                    <p className="text-xs font-medium text-muted line-clamp-2 leading-relaxed">
                      {course.description || "لا يوجد وصف مدخل لهذه الدورة حتى الآن..."}
                    </p>
                  </div>

                  <div className="pt-4 mt-3 border-t border-border-ui/50 flex items-center justify-between text-xs font-bold text-muted">
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1">
                        <Layers className="w-3.5 h-3.5 text-primary-500" />
                        <span>{course.modules?.length || 0} وحدات</span>
                      </span>
                      <span className="flex items-center gap-1">
                        <PlayCircle className="w-3.5 h-3.5 text-indigo-500" />
                        <span>{lessonsCount} دروس</span>
                      </span>
                    </div>

                    <span className="text-primary-600 dark:text-primary-400 group-hover:translate-x-[-4px] transition-transform">
                      ←
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* ===== PENDING JOIN REQUESTS / APPROVAL INBOX ===== */}
      <div id="pending" className="space-y-6 relative z-10 scroll-mt-6">
        <div className="rounded-3xl bg-surface/90 border border-border-ui shadow-xl p-6 md:p-8 relative overflow-hidden backdrop-blur-xl">
          <div className="absolute top-0 right-0 w-80 h-80 bg-amber-500/5 rounded-full blur-3xl pointer-events-none"></div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 border-b border-border-ui/60 pb-6 relative z-10">
            <div className="space-y-1">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center justify-center shadow-xs">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-xl font-black text-foreground">طلبات الانضمام وتأكيد التحويل</h2>
                  <p className="text-xs font-medium text-muted">
                    راجع إيصالات الدفع واعتمد انضمام الطلاب للدورات والمحاضرات بنقرة واحدة
                  </p>
                </div>
              </div>
            </div>

            {enrollments.length > 0 && (
              <span className="inline-flex items-center gap-2 bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-xs px-4 py-2 rounded-full font-black shadow-xs animate-pulse">
                <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                <span>{enrollments.length} طلب بانتظار قرارك</span>
              </span>
            )}
          </div>

          {enrollments.length === 0 ? (
            <div className="text-center py-14 px-4 bg-surface-hover/40 rounded-3xl border border-dashed border-border-ui relative z-10 space-y-4">
              <div className="w-16 h-16 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 rounded-full flex items-center justify-center mx-auto shadow-sm">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <p className="text-foreground font-black text-lg">صندوق الوارد نظيف ومكتمل!</p>
                <p className="text-muted font-medium text-xs">لا توجد طلبات انضمام أو إيصالات معلقة حالياً.</p>
              </div>
              <Link
                href="/dashboard/courses"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-primary-600 hover:bg-primary-700 text-white font-black text-xs shadow-md transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة محتوى تعليمي جديد</span>
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto relative z-10 rounded-2xl border border-border-ui/80">
              <table className="w-full text-start border-collapse">
                <thead>
                  <tr className="bg-surface-hover/80 border-b border-border-ui text-muted text-xs font-black uppercase tracking-wider">
                    <th className="py-4 px-4 text-start whitespace-nowrap">بيانات الطالب</th>
                    <th className="py-4 px-4 text-start whitespace-nowrap">الدورة / المحاضرة</th>
                    <th className="py-4 px-4 text-start whitespace-nowrap">قيمة التحويل وطريقة الدفع</th>
                    <th className="py-4 px-4 text-center whitespace-nowrap">صورة الإيصال</th>
                    <th className="py-4 px-4 text-end whitespace-nowrap">الإجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-ui/60 bg-surface">
                  {enrollments.map((req: any) => {
                    const receiptUrl = getStorageUrl(req.receiptImageUrl || req.receiptUrl);
                    return (
                      <tr key={req.id} className="hover:bg-surface-hover/60 transition-colors">
                        {/* Student Details */}
                        <td className="py-4 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-primary-600 to-indigo-600 text-white font-black text-sm flex items-center justify-center shrink-0 shadow-sm">
                              {req.student?.firstName ? req.student.firstName[0] : "ط"}
                            </div>
                            <div className="space-y-0.5">
                              <span className="font-black text-foreground text-sm block">
                                {req.student ? `${req.student.firstName} ${req.student.lastName}` : "طالب غير معروف"}
                              </span>
                              <span className="text-xs font-medium text-muted block" dir="ltr">
                                {req.student?.email || "—"}
                              </span>
                              {req.student?.phone && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-primary-600 dark:text-primary-400 bg-primary-50 dark:bg-primary-500/10 px-2 py-0.5 rounded-md" dir="ltr">
                                  <Phone className="w-3 h-3" />
                                  {req.student.phone}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Course Name */}
                        <td className="py-4 px-4">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-surface-hover border border-border-ui rounded-xl text-xs font-bold text-foreground">
                            <BookOpen className="w-3.5 h-3.5 text-primary-500" />
                            {req.course?.title || "دورة تعليمية"}
                          </span>
                        </td>

                        {/* Payment Method & Amount */}
                        <td className="py-4 px-4 whitespace-nowrap">
                          <div className="space-y-1.5">
                            <div className="flex items-baseline gap-1">
                              <span className="font-black text-emerald-600 dark:text-emerald-400 text-base">
                                {req.amount}
                              </span>
                              <span className="text-xs font-bold text-muted">ج.م</span>
                            </div>

                            <span
                              className={`inline-block text-[11px] font-black px-2.5 py-0.5 rounded-lg border shadow-xs ${
                                req.paymentMethod === "INSTAPAY"
                                  ? "bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/20"
                                  : req.paymentMethod === "BANK_TRANSFER"
                                  ? "bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20"
                                  : "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20"
                              }`}
                            >
                              {req.paymentMethod === "INSTAPAY"
                                ? "إنستا باي"
                                : req.paymentMethod === "BANK_TRANSFER"
                                ? "تحويل بنكي"
                                : "فودافون كاش"}
                            </span>

                            {req.senderPhone && (
                              <p className="text-[11px] font-mono text-muted" dir="ltr">
                                المرسل: {req.senderPhone}
                              </p>
                            )}

                            {req.coupon && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-black text-amber-600 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-md">
                                كوبون: {req.coupon.code} (-{req.coupon.discountValue}
                                {req.coupon.discountType === "PERCENTAGE" ? "%" : "ج.م"})
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Receipt Preview Button */}
                        <td className="py-4 px-4 text-center whitespace-nowrap">
                          {receiptUrl ? (
                            <button
                              onClick={() => setSelectedImage(receiptUrl)}
                              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary-500/10 text-primary-700 dark:text-primary-300 hover:bg-primary-500/20 border border-primary-500/20 text-xs font-bold transition-all shadow-xs"
                            >
                              <Eye className="w-4 h-4" />
                              <span>معاينة الإيصال</span>
                            </button>
                          ) : (
                            <span className="text-xs font-bold text-muted bg-surface-hover px-2.5 py-1 rounded-xl border border-border-ui">
                              لا يوجد مرفق
                            </span>
                          )}
                        </td>

                        {/* Approve / Reject Actions */}
                        <td className="py-4 px-4 text-end whitespace-nowrap">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => handleApprove(req.id)}
                              disabled={processingId === req.id}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs font-black shadow-sm transition-all disabled:opacity-50"
                              title="اعتماد وتفعيل الطالب فوراً"
                            >
                              <Check className="w-4 h-4 stroke-[3]" />
                              <span>قبول</span>
                            </button>

                            <button
                              onClick={() => handleReject(req.id)}
                              disabled={processingId === req.id}
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/20 text-xs font-black transition-all disabled:opacity-50"
                              title="رفض الطلب"
                            >
                              <X className="w-4 h-4 stroke-[3]" />
                              <span>رفض</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Global Status Modal */}
      <Modal />

      {/* High-Fidelity Receipt Image Preview Modal */}
      {selectedImage && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200"
          onClick={() => setSelectedImage(null)}
        >
          <div
            className="relative max-w-4xl w-full bg-surface border border-border-ui rounded-3xl p-5 overflow-hidden shadow-2xl flex flex-col max-h-[90vh] text-foreground animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center px-2 pb-4 border-b border-border-ui shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-primary-500/10 text-primary-600 dark:text-primary-400 border border-primary-500/20 flex items-center justify-center">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-foreground">معاينة إيصال التحويل</h3>
                  <p className="text-xs text-muted font-medium">تأكد من مطابقة رقم العملية والمبلغ قبل اتخاذ القرار</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={selectedImage}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-black rounded-xl bg-surface border border-border-ui hover:bg-surface-hover transition-colors text-foreground shadow-xs"
                  title="فتح في نافذة جديدة"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">نافذة جديدة</span>
                </a>

                <button
                  onClick={() => setSelectedImage(null)}
                  className="w-9 h-9 flex items-center justify-center text-muted hover:text-foreground hover:bg-surface-hover rounded-xl transition-colors border border-border-ui"
                  aria-label="إغلاق"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto flex items-center justify-center rounded-2xl bg-background/50 border border-border-ui mt-4 p-4 min-h-[350px]">
              {selectedImage.toLowerCase().endsWith(".pdf") ? (
                <iframe
                  src={selectedImage}
                  className="w-full h-[65vh] rounded-xl border border-border-ui"
                  title="Receipt PDF"
                />
              ) : (
                <img
                  src={selectedImage}
                  alt="Receipt Preview"
                  className="max-w-full h-auto max-h-[70vh] object-contain rounded-xl shadow-lg border border-border-ui"
                />
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}