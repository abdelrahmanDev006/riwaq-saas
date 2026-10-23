import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

test("PWA and desktop app assets exist in public folder", () => {
  const requiredAssets = [
    "public/icon-192.png",
    "public/icon-512.png",
    "public/icon-maskable-192.png",
    "public/icon-maskable-512.png",
    "public/apple-touch-icon.png",
    "public/logo.png",
    "public/logo.jpg",
    "public/manifest.json",
  ];

  for (const asset of requiredAssets) {
    const fullPath = path.join(root, asset);
    assert.ok(existsSync(fullPath), `Asset ${asset} must exist on disk`);
  }
});

test("public/manifest.json contains valid PWA icon definitions with any and maskable purposes", () => {
  const manifestRaw = readFileSync(path.join(root, "public/manifest.json"), "utf8");
  const manifest = JSON.parse(manifestRaw);

  assert.equal(manifest.display, "standalone");
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 4);

  const anyIcons = manifest.icons.filter((i: any) => i.purpose === "any");
  const maskableIcons = manifest.icons.filter((i: any) => i.purpose === "maskable");

  assert.ok(anyIcons.length >= 2, "Must have at least 192 and 512 icons with purpose 'any'");
  assert.ok(maskableIcons.length >= 2, "Must have at least 192 and 512 icons with purpose 'maskable'");
});

test("InstallAppPrompt source code does not reference broken /logo.jpg", () => {
  const componentSource = readFileSync(path.join(root, "src/components/InstallAppPrompt.tsx"), "utf8");
  assert.doesNotMatch(componentSource, /src="\/logo\.jpg"/);
  assert.match(componentSource, /src="\/icon-192\.png"/);
  assert.match(componentSource, /riwaq-wordmark-inverse\.svg/);
});

import { act } from "react";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import InstallAppPrompt from "./InstallAppPrompt";
import { withRenderedDom } from "./test-utils/dom";

for (const route of ["/admin", "/admin/finance", "/"]) test(`installation banner respects the purpose of ${route}`, async () => {
  function Subject() {
    window.matchMedia = query => ({ matches: false, media: query, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; } });
    return <PathnameContext.Provider value={route}><InstallAppPrompt /></PathnameContext.Provider>;
  }
  await withRenderedDom(() => <Subject />, async w => {
    await act(async () => w.dispatchEvent(new w.Event("beforeinstallprompt", { cancelable: true })));
    assert.equal(Boolean(w.document.querySelector('[aria-label="تثبيت التطبيق"]')), route === "/");
  });
});
