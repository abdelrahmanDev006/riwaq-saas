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
