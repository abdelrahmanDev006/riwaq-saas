"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, BookOpen, Search, Users, Wallet } from "lucide-react";
import PaginationBar from "./PaginationBar";
import Button from "./ui/Button";
import { MetricStrip } from "./ui/MetricStrip";
import StarRating from "./ui/StarRating";

interface Overview {
  totalRevenue?: number;
  approvedPayments?: number;
  pendingPayments?: number;
  pendingRevenue?: number;
  totalStudents?: number;
  newStudentsThisMonth?: number;
  activeEnrollments?: number;
  academyTotalWatchedSeconds?: number;
  totalWatchMinutes?: number;
  lessonCompletions?: number;
  quizPassRate?: number;
  quizAttempts?: number;
  averageScore?: number;
  needsGrading?: number;
  averageRating?: number;
  reviewCount?: number;
}

interface CourseReport {
  id: string;
  title: string;
  revenue?: number;
  activeStudents?: number;
  students?: number;
  completionRate?: number;
  quizPassRate?: number | null;
  ratingCount?: number;
  averageRating?: number;
  ratingAvg?: number;
}

export interface ReportData {
  canViewFinancials?: boolean;
  overview: Overview;
  monthlyRevenue?: { month: string; revenue: number }[];
  monthlyEnrollments?: { month: string; enrollments: number }[];
  paymentBreakdown?: { status: string; count: number; amount: number }[];
  ratingDistribution?: { rating: number; _count: { _all: number } }[];
  courses?: CourseReport[];
}

export interface ReportReview {
  id: string;
  rating: number;
  studentName?: string;
  student?: { firstName: string; lastName: string };
  course?: { title: string };
  comment?: string | null;
}

const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const monthFormat = new Intl.DateTimeFormat("ar-EG-u-nu-latn", { month: "short", year: "numeric", timeZone: "UTC" });
const amount = (value = 0) => `${number.format(value)} ج.م`;
const percent = (value = 0) => Math.min(100, Math.max(0, value));
const studentsIn = (course: CourseReport) => course.activeStudents ?? course.students ?? 0;

const paymentLabels: Record<string, string> = {
  APPROVED: "معتمدة",
  PENDING: "قيد المراجعة",
  REJECTED: "مرفوضة",
  REFUNDED: "تسويات سابقة",
};

const courseSorts = {
  revenue: { label: "الأعلى تحصيلًا", value: (course: CourseReport) => course.revenue ?? 0 },
  students: { label: "الأكثر اشتراكًا", value: studentsIn },
  completion: { label: "الأعلى إكمالًا", value: (course: CourseReport) => course.completionRate ?? 0 },
};

const reportSections = [
  ["activity", "التحصيل والاشتراكات"],
  ["courses", "أداء الكورسات"],
  ["assessments", "الاختبارات والتقييمات"],
] as const;

