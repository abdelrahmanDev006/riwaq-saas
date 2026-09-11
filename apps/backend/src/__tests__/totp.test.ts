import "./env";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  TOTP_DIGITS,
  TOTP_PERIOD_SECONDS,
  buildOtpauthUrl,
  base32Decode,
  base32Encode,
  generateBackupCodes,
  generateTotpSecret,
  normalizeBackupCode,
  totpCode,
  verifyTotp,
} from "../utils/totp";
import {
  decryptSecret,
  encryptSecret,
  hashBackupCode,
  verifyAndConsumeBackupCode,
} from "../utils/twoFactorSecrets";
import { signTwoFactorChallenge, verifyTwoFactorChallenge } from "../utils/authTokens";

// RFC 6238 test secret: ASCII "12345678901234567890"
const RFC_SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

// Official RFC 6238 SHA-1 vectors (8 digits). Our implementation emits the
// last 6 digits of the same truncated value.
const RFC_VECTORS: Array<[number, string]> = [
  [59, "287082"],
  [1111111109, "081804"],
  [1111111111, "050471"],
  [1234567890, "005924"],
  [2000000000, "279037"],
  [20000000000, "353130"],
];

describe("TOTP (RFC 6238)", () => {
  it("generates codes matching the official RFC 6238 SHA-1 test vectors", () => {
    for (const [timeSeconds, expected] of RFC_VECTORS) {
      assert.equal(
        totpCode(RFC_SECRET, timeSeconds * 1000),
        expected,
        `code at T=${timeSeconds} must match RFC vector`,
      );
    }
  });

  it("accepts a code from the previous/next window but not from outside it", () => {
    const now = 1_700_000_000_000;
    const previous = totpCode(RFC_SECRET, now - TOTP_PERIOD_SECONDS * 1000);
    const next = totpCode(RFC_SECRET, now + TOTP_PERIOD_SECONDS * 1000);
    const tooOld = totpCode(RFC_SECRET, now - 3 * TOTP_PERIOD_SECONDS * 1000);

    assert.equal(verifyTotp(RFC_SECRET, previous, { timeMs: now }).valid, true);
    assert.equal(verifyTotp(RFC_SECRET, next, { timeMs: now }).valid, true);
    assert.equal(verifyTotp(RFC_SECRET, tooOld, { timeMs: now }).valid, false);
  });

  it("rejects a code that was already used in the same or an older step (replay)", () => {
    const now = 1_700_000_000_000;
    const code = totpCode(RFC_SECRET, now);
    const first = verifyTotp(RFC_SECRET, code, { timeMs: now });

    assert.equal(first.valid, true);
    assert.equal(typeof first.step, "number");

    const replay = verifyTotp(RFC_SECRET, code, { timeMs: now, lastUsedStep: first.step });
    assert.equal(replay.valid, false, "reusing the same code/step must be rejected");
  });

  it("rejects malformed or wrong-digit codes", () => {
    const now = 1_700_000_000_000;
    assert.equal(verifyTotp(RFC_SECRET, "12345", { timeMs: now }).valid, false);
    assert.equal(verifyTotp(RFC_SECRET, "abcdef", { timeMs: now }).valid, false);
    assert.equal(verifyTotp(RFC_SECRET, "000000", { timeMs: now }).valid, false);
  });

  it("generates a Base32 secret with enough entropy", () => {
    const secret = generateTotpSecret();
    assert.match(secret, /^[A-Z2-7]+$/);
    assert.equal(base32Decode(secret).length, 20);
    assert.notEqual(generateTotpSecret(), generateTotpSecret());
  });

  it("round-trips Base32 encoding", () => {
    const bytes = Buffer.from("Hello, Riwaq TOTP!", "utf8");
    assert.deepEqual(base32Decode(base32Encode(bytes)), bytes);
  });

  it("builds a standard otpauth URI for authenticator apps", () => {
    const url = buildOtpauthUrl(RFC_SECRET, "admin@riwaq.test", "Riwaq");
    assert.match(url, /^otpauth:\/\/totp\//);
    assert.match(url, /secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ/);
    assert.match(url, /issuer=Riwaq/);
    assert.match(url, /digits=6/);
    assert.match(url, /period=30/);
    assert.match(url, /algorithm=SHA1/);
  });
});

describe("backup codes", () => {
  it("generates unique, unambiguous, correctly formatted codes", () => {
    const codes = generateBackupCodes();
    assert.equal(codes.length, 8);
    assert.equal(new Set(codes).size, 8);
    for (const code of codes) {
      assert.match(code, /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
    }
  });

  it("normalizes codes so lookups ignore case and dashes", () => {
    assert.equal(normalizeBackupCode("abcd-efgh"), "ABCDEFGH");
    assert.equal(normalizeBackupCode(" ABCD EFGH "), "ABCDEFGH");
  });

  it("keeps the expected number of TOTP digits", () => {
    assert.equal(TOTP_DIGITS, 6);
  });
});

describe("TOTP secret encryption at rest", () => {
  it("round-trips a secret through encryption", () => {
    const secret = generateTotpSecret();
    const encrypted = encryptSecret(secret);

    assert.notEqual(encrypted, secret);
    assert.equal(decryptSecret(encrypted), secret);
  });

  it("produces a different ciphertext each time (random IV)", () => {
    const secret = generateTotpSecret();
    assert.notEqual(encryptSecret(secret), encryptSecret(secret));
  });

  it("rejects a tampered ciphertext instead of returning garbage", () => {
    const encrypted = encryptSecret(generateTotpSecret());
    const parts = encrypted.split(".");
    const ct = Buffer.from(parts[3], "base64");
    ct[0] = ct[0] ^ 0xff;
    parts[3] = ct.toString("base64");
    const tampered = parts.join(".");

    assert.throws(() => decryptSecret(tampered));
  });

  it("rejects malformed payloads", () => {
    assert.throws(() => decryptSecret("not-a-valid-payload"));
  });
});

describe("backup code hashing", () => {
  it("never stores the plaintext code", () => {
    const [code] = generateBackupCodes();
    const hash = hashBackupCode(code);
    assert.notEqual(hash, code);
    assert.equal(hash.length, 64);
  });

  it("consumes a matching backup code exactly once", () => {
    const codes = generateBackupCodes();
    const hashes = codes.map(hashBackupCode);

    const first = verifyAndConsumeBackupCode(hashes, codes[2]);
    assert.equal(first.matched, true);
    assert.equal(first.remainingHashes.length, hashes.length - 1);
    assert.equal(first.remainingHashes.includes(hashes[2]), false);

    const second = verifyAndConsumeBackupCode(first.remainingHashes, codes[2]);
    assert.equal(second.matched, false);
    assert.equal(second.remainingHashes.length, hashes.length - 1);
  });

  it("accepts codes regardless of case and dashes", () => {
    const codes = generateBackupCodes();
    const hashes = codes.map(hashBackupCode);
    const lowered = codes[0].toLowerCase().replace("-", " ");

    assert.equal(verifyAndConsumeBackupCode(hashes, lowered).matched, true);
  });

  it("does not consume anything for a wrong code", () => {
    const hashes = generateBackupCodes().map(hashBackupCode);
    const result = verifyAndConsumeBackupCode(hashes, "ZZZZ-ZZZZ");
    assert.equal(result.matched, false);
    assert.deepEqual(result.remainingHashes, hashes);
  });
});

describe("2FA challenge tokens", () => {
  it("round-trips userId, audience and purpose", () => {
    const token = signTwoFactorChallenge("user-123", "admin", "verify");
    const payload = verifyTwoFactorChallenge(token);

    assert.ok(payload);
    assert.equal(payload?.userId, "user-123");
    assert.equal(payload?.audience, "admin");
    assert.equal(payload?.purpose, "verify");
  });

  it("distinguishes the setup purpose from the verify purpose", () => {
    const token = signTwoFactorChallenge("user-123", "app", "setup");
    const payload = verifyTwoFactorChallenge(token);

    assert.equal(payload?.purpose, "setup");
    assert.equal(payload?.audience, "app");
  });

  it("rejects tampered or garbage tokens", () => {
    const token = signTwoFactorChallenge("user-123", "admin", "verify");
    assert.equal(verifyTwoFactorChallenge(`${token}x`), null);
    assert.equal(verifyTwoFactorChallenge("not.a.jwt"), null);
  });
});
