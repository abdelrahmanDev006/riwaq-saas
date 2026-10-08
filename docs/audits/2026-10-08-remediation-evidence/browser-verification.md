# Browser acceptance — 2026-10-08

Source: `6ae22ff`. CUA in-app browser; disposable local `riwaq_test` database. Frontend on127.0.0.1:3000, fixture backend on127.0.0.1:4000. All screenshot account names are synthetic. Email, payment and media providers were not exercised.

| Journey | Observed result |
|---|---|
| Root login | Associated labels; email/current-password autocomplete. Tab from email focused auth-password. |
| Root registration | All seven fields had labels and appropriate autocomplete. No account submitted or agreement accepted. |
| Narrow login/registration | Override390×844; actual DOM clientWidth317 and scrollWidth317. No horizontal overflow. Override reset afterward. |
| Teacher trial | Dashboard20 courses/1000 students with FREE billing; course builder displayed ULTRA analytics, YouTube and quiz controls. No hydration error observed. |
| Student refund request | Approved owned receipt eligible; request became pending; duplicate request button disabled. |
| Subscription expiry | Only fixture subscription expired by four days. Student still opened course, lesson and quiz, and submitted a synthetic attempt. Teacher dashboard redirected to renewal; content menus closed. |
| Frozen money resolution | Teacher approved synthetic refund with explicit separate manual transfer wording; previewed and approved a previous pending receipt, then saw an empty pending list. |
| Student after refund | REFUNDED with separate transfer wording; receipt lesson-entry link disappeared. Course purchase closed. Direct quiz and interactions returned403; quiz displayed subscription-required message. Public lesson metadata remained visible. |
| Policies | Root and tenant refund/terms/privacy all visually verified, version2026-10-08.1 and operational draft notice. |

Screenshot: `refund-browser.jpg`. Fixture lesson has no uploaded video: this is no proof of actual playback or streaming performance. Console warnings concerned LCP wordmark loading and smooth scrolling; expected quiz/interaction403 errors occurred only after the deliberate refund access test. No success-path hydration error was observed. Next development server also reported its middleware convention deprecation.

Residual editorial wording is disclosed in the remediation report: absolute preservation and instant activation on subscription renewal; uninterrupted weak-network playback and prompt support on tenant marketing. These are not verified guarantees.

No real financial transaction, outbound message, password change, agreement signing or production data write occurred. Test servers and browser tab were stopped after verification.
