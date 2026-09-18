import test from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { PricingMatrix } from "./PricingMatrix";

test("renders pricing matrix with aria-pressed toggle, plan headings, and no hover-translate", () => {
  const dummyPlans = [
    {
      name: "الباقة التجريبية",
      price: "0",
      desc: "تجربة 7 أيام",
      features: ["ميزة 1", "ميزة 2"],
      cta: "ابدأ الآن",
      href: "/register?plan=FREE",
    },
    {
      name: "الباقة الاحترافية",
      priceMonthly: "999",
      priceYearly: "9,990",
      desc: "أقوى باقة",
      features: ["ميزة أ", "ميزة ب"],
      cta: "اشترك الآن",
      href: "/register?plan=PRO",
      featured: true,
    },
  ];

  const html = renderToStaticMarkup(
    <PricingMatrix
      plans={dummyPlans}
      billingCycle="yearly"
      onBillingCycleChange={() => {}}
    />
  );

  assert.match(html, /aria-pressed="true"/);
  assert.match(html, /<h3[^>]*>الباقة التجريبية<\/h3>/);
  assert.match(html, /الأكثر اختياراً/);
  assert.doesNotMatch(html, /hover:-translate-y/);
  assert.doesNotMatch(html, /lg:-translate-y/);
});
