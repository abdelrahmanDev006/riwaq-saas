# Owner review of public operational policies

Policy version: `2026-10-08.1`. Effective description date: 2026-10-08. Source: `apps/frontend/src/components/policies/PolicyPage.tsx`. Public routes: `/terms`, `/privacy`, `/refund`, available on the root domain and each academy subdomain. These Arabic pages describe current application behavior and visibly identify the need for owner review. They are operational drafts, not legal certification or a statement of which jurisdiction applies.

## Supply and review before treating the pages as final legal terms

- [ ] Supply the operator's actual legal identity, relevant business particulars and service/contact address. None has been invented in the draft.
- [ ] Confirm a maintained public contact channel for non-account users and data inquiries. The draft identifies only existing in-account student academy support and teacher platform support tickets; it promises no support hours or response deadline.
- [ ] Have qualified owner-appointed counsel determine applicable legal particulars and any required disclosures, user rights, complaint routes and enforceable terms. The draft asserts no jurisdiction, legal compliance, certification, liability limitation or fixed statutory refund period.
- [ ] Confirm the operational allocation of responsibility between academy teachers and platform operator, including course content, student transfers, refund decisions and separate return of funds. Manual approval records the decision and revokes the refunded entitlement; it does not transfer money.
- [ ] Establish actual data retention/deletion practices (including receipts, support attachments, logs and backups), verify them against deployed configuration, and describe them when supplied. The draft promises neither a retention period nor automatic deletion.
- [ ] Verify actual deployment vendors, storage location/access, email delivery, optional Sentry/error reporting, Google sign-in and embedded YouTube configuration; supply any legally required provider/transfer details. Do not convert optional configuration into an assertion that a provider is enabled.
- [ ] Confirm that public teacher aggregates and ratings remain sourced from actual public API data; obtain evidence and permission before publishing any attributed testimonial. Fabricated default testimonials and platform totals were removed.
- [ ] Confirm trial configuration: seven days of ULTRA entitlements, up to 20 courses and 1000 students, exact feature deadline; new registrations/purchases close at billing deadline and teacher edits freeze after existing three-day grace. Existing purchased content remains subject to purchase, suspension, tenant and deletion guards.
- [ ] Confirm current Paymob unavailability before publication and update copy only after an independently verified gateway enablement. Do not advertise active card payments based solely on tenant settings or promise a launch date.
- [ ] Version and date any approved content changes; preserve the reviewed text and approval record. Current links provide access to policies; signup behavior does not persist policy acceptance and no consent checkbox has been added. If an acceptance record is required, define persistent data and backend/UI tests first.

## Editorial cautions

The watermark and browser controls reduce misuse but cannot guarantee universal recording prevention. No licensed DRM, universal OBS detection/blocking, full database encryption, uptime percentage, guaranteed refunds, loss-free retention or continuous support claims are included. Hero dashboard/payment values are visibly labelled illustrative and represent no real academy or bank confirmation.

This checklist does not complete owner review, select a jurisdiction, enable a gateway, validate deployed infrastructure or authorize deployment. Production readiness must retain those outstanding items separately from code verification.
