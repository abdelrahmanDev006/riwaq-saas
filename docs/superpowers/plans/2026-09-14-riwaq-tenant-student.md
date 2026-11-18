# Riwaq Tenant and Student Experience Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Apply the approved Riwaq system to academy storefronts and student learning flows while keeping each tenant’s own academy identity and all enrollment/learning behavior intact.

**Architecture:** Riwaq provides the structural shell, accessibility, and interaction language; tenant name, teacher photo, courses, and content remain the foreground brand. Server-rendered tenant pages keep their metadata and data fetches, while existing client components retain auth, enrollment, player, quiz, and support state.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript 5, Tailwind CSS 4, Lucide React, existing server/client API helpers and secure player.

**Spec:** `docs/superpowers/specs/2026-09-14-riwaq-brand-ui-ux-redesign.md`

## Global Constraints

- Complete the UI foundation and public authentication plans first.
- Preserve tenant isolation, host/subdomain handling, server metadata, JSON-LD, authentication handoff, authorization checks, enrollment state, payment state, video protection, progress persistence, quiz behavior, comments, and support behavior.
- Keep course cards because each course is an independently selectable content object; use restrained borders and no floating hover transforms.
- Use Riwaq Royal Blue for platform actions while allowing tenant imagery and names to lead the academy storefront.
- Do not add heritage patterns, independent logo symbols, or decorative card grids.
- Ensure all navigation, curriculum, player controls, pagination, and drawers operate correctly in RTL.

## File Map

- `apps/frontend/src/components/TenantHeader.tsx`: tenant/student navigation shell.
- `apps/frontend/src/components/CourseCatalogue.tsx`: filtering, pagination, and catalogue structure.
- `apps/frontend/src/components/CourseCard.tsx`: restrained actionable course object.
- `apps/frontend/src/components/EnrollmentCheckout.tsx`: enrollment and payment choice flow.
- `apps/frontend/src/components/CourseCurriculum.tsx`: curriculum hierarchy.
- `apps/frontend/src/components/SecureVideoPlayer.tsx`: protected player framing and controls.
- `apps/frontend/src/components/CourseReviews.tsx`: review list and input presentation.
- `apps/frontend/src/app/[tenant]/**`: tenant storefront, auth, account, support, course, lesson, request, and payment pages.
- `apps/frontend/src/components/ui/TenantMigration.test.tsx`: source contract for migrated surfaces.

---

### Task 1: Redesign the tenant header and academy storefront

**Files:**
- Modify: `apps/frontend/src/components/TenantHeader.tsx`
- Modify: `apps/frontend/src/components/CourseCatalogue.tsx`
- Modify: `apps/frontend/src/components/CourseCard.tsx`
- Modify: `apps/frontend/src/app/[tenant]/page.tsx`
- Create: `apps/frontend/src/components/ui/TenantMigration.test.tsx`

**Interfaces:**
- Consumes: existing tenant metadata, teacher data, session/profile state, course collection, filters, and pagination.
- Produces: accessible tenant navigation and a content-first academy landing page.

- [ ] **Step 1: Write the failing tenant migration contract**

```tsx
for (const file of ["../TenantHeader.tsx", "../CourseCatalogue.tsx", "../CourseCard.tsx", "../../app/[tenant]/page.tsx"]) {
  const source = readFileSync(new URL(file, import.meta.url), "utf8");
  assert.doesNotMatch(source, /glass-card|bg-grid|hover:-translate-y|animate-ping/);
}
```

Also require `TenantHeader` to expose `aria-expanded` on its mobile menu and `CourseCatalogue` to expose a named search input.

- [ ] **Step 2: Run and verify the contract fails**

Run: `npm run test:ui -w frontend`

- [ ] **Step 3: Restyle `TenantHeader` without changing session logic**

