import "./env";
import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import crypto from "crypto";
import { prisma, resetDatabase, seedTestData, createAgent, login } from "./setup";
import { verifyPaymobHmac } from "../utils/paymob.service";

const paymobHmac = (obj: any, secret: string): string => {
  const getVal = (v: any) =>
    v === undefined || v === null ? "" : typeof v === "boolean" ? (v ? "true" : "false") : String(v);
  const concat =
    getVal(obj.amount_cents) +
    getVal(obj.created_at) +
    getVal(obj.currency) +
    getVal(obj.error_occured) +
    getVal(obj.has_parent_transaction) +
    getVal(obj.id) +
    getVal(obj.integration_id) +
    getVal(obj.is_3d_secure) +
    getVal(obj.is_auth) +
    getVal(obj.is_capture) +
    getVal(obj.is_refunded) +
    getVal(obj.is_standalone_payment) +
    getVal(obj.is_voided) +
    getVal(obj.order?.id) +
    getVal(obj.owner) +
    getVal(obj.pending) +
    getVal(obj.source_data?.pan) +
    getVal(obj.source_data?.sub_type) +
    getVal(obj.source_data?.type) +
    getVal(obj.success);
  return crypto.createHmac("sha512", secret).update(concat).digest("hex");
};

const buildTransaction = (overrides: Record<string, unknown> = {}) => ({
  id: 55443322,
  pending: false,
  amount_cents: 10000,
  success: true,
  is_auth: false,
  is_capture: false,
  is_standalone_payment: true,
  is_voided: false,
  is_refunded: false,
  is_3d_secure: true,
  integration_id: 1234,
  has_parent_transaction: false,
  order: { id: "ORDER_DEFAULT" },
  owner: 1010,
  created_at: "2026-08-26T20:00:00.000Z",
  currency: "EGP",
  error_occured: false,
  source_data: { pan: "1234", sub_type: "Visa", type: "card" },
  ...overrides,
});

