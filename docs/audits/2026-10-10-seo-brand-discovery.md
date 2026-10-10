# Riwaq SEO and white-icon rollout — 10 October 2026

## Approved and implemented
Complete original outlined Royal Blue wordmark on opaque white for favicon, Apple touch, PWA, maskable and logo images. Original vector geometry and diacritics preserved, Android safe-circle verified. Competing App Router automatic icons removed; manual head icon declarations removed; one explicit metadata family remains. Static service-worker cache version updated to refresh prior installed blue tiles. A stable icon-family revision query is used in manifest/metadata/logo URLs because the public CDN/browser icon response caches for14400 seconds; this makes the new family independently fetchable while keeping public asset paths stable. No AI redraw of the established wordmark.

Concise platform title identifies رواق and Riwaq Academy; consistent WebSite/Organization name and existing alternative spellings. Factual description replaces absolute protection claims. Metadata keyword stuffing removed; no artificial English-language page/hreflang is declared. Existing visible English brand copy remains.

Login/signup/recovery/payment-result/private pages receive noindex while remaining crawlable. Public academy/course/policy pages remain indexable. Academy/course titles are absolute, respect custom values and avoid root branding repetition. Every course uses its academy teacher avatar as its icon, while its course thumbnail remains sharing artwork. Unknown image dimensions are no longer asserted. Public instructor projection contains only firstName/lastName/avatarUrl and excludes suspended/deleted staff; draft access boundaries are unchanged.

Course-instance instructor is the actual eligible teacher; invented45-minute-per-lesson workload removed. Missing-staff academies omit teacher-specific metadata/JSON-LD/hero wording. Unsupported certified/verified teacher badge removed. Academy settings search preview matches default public metadata. Root/pricing/policy canonicals identify their actual pages. Root sitemap includes public policies, uses maintained content dates; teacher sitemap uses actual DB modification dates and retains503 temporary error behavior.

## Evidence
Baseline UI175/175. Decoded icon tests8/8 with full-shape/safe-circle checks; two generator reruns identical across14 outputs,512px visually inspected. Disposable PostgreSQL SEO endpoints5/5 and backend types/build passed. New SEO behavior tests23/23 after red→green, including no-teacher DOM/attributes and actual Course JSON-LD. Full UI201/201, frontend build/types passed before final badge removal; scoped23 green after removal. Real Next SSR integration1/1 verifies exact head titles/one icon family, metadata/page request deduplication, signed IP/cookie isolation, and API-outage rendering. Immutable final CI remains the release gate; final outcome and runtime evidence will be appended after deployment.

## Release
Pending final immutable CI, source/image staging, consistent snapshot and production smoke verification. Current production remains the prior admin-security release1b93dfa until cutover. This SEO change needs no database migration and never changes owner/staff credentials or passkey requirements.

## Google follow-up
Google recrawl/indexing and ranking are external processes, not guaranteed by metadata. No Search Console account, DNS ownership or Business Profile changes were performed. Owner can verify a Domain property `riwaq-academy.org` (covers teacher subdomains), submit root and each academy sitemap, then request indexing for relevant public home/course URLs. Existing installed app icons can also depend on browser/OS update behavior even after fresh assets are served.

Primary guidance: [favicon](https://developers.google.com/search/docs/appearance/favicon-in-search), [site name](https://developers.google.com/search/docs/appearance/site-names), [noindex](https://developers.google.com/search/docs/crawling-indexing/block-indexing), [sitemap](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap), [Domain property](https://support.google.com/webmasters/answer/34592?hl=en).
