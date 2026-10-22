import test from "node:test";
import assert from "node:assert/strict";
import { act } from "react";
import api from "../lib/api";
import AdminFinancePage from "../app/admin/finance/page";
import { withRenderedDom } from "./test-utils/dom";

test("finance keeps labeled receipt fields and subscription approval available in both ledger views", async () => {
  const get = api.get, post = api.post;
  const tenant = { name: "أكاديمية تجريبية", subdomain: "demo" };
  const receipt = { id: "student-receipt", student: { firstName: "طالب", lastName: "تجريبي", email: "student@example.test" }, tenant, course: { title: "دورة تجريبية" }, status: "PENDING", amount: 200, senderPhone: "01012345678", paymentMethod: "INSTAPAY", createdAt: "2026-10-23T00:00:00Z" };
  const subscription = { ...receipt, id: "subscription-receipt", subscription: { tenant }, requestedPlan: "PRO", billingCycle: "MONTHLY" };
  const posted: string[] = [];
  api.get = (async (path: string) => ({ data: path.includes("/summary") ? { summary: null } : { receipts: [receipt], subscriptions: [subscription], meta: { page: 1, total: 1, totalPages: 1 } } })) as typeof api.get;
  api.post = (async (path: string) => { posted.push(path); return { data: {} }; }) as typeof api.post;
  try {
    await withRenderedDom(() => <AdminFinancePage />, async w => {
      const verifyLabels = () => {
        const headers = Array.from(w.document.querySelectorAll("th")).map(th => th.textContent);
        const cells = Array.from(w.document.querySelectorAll("tbody td"));
        assert.equal(cells.length, headers.length);
        for (let i = 0; i < cells.length; i++) assert.equal(cells[i].getAttribute("data-label"), headers[i]);
      };
      verifyLabels();
      assert.match(w.document.querySelector("table")!.textContent!, /student@example.test/);
      assert.ok(!Array.from(w.document.querySelectorAll("button")).some(b => b.textContent === "قبول"));
      await act(async () => Array.from(w.document.querySelectorAll("button")).find(b => b.textContent?.includes("اشتراكات الأكاديميات"))!.click());
      verifyLabels();
      assert.match(w.document.querySelector("table")!.textContent!, /01012345678/);
      await act(async () => Array.from(w.document.querySelectorAll("button")).find(b => b.textContent === "قبول")!.click());
      assert.deepEqual(posted, ["/admin/subscriptions/subscription-receipt/approve"]);
      assert.match(w.document.querySelector("table")!.textContent!, /معتمد/);
    });
  } finally { api.get = get; api.post = post; }
});
