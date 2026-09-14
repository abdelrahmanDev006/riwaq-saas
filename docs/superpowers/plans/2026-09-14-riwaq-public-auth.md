# Riwaq Public Website and Authentication Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign Riwaq’s public SaaS website, pricing, and authentication flows with a confident modern Arabic brand and a clear conversion path.

**Architecture:** Compose the large client landing page from focused marketing sections while preserving session-aware navigation, teachers API data, pricing state, and SEO content. Authentication keeps the existing form/data behavior and moves to a quieter, accessible two-column shell.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript 5, Tailwind CSS 4, Lucide React, existing Axios client and Reveal behavior.

**Spec:** `docs/superpowers/specs/2026-09-14-riwaq-brand-ui-ux-redesign.md`

## Global Constraints

- Complete `docs/superpowers/plans/2026-09-14-riwaq-ui-foundation.md` first.
- Preserve the current root-domain session dropdown, top-teachers fetch, billing toggle, FAQ interaction, navigation targets, structured data, and metadata.
- Use the full `رِواق` wordmark; no independent symbol or heritage decoration.
- Reduce repetitive feature/testimonial/pricing chrome; use section rules, open layouts, and cards only for selectable plans or teacher/course objects.
- Keep all authentication endpoints, redirect behavior, 2FA behavior, CSRF behavior, and form field names unchanged.
- Do not block paste or password-manager autofill.

## File Map

- `apps/frontend/src/components/marketing/MarketingHeader.tsx`: public navigation, session actions, and mobile menu.
- `apps/frontend/src/components/marketing/MarketingHero.tsx`: value proposition, CTA, proof, and product preview.
- `apps/frontend/src/components/marketing/{TrustStrip,FeatureRows,HowItWorks,TeacherProof,Testimonials,MarketingFaq}.tsx`: trust, feature, process, proof, testimonial, and FAQ sections.
- `apps/frontend/src/components/marketing/PricingMatrix.tsx`: shared public pricing presentation.
- `apps/frontend/src/app/page.tsx`: data/state composition for the root landing page.
- `apps/frontend/src/app/pricing/page.tsx`: pricing route composition.
- `apps/frontend/src/components/AuthShell.tsx`: focused accessible auth layout.
- `apps/frontend/src/components/AuthForm.tsx`: existing auth behavior with refreshed controls.
- Root auth routes under `apps/frontend/src/app/{login,register,forgot-password,reset-password}`: page copy and shell wiring.
- `apps/frontend/src/components/ui/PublicMigration.test.tsx`: migration guard.

---

### Task 1: Extract and test the public marketing shell

**Files:**
- Create: `apps/frontend/src/components/marketing/MarketingHeader.tsx`
- Create: `apps/frontend/src/components/marketing/MarketingFooter.tsx`
- Create: `apps/frontend/src/components/marketing/MarketingHeader.test.tsx`
- Create: `apps/frontend/src/components/marketing/index.ts`

**Interfaces:**
- Consumes: `RiwaqLogo`, `ThemeToggle`, current user/session data, logout callback, navigation links.
- Produces: `MarketingHeaderProps { currentUser, mobileOpen, userDropdownOpen, onToggleMobile, onToggleUser, onLogout }` and `MarketingFooter`.

- [ ] **Step 1: Write the failing header contract test**

Render a logged-out header and assert it contains the new wordmark asset, semantic `<nav aria-label="التنقل الرئيسي">`, login link, registration CTA, and a mobile button with `aria-expanded="false"`.

- [ ] **Step 2: Run and verify the missing component failure**

Run: `npm run test:ui -w frontend`

- [ ] **Step 3: Implement the header with stable interaction geometry**

Use a 64px white/sticky surface, one bottom border, Royal Blue CTA, 44px mobile menu button, and no glass/blur shadow. Keep the current session-aware dashboard link, avatar, dropdown, and logout behavior through props.

- [ ] **Step 4: Implement the footer as open columns**

Use a top border, wordmark, concise product promise, product/company/support link columns, and legal/copyright row. Do not wrap each column in a card.

- [ ] **Step 5: Verify and commit the public shell**

Run: `npm run test:ui -w frontend && npm run lint -w frontend`

```bash
git add apps/frontend/src/components/marketing
git commit -m "feat(marketing): add modern public shell"
```

---

### Task 2: Recompose the SaaS landing page around product proof

**Files:**
- Create: `apps/frontend/src/components/marketing/MarketingHero.tsx`
- Create: `apps/frontend/src/components/marketing/TrustStrip.tsx`
- Create: `apps/frontend/src/components/marketing/FeatureRows.tsx`
- Create: `apps/frontend/src/components/marketing/HowItWorks.tsx`
- Create: `apps/frontend/src/components/marketing/TeacherProof.tsx`
- Create: `apps/frontend/src/components/marketing/Testimonials.tsx`
- Create: `apps/frontend/src/components/marketing/MarketingFaq.tsx`
- Create: `apps/frontend/src/components/ui/PublicMigration.test.tsx`
- Modify: `apps/frontend/src/app/page.tsx`
- Modify: `apps/frontend/src/components/Reveal.tsx`

