import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import test from "node:test";
import { TeacherReports, type ReportData } from "./TeacherReports";

const empty: ReportData = { overview: {}, monthlyRevenue: [{ month: "2026-11", revenue: 0 }] };

test("a report distinguishes zero activity from missing performance data", () => {
  const html = renderToStaticMarkup(<TeacherReports report={empty} reviews={null} onRetryReviews={() => {}} />);
  assert.match(html, /0 ج.م/);
  assert.match(html, /لا توجد محاولات اختبار بعد/);
  assert.match(html, /تعذّر تحميل آراء الطلاب/);
  assert.doesNotMatch(html, /undefined|NaN|width:4%/);
});

test("course rows keep the metrics and link to the existing course detail", () => {
  const html = renderToStaticMarkup(<TeacherReports report={{
    overview: { quizAttempts: 4, quizPassRate: 75, reviewCount: 1 },
    courses: [{ id: "course-one", title: "أساسيات الرياضيات", revenue: 1550.5, activeStudents: 32, completionRate: 50 }],
  }} reviews={[]} onRetryReviews={() => {}} />);
  assert.match(html, /href="\/dashboard\/courses\/course-one"/);
  assert.match(html, /1,550.5 ج.م/);
  assert.match(html, /50%/);
  assert.match(html, /75%/);
  assert.match(html, /ابحث باسم الكورس/);
});