describe("Paymob Payment Gateway Integration", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  describe("HMAC Verification Utility", () => {
    const hmacSecret = "TEST_SECRET_HMAC_12345";

    it("verifies a valid HMAC signature calculated on Paymob payload", () => {
      const payload = {
        obj: {
          id: 123456,
          pending: false,
          amount_cents: 10000,
          success: true,
          is_auth: false,
          is_capture: false,
          is_standalone_payment: true,
          is_voided: false,
          is_refunded: false,
          is_3d_secure: true,
          integration_id: 9999,
          has_parent_transaction: false,
          order: { id: 77777 },
          owner: 8888,
          created_at: "2026-08-26T20:00:00.000Z",
          currency: "EGP",
          error_occured: false,
          source_data: {
            pan: "2346",
            sub_type: "MasterCard",
            type: "card",
          },
        },
      };

      // Concatenate fields in exact order
      const getVal = (v: any) => (v === undefined || v === null ? "" : typeof v === "boolean" ? (v ? "true" : "false") : String(v));
      const concat =
        getVal(payload.obj.amount_cents) +
        getVal(payload.obj.created_at) +
        getVal(payload.obj.currency) +
        getVal(payload.obj.error_occured) +
        getVal(payload.obj.has_parent_transaction) +
        getVal(payload.obj.id) +
        getVal(payload.obj.integration_id) +
        getVal(payload.obj.is_3d_secure) +
        getVal(payload.obj.is_auth) +
        getVal(payload.obj.is_capture) +
        getVal(payload.obj.is_refunded) +
        getVal(payload.obj.is_standalone_payment) +
        getVal(payload.obj.is_voided) +
        getVal(payload.obj.order.id) +
        getVal(payload.obj.owner) +
        getVal(payload.obj.pending) +
        getVal(payload.obj.source_data.pan) +
        getVal(payload.obj.source_data.sub_type) +
        getVal(payload.obj.source_data.type) +
        getVal(payload.obj.success);

      const calculatedHmac = crypto.createHmac("sha512", hmacSecret).update(concat).digest("hex");

      const isValid = verifyPaymobHmac(payload, hmacSecret, calculatedHmac);
      assert.equal(isValid, true);
    });

    it("rejects tampered payloads with invalid HMAC", () => {
      const payload = {
        obj: {
          id: 123456,
          amount_cents: 10000,
          success: true,
          currency: "EGP",
        },
      };
      const invalidHmac = "0000000000000000000000000000000000000000000000000000000000000000";
      assert.equal(verifyPaymobHmac(payload, hmacSecret, invalidHmac), false);
    });

    it("rejects missing secrets or missing hmac", () => {
      assert.equal(verifyPaymobHmac({}, "", "12345"), false);
      assert.equal(verifyPaymobHmac({}, hmacSecret, ""), false);
    });
  });

  describe("Paymob Checkout Flow and Webhooks", () => {
    it("allows student to initiate checkout and auto-approves 100% discount coupons", async () => {
      const seed = await seedTestData();
      const agent = createAgent();
      await login(agent, seed.studentA.email, seed.studentA.password, seed.tenantA.subdomain);

      // Create a 100% off coupon
      const coupon = await prisma.coupon.create({
        data: {
          code: "FREE100",
          discountType: "PERCENTAGE",
          discountValue: 100,
          tenantId: seed.tenantA.id,
          maxUses: 10,
        },
      });

      const res = await agent
        .post("/api/v1/payments/paymob/initiate")
        .set("x-tenant-subdomain", seed.tenantA.subdomain)
        .send({
          courseId: seed.courseA.id,
          couponCode: "FREE100",
          idempotencyKey: "test-coupon-100",
        });

      assert.equal(res.status, 200);
      assert.equal(res.body.autoApproved, true);

      // Verify enrollment created
      const enrollment = await prisma.enrollment.findFirst({
        where: {
          studentId: seed.studentA.id,
          courseId: seed.courseA.id,
          tenantId: seed.tenantA.id,
          status: "ACTIVE",
        },
      });
      assert.ok(enrollment);
    });

    it("keeps Paymob hidden and unavailable while the gateway is globally disabled", async () => {
      const seed = await seedTestData();
      await prisma.tenant.update({
        where: { id: seed.tenantA.id },
        data: { paymobEnabled: true, paymobSecretKey: "test_secret_key", paymobHmacSecret: "test_hmac" },
      });

      const adminAgent = createAgent();
      await login(adminAgent, seed.tenantAdminA.email, seed.tenantAdminA.password, seed.tenantA.subdomain);
      const settings = await adminAgent
        .get("/api/v1/payments/settings")
        .set("x-tenant-subdomain", seed.tenantA.subdomain);
      assert.equal(settings.status, 200);
      assert.equal(
        settings.body.settings.paymobEnabled,
        false,
        "a globally disabled gateway must never be advertised as enabled"
      );

      const studentAgent = createAgent();
      await login(studentAgent, seed.studentA.email, seed.studentA.password, seed.tenantA.subdomain);
      const res = await studentAgent
        .post("/api/v1/payments/paymob/initiate")
        .set("x-tenant-subdomain", seed.tenantA.subdomain)
        .send({ courseId: seed.courseA.id, idempotencyKey: "paymob-disabled-check" });
      assert.equal(res.status, 400);
      assert.ok(String(res.body.error).includes("Paymob"));
    });

    it("processes Paymob Webhook, verifies HMAC, and activates student enrollment", async () => {
      const seed = await seedTestData();
      const hmacSecret = "tenant_hmac_secret_key_12345";

      // Configure tenant Paymob settings
      await prisma.tenant.update({
        where: { id: seed.tenantA.id },
        data: {
          paymobEnabled: true,
          paymobHmacSecret: hmacSecret,
          paymobPublicKey: "test_public_key",
          paymobSecretKey: "test_secret_key",
        },
      });

      // Create a pending receipt for student
      const receipt = await prisma.paymentReceipt.create({
        data: {
          studentId: seed.studentA.id,
          courseId: seed.courseA.id,
          tenantId: seed.tenantA.id,
          amount: 100,
          receiptImageUrl: "PAYMOB_GATEWAY",
          paymentMethod: "PAYMOB",
          status: "PENDING",
          paymobOrderId: "ORDER_998877",
          idempotencyKey: "idemp_paymob_test_1",
        },
      });

      // Prepare Webhook payload
      const webhookPayload = {
        type: "TRANSACTION",
        obj: {
          id: 55443322,
          pending: false,
          amount_cents: 10000,
          success: true,
          is_auth: false,
          is_capture: false,
          is_standalone_payment: true,
          is_voided: false,
          is_refunded: false,
          is_3d_secure: true,
          integration_id: 1234,
          has_parent_transaction: false,
          order: { id: "ORDER_998877" },
          owner: 1010,
          created_at: "2026-08-26T20:00:00.000Z",
          currency: "EGP",
          error_occured: false,
          source_data: {
            pan: "1234",
            sub_type: "Visa",
            type: "card",
          },
          special_reference: `RIWAQ_${seed.tenantA.id.slice(0, 6)}_${receipt.id}_test`,
        },
      };

      // Calculate HMAC
      const getVal = (v: any) => (v === undefined || v === null ? "" : typeof v === "boolean" ? (v ? "true" : "false") : String(v));
      const concat =
        getVal(webhookPayload.obj.amount_cents) +
        getVal(webhookPayload.obj.created_at) +
        getVal(webhookPayload.obj.currency) +
        getVal(webhookPayload.obj.error_occured) +
        getVal(webhookPayload.obj.has_parent_transaction) +
        getVal(webhookPayload.obj.id) +
        getVal(webhookPayload.obj.integration_id) +
        getVal(webhookPayload.obj.is_3d_secure) +
        getVal(webhookPayload.obj.is_auth) +
        getVal(webhookPayload.obj.is_capture) +
        getVal(webhookPayload.obj.is_refunded) +
        getVal(webhookPayload.obj.is_standalone_payment) +
        getVal(webhookPayload.obj.is_voided) +
        getVal(webhookPayload.obj.order.id) +
        getVal(webhookPayload.obj.owner) +
        getVal(webhookPayload.obj.pending) +
        getVal(webhookPayload.obj.source_data.pan) +
        getVal(webhookPayload.obj.source_data.sub_type) +
        getVal(webhookPayload.obj.source_data.type) +
        getVal(webhookPayload.obj.success);

      const calculatedHmac = crypto.createHmac("sha512", hmacSecret).update(concat).digest("hex");

      const webhookAgent = createAgent();
      const res = await webhookAgent
        .post(`/api/v1/payments/paymob/webhook?tenantId=${seed.tenantA.id}&receiptId=${receipt.id}&hmac=${calculatedHmac}`)
        .send(webhookPayload);

      assert.equal(res.status, 200);
      assert.equal(res.body.status, "approved");

      // Verify receipt updated to APPROVED
      const updatedReceipt = await prisma.paymentReceipt.findUnique({
        where: { id: receipt.id },
      });
      assert.equal(updatedReceipt?.status, "APPROVED");
      assert.equal(updatedReceipt?.paymobTransactionId, "55443322");

      // Verify Enrollment is ACTIVE
      const enrollment = await prisma.enrollment.findFirst({
        where: {
          studentId: seed.studentA.id,
          courseId: seed.courseA.id,
          tenantId: seed.tenantA.id,
          status: "ACTIVE",
        },
      });
      assert.ok(enrollment);

      // Verify duplicate webhook handling is idempotent
      const dupRes = await webhookAgent
        .post(`/api/v1/payments/paymob/webhook?tenantId=${seed.tenantA.id}&receiptId=${receipt.id}&hmac=${calculatedHmac}`)
        .send(webhookPayload);
      assert.equal(dupRes.status, 200);
      assert.equal(dupRes.body.status, "already_approved");
    });

    it("activates only the purchased module after a verified Paymob webhook", async () => {
      const seed = await seedTestData();
      const hmacSecret = "tenant_hmac_secret_key_12345";
      await prisma.tenant.update({
        where: { id: seed.tenantA.id },
        data: {
          plan: "ULTRA",
          paymobEnabled: true,
          paymobHmacSecret: hmacSecret,
          paymobPublicKey: "test_public_key",
          paymobSecretKey: "test_secret_key",
        },
      });
      await prisma.module.update({
        where: { id: seed.moduleA.id },
        data: { isIndependentlyPurchasable: true, price: 75 },
      });
      const receipt = await prisma.paymentReceipt.create({
        data: {
          studentId: seed.studentA.id,
          courseId: seed.courseA.id,
          moduleId: seed.moduleA.id,
          tenantId: seed.tenantA.id,
          amount: 75,
          receiptImageUrl: "PAYMOB_GATEWAY",
          paymentMethod: "PAYMOB",
          status: "PENDING",
          paymobOrderId: "ORDER_MODULE_75",
          idempotencyKey: "idemp_paymob_module_test",
        },
      });
      const payload = {
        type: "TRANSACTION",
        obj: buildTransaction({
          amount_cents: 7500,
          order: { id: "ORDER_MODULE_75" },
          special_reference: `RIWAQ_${seed.tenantA.id.slice(0, 6)}_${receipt.id}_module`,
        }),
      };
      const hmac = paymobHmac(payload.obj, hmacSecret);
      const response = await createAgent()
        .post(`/api/v1/payments/paymob/webhook?tenantId=${seed.tenantA.id}&receiptId=${receipt.id}&hmac=${hmac}`)
        .send(payload);

      assert.equal(response.status, 200, JSON.stringify(response.body));
      assert.equal(response.body.status, "approved");
      assert.equal(await prisma.moduleEnrollment.count({
        where: { studentId: seed.studentA.id, moduleId: seed.moduleA.id, status: "ACTIVE" },
      }), 1);
      assert.equal(await prisma.enrollment.count({ where: { studentId: seed.studentA.id, courseId: seed.courseA.id } }), 0);
    });

    it("rejects a captured webhook replayed with a swapped receiptId", async () => {
      const seed = await seedTestData();
      const hmacSecret = "tenant_hmac_secret_key_12345";
      await prisma.tenant.update({
        where: { id: seed.tenantA.id },
        data: { paymobEnabled: true, paymobHmacSecret: hmacSecret, paymobSecretKey: "test_secret_key" },
      });

      const receiptA = await prisma.paymentReceipt.create({
        data: {
          studentId: seed.studentA.id,
          courseId: seed.courseA.id,
          tenantId: seed.tenantA.id,
          amount: 100,
          receiptImageUrl: "PAYMOB_GATEWAY",
          paymentMethod: "PAYMOB",
          status: "PENDING",
          paymobOrderId: "ORDER_SWAP_A",
          idempotencyKey: "swap-a",
        },
      });

      const receiptB = await prisma.paymentReceipt.create({
        data: {
          studentId: seed.studentA.id,
          courseId: seed.courseA.id,
          tenantId: seed.tenantA.id,
          amount: 100,
          receiptImageUrl: "PAYMOB_GATEWAY",
          paymentMethod: "PAYMOB",
          status: "PENDING",
          paymobOrderId: "ORDER_SWAP_B",
          idempotencyKey: "swap-b",
        },
      });

      // Attacker has a genuine signed payload for ORDER_SWAP_A and only changes
      // the unsigned query-string receiptId to target receipt B.
      const obj = buildTransaction({ order: { id: "ORDER_SWAP_A" } });
      const hmac = paymobHmac(obj, hmacSecret);

      const res = await createAgent()
        .post(`/api/v1/payments/paymob/webhook?receiptId=${receiptB.id}&hmac=${hmac}`)
        .send({ type: "TRANSACTION", obj });

      assert.equal(res.status, 400);
      const [aAfter, bAfter] = await Promise.all([
        prisma.paymentReceipt.findUnique({ where: { id: receiptA.id } }),
        prisma.paymentReceipt.findUnique({ where: { id: receiptB.id } }),
      ]);
      assert.equal(aAfter?.status, "PENDING");
      assert.equal(bAfter?.status, "PENDING");
    });

    it("rejects a webhook with a missing HMAC signature", async () => {
      const seed = await seedTestData();
      await prisma.tenant.update({
        where: { id: seed.tenantA.id },
        data: { paymobEnabled: true, paymobHmacSecret: "some_tenant_secret", paymobSecretKey: "test_secret_key" },
      });

      const receipt = await prisma.paymentReceipt.create({
        data: {
          studentId: seed.studentA.id,
          courseId: seed.courseA.id,
          tenantId: seed.tenantA.id,
          amount: 100,
          receiptImageUrl: "PAYMOB_GATEWAY",
          paymentMethod: "PAYMOB",
          status: "PENDING",
          paymobOrderId: "ORDER_NO_HMAC",
        },
      });

      const obj = buildTransaction({ order: { id: "ORDER_NO_HMAC" } });
      const res = await createAgent()
        .post("/api/v1/payments/paymob/webhook")
        .send({ type: "TRANSACTION", obj });

      assert.equal(res.status, 401);
      const after = await prisma.paymentReceipt.findUnique({ where: { id: receipt.id } });
      assert.equal(after?.status, "PENDING");
    });

    it("fails closed when no HMAC secret is configured anywhere", async () => {
      const seed = await seedTestData();
      const receipt = await prisma.paymentReceipt.create({
        data: {
          studentId: seed.studentA.id,
          courseId: seed.courseA.id,
          tenantId: seed.tenantA.id,
          amount: 100,
          receiptImageUrl: "PAYMOB_GATEWAY",
          paymentMethod: "PAYMOB",
          status: "PENDING",
          paymobOrderId: "ORDER_NO_SECRET",
        },
      });

      const obj = buildTransaction({ order: { id: "ORDER_NO_SECRET" } });
      const res = await createAgent()
        .post("/api/v1/payments/paymob/webhook?hmac=deadbeef")
        .send({ type: "TRANSACTION", obj });

      // 500 when nothing is configured, 401 when only the platform fallback
      // secret exists — never a 2xx approval.
      assert.ok([401, 500].includes(res.status), `unexpected status ${res.status}`);
      const after = await prisma.paymentReceipt.findUnique({ where: { id: receipt.id } });
      assert.equal(after?.status, "PENDING");
    });

    it("processes a refund callback: marks receipt REFUNDED and suspends enrollment", async () => {
      const seed = await seedTestData();
      const hmacSecret = "tenant_hmac_secret_key_12345";
      await prisma.tenant.update({
        where: { id: seed.tenantA.id },
        data: { paymobEnabled: true, paymobHmacSecret: hmacSecret, paymobSecretKey: "test_secret_key" },
      });

      await prisma.paymentReceipt.create({
        data: {
          studentId: seed.studentA.id,
          courseId: seed.courseA.id,
          tenantId: seed.tenantA.id,
          amount: 100,
          receiptImageUrl: "PAYMOB_GATEWAY",
          paymentMethod: "PAYMOB",
          status: "PENDING",
          paymobOrderId: "ORDER_REFUND",
        },
      });

      const agent = createAgent();

      // 1) Approve through a genuine success callback.
      const successObj = buildTransaction({ order: { id: "ORDER_REFUND" } });
      const successRes = await agent
        .post(`/api/v1/payments/paymob/webhook?hmac=${paymobHmac(successObj, hmacSecret)}`)
        .send({ type: "TRANSACTION", obj: successObj });
      assert.equal(successRes.status, 200);
      assert.equal(successRes.body.status, "approved");

      // 2) Refund callback must reverse the approval.
      const refundObj = buildTransaction({
        order: { id: "ORDER_REFUND" },
        is_refunded: true,
        success: true,
      });
      const refundRes = await agent
        .post(`/api/v1/payments/paymob/webhook?hmac=${paymobHmac(refundObj, hmacSecret)}`)
        .send({ type: "TRANSACTION", obj: refundObj });
      assert.equal(refundRes.status, 200);
      assert.equal(refundRes.body.status, "refunded");

      const receipt = await prisma.paymentReceipt.findFirst({ where: { paymobOrderId: "ORDER_REFUND" } });
      assert.equal(receipt?.status, "REFUNDED");

      const enrollment = await prisma.enrollment.findFirst({
        where: { studentId: seed.studentA.id, courseId: seed.courseA.id, tenantId: seed.tenantA.id },
      });
      assert.equal(enrollment?.status, "SUSPENDED");
    });

    it("does not let a late decline callback overwrite an approved receipt", async () => {
      const seed = await seedTestData();
      const hmacSecret = "tenant_hmac_secret_key_12345";
      await prisma.tenant.update({
        where: { id: seed.tenantA.id },
        data: { paymobEnabled: true, paymobHmacSecret: hmacSecret, paymobSecretKey: "test_secret_key" },
      });

      const receipt = await prisma.paymentReceipt.create({
        data: {
          studentId: seed.studentA.id,
          courseId: seed.courseA.id,
          tenantId: seed.tenantA.id,
          amount: 100,
          receiptImageUrl: "PAYMOB_GATEWAY",
          paymentMethod: "PAYMOB",
          status: "APPROVED",
          paymobOrderId: "ORDER_LATE_DECLINE",
        },
      });

      const declineObj = buildTransaction({
        order: { id: "ORDER_LATE_DECLINE" },
        success: false,
      });
      const res = await createAgent()
        .post(`/api/v1/payments/paymob/webhook?hmac=${paymobHmac(declineObj, hmacSecret)}`)
        .send({ type: "TRANSACTION", obj: declineObj });

      assert.equal(res.status, 200);
      assert.equal(res.body.status, "already_approved");
      const after = await prisma.paymentReceipt.findUnique({ where: { id: receipt.id } });
      assert.equal(after?.status, "APPROVED");
    });

    it("verifies payment verification endpoint for student callback", async () => {
      const seed = await seedTestData();
      const agent = createAgent();
      await login(agent, seed.studentA.email, seed.studentA.password, seed.tenantA.subdomain);

      const receipt = await prisma.paymentReceipt.create({
        data: {
          studentId: seed.studentA.id,
          courseId: seed.courseA.id,
          tenantId: seed.tenantA.id,
          amount: 100,
          receiptImageUrl: "PAYMOB_GATEWAY",
          paymentMethod: "PAYMOB",
          status: "APPROVED",
          paymobTransactionId: "TX_123456",
        },
      });

      await prisma.enrollment.create({
        data: {
          studentId: seed.studentA.id,
          courseId: seed.courseA.id,
          tenantId: seed.tenantA.id,
          status: "ACTIVE",
        },
      });

      const res = await agent
        .get(`/api/v1/payments/paymob/verify/${receipt.id}`)
        .set("x-tenant-subdomain", seed.tenantA.subdomain);

      assert.equal(res.status, 200);
      assert.equal(res.body.status, "APPROVED");
      assert.equal(res.body.isEnrolled, true);
      assert.equal(res.body.transactionId, "TX_123456");
    });
  });
});
