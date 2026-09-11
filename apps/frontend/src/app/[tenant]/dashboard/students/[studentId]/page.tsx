"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import api from "@/lib/api";
import { resolveStorageUrl } from "@/lib/storage";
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
      return { label: "مقبول", cls: "bg-success-50 dark:bg-success-500/10 text-success-700 dark:text-success-400" };
    case "PENDING":
      return { label: "معلق", cls: "bg-warning-50 dark:bg-warning-500/10 text-warning-700 dark:text-warning-400" };
    case "REJECTED":
      return { label: "مرفوض", cls: "bg-danger-50 dark:bg-danger-500/10 text-danger-700 dark:text-danger-500" };
    case "REFUNDED":
      return { label: "مسترجع", cls: "bg-info-50 dark:bg-info-500/10 text-info-700 dark:text-info-400" };
    default:
      return { label: status, cls: "bg-surface-hover text-muted" };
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

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="w-16 h-16 border-4 border-primary-500/30 border-t-primary-600 rounded-full animate-spin"></div>
      </div>
    );
  }

  if (notFound || !profile) {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-4 text-center">
        <p className="text-lg font-black text-foreground">لم يتم العثور على هذا الطالب في أكاديميتك.</p>
        <Link href="/dashboard/students" className="text-primary-600 dark:text-primary-400 font-bold text-sm hover:underline">
          رجوع لقائمة الطلاب
        </Link>
      </div>
    );
  }

  const student = profile.student;
  const overview = profile.overview;
  const fullName = `${student.firstName || ""} ${student.lastName || ""}`.trim() || "طالب";

  const kpiCard = (label: string, value: string, sub: string, icon: React.ReactNode, accent: string) => (
    <div className="relative bg-surface border border-border-ui rounded-2xl overflow-hidden">
      <span className={`absolute top-0 inset-x-0 h-0.5 ${accent}`}></span>
      <div className="px-5 py-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-muted font-bold text-[11px]">{label}</p>
          {icon}
        </div>
        <p className="text-xl font-black tabular-nums tracking-tight mt-2">{value}</p>
        <p className="text-[10px] font-bold text-muted mt-1">{sub}</p>
      </div>
    </div>
  );

  return (
    <div className="space-y-6 pb-16 text-foreground pt-4 animate-in fade-in duration-500">
      {/* Header */}
      <header className="space-y-4">
        <Link
          href="/dashboard/students"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-muted hover:text-foreground transition-colors"
        >
          <ArrowRight className="w-3.5 h-3.5" />
          رجوع لقائمة الطلاب
        </Link>

        <div className="bg-surface border border-border-ui rounded-2xl p-5 flex flex-wrap items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-primary-50 dark:bg-primary-500/10 text-primary-600 dark:text-primary-400 flex items-center justify-center text-xl font-black shrink-0">
            {fullName.charAt(0)}
          </div>
          <div className="flex-1 min-w-[200px]">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-black tracking-tight">{fullName}</h1>
              <span className="text-[10px] font-black bg-surface-hover border border-border-ui px-2 py-0.5 rounded-md" dir="ltr">
                {student.studentCode || "بدون كود"}
              </span>
              <span
                className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                  student.isSuspended
                    ? "bg-danger-50 dark:bg-danger-500/10 text-danger-600 dark:text-danger-400"
                    : "bg-success-50 dark:bg-success-500/10 text-success-600 dark:text-success-400"
                }`}
              >
                {student.isSuspended ? "موقوف" : "نشط"}
              </span>
              {student.isDeleted && (
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-muted/20 text-muted">حساب محذوف</span>
              )}
            </div>
            <p className="text-xs font-bold text-muted mt-1" dir="ltr">{student.email}</p>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-[11px] font-bold">
            <span className="text-muted">الهاتف</span>
            <span dir="ltr">{student.phone || "—"}</span>
            <span className="text-muted">تاريخ التسجيل</span>
            <span>{fmtDate(student.joinedAt)}</span>
          </div>
        </div>
      </header>

      {/* Tabs */}
      <div className="flex items-center gap-1 bg-background border border-border-ui rounded-xl p-1 w-fit overflow-x-auto max-w-full">
        {(
          [
            { key: "overview", label: "نظرة عامة" },
            { key: "payments", label: "المدفوعات" },
            { key: "progress", label: "المشاهدات والتقدم" },
            { key: "quizzes", label: "الاختبارات" },
            { key: "interactions", label: "التفاعل" },
          ] as { key: Tab; label: string }[]
        ).map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2 rounded-lg text-xs font-black transition-all whitespace-nowrap ${
              activeTab === tab.key ? "bg-primary-600 text-white shadow-sm" : "text-muted hover:text-foreground font-bold"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Overview */}
      {activeTab === "overview" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
            {kpiCard("الكورسات", `${overview.coursesCount}`, `نشط: ${overview.activeCourses}`, <BookOpen className="w-4 h-4 text-primary-500" />, "bg-primary-500/60")}
            {kpiCard(
              "إجمالي المدفوع",
              overview.totalPaid === null ? "مخفي" : `${fmtMoney(overview.totalPaid)} ج.م`,
              overview.totalPaid === null ? "تحتاج صلاحية إدارة الدفعات" : `${overview.approvedReceipts} إيصال معتمد`,
              <Wallet className="w-4 h-4 text-success-500" />,
              "bg-success-500/60"
            )}
            {kpiCard("دروس مكتملة", `${overview.completedLessons}`, `وقت المشاهدة: ${fmtDuration(overview.totalWatchSeconds)}`, <PlayCircle className="w-4 h-4 text-info-500" />, "bg-info-500/60")}
            {kpiCard("متوسط الاختبارات", overview.quizAverage === null ? "—" : `${overview.quizAverage}%`, `${overview.quizCount} اختبار`, <ClipboardCheck className="w-4 h-4 text-secondary-500" />, "bg-secondary-500/60")}
            {kpiCard("آخر نشاط", fmtDate(overview.lastActivityAt), overview.pendingReceipts > 0 ? `${overview.pendingReceipts} إيصال معلق` : "لا توجد مدفوعات معلقة", <Clock className="w-4 h-4 text-warning-500" />, "bg-warning-500/60")}
          </div>

          <section className="bg-surface border border-border-ui rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-border-ui/60">
              <h2 className="text-base font-black">الكورسات والتقدم</h2>
              <p className="text-[11px] text-muted font-bold mt-0.5">نسبة الإكمال محسوبة من الدروس المكتملة.</p>
            </div>
            {profile.courses.length === 0 ? (
              <p className="text-center text-muted font-bold py-12 text-sm">لم يشترك الطالب في أي كورس بعد.</p>
            ) : (
              <div className="divide-y divide-border-ui/40">
                {profile.courses.map((course: any) => (
                  <div key={course.id} className="px-5 py-4 space-y-2">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-black text-foreground">{course.title}</p>
                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                          course.status === "ACTIVE"
                            ? "bg-success-50 dark:bg-success-500/10 text-success-600 dark:text-success-400"
                            : "bg-warning-50 dark:bg-warning-500/10 text-warning-600 dark:text-warning-400"
                        }`}>
                          {course.status === "ACTIVE" ? "نشط" : course.status}
                        </span>
                      </div>
                      <div className="text-[11px] font-bold text-muted">
                        {course.completedLessons} / {course.totalLessons} درس • {fmtDuration(course.watchSeconds)}
                        {course.lastActivityAt ? ` • آخر نشاط ${fmtDate(course.lastActivityAt)}` : ""}
                      </div>
                    </div>
                    <div className="h-2 rounded-full bg-surface-hover overflow-hidden">
                      <div className="h-full rounded-full bg-primary-500 transition-all" style={{ width: `${course.progressPercent}%` }}></div>
                    </div>
                    <p className="text-[10px] font-black text-muted">{course.progressPercent}% مكتمل</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Payments */}
      {activeTab === "payments" && (
        <section className="bg-surface border border-border-ui rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-border-ui/60 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-black">سجل المدفوعات</h2>
              <p className="text-[11px] text-muted font-bold mt-0.5">
                {canViewPayments ? "كل الإيصالات لهذا الطالب — مع إمكانية معاينة الصورة." : "المبالغ وصور الإيصالات مخفية لعدم امتلاكك صلاحية إدارة الدفعات."}
              </p>
            </div>
            {!canViewPayments && (
              <span className="inline-flex items-center gap-1.5 text-[10px] font-black text-muted bg-surface-hover px-2 py-1 rounded-lg">
                <Lock className="w-3 h-3" /> مقيّد
              </span>
            )}
          </div>
          {profile.payments.length === 0 ? (
            <p className="text-center text-muted font-bold py-12 text-sm">لا توجد مدفوعات مسجلة لهذا الطالب.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-start min-w-[750px]">
                <thead>
                  <tr className="text-muted text-[11px] font-black border-b border-border-ui/60">
                    <th className="py-3 px-4 text-start">الكورس</th>
                    <th className="py-3 px-4 text-start">المبلغ</th>
                    <th className="py-3 px-4 text-start">تفاصيل الدفع</th>
                    <th className="py-3 px-4 text-start">التاريخ</th>
                    <th className="py-3 px-4 text-center">الإيصال</th>
                    <th className="py-3 px-4 text-center">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-ui/40">
                  {profile.payments.map((p: any) => {
                    const chip = statusChip(p.status);
                    const imageUrl = resolveStorageUrl(p.receiptImageUrl);
                    return (
                      <tr key={p.id} className="hover:bg-surface-hover/50 transition-colors">
                        <td className="py-3.5 px-4 text-xs font-bold text-foreground">{p.course?.title || "دورة"}</td>
                        <td className="py-3.5 px-4 text-sm font-black text-primary-700 dark:text-primary-400 tabular-nums">
                          {p.amount === null ? "——" : `${fmtMoney(Number(p.amount))} ج.م`}
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="text-[11px] font-bold text-foreground">
                            {p.paymentMethod === "INSTAPAY" ? "إنستا باي" : p.paymentMethod === "BANK_TRANSFER" ? "تحويل بنكي" : p.paymentMethod === "PAYMOB" ? "Paymob" : "فودافون كاش"}
                          </p>
                          <p className="text-[10px] font-bold text-muted mt-0.5" dir="ltr">{p.senderPhone || "—"}</p>
                          {p.referenceNumber && <p className="text-[10px] font-bold text-muted" dir="ltr">مرجع: {p.referenceNumber}</p>}
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="text-[11px] font-bold text-foreground">{fmtDate(p.createdAt)}</p>
                          {p.reviewedAt && <p className="text-[10px] font-bold text-muted mt-0.5">اعتماد: {fmtDate(p.reviewedAt)}</p>}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          {imageUrl ? (
                            <button
                              onClick={() => setSelectedImage(imageUrl)}
                              className="px-2.5 py-1.5 bg-primary-50 dark:bg-primary-500/10 hover:bg-primary-100 dark:hover:bg-primary-500/20 text-primary-700 dark:text-primary-400 border border-primary-200 dark:border-primary-500/30 rounded-lg text-[11px] font-bold transition-colors inline-flex items-center gap-1.5"
                            >
                              <Eye className="w-3.5 h-3.5" /> عرض
                            </button>
                          ) : (
                            <span className="text-muted text-[11px] font-bold">—</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${chip.cls}`}>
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

      {/* Progress */}
      {activeTab === "progress" && (
        <div className="space-y-4">
          {profile.courses.length === 0 ? (
            <p className="text-center text-muted font-bold py-12 text-sm">لا يوجد تقدم مسجل بعد.</p>
          ) : (
            profile.courses.map((course: any) => (
              <section key={course.id} className="bg-surface border border-border-ui rounded-2xl overflow-hidden">
                <div className="px-5 py-4 border-b border-border-ui/60 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-black">{course.title}</h2>
                    <p className="text-[11px] text-muted font-bold mt-0.5">
                      {course.completedLessons} / {course.totalLessons} درس • إجمالي المشاهدة {fmtDuration(course.watchSeconds)}
                    </p>
                  </div>
                  <span className="text-xs font-black text-primary-600 dark:text-primary-400">{course.progressPercent}%</span>
                </div>
                {course.lessons.length === 0 ? (
                  <p className="text-center text-muted font-bold py-8 text-xs">لا يوجد نشاط مشاهدة في هذا الكورس بعد.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-start min-w-[600px]">
                      <thead>
                        <tr className="text-muted text-[10px] font-black border-b border-border-ui/60">
                          <th className="py-2.5 px-4 text-start">الدرس</th>
                          <th className="py-2.5 px-4 text-center">وقت المشاهدة</th>
                          <th className="py-2.5 px-4 text-center">الحالة</th>
                          <th className="py-2.5 px-4 text-end">آخر نشاط</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border-ui/40">
                        {course.lessons.map((lesson: any) => (
                          <tr key={lesson.id} className="hover:bg-surface-hover/50 transition-colors">
                            <td className="py-3 px-4 text-xs font-bold text-foreground">{lesson.title}</td>
                            <td className="py-3 px-4 text-center text-xs font-bold tabular-nums text-muted">{fmtDuration(lesson.watchedSeconds)}</td>
                            <td className="py-3 px-4 text-center">
                              {lesson.completed ? (
                                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-success-50 dark:bg-success-500/10 text-success-600 dark:text-success-400">مكتمل</span>
                              ) : (
                                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-warning-50 dark:bg-warning-500/10 text-warning-600 dark:text-warning-400">قيد المشاهدة</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-end text-[11px] font-bold text-muted">{fmtDate(lesson.lastActivityAt)}</td>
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

      {/* Quizzes */}
      {activeTab === "quizzes" && (
        <section className="bg-surface border border-border-ui rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-border-ui/60">
            <h2 className="text-base font-black">نتائج الاختبارات</h2>
            <p className="text-[11px] text-muted font-bold mt-0.5">التصحيح اليدوي متاح من صفحة لوحة الاختبارات.</p>
          </div>
          {profile.quizzes.length === 0 ? (
            <p className="text-center text-muted font-bold py-12 text-sm">لم يقدم الطالب أي اختبار بعد.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-start min-w-[650px]">
                <thead>
                  <tr className="text-muted text-[11px] font-black border-b border-border-ui/60">
                    <th className="py-3 px-4 text-start">الاختبار</th>
                    <th className="py-3 px-4 text-start">الدرس</th>
                    <th className="py-3 px-4 text-center">الدرجة</th>
                    <th className="py-3 px-4 text-center">النقاط</th>
                    <th className="py-3 px-4 text-center">النتيجة</th>
                    <th className="py-3 px-4 text-end">التاريخ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-ui/40">
                  {profile.quizzes.map((q: any) => (
                    <tr key={q.id} className="hover:bg-surface-hover/50 transition-colors">
                      <td className="py-3.5 px-4 text-xs font-bold text-foreground">{q.title || "اختبار"}</td>
                      <td className="py-3.5 px-4 text-xs font-bold text-muted">{q.lessonTitle || "—"}</td>
                      <td className="py-3.5 px-4 text-center text-sm font-black tabular-nums">{q.score}%</td>
                      <td className="py-3.5 px-4 text-center text-xs font-bold tabular-nums text-muted">{q.earnedPoints} / {q.totalPoints}</td>
                      <td className="py-3.5 px-4 text-center">
                        {q.needsGrading ? (
                          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-warning-50 dark:bg-warning-500/10 text-warning-600 dark:text-warning-400">بانتظار التصحيح</span>
                        ) : q.passed ? (
                          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-success-50 dark:bg-success-500/10 text-success-600 dark:text-success-400">ناجح</span>
                        ) : (
                          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-danger-50 dark:bg-danger-500/10 text-danger-600 dark:text-danger-400">راسب</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-end text-[11px] font-bold text-muted">{fmtDate(q.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Interactions */}
      {activeTab === "interactions" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <section className="bg-surface border border-border-ui rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-border-ui/60 flex items-center justify-between gap-2">
              <h2 className="text-base font-black inline-flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-primary-500" /> التعليقات
              </h2>
              <span className="text-[11px] font-bold text-muted">{profile.interactions.comments.length} تعليق</span>
            </div>
            {profile.interactions.comments.length === 0 ? (
              <p className="text-center text-muted font-bold py-10 text-xs">لا توجد تعليقات.</p>
            ) : (
              <div className="divide-y divide-border-ui/40 max-h-[420px] overflow-y-auto">
                {profile.interactions.comments.map((c: any) => (
                  <div key={c.id} className="px-5 py-3.5">
                    <p className="text-xs font-bold text-foreground leading-relaxed">{c.content}</p>
                    <p className="text-[10px] font-bold text-muted mt-1">
                      {c.isReply ? "رد • " : ""}{c.lessonTitle || "درس"} • {fmtDate(c.createdAt)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <div className="space-y-4">
            <section className="bg-surface border border-border-ui rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-border-ui/60 flex items-center justify-between gap-2">
                <h2 className="text-base font-black inline-flex items-center gap-2">
                  <Star className="w-4 h-4 text-warning-500" /> التقييمات
                </h2>
                <span className="text-[11px] font-bold text-muted">{profile.interactions.reviews.length} تقييم</span>
              </div>
              {profile.interactions.reviews.length === 0 ? (
                <p className="text-center text-muted font-bold py-8 text-xs">لا توجد تقييمات.</p>
              ) : (
                <div className="divide-y divide-border-ui/40 max-h-[240px] overflow-y-auto">
                  {profile.interactions.reviews.map((r: any) => (
                    <div key={r.id} className="px-5 py-3.5">
                      <p className="text-xs font-bold text-warning-600 dark:text-warning-400">{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</p>
                      {r.comment && <p className="text-xs font-bold text-foreground mt-1 leading-relaxed">{r.comment}</p>}
                      <p className="text-[10px] font-bold text-muted mt-1">{r.courseTitle || "كورس"} • {fmtDate(r.createdAt)}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-surface border border-border-ui rounded-2xl px-5 py-4 flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-secondary-50 dark:bg-secondary-500/10 text-secondary-600 dark:text-secondary-400 flex items-center justify-center">
                <ThumbsUp className="w-4.5 h-4.5" />
              </span>
              <div>
                <p className="text-lg font-black tabular-nums">{profile.interactions.likesCount}</p>
                <p className="text-[10px] font-bold text-muted">إعجاب بالدروس</p>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* Image Preview Modal */}
      {selectedImage && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-6" onClick={() => setSelectedImage(null)}>
          <div className="relative max-w-3xl w-full bg-surface border border-border-ui rounded-2xl p-4 overflow-hidden shadow-2xl space-y-4 text-foreground" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center px-4 pt-2 border-b border-border-ui/50 pb-3">
              <h3 className="text-base font-black">معاينة إيصال التحويل</h3>
              <button onClick={() => setSelectedImage(null)} className="w-9 h-9 flex items-center justify-center text-muted hover:text-foreground bg-surface hover:bg-surface-hover rounded-full transition-all shadow-sm">
                ✕
              </button>
            </div>
            <div className="max-h-[75vh] overflow-y-auto flex items-center justify-center rounded-xl bg-background border border-border-ui p-2">
              <img src={selectedImage} alt="إيصال الدفع" className="max-w-full h-auto rounded-xl object-contain shadow-sm" />
            </div>
          </div>
        </div>
      )}

      {!canViewPayments && activeTab === "payments" && (
        <p className="text-[10px] font-bold text-muted inline-flex items-center gap-1.5">
          <User className="w-3 h-3" /> للاطلاع على المبالغ وصور الإيصالات، يلزم صلاحية إدارة الدفعات.
        </p>
      )}
    </div>
  );
}
