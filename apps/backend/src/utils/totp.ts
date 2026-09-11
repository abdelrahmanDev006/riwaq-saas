import crypto from "crypto";

export const TOTP_PERIOD_SECONDS = 30;
export const TOTP_DIGITS = 6;
export const TOTP_WINDOW = 1;
export const BACKUP_CODE_COUNT = 8;

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
// Crockford-style alphabet with ambiguous characters (0/O/1/I) removed.
const BACKUP_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export const base32Encode = (buffer: Buffer): string => {
  let bits = 0;
  let value = 0;
  let output = "";

  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }

  return output;
};

export const base32Decode = (input: string): Buffer => {
  const clean = (input || "").replace(/[\s-]/g, "").toUpperCase().replace(/=+$/, "");
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];

  for (const char of clean) {
    const index = BASE32_ALPHABET.indexOf(char);
    if (index === -1) throw new Error("Invalid Base32 character");
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }

  return Buffer.from(bytes);
};

export const generateTotpSecret = (): string => base32Encode(crypto.randomBytes(20));

const timingSafeEqualString = (a: string, b: string): boolean => {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
};

const hotpValue = (secret: string, counter: number, digits: number): string => {
  const counterBuffer = Buffer.alloc(8);
  counterBuffer.writeBigUInt64BE(BigInt(counter));

  const digest = crypto
    .createHmac("sha1", base32Decode(secret))
    .update(counterBuffer)
    .digest();

  const offset = digest[digest.length - 1] & 0x0f;
  const binary =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);

  return (binary % 10 ** digits).toString().padStart(digits, "0");
};

export const totpCode = (
  secret: string,
  timeMs: number = Date.now(),
  periodSeconds: number = TOTP_PERIOD_SECONDS,
  digits: number = TOTP_DIGITS,
): string => {
  const counter = Math.floor(timeMs / 1000 / periodSeconds);
  return hotpValue(secret, counter, digits);
};

export interface VerifyTotpOptions {
  timeMs?: number;
  window?: number;
  /** Rejects any code bound to this step or older — prevents OTP replay. */
  lastUsedStep?: number | null;
}

export const verifyTotp = (
  secret: string,
  token: string,
  options: VerifyTotpOptions = {},
): { valid: boolean; step: number | null } => {
  const { timeMs = Date.now(), window = TOTP_WINDOW, lastUsedStep = null } = options;
  const normalized = (token || "").trim();

  if (!new RegExp(`^\\d{${TOTP_DIGITS}}$`).test(normalized)) {
    return { valid: false, step: null };
  }

  const currentStep = Math.floor(timeMs / 1000 / TOTP_PERIOD_SECONDS);

  for (let offset = -window; offset <= window; offset++) {
    const step = currentStep + offset;
    if (step < 0) continue;
    if (lastUsedStep !== null && lastUsedStep !== undefined && step <= lastUsedStep) continue;

    const candidate = hotpValue(secret, step, TOTP_DIGITS);
    if (timingSafeEqualString(candidate, normalized)) {
      return { valid: true, step };
    }
  }

  return { valid: false, step: null };
};

export const buildOtpauthUrl = (secret: string, account: string, issuer = "Riwaq"): string => {
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(account)}`;
  const params = new URLSearchParams({
    secret,
    issuer,
    algorithm: "SHA1",
    digits: String(TOTP_DIGITS),
    period: String(TOTP_PERIOD_SECONDS),
  });
  return `otpauth://totp/${label}?${params.toString()}`;
};

export const generateBackupCodes = (count: number = BACKUP_CODE_COUNT): string[] => {
  const codes = new Set<string>();

  while (codes.size < count) {
    const bytes = crypto.randomBytes(8);
    let raw = "";
    for (let i = 0; i < 8; i++) {
      // 256 is an exact multiple of 32, so the modulo stays unbiased.
      raw += BACKUP_ALPHABET[bytes[i] % BACKUP_ALPHABET.length];
    }
    codes.add(`${raw.slice(0, 4)}-${raw.slice(4)}`);
  }

  return [...codes];
};

export const normalizeBackupCode = (code: string): string =>
  (code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
