import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("landing page uses marketing sections without decorative glass or floating classes", () => {
  const source = readFileSync(new URL("../../app/page.tsx", import.meta.url), "utf8");
  assert.match(source, /MarketingHero/);
  assert.match(source, /FeatureRows/);
  assert.doesNotMatch(source, /glass-card/);
  assert.doesNotMatch(source, /bg-grid/);
  assert.doesNotMatch(source, /animate-float/);
});
