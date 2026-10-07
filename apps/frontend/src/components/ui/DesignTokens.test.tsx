import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { join } from "node:path";
import { compile } from "tailwindcss";

const globalsCss = readFileSync(
  join(process.cwd(), "src", "app", "globals.css"),
  "utf8"
);

test("compiles dark utilities against the app's dark class instead of the OS preference", async () => {
  const compiler = await compile(globalsCss.replace('@import "tailwindcss";', "@tailwind utilities;"));
  const css = compiler.build(["dark:text-danger-300", "dark:bg-primary-500/10"]);

  assert.match(css, /\.dark\\:text-danger-300/);
  assert.match(css, /:where\(\.dark, \.dark \*\)/);
  assert.doesNotMatch(css, /prefers-color-scheme/);
});

test("defines the semantic token contract without decorative glass hover effects", () => {
  assert.match(globalsCss, /--color-primary-600:\s*#2563eb;/);
  assert.match(globalsCss, /--motion-fast:\s*150ms;/);
  assert.match(globalsCss, /--focus-ring:\s*#2563eb;/);
  assert.doesNotMatch(globalsCss, /\.glass-card:hover/);
  assert.doesNotMatch(globalsCss, /transform:\s*translateY\(-2px\)/);
});

test("uses the dark surface token in dark mode", () => {
  assert.match(
    globalsCss,
    /\.dark\s*\{[\s\S]*?--surface-color:\s*#(?:1e293b|121215);/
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
