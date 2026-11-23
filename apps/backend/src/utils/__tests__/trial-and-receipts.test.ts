import "../../__tests__/env";
import { test } from "node:test";
import assert from "node:assert/strict";
import { getEffectivePlan } from "../tenantEntitlements";
import { verifyReceiptUpload } from "../uploadVerification";

test("trial capabilities stop at the exact trial deadline and on cancellation", () => {
  const trialEndsAt = new Date("2026-11-21T15:00:00Z");
  const deadline = trialEndsAt.getTime();
  assert.equal(getEffectivePlan("FREE", { status: "TRIAL", trialEndsAt }, deadline - 1), "ULTRA");
  assert.equal(getEffectivePlan("FREE", { status: "TRIAL", trialEndsAt }, deadline), "FREE");
  assert.equal(getEffectivePlan("FREE", { status: "CANCELLED", trialEndsAt }, deadline - 1), "FREE");
  assert.equal(getEffectivePlan("PRO", { status: "ACTIVE", trialEndsAt }, deadline + 1), "PRO");
});

test("receipt verification distinguishes invalid evidence from a temporary storage failure", async () => {
  const key = "tenants/academy/receipts/proof.pdf";
  const owner = { tenantId: "academy", userId: "student" };
  const metadata = { tenantid: owner.tenantId, uploadedby: owner.userId, purpose: "payment-receipt" };
  const accepted = await verifyReceiptUpload(key, owner, async () => ({ size: 100, contentType: "application/pdf", metadata }));
  assert.equal(accepted.ok, true);
  for (const meta of [null, { size: 0, contentType: "application/pdf" }, { size: 100, contentType: "text/html" }]) {
    const rejected = await verifyReceiptUpload(key, owner, async () => meta && { ...meta, metadata });
    assert.equal(!rejected.ok && rejected.status, 400);
  }
  const unavailable = await verifyReceiptUpload(key, owner, async () => { throw new Error("storage timeout"); });
  assert.equal(!unavailable.ok && unavailable.status, 503);
});
