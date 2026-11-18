import { describe, it } from "node:test";
import assert from "node:assert/strict";

// Import the logger to verify sensitive-key sanitization behavior.
// The audit module reuses the same sanitize logic, so this test covers the core redaction.
const loggerModule = require("../logger") as { logger: { info: (m: string, meta?: Record<string, unknown>) => void } };

describe("logger sanitization", () => {
  it("redacts sensitive keys before logging", () => {
    const originalMessages: string[] = [];
    const originalConsoleLog = console.log;
    console.log = (...args: any[]) => {
      originalMessages.push(args.join(" "));
    };

    loggerModule.logger.info("test", {
      userId: "u1",
      password: "super-secret",
      token: "jwt-token",
      refreshToken: "refresh-token",
      nested: { passwordHash: "hash", apiKey: "key" },
    });

    console.log = originalConsoleLog;

    assert.equal(originalMessages.length, 1);
    const parsed = JSON.parse(originalMessages[0]);
    assert.equal(parsed.password, "[REDACTED]");
    assert.equal(parsed.token, "[REDACTED]");
    assert.equal(parsed.refreshToken, "[REDACTED]");
    assert.equal(parsed.nested.passwordHash, "[REDACTED]");
    assert.equal(parsed.nested.apiKey, "[REDACTED]");
    assert.equal(parsed.userId, "u1");
  });
});
