# Riwaq Dashboard and Admin Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Apply the approved modern Arabic SaaS direction to tenant-admin and super-admin workflows while replacing KPI card walls with metric strips and operational tables.

**Architecture:** Build on the UI foundation plan. Keep every page’s existing client state, API calls, authorization checks, and mutations; replace only shells and presentation JSX with shared `MetricStrip`, `DataTableShell`, headers, controls, and flat sections.

**Tech Stack:** Next.js 16 App Router, React 19 client components, TypeScript 5, Tailwind CSS 4, Lucide React, Axios API client.

**Spec:** `docs/superpowers/specs/2026-09-14-riwaq-brand-ui-ux-redesign.md`

## Global Constraints

- Complete `docs/superpowers/plans/2026-09-14-riwaq-ui-foundation.md` first.
- Preserve current uncommitted behavior changes in all overlapping dashboard and admin files.
- Do not change API endpoints, data-fetch timing, role checks, permission checks, plan limits, mutation handlers, or routing.
- Use `MetricStrip` for every overview KPI group.
- Use cards only for independently actionable items such as a course or subscription plan.
- Use Royal Blue for the active state and primary actions; do not add heritage patterns or ornamental UI.
- Keep all desktop tables keyboard-scrollable and usable at 200% zoom.

## File Map

- `apps/frontend/src/components/dashboard/DashboardBrandBand.tsx`: reusable royal-blue context area plus inverse `MetricStrip`.
- `apps/frontend/src/components/dashboard/navigation.ts`: tenant navigation labels, permissions, and plan gates without rendering logic.
- `apps/frontend/src/components/Sidebar.tsx`: responsive tenant navigation shell.
- `apps/frontend/src/app/[tenant]/dashboard/layout.tsx`: flat dashboard page frame.
- Tenant dashboard pages under `apps/frontend/src/app/[tenant]/dashboard/**`: operational presentation migrations.
- `apps/frontend/src/app/admin/layout.tsx`: super-admin shell.
- Admin pages under `apps/frontend/src/app/admin/**`: platform operations presentation migrations.
- `apps/frontend/src/components/ui/DashboardMigration.test.tsx`: source-level guard against legacy glass/card-wall regressions.

---

### Task 1: Build the shared dashboard context band and tenant shell

**Files:**
- Create: `apps/frontend/src/components/dashboard/DashboardBrandBand.tsx`
- Create: `apps/frontend/src/components/dashboard/DashboardBrandBand.test.tsx`
- Create: `apps/frontend/src/components/dashboard/navigation.ts`
- Modify: `apps/frontend/src/components/Sidebar.tsx`
- Modify: `apps/frontend/src/app/[tenant]/dashboard/layout.tsx`
- Modify: `apps/frontend/src/app/[tenant]/dashboard/loading.tsx`

**Interfaces:**
- Consumes: `MetricItem[]`, `MetricStrip`, `RiwaqLogo`, current profile/plan data.
- Produces: `DashboardBrandBandProps { eyebrow?, title, description?, actions?, rangeControl?, metrics? }` and `tenantNavigation` entries.

- [ ] **Step 1: Write the failing brand-band render test**

```tsx
const html = renderToStaticMarkup(
  <DashboardBrandBand
    title="صباح الخير، أحمد"
    description="هذه أهم الأرقام التي تحتاجها اليوم."
    metrics={[{ label: "الطلاب النشطون", value: "18,420" }]}
  />
);
assert.match(html, /bg-primary-950/);
assert.match(html, /aria-label="ملخص الإحصائيات"/);
assert.doesNotMatch(html, /glass-card/);
```

- [ ] **Step 2: Run the test and verify the missing component failure**

Run: `npm run test:ui -w frontend`

Expected: FAIL because `DashboardBrandBand` does not exist.

- [ ] **Step 3: Implement the band as one branded surface**

```tsx
export function DashboardBrandBand({ eyebrow = "لوحة الأكاديمية", title, description, actions, rangeControl, metrics = [] }: DashboardBrandBandProps) {
  return (
    <section className="overflow-hidden bg-primary-950 px-5 py-6 text-white sm:px-7 sm:py-7">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div><p className="text-xs font-black text-primary-300">{eyebrow}</p><h1 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">{title}</h1>{description && <p className="mt-2 text-sm text-primary-100">{description}</p>}</div>
        <div className="flex flex-wrap items-center gap-3">{rangeControl}{actions}</div>
      </div>
      {metrics.length > 0 && <MetricStrip inverse items={metrics} className="mt-6" />}
    </section>
  );
}
```

- [ ] **Step 4: Move tenant navigation metadata out of `Sidebar`**

Define entries with `href`, `label`, `icon`, `permission?`, `minimumPlan?`, and `active(pathname, tenant)`; retain the exact current permission and plan-gating behavior.

