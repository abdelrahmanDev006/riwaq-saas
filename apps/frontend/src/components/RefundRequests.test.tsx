import assert from "node:assert/strict";
import test from "node:test";
import { JSDOM } from "jsdom";
import { act } from "react";
import api from "../lib/api";

// Network is the external boundary; DOM, components, effects and events stay real.
async function renderRefunds(mode: "student" | "staff", run: (window: JSDOM["window"]) => Promise<void>, refunds: object[] = [], fail = false, user = { id: "s1", role: mode === "student" ? "STUDENT" : "TENANT_ADMIN", permissions: [] as string[] }) {
  const dom = new JSDOM('<!doctype html><div id="root"></div>', { url: "http://academy.localhost", pretendToBeVisual: true });
  const values = { window: dom.window, document: dom.window.document, navigator: dom.window.navigator, HTMLElement: dom.window.HTMLElement, IS_REACT_ACT_ENVIRONMENT: true };
  const previous = new Map(Object.keys(values).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const [key, value] of Object.entries(values)) Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  const oldGet = api.get; const oldPost = api.post;
  let list = refunds;
  api.get = (async (url: string) => {
    if (url === "/auth/me") return { data: { user } };
    if (url.startsWith("/students/my-requests")) return { data: { requests: [receipt("a", "APPROVED"), receipt("p", "PENDING"), receipt("f", "REFUNDED")], meta: { page: 1, limit: 20, total: 3 } } };
    return { data: { refunds: list, pagination: { page: url.includes("page=2") ? 2 : 1, limit: 20, total: 21, totalPages: 2 } } };
  }) as typeof api.get;
  api.post = (async (url: string, body?: { reason?: string }) => {
    if (fail) throw { response: { data: { error: "تعذر حفظ الطلب" } } };
    if (url === "/payments/a/refund") list = [refund("PENDING", body?.reason)];
    else if (url === "/payments/refunds/r1/approve") list = [refund("APPROVED")];
    else if (url === "/payments/refunds/r1/reject") list = [refund("REJECTED")];
    else throw new Error(`Unexpected mutation ${url}`);
    return { data: {} };
  }) as typeof api.post;
  const { createRoot } = await import("react-dom/client");
  const root = createRoot(dom.window.document.getElementById("root")!);
  try {
    const componentModule = await import("./RefundRequests").catch(() => null);
    assert.ok(componentModule, "Refund request and review component must exist");
    await act(async () => root.render(<componentModule.default mode={mode} />));
    await run(dom.window);
  } finally {
    await act(async () => root.unmount()); api.get = oldGet; api.post = oldPost; dom.window.close();
    for (const [key, value] of previous) { if (value) Object.defineProperty(globalThis, key, value); else Reflect.deleteProperty(globalThis, key); }
  }
}
function receipt(id: string, status: string) { return { id, studentId: "s1", status, amount: "100", courseId: "c1", lessonId: null, course: { title: "الدورة" }, createdAt: "2026-10-01T12:00:00Z" }; }
function refund(status: string, reason = "سبب الطلب") { return { id: "r1", receiptId: "a", amount: "100", status, reason, createdAt: "2026-10-01T12:00:00Z", reviewedAt: status === "PENDING" ? null : "2026-10-02T12:00:00Z", receipt: { ...receipt("a", "APPROVED"), student: { firstName: "أحمد", lastName: "محمد", studentCode: "S123" } } }; }
function button(window: JSDOM["window"], text: string) { return Array.from(window.document.querySelectorAll<HTMLButtonElement>("button")).find(b => b.textContent?.includes(text))!; }
async function click(window: JSDOM["window"], text: string) { const b = button(window, text); assert.ok(b, `button ${text}`); await act(async () => b.click()); }

