import "./env";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  LOGIN_OTP_MAX_ATTEMPTS,
  LOGIN_OTP_RESEND_COOLDOWN_MS,
  LOGIN_OTP_TTL_MS,
  generateBackupCodes,
  generateLoginOtp,
  hashBackupCode,
  hashLoginOtp,
  maskEmail,
  verifyAndConsumeBackupCode,
  verifyLoginOtpHash,
} from "../utils/loginOtp";

describe("email login OTP", () => {
  it("generates a 6-digit code with leading zeros preserved", () => {
    for (let i = 0; i < 100; i++) {
      assert.match(generateLoginOtp(), /^\d{6}$/);
    }
  });

  it("does not return the same code on every call", () => {
    const codes = new Set(Array.from({ length: 50 }, () => generateLoginOtp()));
    assert.ok(codes.size > 1);
  });

  it("hashes codes deterministically per user without storing the plaintext", () => {
    const hash = hashLoginOtp("user-1", "123456");
    assert.match(hash, /^[a-f0-9]{64}$/);
    assert.notEqual(hash, "123456");
    assert.equal(hashLoginOtp("user-1", "123456"), hash);
    assert.notEqual(hashLoginOtp("user-2", "123456"), hash);
    assert.notEqual(hashLoginOtp("user-1", "654321"), hash);
  });

  it("verifies only the matching code for the matching user", () => {
    const stored = hashLoginOtp("user-1", "123456");
    assert.equal(verifyLoginOtpHash("user-1", stored, "123456"), true);
    assert.equal(verifyLoginOtpHash("user-1", stored, "654321"), false);
    assert.equal(verifyLoginOtpHash("user-2", stored, "123456"), false);
    assert.equal(verifyLoginOtpHash("user-1", null, "123456"), false);
  });

  it("keeps sane expiry, attempt and cooldown constants", () => {
    assert.equal(LOGIN_OTP_TTL_MS, 10 * 60 * 1000);
    assert.equal(LOGIN_OTP_MAX_ATTEMPTS, 5);
    assert.equal(LOGIN_OTP_RESEND_COOLDOWN_MS, 60 * 1000);
  });
});

describe("email OTP backup codes", () => {
  it("generates 8 unique unambiguous codes", () => {
    const codes = generateBackupCodes();
    assert.equal(codes.length, 8);
    assert.equal(new Set(codes).size, 8);
    for (const code of codes) {
      assert.match(code, /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
    }
  });

  it("consumes a matching code exactly once", () => {
    const codes = generateBackupCodes();
    const hashes = codes.map(hashBackupCode);

    const first = verifyAndConsumeBackupCode(hashes, codes[3]);
    assert.equal(first.matched, true);
    assert.equal(first.remainingHashes.length, 7);

    const second = verifyAndConsumeBackupCode(first.remainingHashes, codes[3]);
    assert.equal(second.matched, false);
    assert.equal(second.remainingHashes.length, 7);
  });

  it("accepts codes regardless of case and dashes", () => {
    const codes = generateBackupCodes();
    const hashes = codes.map(hashBackupCode);
    assert.equal(verifyAndConsumeBackupCode(hashes, codes[0].toLowerCase().replace("-", " ")).matched, true);
  });
});

describe("email masking", () => {
  it("masks the local part but keeps the domain", () => {
    assert.equal(maskEmail("admin@riwaq-academy.org"), "a***n@riwaq-academy.org");
    assert.equal(maskEmail("ab@test.com"), "a***@test.com");
    assert.equal(maskEmail("a@test.com"), "a***@test.com");
  });

  it("handles malformed input defensively", () => {
    assert.equal(maskEmail("not-an-email"), "***");
    assert.equal(maskEmail(""), "***");
  });
});
