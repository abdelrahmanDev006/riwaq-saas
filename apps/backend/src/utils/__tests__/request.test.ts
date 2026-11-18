import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { normalizeEmail, isNonEmptyString, getParam } from "../request";
import { Request } from "express";

describe("request utilities", () => {
  describe("normalizeEmail", () => {
    it("normalizes valid emails", () => {
      assert.equal(normalizeEmail("  Test@Example.COM  "), "test@example.com");
      assert.equal(normalizeEmail("first.last@company.org"), "first.last@company.org");
    });

    it("normalizes Gmail addresses by removing dots, plus-aliases, and aliasing googlemail.com", () => {
      assert.equal(normalizeEmail("ahmed.ali@gmail.com"), "ahmedali@gmail.com");
      assert.equal(normalizeEmail("a.h.m.e.d.ali@gmail.com"), "ahmedali@gmail.com");
      assert.equal(normalizeEmail("ahmedali+test@gmail.com"), "ahmedali@gmail.com");
      assert.equal(normalizeEmail("ahmed.ali+student1@googlemail.com"), "ahmedali@gmail.com");
      assert.equal(normalizeEmail("John.Doe+Promo10@GMAIL.COM"), "johndoe@gmail.com");
    });

    it("rejects missing or invalid emails", () => {
      assert.equal(normalizeEmail(undefined), undefined);
      assert.equal(normalizeEmail("not-an-email"), undefined);
      assert.equal(normalizeEmail(""), undefined);
      assert.equal(normalizeEmail(123 as any), undefined);
      assert.equal(normalizeEmail(".+test@gmail.com"), undefined);
    });
  });

  describe("isNonEmptyString", () => {
    it("accepts non-empty strings", () => {
      assert.equal(isNonEmptyString("hello"), true);
      assert.equal(isNonEmptyString("  hello  "), true);
    });

    it("rejects empty or whitespace-only strings", () => {
      assert.equal(isNonEmptyString(""), false);
      assert.equal(isNonEmptyString("   "), false);
    });

    it("rejects non-string values", () => {
      assert.equal(isNonEmptyString(null), false);
      assert.equal(isNonEmptyString(undefined), false);
      assert.equal(isNonEmptyString(123), false);
    });
  });

  describe("getParam", () => {
    it("returns the first value for array params", () => {
      const req = { params: { id: ["first", "second"] } } as unknown as Request;
      assert.equal(getParam(req, "id"), "first");
    });

    it("returns string params", () => {
      const req = { params: { id: "abc-123" } } as unknown as Request;
      assert.equal(getParam(req, "id"), "abc-123");
    });
  });
});
