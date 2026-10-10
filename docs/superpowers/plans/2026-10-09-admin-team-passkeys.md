# Admin Team and Passkeys Implementation Plan

**Goal:** Deliver the approved team administration design without locking out the current owner.
**Architecture:** Add database-backed team roles and WebAuthn credentials/capabilities; reuse assured admin sessions and apply explicit server authorization.
**Tech Stack:** Express, Prisma/PostgreSQL, Next.js 16, SimpleWebAuthn.
**Spec:** ../specs/2026-10-09-admin-team-passkeys-design.md

## Constraints
Human enrollment is mandatory. Tests use a new disposable DB. No production account or email changes. Invitations delivered by owner. Legacy owners transition when they enroll a passkey.

## Tasks (execute inline with TDD)
- [x] Authority boundary: test role route matrix and alternate privilege paths; add admin policy and schema migration.
- [x] Capabilities: test one-use expiry/sessionVersion binding, implement invitations and challenge store.
- [x] WebAuthn: cryptographic registration/authentication, recovery and action approvals; no PIN bypass after enrollment.
- [x] Team lifecycle: invitation acceptance, role updates, last-owner protection and revocation under locks.
- [x] UI: team, security, invitation, passkey login and explicit sensitive action confirmation.
- [x] Verification: focused tests then full relevant suites, builds, HTTPS security, migration/rollout evidence and deployment.

For each task write a failing real behavior test, run and confirm its failure, implement, run green and review the security boundary before moving on. Review all changed routes and database transaction races. Track actual commands and results in audit report.