**Interfaces:**
- Consumes: existing `TopTeacherItem[]`, billing state, FAQ state, session state, and existing navigation anchors.
- Produces: focused sections with typed props; `page.tsx` remains the owner of effects and API calls.

- [ ] **Step 1: Write a failing source contract for the root page**

```tsx
const source = readFileSync(new URL("../../app/page.tsx", import.meta.url), "utf8");
assert.match(source, /MarketingHero/);
assert.match(source, /FeatureRows/);
assert.doesNotMatch(source, /glass-card|bg-grid|animate-float/);
```

- [ ] **Step 2: Run and verify the landing migration test fails**

Run: `npm run test:ui -w frontend`

- [ ] **Step 3: Build the hero with one clear promise**

Use the approved message hierarchy:

```tsx
<h1>منصة واحدة لبناء أكاديميتك وإدارتها</h1>
<p>انشر دوراتك، أدر طلابك ومدفوعاتك، واحمِ محتواك—من مكان واحد باسمك.</p>
<Link href="/register" className={primaryCta}>ابدأ تجربتك المجانية</Link>
<Link href="#product" className={secondaryCta}>شاهد كيف تعمل</Link>
```

Place a real-looking dashboard preview beside the copy, using the approved metric-strip and flat table language. Keep the 7-day/no-card proof near the primary CTA.

- [ ] **Step 4: Replace repeated feature cards with alternating feature rows**

Group capabilities into four outcomes: launch the academy, protect content, manage learners, and own revenue. Each row has one icon, headline, concise copy, and product detail; no six-card grid.

- [ ] **Step 5: Keep meaningful teacher/testimonial objects restrained**

Teacher entries remain selectable objects. Testimonials become a ruled quotation list on desktop and a single-column flow on mobile; remove star emojis and use Lucide `Star` with appropriate accessible text.

- [ ] **Step 6: Preserve calculator, pricing, FAQ, and session behavior**

Move existing JSX into focused components without changing state variable names, handlers, calculation formulae, API calls, or anchors. Use `aria-expanded` and linked answer IDs for FAQ controls.

- [ ] **Step 7: Reduce Reveal motion**

Limit reveal to opacity plus at most 8px translation for 220ms. Render final state immediately when reduced motion is requested.

- [ ] **Step 8: Verify and commit the landing page**

Run: `npm run test:ui -w frontend && npm run lint -w frontend && npm run build:frontend`

```bash
git add apps/frontend/src/app/page.tsx apps/frontend/src/components/marketing apps/frontend/src/components/Reveal.tsx apps/frontend/src/components/ui/PublicMigration.test.tsx
git commit -m "feat(marketing): redesign Riwaq SaaS landing page"
```

---

### Task 3: Convert pricing to a clear comparison experience

**Files:**
- Create: `apps/frontend/src/components/marketing/PricingMatrix.tsx`
- Create: `apps/frontend/src/components/marketing/PricingMatrix.test.tsx`
- Modify: `apps/frontend/src/app/pricing/page.tsx`
- Modify: `apps/frontend/src/app/page.tsx`

**Interfaces:**
- Consumes: the existing plan objects and `billingCycle` state.
- Produces: `PricingMatrixProps { plans, billingCycle, onBillingCycleChange?, compact? }`.

- [ ] **Step 1: Write the failing pricing render test**

Assert that the yearly toggle exposes `aria-pressed`, each plan has a heading, the featured plan includes text `الأكثر اختيارًا`, and the matrix has no `hover:-translate-y` class.

- [ ] **Step 2: Run and verify the missing component failure**

Run: `npm run test:ui -w frontend`

- [ ] **Step 3: Implement a responsive comparison matrix**

Use a simple plan header row, price, compact feature list, and CTA. Cards are permitted because plans are independently selectable, but use borders rather than shadows/floating transforms. On narrow screens, stack plans with the same content order.

- [ ] **Step 4: Share the compact variant with the landing page**

The home page uses three representative plans plus a link to full comparison; `/pricing` renders every current plan and service option. Preserve all current prices, links, billing rules, and WhatsApp URL.

- [ ] **Step 5: Verify and commit pricing**

Run: `npm run test:ui -w frontend && npm run lint -w frontend && npm run build:frontend`

```bash
git add apps/frontend/src/components/marketing/PricingMatrix.tsx apps/frontend/src/components/marketing/PricingMatrix.test.tsx apps/frontend/src/app/page.tsx apps/frontend/src/app/pricing/page.tsx
git commit -m "feat(marketing): simplify pricing comparison"
```

---

### Task 4: Redesign root authentication without changing auth behavior

