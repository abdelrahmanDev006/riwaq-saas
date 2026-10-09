import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { prisma, resetDatabase, seedTestData, createAgent, login, SeedResult, TestAgent } from "./setup";

describe("Refund entitlement and account boundaries", () => {
  let data: SeedResult;
  let student: TestAgent;
  let admin: TestAgent;
  let otherLessonId: string;

  beforeEach(async () => {
    await resetDatabase();
    data = await seedTestData();
    await prisma.lesson.update({ where: { id: data.lessonA.id }, data: { videoUrl: `tenants/${data.tenantA.id}/courses/refund-test.mp4` } });
    const lesson = await prisma.lesson.create({ data: {
      title: "Unpurchased lesson", order: 1, moduleId: data.moduleA.id, tenantId: data.tenantA.id,
      videoUrl: `tenants/${data.tenantA.id}/courses/refund-test.mp4`,
    } });
    otherLessonId = lesson.id;
    student = createAgent();
    admin = createAgent();
    await login(student, data.studentA.email, data.studentA.password, data.tenantA.subdomain);
    await login(admin, data.tenantAdminA.email, data.tenantAdminA.password, data.tenantA.subdomain);
  });

  const purchase = async (lessonId: string | null = null) => {
    const receipt = await prisma.paymentReceipt.create({ data: {
      tenantId: data.tenantA.id, studentId: data.studentA.id, courseId: data.courseA.id,
      lessonId, amount: lessonId ? 20 : 100, status: "APPROVED", receiptImageUrl: "test-receipt",
    } });
    if (lessonId) {
      await prisma.lessonEnrollment.upsert({ where: { studentId_lessonId: { studentId: data.studentA.id, lessonId } },
        create: { tenantId: data.tenantA.id, studentId: data.studentA.id, lessonId }, update: { status: "ACTIVE" } });
    } else {
      await prisma.enrollment.upsert({ where: { studentId_courseId: { studentId: data.studentA.id, courseId: data.courseA.id } },
        create: { tenantId: data.tenantA.id, studentId: data.studentA.id, courseId: data.courseA.id }, update: { status: "ACTIVE" } });
    }
    return receipt;
  };
  const request = async (receiptId: string) => {
    const res = await student.post(`/api/v1/payments/${receiptId}/refund`).set("x-tenant-subdomain", data.tenantA.subdomain).send({ reason: "Please refund" });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    return res.body.refund.id as string;
  };
  const approve = (refundId: string) => admin.post(`/api/v1/payments/refunds/${refundId}/approve`).set("x-tenant-subdomain", data.tenantA.subdomain);
  const stream = (lessonId = data.lessonA.id) => student.get(`/api/v1/lessons/${lessonId}/stream-url`).set("x-tenant-subdomain", data.tenantA.subdomain);

  it("manual lesson refund revokes only that lesson entitlement", async () => {
    const receipt = await purchase(data.lessonA.id);
    await purchase(otherLessonId);
    assert.equal((await stream()).status, 200);
    const refundId = await request(receipt.id);
    const approved = await approve(refundId);
    assert.equal(approved.status, 200);
    assert.equal(approved.body.refund.status, "APPROVED");
    assert.equal((await stream()).status, 403);
    assert.equal((await stream(otherLessonId)).status, 200);
  });

  it("full-course refund preserves a separate lesson purchase without granting other lessons", async () => {
    const receipt = await purchase();
    await purchase(data.lessonA.id);
    assert.equal((await approve(await request(receipt.id))).status, 200);
    assert.equal((await stream(otherLessonId)).status, 403);
    assert.equal((await stream()).status, 200);
  });

  it("refunding a lesson preserves independent full-course coverage", async () => {
    await purchase();
    const lessonReceipt = await purchase(data.lessonA.id);
    assert.equal((await approve(await request(lessonReceipt.id))).status, 200);
    assert.equal((await stream()).status, 200);
    assert.equal((await stream(otherLessonId)).status, 200);
    assert.equal(await prisma.lessonEnrollment.count({ where: { studentId: data.studentA.id, lessonId: data.lessonA.id, status: "ACTIVE" } }), 0);
  });

  for (const lessonOnly of [false, true]) {
    it(`refund preserves a second approved ${lessonOnly ? "lesson" : "course"} receipt`, async () => {
      const first = await purchase(lessonOnly ? data.lessonA.id : null);
      const second = await purchase(lessonOnly ? data.lessonA.id : null);
      assert.equal((await approve(await request(first.id))).status, 200);
      assert.equal((await stream()).status, 200);
      assert.equal((await prisma.paymentReceipt.findUniqueOrThrow({ where: { id: second.id } })).status, "APPROVED");
      assert.equal((await approve(await request(second.id))).status, 200);
      assert.equal((await stream()).status, 403);
    });
  }

  it("account suspend/reactivate preserves refunded and valid historic enrollments", async () => {
    const receipt = await purchase();
    await purchase(data.lessonA.id);
    assert.equal((await approve(await request(receipt.id))).status, 200);
    const toggle = () => admin.post(`/api/v1/students/${data.studentA.id}/toggle-status`).set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal((await toggle()).body.isSuspended, true);
    assert.equal((await stream()).status, 403);
    assert.equal((await student.post(`/api/v1/lessons/${data.lessonA.id}/like`).set("x-tenant-subdomain", data.tenantA.subdomain)).status, 403);
    assert.equal((await toggle()).body.isSuspended, false);
    assert.equal((await stream(otherLessonId)).status, 403);
    assert.equal((await stream()).status, 200);
  });

  it("account suspension leaves a valid full-course enrollment active and blocks access until reactivation", async () => {
    await purchase();
    const toggle = () => admin.post(`/api/v1/students/${data.studentA.id}/toggle-status`).set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal((await toggle()).body.isSuspended, true);
    assert.equal((await stream()).status, 403);
    assert.equal((await prisma.enrollment.findFirstOrThrow({ where: { studentId: data.studentA.id, courseId: data.courseA.id } })).status, "ACTIVE");
    assert.equal((await toggle()).body.isSuspended, false);
    assert.equal((await stream()).status, 200);
  });

  it("lesson purchasers may comment and like only their purchased lesson, including after downgrade", async () => {
    const receipt = await purchase(data.lessonA.id);
    await prisma.tenant.update({ where: { id: data.tenantA.id }, data: { plan: "FREE" } });
    await prisma.tenantSubscription.create({ data: { tenantId: data.tenantA.id, plan: "FREE", status: "EXPIRED", currentPeriodEnd: new Date("2020-01-01") } });
    assert.equal((await student.post(`/api/v1/lessons/${data.lessonA.id}/comments`).set("x-tenant-subdomain", data.tenantA.subdomain).send({ content: "Question about my lesson" })).status, 201);
    assert.equal((await student.post(`/api/v1/lessons/${data.lessonA.id}/like`).set("x-tenant-subdomain", data.tenantA.subdomain)).status, 200);
    assert.equal((await student.post(`/api/v1/lessons/${otherLessonId}/comments`).set("x-tenant-subdomain", data.tenantA.subdomain).send({ content: "No entitlement" })).status, 403);
    assert.equal((await student.post(`/api/v1/lessons/${otherLessonId}/like`).set("x-tenant-subdomain", data.tenantA.subdomain)).status, 403);
    assert.equal((await approve(await request(receipt.id))).status, 200);
    assert.equal((await student.post(`/api/v1/lessons/${data.lessonA.id}/like`).set("x-tenant-subdomain", data.tenantA.subdomain)).status, 403);
  });

  it("refund resolution survives expiry and downgrade and still requires receipt ownership", async () => {
    const receipt = await purchase();
    await prisma.tenant.update({ where: { id: data.tenantA.id }, data: { plan: "FREE" } });
    await prisma.tenantSubscription.create({ data: { tenantId: data.tenantA.id, plan: "FREE", status: "EXPIRED", currentPeriodEnd: new Date("2020-01-01") } });
    const id = await request(receipt.id);
    const res = await approve(id);
    assert.equal(res.status, 200);
    assert.equal((await stream()).status, 403);
    assert.equal((await student.get("/api/v1/payments/refunds").set("x-tenant-subdomain", data.tenantA.subdomain)).status, 200);
    assert.equal((await admin.get("/api/v1/payments/refunds").set("x-tenant-subdomain", data.tenantA.subdomain)).status, 200);
  });

  it("refund reason rejects invalid types and excessively long text", async () => {
    const receipt = await purchase();
    for (const reason of ["x".repeat(2001), { nested: "reason" }, 42]) {
      const res = await student.post(`/api/v1/payments/${receipt.id}/refund`).set("x-tenant-subdomain", data.tenantA.subdomain).send({ reason });
      assert.equal(res.status, 400);
    }
    assert.equal(await prisma.refundRequest.count(), 0);
  });

  it("refund list scopes tenant and student, checks staff permission, and projects only needed receipt data", async () => {
    const own = await purchase();
    const ownId = await request(own.id);
    const adminReceipt = await prisma.paymentReceipt.create({ data: { tenantId: data.tenantA.id, studentId: data.tenantAdminA.id, courseId: data.courseA.id, amount: 100, status: "APPROVED", receiptImageUrl: "private-key" } });
    await prisma.refundRequest.create({ data: { tenantId: data.tenantA.id, receiptId: adminReceipt.id, amount: 100 } });
    const foreign = await prisma.paymentReceipt.create({ data: { tenantId: data.tenantB.id, studentId: data.studentB.id, courseId: data.courseB.id, amount: 200, status: "APPROVED", receiptImageUrl: "private-key" } });
    await prisma.refundRequest.create({ data: { tenantId: data.tenantB.id, receiptId: foreign.id, amount: 200 } });
    const list = (agent: TestAgent, query = "") => agent.get(`/api/v1/payments/refunds${query}`).set("x-tenant-subdomain", data.tenantA.subdomain);
    const ownList = await list(student, "?status=PENDING&page=1&limit=20");
    assert.equal(ownList.status, 200);
    assert.deepEqual(ownList.body.pagination, { page: 1, limit: 20, total: 1, totalPages: 1 });
    assert.equal(ownList.body.refunds[0].id, ownId);
    assert.ok(ownList.body.refunds.every((r: { receipt: { studentId: string } }) => r.receipt.studentId === data.studentA.id));
    assert.deepEqual(Object.keys(ownList.body.refunds[0]).sort(), ["id", "amount", "reason", "status", "receiptId", "reviewedAt", "createdAt", "receipt"].sort());
    assert.deepEqual(Object.keys(ownList.body.refunds[0].receipt).sort(), ["id", "studentId", "lessonId", "courseId", "course", "lesson", "student"].sort());
    assert.deepEqual(Object.keys(ownList.body.refunds[0].receipt.student).sort(), ["firstName", "lastName", "studentCode"].sort());
    const staffList = await list(admin, "?status=PENDING&page=1&limit=1");
    assert.equal(staffList.status, 200);
    assert.equal(staffList.body.refunds.length, 1);
    assert.deepEqual(staffList.body.pagination, { page: 1, limit: 1, total: 2, totalPages: 2 });
    const instructor = createAgent();
    await login(instructor, data.instructorA.email, data.instructorA.password, data.tenantA.subdomain);
    assert.equal((await list(instructor)).body.pagination.total, 2);
    const instructorRecord = await prisma.user.findUniqueOrThrow({ where: { id: data.instructorA.id } });
    const deniedInstructor = await prisma.user.create({ data: { tenantId: data.tenantA.id, role: "INSTRUCTOR", email: "denied@tenant-a.test",
      firstName: "Denied", lastName: "Instructor", passwordHash: instructorRecord.passwordHash, permissions: [] } });
    const denied = createAgent();
    await login(denied, deniedInstructor.email, data.instructorA.password, data.tenantA.subdomain);
    assert.equal((await list(denied)).status, 403);
    assert.equal((await student.post(`/api/v1/payments/${adminReceipt.id}/refund`).set("x-tenant-subdomain", data.tenantA.subdomain).send({})).status, 404);
    assert.equal((await approve((await prisma.refundRequest.findUniqueOrThrow({ where: { receiptId: foreign.id } })).id)).status, 404);
    assert.equal((await student.get("/api/v1/payments/refunds").set("x-tenant-subdomain", data.tenantB.subdomain)).status, 403);
    assert.equal((await approve(ownId)).status, 200);
    assert.equal((await list(student, "?status=PENDING")).body.pagination.total, 0);
    assert.equal((await list(student, "?status=APPROVED")).body.pagination.total, 1);
  });

  it("refund list rejects malformed filters and clamps large limits", async () => {
    for (const query of ["status=INVALID", "page=abc", "page=1.5", "page=0", "limit=-1", "limit=20oops", "page=999999999", "status=PENDING&status=APPROVED"]) {
      assert.equal((await admin.get(`/api/v1/payments/refunds?${query}`).set("x-tenant-subdomain", data.tenantA.subdomain)).status, 400);
    }
    const res = await admin.get("/api/v1/payments/refunds?limit=500").set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(res.status, 200);
    assert.equal(res.body.pagination.limit, 100);
  });

  it("simultaneous refund requests produce one request and a conflict response", async () => {
    const receipt = await purchase();
    // Delay the first unique insert's commit so both requests observe absence.
    await prisma.$executeRawUnsafe(`CREATE FUNCTION test_refund_request_delay() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN PERFORM pg_sleep(0.2); RETURN NEW; END $$`);
    await prisma.$executeRawUnsafe(`CREATE CONSTRAINT TRIGGER test_refund_request_delay AFTER INSERT ON "RefundRequest" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION test_refund_request_delay()`);
    try {
      const send = () => student.post(`/api/v1/payments/${receipt.id}/refund`).set("x-tenant-subdomain", data.tenantA.subdomain).send({ reason: "Concurrent request" });
      const results = await Promise.all([send(), send()]);
      assert.deepEqual(results.map(r => r.status).sort(), [201, 409]);
      assert.equal(await prisma.refundRequest.count({ where: { receiptId: receipt.id } }), 1);
    } finally {
      await prisma.$executeRawUnsafe(`DROP TRIGGER test_refund_request_delay ON "RefundRequest"`);
      await prisma.$executeRawUnsafe(`DROP FUNCTION test_refund_request_delay()`);
    }
  });

  it("concurrent reviews of one request approve once and decrement coupon use once", async () => {
    const coupon = await prisma.coupon.create({ data: { tenantId: data.tenantA.id, code: "REFUND", discountType: "FIXED", discountValue: 5, usedCount: 2 } });
    const receipt = await purchase();
    await prisma.paymentReceipt.update({ where: { id: receipt.id }, data: { couponId: coupon.id } });
    const id = await request(receipt.id);
    const results = await Promise.all([approve(id), approve(id)]);
    assert.deepEqual(results.map(r => r.status).sort(), [200, 404]);
    assert.equal((await prisma.coupon.findUniqueOrThrow({ where: { id: coupon.id } })).usedCount, 1);
    assert.equal((await stream()).status, 403);
  });

  it("simultaneous refunds of distinct course receipts cannot leave access without approved coverage", async () => {
    const first = await purchase();
    const second = await purchase();
    const firstId = await request(first.id);
    const secondId = await request(second.id);
    // A deferred trigger delays each commit after its coverage decision. This
    // exposes both transactions to the other's uncommitted APPROVED receipt.
    await prisma.$executeRawUnsafe(`CREATE FUNCTION test_refund_delay_commit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN PERFORM pg_sleep(0.3); RETURN NEW; END $$`);
    await prisma.$executeRawUnsafe(`CREATE CONSTRAINT TRIGGER test_refund_delay_commit AFTER UPDATE ON "PaymentReceipt" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.status = 'REFUNDED' AND OLD.status = 'APPROVED') EXECUTE FUNCTION test_refund_delay_commit()`);
    try {
      const results = await Promise.all([approve(firstId), approve(secondId)]);
      assert.deepEqual(results.map(r => r.status), [200, 200]);
      assert.equal(await prisma.paymentReceipt.count({ where: { studentId: data.studentA.id, status: "APPROVED" } }), 0);
      assert.equal((await stream()).status, 403);
    } finally {
      await prisma.$executeRawUnsafe(`DROP TRIGGER test_refund_delay_commit ON "PaymentReceipt"`);
      await prisma.$executeRawUnsafe(`DROP FUNCTION test_refund_delay_commit()`);
    }
  });

  for (const lessonOnly of [false, true]) {
    it(`signed Paymob reversal revokes ${lessonOnly ? "lesson" : "course"} coverage and preserves independent purchases`, async () => {
      const receipt = await purchase(lessonOnly ? data.lessonA.id : null);
      await purchase(lessonOnly ? otherLessonId : data.lessonA.id);
      const secret = "local-test-hmac-only";
      await prisma.tenant.update({ where: { id: data.tenantA.id }, data: { paymobEnabled: true, paymobHmacSecret: secret, paymobSecretKey: "local-test-only" } });
      await prisma.paymentReceipt.update({ where: { id: receipt.id }, data: { paymentMethod: "PAYMOB", paymobOrderId: "REVERSAL_ORDER" } });
      const obj = { amount_cents: 10000, created_at: "2026-01-01T00:00:00Z", currency: "EGP", error_occured: false, has_parent_transaction: false,
        id: 1234, integration_id: 1, is_3d_secure: true, is_auth: false, is_capture: false, is_refunded: true, is_standalone_payment: true,
        is_voided: false, order: { id: "REVERSAL_ORDER" }, owner: 1, pending: false, source_data: { pan: "1234", sub_type: "Visa", type: "card" }, success: true };
      const fields = [obj.amount_cents, obj.created_at, obj.currency, obj.error_occured, obj.has_parent_transaction, obj.id, obj.integration_id, obj.is_3d_secure, obj.is_auth,
        obj.is_capture, obj.is_refunded, obj.is_standalone_payment, obj.is_voided, obj.order.id, obj.owner, obj.pending, obj.source_data.pan, obj.source_data.sub_type, obj.source_data.type, obj.success];
      const hmac = crypto.createHmac("sha512", secret).update(fields.map(String).join("")).digest("hex");
      const callback = () => createAgent().post(`/api/v1/payments/paymob/webhook?hmac=${hmac}`).send({ type: "TRANSACTION", obj });
      assert.equal((await callback()).body.status, "refunded");
      assert.equal((await callback()).body.status, "already_processed");
      assert.equal((await stream(lessonOnly ? data.lessonA.id : otherLessonId)).status, 403);
      assert.equal((await stream(lessonOnly ? otherLessonId : data.lessonA.id)).status, 200);
    });
  }
});
