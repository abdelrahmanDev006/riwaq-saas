# Task 6 public surfaces worker report

Scope: frontend marketing/protection/payment copy, root and tenant policy navigation, factual Arabic versioned terms/privacy/refund, owner editorial checklist. Controller owns final integration/backend/build/browser/DR/remediation gates. No backend changes or service/DB operations in this task.

Read task brief, plan Global Constraints, implementer prompt, frontend AGENTS, bundled Next 16.3.8 layouts/pages, navigation and multi-tenant docs. Applying TDD and verification-before-completion skills. Approved plan supplies design; existing UI primitives/brand retained.

## Incremental evidence

RED regressions added: rendered social proof, teacher zero-review fallback/stale rating, watermark/capture claims, manual transfer copy, root page unsupported CTA, footer/signup policy navigation, actual player blur/PrintScreen DOM behavior, root routing and tenant route rendering. RED run pending.

RED: `cd apps/frontend && ../../node_modules/.bin/tsx --test src/components/marketing/PublicClaims.test.tsx src/components/marketing/PolicyRoutes.test.tsx`, exit 1, 17 tests / 0 pass / 17 fail. Exact output: task-6-red.log. All failures are expected assertions: unsupported published text, fabricated no-review 5.0, absent navigation/pages and root middleware redirects (301 versus 200). The existing reviewed-teacher case also exposes unsupported sales copy. Player actual blur event reproduces false external-program/recording detection message. No import/setup failures.

Implementation underway: omit unverified default testimonials/counts, retain existing API teacher aggregates, describe trial limits and manual review accurately, replace DRM/encryption/universal prevention claims with implemented watermark/access controls and browser limitations, explain actual player events.

Further RED: trial/auth copy test run exit 1, 3/3 failing (task-6-trial-red.log). Self-review corrected the homepage test to inspect its actually rendered trial CTA rather than the deliberately omitted FREE pricing card; reran before CTA fix. Extended DOM regressions against real subscription page, with only HTTP boundary substituted, exposed missing live-trial/ordinary-FREE entitlement display. `task-6-entitlements-red.log`: exit 1, 5 tests, 2 pass/3 fail; failures are missing ULTRA/deadline on homepage CTA and missing effective limits on trial/ordinary-FREE overview. Ordinary FREE ACTIVE retains1/50 and billing label remains FREE; new overview consumes existing response isTrialActive/effectivePlan/planLimits.

Self-review expanded behavior coverage to the actual emitted homepage structured FAQ, actual SSR tenant storefront, teacher settings DOM, course builder/preview DOM and both checkout DOMs. `task-6-editorial-red.log`: exit 1,5 tests,2 pass/3 fail; failed claims in structured FAQ, unsupported live gateway/commercial approval copy and hosted video encryption claim. Tenant navigation/manual FAQ and disabled-gateway checkout assertions already pass after earlier fixes. Added controller-requested quiz copy regression: `task-6-quiz-copy-red.log`, exit1,1 failing; auto-grading was falsely universal. Corrected copy to automatic choice grading and manual essay review, including tenant storefront and structured FAQ.

GREEN run pending after self-review. First covering run had43/44 pass due to overly literal review wording; production wording made explicit as “بعد مراجعة المعلم للإيصال واعتماده”. Frontend typecheck exit0 (task-6-typecheck.log). First changed-file ESLint exit0,0 errors14 existing warnings (task-6-lint.log); warnings are existing unused imports and internal window.location navigation outside this copy task.

## Implemented

- Removed unsupported DRM, encrypted-video/database, universal capture/OBS blocking, instant transfer, 99.9% uptime and24/7 support claims on scoped surfaces. Browser events are described as focus loss/shortcut use; behavior remains the existing pause/shield controls.
- Default invented testimonials render nothing. Default platform academy/student/rating totals are omitted; replacement values describe actual trial resource limits, not usage totals. Teacher cards use the existing public API aggregates and show no score or star for zero reviews, including stale avgRating; avgRating type now matches nullable backend projection. Hero dashboard/payment samples are visibly labelled illustrative and payment sample is an unreviewed receipt, not a confirmed payout.
- Manual workflow consistently says student transfer → receipt upload → teacher/staff review → activation, and Paymob is presently unavailable. Course/lesson checkout and teacher gateway settings use factual copy without invented launch/commercial approval status. Choice auto-grading is distinguished from manual essay review.
- Arabic operational terms/privacy/refund share version2026-10-08.1/effective date2026-10-08, existing PageHeader/Card/RiwaqLogo and named policy navigation. Six real root+tenant pages reuse one content source; middleware reserves root paths and tenant rewrites resolve real pages. Links are in root marketing footer, all AuthShell flows, tenant footer and course/lesson payment surfaces. Signup authentication and field/error behavior are untouched; no acceptance checkbox/storage implied.
- Policies explain7-dayULTRA20-course/1000-student trial and exact feature deadline; new registrations/purchases close at billing deadline; teacher edit freeze after3-day grace; existing purchased content under existing guards; manual course/lesson refund review and distinct money transfer. Privacy describes actual account/payment/learning/support data, watermark disclosure, browser sessions and conditional vendors, with no fabricated compliance/retention/legal identity/address/jurisdiction/liability claims.
- Trial marketing updated to actual resource limits. Teacher subscription overview displays existing API effectivePlan/isTrialActive/planLimits without changing billing plan; ordinary FREE ACTIVE remains1course/50students.
- Owner checklist identifies legal identity/contact, counsel review, deployed vendors/configuration, retention/deletion/backups, manual refund responsibilities, optional verified testimonials, gateway enablement and version approval requirements. Public pages visibly mark their operational nature and pending owner legal review.

