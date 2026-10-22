import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { activateTenantPlan, createAgent, resetDatabase, seedTestData, login, SeedResult } from "./setup";
import { prisma } from "@riwaq/database";
import bcrypt from "bcrypt";

describe("Race Conditions", () => {
  let data: SeedResult;

  beforeEach(async () => {
    await resetDatabase();
    data = await seedTestData();
  });

  it("Coupon race condition: prevents using coupon beyond maxUses concurrently", async () => {
    const passwordHash = await bcrypt.hash("SecurePassword123!", 10);
    const student1 = createAgent();
    await login(student1, data.studentA.email, data.studentA.password, data.tenantA.subdomain);

    const student2 = createAgent();
    await prisma.user.create({
      data: {
        tenantId: data.tenantA.id,
        firstName: "Student 2",
        lastName: "Race",
        email: "student2_race@example.com",
        passwordHash,
        role: "STUDENT"
      }
    });
    await login(student2, "student2_race@example.com", "SecurePassword123!", data.tenantA.subdomain);

    const coupon = await prisma.coupon.create({
      data: {
        tenantId: data.tenantA.id,
        code: "RACE1",
        discountType: "PERCENTAGE",
        discountValue: 100,
        maxUses: 1,
        isActive: true,
      }
    });

    const body1 = {
      amount: 0,
      receiptImageUrl: `tenants/${data.tenantA.id}/receipts/race1.pdf`,
      paymentMethod: "INSTAPAY",
      courseId: data.courseA.id,
      senderPhone: "01012345678",
      couponCode: "RACE1",
      idempotencyKey: "rc-coupon-1",
    };

    const body2 = {
      amount: 0,
      receiptImageUrl: `tenants/${data.tenantA.id}/receipts/race2.pdf`,
      paymentMethod: "INSTAPAY",
      courseId: data.courseA.id,
      senderPhone: "01012345678",
      couponCode: "RACE1",
      idempotencyKey: "rc-coupon-2",
    };

    const [res1, res2] = await Promise.all([
      student1.post("/api/v1/payments/receipts").set("x-tenant-subdomain", data.tenantA.subdomain).send(body1),
      student2.post("/api/v1/payments/receipts").set("x-tenant-subdomain", data.tenantA.subdomain).send(body2)
    ]);

    const statuses = [res1.status, res2.status];
    assert.ok(
      statuses.includes(201) && !statuses.every((s) => s === 201),
      "One request should succeed and one should fail due to coupon exhaustion"
    );

    const updatedCoupon = await prisma.coupon.findUnique({ where: { id: coupon.id } });
    assert.equal(updatedCoupon?.usedCount, 1, "Coupon usedCount should be exactly 1");
  });

  it("Registration limits race condition: prevents exceeding maxStudents", async () => {
    await prisma.tenant.update({
      where: { id: data.tenantA.id },
      data: { plan: "FREE" }
    });

    await activateTenantPlan(data.tenantA.id);
    const currentStudents = await prisma.user.count({ where: { tenantId: data.tenantA.id, role: "STUDENT" } });
    const limit = 50;
    const toCreate = limit - currentStudents - 1;
    const passwordHash = await bcrypt.hash("password", 10);
    for (let i = 0; i < toCreate; i++) {
      await prisma.user.create({
        data: {
          tenantId: data.tenantA.id,
          firstName: `Filler2_${i}`,
          lastName: "Student",
          email: `filler2_${i}@example.com`,
          passwordHash,
          role: "STUDENT"
        }
      });
    }

    const agent1 = createAgent();
    const agent2 = createAgent();

    const [res1, res2] = await Promise.all([
      agent1.post("/api/v1/auth/register").set("x-tenant-subdomain", data.tenantA.subdomain).send({ phone: "01012345678",
        firstName: "Race1",
        lastName: "Student",
        email: "race1@example.com",
        password: "Password123!"
      }),
      agent2.post("/api/v1/auth/register").set("x-tenant-subdomain", data.tenantA.subdomain).send({ phone: "01012345678",
        firstName: "Race2",
        lastName: "Student",
        email: "race2@example.com",
        password: "Password123!"
      })
    ]);

    const statuses = [res1.status, res2.status];
    assert.ok(
      statuses.includes(201) && !statuses.every((s) => s === 201),
      "One request should succeed and one should fail due to enrollment limit"
    );

    const finalStudents = await prisma.user.count({ where: { tenantId: data.tenantA.id, role: "STUDENT" } });
    assert.equal(finalStudents, 50, "Should not exceed the FREE plan maxStudents limit");
  });
});
