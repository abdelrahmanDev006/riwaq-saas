# Riwaq UI Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the approved Riwaq wordmark, semantic design tokens, and shared cardless UI primitives that every redesigned surface consumes.

**Architecture:** Keep Tailwind CSS 4 and the existing local component layer. `globals.css` owns semantic tokens, brand assets live under `public/brand`, and focused React primitives expose stable interfaces for metric strips, page headers, tables, forms, and meaningful cards.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript 5, Tailwind CSS 4, Lucide React, next-themes, Node test runner with `tsx`, fontkit, sharp, png-to-ico.

**Spec:** `docs/superpowers/specs/2026-09-14-riwaq-brand-ui-ux-redesign.md`

## Global Constraints

- Preserve all existing routes, roles, permissions, plan limits, API requests, and response handling.
- Keep the full Arabic wordmark `رِواق` at every size; do not create an independent pictorial symbol.
- Application icons use a Royal Blue `#2563EB` background, never navy.
- Use Cairo for product UI; the architectural-Thuluth treatment is restricted to the generated wordmark asset.
- Do not introduce heritage patterns, ornamental backgrounds, beige/gold product theming, glassmorphism, neumorphism, or bento grids.
- KPI statistics use `MetricStrip`, not individual cards.
- Use Lucide icons only; decorative icons must be `aria-hidden` and icon-only controls need accessible names.
- Preserve the current dirty working tree and stage only files belonging to the active task.
- Read `node_modules/next/dist/docs/01-app/01-getting-started/11-css.md`, `node_modules/next/dist/docs/01-app/03-api-reference/02-components/font.md`, `node_modules/next/dist/docs/01-app/03-api-reference/02-components/image.md`, and `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/01-metadata/app-icons.md` before changing Next.js integration code.

## File Map

- `apps/frontend/branding/KacstQurn.ttf`: tooling-only source used to outline the approved wordmark direction.
- `apps/frontend/branding/LICENSE-KACST.txt`: GPL-2 notice shipped with the tooling source.
- `apps/frontend/scripts/generate-brand-assets.mjs`: deterministic wordmark, icon, favicon, and Open Graph generator.
- `apps/frontend/public/brand/*`: generated public wordmark variants.
- `apps/frontend/public/icon*.png`, `apps/frontend/public/apple-touch-icon.png`, `apps/frontend/public/og-image.png`, `apps/frontend/src/app/icon.png`, `apps/frontend/src/app/apple-icon.png`, `apps/frontend/src/app/favicon.ico`: generated brand artifacts.
- `apps/frontend/src/app/globals.css`: global semantic tokens and restrained utilities.
- `apps/frontend/src/app/layout.tsx`: font, viewport, icon metadata, and app-level brand metadata.
- `apps/frontend/src/app/manifest.ts`: PWA colors and icon references.
- `apps/frontend/src/components/RiwaqLogo.tsx`: single wordmark presentation API.
- `apps/frontend/src/components/ui/MetricStrip.tsx`: cardless KPI component.
- `apps/frontend/src/components/ui/DataTableShell.tsx`: accessible responsive table framing.
- `apps/frontend/src/components/ui/{Button,Card,Input,Textarea,Select,PageHeader,SectionHeader,Modal,ConfirmDialog}.tsx`: refreshed primitives.
- `apps/frontend/src/components/ui/index.ts`: public exports.
- `apps/frontend/src/components/ui/*.test.tsx`: server-rendered component contract tests.

---

### Task 1: Add the UI component test harness and cardless metric primitive

**Files:**
- Modify: `apps/frontend/package.json`
- Modify: `package-lock.json`
- Create: `apps/frontend/src/components/ui/MetricStrip.test.tsx`
- Create: `apps/frontend/src/components/ui/MetricStrip.tsx`
- Modify: `apps/frontend/src/components/ui/index.ts`

**Interfaces:**
- Consumes: React 19, `cn(...classes)` from `@/lib/utils`.
- Produces: `MetricItem`, `MetricTone`, `MetricStripProps`, `MetricStrip`, and `MetricValue` exports.

- [ ] **Step 1: Install the existing project test runner in the frontend workspace and add a script**

Run:

```bash
npm install --save-dev tsx -w frontend
```

Set the frontend script exactly to:

```json
"test:ui": "bash -O globstar -O nullglob -c 'tsx --test src/components/**/*.test.tsx'"
```

