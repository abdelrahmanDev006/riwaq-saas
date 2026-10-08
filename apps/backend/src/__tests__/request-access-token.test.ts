import "./env";
import { describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import express, { Request } from "express";
import supertest from "supertest";
import { prisma } from "@riwaq/database";
import { env } from "../config/env";
import * as tokens from "../utils/authTokens";
import { authenticateJWT, optionalAuthenticateJWT } from "../middlewares/auth.middleware";
import { apiRateLimiter } from "../middlewares/rateLimit.middleware";

const claims = { id: "test-user", role: "STUDENT" as const, tenantId: null, sessionVersion: 2, adminFactorVersion: 1 };
const request = (token?: string) => ({ headers: token ? { authorization: `Bearer ${token}` } : {}, baseUrl: "", path: "/" }) as Request;
const verifyRequest = tokens.verifyRequestAccessToken;

describe("request access JWT verification", () => {
  it("preserves claims and reuses a prepared secret key for real HMAC verification", () => {
    const token = tokens.signAccessToken(claims);
    const spy = mock.method(jwt, "verify");
    try {
      assert.deepEqual(tokens.verifyAccessToken(token), claims);
      const key = spy.mock.calls[0].arguments[1];
      assert.ok(key instanceof crypto.KeyObject);
      assert.equal(key.type, "secret");
      assert.deepEqual(tokens.verifyAccessToken(token), claims);
      assert.equal(spy.mock.calls[1].arguments[1], key);
    } finally { spy.mock.restore(); }
  });

  it("shares one real verification between API limit max/key and authentication", async () => {
    const user = await prisma.user.create({ data: { email: `jwt-perf-${crypto.randomUUID()}@test.invalid`, firstName: "JWT", lastName: "Test", role: "STUDENT" } });
    const token = tokens.signAccessToken({ id: user.id, role: user.role, tenantId: user.tenantId, sessionVersion: user.sessionVersion });
    const app = express();
    app.get("/", apiRateLimiter, authenticateJWT, (req, res) => res.json({ id: req.user?.id, role: req.user?.role }));
    const spy = mock.method(jwt, "verify");
    try {
      const response = await supertest(app).get("/").set("Authorization", `Bearer ${token}`);
      assert.equal(response.status, 200);
      assert.deepEqual(response.body, { id: user.id, role: "STUDENT" });
      assert.equal(spy.mock.callCount(), 1);
    } finally { spy.mock.restore(); await prisma.user.delete({ where: { id: user.id } }); }
  });

  it("rechecks changed credentials, route-selected cookies, different requests and clock seconds", () => {
    const second = 1800000000;
    let now = second * 1000;
    const clock = mock.method(Date, "now", () => now);
    const valid = jwt.sign({ ...claims, exp: second + 2 }, env.JWT_SECRET, { algorithm: "HS256" });
    const other = jwt.sign({ ...claims, id: "other", exp: second + 2 }, env.JWT_SECRET, { algorithm: "HS256" });
    const req = request(valid);
    const spy = mock.method(jwt, "verify");
    try {
      assert.deepEqual(verifyRequest(req), claims);
      assert.deepEqual(verifyRequest(req), claims);
      assert.equal(spy.mock.callCount(), 1);
      assert.deepEqual(verifyRequest(request(valid)), claims);
      assert.equal(spy.mock.callCount(), 2);
      req.headers.authorization = `Bearer ${other}`;
      assert.equal(verifyRequest(req)?.id, "other");
      delete req.headers.authorization;
      req.headers.cookie = `riwaq_token=${valid}; riwaq_admin_token=${other}`;
      assert.equal(verifyRequest(req)?.id, "test-user");
      req.baseUrl = "/api/v1/admin";
      assert.equal(verifyRequest(req)?.id, "other");
      assert.equal(spy.mock.callCount(), 5);
      now += 1000;
      assert.equal(verifyRequest(req)?.id, "other");
      assert.equal(spy.mock.callCount(), 6);
      now += 1000;
      assert.equal(verifyRequest(req), null);
      assert.equal(verifyRequest(req), null);
      assert.equal(spy.mock.callCount(), 7);
    } finally { spy.mock.restore(); clock.mock.restore(); }
  });

  it("rejects tampering, wrong keys, HS384, unsigned, expired and future nbf tokens", () => {
    const now = Math.floor(Date.now() / 1000);
    const valid = tokens.signAccessToken(claims);
    const pieces = valid.split(".");
    pieces[1] = Buffer.from(JSON.stringify({ ...claims, id: "attacker" })).toString("base64url");
    const invalid = [pieces.join("."), jwt.sign(claims, "wrong-key", { algorithm: "HS256" }), jwt.sign(claims, env.JWT_SECRET, { algorithm: "HS384" }), jwt.sign(claims, "", { algorithm: "none" }), jwt.sign({ ...claims, exp: now - 1 }, env.JWT_SECRET), jwt.sign({ ...claims, nbf: now + 60 }, env.JWT_SECRET)];
    for (const token of invalid) {
      const req = request(token);
      assert.equal(verifyRequest(req), null);
      assert.equal(verifyRequest(req), null);
      req.headers.authorization = `Bearer ${valid}`;
      assert.deepEqual(verifyRequest(req), claims);
    }
  });

  it("rechecks a cached future nbf token when it becomes valid", () => {
    let now = 1800000000000;
    const clock = mock.method(Date, "now", () => now);
    const req = request(jwt.sign({ ...claims, nbf: 1800000001, exp: 1800000010 }, env.JWT_SECRET));
    try { assert.equal(verifyRequest(req), null); now += 1000; assert.deepEqual(verifyRequest(req), claims); }
    finally { clock.mock.restore(); }
  });

  it("requires current super-admin session version and completed factor assurance", async () => {
    const user = await prisma.user.create({ data: { email: `jwt-admin-${crypto.randomUUID()}@test.invalid`, firstName: "JWT", lastName: "Test", role: "SUPER_ADMIN" } });
    try {
      for (const assurance of [{}, { sessionVersion: user.sessionVersion }, { sessionVersion: user.sessionVersion, adminFactorVersion: 0 }, { sessionVersion: user.sessionVersion, adminFactorVersion: 1 }]) {
        const req = request(tokens.signAccessToken({ id: user.id, role: "SUPER_ADMIN", tenantId: null, ...assurance }));
        let continued = false;
        let status: number | undefined;
        const res = { status: (value: number) => { status = value; return res; }, json: () => res };
        await authenticateJWT(req, res as unknown as express.Response, () => { continued = true; });
        const valid = assurance.adminFactorVersion === 1;
        assert.equal(continued, valid);
        assert.equal(status, valid ? undefined : 401);
        assert.equal(req.user?.role, valid ? "SUPER_ADMIN" : undefined);
      }
    } finally { await prisma.user.delete({ where: { id: user.id } }); }
  });

  for (const optional of [false, true]) {
    for (const mutation of ["role", "sessionVersion", "isSuspended", "permissions"] as const) {
      it(`${optional ? "optional" : "required"} authentication reads live ${mutation} within the same second`, async () => {
        const user = await prisma.user.create({ data: { email: `jwt-live-${crypto.randomUUID()}@test.invalid`, firstName: "JWT", lastName: "Test", role: "STUDENT", permissions: ["old"] } });
        const req = request(tokens.signAccessToken({ id: user.id, role: user.role, tenantId: user.tenantId, sessionVersion: user.sessionVersion }));
        const fixedNow = Date.now();
        const clock = mock.method(Date, "now", () => fixedNow);
        const middleware = optional ? optionalAuthenticateJWT : authenticateJWT;
        const invoke = async () => {
          let status: number | undefined;
          let continued = false;
          const res = { status: (value: number) => { status = value; return res; }, json: () => res };
          await middleware(req, res as unknown as express.Response, () => { continued = true; });
          return { status, continued };
        };
        try {
          assert.equal((await invoke()).continued, true);
          assert.deepEqual(req.user?.permissions, ["old"]);
          const data = mutation === "role" ? { role: "INSTRUCTOR" as const } : mutation === "sessionVersion" ? { sessionVersion: { increment: 1 } } : mutation === "isSuspended" ? { isSuspended: true } : { permissions: ["new"] };
          await prisma.user.update({ where: { id: user.id }, data });
          const result = await invoke();
          if (mutation === "permissions") assert.deepEqual(req.user?.permissions, ["new"]);
          else if (optional) { assert.equal(result.continued, true); assert.equal(req.user, undefined); }
          else { assert.equal(result.continued, false); assert.equal(result.status, mutation === "isSuspended" ? 403 : 401); }
        } finally { clock.mock.restore(); await prisma.user.delete({ where: { id: user.id } }); }
      });
    }
  }
});