- [ ] **Step 5: Restyle the sidebar without changing session or plan logic**

Use a white surface, one border, 44px navigation hit areas, a quiet `bg-primary-50 text-primary-700` active row, no scale transforms, the new full wordmark, and a measured mobile scrim. Retain logout, notification, theme, profile refresh, plan refresh, plan usage, and mobile-close behavior.

- [ ] **Step 6: Flatten the tenant layout**

Remove ambient blur blobs and constrain the main content to `max-w-[1440px]` with responsive `p-4 sm:p-6 lg:p-8`. Preserve `DashboardGuard`, scrolling, and mobile top padding.

- [ ] **Step 7: Match the tenant loading state to the final geometry**

Render one flat header block, a ruled metric-strip skeleton, and table-row skeletons. Do not render rounded KPI placeholder cards.

- [ ] **Step 8: Verify and commit the shell**

Run: `npm run test:ui -w frontend && npm run lint -w frontend && npm run build:frontend`

```bash
git add apps/frontend/src/components/dashboard apps/frontend/src/components/Sidebar.tsx apps/frontend/src/app/[tenant]/dashboard/layout.tsx apps/frontend/src/app/[tenant]/dashboard/loading.tsx
git commit -m "feat(dashboard): add modern tenant shell"
```

---

### Task 2: Migrate tenant overview and analytics to cardless metrics

**Files:**
- Modify: `apps/frontend/src/app/[tenant]/dashboard/page.tsx`
- Modify: `apps/frontend/src/app/[tenant]/dashboard/analytics/page.tsx`
- Create: `apps/frontend/src/components/ui/DashboardMigration.test.tsx`

**Interfaces:**
- Consumes: `DashboardBrandBand`, `MetricItem`, existing dashboard statistics and analytics responses.
- Produces: overview and analytics pages with one primary metric hierarchy and flat charts.

- [ ] **Step 1: Add a failing source contract for both pages**

```tsx
for (const file of ["../../app/[tenant]/dashboard/page.tsx", "../../app/[tenant]/dashboard/analytics/page.tsx"]) {
  const source = readFileSync(new URL(file, import.meta.url), "utf8");
  assert.match(source, /MetricStrip|DashboardBrandBand/);
  assert.doesNotMatch(source, /glass-card|animate-float|hover:-translate-y/);
}
```

- [ ] **Step 2: Run and verify the migration contract fails**

Run: `npm run test:ui -w frontend`

Expected: FAIL until the pages import the new primitives and remove legacy decoration.

- [ ] **Step 3: Convert overview statistics to `MetricItem[]`**

Map the existing totals directly:

```tsx
const metrics: MetricItem[] = [
  { label: "إجمالي الطلاب", value: stats.totalStudents.toLocaleString("ar-EG") },
  { label: "الدورات المنشورة", value: stats.totalCourses.toLocaleString("ar-EG") },
  { label: "طلبات الانضمام", value: enrollments.length.toLocaleString("ar-EG"), tone: enrollments.length > 0 ? "warning" : "neutral" },
  { label: "إجمالي الإيراد", value: `${stats.totalRevenue.toLocaleString("ar-EG")} ج.م`, tone: "positive" },
];
```

These expressions use the page's existing `DashboardStats` and `enrollments` state without changing the response type or inventing fallback values.

- [ ] **Step 4: Place charts and activity directly on the page canvas**

Use section headings, top borders, shared spacing, SVG/chart content, and data rows. Remove wrapper cards that exist only to provide a rounded background. Keep useful chart tooltips, filters, and loading behavior.

- [ ] **Step 5: Apply the same hierarchy to analytics**

Keep every existing analytics dimension and locked-plan screen. Use one metric strip followed by chart sections and data tables separated by rules.

- [ ] **Step 6: Verify and commit overview/analytics**

Run: `npm run test:ui -w frontend && npm run lint -w frontend && npm run build:frontend`

```bash
git add apps/frontend/src/app/[tenant]/dashboard/page.tsx apps/frontend/src/app/[tenant]/dashboard/analytics/page.tsx apps/frontend/src/components/ui/DashboardMigration.test.tsx
git commit -m "feat(dashboard): simplify overview and analytics"
```

---

### Task 3: Convert tenant operational indexes to table/list-first layouts

**Files:**
- Modify: `apps/frontend/src/app/[tenant]/dashboard/courses/page.tsx`
- Modify: `apps/frontend/src/app/[tenant]/dashboard/students/page.tsx`
- Modify: `apps/frontend/src/app/[tenant]/dashboard/instructors/page.tsx`
- Modify: `apps/frontend/src/app/[tenant]/dashboard/quizzes/page.tsx`
- Modify: `apps/frontend/src/app/[tenant]/dashboard/coupons/page.tsx`

