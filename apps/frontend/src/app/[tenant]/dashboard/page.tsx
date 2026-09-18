"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useParams } from "next/navigation";
import api from "@/lib/api";
import { resolveStorageUrl } from "@/lib/storage";
import { getTenantUrl } from "@/lib/tenantUrl";
import { DashboardBrandBand } from "@/components/dashboard/DashboardBrandBand";
import type { MetricItem } from "@/components/ui/MetricStrip";
import { SectionHeader } from "@/components/ui/SectionHeader";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import {
  BookOpen,
  Plus,
  ExternalLink,
  Phone,
  Eye,
  Check,
  X,
  Receipt,
  ShieldCheck,
  Loader2,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ArrowUpRight,
} from "lucide-react";

interface DashboardStats {
  totalCourses: number;
  totalStudents: number;
  totalRevenue: number;
}

interface PendingEnrollment {
  id: string;
  amount: number;
  provider: string;
  senderPhone?: string;
  instapayReference?: string;
  receiptUrl?: string;
  createdAt: string;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
  };
  course: {
    id: string;
    title: string;
    price: number;
  };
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
      if (statsRes.data?.usage) setUsage(statsRes.data.usage);
      if (statsRes.data?.tenant?.subdomain) setAcademySubdomain(statsRes.data.tenant.subdomain);

      const enrollmentsData = enrollmentsRes.data?.pendingEnrollments || enrollmentsRes.data || [];
      setEnrollments(Array.isArray(enrollmentsData) ? enrollmentsData : []);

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
      if (statsRes.data?.stats) setStats(statsRes.data.stats);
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

  const [initialTime] = useState(() => {
    const now = new Date();
    const hour = now.getHours();
    let greeting = "أهلاً بك";
    if (hour < 12) greeting = "صباح الخير";
    else if (hour < 17) greeting = "مساء الخير";
    return { timestamp: now.getTime(), greeting };
  });

  const getTimeGreeting = () => initialTime.greeting;

  const formatRelativeTime = (iso: string) => {
    const diff = initialTime.timestamp - new Date(iso).getTime();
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
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-secondary-950/60 backdrop-blur-xs">
        <div className="max-w-sm w-full p-6 rounded-2xl bg-surface border border-border-ui shadow-xl text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-xl flex items-center justify-center">
            {modalState.type === "success" && (
              <div className="w-full h-full rounded-xl bg-success-50 text-success-600 dark:bg-success-950 dark:text-success-400 border border-success-200 dark:border-success-800 flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
            )}
            {modalState.type === "error" && (
              <div className="w-full h-full rounded-xl bg-danger-50 text-danger-600 dark:bg-danger-950 dark:text-danger-400 border border-danger-200 dark:border-danger-800 flex items-center justify-center">
                <XCircle className="w-6 h-6" />
              </div>
            )}
            {modalState.type === "info" && (
              <div className="w-full h-full rounded-xl bg-secondary-100 dark:bg-secondary-800 text-secondary-700 dark:text-secondary-300 border border-border-ui flex items-center justify-center">
                <AlertCircle className="w-6 h-6" />
              </div>
            )}
          </div>
          <h3 className="text-base font-black text-foreground">{modalState.title}</h3>
          <p className="text-xs font-medium text-muted leading-relaxed">{modalState.message}</p>
          <Button
            variant="primary"
            onClick={() => setModalState(null)}
            className="w-full"
          >
            حسناً، فهمت
          </Button>
        </div>
      </div>,
      document.body
    );
  };

  if (loading) {
    return (
      <div className="space-y-6 w-full animate-pulse">
        <div className="h-32 bg-surface-hover rounded-2xl border border-border-ui" />
        <div className="h-24 bg-surface-hover rounded-xl border border-border-ui" />
        <div className="h-72 bg-surface-hover rounded-xl border border-border-ui" />
      </div>
    );
  }

  const metrics: MetricItem[] = [
    {
      label: "إجمالي الطلاب",
      value: stats.totalStudents.toLocaleString("ar-EG"),
      hint: usage && usage.studentsLimit < 999999 ? `${usage.studentsUsed} من سعة ${usage.studentsLimit}` : undefined,
    },
    {
      label: "الدورات المنشورة",
      value: stats.totalCourses.toLocaleString("ar-EG"),
      hint: usage && usage.coursesLimit < 999999 ? `${usage.coursesUsed} من باقة ${usage.coursesLimit}` : undefined,
    },
    {
      label: "طلبات الانضمام",
      value: enrollments.length.toLocaleString("ar-EG"),
      tone: enrollments.length > 0 ? "warning" : "neutral",
      hint: enrollments.length > 0 ? "بانتظار مراجعة الإيصالات" : "محدثة بالكامل",
    },
    {
      label: "إجمالي الإيراد",
      value: `${stats.totalRevenue.toLocaleString("ar-EG")} ج.م`,
      tone: "positive",
      hint: "تحصيل مباشر 100%",
    },
  ];

  return (
    <div className="w-full space-y-8">
      {/* 1. Brand Context Band with Cardless Metrics */}
      <DashboardBrandBand
        eyebrow="لوحة الأكاديمية"
        title={`${getTimeGreeting()}، ${teacherName || "المعلم"}`}
        description="لوحة تحكم منصة رِواق الذكية. تابع أداء طلابك، راجع إيصالات التحويل (كاش وإنستا باي)، وأدر دوراتك الأكاديمية."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            {(userRole !== "INSTRUCTOR" || userPermissions.includes("manage_courses")) && (
              <Link
                href="/dashboard/courses"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary-600 hover:bg-primary-500 text-white text-xs font-bold transition-colors shadow-xs"
              >
                <Plus className="w-4 h-4 stroke-[3]" />
                <span>إضافة كورس جديد</span>
              </Link>
            )}

            {(userRole !== "INSTRUCTOR" || userPermissions.includes("manage_coupons")) && (
              <Link
                href="/dashboard/coupons"
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-colors border border-white/20"
              >
                <span>إنشاء كوبون</span>
              </Link>
            )}

            {academySubdomain && (
              <a
                href={getTenantUrl(academySubdomain)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-colors border border-white/20"
                title="معاينة واجهة متجر الطلاب"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>متجر الأكاديمية</span>
              </a>
            )}
          </div>
        }
        metrics={metrics}
      />

      {/* 2. Pending Transfers Review Center */}
      <section id="pending-receipts" className="space-y-4 pt-2">
        <SectionHeader
          title="طلبات التحويل والإيصالات المعلقة"
          description="تحويلات فودافون كاش وإنستا باي اليدوية التي تنتظر مراجعة الإيصال واعتماد الكورس"
          badge={
            enrollments.length > 0 ? (
              <Badge variant="warning">{enrollments.length} طلب معلق</Badge>
            ) : undefined
          }
        />

        {enrollments.length === 0 ? (
          <div className="p-8 sm:p-12 rounded-2xl bg-surface border border-border-ui text-center space-y-3">
            <div className="w-12 h-12 mx-auto rounded-xl bg-success-50 dark:bg-success-950 text-success-600 dark:text-success-400 border border-success-200 dark:border-success-800 flex items-center justify-center">
              <ShieldCheck className="w-6 h-6 stroke-[2]" />
            </div>
            <h3 className="text-base font-bold text-foreground">جميع التحويلات والاشتراكات مؤكدة</h3>
            <p className="text-xs text-muted max-w-md mx-auto leading-relaxed">
              لا توجد أي إيصالات تحويل معلقة حالياً. عند قيام أي طالب بالتحويل عبر فودافون كاش أو إنستا باي، ستظهر بياناته وصورة الإيصال هنا فوراً للاعتماد.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {enrollments.map((item) => {
              const isProcessing = processingId === item.id;
              const providerLabel = item.provider === "VODAFONE_CASH" ? "فودافون كاش" : item.provider === "INSTAPAY" ? "إنستا باي" : item.provider;

              return (
                <div
                  key={item.id}
                  className="p-5 rounded-2xl bg-surface border border-border-ui flex flex-col justify-between space-y-4"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-border-ui pb-3">
                    <Badge variant="primary">{providerLabel}</Badge>
                    <span className="text-[10px] font-medium text-muted font-mono">
                      {formatRelativeTime(item.createdAt)}
                    </span>
                  </div>

                  <div className="space-y-2">
                    <div>
                      <h4 className="text-sm font-bold text-foreground">
                        {item.user?.firstName} {item.user?.lastName}
                      </h4>
                      <p className="text-xs text-muted truncate">{item.user?.email}</p>
                      {item.user?.phone && (
                        <p className="text-xs font-mono text-muted flex items-center gap-1 mt-0.5" dir="ltr">
                          <Phone className="w-3 h-3 text-primary-600" />
                          <span>{item.user.phone}</span>
                        </p>
                      )}
                    </div>

                    <div className="p-3 rounded-xl bg-surface-hover border border-border-ui space-y-1">
                      <p className="text-[11px] text-muted">الكورس المطلوب:</p>
                      <p className="text-xs font-bold text-foreground line-clamp-1">{item.course?.title}</p>
                      <div className="flex items-center justify-between pt-1 text-xs">
                        <span className="text-muted font-medium">المبلغ المطلوب:</span>
                        <span className="font-black text-primary-600 dark:text-primary-400 font-mono text-sm">
                          {item.amount} ج.م
                        </span>
                      </div>
                    </div>

                    {item.senderPhone && (
                      <p className="text-[11px] text-muted font-mono">
                        رقم المحول: <span className="font-bold text-foreground">{item.senderPhone}</span>
                      </p>
                    )}
                    {item.instapayReference && (
                      <p className="text-[11px] text-muted font-mono">
                        مرجع إنستا باي: <span className="font-bold text-foreground">{item.instapayReference}</span>
                      </p>
                    )}
                  </div>

                  <div className="space-y-2.5 pt-2">
                    {item.receiptUrl && (
                      <button
                        type="button"
                        onClick={() => setSelectedReceipt(item)}
                        className="w-full min-h-11 py-2 px-3 rounded-xl bg-surface-hover hover:bg-secondary-200 dark:hover:bg-secondary-800 text-foreground text-xs font-bold border border-border-ui flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Eye className="w-4 h-4 text-primary-600" />
                        <span>معاينة صورة الإيصال</span>
                      </button>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={isProcessing}
                        isLoading={isProcessing}
                        onClick={() => handleApprove(item.id)}
                        className="w-full"
                      >
                        <Check className="w-4 h-4 stroke-[3]" />
                        <span>اعتماد</span>
                      </Button>

                      <Button
                        variant="danger"
                        size="sm"
                        disabled={isProcessing}
                        onClick={() => handleReject(item.id)}
                        className="w-full"
                      >
                        <X className="w-4 h-4 stroke-[2]" />
                        <span>رفض</span>
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. Courses Quick Access */}
      <section className="space-y-4 pt-4 border-t border-border-ui">
        <SectionHeader
          title="أحدث الدورات والمحاضرات"
          description="متابعة سريعة لحالة نشر الكورسات والطلاب المسجلين"
          actions={
            <Link
              href="/dashboard/courses"
              className="text-xs font-bold text-primary-600 hover:underline"
            >
              عرض كافة الدورات ←
            </Link>
          }
        />

        {courses.length === 0 ? (
          <div className="p-8 rounded-2xl bg-surface border border-border-ui text-center space-y-3">
            <BookOpen className="w-10 h-10 text-muted mx-auto" />
            <h3 className="text-sm font-bold text-foreground">لم تقم بإنشاء أي دورات بعد</h3>
            <p className="text-xs text-muted max-w-sm mx-auto">
              ابدأ الآن بإنشاء أول دورة تعليمية، وقم برفع الدروس وتحديد سعرها للطلاب.
            </p>
            <Link
              href="/dashboard/courses"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary-600 text-white text-xs font-bold shadow-xs hover:bg-primary-500"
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
                className="p-5 rounded-2xl bg-surface border border-border-ui flex flex-col justify-between space-y-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={c.isPublished ? "success" : "default"} dot>
                      {c.isPublished ? "منشور للطلاب" : "مسودة"}
                    </Badge>
                    <span className="text-xs font-bold text-primary-600 dark:text-primary-400 font-mono">
                      {c.price > 0 ? `${c.price} ج.م` : "مجاني"}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-foreground line-clamp-1">{c.title}</h3>
                </div>

                <div className="pt-2 border-t border-border-ui flex items-center justify-between text-xs">
                  <span className="text-muted font-medium">
                    {c.enrollmentsCount !== undefined ? `${c.enrollmentsCount} طالب مسجل` : "نشط"}
                  </span>
                  <Link
                    href={`/dashboard/courses/${c.id}`}
                    className="inline-flex items-center gap-1 font-bold text-primary-600 hover:text-primary-700"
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

      {/* 4. Receipt Image Preview Modal */}
      {selectedReceipt && selectedReceipt.receiptUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-secondary-950/80 backdrop-blur-xs"
          onClick={() => setSelectedReceipt(null)}
        >
          <div
            className="max-w-2xl w-full p-6 rounded-2xl bg-surface border border-border-ui shadow-2xl space-y-4 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border-ui pb-3">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-primary-600" />
                <h3 className="text-sm font-bold text-foreground">
                  إيصال تحويل: {selectedReceipt.user?.firstName} {selectedReceipt.user?.lastName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReceipt(null)}
                className="w-8 h-8 rounded-lg bg-surface-hover text-muted hover:text-foreground flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto rounded-xl border border-border-ui bg-secondary-950 flex items-center justify-center p-2">
              <img
                src={resolveStorageUrl(selectedReceipt.receiptUrl)!}
                alt="إيصال التحويل"
                className="max-h-[55vh] max-w-full object-contain rounded-lg"
              />
            </div>

            <div className="flex items-center justify-between gap-3 pt-2">
              <div className="text-xs font-mono">
                <span className="text-muted">المبلغ: </span>
                <span className="font-black text-primary-600 text-sm">{selectedReceipt.amount} ج.م</span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  disabled={processingId === selectedReceipt.id}
                  isLoading={processingId === selectedReceipt.id}
                  onClick={() => handleApprove(selectedReceipt.id)}
                >
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span>اعتماد الانضمام</span>
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  disabled={processingId === selectedReceipt.id}
                  onClick={() => handleReject(selectedReceipt.id)}
                >
                  <X className="w-4 h-4" />
                  <span>رفض الطلب</span>
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      <Modal />
    </div>
  );
}
