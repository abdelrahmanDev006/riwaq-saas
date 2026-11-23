import test from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { act } from "react";
import api from "../lib/api";
import { loadTeacherOnboarding, onboardingSteps, type OnboardingData } from "../lib/teacherOnboarding";
import TeacherOnboarding, { TeacherOnboardingCard } from "./TeacherOnboarding";

const settings = { tenant: { name: "أكاديمية التجربة", subdomain: "academy" }, user: { id: "owner", phone: "01000000000" } };
const empty: OnboardingData = { ...settings, publishedCourses: 0, course: null };
const course = { id: "course-1", title: "دورتي", price: 0, isPublished: false, modules: [] };

test("a new academy gets honest progress and a next action without payment blocking free teaching", () => {
  const steps = onboardingSteps(empty);
  assert.equal(steps.filter(s => !s.optional && s.complete).length, 1);
  assert.equal(steps.find(s => s.id === "payment")?.optional, true);
  assert.equal(steps.find(s => s.id === "course")?.complete, false);
});

test("an empty lesson does not count as uploaded content and archived courses do not count", () => {
  const steps = onboardingSteps({ ...empty, course: { ...course, modules: [{ lessons: [{ videoUrl: "", description: "" }] }] } });
  assert.equal(steps.find(s => s.id === "lesson")?.complete, false);
  assert.equal(onboardingSteps({ ...empty, course: { ...course, isArchived: true } }).find(s => s.id === "course")?.complete, false);
});

test("paid modules or lessons require a receiving method even when the course itself is free", () => {
  for (const modules of [
    [{ isIndependentlyPurchasable: true, price: 100, lessons: [] }],
    [{ lessons: [{ price: 50, isAvailableIndividually: true, videoUrl: "video.mp4" }] }],
  ]) {
    const steps = onboardingSteps({ ...empty, course: { ...course, modules } });
    assert.equal(steps.find(s => s.id === "payment")?.optional, false);
    assert.equal(steps.find(s => s.id === "payment")?.complete, false);
  }
});

test("saved receiving methods and real lesson content update progress automatically", () => {
  const steps = onboardingSteps({ ...empty, tenant: { ...settings.tenant, instaPayId: "teacher@instapay" }, course: { ...course, price: 100, modules: [{ lessons: [{ videoUrl: "video.mp4" }] }] } });
  assert.equal(steps.find(s => s.id === "payment")?.complete, true);
  assert.equal(steps.find(s => s.id === "lesson")?.complete, true);
  assert.equal(steps.find(s => s.id === "publish")?.complete, false);
});

test("loader uses the server-wide publication count, not only the latest courses", async () => {
  const calls: string[] = [];
  const result = await loadTeacherOnboarding(async path => {
    calls.push(path);
    return { data: path === "/tenant/settings" ? settings : { stats: { sellingCourses: 2 } } };
  });
  assert.equal(result.publishedCourses, 2);
  assert.equal(calls.some(p => p.startsWith("/courses")), false);
});

test("loader skips archived courses across pages and fetches the selected draft's content", async () => {
  const result = await loadTeacherOnboarding(async path => ({ data:
    path === "/tenant/settings" ? settings :
    path === "/tenant/stats" ? { stats: { sellingCourses: 0 } } :
    path.startsWith("/courses?page=1") ? { courses: [{ id: "archived", title: "دورة مؤرشفة", isArchived: true }], meta: { totalPages: 2 } } :
    path.startsWith("/courses?page=2") ? { courses: [course], meta: { totalPages: 2 } } :
    { course: { ...course, modules: [{ lessons: [{ videoUrl: "lesson.mp4" }] }] } },
  }));
  assert.equal(result.course?.id, "course-1");
  assert.equal(onboardingSteps(result).find(s => s.id === "lesson")?.complete, true);
});

test("a failed request or missing publication count cannot pretend the academy is empty", async () => {
  await assert.rejects(loadTeacherOnboarding(async () => { throw new Error("offline"); }), /offline/);
  await assert.rejects(loadTeacherOnboarding(async path => ({ data: path === "/tenant/settings" ? settings : { stats: {} } })), /بيانات/);
});

test("older APIs without a publication aggregate inspect every page before showing onboarding", async () => {
  const result = await loadTeacherOnboarding(async path => ({ data:
    path === "/tenant/settings" ? settings :
    path === "/tenant/stats" ? { stats: { totalCourses: 2 } } :
    path.startsWith("/courses?page=1") ? { courses: [course], meta: { totalPages: 2 } } :
    { courses: [{ ...course, id: "older-published", isPublished: true }], meta: { totalPages: 2 } },
  }));
  assert.equal(result.publishedCourses, 1);
  assert.equal(result.course, null);
});