function MonthlyActivity({ report }: { report: ReportData }) {
  const [view, setView] = useState<"revenue" | "enrollments">("revenue");
  const showFinancials = report.canViewFinancials !== false;
  const isRevenue = showFinancials && view === "revenue";
  const points = isRevenue
    ? (report.monthlyRevenue ?? []).map(({ month, revenue }) => ({ month, value: revenue }))
    : (report.monthlyEnrollments ?? []).map(({ month, enrollments }) => ({ month, value: enrollments }));
  const maximum = Math.max(1, ...points.map((point) => point.value));

  return (
    <div className="min-w-0 rounded-2xl border border-border-ui bg-surface p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="text-lg font-black text-foreground">آخر 6 شهور</h3>
          <p className="mt-1 text-sm text-muted">
            {isRevenue ? "قيمة الإيصالات المعتمدة حسب شهر تقديمها" : "الاشتراكات في الكورسات حسب شهر بدايتها"}
          </p>
        </div>
        <div role="group" aria-label="مؤشر النشاط الشهري" className="flex gap-1 rounded-lg bg-surface-hover p-1" hidden={!showFinancials}>
          {([["revenue", "التحصيل"], ["enrollments", "الاشتراكات"]] as const).map(([value, label]) => (
            <button
              type="button"
              key={value}
              aria-pressed={view === value}
              onClick={() => setView(value)}
              className="rounded-md px-2.5 py-2 text-sm font-bold text-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary-500 aria-pressed:bg-surface aria-pressed:text-foreground aria-pressed:shadow-xs"
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {points.length ? (
        <ul className="mt-5 space-y-3" aria-label={isRevenue ? "التحصيل حسب الشهر" : "الاشتراكات حسب الشهر"}>
          {points.map(({ month, value }, index) => (
            <li key={month} className="grid grid-cols-[minmax(4.75rem,auto)_minmax(0,1fr)_auto] items-center gap-2 text-sm sm:gap-4">
              <span className="text-muted">{monthFormat.format(new Date(`${month}-01T00:00:00Z`))}</span>
              <span className="h-2.5 overflow-hidden rounded-full bg-surface-hover" aria-hidden="true">
                <span
                  className={`block h-full rounded-full ${index === points.length - 1 ? "bg-primary-600" : "bg-primary-400/65"}`}
                  style={{ width: `${(value / maximum) * 100}%` }}
                />
              </span>
              <bdi className="font-bold tabular-nums text-foreground">
                {isRevenue ? amount(value) : number.format(value)}
              </bdi>
            </li>
          ))}
        </ul>
      ) : <p className="mt-5 text-sm text-muted">لا توجد بيانات شهرية متاحة.</p>}
    </div>
  );
}

const coursePageSize = 6;

function CourseReports({ courses, showFinancials }: { courses: CourseReport[]; showFinancials: boolean }) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<keyof typeof courseSorts>(showFinancials ? "revenue" : "students");
  const effectiveSort = !showFinancials && sort === "revenue" ? "students" : sort;
  const [page, setPage] = useState(1);
  const matching = courses
    .filter((course) => course.title.toLocaleLowerCase("ar").includes(query.trim().toLocaleLowerCase("ar")))
    .sort((a, b) => courseSorts[effectiveSort].value(b) - courseSorts[effectiveSort].value(a));
  const currentPage = Math.min(page, Math.max(1, Math.ceil(matching.length / coursePageSize)));

  return (
    <section id="report-courses" aria-labelledby="report-courses-heading" className="scroll-mt-28 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="report-courses-heading" className="text-xl font-black text-foreground">أداء الكورسات</h2>
          <p className="mt-1 text-sm text-muted">قارن الكورسات المنشورة، وافتح أي كورس لو محتاج تفاصيل الطلاب والدروس.</p>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <label className="relative min-w-0 flex-1 sm:w-52">
            <span className="sr-only">ابحث باسم الكورس</span>
            <Search aria-hidden="true" className="absolute start-3 top-3 size-4 text-muted" />
            <input
              type="search"
              className="field-input w-full ps-9"
              placeholder="ابحث باسم الكورس"
              value={query}
              onChange={(event) => { setQuery(event.target.value); setPage(1); }}
            />
          </label>
          <select
            aria-label="ترتيب الكورسات"
            className="field-input w-auto"
            value={effectiveSort}
            onChange={(event) => { setSort(event.target.value as keyof typeof courseSorts); setPage(1); }}
          >
            {Object.entries(courseSorts).filter(([key]) => showFinancials || key !== "revenue").map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </div>
      </div>
      <div className="rounded-2xl border border-border-ui bg-surface">
        {matching.length ? (
          <ul className="divide-y divide-border-ui">
            {matching.slice((currentPage - 1) * coursePageSize, currentPage * coursePageSize).map((course) => (
              <li key={course.id} className="grid gap-3 p-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,2fr)] lg:items-center lg:gap-6 lg:px-5">
                <Link
                  href={`/dashboard/courses/${encodeURIComponent(course.id)}`}
                  className="flex min-w-0 items-center justify-between gap-2 rounded-sm font-bold text-foreground hover:text-primary-600 focus-visible:outline-2 focus-visible:outline-primary-500 lg:justify-start"
                >
                  <span className="break-words [overflow-wrap:anywhere]">{course.title}</span>
                  <ArrowLeft aria-hidden="true" className="size-4 shrink-0 text-primary-500" />
                </Link>
                <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                  {showFinancials && <div><dt className="text-muted">التحصيل</dt><dd className="font-bold tabular-nums"><bdi>{amount(course.revenue)}</bdi></dd></div>}
                  <div><dt className="text-muted">اشتراكات الكورس</dt><dd className="font-bold tabular-nums">{number.format(studentsIn(course))}</dd></div>
                  <div>
                    <dt className="text-muted">إكمال الدروس</dt>
                    <dd className="font-bold tabular-nums">
                      {studentsIn(course) > 0 ? `${percent(course.completionRate)}%` : "—"}
                    </dd>
                  </div>
                  <div><dt className="text-muted">التقييم</dt><dd className="font-bold tabular-nums">
                    {course.ratingCount ? `${number.format(course.averageRating ?? course.ratingAvg ?? 0)} / 5` : "—"}
                  </dd></div>
                </dl>
              </li>
            ))}
          </ul>
        ) : (
          <p className="p-5 text-sm text-muted">{courses.length ? "مفيش كورسات مطابقة للبحث." : "لسه مفيش كورسات منشورة."}</p>
        )}
      </div>
      <PaginationBar meta={{ page: currentPage, limit: coursePageSize, total: matching.length }} onPageChange={setPage} />
    </section>
  );
}

export function TeacherReports({ report, reviews, onRetryReviews }: {
  report: ReportData;
  reviews: ReportReview[] | null;
  onRetryReviews: () => void;
}) {
  const o = report.overview;
  const watchMinutes = o.totalWatchMinutes ?? Math.round((o.academyTotalWatchedSeconds ?? 0) / 60);
  const watchTime = watchMinutes < 60
    ? `${number.format(watchMinutes)} دقيقة`
    : `${number.format(watchMinutes / 60)} ساعة`;
  const distribution = new Map(report.ratingDistribution?.map(({ rating, _count }) => [rating, _count._all]));
  const reviewCount = o.reviewCount ?? 0;
  const showFinancials = report.canViewFinancials !== false;
  const hasQuizAttempts = (o.quizAttempts ?? 0) > 0;

  return (
    <div className="min-w-0 space-y-9">
      <nav aria-label="أقسام التقرير" className="flex flex-wrap gap-x-5 gap-y-2 border-b border-border-ui pb-3 text-sm font-bold">
        {reportSections.map(([id, label]) => (
          <a key={id} href={`#report-${id}`} className="rounded-sm px-1 py-1 text-muted hover:text-primary-600 focus-visible:outline-2 focus-visible:outline-primary-500">{id === "activity" && !showFinancials ? "الاشتراكات" : label}</a>
        ))}
      </nav>

      <MetricStrip ariaLabel="ملخص الأكاديمية" items={[
        ...(showFinancials ? [{ label: "التحصيل المعتمد", value: <bdi>{amount(o.totalRevenue)}</bdi>, hint: `${number.format(o.approvedPayments ?? 0)} إيصال معتمد`, icon: <Wallet aria-hidden="true" className="size-4 text-primary-500" /> }] : []),
        { label: "الطلاب المسجّلون", value: number.format(o.totalStudents ?? 0), hint: `${number.format(o.newStudentsThisMonth ?? 0)} طالب جديد الشهر ده`, icon: <Users aria-hidden="true" className="size-4 text-primary-500" /> },
        { label: "اشتراكات الكورسات النشطة", value: number.format(o.activeEnrollments ?? 0), hint: "اشتراكات الكورسات الكاملة", icon: <BookOpen aria-hidden="true" className="size-4 text-primary-500" /> },
        { label: "إجمالي المشاهدة", value: watchTime, hint: `${number.format(o.lessonCompletions ?? 0)} مرة إكمال درس` },
      ]} />

      <section id="report-activity" aria-labelledby="report-activity-heading" className="scroll-mt-28 space-y-4">
        <h2 id="report-activity-heading" className="text-xl font-black text-foreground">{showFinancials ? "التحصيل والاشتراكات" : "الاشتراكات"}</h2>
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
          <MonthlyActivity report={report} />
          {showFinancials && <div className="min-w-0 rounded-2xl border border-border-ui bg-surface p-4 sm:p-6">
            <h3 className="text-lg font-black text-foreground">متابعة الإيصالات</h3>
            <p className="mt-1 text-sm text-muted">القيمة وعدد الإيصالات في كل حالة</p>
            <dl className="mt-4 divide-y divide-border-ui">
              {(report.paymentBreakdown?.length ? report.paymentBreakdown : [
                { status: "PENDING", count: o.pendingPayments ?? 0, amount: o.pendingRevenue ?? 0 },
              ]).map((payment) => (
                <div key={payment.status} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-3">
                  <dt className="text-sm font-bold text-foreground">{paymentLabels[payment.status] ?? payment.status}</dt>
                  <dd className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="text-xs tabular-nums text-muted">{number.format(payment.count)} إيصال</span>
                    <bdi className="text-sm font-bold tabular-nums text-foreground">{amount(payment.amount)}</bdi>
                  </dd>
                </div>
              ))}
            </dl>
          </div>}
        </div>
      </section>

      <CourseReports courses={report.courses ?? []} showFinancials={showFinancials} />

      <section id="report-assessments" aria-labelledby="report-assessments-heading" className="scroll-mt-28 space-y-4">
        <h2 id="report-assessments-heading" className="text-xl font-black text-foreground">الاختبارات والتقييمات</h2>
        <div className="grid gap-4 xl:grid-cols-2">
          <div className="min-w-0 rounded-2xl border border-border-ui bg-surface p-4 sm:p-6">
            <h3 className="text-lg font-black text-foreground">أداء الاختبارات</h3>
            {hasQuizAttempts ? (
              <MetricStrip className="mt-3" columns={2} items={[
                { label: "نسبة النجاح", value: `${percent(o.quizPassRate)}%` },
                { label: "متوسط الدرجة", value: `${percent(o.averageScore)}%` },
                { label: "محاولات الاختبار", value: number.format(o.quizAttempts ?? 0) },
                { label: "بانتظار التصحيح", value: number.format(o.needsGrading ?? 0), tone: "warning" },
              ]} />
            ) : <p className="mt-3 text-sm text-muted">لا توجد محاولات اختبار بعد.</p>}
          </div>
          <div className="min-w-0 rounded-2xl border border-border-ui bg-surface p-4 sm:p-6">
            <h3 className="text-lg font-black text-foreground">تقييمات الكورسات</h3>
            {reviewCount ? (
              <>
                <p className="mt-2 text-sm text-muted"><bdi className="me-2 text-xl font-black text-foreground">{number.format(o.averageRating ?? 0)} / 5</bdi>{number.format(reviewCount)} تقييم</p>
                <ul className="mt-3 space-y-2" aria-label="توزيع التقييمات">
                  {[5, 4, 3, 2, 1].map((rating) => {
                    const count = distribution.get(rating) ?? 0;
                    return (
                      <li key={rating} className="grid grid-cols-[4.25rem_minmax(0,1fr)_auto] items-center gap-3 text-sm">
                        <span className="text-muted">{rating} من 5</span>
                        <span aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-surface-hover">
                          <span className="block h-full rounded-full bg-primary-500" style={{ width: `${percent(count * 100 / reviewCount)}%` }} />
                        </span>
                        <bdi className="tabular-nums text-foreground">{number.format(count)}</bdi>
                      </li>
                    );
                  })}
                </ul>
              </>
            ) : <p className="mt-3 text-sm text-muted">لا توجد تقييمات للكورسات بعد.</p>}
          </div>
        </div>

        <div className="rounded-2xl border border-border-ui bg-surface p-4 sm:p-6">
          <h3 className="text-lg font-black text-foreground">آخر آراء الطلاب</h3>
          {reviews === null ? (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <p role="status" className="text-sm text-muted">تعذّر تحميل آراء الطلاب.</p>
              <Button variant="outline" size="sm" onClick={onRetryReviews}>حاول تاني</Button>
            </div>
          ) : reviews.length ? (
            <ul className="mt-3 divide-y divide-border-ui">
              {reviews.map((review) => (
                <li key={review.id} className="space-y-2 py-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="break-words text-sm font-bold text-foreground">{review.studentName || (review.student ? `${review.student.firstName} ${review.student.lastName}` : "طالب")}</p>
                      {review.course && <p className="break-words text-sm text-muted">{review.course.title}</p>}
                    </div>
                    <StarRating value={review.rating} size={14} />
                  </div>
                  {review.comment && <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-muted">{review.comment}</p>}
                </li>
              ))}
            </ul>
          ) : <p className="mt-3 text-sm text-muted">لا توجد آراء من الطلاب بعد.</p>}
        </div>
      </section>
    </div>
  );
}
