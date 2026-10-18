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
- Frontend complete UI suite175/175 on the final application release, both locally and in CI.
- Production-mode HTTPS journey20/20: real Express, Secure/HttpOnly/host-only admin cookies, CSRF, Redis, owner enrollment, passkey login, exact approval, invitation acceptance and support permission denial. The generated certificate is explicitly trusted; TLS verification remains enabled in this new journey.
- Backend/frontend builds and type checks passed; targeted lint0 errors (existing API navigation warnings). Runtime dependency audit0 vulnerabilities.
- Initial broad backend run was started during implementation and saw one legacy-reset regression before its fix; focused final auth suite5 passed after the fix. Fresh immutable-commit CI subsequently passed456/456 backend tests on release1b93dfa. Do not interpret the initial run as a green full suite. Its final result was451/452 with exactly the subsequently fixed legacy-reset regression.

Commands: `npm run test:backend`, `npm run test:ui -w frontend`, `npm run typecheck:backend`, `npm run build:backend`, `npm run build:frontend`, `npm run test:admin:https`. The new HTTPS script refuses any database except `riwaq_admin_https`; apply migrations first. Existing backend tests use TEST_DATABASE_URL and destructive test resets; never use a live database.

Root-routing regressions additionally verified /admin-invite and /admin-recover stay on the platform root and receive noindex headers; both initially redirected to tenant subdomains (301) before the fix.

Final application release `1b93dfa36d2a3159f76f3b33e51815412bdc9a2b` passed all three CI jobs: [run38008931607](https://github.com/abdelrahmanDev006/riwaq-saas/actions/runs/38008931607). Backend456/456, UI175/175, administrator HTTPS20/20; production-mode existing E2E, builds, types, operational shell regressions and runtime dependency gate also passed. The legacy-role migration guard separately passed21/21 team backend tests and6/6 team DOM tests.

## Deployment and owner onboarding

Deployment completed on10 October2026 at approximately00:35 UTC (03:35 Cairo). Both immutable application images and the running backend report release `1b93dfa36d2a3159f76f3b33e51815412bdc9a2b`, build `prod-20261010-1b93dfa`. Fresh database/object-storage backup was verified with `CONSISTENCY=frozen` before cutover. Migration `20261009190000_admin_team_passkeys` applied successfully. Preflight32 pass,0 warnings,0 failures; exact image/runtime release verification passed. PostgreSQL, Redis and MinIO container identities were unchanged; all five services are healthy. Only the two public WebAuthn configuration environment keys were added.

Public HTTPS smoke checks7/7: exact healthy runtime; /admin, /admin-invite and /admin-recover return200 at the root origin with noindex headers; security status, team and audit APIs return401 to anonymous requests. Python urllib was blocked by Cloudflare user-agent policy1010; these checks used curl through public Cloudflare with normal TLS verification. No security configuration was weakened to perform the checks.

Runtime account check: one administrator, zero registered keys, zero invitations. Existing owner password/PIN and enrollment status were preserved. No real team member or synthetic production credential was created. Production rollout evidence is stored privately on the server at `/opt/riwaq-deployments/20261010-1b93dfa/`. The fresh snapshot is on that server; this task does not claim a newly copied off-site backup. Documentation commits after1b93dfa do not change the application code deployed and tested above.

Configure ADMIN_WEBAUTHN_ORIGIN=https://riwaq-academy.org and ADMIN_WEBAUTHN_RP_ID=riwaq-academy.org in backend environment. Owner signs in normally, opens /admin/security, enrolls a passkey on their own device, saves recovery codes privately and signs in again using the new passkey. Register an independent spare key before removing the first. Invite colleagues from /admin/team, choose the minimum role, deliver each private link personally and have them enroll their own device.

Physical device ceremonies (iPhone/Safari, Android and actual hardware security keys) remain a human onboarding verification. Synthetic authenticators verify cryptography and server workflows, not a physical biometric sensor. No claim of zero possible errors or load-capacity improvement is made.

### Rollback boundary

Before actual team onboarding, the previous release1dd5f51 can serve the original legacy owner against the additive database schema. After enrolling owners or activating team members, that old backend is not an authorization-compatible rollback: it ignores the new platform roles and passkey requirement. Preserve the new authorization policy in any rollback, or suspend newly activated members and prevent enrolled-account access before serving an older backend. Database schema compatibility alone does not establish authorization compatibility.

### خطوات المالك

1. سجّل الدخول بحساب الإدارة الحالي، وافتح [أمان الإدارة](https://riwaq-academy.org/admin/security).
2. سجّل مفتاح مرور من جهازك واتبع نافذة المتصفح؛ هذه الخطوة تتم بواسطة صاحب الحساب.
3. احفظ رموز الاسترداد في مكان خاص، ثم سجّل الدخول بمفتاح المرور. سجّل مفتاحًا احتياطيًا مستقلًا عند توفره.
4. افتح [فريق الإدارة](https://riwaq-academy.org/admin/team)، وأنشئ دعوة لكل زميل بصلاحيته المناسبة. سلّمه الرابط بنفسك ليضع كلمة مروره ويسجّل مفتاحه الشخصي.