test("card has accessible progress, next action, preview and an optional way out", () => {
  const html = renderToStaticMarkup(<TeacherOnboardingCard data={empty} frozen={false} previewUrl="https://academy.riwaq-academy.org" onDismiss={() => {}} />);
  assert.match(html, /جهّز أكاديميتك/);
  assert.match(html, /role="progressbar"/);
  assert.match(html, /aria-valuenow="25"/);
  assert.match(html, /href="\/dashboard\/courses"/);
  assert.match(html, /لاحقًا/);
  assert.match(html, /عاين أكاديميتك/);
});

test("card accurately counts completed optional steps without line-through strikethrough", () => {
  const dataWithPayment: OnboardingData = {
    ...empty,
    tenant: { ...settings.tenant, instaPayId: "owner@instapay" },
  };
  const html = renderToStaticMarkup(
    <TeacherOnboardingCard data={dataWithPayment} frozen={false} previewUrl="https://academy.riwaq-academy.org" onDismiss={() => {}} />
  );
  assert.match(html, /2 من 5/);
  assert.match(html, /aria-valuenow="40"/);
  assert.doesNotMatch(html, /line-through/);
});

test("a frozen academy is guided to renew instead of being told to create blocked content", () => {
  const html = renderToStaticMarkup(<TeacherOnboardingCard data={empty} frozen previewUrl="https://academy.riwaq-academy.org" onDismiss={() => {}} />);
  assert.match(html, /جدّد الاشتراك للمتابعة/);
  assert.match(html, /href="\/dashboard\/subscription"/);
});

async function withChecklistDom(run: (dom: JSDOM, root: ReturnType<typeof import("react-dom/client")["createRoot"]>) => Promise<void>) {
  const dom = new JSDOM('<!doctype html><div id="root"></div>', { url: "https://academy.riwaq-academy.org", pretendToBeVisual: true });
  const globals = { window: dom.window, self: dom.window, document: dom.window.document, navigator: dom.window.navigator, localStorage: dom.window.localStorage, IS_REACT_ACT_ENVIRONMENT: true };
  const previous = new Map(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  const { createRoot } = await import("react-dom/client");
  const root = createRoot(dom.window.document.getElementById("root")!);
  try { await run(dom, root); } finally {
    await act(async () => root.unmount());
    dom.window.close();
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
}

test("instructors never load the owner's setup data; collapse and restore do not change completion", async () => {
  const original = api.get;
  const calls: string[] = [];
  api.get = (async (path: string) => {
    calls.push(path);
    return { data: path === "/tenant/settings" ? settings : path === "/tenant/stats" ? { stats: { sellingCourses: 0 } } : { courses: [], meta: { totalPages: 1 } } };
  }) as typeof api.get;
  try { await withChecklistDom(async ({ window }, root) => {
    await act(async () => root.render(<TeacherOnboarding tenant="academy" role="INSTRUCTOR" frozen={false} />));
    assert.deepEqual(calls, []);
    await act(async () => root.render(<TeacherOnboarding tenant="academy" role="TENANT_ADMIN" frozen={false} />));
    assert.ok(window.document.querySelector('[role="progressbar"]'));
    await act(async () => window.document.querySelector<HTMLButtonElement>('[aria-label="متابعة خطوات البداية لاحقًا"]')!.click());
    assert.equal(window.document.querySelector('[role="progressbar"]'), null);
    assert.equal(window.localStorage.getItem("riwaq_onboarding:academy:owner:dismissed"), "1");
    await act(async () => Array.from(window.document.querySelectorAll("button")).find(button => button.textContent?.includes("متابعة تجهيز الأكاديمية"))!.click());
    assert.equal(window.document.querySelector('[role="progressbar"]')?.getAttribute("aria-valuenow"), "25");
  }); } finally { api.get = original; }
});

test("failed onboarding loads are visible and can be retried without changing academy data", async () => {
  const original = api.get;
  let offline = true;
  api.get = (async (path: string) => {
    if (offline) throw new Error("offline");
    return { data: path === "/tenant/settings" ? settings : path === "/tenant/stats" ? { stats: { sellingCourses: 0 } } : { courses: [] } };
  }) as typeof api.get;
  try { await withChecklistDom(async ({ window }, root) => {
    await act(async () => root.render(<TeacherOnboarding tenant="academy" role="TENANT_ADMIN" frozen={false} />));
    assert.match(window.document.body.textContent || "", /تعذر تحميل خطوات البداية/);
    assert.equal(window.document.querySelector('[role="progressbar"]'), null);
    offline = false;
    await act(async () => Array.from(window.document.querySelectorAll("button")).find(button => button.textContent?.includes("إعادة المحاولة"))!.click());
    assert.ok(window.document.querySelector('[role="progressbar"]'));
  }); } finally { api.get = original; }
});
