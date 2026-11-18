import test from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { DashboardBrandBand } from "./DashboardBrandBand";

test("renders dashboard brand band with primary-950 and semantic metric strip", () => {
  const html = renderToStaticMarkup(
    <DashboardBrandBand
      title="صباح الخير، أحمد"
      description="هذه أهم الأرقام التي تحتاجها اليوم."
      metrics={[{ label: "الطلاب النشطون", value: "18,420" }]}
    />
  );
  assert.match(html, /bg-primary-950/);
  assert.match(html, /aria-label="ملخص الإحصائيات"/);
  assert.doesNotMatch(html, /glass-card/);
});