Keep handoff-code cleanup, `/auth/me` refresh, tenant mismatch handling, profile events, suspension banner, notification, role-specific links, logout, and mobile menu state. Use one white sticky header, the tenant name as the main label, and a small “مدعوم من رِواق” wordmark reference.

- [ ] **Step 4: Make the tenant hero content-first**

Keep metadata and JSON-LD untouched. Use teacher identity, academy name, concise welcome copy, and catalogue anchor. Remove animated status dots, multi-color avatar gradients, and decorative background grids.

- [ ] **Step 5: Simplify catalogue search and filters**

Use a labeled search field, one horizontal filter/action row, result count, and pagination. Preserve current matching, loading, empty, and page-change behavior.

- [ ] **Step 6: Restrict course card styling to the actionable object**

Use `rounded-xl border border-border-ui bg-surface`, a stable 16:9 thumbnail, title, teacher/context, price, rating, and progress/enrollment state. Use border/color hover only; no translate/scale.

- [ ] **Step 7: Verify and commit the storefront**

Run: `npm run test:ui -w frontend && npm run lint -w frontend && npm run build:frontend`

```bash
git add apps/frontend/src/components/TenantHeader.tsx apps/frontend/src/components/CourseCatalogue.tsx apps/frontend/src/components/CourseCard.tsx apps/frontend/src/app/[tenant]/page.tsx apps/frontend/src/components/ui/TenantMigration.test.tsx
git commit -m "feat(student-ui): redesign academy storefront"
```

---

### Task 2: Simplify course detail, enrollment, payment, and reviews

**Files:**
- Modify: `apps/frontend/src/app/[tenant]/courses/[courseId]/page.tsx`
- Modify: `apps/frontend/src/components/EnrollmentCheckout.tsx`
- Modify: `apps/frontend/src/components/CourseReviews.tsx`
- Modify: `apps/frontend/src/app/[tenant]/payment-result/page.tsx`
- Modify: `apps/frontend/src/app/payment-result/page.tsx`

**Interfaces:**
- Consumes: existing course payload, enrollment/payment handlers, receipt upload, review state, and payment-result query handling.
- Produces: one clear course decision page and accessible checkout/status flows.

- [ ] **Step 1: Add course/payment paths to the migration contract**

Disallow glass/background decoration and require one H1, labeled price/enrollment status, and semantic status messaging.

- [ ] **Step 2: Run and verify the contract fails**

Run: `npm run test:ui -w frontend`

- [ ] **Step 3: Recompose course detail into a decision hierarchy**

Use a wide media/summary header, title and teacher, concise description, price/status, one primary enrollment/continue CTA, then curriculum and reviews as ruled sections. Preserve server fetching, `notFound`, metadata, JSON-LD, and route links.

- [ ] **Step 4: Make checkout a progressive form**

Present payment method, transfer instructions, receipt upload, and confirmation in order. Use visible labels, inline validation, file name/status, and one submit action. Preserve current upload implementation and request payload.

- [ ] **Step 5: Flatten reviews and payment results**

Render reviews as bordered rows with semantic star labels. Render payment success/pending/failure as an icon, heading, explanation, and next action on the page canvas—not a floating glass card.

- [ ] **Step 6: Verify and commit course commerce**

Run: `npm run test:ui -w frontend && npm run lint -w frontend && npm run build:frontend`

```bash
git add apps/frontend/src/app/[tenant]/courses/[courseId]/page.tsx apps/frontend/src/components/EnrollmentCheckout.tsx apps/frontend/src/components/CourseReviews.tsx apps/frontend/src/app/[tenant]/payment-result/page.tsx apps/frontend/src/app/payment-result/page.tsx apps/frontend/src/components/ui/TenantMigration.test.tsx
git commit -m "feat(student-ui): simplify course enrollment flow"
```

---

### Task 3: Focus the lesson experience on learning and protected playback

