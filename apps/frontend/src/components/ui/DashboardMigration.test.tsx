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
