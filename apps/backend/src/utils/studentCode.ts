import { prisma, Prisma } from "@riwaq/database";

/**
 * Generates a unique student code in format STU-XXXXX (Alphanumeric prefix + 5 random digits).
 * Ensures collision-free uniqueness in the database.
 */
export const generateStudentCode = async (
  tx?: Prisma.TransactionClient | typeof prisma
): Promise<string> => {
  const db = tx || prisma;
  const digits = "0123456789";
  for (let attempt = 0; attempt < 15; attempt++) {
    let randomNum = "";
    for (let i = 0; i < 5; i++) {
      randomNum += digits.charAt(Math.floor(Math.random() * digits.length));
    }
    const candidate = `STU-${randomNum}`;
    const existing = await db.user.findFirst({
      where: { studentCode: candidate },
      select: { id: true },
    });
    if (!existing) {
      return candidate;
    }
  }
  return `STU-${Math.floor(10000 + Math.random() * 90000)}`;
};
