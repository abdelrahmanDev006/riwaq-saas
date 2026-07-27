const { PrismaClient } = require("@prisma/client");

if (process.env.ALLOW_DB_SUMMARY !== "true") {
  console.error("Refusing to read production data. Set ALLOW_DB_SUMMARY=true to print a safe aggregate summary.");
  process.exit(1);
}

const prisma = new PrismaClient();

async function main() {
  const [tenants, users, courses, receipts] = await Promise.all([
    prisma.tenant.count(),
    prisma.user.groupBy({ by: ["role"], _count: { role: true } }),
    prisma.course.count(),
    prisma.paymentReceipt.groupBy({ by: ["status"], _count: { status: true } }),
  ]);

  console.log(JSON.stringify({ tenants, users, courses, receipts }, null, 2));
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
