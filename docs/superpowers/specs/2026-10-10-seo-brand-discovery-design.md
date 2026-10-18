# Riwaq search identity and teacher discovery

Approved in chat: improve platform/teacher SEO, use the complete blue Riwaq wordmark on a white background for search and installed-app icons, improve Arabic/English discovery. Existing feature flows are retained. This approval overrides the earlier blue-background icon rule.

## Scope
Deterministically regenerate the existing vector wordmark icon family (no AI redraw or hand edits). White opaque backgrounds; blue intact wordmark; Android maskable safe zone. One metadata icon declaration per page: remove manual head and competing App Router icon outputs, keep stable public paths.

Platform public identity: concise Arabic title with Riwaq Academy, factual description, consistent WebSite/Organization names and real Arabic/English alternative brand names. No keyword stuffing or invented reviews, qualifications, contact data, subjects or rankings. Keep visible bilingual brand copy. Unique pricing metadata. noindex for login/register/password recovery, admin and private tenant pages; public home, academy, course and policy pages stay indexable. Do not block noindexed URLs from crawling.

Teacher/course metadata: absolute page titles prevent root template duplication, explicit academy canonical, teacher avatar used consistently for academy and course icons, course thumbnail remains sharing artwork. Existing custom title/description values respected. Public course API exposes only the same public teacher name/avatar already shown by academy homepage. Draft courses remain noindex. Structured data reflects the actual academy and instructor.

Sitemaps: root public pages only, tenant published courses only, real modification times rather than generation timestamps. Validate public routes before including them. Preserve temporary API error503 behavior. No new DB migration or staff-account changes.

## Acceptance
Real metadata/middleware and decoded-image tests, public API projection regression, existing UI/backend gates, builds/types and immutable release checks. Publish via fresh consistent backup and rollback-compatible previous admin-security release. Verify live HTML/icon/manifest/sitemap output after rollout. Google indexing, rankings, third-party Business Profile and Search Console ownership remain external; never promise search placement or create fake evidence.