- [ ] **Step 2: Write the failing `MetricStrip` contract test**

```tsx
import test from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { MetricStrip } from "./MetricStrip";

test("renders cardless metrics with semantic list markup", () => {
  const html = renderToStaticMarkup(
    <MetricStrip
      ariaLabel="ملخص الأداء"
      items={[
        { label: "الطلاب النشطون", value: "18,420", delta: "↑ 12%", tone: "positive" },
        { label: "نسبة الإكمال", value: "92%", hint: "آخر 30 يومًا" },
      ]}
    />
  );

  assert.match(html, /role="list"/);
  assert.match(html, /aria-label="ملخص الأداء"/);
  assert.equal((html.match(/role="listitem"/g) ?? []).length, 2);
  assert.doesNotMatch(html, /glass-card|shadow-xl|rounded-2xl/);
});
```

- [ ] **Step 3: Run the test and verify the missing module failure**

Run: `npm run test:ui -w frontend`

Expected: FAIL because `./MetricStrip` does not exist.

- [ ] **Step 4: Implement the typed cardless metric strip**

```tsx
import * as React from "react";
import { cn } from "@/lib/utils";

export type MetricTone = "neutral" | "positive" | "warning" | "danger";

export interface MetricItem {
  label: React.ReactNode;
  value: React.ReactNode;
  delta?: React.ReactNode;
  hint?: React.ReactNode;
  tone?: MetricTone;
  icon?: React.ReactNode;
}

export interface MetricStripProps extends React.HTMLAttributes<HTMLDivElement> {
  items: MetricItem[];
  ariaLabel?: string;
  inverse?: boolean;
  columns?: 2 | 3 | 4;
}

const toneClasses: Record<MetricTone, string> = {
  neutral: "text-muted",
  positive: "text-success-700 dark:text-success-400",
  warning: "text-warning-700 dark:text-warning-400",
  danger: "text-danger-700 dark:text-danger-400",
};

export function MetricValue({ item, inverse = false }: { item: MetricItem; inverse?: boolean }) {
  const tone = item.tone ?? "neutral";
  return (
    <div role="listitem" className="min-w-0 px-0 py-5 first:pe-0 sm:px-5 sm:first:pe-0">
      <div className={cn("flex items-center gap-2 text-xs font-bold", inverse ? "text-primary-100" : "text-muted")}>
        {item.icon}
        <span>{item.label}</span>
      </div>
      <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <strong className={cn("text-2xl font-black tabular-nums tracking-tight", inverse && "text-white")}>{item.value}</strong>
        {item.delta && <span className={cn("text-xs font-black", inverse ? "text-primary-100" : toneClasses[tone])}>{item.delta}</span>}
      </div>
      {item.hint && <p className={cn("mt-1 text-[11px] font-medium", inverse ? "text-primary-200" : "text-muted")}>{item.hint}</p>}
    </div>
  );
}

export function MetricStrip({ items, ariaLabel = "ملخص الإحصائيات", inverse = false, columns = 4, className, ...props }: MetricStripProps) {
  const grid = columns === 2 ? "sm:grid-cols-2" : columns === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2 xl:grid-cols-4";
  return (
    <div
      role="list"
      aria-label={ariaLabel}
      className={cn(
        "grid grid-cols-1 divide-y border-y",
        grid,
        inverse ? "divide-white/15 border-white/20 sm:divide-x sm:divide-x-reverse sm:divide-y-0" : "divide-border-ui border-border-ui sm:divide-x sm:divide-x-reverse sm:divide-y-0",
        className
      )}
      {...props}
    >
      {items.map((item, index) => <MetricValue key={index} item={item} inverse={inverse} />)}
    </div>
  );
}
```

- [ ] **Step 5: Export and verify the component**

Add to `ui/index.ts`:

```ts
export * from "./MetricStrip";
```

Run: `npm run test:ui -w frontend`

Expected: PASS.

- [ ] **Step 6: Commit the metric foundation**

```bash
git add apps/frontend/package.json package-lock.json apps/frontend/src/components/ui/MetricStrip.tsx apps/frontend/src/components/ui/MetricStrip.test.tsx apps/frontend/src/components/ui/index.ts
git commit -m "feat(ui): add cardless metric strip"
```

---

### Task 2: Generate and integrate the Arabic wordmark asset family

