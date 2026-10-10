# Administrator team and passkey implementation — 10 October 2026

## Implemented

Independent OWNER, ACADEMY, FINANCE and SUPPORT accounts. The server reads the platform role from the database on every authenticated request, and denies alternate tenant administration routes to enrolled platform owners and restricted members. Owner-only invitations create inactive accounts and activate them only after a personal password and cryptographically verified passkey. Last-owner protection and membership mutations use database locks.

WebAuthn is handled by SimpleWebAuthn server14.0.3/browser13.2.3. Exact configured origin/RP ID, required user verification, one-use five-minute purpose/user/session-version-bound challenges, signature/counter validation. New account login requires its personal key. PIN and email OTP cannot reopen an enrolled account, including old pending challenges.

Password plus one high-entropy recovery code authorizes replacement key registration only; it does not issue a session. Enrollment/recovery/key deletion/password changes invalidate old sessions and pending capabilities. Manual recovery-code rotation also invalidates sessions and challenges, preventing a code exchanged just before rotation from surviving cancellation. New codes remain visible until the user acknowledges saving them.

Sensitive route definitions carry their own approval middleware; changing URL case or adding a slash cannot bypass confirmation. Approval is one-use, lasts two minutes and binds user/session version/method/path. Dedicated personal password route requires current password and passkey confirmation. Legacy password endpoints reject enrolled administrators. Public email password reset preserves passkey requirements and invalidates admin sessions and pending enrollment/recovery requests.

Invitation URLs use a browser fragment that is removed after capture. Invitation API operations send tokens in JSON bodies, so proxy request URLs do not expose them. Audit logs omit passwords, passkey responses, recovery codes and invitation secrets. Owners view recent audit entries. Members can inspect refresh sessions, stop their renewal, or terminate all sessions immediately; individual refresh revocation does not invalidate an already issued access token until expiry.

Arabic security/team/invitation/recovery UI, server-validated role context, scoped navigation and academy actions. First existing-owner enrollment requires its current assured login and password. Existing owners keep their old factor until completing enrollment, preventing automatic lockout. No real colleague account has been created by this implementation. Legacy owners cannot be assigned an explicit platform role until they enroll a passkey; this prevents the role update from removing their initial-enrollment eligibility. Two backend regressions and a UI regression verify this migration guard.

## Verification evidence

- Disposable PostgreSQL: passkey cryptography/lifecycle10, team policy/invitations21, auth lifecycle5, all passed in focused runs.
- Frontend complete UI suite172/172 after integration; final invitation body change tested separately9/9 then complete suite rerun.
- Production-mode HTTPS journey20/20: real Express, Secure/HttpOnly/host-only admin cookies, CSRF, Redis, owner enrollment, passkey login, exact approval, invitation acceptance and support permission denial. The generated certificate is explicitly trusted; TLS verification remains enabled in this new journey.
- Backend/frontend builds and type checks passed; targeted lint0 errors (existing API navigation warnings). Runtime dependency audit0 vulnerabilities.
- Initial broad backend run was started during implementation and saw one legacy-reset regression before its fix; focused final auth suite5 passed after the fix. Fresh immutable-commit CI is the final broad gate. Do not interpret the initial run as a green full suite. Its final result was451/452 with exactly the subsequently fixed legacy-reset regression.

Commands: `npm run test:backend`, `npm run test:ui -w frontend`, `npm run typecheck:backend`, `npm run build:backend`, `npm run build:frontend`, `npm run test:admin:https`. The new HTTPS script refuses any database except `riwaq_admin_https`; apply migrations first. Existing backend tests use TEST_DATABASE_URL and destructive test resets; never use a live database.

Root-routing regressions additionally verified /admin-invite and /admin-recover stay on the platform root and receive noindex headers; both initially redirected to tenant subdomains (301) before the fix.

The prior immutable release181b7ad passed all three CI jobs (run38007146193). The subsequent legacy-role migration guard passed21/21 team backend tests and6/6 team DOM tests; final commit CI remains required before deployment.

## Deployment and owner onboarding

Deployment status: pending immutable build, fresh consistent database/storage backup, additive migration and runtime smoke gates. Production was last checked healthy at release1dd5f51. This report will be updated with actual deployment evidence.

Configure ADMIN_WEBAUTHN_ORIGIN=https://riwaq-academy.org and ADMIN_WEBAUTHN_RP_ID=riwaq-academy.org in backend environment. Owner signs in normally, opens /admin/security, enrolls a passkey on their own device, saves recovery codes privately and signs in again using the new passkey. Register an independent spare key before removing the first. Invite colleagues from /admin/team, choose the minimum role, deliver each private link personally and have them enroll their own device.

Physical device ceremonies (iPhone/Safari, Android and actual hardware security keys) remain a human onboarding verification. Synthetic authenticators verify cryptography and server workflows, not a physical biometric sensor. No claim of zero possible errors or load-capacity improvement is made.

### Rollback boundary

Before actual team onboarding, the previous release1dd5f51 can serve the original legacy owner against the additive database schema. After enrolling owners or activating team members, that old backend is not an authorization-compatible rollback: it ignores the new platform roles and passkey requirement. Preserve the new authorization policy in any rollback, or suspend newly activated members and prevent enrolled-account access before serving an older backend. Database schema compatibility alone does not establish authorization compatibility.
