import assert from "node:assert/strict";
import test from "node:test";
import { act } from "react";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import api from "../lib/api";
import DashboardGuard from "./DashboardGuard";
import StudentsPage from "../app/[tenant]/dashboard/students/page";
import { withRenderedDom } from "./test-utils/dom";
const router = { bfcacheId: "test", replace() {}, push() {}, back() {}, forward() {}, refresh() {}, prefetch: async () => {}, hmrRefresh() {} };

async function network(get: typeof api.get, run: () => Promise<void>, post?: typeof api.post) {
  const oldGet = api.get, oldPost = api.post; api.get = get; if (post) api.post = post;
  try { await run(); } finally { api.get = oldGet; api.post = oldPost; }
}
for (const path of ["/dashboard", "/dashboard/courses"]) test(`frozen ${path} withholds edits and dashboard home`, async () => {
  await network((async (url: string) => ({ data: url === "/auth/me" ? { user: { id: "t", role: "TENANT_ADMIN", subdomain: "academy" } } : { lifecycle: { isFrozen: true } } })) as typeof api.get, async () => {
    await withRenderedDom(() => <AppRouterContext.Provider value={router}><PathnameContext.Provider value={path}><DashboardGuard><div id="content">Edit area</div></DashboardGuard></PathnameContext.Provider></AppRouterContext.Provider>, async window => { assert.ok(!window.document.getElementById("content"), "frozen page must withhold dashboard content"); });
  });
});
for (const path of ["/dashboard/receipts", "/dashboard/refunds", "/dashboard/support/ticket", "/dashboard/settings", "/dashboard/subscription"]) test(`frozen ${path} stays available`, async () => {
  await network((async (url: string) => ({ data: url === "/auth/me" ? { user: { id: "t", role: "TENANT_ADMIN", subdomain: "academy", firstName: "Teacher", lastName: "Name", phone: "123" } } : { lifecycle: { isFrozen: true } } })) as typeof api.get, async () => {
    await withRenderedDom(() => <AppRouterContext.Provider value={router}><PathnameContext.Provider value={path}><DashboardGuard><div id="content">Available</div></DashboardGuard></PathnameContext.Provider></AppRouterContext.Provider>, async window => { assert.ok(window.document.getElementById("content")); });
  });
});
test("refunded enrollment does not suspend account filters, counts or account action", async () => {
  const students = [{ id: "s1", firstName: "نشط", lastName: "طالب", email: "a@example.test", isSuspended: false, createdAt: "2026-10-01", enrollments: [{ id: "e", status: "SUSPENDED", course: { title: "المسترد" }, courseId: "c", amount: 100 }] }, { id: "s2", firstName: "موقوف", lastName: "طالب", email: "b@example.test", isSuspended: true, createdAt: "2026-10-01", enrollments: [] }];
  await network((async (url: string) => ({ data: url === "/auth/me" ? { user: { role: "TENANT_ADMIN" } } : url.startsWith("/students?") ? { students, meta: { page: 1, limit: 50, total: 2 } } : { receipts: [] } })) as typeof api.get, async () => {
    await withRenderedDom(() => <StudentsPage />, async window => {
      const row = Array.from(window.document.querySelectorAll("tbody tr")).find(row => row.textContent?.includes("a@example.test"))!;
      assert.ok(row.querySelector('[title="إيقاف الحساب مؤقتاً"]'), "active account offers suspend despite reversed entitlement");
      const active = Array.from(window.document.querySelectorAll("button")).find(b => b.textContent?.includes("النشط"))!;
      assert.ok(active); await act(async () => active.click());
      assert.match(window.document.querySelector("tbody")!.textContent!, /a@example.test/);
      assert.doesNotMatch(window.document.querySelector("tbody")!.textContent!, /b@example.test/);
    });
  });
});
test("shared receipt review preserves student, purchase and approve feedback", async () => {
  let receipts = [{ id: "r", amount: 100, paymentMethod: "INSTAPAY", createdAt: "2026-10-01", student: { firstName: "أحمد", lastName: "طالب", email: "a@example.test" }, course: { id: "c", title: "الدورة", price: 100 }, lesson: { id: "l", title: "الحصة", price: 100 }, lessonId: "l", receiptImageUrl: "http://localhost/image.png" }];
  await network((async (url: string) => ({ data: url === "/auth/me" ? { user: { role: "TENANT_ADMIN" } } : { receipts } })) as typeof api.get, async () => {
    const componentModule = await import("./PendingReceiptReview").catch(() => null); assert.ok(componentModule, "shared pending receipt review must exist");
    await withRenderedDom(() => <componentModule.default />, async window => {
      assert.match(window.document.body.textContent!, /أحمد طالب/); assert.match(window.document.body.textContent!, /الحصة/);
      const approve = Array.from(window.document.querySelectorAll("button")).find(b => b.textContent?.includes("تأكيد واعتماد"))!;
      await act(async () => approve.click());
      assert.match(window.document.querySelector('[role="status"]')!.textContent!, /تم اعتماد/);
      assert.doesNotMatch(window.document.body.textContent!, /a@example.test/);
    });
  }, (async (url: string) => { assert.equal(url, "/payments/r/approve"); receipts = []; return { data: {} }; }) as typeof api.post);
});
test("pending receipts paginate rather than hiding records after the first page", async () => {
  await network((async (url: string) => ({ data: url === "/auth/me" ? { user: { role: "TENANT_ADMIN" } } : { receipts: [], meta: { page: url.includes("page=2") ? 2 : 1, limit: 50, total: 51 } } })) as typeof api.get, async () => {
    const { default: PendingReceiptReview } = await import("./PendingReceiptReview");
    await withRenderedDom(() => <PendingReceiptReview />, async window => {
      const next = Array.from(window.document.querySelectorAll("button")).find(b => b.textContent === "التالي");
      assert.ok(next, "second page of pending receipts must be reachable");
      await act(async () => next.click());
      assert.equal(window.document.querySelector('[aria-current="page"]')?.textContent, "2");
    });
  });
});
test("reviewing the last receipt on page two returns to remaining receipts", async () => {
  let reviewed = false;
  await network((async (url: string) => {
    if (url === "/auth/me") return { data: { user: { role: "TENANT_ADMIN" } } };
    const second = url.includes("page=2");
    return { data: { receipts: reviewed && second ? [] : [{ id: second ? "last" : "remaining", amount: 100, student: { firstName: second ? "آخر إيصال" : "طالب متبق" }, createdAt: "2026-10-01" }], meta: { page: second ? 2 : 1, limit: 50, total: reviewed ? 50 : 51 } } };
  }) as typeof api.get, async () => {
    const { default: PendingReceiptReview } = await import("./PendingReceiptReview");
    await withRenderedDom(() => <PendingReceiptReview />, async window => {
      const find = (text: string) => Array.from(window.document.querySelectorAll("button")).find(b => b.textContent?.includes(text))!;
      await act(async () => find("التالي").click());
      await act(async () => find("تأكيد واعتماد").click());
      assert.match(window.document.body.textContent!, /طالب متبق/);
    });
  }, (async () => { reviewed = true; return { data: {} }; }) as typeof api.post);
});
for (const [kind, actionLabel] of [["approve", "تأكيد واعتماد"], ["reject", "رفض"]] as const) {
  test(`receipt preview announces ${kind} failure inside the open dialog and supports retry`, async () => {
    let receipts = [{ id: "r", amount: 100, createdAt: "2026-10-01", student: { firstName: "أحمد", lastName: "طالب" }, receiptImageUrl: "http://localhost/receipt.png" }];
    let attempts = 0;
    await network((async (url: string) => ({ data: url === "/auth/me" ? { user: { role: "TENANT_ADMIN" } } : { receipts } })) as typeof api.get, async () => {
      const { default: PendingReceiptReview } = await import("./PendingReceiptReview");
      await withRenderedDom(() => <PendingReceiptReview />, async window => {
        const preview = Array.from(window.document.querySelectorAll("button")).find(button => button.textContent?.includes("معاينة صورة الإيصال"))!;
        await act(async () => preview.click());
        const dialog = window.document.querySelector('[role="dialog"]')!;
        const action = Array.from(dialog.querySelectorAll("button")).find(button => button.textContent === actionLabel)!;
        await act(async () => action.click());
        assert.ok(window.document.querySelector('[role="dialog"]'), "failure must keep the preview open");
        const alert = dialog.querySelector('[role="alert"]');
        assert.ok(alert, "API failure must be announced inside the visible modal");
        assert.match(alert.textContent!, /تعذرت مراجعة الإيصال من الخادم/);
        assert.ok(dialog.querySelector('img[alt="صورة إيصال الدفع"]'), "receipt stays visible for review");
        assert.equal(action.disabled, false, "failed action permits retry");
        await act(async () => action.click());
        assert.ok(!window.document.querySelector('[role="dialog"]'), "successful retry closes preview");
        assert.ok(window.document.querySelector('[role="status"]'));
      });
    }, (async (url: string) => {
      assert.equal(url, `/payments/r/${kind}`);
      if (++attempts === 1) throw { response: { data: { error: "تعذرت مراجعة الإيصال من الخادم" } } };
      receipts = [];
      return { data: {} };
    }) as typeof api.post);
  });
}
