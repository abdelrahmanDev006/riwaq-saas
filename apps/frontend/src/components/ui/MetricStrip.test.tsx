import test from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { MetricStrip } from "./MetricStrip";

test("renders cardless metrics with semantic list markup", () => {
  const html = renderToStaticMarkup(
    <MetricStrip
      ariaLabel="ملخص الأداء"
      items={[
        { label: "الطلاب النشطون", value: "18,420", delta: "↑ 12%", tone: "positive" },
        { label: "نسبة الإكمال", value: "92%", hint: "آخر 30 يومًا" },
      ]}
    />
  );

  assert.match(html, /role="list"/);
  assert.match(html, /aria-label="ملخص الأداء"/);
  assert.equal((html.match(/role="listitem"/g) ?? []).length, 2);
  assert.doesNotMatch(html, /glass-card|shadow-xl|rounded-2xl/);
});
