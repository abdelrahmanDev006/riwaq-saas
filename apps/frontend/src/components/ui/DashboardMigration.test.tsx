import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("dashboard overview and analytics pages use cardless metrics without glass decoration", () => {
  for (const file of [
    "../../app/[tenant]/dashboard/page.tsx",
    "../../app/[tenant]/dashboard/analytics/page.tsx",
  ]) {
    const source = readFileSync(new URL(file, import.meta.url), "utf8");
    assert.match(source, /MetricStrip|DashboardBrandBand/);
    assert.doesNotMatch(source, /glass-card|animate-float|hover:-translate-y/);
  }
});

test("tenant operational index pages use PageHeader and DataTableShell without glass decoration", () => {
  const tablePages = [
    "../../app/[tenant]/dashboard/students/page.tsx",
    "../../app/[tenant]/dashboard/instructors/page.tsx",
    "../../app/[tenant]/dashboard/quizzes/page.tsx",
    "../../app/[tenant]/dashboard/coupons/page.tsx",
  ];
  for (const file of tablePages) {
    const source = readFileSync(new URL(file, import.meta.url), "utf8");
    assert.match(source, /PageHeader/);
    assert.match(source, /DataTableShell/);
    assert.doesNotMatch(source, /glass-card|animate-float|hover:-translate-y/);
  }

  const coursesSource = readFileSync(new URL("../../app/[tenant]/dashboard/courses/page.tsx", import.meta.url), "utf8");
  assert.match(coursesSource, /PageHeader/);
  assert.doesNotMatch(coursesSource, /glass-card|animate-float|hover:-translate-y/);
});

test("tenant detail, settings, subscription, and support workflows use shared headers without glass decoration", () => {
  const detailPages = [
    "../../app/[tenant]/dashboard/courses/[courseId]/page.tsx",
    "../../app/[tenant]/dashboard/students/[studentId]/page.tsx",
    "../../app/[tenant]/dashboard/settings/page.tsx",
    "../../app/[tenant]/dashboard/subscription/page.tsx",
    "../../app/[tenant]/dashboard/support/page.tsx",
    "../../app/[tenant]/dashboard/support/[ticketId]/page.tsx",
  ];
  for (const file of detailPages) {
    const source = readFileSync(new URL(file, import.meta.url), "utf8");
    assert.match(source, /PageHeader/);
    assert.doesNotMatch(source, /glass-card|animate-float|hover:-translate-y/);
  }
});

test("admin shell and overview pages use RiwaqLogo and MetricStrip without glass decoration", () => {
  const layoutSource = readFileSync(new URL("../../app/admin/layout.tsx", import.meta.url), "utf8");
  assert.match(layoutSource, /RiwaqLogo/);
  assert.doesNotMatch(layoutSource, /glass-card|animate-float|hover:-translate-y/);

  for (const file of [
    "../../app/admin/page.tsx",
    "../../app/admin/reports/page.tsx",
  ]) {
    const source = readFileSync(new URL(file, import.meta.url), "utf8");
    assert.match(source, /PageHeader/);
    assert.match(source, /MetricStrip/);
    assert.doesNotMatch(source, /glass-card|animate-float|hover:-translate-y/);
  }
});

test("admin operational pages use PageHeader and DataTableShell without glass decoration", () => {
  const listPages = [
    "../../app/admin/tenants/page.tsx",
    "../../app/admin/finance/page.tsx",
    "../../app/admin/subscriptions/page.tsx",
    "../../app/admin/support/page.tsx",
  ];
  for (const file of listPages) {
    const source = readFileSync(new URL(file, import.meta.url), "utf8");
    assert.match(source, /PageHeader/);
    assert.match(source, /DataTableShell/);
    assert.doesNotMatch(source, /glass-card|animate-float|hover:-translate-y/);
  }

  const detailAndSettings = [
    "../../app/admin/support/[ticketId]/page.tsx",
    "../../app/admin/settings/page.tsx",
  ];
  for (const file of detailAndSettings) {
    const source = readFileSync(new URL(file, import.meta.url), "utf8");
    assert.match(source, /PageHeader/);
    assert.doesNotMatch(source, /glass-card|animate-float|hover:-translate-y/);
  }
});



