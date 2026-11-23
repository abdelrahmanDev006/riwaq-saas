import assert from "node:assert/strict";
import test from "node:test";
import { act } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { PathParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import HomePage from "../../app/page";
import TenantPage from "../../app/[tenant]/page";
import SettingsPage from "../../app/[tenant]/dashboard/settings/page";
import CourseBuilder from "../../app/[tenant]/dashboard/courses/[courseId]/page";
import EnrollmentCheckout from "../EnrollmentCheckout";
import LessonCheckoutModal from "../LessonCheckoutModal";
import api from "../../lib/api";
import { withRenderedDom } from "../test-utils/dom";

test("homepage structured FAQ describes actual protection and payment workflow", () => {
  const dom = new JSDOM(renderToStaticMarkup(<HomePage />));
  const json = JSON.parse(dom.window.document.querySelector('script[type="application/ld+json"]')!.textContent!);
  const faq = JSON.stringify(json["@graph"].find((node: { "@type": string }) => node["@type"] === "FAQPage"));
  assert.doesNotMatch(faq, /تشفير البث|لمنع برامج تسجيل الشاشة|أقل من دقيقة/);
  assert.match(faq, /إيصال/); assert.match(faq, /مراجع/);
  dom.window.close();
});
test("academy storefront exposes policies and truthful manual payment FAQ", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = (async () => new Response(JSON.stringify({ tenant: { name: "أكاديمية الاختبار", subdomain: "academy", teacher: null, courses: [] } }), { status: 200 })) as typeof fetch;
  try {
    const dom = new JSDOM(renderToStaticMarkup(await TenantPage({ params: Promise.resolve({ tenant: "academy" }) })));
    for (const path of ["terms", "privacy", "refund"]) assert.ok(dom.window.document.querySelector(`footer a[href="/${path}"]`));
    assert.doesNotMatch(dom.window.document.body.textContent!, /بوابات الدفع الإلكترونية المعتمدة/);
    assert.match(dom.window.document.body.textContent!, /مراجعة الإيصال واعتماده/);
    dom.window.close();
  } finally { globalThis.fetch = original; }
});
test("teacher gateway settings describe present unavailability without an invented commercial approval", async () => {
  const original = api.get;
  api.get = (async (url: string) => ({ data: url === "/auth/me" ? { user: { role: "TENANT_ADMIN" } } : { tenant: { name: "أكاديمية الاختبار", subdomain: "academy" }, user: {} } })) as typeof api.get;
  try { await withRenderedDom(() => <SettingsPage />, async window => {
    assert.match(window.document.body.textContent!, /غير متاح حالياً/);
    assert.doesNotMatch(window.document.body.textContent!, /إنهاء الاعتماد التجاري|تفعيل اشتراكاتهم تلقائياً فور نجاح/);
    assert.match(window.document.body.textContent!, /مراجعة/);
  }); } finally { api.get = original; }
});
test("course builder and preview describe watermark access controls without encryption/download guarantees", async () => {
  const original = api.get;
  api.get = (async (url: string) => ({ data: url === "/auth/me" ? { user: { role: "TENANT_ADMIN" } } : url === "/courses/c1" ? {
    course: { id: "c1", title: "اختبار", description: "", price: 100, modules: [{ id: "m1", title: "الوحدة", lessons: [{ id: "l1", title: "الدرس", videoUrl: "videos/lesson.mp4", isPublished: true }] }] },
  } : url.endsWith("stream-url") ? { streamUrl: "/lesson.mp4" } : { planLimits: {}, attachments: [] } })) as typeof api.get;
  try { await withRenderedDom(() => <PathParamsContext.Provider value={{ tenant: "academy", courseId: "c1" }}><CourseBuilder /></PathParamsContext.Provider>, async window => {
    assert.doesNotMatch(window.document.body.textContent!, /سيرفر مباشر مشفر/);
    const button = window.document.querySelector<HTMLButtonElement>('button[title="معاينة الفيديو مباشرة"]');
    assert.ok(button);
    await act(async () => button.click());
    assert.doesNotMatch(window.document.body.textContent!, /المشفر والمحمي ضد التحميل/);
    assert.match(window.document.body.textContent!, /علامة مائية/);
  }); } finally { api.get = original; }
});
test("manual checkout surfaces provide policies and keep disabled cards unavailable", async () => {
  const original = api.get;
  api.get = (async (url: string) => ({ data: url.endsWith("enrollment-status") ? {} : { settings: { paymobEnabled: false, instaPayId: "teacher@example.test", vodafoneCashNumber: "01000000000" } } })) as typeof api.get;
  try {
    for (const checkout of [<EnrollmentCheckout key="course" courseId="c1" coursePrice={100} tenantSubdomain="academy" />, <LessonCheckoutModal key="lesson" courseId="c1" lessonId="l1" lessonTitle="الدرس" lessonPrice={100} isOpen onClose={() => {}} />]) {
      await withRenderedDom(() => { localStorage.setItem("riwaq_role", "STUDENT"); return checkout; }, async window => {
        for (const path of ["terms", "privacy", "refund"]) assert.ok(window.document.querySelector(`a[href="/${path}"]`));
        assert.equal(Array.from(window.document.querySelectorAll("button")).filter(button => !button.disabled && /Paymob|دفع إلكتروني/.test(button.textContent || "")).length, 0);
        assert.match(window.document.body.textContent!, /تحويل/);
      });
    }
  } finally { api.get = original; }
});
