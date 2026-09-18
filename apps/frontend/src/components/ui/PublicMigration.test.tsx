import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { ThemeToggle } from "../ThemeToggle";

test("landing page uses marketing sections without decorative glass or floating classes", () => {
  const source = readFileSync(new URL("../../app/page.tsx", import.meta.url), "utf8");
  assert.match(source, /MarketingHero/);
  assert.match(source, /FeatureRows/);
  assert.doesNotMatch(source, /glass-card/);
  assert.doesNotMatch(source, /bg-grid/);
  assert.doesNotMatch(source, /animate-float/);
});

test("global error and not-found pages use RiwaqLogo without glass decoration", () => {
  const errorSrc = readFileSync(new URL("../../app/error.tsx", import.meta.url), "utf8");
  const notFoundSrc = readFileSync(new URL("../../app/not-found.tsx", import.meta.url), "utf8");
  const globalErrorSrc = readFileSync(new URL("../../app/global-error.tsx", import.meta.url), "utf8");

  assert.match(errorSrc, /RiwaqLogo/);
  assert.match(notFoundSrc, /RiwaqLogo/);
  assert.match(globalErrorSrc, /RiwaqLogo/);

  assert.doesNotMatch(errorSrc, /glass-panel|bg-grid/);
  assert.doesNotMatch(notFoundSrc, /glass-panel|bg-grid/);
  assert.doesNotMatch(globalErrorSrc, /glass-panel|bg-grid/);
});

test("icon controls have accessible Arabic labels", () => {
  const toggleHtml = renderToStaticMarkup(<ThemeToggle />);
  assert.match(toggleHtml, /aria-label="تبديل الوضع الداكن"/);
});