**Files:**
- Modify: `apps/frontend/src/app/[tenant]/courses/[courseId]/lessons/[lessonId]/page.tsx`
- Modify: `apps/frontend/src/app/[tenant]/courses/[courseId]/lessons/[lessonId]/StudentLessonInteractions.tsx`
- Modify: `apps/frontend/src/app/[tenant]/courses/[courseId]/lessons/[lessonId]/StudentQuizView.tsx`
- Modify: `apps/frontend/src/components/SecureVideoPlayer.tsx`
- Modify: `apps/frontend/src/components/CourseCurriculum.tsx`

**Interfaces:**
- Consumes: existing secure video URLs, watermark/user data, watch progress, completion threshold, curriculum, attachment, comment, and quiz state.
- Produces: distraction-light player layout with responsive curriculum and accessible interactions.

- [ ] **Step 1: Add lesson/player paths to the migration contract**

Require a semantic `<main>` and named curriculum navigation; disallow decorative page grids and hover transforms around the video.

- [ ] **Step 2: Run and verify failures**

Run: `npm run test:ui -w frontend`

- [ ] **Step 3: Rebuild the lesson page layout only**

On desktop, use a large player column with a ruled curriculum column. On mobile, place curriculum in an accessible disclosure/drawer after the player. Preserve all server/client boundaries and completion data.

- [ ] **Step 4: Restyle the secure player without weakening protection**

Do not change watermark movement/data, anti-download behavior, keyboard/media handling, signed URL usage, 90% completion logic, or progress persistence. Change only the surrounding chrome, focus visibility, control spacing, and responsive sizing.

- [ ] **Step 5: Clarify curriculum, quiz, and interaction states**

Use current/complete/locked text plus icons, not color alone. Keep every submit/retry/comment/attachment action and render feedback inline beside the relevant interaction.

- [ ] **Step 6: Verify and commit learning surfaces**

Run: `npm run test:ui -w frontend && npm run lint -w frontend && npm run build:frontend`

Manually verify video playback, watermark rendering, progress resume, 90% completion, next/previous lesson navigation, quiz submission, and curriculum behavior at 375px and 1440px.

```bash
git add apps/frontend/src/app/[tenant]/courses/[courseId]/lessons/[lessonId] apps/frontend/src/components/SecureVideoPlayer.tsx apps/frontend/src/components/CourseCurriculum.tsx apps/frontend/src/components/ui/TenantMigration.test.tsx
git commit -m "feat(student-ui): focus the lesson experience"
```

---

### Task 4: Align student account, requests, support, and tenant authentication

**Files:**
- Modify: `apps/frontend/src/app/[tenant]/account/page.tsx`
- Modify: `apps/frontend/src/app/[tenant]/my-courses/page.tsx`
- Modify: `apps/frontend/src/app/[tenant]/requests/page.tsx`
- Modify: `apps/frontend/src/app/[tenant]/support/page.tsx`
- Modify: `apps/frontend/src/app/[tenant]/support/[ticketId]/page.tsx`
- Modify: `apps/frontend/src/app/[tenant]/login/page.tsx`
- Modify: `apps/frontend/src/app/[tenant]/register/page.tsx`
- Modify: `apps/frontend/src/app/[tenant]/forgot-password/page.tsx`
- Modify: `apps/frontend/src/app/[tenant]/reset-password/page.tsx`
- Modify: `apps/frontend/src/components/ProfileCompletionBanner.tsx`

**Interfaces:**
- Consumes: shared auth shell/controls, tenant identity, existing account/course/request/ticket data and mutations.
- Produces: consistent personal workspace, request status, support thread, and tenant-branded auth screens.

- [ ] **Step 1: Add account/support/auth paths to the migration contract**

Require shared headers/forms and disallow legacy glass/background-grid classes.

- [ ] **Step 2: Run and verify the contract fails**

Run: `npm run test:ui -w frontend`

- [ ] **Step 3: Migrate personal pages**

