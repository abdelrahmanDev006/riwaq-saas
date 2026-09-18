import test from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { MetricStrip } from "./MetricStrip";

test("inverse metric metadata uses AA-safe primary-50 on Royal Blue", () => {
  const html = renderToStaticMarkup(<MetricStrip inverse items={[{ label: "الطلاب", value: 42, delta: "+12%", hint: "هذا الشهر" }]} />);
  assert.equal((html.match(/text-primary-50/g) ?? []).length, 3);
  assert.doesNotMatch(html, /text-primary-(100|200)/);
  assert.match(html, /text-white/);
});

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