**Files:**
- Create: `apps/frontend/branding/KacstQurn.ttf`
- Create: `apps/frontend/branding/LICENSE-KACST.txt`
- Create: `apps/frontend/scripts/generate-brand-assets.mjs`
- Modify: `apps/frontend/package.json`
- Modify: `package-lock.json`
- Create: `apps/frontend/public/brand/riwaq-wordmark.svg`
- Create: `apps/frontend/public/brand/riwaq-wordmark-inverse.svg`
- Create: `apps/frontend/public/brand/riwaq-wordmark-mono.svg`
- Modify: `apps/frontend/public/icon.png`
- Modify: `apps/frontend/public/icon-96.png`
- Modify: `apps/frontend/public/icon-192.png`
- Modify: `apps/frontend/public/icon-512.png`
- Modify: `apps/frontend/public/apple-touch-icon.png`
- Modify: `apps/frontend/public/favicon.ico`
- Modify: `apps/frontend/public/og-image.png`
- Modify: `apps/frontend/src/app/icon.png`
- Modify: `apps/frontend/src/app/apple-icon.png`
- Modify: `apps/frontend/src/app/favicon.ico`
- Create: `apps/frontend/src/components/RiwaqLogo.test.tsx`
- Modify: `apps/frontend/src/components/RiwaqLogo.tsx`

**Interfaces:**
- Consumes: approved text `رِواق`, KacstQurn tooling source, `fontkit`, `sharp`, `png-to-ico`.
- Produces: deterministic SVG/PNG/ICO assets and `RiwaqLogoProps { className?, showText?, size?, inverse? }`.

- [ ] **Step 1: Add deterministic asset-generation dependencies**

Run:

```bash
npm install --save-dev fontkit sharp png-to-ico -w frontend
```

Add the script:

```json
"generate:brand": "node scripts/generate-brand-assets.mjs"
```

- [ ] **Step 2: Add the approved tooling font and its complete GPL-2 notice**

Copy `/usr/share/fonts/truetype/kacst/KacstQurn.ttf` to `apps/frontend/branding/KacstQurn.ttf` and copy `/usr/share/doc/fonts-kacst/copyright` verbatim to `apps/frontend/branding/LICENSE-KACST.txt`. The font is tooling input; generated application assets contain outlined paths, not an embedded runtime font.

- [ ] **Step 3: Write the asset generator**

The generator must:

```js
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import fontkit from "fontkit";
import sharp from "sharp";
import pngToIco from "png-to-ico";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const font = fontkit.openSync(path.join(root, "branding/KacstQurn.ttf"));
const run = font.layout("رِواق");
const scale = 220 / font.unitsPerEm;
let advance = 0;
const paths = run.glyphs.map((glyph, index) => {
  const position = run.positions[index];
  const transform = `translate(${advance + position.xOffset} ${position.yOffset})`;
  advance += position.xAdvance;
  return `<path d="${glyph.path.toSVG()}" transform="${transform}"/>`;
}).join("");

const wordmark = (fill) => {
  const width = Math.ceil(advance * scale) + 80;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 300" role="img" aria-label="رِواق"><g fill="${fill}" transform="translate(40 250) scale(${scale} ${-scale})">${paths}</g></svg>`;
};
```

Write three wordmark fills (`#2563EB`, `#FFFFFF`, `#0F172A`). For each square icon, center the complete white wordmark with 18% horizontal padding on a `#2563EB` background. Render 48, 96, 180, 192, and 512px PNGs through `sharp`, create `favicon.ico` from the 48px PNG through `png-to-ico`, and render `og-image.png` at 1200×630 with the wordmark plus the approved Arabic SaaS value proposition.

- [ ] **Step 4: Generate the assets and inspect dimensions**

Run:

```bash
npm run generate:brand -w frontend
file apps/frontend/public/brand/riwaq-wordmark.svg apps/frontend/public/icon-192.png apps/frontend/public/favicon.ico apps/frontend/public/og-image.png
```

Expected: SVG wordmarks plus valid PNG and ICO files with the requested dimensions and Royal Blue icon backgrounds.

- [ ] **Step 5: Write the failing logo component contract test**

```tsx
import test from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import RiwaqLogo from "./RiwaqLogo";

test("uses the outlined wordmark asset instead of the legacy JPEG", () => {
  const html = renderToStaticMarkup(<RiwaqLogo showText inverse />);
  assert.match(html, /riwaq-wordmark-inverse\.svg/);
  assert.match(html, /نظام تشغيل الأكاديميات الذكية/);
  assert.doesNotMatch(html, /logo\.jpg/);
});
```