**Interfaces:**
- Consumes: `PageHeader`, `SectionHeader`, `DataTableShell`, `Button`, `Badge`, existing handlers and fetched collections.
- Produces: consistent page action bars, filters, desktop tables, and mobile-safe overflow.

- [ ] **Step 1: Extend the migration contract with the five page paths**

Require each source to import `PageHeader` and either `DataTableShell` or a course-specific actionable list. Disallow `glass-card` and metric-card arrays.

- [ ] **Step 2: Run and verify the source contract fails**

Run: `npm run test:ui -w frontend`

- [ ] **Step 3: Migrate students, instructors, quizzes, and coupons**

For each page, keep the current filter/search state and action handlers, then use:

```tsx
<PageHeader title="شؤون الطلاب" description="إدارة التسجيل والتقدم والحالة" actions={<Button onClick={openCreate}>إضافة طالب</Button>} />
<div className="mt-8 border-t border-border-ui pt-5">{filters}</div>
<DataTableShell label="قائمة الطلاب">{existingTableWithSemanticTheadAndTbody}</DataTableShell>
```

Use descriptive titles for each page and preserve all current row actions, confirmation flows, plan locks, pagination, and empty states.

- [ ] **Step 4: Migrate courses with actionable rows instead of generic cards**

On desktop, render a thumbnail, title, publication state, enrollment count, price, and actions in bordered rows. On small screens, allow a compact course object container because the whole course is independently selectable. Preserve the create-course and limit-reached behavior.

- [ ] **Step 5: Verify responsive overflow and commit indexes**

Run: `npm run test:ui -w frontend && npm run lint -w frontend && npm run build:frontend`

```bash
git add apps/frontend/src/app/[tenant]/dashboard/courses/page.tsx apps/frontend/src/app/[tenant]/dashboard/students/page.tsx apps/frontend/src/app/[tenant]/dashboard/instructors/page.tsx apps/frontend/src/app/[tenant]/dashboard/quizzes/page.tsx apps/frontend/src/app/[tenant]/dashboard/coupons/page.tsx apps/frontend/src/components/ui/DashboardMigration.test.tsx
git commit -m "feat(dashboard): modernize operational indexes"
```

---

### Task 4: Flatten tenant detail, settings, subscription, and support workflows

**Files:**
- Modify: `apps/frontend/src/app/[tenant]/dashboard/courses/[courseId]/page.tsx`
- Modify: `apps/frontend/src/app/[tenant]/dashboard/courses/[courseId]/CourseEngagementAnalytics.tsx`
- Modify: `apps/frontend/src/app/[tenant]/dashboard/courses/[courseId]/QuizBuilderModal.tsx`
- Modify: `apps/frontend/src/app/[tenant]/dashboard/courses/[courseId]/LessonAttachments.tsx`
- Modify: `apps/frontend/src/app/[tenant]/dashboard/courses/[courseId]/LessonCommentsModal.tsx`
- Modify: `apps/frontend/src/app/[tenant]/dashboard/students/[studentId]/page.tsx`
- Modify: `apps/frontend/src/app/[tenant]/dashboard/settings/page.tsx`
- Modify: `apps/frontend/src/app/[tenant]/dashboard/subscription/page.tsx`
- Modify: `apps/frontend/src/app/[tenant]/dashboard/support/page.tsx`
- Modify: `apps/frontend/src/app/[tenant]/dashboard/support/[ticketId]/page.tsx`
- Modify: `apps/frontend/src/components/SubscriptionLifecycleBanner.tsx`
- Modify: `apps/frontend/src/components/PlanLockScreen.tsx`

**Interfaces:**
- Consumes: foundation primitives and existing local form/modal helpers.
- Produces: sectioned details, labeled forms, meaningful subscription plan cards, and thread-like support views.

- [ ] **Step 1: Add the detail paths to the source migration contract**

Require semantic shared headers and disallow legacy glass/ambient classes. Allow `Card` only in the subscription plan selector and independently actionable lesson/course items.

- [ ] **Step 2: Migrate course and student detail pages section by section**

Use one page header, one optional metric strip, then flat sections separated by `border-t`. Preserve every edit, publish, upload, quiz, comment, attachment, payment, progress, and student-action handler.

- [ ] **Step 3: Migrate forms and settings**

Group fields with `<fieldset>` and `<legend>`, keep labels visible, place help beside the relevant field, and use a sticky save action only when it does not cover content. Keep current upload and validation behavior.

- [ ] **Step 4: Keep subscription plans as meaningful selectable cards**

Plans are allowed cards because each is an independently selectable product. Remove floating transforms and excessive shadows; use border and a single `موصى بها` badge for hierarchy. Preserve billing, upgrade, and limit behavior.

