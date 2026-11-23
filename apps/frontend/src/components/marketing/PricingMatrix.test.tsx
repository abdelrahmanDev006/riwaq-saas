import test from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { PricingMatrix } from "./PricingMatrix";

test("shows the shared benefits once and the actual upgrades beside each annual price", () => {
  const html = renderToStaticMarkup(
    <PricingMatrix billingCycle="yearly" onBillingCycleChange={() => {}} />
  );

  assert.match(html, /aria-pressed="true"/);
  assert.match(html, /4,990/);
  assert.match(html, /9,990/);
  assert.match(html, /14,990/);
  assert.match(html, /كل مزايا الأساسية، بالإضافة إلى/);
  assert.match(html, /كل مزايا PRO، بالإضافة إلى/);
  assert.match(html, /بيع وحدات الكورس بسعر منفصل/);

  const [basic] = html.split("</article>", 1);
  assert.match(basic, /<article\b/);
  assert.match(basic, /كوبونات خصم/);
  assert.match(basic, /إضافة مدرسين مساعدين/);
  assert.equal(html.match(/كوبونات خصم/g)?.length, 1);
  assert.equal(html.match(/مدرسين مساعدين/g)?.length, 1);
  assert.doesNotMatch(html, /href="\/pricing"/);
  for (const plan of ["BASIC", "PRO", "ULTRA"]) {
    assert.ok(html.includes(`href="/register?plan=${plan}"`));
  }
});

test("academy cards show the current and selected plans with checkout buttons", () => {
  const html = renderToStaticMarkup(
    <PricingMatrix
      billingCycle="yearly"
      onBillingCycleChange={() => {}}
      selection={{ currentPlan: "BASIC", selectedPlan: "PRO", onSelectPlan: () => {} }}
    />
  );
  const [basic, pro, ultra] = html.split("</article>");
  assert.match(basic, /باقتك الحالية/);
  assert.match(basic, /جدّد الباقة/);
  assert.match(basic, /كوبونات خصم/);
  assert.match(pro, /aria-pressed="true"[^>]*>تم اختيار الباقة/);
  assert.match(ultra, /14,990/);
  assert.doesNotMatch(html, /\/register\?plan=|اسأل عن منصة خاصة|خصم 20%/);
});