test("student requests refund only from approved owned receipts and refreshes pending status", async () => {
  await renderRefunds("student", async window => {
    assert.equal(Array.from(window.document.querySelectorAll("button")).filter(b => b.textContent === "طلب استرداد").length, 1);
    assert.match(window.document.body.textContent!, /استرداد معتمد/);
    await click(window, "طلب استرداد");
    const input = window.document.querySelector<HTMLTextAreaElement>("textarea")!;
    assert.equal(input.maxLength, 2000);
    assert.ok(input.labels?.length);
    const nativeSet = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value")!.set!;
    await act(async () => { nativeSet.call(input, "سبب جديد"); input.dispatchEvent(new window.Event("input", { bubbles: true })); });
    await click(window, "إرسال الطلب");
    assert.match(window.document.body.textContent!, /قيد المراجعة/);
    assert.match(window.document.body.textContent!, /سبب جديد/);
    assert.ok(button(window, "طلب قيد المراجعة").disabled);
    assert.match(window.document.querySelector('[role="status"]')!.textContent!, /تم إرسال/);
  });
});
test("pending refund disables duplicate and reviewed requests show status and date", async () => {
  await renderRefunds("student", async window => {
    assert.ok(button(window, "طلب قيد المراجعة").disabled);
    assert.match(window.document.body.textContent!, /سبب الطلب/);
  }, [refund("PENDING")]);
  for (const [status, label] of [["APPROVED", "استرداد معتمد"], ["REJECTED", "استرداد مرفوض"]]) {
    await renderRefunds("student", async window => {
      assert.match(window.document.body.textContent!, new RegExp(label));
      assert.ok(window.document.querySelector('time[datetime="2026-10-02T12:00:00Z"]'));
    }, [refund(status)]);
  }
});
test("staff reviews amount, student and reason and records approval without automatic transfer promise", async () => {
  await renderRefunds("staff", async window => {
    assert.match(window.document.body.textContent!, /أحمد محمد/);
    assert.match(window.document.body.textContent!, /S123/);
    assert.match(window.document.body.textContent!, /١٠٠/);
    assert.match(window.document.body.textContent!, /سبب الطلب/);
    await click(window, "اعتماد الاسترداد");
    assert.match(window.document.querySelector('[role="dialog"]')!.textContent!, /تحويل المبلغ يدوياً/);
    await click(window, "تأكيد الاعتماد");
    assert.match(window.document.querySelector('[role="status"]')!.textContent!, /تحويل المبلغ يدوياً/);
    assert.equal(button(window, "اعتماد الاسترداد"), undefined);
  }, [refund("PENDING")]);
});
test("staff rejection refreshes review status", async () => {
  await renderRefunds("staff", async window => { await click(window, "رفض الاسترداد"); await click(window, "تأكيد الرفض"); assert.match(window.document.body.textContent!, /استرداد مرفوض/); }, [refund("PENDING")]);
});
test("failed request preserves dialog and announces API failure", async () => {
  await renderRefunds("student", async window => { await click(window, "طلب استرداد"); await click(window, "إرسال الطلب"); assert.match(window.document.querySelector('[role="alert"]')!.textContent!, /تعذر حفظ الطلب/); assert.ok(window.document.querySelector('[role="dialog"]')); assert.equal(button(window, "إرسال الطلب").disabled, false); }, [], true);
});
test("refund pagination changes the current page", async () => {
  await renderRefunds("student", async window => { await click(window, "التالي"); assert.equal(window.document.querySelector('[aria-current="page"]')?.textContent, "2"); });
});
test("instructor without manage_payments cannot load or review refunds", async () => {
  await renderRefunds("staff", async window => { assert.match(window.document.querySelector('[role="alert"]')!.textContent!, /صلاحية/); assert.equal(button(window, "اعتماد الاسترداد"), undefined); }, [refund("PENDING")], false, { id: "i1", role: "INSTRUCTOR", permissions: [] });
});
test("busy request prevents duplicate submission and closing until it finishes", async () => {
  await renderRefunds("student", async window => {
    const original = api.post;
    let finish!: () => void;
    let submissions = 0;
    api.post = (async () => { submissions++; await new Promise<void>(resolve => { finish = resolve; }); return { data: {} }; }) as typeof api.post;
    await click(window, "طلب استرداد");
    const form = window.document.querySelector('[role="dialog"] form')!;
    await act(async () => { form.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true })); form.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true })); });
    assert.equal(submissions, 1);
    assert.ok(button(window, "إرسال الطلب").disabled);
    await act(async () => window.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape" })));
    assert.ok(window.document.querySelector('[role="dialog"]'));
    await act(async () => finish());
    assert.ok(!window.document.querySelector('[role="dialog"]'));
    api.post = original;
  });
});
test("load failure is announced and refresh can recover", async () => {
  await renderRefunds("staff", async window => {
    const original = api.get;
    api.get = (async () => { throw new Error("offline"); }) as typeof api.get;
    await click(window, "تحديث");
    assert.ok(window.document.querySelector('[role="alert"]'));
    api.get = original;
    await click(window, "تحديث");
    assert.ok(!window.document.querySelector('[role="alert"]'));
  });
});
test("filtered refund list still disables a pending request outside that filter", async () => {
  await renderRefunds("student", async window => {
    const original = api.get;
    api.get = (async (url: string) => url.includes("status=APPROVED") ? { data: { refunds: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } } } : original(url)) as typeof api.get;
    const select = window.document.querySelector<HTMLSelectElement>("select")!;
    await act(async () => { select.value = "APPROVED"; select.dispatchEvent(new window.Event("change", { bubbles: true })); });
    assert.ok(button(window, "طلب قيد المراجعة").disabled);
  }, [refund("PENDING")]);
});
