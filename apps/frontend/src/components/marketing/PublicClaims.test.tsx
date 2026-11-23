import assert from "node:assert/strict";
import test from "node:test";
import { act } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { MarketingHero } from "./MarketingHero";
import { FeatureRows } from "./FeatureRows";
import { TrustStrip } from "./TrustStrip";
import { Testimonials } from "./Testimonials";
import { MarketingFooter } from "./MarketingFooter";
import { MarketingFaq } from "./MarketingFaq";
import { HowItWorks } from "./HowItWorks";
import { TeacherProof, type TopTeacherItem } from "./TeacherProof";
import AuthShell from "../AuthShell";
import AuthForm from "../AuthForm";
import HomePage from "../../app/page";
import SecureVideoPlayer from "../SecureVideoPlayer";
import { withRenderedDom } from "../test-utils/dom";

const text = (element: React.ReactNode) => {
  const dom = new JSDOM(renderToStaticMarkup(element));
  try { return dom.window.document.body.textContent!; }
  finally { dom.window.close(); }
};
const teacher: TopTeacherItem = { tenantId: "t1", academyName: "أكاديمية الاختبار", subdomain: "test", teacher: { firstName: "أحمد", lastName: "محمد", avatarUrl: null }, teacherName: "أحمد محمد", totalCourses: 2, totalStudents: 3, avgRating: 0, totalReviews: 0, featuredCourses: [] };

test("zero reviews never supplies a perfect teacher rating, including stale rating data", () => {
  for (const avgRating of [0, 5]) {
    const rendered = text(<TeacherProof teachers={[{ ...teacher, avgRating }]} />);
    assert.doesNotMatch(rendered, /5\.0/);
    assert.match(rendered, /لا توجد تقييمات بعد/);
  }
});
test("reviewed teachers retain the public review aggregate", () => {
  const rendered = text(<TeacherProof teachers={[{ ...teacher, avgRating: 4.2, totalReviews: 6 }]} />);
  assert.match(rendered, /4\.2/);
  assert.match(rendered, /6 تقييم/);
  assert.doesNotMatch(rendered, /مبيعات بمئات الآلاف/);
});
for (const [name, element] of [
  ["hero", <MarketingHero />], ["features", <FeatureRows />], ["FAQ", <MarketingFaq />],
  ["auth", <AuthShell title="حسابك" subtitle="دخول">حساب</AuthShell>],
] as const) test(`${name} describes watermark/access controls without claiming universal capture prevention`, () => {
  const rendered = text(element);
  assert.doesNotMatch(rendered, /DRM|OBS|تشفير متقدم|التشفير المتطورة|100%\s*مشفر|يمنع التسريب|لمنع تصوير الشاشة|مما يمنع تصوير الشاشة|حظر لقطات الشاشة|حظر تلقائي لأدوات/);
  assert.match(rendered, /علامة مائية/);
});
test("default social proof omits invented counts and attributed testimonials", () => {
  assert.doesNotMatch(text(<TrustStrip />), /350|25,000|4\.9|البطاقات البنكية/);
  assert.equal(renderToStaticMarkup(<Testimonials />), "");
  assert.doesNotMatch(text(<HomePage />), /350 أكاديمية/);
});
test("marketing explains manual student transfer, receipt upload and teacher review", () => {
  for (const element of [<MarketingHero key="hero" />, <FeatureRows key="features" />, <HowItWorks key="steps" />]) {
    const rendered = text(element);
    assert.doesNotMatch(rendered, /استلام فوري|تحويل لحظي|أموالك فوراً|الدفعات المباشرة فوراً/);
    assert.match(rendered, /إيصال/);
    assert.match(rendered, /مراجع/);
  }
  assert.match(text(<MarketingHero />), /نموذج توضيحي/);
});
test("public footer has actual policy links without an unsupported availability guarantee", () => {
  const dom = new JSDOM(renderToStaticMarkup(<MarketingFooter />));
  assert.doesNotMatch(dom.window.document.body.textContent!, /99\.9|24\/7/);
  for (const path of ["terms", "privacy", "payment-policy"]) assert.ok(dom.window.document.querySelector(`a[href="/${path}"]`));
  dom.window.close();
});
test("signup provides policy navigation without pretending to persist consent", () => {
  for (const isTenantDomain of [false, true]) {
    const dom = new JSDOM(renderToStaticMarkup(<AuthForm mode="REGISTER" isTenantDomain={isTenantDomain} />));
    for (const path of ["terms", "privacy", "payment-policy"]) assert.ok(dom.window.document.querySelector(`a[href="/${path}"]`));
    assert.equal(dom.window.document.querySelector('input[type="checkbox"]'), null);
    dom.window.close();
  }
});
test("player window blur and screenshot shortcut messages report actual browser events", async () => {
  await withRenderedDom(() => <SecureVideoPlayer src="/lesson.mp4" />, async window => {
    window.HTMLMediaElement.prototype.pause = () => {};
    await act(async () => window.dispatchEvent(new window.Event("blur")));
    assert.doesNotMatch(window.document.body.textContent!, /فتح برامج خارجية|تسجيل الشاشة/);
    assert.match(window.document.body.textContent!, /فقدان تركيز/);
    await act(async () => window.dispatchEvent(new window.Event("focus")));
    await act(async () => window.dispatchEvent(new window.KeyboardEvent("keydown", { key: "PrintScreen" })));
    assert.doesNotMatch(window.document.body.textContent!, /تم اكتشاف لقطة شاشة/);
    assert.match(window.document.body.textContent!, /اختصار/);
  });
});
test("quiz marketing distinguishes automatic choice grading from manual essay review", () => {
  const rendered = text(<FeatureRows />);
  assert.match(rendered, /اختيار/);
  assert.match(rendered, /مقالية.*مراجعة يدوية/);
  assert.doesNotMatch(rendered, /دون جهد يدوي/);
});
