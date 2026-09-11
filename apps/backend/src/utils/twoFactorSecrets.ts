import crypto from "crypto";
import { env } from "../config/env";
import { normalizeBackupCode } from "./totp";

const ENCRYPTION_CONTEXT = "riwaq-2fa-v1";

const getRootSecret = (): string => {
  const provided = env.TOTP_ENCRYPTION_KEY;
  return provided && provided.trim() ? provided.trim() : env.JWT_SECRET;
};

const deriveEncryptionKey = (): Buffer =>
  crypto.createHash("sha256").update(`${ENCRYPTION_CONTEXT}:encrypt:${getRootSecret()}`).digest();

const deriveBackupHashKey = (): Buffer =>
  crypto.createHash("sha256").update(`${ENCRYPTION_CONTEXT}:backup:${getRootSecret()}`).digest();

/**
 * Encrypts the TOTP secret with AES-256-GCM so a database leak alone does not
 * expose second-factor seeds. Output format: v1.<iv>.<tag>.<ciphertext> (base64).
 */
export const encryptSecret = (plain: string): string => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", deriveEncryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  return `v1.${iv.toString("base64")}.${tag.toString("base64")}.${ciphertext.toString("base64")}`;
};

export const decryptSecret = (payload: string): string => {
  const parts = (payload || "").split(".");
  if (parts.length !== 4 || parts[0] !== "v1") {
    throw new Error("Invalid encrypted secret payload");
  }

  const iv = Buffer.from(parts[1], "base64");
  const tag = Buffer.from(parts[2], "base64");
  const ciphertext = Buffer.from(parts[3], "base64");

  if (iv.length !== 12 || tag.length !== 16 || ciphertext.length === 0) {
    throw new Error("Invalid encrypted secret payload");
  }

  const decipher = crypto.createDecipheriv("aes-256-gcm", deriveEncryptionKey(), iv);
  decipher.setAuthTag(tag);

  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
};

/**
 * Backup codes are high-entropy, so a keyed SHA-256 digest is sufficient and
 * keeps verification cheap. The key never leaves the server environment.
 */
export const hashBackupCode = (code: string): string =>
  crypto.createHmac("sha256", deriveBackupHashKey()).update(normalizeBackupCode(code)).digest("hex");

export const verifyAndConsumeBackupCode = (
  hashes: string[],
  code: string,
): { matched: boolean; remainingHashes: string[] } => {
  const target = hashBackupCode(code);
  const targetBuffer = Buffer.from(target, "hex");

  let matchedIndex = -1;
  for (let i = 0; i < hashes.length; i++) {
    const stored = Buffer.from(hashes[i], "hex");
    if (stored.length === targetBuffer.length && crypto.timingSafeEqual(stored, targetBuffer)) {
      matchedIndex = i;
      break;
    }
  }

  if (matchedIndex === -1) {
    return { matched: false, remainingHashes: hashes };
  }

  return {
    matched: true,
    remainingHashes: hashes.filter((_, index) => index !== matchedIndex),
  };
};