Use one page header and flat sections for profile data, enrolled-course progress, and requests. Keep course objects as restrained cards/rows and render request status with text plus icon.

- [ ] **Step 4: Migrate support list and conversation**

Reuse the tenant-admin ticket vocabulary: list rows for tickets, chronological thread for messages, visible status, and one reply action. Preserve ticket API behavior.

- [ ] **Step 5: Reuse the approved auth presentation for tenant routes**

Keep academy name/teacher context, field names, endpoints, handoff behavior, storage behavior, and redirects. Use the same labels, autocomplete, error summary, and password-manager rules as root auth.

- [ ] **Step 6: Simplify the completion banner**

Use a single inline information bar with progress text and one completion action; no floating card or animation.

- [ ] **Step 7: Run the complete tenant/student gate**

Run:

```bash
npm run test:ui -w frontend
npm run lint -w frontend
npm run build:frontend
git diff --check
```

Inspect tenant home, course detail, checkout, lesson, account, requests, support, login, and register at 375px and 1440px in light/dark themes. Verify guest, student, instructor, and tenant-admin navigation.

- [ ] **Step 8: Commit personal/support/auth surfaces**

```bash
git add apps/frontend/src/app/[tenant] apps/frontend/src/components/ProfileCompletionBanner.tsx apps/frontend/src/components/ui/TenantMigration.test.tsx
git commit -m "feat(student-ui): align account support and auth"
```

---

### Task 5: Run the integrated redesign acceptance gate

**Files:**
- Create: `docs/superpowers/reports/2026-09-14-riwaq-ui-ux-verification.md`

**Interfaces:**
- Consumes: the completed foundation, dashboard/admin, public/auth, and tenant/student plans.
- Produces: one evidence-backed acceptance record for the complete visual system and preserved product behavior.

- [ ] **Step 1: Run the complete automated frontend gate**

Run:

```bash
npm run test:ui -w frontend
npm run lint
npm run build:frontend
git diff --check
```

Expected: every command exits 0. Record the command, date, and outcome in the verification report.

- [ ] **Step 2: Run integration checks where local services are available**

Run `npm run test:e2e`. If PostgreSQL or Redis is unavailable, do not weaken or bypass the production-mode test; record the exact prerequisite failure in the report and complete the route-level browser checks in the following steps.

- [ ] **Step 3: Verify responsive layout at all acceptance widths**

Use browser automation plus a keyboard pass to inspect representative public, auth, tenant, lesson, tenant-dashboard, and super-admin routes at 375px, 768px, 1024px, and 1440px. Confirm no horizontal page overflow, hidden sticky content, clipped Arabic text, card-wall KPI regression, or unusable table/drawer state.

- [ ] **Step 4: Verify themes, motion, zoom, and accessibility**

Exercise light and dark themes, reduced-motion mode, 200% zoom, visible focus, logical Tab/Shift+Tab order, drawer/modal focus containment and restoration, accessible icon names, non-color status cues, and WCAG AA contrast for the new token combinations. Record each check as pass/fail with its inspected route.

- [ ] **Step 5: Verify role and behavior preservation**

Exercise guest, student, instructor, tenant-admin, and super-admin navigation. Confirm login/registration/password recovery, 2FA transitions, enrolment/payment states, course progress, dashboard mutations, confirmation dialogs, plan locks, support replies, filters, pagination, and authorization redirects still use their original contracts.

- [ ] **Step 6: Confirm brand acceptance criteria**

Confirm the full `رِواق` wordmark is readable in header, auth, favicon/application-icon preview, and inverse usage; application icons use Royal Blue rather than navy; and no independent symbol, heritage pattern, ornamental background, glass panel, or decorative statistic-card grid remains on migrated routes.

- [ ] **Step 7: Commit the verification record**

```bash
git add docs/superpowers/reports/2026-09-14-riwaq-ui-ux-verification.md
git commit -m "test(ui): document Riwaq redesign acceptance"
```
