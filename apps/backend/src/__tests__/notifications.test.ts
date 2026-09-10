import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createAgent, prisma, seedTestData, SeedResult } from "./setup";
import { createNotification, notifyTenantStaff } from "../utils/notification";

describe("Notifications API & Multi-Tenant Security", () => {
  let data: SeedResult;

  beforeEach(async () => {
    data = await seedTestData();
  });

  it("returns empty notification list and 0 unread for a new student", async () => {
    const agent = createAgent();
    await agent
      .post("/api/v1/auth/login")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ email: data.studentA.email, password: data.studentA.password });

    const res = await agent
      .get("/api/v1/notifications")
      .set("x-tenant-subdomain", data.tenantA.subdomain);

    assert.equal(res.status, 200);
    assert.equal(res.body.unreadCount, 0);
    assert.deepEqual(res.body.notifications, []);
  });

  it("marks a notification as read individually and counts unread accurately", async () => {
    const notif = await createNotification({
      userId: data.studentA.id,
      tenantId: data.tenantA.id,
      type: "ENROLLMENT_APPROVED",
      title: "تم تفعيل اشتراكك",
      message: "تم تفعيل الكورس بنجاح",
      link: "/courses/123",
    });
    assert.ok(notif);

    const agent = createAgent();
    await agent
      .post("/api/v1/auth/login")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ email: data.studentA.email, password: data.studentA.password });

    // Verify unread count is 1
    const listRes1 = await agent
      .get("/api/v1/notifications")
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(listRes1.status, 200);
    assert.equal(listRes1.body.unreadCount, 1);
    assert.equal(listRes1.body.notifications.length, 1);
    assert.equal(listRes1.body.notifications[0].isRead, false);

    // Mark as read
    const readRes = await agent
      .patch(`/api/v1/notifications/${notif.id}/read`)
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(readRes.status, 200);
    assert.equal(readRes.body.notification.isRead, true);

    // Verify unread count is now 0
    const listRes2 = await agent
      .get("/api/v1/notifications")
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(listRes2.body.unreadCount, 0);
    assert.equal(listRes2.body.notifications[0].isRead, true);
  });

  it("marks all notifications as read at once", async () => {
    await createNotification({
      userId: data.studentA.id,
      tenantId: data.tenantA.id,
      type: "COMMENT_REPLY",
      title: "رد جديد",
      message: "تم الرد على تعليقك",
    });
    await createNotification({
      userId: data.studentA.id,
      tenantId: data.tenantA.id,
      type: "QUIZ_GRADED",
      title: "نتيجة الاختبار",
      message: "حصلت على 90%",
    });

    const agent = createAgent();
    await agent
      .post("/api/v1/auth/login")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ email: data.studentA.email, password: data.studentA.password });

    const list1 = await agent
      .get("/api/v1/notifications")
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(list1.body.unreadCount, 2);

    const readAllRes = await agent
      .patch("/api/v1/notifications/read-all")
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(readAllRes.status, 200);

    const list2 = await agent
      .get("/api/v1/notifications")
      .set("x-tenant-subdomain", data.tenantA.subdomain);
    assert.equal(list2.body.unreadCount, 0);
  });

  it("enforces tenant and user isolation: Tenant B user cannot read Tenant A notification", async () => {
    const notifA = await createNotification({
      userId: data.studentA.id,
      tenantId: data.tenantA.id,
      type: "ENROLLMENT_APPROVED",
      title: "إشعار Tenant A",
      message: "سري للغاية",
    });
    assert.ok(notifA);

    const agentB = createAgent();
    await agentB
      .post("/api/v1/auth/login")
      .set("x-tenant-subdomain", data.tenantB.subdomain)
      .send({ email: data.studentB.email, password: data.studentB.password });

    const res = await agentB
      .patch(`/api/v1/notifications/${notifA.id}/read`)
      .set("x-tenant-subdomain", data.tenantB.subdomain);

    assert.equal(res.status, 404);
  });

  it("notifies all tenant staff when notifyTenantStaff is called", async () => {
    await notifyTenantStaff(data.tenantA.id, {
      type: "PAYMENT_RECEIVED",
      title: "طلب اشتراك جديد",
      message: "طالب جديد قدم إيصال",
      link: "/dashboard",
    });

    const agentAdmin = createAgent();
    await agentAdmin
      .post("/api/v1/auth/login")
      .set("x-tenant-subdomain", data.tenantA.subdomain)
      .send({ email: data.tenantAdminA.email, password: data.tenantAdminA.password });

    const res = await agentAdmin
      .get("/api/v1/notifications")
      .set("x-tenant-subdomain", data.tenantA.subdomain);

    assert.equal(res.status, 200);
    assert.equal(res.body.unreadCount, 1);
    assert.equal(res.body.notifications[0].type, "PAYMENT_RECEIVED");
  });
});