**Files:**
- Modify: `apps/frontend/src/components/AuthShell.tsx`
- Modify: `apps/frontend/src/components/AuthForm.tsx`
- Modify: `apps/frontend/src/components/LoginProtectionCard.tsx`
- Create: `apps/frontend/src/components/AuthShell.test.tsx`
- Modify: `apps/frontend/src/app/login/page.tsx`
- Modify: `apps/frontend/src/app/register/page.tsx`
- Modify: `apps/frontend/src/app/forgot-password/page.tsx`
- Modify: `apps/frontend/src/app/reset-password/page.tsx`

**Interfaces:**
- Consumes: existing auth form modes, submit handlers, validation, API client, and route redirects.
- Produces: a focused auth shell with optional `asideTitle`, `asideDescription`, and `proofItems`.

- [ ] **Step 1: Write failing shell accessibility tests**

Assert that the shell contains one H1, a home link with the new wordmark, no `bg-grid`/`glass-panel`, and that rendered auth fields expose labels plus correct autocomplete tokens (`email`, `current-password`, `new-password`, `one-time-code`).

- [ ] **Step 2: Run and verify failures**

Run: `npm run test:ui -w frontend`

- [ ] **Step 3: Flatten the auth shell**

Use a white form column and one Royal Blue proof column on desktop; use a single white column on mobile. Remove background grids, sparkle decoration, oversized rounded panels, and card-like highlight rows.

- [ ] **Step 4: Update form presentation only**

Use shared fields/buttons, inline errors, a linked error summary for multiple errors, visible labels, and disabled/loading state. Retain every request, CSRF token, storage update, redirect, and 2FA transition.

Restyle `LoginProtectionCard` as a compact inline security notice with a clear heading and status/action row, while retaining its existing protection and recovery behavior.

- [ ] **Step 5: Verify password-manager and paste behavior**

Confirm no `onPaste` prevention exists and each input has the correct `name`, `type`, and `autoComplete` value.

- [ ] **Step 6: Run the public/auth gate and commit**

Run:

```bash
npm run test:ui -w frontend
npm run lint -w frontend
npm run build:frontend
git diff --check
```

Inspect `/`, `/pricing`, `/login`, `/register`, and `/forgot-password` at 375px and 1440px in both themes.

```bash
git add apps/frontend/src/components/AuthShell.tsx apps/frontend/src/components/AuthShell.test.tsx apps/frontend/src/components/AuthForm.tsx apps/frontend/src/components/LoginProtectionCard.tsx apps/frontend/src/app/login/page.tsx apps/frontend/src/app/register/page.tsx apps/frontend/src/app/forgot-password/page.tsx apps/frontend/src/app/reset-password/page.tsx
git commit -m "feat(auth-ui): redesign public authentication"
```

---

### Task 5: Align global application states and install prompts

**Files:**
- Modify: `apps/frontend/src/app/error.tsx`
- Modify: `apps/frontend/src/app/global-error.tsx`
- Modify: `apps/frontend/src/app/not-found.tsx`
- Modify: `apps/frontend/src/components/InstallAppPrompt.tsx`
- Modify: `apps/frontend/src/components/ServiceWorkerRegister.tsx`
- Modify: `apps/frontend/src/components/NotificationBell.tsx`
- Modify: `apps/frontend/src/components/ThemeToggle.tsx`

**Interfaces:**
- Consumes: generated brand assets, shared buttons/alerts, current retry/install/notification/theme behavior.
- Produces: consistent error, empty, notification, theme, and PWA presentation.

- [ ] **Step 1: Extend `PublicMigration.test.tsx` with global-state contracts**

Read the three app state files and require `RiwaqLogo`; disallow `logo.jpg`, `glass-panel`, `bg-grid`, and floating animation classes. Render icon-only controls and assert accessible Arabic labels.

- [ ] **Step 2: Run and verify the migration contract fails**

Run: `npm run test:ui -w frontend`

- [ ] **Step 3: Use one reusable state layout**

Each error/not-found screen renders the wordmark, one heading, one explanation, and one primary next action on a plain background. `error.tsx` keeps `reset`; `global-error.tsx` keeps its required `<html>`/`<body>` boundary; `not-found.tsx` links home.

- [ ] **Step 4: Restyle install, notification, and theme controls**

Keep all existing service-worker registration, install event, notification fetch/read, and theme state logic. Use flat borders, 44px hit areas, visible focus, `aria-label`, and `aria-expanded` where a panel opens.

- [ ] **Step 5: Verify and commit global states**

Run: `npm run test:ui -w frontend && npm run lint -w frontend && npm run build:frontend`

```bash
git add apps/frontend/src/app/error.tsx apps/frontend/src/app/global-error.tsx apps/frontend/src/app/not-found.tsx apps/frontend/src/components/InstallAppPrompt.tsx apps/frontend/src/components/ServiceWorkerRegister.tsx apps/frontend/src/components/NotificationBell.tsx apps/frontend/src/components/ThemeToggle.tsx apps/frontend/src/components/ui/PublicMigration.test.tsx
git commit -m "feat(ui): align global application states"
```
