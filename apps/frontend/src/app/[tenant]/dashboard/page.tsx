"use client";

import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import api from "@/lib/api";
import { resolveStorageUrl } from "@/lib/storage";
import { getTenantUrl } from "@/lib/tenantUrl";
import {
  Users,
  Wallet,
  BookOpen,
  Clock,
  CheckCircle2,
  XCircle,
  Eye,
  Star,
  Plus,
  TrendingUp,
  AlertCircle,
  ExternalLink,
  GraduationCap,
  Check,
  X,
  Receipt,
  ChevronLeft,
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
  const [userRole, setUserRole] = useState("");
  const [userPermissions, setUserPermissions] = useState<string[]>([]);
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
      setUserRole(role || "");
      setUserPermissions(me?.permissions || []);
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
        title: "تم القبول والاعتماد",
        message: "تم اعتماد إيصال الدفع بنجاح وتفعيل الكورس للطالب فوراً.",
        type: "success",
      });
    } catch (error: any) {
      console.error("Approval failed", error);
      setModalState({
        title: "حدث خطأ أثناء الاعتماد",
        message: error.response?.data?.error || "تعذر إتمام عملية الاعتماد.",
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
        message: "تم رفض طلب الانضمام والإيصال المرفق.",
        type: "info",
      });
    } catch (error: any) {
      console.error("Rejection failed", error);
      setModalState({
        title: "حدث خطأ",
        message: error.response?.data?.error || "تعذر رفض الطلب.",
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
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
        <div className="max-w-sm w-full p-6 rounded-2xl bg-surface border border-border-ui shadow-xl text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-xl flex items-center justify-center">
            {modalState.type === "success" && (
              <div className="w-full h-full rounded-xl bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
            )}
            {modalState.type === "error" && (
              <div className="w-full h-full rounded-xl bg-rose-500/10 text-rose-600 border border-rose-500/20 flex items-center justify-center">
                <XCircle className="w-6 h-6" />
              </div>
            )}
            {modalState.type === "info" && (
              <div className="w-full h-full rounded-xl bg-sky-500/10 text-sky-600 border border-sky-500/20 flex items-center justify-center">
                <AlertCircle className="w-6 h-6" />
              </div>
            )}
          </div>
          <h3 className="text-lg font-black text-foreground">{modalState.title}</h3>
          <p className="text-xs font-medium text-muted leading-relaxed">{modalState.message}</p>
          <button
            onClick={() => setModalState(null)}
            className="w-full py-2.5 bg-surface-hover hover:bg-border-ui text-foreground font-black text-xs rounded-xl transition-all"
          >
            إغلاق
          </button>
        </div>
      </div>,
      document.body
    );
  };

  if (loading) {
    return (
      <div className="space-y-6 w-full animate-pulse font-sans">
        <div className="h-16 bg-surface-hover/70 rounded-2xl border border-border-ui"></div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-28 bg-surface-hover/70 rounded-2xl border border-border-ui"></div>
          ))}
        </div>
        <div className="h-64 bg-surface-hover/70 rounded-2xl border border-border-ui"></div>
      </div>
    );
  }

  const kpiCards = [
    ...(userRole !== "INSTRUCTOR" || userPermissions.includes("manage_payments")
      ? [
          {
            label: "طلبات الانضمام المعلقة",
            value: enrollments.length,
            suffix: "",
            badge: enrollments.length > 0 ? `${enrollments.length} بانتظار الاعتماد` : "مكتمل",
            badgeClass:
              enrollments.length > 0
                ? "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20"
                : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20",
            icon: Clock,
            iconBg: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20",
            href: enrollments.length > 0 ? "#pending" : undefined,
            linkText: "مراجعة الإيصالات",
            progress: null,
          },
        ]
      : []),
    ...(userRole !== "INSTRUCTOR"
      ? [
          {
            label: "الإيرادات المحققة",
            value: stats.totalRevenue.toLocaleString(),
            suffix: "ج.م",
            badge: "دفع مباشر 100%",
            badgeClass: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20",
            icon: Wallet,
            iconBg: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20",
            href: "/dashboard/subscription",
            linkText: "تفاصيل الباقة",
            progress: null,
          },
        ]
      : []),
    ...(userRole !== "INSTRUCTOR" || userPermissions.includes("view_students")
      ? [
          {
            label: "إجمالي الطلاب",
            value: stats.totalStudents,
            suffix: usage && usage.studentsLimit < 999999 ? `/${usage.studentsLimit}` : "",
            badge: usage && usage.studentsLimit < 999999 ? `مستخدم ${usage.studentsUsed}` : "غير محدود",
            badgeClass: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/20",
            icon: Users,
            iconBg: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20",
            href: "/dashboard/students",
            linkText: "إدارة الطلاب",
            progress: usage && usage.studentsLimit < 999999 ? Math.min(100, (usage.studentsUsed / usage.studentsLimit) * 100) : null,
            isMaxed: usage ? usage.studentsUsed >= usage.studentsLimit && usage.studentsLimit < 999999 : false,
          },
        ]
      : []),
    ...(userRole !== "INSTRUCTOR" || userPermissions.includes("manage_courses")
      ? [
          {
            label: "المحاضرات والكورسات",
            value: usage ? usage.coursesUsed : courses.length,
            suffix: usage && usage.coursesLimit < 999999 ? `/${usage.coursesLimit}` : "",
            badge: usage && usage.coursesLimit < 999999 ? `متبقي ${Math.max(0, usage.coursesLimit - usage.coursesUsed)}` : "نشطة",
            badgeClass: "bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/20",
            icon: BookOpen,
            iconBg: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20",
            href: "/dashboard/courses",
            linkText: "إدارة الكورسات",
            progress: usage && usage.coursesLimit < 999999 ? Math.min(100, (usage.coursesUsed / (usage.coursesLimit || 1)) * 100) : null,
            isMaxed: usage ? usage.coursesUsed >= usage.coursesLimit && usage.coursesLimit < 999999 : false,
          },
        ]
      : []),
  ];

  return (
    <div className="w-full space-y-6 font-sans">
      {/* ===== 1. COMPACT PAGE HEADER ===== */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-surface border border-border-ui shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-foreground tracking-tight">
              {greeting}، {teacherName || "المعلم"}
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-[11px] font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              الأكاديمية متصلة
            </span>
          </div>
          <p className="text-xs text-muted font-medium">
            لوحة الإدارة — ملخص التحصيلات، طلبات الانضمام، وإدارة المحاضرات
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          {(userRole !== "INSTRUCTOR" || userPermissions.includes("manage_courses")) && (
            <Link
              href="/dashboard/courses"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-600 hover:bg-primary-700 active:scale-95 text-white text-xs font-black shadow-xs transition-all"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>إضافة كورس</span>
            </Link>
          )}

          <Link
            href="/dashboard/analytics"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-hover hover:bg-border-ui text-foreground text-xs font-bold transition-all border border-border-ui"
          >
            <TrendingUp className="w-3.5 h-3.5 text-primary-600" />
            <span>التقارير</span>
          </Link>

          {academySubdomain && (
            <a
              href={getTenantUrl(academySubdomain)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-hover hover:bg-border-ui text-muted hover:text-foreground text-xs font-bold transition-all border border-border-ui"
              title="زيارة صفحة المتجر للطلاب"
            >
              <ExternalLink className="w-3.5 h-3.5 text-indigo-500" />
              <span className="hidden sm:inline">زيارة الأكاديمية</span>
            </a>
          )}
        </div>
      </div>

      {/* ===== 2. PENDING REQUESTS ALERT BANNER (IF ANY) ===== */}
      {enrollments.length > 0 && (
        <div id="pending" className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 animate-in fade-in">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-black">
                لديك ({enrollments.length}) إيصالات وتحويلات معلقة تحتاج لمراجعتك واعتمادها
              </p>
              <p className="text-xs text-amber-700/80 dark:text-amber-300/80 font-medium">
                راجع الإيصالات بالأسفل واعتمد تفعيل الدورات للطلاب مباشرة.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ===== 3. COMPACT 4 KPI STATS CARDS ===== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((card, i) => {
          const IconComp = card.icon;
          return (
            <div
              key={i}
              className="p-4 sm:p-5 rounded-2xl bg-surface border border-border-ui shadow-2xs hover:border-primary-500/30 hover:shadow-sm transition-all space-y-3"
            >
              {/* Top Row: Icon, Label & Badge */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className={`w-8 h-8 rounded-xl ${card.iconBg} flex items-center justify-center shrink-0`}>
                    <IconComp className="w-4 h-4 stroke-[2.5]" />
                  </div>
                  <span className="text-xs font-bold text-muted">{card.label}</span>
                </div>

                <span className={`text-[10px] font-black px-2 py-0.5 rounded-md border shrink-0 ${card.badgeClass}`}>
                  {card.badge}
                </span>
              </div>

              {/* Middle Row: Value & Link */}
              <div className="flex items-baseline justify-between gap-2 pt-0.5">
                <div className="flex items-baseline gap-1">
                  <span className="text-2xl sm:text-3xl font-black text-foreground tracking-tight">
                    {card.value}
                  </span>
                  {card.suffix && <span className="text-xs font-bold text-muted">{card.suffix}</span>}
                </div>

                {card.href && (
                  <Link
                    href={card.href}
                    className="inline-flex items-center gap-0.5 text-xs font-bold text-primary-600 dark:text-primary-400 hover:underline shrink-0"
                  >
                    <span>{card.linkText}</span>
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </Link>
                )}
              </div>

              {/* Progress bar if applicable */}
              {card.progress !== null && (
                <div className="w-full bg-border-ui/50 rounded-full h-1.5 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      card.isMaxed ? "bg-rose-500" : "bg-primary-600"
                    }`}
                    style={{ width: `${Math.max(4, card.progress)}%` }}
                  ></div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* ===== 4. PENDING ENROLLMENTS TABLE (IF ANY) ===== */}
      {(userRole !== "INSTRUCTOR" || userPermissions.includes("manage_payments")) && enrollments.length > 0 && (
        <div className="p-5 sm:p-6 rounded-3xl bg-surface border border-border-ui shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border-ui/60 pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center border border-amber-500/20">
                <Receipt className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-black text-foreground">طلبات الانضمام وتفعيل الإيصالات</h2>
                  <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20">
                    {enrollments.length} معلق
                  </span>
                </div>
                <p className="text-xs text-muted font-medium mt-0.5">تحقق من بيانات الإيصال والمبلغ قبل قبول الطالب وتفعيل الكورس.</p>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-border-ui/80">
            <table className="w-full text-start border-collapse text-xs">
              <thead>
                <tr className="bg-surface-hover/80 border-b border-border-ui text-muted font-black text-[11px]">
                  <th className="py-3.5 px-4 text-start whitespace-nowrap">الطالب</th>
                  <th className="py-3.5 px-4 text-start whitespace-nowrap">الدورة</th>
                  <th className="py-3.5 px-4 text-start whitespace-nowrap">المبلغ وطريقة التحويل</th>
                  <th className="py-3.5 px-4 text-center whitespace-nowrap">الإيصال المرفق</th>
                  <th className="py-3.5 px-4 text-end whitespace-nowrap">الإجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-ui/60">
                {enrollments.map((req: any) => {
                  const receiptUrl = getStorageUrl(req.receiptImageUrl || req.receiptUrl);
                  return (
                    <tr key={req.id} className="hover:bg-surface-hover/50 transition-colors">
                      {/* Student info */}
                      <td className="py-4 px-4 align-middle whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-primary-500/10 text-primary-600 dark:text-primary-400 font-black text-xs flex items-center justify-center shrink-0 border border-primary-500/20 shadow-xs">
                            {req.student?.firstName ? req.student.firstName[0] : "ط"}
                          </div>
                          <div className="space-y-0.5">
                            <p className="font-black text-foreground text-xs">
                              {req.student ? `${req.student.firstName} ${req.student.lastName}` : "طالب"}
                            </p>
                            <p className="text-[11px] text-muted font-mono" dir="ltr">
                              {req.student?.email || "—"}
                            </p>
                            {req.student?.phone && (
                              <p className="text-[11px] text-primary-600 dark:text-primary-400 font-bold font-mono" dir="ltr">
                                {req.student.phone}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Course */}
                      <td className="py-4 px-4 align-middle whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-surface-hover rounded-xl border border-border-ui">
                          <BookOpen className="w-3.5 h-3.5 text-primary-500 shrink-0" />
                          <span className="font-bold text-foreground text-xs">{req.course?.title || "دورة"}</span>
                        </div>
                      </td>

                      {/* Amount & Method */}
                      <td className="py-4 px-4 align-middle whitespace-nowrap">
                        <div className="space-y-1.5">
                          <div className="flex items-baseline gap-1">
                            <span className="font-black text-emerald-600 dark:text-emerald-400 text-base">{req.amount}</span>
                            <span className="text-[11px] font-bold text-muted">ج.م</span>
                          </div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`text-[10px] font-black px-2 py-0.5 rounded-md border ${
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
                              <span className="text-[10px] font-bold text-muted bg-surface px-1.5 py-0.5 rounded border border-border-ui font-mono" dir="ltr">
                                {req.senderPhone}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Receipt Preview */}
                      <td className="py-4 px-4 align-middle text-center whitespace-nowrap">
                        {receiptUrl ? (
                          <button
                            onClick={() => setSelectedImage(receiptUrl)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary-500/10 text-primary-700 dark:text-primary-300 hover:bg-primary-500/20 border border-primary-500/20 text-xs font-bold transition-all shadow-xs"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>معاينة الإيصال</span>
                          </button>
                        ) : (
                          <span className="text-muted text-[11px] font-medium">بدون إيصال مرفق</span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-4 px-4 align-middle text-end whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleApprove(req.id)}
                            disabled={processingId === req.id}
                            className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center gap-1.5 transition-all shadow-sm shadow-emerald-600/20 disabled:opacity-50"
                            title="قبول"
                          >
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                            <span>قبول</span>
                          </button>
                          <button
                            onClick={() => handleReject(req.id)}
                            disabled={processingId === req.id}
                            className="px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/20 font-black text-xs flex items-center gap-1.5 transition-all disabled:opacity-50"
                            title="رفض"
                          >
                            <X className="w-3.5 h-3.5 stroke-[3]" />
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
        </div>
      )}

      {/* ===== 5. RECENT STUDENTS & RECENT REVIEWS (COMPACT SPLIT) ===== */}
      {((userRole !== "INSTRUCTOR" || userPermissions.includes("view_students")) || (userRole !== "INSTRUCTOR" || userPermissions.includes("manage_courses"))) && (
        <div className={`grid grid-cols-1 ${(userRole !== "INSTRUCTOR" || userPermissions.includes("view_students")) && (userRole !== "INSTRUCTOR" || userPermissions.includes("manage_courses")) ? "lg:grid-cols-2" : ""} gap-4`}>
          {/* Recent Students Card */}
          {(userRole !== "INSTRUCTOR" || userPermissions.includes("view_students")) && (
            <div className="p-4 sm:p-5 rounded-2xl bg-surface border border-border-ui shadow-2xs space-y-3">
              <div className="flex items-center justify-between border-b border-border-ui/60 pb-3">
                <div className="flex items-center gap-2">
                  <GraduationCap className="w-4 h-4 text-indigo-600" />
                  <h2 className="text-sm font-black text-foreground">أحدث الطلاب المنضمين</h2>
                </div>
                <Link
                  href="/dashboard/students"
                  className="text-xs font-bold text-primary-600 dark:text-primary-400 hover:underline flex items-center gap-0.5"
                >
                  <span>عرض الكل</span>
                  <ChevronLeft className="w-3.5 h-3.5" />
                </Link>
              </div>

              {recentStudents.length === 0 ? (
                <p className="text-xs text-muted py-4 text-center">لا يوجد طلاب مسجلون بعد.</p>
              ) : (
                <div className="space-y-2">
                  {recentStudents.slice(0, 5).map((student: any) => (
                    <div
                      key={student.id}
                      className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-surface-hover/50 border border-border-ui/50 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-7 h-7 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-bold text-xs flex items-center justify-center shrink-0 border border-indigo-500/20">
                          {(student.firstName || "ط")[0]}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-foreground truncate">{student.firstName} {student.lastName}</p>
                          <p className="text-[11px] text-muted truncate" dir="ltr">{student.email}</p>
                        </div>
                      </div>

                      <span className="text-[10px] text-muted bg-surface px-2 py-0.5 rounded-md border border-border-ui shrink-0">
                        {timeAgo(student.createdAt, now)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Recent Reviews Card */}
          {(userRole !== "INSTRUCTOR" || userPermissions.includes("manage_courses")) && (
            <div className="p-4 sm:p-5 rounded-2xl bg-surface border border-border-ui shadow-2xs space-y-3">
              <div className="flex items-center justify-between border-b border-border-ui/60 pb-3">
                <div className="flex items-center gap-2">
                  <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                  <h2 className="text-sm font-black text-foreground">تقييمات وآراء الطلاب</h2>
                </div>
                <Link
                  href="/dashboard/analytics"
                  className="text-xs font-bold text-primary-600 dark:text-primary-400 hover:underline flex items-center gap-0.5"
                >
                  <span>التحليلات</span>
                  <ChevronLeft className="w-3.5 h-3.5" />
                </Link>
              </div>

              {recentReviews.length === 0 ? (
                <p className="text-xs text-muted py-4 text-center">لا توجد تقييمات مضافة بعد.</p>
              ) : (
                <div className="space-y-2">
                  {recentReviews.slice(0, 4).map((rev: any) => (
                    <div
                      key={rev.id}
                      className="p-2.5 rounded-xl bg-surface-hover/50 border border-border-ui/50 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold text-foreground truncate">
                          {rev.studentName || (rev.student ? `${rev.student.firstName} ${rev.student.lastName}` : "طالب")}
                          <span className="text-muted font-normal text-[11px] mr-1.5">({rev.course?.title || "دورة"})</span>
                        </p>

                        <div className="flex items-center gap-0.5 text-amber-500 shrink-0">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`w-3 h-3 ${s <= rev.rating ? "fill-amber-500 text-amber-500" : "text-border-ui"}`}
                            />
                          ))}
                        </div>
                      </div>

                      {rev.comment && (
                        <p className="text-[11px] text-muted italic line-clamp-1 bg-surface p-1.5 rounded-md border border-border-ui/40">
                          «{rev.comment}»
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ===== 6. COURSES GRID (COMPACT) ===== */}
      {(userRole !== "INSTRUCTOR" || userPermissions.includes("manage_courses")) && (
        <div className="p-5 rounded-2xl bg-surface border border-border-ui shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-border-ui/60 pb-3">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-purple-600" />
            <h2 className="text-base font-black text-foreground">المحاضرات والكورسات النشطة</h2>
          </div>

          <Link
            href="/dashboard/courses"
            className="text-xs font-bold text-primary-600 dark:text-primary-400 hover:underline flex items-center gap-0.5"
          >
            <span>إدارة كافة الكورسات ({courses.length})</span>
            <ChevronLeft className="w-3.5 h-3.5" />
          </Link>
        </div>

        {courses.length === 0 ? (
          <div className="text-center py-8 space-y-2">
            <p className="text-xs text-muted">لم تقم بإضافة أي كورسات أو محاضرات حتى الآن.</p>
            <Link
              href="/dashboard/courses"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-primary-600 text-white text-xs font-bold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إنشاء أول كورس</span>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {courses.map((course) => {
              const lessonsCount = (course.modules || []).reduce(
                (acc: number, m: any) => acc + (m.lessons?.length || m._count?.lessons || 0),
                0
              );
              return (
                <Link
                  key={course.id}
                  href={`/dashboard/courses/${course.id}`}
                  className="p-4 rounded-xl bg-surface-hover/40 hover:bg-surface-hover border border-border-ui hover:border-primary-500/30 transition-all flex flex-col justify-between space-y-3 group"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                          course.isPublished
                            ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20"
                            : "bg-surface text-muted border-border-ui"
                        }`}
                      >
                        {course.isPublished ? "منشور" : "مسودة"}
                      </span>

                      <span className="text-xs font-black text-foreground">
                        {course.price ? `${course.price} ج.م` : "مجانية"}
                      </span>
                    </div>

                    <h3 className="font-bold text-foreground text-sm group-hover:text-primary-600 transition-colors line-clamp-1">
                      {course.title}
                    </h3>

                    <p className="text-[11px] text-muted line-clamp-2 leading-relaxed">
                      {course.description || "لا يوجد وصف مدخل..."}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-border-ui/50 flex items-center justify-between text-[11px] text-muted">
                    <div className="flex items-center gap-2">
                      <span>{course.modules?.length || 0} وحدات</span>
                      <span>•</span>
                      <span>{lessonsCount} دروس</span>
                    </div>

                    <span className="text-primary-600 font-bold group-hover:translate-x-[-2px] transition-transform">
                      تعديل ←
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
      )}

      {/* Modal */}
      <Modal />

      {/* Image Preview Modal */}
      {selectedImage && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedImage(null)}
        >
          <div
            className="relative max-w-3xl w-full bg-surface border border-border-ui rounded-2xl p-4 overflow-hidden shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center border-b border-border-ui pb-2">
              <h3 className="text-sm font-bold text-foreground">معاينة إيصال التحويل</h3>
              <button
                onClick={() => setSelectedImage(null)}
                className="w-7 h-7 flex items-center justify-center text-muted hover:text-foreground rounded-lg hover:bg-surface-hover"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-center rounded-xl bg-background/50 border border-border-ui p-2 max-h-[70vh] overflow-auto">
              <img
                src={selectedImage}
                alt="Receipt"
                className="max-w-full max-h-[65vh] object-contain rounded-lg"
              />
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}