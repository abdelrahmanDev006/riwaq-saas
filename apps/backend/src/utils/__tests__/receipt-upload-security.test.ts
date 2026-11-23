import "../../__tests__/env";
import assert from "node:assert/strict";
import test from "node:test";
import { verifyReceiptMeta } from "../uploadVerification";

const owner = { tenantId: "academy-a", userId: "student-a" };
const receipt = { size: 100, contentType: "image/png", metadata: {
  tenantid: owner.tenantId, uploadedby: owner.userId, purpose: "payment-receipt",
} };

test("requires a receipt object belonging to the submitting account", () => {
  assert.equal(verifyReceiptMeta(receipt, owner).ok, true);
  assert.equal(verifyReceiptMeta(null, owner).ok, false);
  assert.equal(verifyReceiptMeta({ ...receipt, metadata: {} }, owner).ok, false);
  assert.equal(verifyReceiptMeta(receipt, { ...owner, userId: "student-b" }).ok, false);
  assert.equal(verifyReceiptMeta(receipt, { ...owner, tenantId: "academy-b" }).ok, false);
});

test("validates the verified receipt type and stored size", () => {
  assert.equal(verifyReceiptMeta({ ...receipt, size: 0 }, owner).ok, false);
  assert.equal(verifyReceiptMeta({ ...receipt, size: 11 * 1024 * 1024 }, owner).ok, false);
  assert.equal(verifyReceiptMeta({ ...receipt, contentType: null }, owner).ok, false);
  assert.equal(verifyReceiptMeta({ ...receipt, contentType: "text/html" }, owner).ok, false);
  assert.equal(verifyReceiptMeta({ ...receipt, contentType: "image/png; charset=binary" }, owner).ok, true);
});