- [ ] **Step 6: Run the test and verify it fails against the legacy logo**

Run: `npm run test:ui -w frontend`

Expected: FAIL because `RiwaqLogo` still references `/logo.jpg` and has no `inverse` prop.

- [ ] **Step 7: Replace the legacy logo implementation**

Implement `inverse?: boolean`, map `size` to explicit image dimensions, use `next/image` with `/brand/riwaq-wordmark.svg` or `/brand/riwaq-wordmark-inverse.svg`, remove the square image crop and hover scaling, and render the tagline only when `showText` is true.

- [ ] **Step 8: Re-run tests and commit brand assets**

Run: `npm run test:ui -w frontend && npm run lint -w frontend`

Expected: PASS with no legacy JPEG references in `RiwaqLogo`.

```bash
git add apps/frontend/branding apps/frontend/scripts/generate-brand-assets.mjs apps/frontend/package.json package-lock.json apps/frontend/public/brand apps/frontend/public/icon.png apps/frontend/public/icon-96.png apps/frontend/public/icon-192.png apps/frontend/public/icon-512.png apps/frontend/public/apple-touch-icon.png apps/frontend/public/favicon.ico apps/frontend/public/og-image.png apps/frontend/src/app/icon.png apps/frontend/src/app/apple-icon.png apps/frontend/src/app/favicon.ico apps/frontend/src/components/RiwaqLogo.tsx apps/frontend/src/components/RiwaqLogo.test.tsx
git commit -m "feat(brand): add Riwaq Arabic wordmark system"
```

---

### Task 3: Replace decorative global styling with semantic tokens

**Files:**
- Modify: `apps/frontend/src/app/globals.css`
- Modify: `apps/frontend/src/app/layout.tsx`
- Modify: `apps/frontend/src/app/manifest.ts`
- Create: `apps/frontend/src/components/ui/DesignTokens.test.tsx`

**Interfaces:**
- Consumes: the approved palette and existing Tailwind 4 `@theme` integration.
- Produces: semantic light/dark tokens and utilities `brand-band`, `section-rule`, `data-row`, and `tabular-metrics`.

- [ ] **Step 1: Write a failing token contract test**

Read `globals.css` with `node:fs` and assert that it contains `--color-primary-600: #2563eb`, `--motion-fast: 150ms`, and `--focus-ring: #2563eb`, while disallowing `.glass-card:hover` and `transform: translateY(-2px)`.

- [ ] **Step 2: Run the test and verify the old glass/hover contract fails**

Run: `npm run test:ui -w frontend`

Expected: FAIL because the new motion/focus tokens are absent and glass-card hover movement exists.

- [ ] **Step 3: Implement the approved token map**

Keep primary, slate, and semantic scales, then add:

```css
:root {
  --bg-color: #f8fafc;
  --text-color: #0f172a;
  --surface-color: #ffffff;
  --surface-hover: #f1f5f9;
  --border-color: #e2e8f0;
  --muted-color: #475569;
  --focus-ring: #2563eb;
  --motion-fast: 150ms;
  --motion-normal: 220ms;
  --ease-standard: cubic-bezier(.2, .8, .2, 1);
}
```

Remove `glass-panel`, `glass-card`, `bg-grid`, float/glow animations, and layout-shifting hover transforms. Add only flat surface, rule, data-row, and brand-band utilities. Preserve existing reduced-motion behavior and custom scrollbars where contrast remains compliant.

- [ ] **Step 4: Update metadata theme colors and manifest references**

Use `#F8FAFC` for light browser chrome, `#0F172A` for dark browser chrome, `#F8FAFC` as manifest background, and `#2563EB` as manifest theme color. Reference the generated 192px and 512px icons.

- [ ] **Step 5: Verify and commit the token system**

Run: `npm run test:ui -w frontend && npm run lint -w frontend && npm run build:frontend`

Expected: PASS; no removed glass utility remains referenced by shared primitives.

```bash
git add apps/frontend/src/app/globals.css apps/frontend/src/app/layout.tsx apps/frontend/src/app/manifest.ts apps/frontend/src/components/ui/DesignTokens.test.tsx
git commit -m "feat(ui): establish Riwaq semantic design tokens"
```

