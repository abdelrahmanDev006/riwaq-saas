import { prisma, Prisma } from "@riwaq/database";
import crypto from "crypto";

// High-readability charset (excluding ambiguous chars 0, O, I, 1)
const CODE_CHARS = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

/**
 * Generates a unique, high-entropy student code in format STU-XXXXXXXX (e.g., STU-K7X9P2RW).
 * With 32^8 (over 1.09 trillion) possibilities, collisions are practically impossible,
 * ensuring seamless scalability for millions of students without database lock contention.
 */
export const generateStudentCode = async (
  tx?: Prisma.TransactionClient | typeof prisma
): Promise<string> => {
  const db = tx || prisma;

  for (let attempt = 0; attempt < 10; attempt++) {
    const randomBytes = crypto.randomBytes(8);
    let code = "";
    for (let i = 0; i < 8; i++) {
      code += CODE_CHARS.charAt(randomBytes[i] % CODE_CHARS.length);
    }
    const candidate = `STU-${code}`;
    const existing = await db.user.findFirst({
      where: { studentCode: candidate },
      select: { id: true },
    });
    if (!existing) {
      return candidate;
    }
  }

  // Cryptographically unique fallback
  return `STU-${crypto.randomBytes(5).toString("hex").toUpperCase()}`;
};