## Final focused verification

- GREEN command: `cd apps/frontend && ../../node_modules/.bin/tsx --test src/components/marketing/{PublicClaims,PolicyRoutes,TrialCopy,EditorialSurfaces}.test.tsx src/components/{AuthShell,AuthAccessibility,CourseCurriculum}.test.tsx src/components/ui/{PublicMigration,TenantMigration}.test.tsx`.
- Exit0:44tests,44pass,0fail,0skipped; output pristine.28new rendered/DOM/routing regressions plus16existing covering tests. Exact output `task-6-green.log`.
- Typecheck: `cd apps/frontend && ../../node_modules/.bin/tsc --noEmit --incremental false`, exit0, no diagnostics (`task-6-typecheck.log`).
- Changed-path ESLint over all touched/new TS/TSX files, exit0,0errors18warnings (`task-6-lint.log`). Warnings are existing unused imports/internal window.location usage in large existing pages; no warnings in new policy/test modules. No broad refactoring to remove unrelated warnings.
- `git diff --check`, exit0. Self-review read full public-source diff, policy content/routes, test assertions and owner notes; no auth/authorization/financial decision/server behavior changed. Remaining admin-only “التشفير السيادي” wording notified to controller as outside this public worker scope. Design-system4.9 is an illustrative fixture outside public social proof.

## Worker remediation mapping

| Finding | Change | Evidence / remaining action |
| --- | --- | --- |
| Unsupported content protection | Watermark/access wording, actual browser events, builder/structured FAQ corrections | PublicClaims + EditorialSurfaces DOM/SSR |
| Invented social proof/no-review5.0 | Omit testimonials/unsupported totals, actual aggregate/no-rating rendering | PublicClaims SSR |
| Instant payments/active cards | Manual receipt/review wording, unavailable gateway notice | PublicClaims + EditorialSurfaces checkout/settings |
| Incorrect trial advertising |7-dayULTRA20/1000 public trial, actual effective limits on teacher overview | TrialCopy SSR/DOM, ordinaryFREE1/50 case |
| Missing/inoperable policies | Six root+tenant pages, root allowlist and links | PolicyRoutes actual middleware/rendering + signup/footer/checkout/tenant SSR |
| Missing legal particulars | Clearly identified operational drafts and owner checklist | Owner legal/editorial review remains external |

## Concerns and handoff

Owner legal particulars/review, actual deployment provider/retention settings, gateway enablement, infrastructure verification and deployment remain pending external actions; no certification or production-readiness claim is made. Controller owns full backend/UI/build/type/lint/audit/HTTPS API E2E/shell/DR/browser/whole-branch-review and final remediation matrix. Worker did not run backend/DB/server/Docker/live financial operations, purchase credits, switch models, push, merge or deploy. Historical audit preserved.

Report/logs persist in ignored `.superpowers/sdd/2026-10-07-production-hardening`; source and editorial checklist commit only Task6 paths.

## Changed paths

- `apps/frontend/src/app/[tenant]/dashboard/courses/[courseId]/page.tsx`
- `apps/frontend/src/app/[tenant]/dashboard/settings/page.tsx`
- `apps/frontend/src/app/[tenant]/dashboard/subscription/page.tsx`
- `apps/frontend/src/app/[tenant]/page.tsx`
- `apps/frontend/src/app/page.tsx`
- `apps/frontend/src/app/pricing/page.tsx`
- `apps/frontend/src/components/AuthShell.tsx`
- `apps/frontend/src/components/EnrollmentCheckout.tsx`
- `apps/frontend/src/components/LessonCheckoutModal.tsx`
- `apps/frontend/src/components/SecureVideoPlayer.tsx`
- `apps/frontend/src/components/marketing/FeatureRows.tsx`
- `apps/frontend/src/components/marketing/HowItWorks.tsx`
- `apps/frontend/src/components/marketing/MarketingFaq.tsx`
- `apps/frontend/src/components/marketing/MarketingFooter.tsx`
- `apps/frontend/src/components/marketing/MarketingHero.tsx`
- `apps/frontend/src/components/marketing/TeacherProof.tsx`
- `apps/frontend/src/components/marketing/Testimonials.tsx`
- `apps/frontend/src/components/marketing/TrustStrip.tsx`
- `apps/frontend/src/lib/platformJsonLd.ts`
- `apps/frontend/src/middleware.ts`
- `apps/frontend/src/app/[tenant]/privacy/page.tsx`
- `apps/frontend/src/app/[tenant]/refund/page.tsx`
- `apps/frontend/src/app/[tenant]/terms/page.tsx`
- `apps/frontend/src/app/privacy/page.tsx`
- `apps/frontend/src/app/refund/page.tsx`
- `apps/frontend/src/app/terms/page.tsx`
- `apps/frontend/src/components/marketing/EditorialSurfaces.test.tsx`
- `apps/frontend/src/components/marketing/PolicyRoutes.test.tsx`
- `apps/frontend/src/components/marketing/PublicClaims.test.tsx`
- `apps/frontend/src/components/marketing/TrialCopy.test.tsx`
- `apps/frontend/src/components/policies/PolicyLinks.tsx`
- `apps/frontend/src/components/policies/PolicyPage.tsx`
- `docs/policies/owner-editorial-checklist.md`

## Commit

`36f85ce fix(public): publish factual marketing and versioned operational policies` —33source/editorial paths committed. Working tree clean immediately after commit; report and logs remain persisted in the ignored task workspace.