Make `SubscriptionLifecycleBanner` a restrained full-width status band and `PlanLockScreen` a clear blocked-state panel with one recovery action; neither should introduce a grid of mini-cards.

- [ ] **Step 5: Convert support to list and conversation patterns**

Use a bordered ticket list and a chronological conversation thread with clearly labeled author/time/status. Preserve create, reply, close, and attachment behavior.

- [ ] **Step 6: Verify and commit detail workflows**

Run: `npm run test:ui -w frontend && npm run lint -w frontend && npm run build:frontend`

```bash
git add apps/frontend/src/app/[tenant]/dashboard apps/frontend/src/components/SubscriptionLifecycleBanner.tsx apps/frontend/src/components/PlanLockScreen.tsx
git commit -m "feat(dashboard): refine tenant detail workflows"
```

---

### Task 5: Rebuild the super-admin shell and overview hierarchy

**Files:**
- Modify: `apps/frontend/src/app/admin/layout.tsx`
- Modify: `apps/frontend/src/app/admin/page.tsx`
- Modify: `apps/frontend/src/app/admin/reports/page.tsx`

**Interfaces:**
- Consumes: `RiwaqLogo`, `DashboardBrandBand`, `MetricStrip`, shared controls, existing super-admin checks.
- Produces: consistent admin navigation, cardless platform KPIs, and flat report sections.

- [ ] **Step 1: Add admin shell and overview paths to the migration contract**

Require `RiwaqLogo` and `MetricStrip`; disallow `glass-card`, decorative gradients, and floating KPI blocks.

- [ ] **Step 2: Restyle the admin shell while preserving auth behavior**

Keep current super-admin guard, logout, navigation, mobile drawer, notifications, and theme toggle. Use the same white shell and Royal Blue active state as tenant admin, with platform-specific labels.

- [ ] **Step 3: Convert platform overview and reports**

Build `MetricItem[]` from the existing platform totals, use one metric strip, then render trend/report sections and operational tables directly on the canvas. Preserve every filter and export action.

- [ ] **Step 4: Verify and commit the admin shell**

Run: `npm run test:ui -w frontend && npm run lint -w frontend && npm run build:frontend`

```bash
git add apps/frontend/src/app/admin/layout.tsx apps/frontend/src/app/admin/page.tsx apps/frontend/src/app/admin/reports/page.tsx apps/frontend/src/components/ui/DashboardMigration.test.tsx
git commit -m "feat(admin): add modern platform shell and reports"
```

---

### Task 6: Migrate super-admin operational pages and run the dashboard gate

**Files:**
- Modify: `apps/frontend/src/app/admin/tenants/page.tsx`
- Modify: `apps/frontend/src/app/admin/finance/page.tsx`
- Modify: `apps/frontend/src/app/admin/subscriptions/page.tsx`
- Modify: `apps/frontend/src/app/admin/support/page.tsx`
- Modify: `apps/frontend/src/app/admin/support/[ticketId]/page.tsx`
- Modify: `apps/frontend/src/app/admin/settings/page.tsx`
- Modify: `apps/frontend/src/app/admin/loading.tsx`

**Interfaces:**
- Consumes: shared headers, tables, controls, badges, modals, and current admin handlers.
- Produces: one coherent operations UI across tenants, finance, subscriptions, support, and settings.

- [ ] **Step 1: Extend the source contract to every admin page**

Require `PageHeader` and `DataTableShell` for list pages; disallow glass and hover-translation classes.

- [ ] **Step 2: Migrate tenants, finance, and subscriptions**

Use filter/action rows followed by keyboard-scrollable semantic tables. Use metric strips only for true page-level summaries. Preserve approve/reject/suspend/edit/payment actions and their confirmation dialogs.

- [ ] **Step 3: Migrate support and settings**

Use the same ticket list/thread and labeled form patterns as tenant administration. Preserve status, replies, security settings, and save behavior.

- [ ] **Step 4: Align loading UI with the final page geometry**

Use rectangular text/row skeletons and one metric-strip skeleton; do not render a grid of rounded statistic placeholders.

- [ ] **Step 5: Run the complete dashboard/admin gate**

Run:

```bash
npm run test:ui -w frontend
npm run lint -w frontend
npm run build:frontend
git diff --check
```

Manually inspect `/admin`, one admin table, one tenant dashboard, one tenant table, one detail page, and both mobile drawers at 375px and 1440px in light and dark modes.

- [ ] **Step 6: Commit the operational migration**

```bash
git add apps/frontend/src/app/admin apps/frontend/src/components/ui/DashboardMigration.test.tsx
git commit -m "feat(admin): modernize platform operations"
```