---

### Task 4: Refresh shared controls and container rules

**Files:**
- Modify: `apps/frontend/src/components/ui/Button.tsx`
- Modify: `apps/frontend/src/components/ui/Card.tsx`
- Modify: `apps/frontend/src/components/ui/Input.tsx`
- Modify: `apps/frontend/src/components/ui/Textarea.tsx`
- Modify: `apps/frontend/src/components/ui/Select.tsx`
- Modify: `apps/frontend/src/components/ui/PageHeader.tsx`
- Modify: `apps/frontend/src/components/ui/SectionHeader.tsx`
- Modify: `apps/frontend/src/components/ui/Modal.tsx`
- Modify: `apps/frontend/src/components/ui/ConfirmDialog.tsx`
- Modify: `apps/frontend/src/components/ui/Alert.tsx`
- Modify: `apps/frontend/src/components/ui/Badge.tsx`
- Modify: `apps/frontend/src/components/ui/ProgressBar.tsx`
- Modify: `apps/frontend/src/components/ui/EmptyState.tsx`
- Modify: `apps/frontend/src/components/ui/Spinner.tsx`
- Modify: `apps/frontend/src/components/ui/Container.tsx`
- Modify: `apps/frontend/src/components/ui/StarRating.tsx`
- Modify: `apps/frontend/src/components/ConfirmModal.tsx`
- Modify: `apps/frontend/src/components/PaginationBar.tsx`
- Create: `apps/frontend/src/components/ui/Primitives.test.tsx`

**Interfaces:**
- Consumes: semantic tokens from Task 3.
- Produces: unchanged public prop names for existing consumers plus accessible descriptive/error relationships.

- [ ] **Step 1: Write failing render-contract tests**

Cover these exact outcomes:

```tsx
assert.match(renderToStaticMarkup(<Button>حفظ</Button>), /transition-colors/);
assert.doesNotMatch(renderToStaticMarkup(<Button>حفظ</Button>), /active:scale|shadow-md/);
assert.match(renderToStaticMarkup(<Input label="البريد" error="مطلوب" />), /aria-invalid="true"/);
assert.match(renderToStaticMarkup(<Input label="البريد" error="مطلوب" />), /aria-describedby=/);
assert.doesNotMatch(renderToStaticMarkup(<Card>محتوى</Card>), /glass-card/);
```

- [ ] **Step 2: Run and verify failures**

Run: `npm run test:ui -w frontend`

Expected: FAIL on motion, glass, and field accessibility assertions.

- [ ] **Step 3: Update buttons and form fields**

Use `rounded-lg`, `transition-colors duration-150`, a 44px minimum icon-control hit area, no scale transforms, and no decorative default shadow. Generate stable hint/error IDs with `useId`, attach `aria-invalid` and `aria-describedby`, and keep visible labels.

- [ ] **Step 4: Restrict the `Card` contract**

Make the base card `rounded-xl border border-border-ui bg-surface` with no hover behavior. Existing feature/course cards opt into hover styling locally only when clickable.

- [ ] **Step 5: Flatten page and section headers**

Keep page titles responsive but cap dashboard H1 at `text-3xl`; use a bottom rule for section separation and align one primary action at the inline end.

- [ ] **Step 6: Correct modal semantics and focus behavior**

Add a labeled title ID, description ID, focus the close button on open, trap Tab/Shift+Tab within the dialog, restore the previously focused element on close, use a measured `bg-slate-950/60` scrim, and keep Escape/backdrop close behavior.

- [ ] **Step 7: Align feedback, progress, rating, empty, loading, and pagination states**

Use flat semantic fills or borders for alerts/badges, expose progress values with `role="progressbar"` plus `aria-valuenow`, preserve readable star-rating labels, and standardize centered empty/loading states without wrapping each state in a decorative card. Keep pagination as a ruled control row with 44px targets and explicit current-page semantics. Make `ConfirmModal` consume the corrected shared dialog behavior rather than maintaining a conflicting visual pattern.

- [ ] **Step 8: Verify and commit primitives**

Run: `npm run test:ui -w frontend && npm run lint -w frontend`

Expected: PASS.

```bash
git add apps/frontend/src/components/ui
git commit -m "feat(ui): refresh shared accessible primitives"
```

---

### Task 5: Add the responsive data table shell and complete foundation verification

