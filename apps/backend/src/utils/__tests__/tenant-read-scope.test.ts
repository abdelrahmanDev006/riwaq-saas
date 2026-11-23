import "../../__tests__/env";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { prisma, withTenantReader } from "@riwaq/database";

test("the database reader isolates two concurrent academy scopes", async () => {
  const suffix = randomUUID();
  const [a, b] = await Promise.all([
    prisma.tenant.create({ data: { name: "Reader A", subdomain: `reader-a-${suffix}` } }),
    prisma.tenant.create({ data: { name: "Reader B", subdomain: `reader-b-${suffix}` } }),
  ]);

  try {
    await prisma.course.createMany({ data: [
      { title: "Same fixture title", tenantId: a.id, price: 0 },
      { title: "Same fixture title", tenantId: b.id, price: 0 },
    ] });

    const matches = () => prisma.course.findMany({
      where: { title: "Same fixture title" }, select: { tenantId: true },
    });
    const [rowsA, rowsB] = await Promise.all([
      withTenantReader(a.id, matches),
      withTenantReader(b.id, matches),
    ]);
    assert.deepEqual(rowsA, [{ tenantId: a.id }]);
    assert.deepEqual(rowsB, [{ tenantId: b.id }]);
    assert.equal((await matches()).length, 2);
  } finally {
    await prisma.tenant.deleteMany({ where: { id: { in: [a.id, b.id] } } });
  }
});
