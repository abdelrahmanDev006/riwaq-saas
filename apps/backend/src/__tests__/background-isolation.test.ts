import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { prisma, resetDatabase } from "./setup";
import { createNotification, notifyTenantStaff } from "../utils/notification";

test("test resets drain notification persistence before removing referenced users", async () => {
  await resetDatabase();
  const tenant = await prisma.tenant.create({data:{name:"Background test",subdomain:"background-test"}});
  const user = await prisma.user.create({data:{email:"background@example.test",firstName:"Test",lastName:"User",role:"TENANT_ADMIN",passwordHash:"synthetic-test-hash",tenantId:tenant.id}});
  const errors: unknown[][] = [];
  mock.method(console, "error", (...args: unknown[]) => errors.push(args));
  try {
    const params = {type:"SYSTEM" as const,title:"synthetic",message:"synthetic"};
    const direct = createNotification({...params,userId:user.id,tenantId:tenant.id});
    const staff = notifyTenantStaff(tenant.id,params);
    await resetDatabase();
    await Promise.all([direct,staff]);
    assert.deepEqual(errors, []);
    assert.equal(await prisma.notification.count(),0);
    assert.equal(await prisma.user.count(),0);
  } finally {
    mock.restoreAll();
  }
});
