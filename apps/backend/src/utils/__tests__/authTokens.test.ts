import { describe, it } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcrypt";
import {
  generateRefreshToken,
  parseRefreshToken,
  hashRefreshToken,
  compareRefreshToken,
} from "../authTokens";

describe("authTokens utilities", () => {
  it("generates refresh tokens with distinct jti, secret, and combined token", () => {
    const token = generateRefreshToken();
    assert.ok(token.jti);
    assert.ok(token.secret);
    assert.equal(token.token, `${token.jti}:${token.secret}`);
  });

  it("parses a valid refresh token", () => {
    const { token, jti, secret } = generateRefreshToken();
    const parsed = parseRefreshToken(token);
    assert.ok(parsed);
    assert.equal(parsed!.jti, jti);
    assert.equal(parsed!.secret, secret);
  });

  it("rejects malformed refresh tokens", () => {
    assert.equal(parseRefreshToken(""), null);
    assert.equal(parseRefreshToken("no-secret"), null);
    assert.equal(parseRefreshToken(":secret"), null);
    assert.equal(parseRefreshToken("jti:"), null);
  });

  it("hashes and compares refresh token secrets", async () => {
    const { secret } = generateRefreshToken();
    const hash = await hashRefreshToken(secret);
    assert.match(hash, /^sha256:[a-f0-9]{64}$/);
    assert.ok(await compareRefreshToken(secret, hash));
    assert.equal(await compareRefreshToken(secret.slice(0, -1) + (secret.endsWith("0") ? "1" : "0"), hash), false);
    assert.equal(await compareRefreshToken(secret, "sha256:invalid"), false);
  });

  it("keeps refresh tokens issued by the previous release usable", async () => {
    const { secret } = generateRefreshToken();
    const legacyHash = await bcrypt.hash(secret, 4);
    assert.ok(await compareRefreshToken(secret, legacyHash));
    assert.equal(await compareRefreshToken("wrong-secret", legacyHash), false);
  });

  it("produces unique refresh tokens on successive calls", () => {
    const a = generateRefreshToken();
    const b = generateRefreshToken();
    assert.notEqual(a.jti, b.jti);
    assert.notEqual(a.secret, b.secret);
    assert.notEqual(a.token, b.token);
  });
});
