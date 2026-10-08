import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import HomePage from "../../app/page";
import PricingPage from "../../app/pricing/page";
import AuthShell from "../AuthShell";
import SubscriptionPage from "../../app/[tenant]/dashboard/subscription/page";
import api from "../../lib/api";
import { withRenderedDom } from "../test-utils/dom";

for (const [name, page] of [["homepage", <HomePage />], ["pricing", <PricingPage />]] as const) test(`${name} trial catalogue advertises ULTRA resources and exact feature deadline`, () => {
  const dom = new JSDOM(renderToStaticMarkup(page));
  const title = name === "homepage"
    ? Array.from(dom.window.document.querySelectorAll("p")).find(p => p.textContent?.includes("ابدأ الآن تجربتك المجانية"))
    : Array.from(dom.window.document.querySelectorAll("h3")).find(h => h.textContent === "التجربة المجانية");
  assert.ok(title);
  const card = name === "homepage" ? title.textContent! : title.parentElement!.textContent!;
  assert.match(card, /ULTRA/); assert.match(card, /20 دورة/); assert.match(card, /1000 طالب/);
  assert.match(card, /الموعد/); assert.doesNotMatch(card, /50 طالب|واحد/);
  dom.window.close();
});
test("authentication shell gives support navigation without a 24/7 promise", () => {
  const html = renderToStaticMarkup(<AuthShell title="دخول" subtitle="حسابك">الدخول</AuthShell>);
  assert.doesNotMatch(html, /24\/7/);
});

for (const isTrialActive of [true, false]) test(`subscription overview uses actual trial entitlements: ${isTrialActive}`, async () => {
  const original = api.get;
  api.get = (async (url: string) => ({ data: url === "/subscription" ? {
    subscription: { plan: "FREE", status: isTrialActive ? "TRIAL" : "ACTIVE", trialEndsAt: "2026-10-15T12:00:00Z" },
    isTrialActive, effectivePlan: isTrialActive ? "ULTRA" : "FREE", planLimits: { maxCourses: isTrialActive ? 20 : 1, maxStudents: isTrialActive ? 1000 : 50 },
    lifecycle: {},
  } : url.endsWith("payments") ? { payments: [] } : { settings: {} } })) as typeof api.get;
  try { await withRenderedDom(() => <SubscriptionPage />, async window => {
    const currentTitle = Array.from(window.document.querySelectorAll("h2")).find(h => h.textContent === "التجربة المجانية");
    assert.ok(currentTitle, "billing name is preserved");
    const overview = currentTitle.closest(".bg-surface")!.textContent!;
    assert.match(overview, isTrialActive ? /ULTRA/ : /FREE/);
    assert.match(overview, isTrialActive ? /20 دورة.*1000 طالب/ : /1 دورة.*50 طالب/);
    if (isTrialActive) assert.match(overview, /الموعد المحدد/);
  }); } finally { api.get = original; }
});
