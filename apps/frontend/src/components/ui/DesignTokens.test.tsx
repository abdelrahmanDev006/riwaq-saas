import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { join } from "node:path";

const globalsCss = readFileSync(
  join(process.cwd(), "src", "app", "globals.css"),
  "utf8"
);

test("defines the semantic token contract without decorative glass hover effects", () => {
  assert.match(globalsCss, /--color-primary-600:\s*#2563eb;/);
  assert.match(globalsCss, /--motion-fast:\s*150ms;/);
  assert.match(globalsCss, /--focus-ring:\s*#2563eb;/);
  assert.doesNotMatch(globalsCss, /\.glass-card:hover/);
  assert.doesNotMatch(globalsCss, /transform:\s*translateY\(-2px\)/);
});

test("uses the slate surface token in dark mode", () => {
  assert.match(
    globalsCss,
    /\.dark\s*\{[\s\S]*?--surface-color:\s*#1e293b;/
  );
});

test("keeps FAQ answers collapsed until their open state is applied", () => {
  assert.match(
    globalsCss,
    /\.faq-answer\s*\{[\s\S]*?grid-template-rows:\s*0fr;/
  );
  assert.match(
    globalsCss,
    /\.faq-answer\.open\s*\{[\s\S]*?grid-template-rows:\s*1fr;/
  );
  assert.match(globalsCss, /\.faq-answer\s*>\s*div\s*\{[\s\S]*?overflow:\s*hidden;/);
});

test("keeps reveal transitions restrained and disables them for reduced motion", () => {
  assert.match(globalsCss, /@keyframes reveal-up-in\s*\{[\s\S]*?translateY\(8px\)/);
  assert.match(globalsCss, /animation:\s*reveal-up-in var\(--motion-normal\)/);
  assert.doesNotMatch(globalsCss, /reveal-[\w-]*[\s\S]*?translate[XY]\((?:9|[1-9]\d+)px\)/);
  assert.match(
    globalsCss,
    /@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*?\.reveal,[\s\S]*?opacity:\s*1 !important;[\s\S]*?transform:\s*none !important;/
  );
});
