import "./env";
import assert from "node:assert/strict";
import { it } from "node:test";
import { createAgent, login, prisma, seedTestData } from "./setup";
import { drainBackgroundTasks } from "../utils/backgroundTasks";

it("payment notification producer is drained while its initial recipient lookup is pending", async () => {
  const seed = await seedTestData();
  const agent = createAgent();
  await login(agent, seed.tenantAdminA.email, seed.tenantAdminA.password, seed.tenantA.subdomain);
  const receipt = await prisma.paymentReceipt.create({ data: {
    tenantId: seed.tenantA.id, studentId: seed.studentA.id, courseId: seed.courseA.id,
    amount: seed.courseA.price, status: "PENDING", receiptImageUrl: "https://example.test/receipt.png", paymentMethod: "INSTAPAY",
  } });
  const original = prisma.user.findUnique;
  let release!: () => void;
  let ready!: () => void;
  const pendingRead = new Promise<void>(resolve => { release = resolve; });
  const started = new Promise<void>(resolve => { ready = resolve; });
  Reflect.set(prisma.user, "findUnique", async (args: { where?: { id?: string }; select?: { email?: boolean } }) => {
    const result = await Reflect.apply(original, prisma.user, [args]);
    if (args.where?.id === seed.studentA.id && args.select?.email) { ready(); await pendingRead; }
    return result;
  });
  try {
    const response = await agent.post(`/api/v1/payments/${receipt.id}/approve`).set("x-tenant-subdomain", seed.tenantA.subdomain).send({});
    assert.equal(response.status, 200);
    await started;
    let drained = false;
    const draining = drainBackgroundTasks().then(() => { drained = true; });
    await new Promise(resolve => setTimeout(resolve, 20));
    assert.equal(drained, false, "reset drain must wait for the producer before its insert is registered");
    release(); await draining;
    assert.equal(await prisma.notification.count({ where: { userId: seed.studentA.id, type: "ENROLLMENT_APPROVED" } }), 1);
  } finally {
    release(); Reflect.set(prisma.user, "findUnique", original); await drainBackgroundTasks();
  }
});
