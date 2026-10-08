# Isolated load harness

Run `seed.cjs` **inside the disposable backend image**, at `/app`, after migrations on an empty `riwaq_load` database. It requires `NODE_ENV=production`, `ROOT_DOMAIN=riwaq-academy.org`, blank SMTP/Resend/Sentry settings, internal `AWS_ENDPOINT` and `AWS_PUBLIC_ENDPOINT=http://minio:9000`. Image dependencies resolve from `/app/package.json`. Copy `/app/load-fixture.json` privately to the controller; never commit or print it. Seed creates exactly 400 students and two teachers across an active and an expired tenant. It does not delete existing data.

Run locally using Node 22:

```sh
LOAD_PORT=17443 LOAD_CA=/private/test-ca.pem \
LOAD_FIXTURE=/private/load-fixture.json LOAD_OUTPUT=/private/evidence \
LOAD_STOP_FILE=/private/watchdog-stop LOAD_MODE=smoke node scripts/load/run.cjs
```

Omit `LOAD_MODE=smoke` for the complete bounded run. Each invocation repeats ten password logins; use a clean disposable rate-limit store between distinct invocations if the preceding smoke exhausted the login budget, and record the reset. Never reset limits during the protected login burst. Keep the external production health watchdog active throughout.

All HTTPS connections target only `127.0.0.1:17443`, use the test CA and TLS server name `riwaq-academy.org`. API Host is `api.riwaq-academy.org`; tenant SSR Host is `load-one.riwaq-academy.org`; storage uses `minio:9000`. Signed URL path/query are forwarded intact over this transport. No redirect is followed.

Stages: 25/50/100/200/400 VU for 30 seconds each; 50 VU soak for 120 seconds; 400 VU spike for 10 seconds; 25 VU recovery for 30 seconds; 50 VU storage for 10 seconds; twenty protected invalid login attempts. Each student gets at most one progress update per stage, and at most one quiz submission per entire invocation. Every request includes a one-second think delay, including CSRF setup, storage signing and progress verification. Setup CSRF and verification requests are included in achieved request rate. Offered iteration rate is separately labeled; route reports include offered request RPS, achieved response RPS, failure counts and error rates. Whole and range storage alternate 2 MiB and 256 KiB. Objects contain synthetic bytes and are **not playable video**.

A smoke contract failure blocks load except the separately reported known tenant SSR failure. Requests and all failure status codes remain in timestamped JSON evidence, without response bodies, credentials, cookies or signed URLs. Percentiles use exact nearest-rank sorted samples. Reports contain generator event-loop lag, requested stage duration and actual drained duration. Requests have an absolute five-second deadline and four-MiB body cap; keepalive sockets cap at 450. Stop-file or signals prevent new requests; outstanding requests drain within their deadlines plus the one-second think delay. Required phase completion is explicit; stopped or skipped required phases produce an incomplete verdict and nonzero exit. Ordinary workload failures mark phases failed while retaining all requests and continuing the bounded measurement.

The workload uses 400 private JWT session fixtures; it is not 400 simultaneous password logins. Ten real teacher/student password logins are reported separately. VU counts do not represent students concurrently watching video. Results are from a resource-limited isolated clone and cannot establish production capacity.

## Dedicated public SSR probe

After the main run, run `node scripts/load/public.cjs` with the same `LOAD_CA`, `LOAD_PORT`, `LOAD_OUTPUT` and `LOAD_STOP_FILE` settings. It performs anonymous tenant SSR at 10 VU for 30 seconds, followed by one public tenant API request to characterize the existing public limiter state. It does not log in, use fixture sessions or reset any limiter. Run it while the same watchdog remains active. Every request uses the isolated localhost TLS transport, five-second deadline, four-MiB response cap and one-second think delay. Timestamped `public-results-*.json` retains all failed statuses/timeouts and declares failed or incomplete outcomes with nonzero exit. Responses are counted but not saved.

## Resume remaining phases after interrupted measurements

`LOAD_MODE=tail node scripts/load/run.cjs` validates health, an existing JWT student session and CSRF, then runs soak 50, spike 400, recovery 25, storage 50 and protected login security phases. It performs zero real password login smoke attempts and skips all quiz submissions because the same fixture may already have attempted them. `quizWriteSkippedInResume=true` labels this explicitly. It preserves one progress write per student per resumed stage and does not reset limits. Keep the original incomplete run and the tail results together; a tail cannot retrospectively make failed earlier requests successful. CSRF response failures are recorded and missing response tokens are omitted from headers; protected writes still receive normal server rejection without fabricated CSRF credentials.
