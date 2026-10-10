# Riwaq SEO and icon implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development; execute with scoped file ownership and review.

**Goal:** implement approved white-background icons and consistent Arabic/English platform/teacher search identity.
**Architecture:** reuse deterministic vector icon generator and Next.js metadata; add only the public course instructor projection, with no schema changes.
**Tech Stack:** Next.js Metadata, Express/Prisma, sharp/fontkit, node:test.
**Spec:** ../specs/2026-10-10-seo-brand-discovery-design.md

## Global constraints
Preserve passkey/team security. Use blue#2563EB wordmark on white#FFFFFF for application icons; full wordmark and maskable-safe padding. No fabricated identity/content or guaranteed indexing. Production remains on1b93dfa until verified cutover. Existing user approval covers implementation, review, GitHub updates and deployment.

### Task1: deterministic icons
Files: apps/frontend/scripts/generate-brand-assets.mjs, generated public assets, RiwaqLogo.test.tsx, brand usage docs. Root handles app/layout.tsx icon declarations.
- [ ] Add decoded pixel regression: `assert.deepEqual([...pixels.subarray(0,4)], [255,255,255,255])` for PNG icon family; assert blue foreground and maskable safe zone.
- [ ] Run `tsx --test src/components/RiwaqLogo.test.tsx`, confirm new behavior red.
- [ ] Change generator defaults to white background/blue foreground, regenerate outputs; do not generate src/app/favicon.ico, icon.png or apple-icon.png competing with metadata.
- [ ] Run decoded-image tests green, regenerate twice and verify identical hashes; inspect512px image; update docs to approved policy; scoped commit and review.

### Task2: public instructor projection
Files: backend public.controller.ts and seo-endpoints.test.ts.
- [ ] Add actual PostgreSQL regression that public course returns teacher firstName/lastName/avatarUrl and excludes private email/password data.
- [ ] Run focused backend test red.
- [ ] Select the same active tenant instructor projection as academy homepage, return teacher field; no extra private fields or draft visibility changes.
- [ ] Run focused test green, backend typecheck; scoped commit and review.

### Task3: metadata, crawling and release
Files: frontend layout.tsx, tenant/course generateMetadata, platformJsonLd.ts, middleware.ts, pricing/layout.tsx, sitemap route, PublicSeo.test.tsx.
- [ ] Test real middleware `/login` and tenant`/register`: `assert.match(response.headers.get('x-robots-tag')!, /noindex/)`; public academy stays indexable.
- [ ] Test exported metadata: absolute teacher/course titles, academy icon shared with course despite thumbnail, canonical preserved, custom metadata honored, draft noindex, Arabic/English brand names and no repeated icon declarations.
- [ ] Test root sitemap stable lastmod/real public URLs and existing tenant temporary-error behavior.
- [ ] Run tests red; implement minimal metadata/crawling corrections; run green and task review.
- [ ] Full UI/backend relevant suites, types/builds, runtime audit and immutable CI gate; final branch review.
- [ ] Build same immutable commit on server, verified consistent backup, cutover, exact images/runtime health and public HTML/icon/noindex/sitemap smoke; record deployment and user onboarding/Search Console next steps.