**Files:**
- Create: `apps/frontend/src/components/ui/DataTableShell.tsx`
- Create: `apps/frontend/src/components/ui/DataTableShell.test.tsx`
- Modify: `apps/frontend/src/components/ui/index.ts`

**Interfaces:**
- Consumes: semantic tokens and `cn`.
- Produces: `DataTableShellProps { label, children, className?, minWidth? }` and `DataTableShell`.

- [ ] **Step 1: Write the failing responsive table contract test**

```tsx
const html = renderToStaticMarkup(
  <DataTableShell label="قائمة الطلاب"><table><tbody><tr><td>أحمد</td></tr></tbody></table></DataTableShell>
);
assert.match(html, /role="region"/);
assert.match(html, /aria-label="قائمة الطلاب"/);
assert.match(html, /overflow-x-auto/);
```

- [ ] **Step 2: Run and verify the missing module failure**

Run: `npm run test:ui -w frontend`

Expected: FAIL because `DataTableShell` does not exist.

- [ ] **Step 3: Implement and export the shell**

```tsx
export function DataTableShell({ label, children, minWidth = "min-w-[720px]", className }: DataTableShellProps) {
  return (
    <div role="region" aria-label={label} tabIndex={0} className={cn("overflow-x-auto border-y border-border-ui focus-visible:ring-2 focus-visible:ring-primary-600", className)}>
      <div className={minWidth}>{children}</div>
    </div>
  );
}
```

- [ ] **Step 4: Run the complete foundation gate**

Run:

```bash
npm run generate:brand -w frontend
npm run test:ui -w frontend
npm run lint -w frontend
npm run build:frontend
git diff --check
```

Expected: every command exits 0; generated assets are deterministic; no wordmark icon has a navy background.

- [ ] **Step 5: Commit the table shell**

```bash
git add apps/frontend/src/components/ui/DataTableShell.tsx apps/frontend/src/components/ui/DataTableShell.test.tsx apps/frontend/src/components/ui/index.ts
git commit -m "feat(ui): add responsive data table shell"
```

---

### Task 6: Publish brand usage rules and retire legacy assets safely

**Files:**
- Modify: `.gitignore`
- Create: `docs/brand-guidelines.md`
- Create: `apps/frontend/public/brand/README.md`
- Delete after reference scan: `apps/frontend/public/logo.jpg`
- Delete after reference scan: `apps/frontend/public/logo.png`

**Interfaces:**
- Consumes: approved spec, generated wordmark variants, semantic token values.
- Produces: a human-readable source of truth for logo, color, typography, UI, and asset usage.

- [ ] **Step 1: Write the brand guideline with exact approved rules**

Document the full Arabic wordmark, Royal Blue `#2563EB` application-icon background, clear space equal to the wordmark cap height, minimum digital width of 72px, approved blue/white/ink variants, Cairo UI typography, semantic palette, no-card-wall rule, and prohibited heritage/gradient/shadow/distortion usage.

- [ ] **Step 2: Document the generated asset map**

In `public/brand/README.md`, map `riwaq-wordmark.svg` to light surfaces, `riwaq-wordmark-inverse.svg` to Royal Blue or dark surfaces, and `riwaq-wordmark-mono.svg` to single-color output. State that icons always contain the full wordmark.

- [ ] **Step 3: Prove legacy raster logos are unused**

Run:

```bash
rg -n 'logo\.(jpg|png)' apps/frontend/src apps/frontend/public --glob '!logo.jpg' --glob '!logo.png'
```

Expected: no source reference. If a source reference is reported, replace it with the appropriate `/brand/riwaq-wordmark*.svg` asset and repeat the command until empty.

- [ ] **Step 4: Remove the obsolete logo files and run the foundation gate**

Move `apps/frontend/public/logo.jpg` and `apps/frontend/public/logo.png` to the desktop trash when available; otherwise delete only these two validated paths. They remain recoverable from Git history.

Add `.superpowers/` to `.gitignore` so visual-companion previews remain local working artifacts rather than product assets.

Run: `npm run test:ui -w frontend && npm run lint -w frontend && npm run build:frontend && git diff --check`

- [ ] **Step 5: Commit guidelines and legacy cleanup**

```bash
git add .gitignore docs/brand-guidelines.md apps/frontend/public/brand apps/frontend/public/logo.jpg apps/frontend/public/logo.png
git commit -m "docs(brand): publish Riwaq identity guidelines"
```
