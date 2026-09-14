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
