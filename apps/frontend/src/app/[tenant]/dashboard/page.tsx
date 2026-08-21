"use client";

import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import api from "@/lib/api";
import { resolveStorageUrl } from "@/lib/storage";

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
  const [now, setNow] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [modalState, setModalState] = useState<{ title: string, message: string, type: "success" | "error" | "info" } | null>(null);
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
      setEnrollments(prev => prev.filter(e => e.id !== id));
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
        message: "تم اعتماد إيصال الدفع بنجاح وأصبح المنهج متاحاً للطالب الآن.",
        type: "success"
      });
    } catch (error: any) {
      console.error("Approval failed", error);
      setModalState({
        title: "حدث خطأ",
        message: error.response?.data?.error || "حدث خطأ أثناء عملية الاعتماد.",
        type: "error"
      });
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (id: string) => {
    setProcessingId(id);
    try {
      await api.post(`/payments/${id}/reject`);
      setEnrollments(prev => prev.filter(e => e.id !== id));
      setModalState({
        title: "تم الرفض",
        message: "تم رفض طلب الانضمام والإيصال المرفق.",
        type: "info"
      });
    } catch (error: any) {
      console.error("Rejection failed", error);
      setModalState({
        title: "حدث خطأ",
        message: error.response?.data?.error || "حدث خطأ أثناء عملية الرفض.",
        type: "error"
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

  const Modal = () => {
    if (!modalState) return null;
    const colors = {
      success: "border-primary-500 bg-surface text-primary-600 shadow-primary-500/20",
      error: "border-danger-500 bg-surface text-danger-600 shadow-danger-500/20",
      info: "border-info-500 bg-surface text-info-600 shadow-info-500/20"
    };
    return createPortal(
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-md">
        <div className={`max-w-md w-full p-8 rounded-[2.5rem] border-2 shadow-2xl relative ${colors[modalState.type]}`}>
          <div className="absolute inset-0 bg-mesh opacity-5 mix-blend-overlay"></div>
          <h3 className="text-2xl font-black mb-3 relative z-10">{modalState.title}</h3>
          <p className="font-medium opacity-80 mb-8 relative z-10">{modalState.message}</p>
          <button
            onClick={() => setModalState(null)}
            className="w-full py-4 bg-surface-hover rounded-2xl font-black hover:bg-border-ui transition-all shadow-inner text-foreground relative z-10"
          >
            إغلاق
          </button>
        </div>
      </div>,
      document.body
    );
  };

  if (loading) return (
    <div className="space-y-6 animate-pulse">
      <div className="h-44 bg-surface-hover/70 rounded-[2.5rem] border border-border-ui"></div>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {[0, 1, 2, 3].map(i => <div key={i} className="h-32 bg-surface-hover/70 rounded-[2rem] border border-border-ui"></div>)}
      </div>
      <div className="h-72 bg-surface-hover/70 rounded-[2.5rem] border border-border-ui"></div>
    </div>
  );

  const kpiCards = [
    {
      label: "طلبات الانضمام المعلقة",
      value: enrollments.length,
      suffix: enrollments.length > 0 ? "تحتاج لمراجعتك" : "لا يوجد معلق",
icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
      ),
      accent: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
      glow: "bg-amber-500/10",
      href: "#pending",
    },
    {
      label: "الإيرادات المكتملة",
      value: stats.totalRevenue.toLocaleString(),
      suffix: "ج.م",
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-2.21 0-4 1.12-4 2.5S9.79 13 12 13s4-1.12 4-2.5S14.21 8 12 8zm0 0c2.21 0 4 1.12 4 2.5m-4-2.5V5m0 16v-2.5m0 2.5c-2.21 0-4-1.12-4-2.5" /></svg>
      ),
      accent: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
      glow: "bg-emerald-500/10",
      href: null,
    },
    {
      label: "إجمالي الطلاب",
      value: stats.totalStudents,
      suffix: usage && usage.studentsLimit < 999999 ? `من ${usage.studentsLimit} طالب` : "طالب مسجل",
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a4 4 0 013-3.87m6-1.13a4 4 0 10-4-4 4 4 0 004 4zm6 0a4 4 0 10-4-4 4 4 0 004 4z" /></svg>
      ),
      accent: "bg-primary-500/10 text-primary-600 dark:text-primary-400 border-primary-500/20",
      glow: "bg-primary-500/10",
      href: "/dashboard/students",
      progress: usage ? Math.min(100, (usage.studentsUsed / usage.studentsLimit) * 100) : null,
      isMaxed: usage ? usage.studentsUsed >= usage.studentsLimit && usage.studentsLimit < 999999 : false,
    },
    {
      label: "المحاضرات المنشورة",
      value: usage ? `${usage.coursesUsed}` : courses.length,
      suffix: usage && usage.coursesLimit < 999999 ? `من ${usage.coursesLimit}` : "",
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>
      ),
      accent: "bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/20",
      glow: "bg-violet-500/10",
      href: "/dashboard/courses",
      progress: usage ? Math.min(100, (usage.coursesUsed / (usage.coursesLimit || 1)) * 100) : null,
      isMaxed: usage ? usage.coursesUsed >= usage.coursesLimit && usage.coursesLimit < 999999 : false,
    },
  ];

  const timeAgo = (iso?: string, now?: number) => {
    if (!iso || !now) return "";
    const diff = now - new Date(iso).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "الآن";
    if (mins < 60) return `منذ ${mins} دقيقة`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `منذ ${hours} ساعة`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `منذ ${days} يوم`;
    return `منذ ${Math.floor(days / 30)} شهر`;
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto p-3 md:p-8 font-sans">
      {/* Hero */}
      <div className="relative overflow-hidden glass-panel rounded-[2.5rem] p-6 md:p-9 border border-border-ui shadow-xl">
        <div className="absolute -top-24 -left-24 w-80 h-80 bg-primary-500/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute -bottom-32 -right-16 w-96 h-96 bg-secondary-500/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5">
            <span className="inline-flex items-center gap-2 px-4 py-1.5 bg-primary-500/10 text-primary-600 dark:text-primary-400 text-xs font-black rounded-full border border-primary-500/20">
              <span className="w-2 h-2 rounded-full bg-primary-500 animate-pulse"></span>
              لوحة تحكم الأكاديمية
            </span>
            <h1 className="text-3xl md:text-4xl font-black text-foreground tracking-tight">
              {greeting}، <span className="text-primary-600 dark:text-primary-400">{teacherName || "المعلم"}</span>
            </h1>
            <p className="text-muted font-bold text-sm">
              تابع طلبات الانضمام، أدر محاضراتك، واطلع على نمو أكاديميتك من مكان واحد.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/dashboard/courses"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl gradient-primary text-white font-black text-sm shadow-lg shadow-primary-600/25 hover:scale-[1.02] active:scale-95 transition-all"
            >
              <span className="text-lg leading-none">+</span>
              إضافة محاضرة جديدة
            </Link>
            <Link
              href="/dashboard/analytics"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-surface border border-border-ui text-foreground font-bold text-sm hover:bg-surface-hover transition-all"
            >
              تقرير الأكاديمية
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2 12h3l3 9 3-18 3 9h3" /></svg>
            </Link>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5 relative z-10">
        {kpiCards.map((card, i) => (
          <div
            key={i}
            className="glass-card rounded-[2rem] p-6 border border-border-ui shadow-lg relative overflow-hidden group hover:shadow-xl transition-all hover:-translate-y-0.5"
          >
            <div className={`absolute -top-10 -right-10 w-32 h-32 ${card.glow} rounded-full blur-3xl group-hover:scale-150 transition-transform duration-700`}></div>
            <div className="flex items-center justify-between relative z-10 mb-4">
              <span className="text-[11px] font-black text-muted uppercase tracking-wider">{card.label}</span>
              <div className={`w-11 h-11 rounded-2xl ${card.accent} border flex items-center justify-center text-lg shadow-inner group-hover:scale-110 transition-transform`}>
                {card.icon}
              </div>
            </div>
            <div className="relative z-10 flex items-baseline gap-2">
              <span className="text-4xl font-black text-foreground">{card.value}</span>
              {card.suffix && <span className="text-xs font-bold text-muted">{card.suffix}</span>}
            </div>
            {card.progress !== null && (
              <div className="relative z-10 mt-3 w-full bg-border-ui rounded-full h-1.5 overflow-hidden">
                <div className={`h-1.5 rounded-full transition-all ${card.isMaxed ? "bg-danger-500" : "bg-primary-500"}`} style={{ width: `${card.progress}%` }}></div>
              </div>
            )}
            {card.href && (
              <Link
                href={card.href}
                className={`relative z-10 mt-3 inline-flex items-center gap-1 text-[11px] font-black ${card.href.startsWith("#") ? "text-amber-600 dark:text-amber-400" : "text-primary-600 dark:text-primary-400"} hover:underline`}
              >
                {card.href.startsWith("#") ? "مراجعة الطلبات" : "عرض التفاصيل"}
                <span className="text-xs">←</span>
              </Link>
            )}
          </div>
        ))}
      </div>

      {/* Recent Students + Reviews */}
      {(recentStudents.length > 0 || recentReviews.length > 0) && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 relative z-10">
          {recentStudents.length > 0 && (
            <div className="glass-panel rounded-[2rem] p-6 border border-border-ui shadow-lg overflow-hidden">
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-lg md:text-xl font-black text-foreground flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-xl bg-primary-500/10 text-primary-600 border border-primary-500/20 flex items-center justify-center"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a4 4 0 013-3.87m6-1.13a4 4 0 10-4-4 4 4 0 004 4zm6 0a4 4 0 10-4-4 4 4 0 004 4z" /></svg></span>
                  أحدث الطلاب
                </h2>
                <Link href="/dashboard/students" className="text-[11px] font-black text-primary-600 dark:text-primary-400 hover:underline">
                  الكل ←
                </Link>
              </div>
              <div className="space-y-2.5">
                {recentStudents.slice(0, 5).map((student: any) => (
                  <Link
                    key={student.id}
                    href="/dashboard/students"
                    className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-surface-hover/50 border border-border-ui/60 hover:bg-surface-hover transition-colors group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 shrink-0 rounded-full bg-primary-500/10 text-primary-600 dark:text-primary-400 border border-primary-500/20 flex items-center justify-center font-black text-sm">
                        {(student.firstName || "ط")[0]}
                      </div>
                      <div className="min-w-0">
                        <p className="font-black text-foreground text-sm truncate">{student.firstName} {student.lastName}</p>
                        <p className="text-[11px] font-bold text-muted truncate" dir="ltr">{student.email}</p>
                      </div>
                    </div>
                    <span className="shrink-0 text-[10px] font-bold text-muted bg-surface px-2.5 py-1 rounded-full border border-border-ui">
                      {timeAgo(student.createdAt, now)}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {recentReviews.length > 0 && (
            <div className="glass-panel rounded-[2rem] p-6 border border-border-ui shadow-lg overflow-hidden">
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-lg md:text-xl font-black text-foreground flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 border border-amber-500/20 flex items-center justify-center"><svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.196-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118L2.976 10.1c-.783-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" /></svg></span>
                  أحدث التقييمات
                </h2>
                <Link href="/dashboard/analytics" className="text-[11px] font-black text-primary-600 dark:text-primary-400 hover:underline">
                  التحليلات ←
                </Link>
              </div>
              <div className="space-y-2.5">
                {recentReviews.slice(0, 5).map((rev: any) => (
                  <div key={rev.id} className="p-3.5 rounded-2xl bg-surface-hover/50 border border-border-ui/60 space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-black text-foreground text-sm truncate">
                          {rev.studentName || (rev.student ? `${rev.student.firstName} ${rev.student.lastName}` : "طالب")}
                        </p>
                        <p className="text-[11px] font-bold text-muted truncate">{rev.course?.title || "دورة"}</p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {[1, 2, 3, 4, 5].map(star => (
                          <span key={star} className={`text-xs ${star <= rev.rating ? "text-amber-500" : "text-border-ui"}`}>★</span>
                        ))}
                      </div>
                    </div>
                    {rev.comment && (
                      <p className="text-[11px] font-medium text-muted bg-surface p-2.5 rounded-xl border border-border-ui/50 leading-relaxed">
                        «{rev.comment.length > 110 ? rev.comment.slice(0, 110) + "..." : rev.comment}»
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Recent Courses */}
      {courses.length > 0 && (
        <div className="relative z-10 space-y-5">
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-xl md:text-2xl font-black text-foreground">آخر المحاضرات المضافة</h2>
            <Link href="/dashboard/courses" className="text-xs font-black text-primary-600 dark:text-primary-400 hover:underline">
              عرض الكل ←
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
            {courses.map((course) => {
              const lessons = (course.modules || []).reduce((acc: number, m: any) => acc + (m.lessons?.length || 0), 0);
              return (
                <Link
                  key={course.id}
                  href={`/dashboard/courses/${course.id}`}
                  className="glass-card rounded-[2rem] p-6 border border-border-ui shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all group overflow-hidden"
                >
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <h3 className="font-black text-foreground text-base leading-snug line-clamp-2 group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors">
                      {course.title}
                    </h3>
                    <span className={`shrink-0 text-[10px] font-black px-2.5 py-1 rounded-full border ${course.isPublished ? "bg-success-500/10 text-success-500 border-success-500/20" : "bg-surface-hover text-muted border-border-ui"}`}>
                      {course.isPublished ? "منشور ✓" : "مسودة"}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-muted mb-5 line-clamp-1">{course.description || "لا يوجد وصف بعد..."}</p>
                  <div className="flex items-center justify-between pt-4 border-t border-border-ui/50">
                    <span className="text-[11px] font-black text-muted">
                      {(course.modules?.length || 0)} وحدات · {lessons} دروس
                    </span>
                    <span className={`text-xs font-black ${course.price ? "text-foreground" : "text-success-500"}`}>
                      {course.price ? `${course.price} ج.م` : "مجانية"}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* Pending Enrollments */}
      <div id="pending" className="space-y-6 relative z-10 scroll-mt-6">
        <div className="glass-panel rounded-[2.5rem] p-6 md:p-9 border border-border-ui shadow-xl relative overflow-hidden">
          <div className="absolute -top-20 -left-20 w-64 h-64 bg-amber-500/5 rounded-full blur-3xl pointer-events-none"></div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-7 relative z-10 border-b border-border-ui/50 pb-6">
            <div>
              <h2 className="text-xl md:text-2xl font-black text-foreground flex items-center gap-3">
                <svg className="w-6 h-6 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                طلبات الانضمام المعلقة
              </h2>
              <p className="text-xs font-bold text-muted mt-1.5">طلبات اشتراك الطلاب التي تنتظر مراجعتك لإيصال التحويل</p>
            </div>

            {enrollments.length > 0 && (
              <span className="inline-flex items-center gap-2 bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 text-xs px-4 py-2 rounded-full font-black shadow-sm animate-pulse">
                <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                {enrollments.length} طلب ينتظر موافقتك
              </span>
            )}
          </div>

          {enrollments.length === 0 ? (
            <div className="text-center py-16 px-4 bg-surface-hover/50 rounded-[2rem] border border-dashed border-border-ui relative z-10">
              <div className="w-20 h-20 bg-surface border border-border-ui rounded-full flex items-center justify-center mx-auto mb-5 shadow-lg"><svg className="w-9 h-9 text-success-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg></div>
              <p className="text-foreground font-black text-xl mb-2">رائع! كل شيء تحت السيطرة</p>
              <p className="text-muted font-bold text-sm mb-6">لا توجد طلبات انضمام معلقة حالياً</p>
              <Link
                href="/dashboard/courses"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl gradient-primary text-white font-black text-sm shadow-lg shadow-primary-600/20 hover:scale-[1.02] transition-transform"
              >
                + إضافة محاضرة جديدة
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto relative z-10">
              <table className="w-full text-start border-collapse">
                <thead>
                  <tr className="border-b border-border-ui text-muted text-xs uppercase tracking-wider">
                    <th className="py-4 px-4 font-bold text-start whitespace-nowrap">الطالب</th>
                    <th className="py-4 px-4 font-bold text-start whitespace-nowrap">الدورة / المحاضرة</th>
                    <th className="py-4 px-4 font-bold text-start whitespace-nowrap">التحويل</th>
                    <th className="py-4 px-4 font-bold text-center whitespace-nowrap">الإيصال</th>
                    <th className="py-4 px-4 font-bold text-end whitespace-nowrap">إجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-ui/50">
                  {enrollments.map((req: any) => {
                    const receiptUrl = getStorageUrl(req.receiptImageUrl || req.receiptUrl);
                    return (
                      <tr key={req.id} className="hover:bg-surface-hover/80 transition-colors">
                        <td className="py-5 px-4 whitespace-nowrap">
                          <div className="flex flex-col items-start gap-1.5">
                            <span className="font-black text-foreground text-sm leading-tight">{req.student ? `${req.student.firstName} ${req.student.lastName}` : "غير معروف"}</span>
                            <span className="text-xs font-bold text-muted/80">{req.student?.email || "N/A"}</span>
                            {req.student?.phone && (
                              <span className="text-[11px] font-black text-primary-600 bg-primary-50 px-2 py-0.5 rounded-md mt-1 shadow-sm items-center gap-1" dir="ltr"><svg className="w-3 h-3 inline-block" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5a2 2 0 012-2h13a2 2 0 012 2v10a2 2 0 01-2 2H10l-4 4v-4H5a2 2 0 01-2-2V5z" /></svg> {req.student.phone}</span>
                            )}
                          </div>
                        </td>
                        <td className="py-5 px-4">
                          <span className="inline-block px-3 py-1 bg-surface border border-border-ui rounded-xl text-xs font-bold text-foreground shadow-sm">
                            {req.course?.title || "دورة غير معروفة"}
                          </span>
                        </td>
                        <td className="py-5 px-4 whitespace-nowrap">
                          <div className="flex flex-col items-start gap-1.5">
                            <span className="font-black text-success-600 text-sm">{req.amount} <span className="text-[10px] text-muted">ج.م</span></span>
                            <span className={`text-[10px] font-bold px-2 py-1 rounded-lg border shadow-sm ${
                              req.paymentMethod === "INSTAPAY" ? "bg-primary-50 text-primary-700 border-primary-200"
                              : req.paymentMethod === "BANK_TRANSFER" ? "bg-blue-50 text-blue-700 border-blue-200"
                              : "bg-red-50 text-red-700 border-red-200"
                            }`}>
                              {req.paymentMethod === "INSTAPAY" ? "إنستا باي" : req.paymentMethod === "BANK_TRANSFER" ? "تحويل بنكي" : "فودافون كاش"}
                            </span>
                            {req.senderPhone && (
                              <span className="text-[11px] font-bold text-muted bg-surface-hover px-2 py-0.5 rounded-md" dir="ltr">{req.senderPhone}</span>
                            )}
                            {req.coupon && (
                              <div className="flex items-center gap-1 mt-1">
                                <span className="text-[10px] font-bold text-amber-600 bg-amber-50 dark:bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-200 dark:border-amber-500/20 items-center gap-1" title={`كوبون: ${req.coupon.code}`}>
                                  <svg className="w-3 h-3 inline-block" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" /></svg>
                                  {req.coupon.code} (-{req.coupon.discountValue}{req.coupon.discountType === "PERCENTAGE" ? "%" : "ج.م"})
                                </span>
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="py-5 px-4 text-center">
                          {receiptUrl ? (
                            <button
                              onClick={() => setSelectedImage(receiptUrl)}
                              className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-primary-50 dark:bg-primary-500/10 text-primary-700 dark:text-primary-400 hover:bg-primary-100 dark:hover:bg-primary-500/20 border border-primary-200 dark:border-primary-500/30 transition-colors text-xs font-bold gap-1.5 shadow-sm"
                            >
                              <span>فتح الإيصال</span>
                            </button>
                          ) : (
                            <span className="text-xs font-bold text-muted bg-surface px-3 py-1.5 rounded-xl border border-border-ui">مفقود</span>
                          )}
                        </td>
                        <td className="py-5 px-4 text-end">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => handleApprove(req.id)}
                              disabled={processingId === req.id}
                              className="w-9 h-9 rounded-xl gradient-primary text-white flex items-center justify-center hover:scale-105 transition-all shadow-md shadow-primary-500/20 disabled:opacity-50"
                              title="قبول وتفعيل"
                            >
                              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"></path></svg>
                            </button>
                            <button
                              onClick={() => handleReject(req.id)}
                              disabled={processingId === req.id}
                              className="w-9 h-9 rounded-xl bg-danger-50 dark:bg-danger-500/10 text-danger-600 border border-danger-200 dark:border-danger-500/20 flex items-center justify-center hover:scale-105 transition-all disabled:opacity-50"
                              title="رفض"
                            >
                              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12"></path></svg>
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

      <Modal />

      {selectedImage && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6" onClick={() => setSelectedImage(null)}>
          <div className="relative max-w-4xl w-full bg-surface glass-panel border border-border-ui rounded-3xl p-5 overflow-hidden shadow-2xl flex flex-col max-h-[90vh] text-foreground animate-in fade-in zoom-in-95 duration-200" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center px-2 pb-4 border-b border-border-ui shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary-50 dark:bg-primary-500/10 text-primary-600 flex items-center justify-center">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-foreground">معاينة إيصال التحويل</h3>
                  <p className="text-xs text-muted">تأكد من صحة بيانات التحويل والمبلغ قبل القبول</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={selectedImage}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-surface border border-border-ui hover:bg-surface-hover transition-colors text-foreground shadow-sm"
                  title="فتح في نافذة جديدة"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" /></svg>
                  <span className="hidden sm:inline">نافذة جديدة</span>
                </a>
                <button onClick={() => setSelectedImage(null)} className="w-9 h-9 flex items-center justify-center text-muted hover:text-foreground hover:bg-surface-hover rounded-xl transition-colors border border-border-ui">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" /></svg>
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