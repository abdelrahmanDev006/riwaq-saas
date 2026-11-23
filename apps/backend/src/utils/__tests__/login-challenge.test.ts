import "../../__tests__/env";
import { test } from "node:test";
import assert from "node:assert/strict";
import { signLoginChallenge, verifyLoginChallenge } from "../authTokens";

test("admin login challenges are bound to the required verification method", () => {
  const pin = signLoginChallenge("test-user", "admin", "pin");
  const email = signLoginChallenge("test-user", "admin", "email");

  assert.equal(verifyLoginChallenge(pin, "email"), null);
  assert.equal(verifyLoginChallenge(email, "pin"), null);
  assert.equal(verifyLoginChallenge(pin, "pin")?.userId, "test-user");
  assert.equal(verifyLoginChallenge(email, "email")?.userId, "test-user");
});
