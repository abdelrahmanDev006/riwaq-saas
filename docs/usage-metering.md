# Academy usage metering (11 October 2026)

This feature measures consumption before any storage quota or pricing decision. It adds no charges, commissions, automatic deletion or hard caps.

## Metrics and truthfulness

Storage is the sum of `Size` returned by S3 `ListObjectsV2` for `tenants/<tenantId>/`, including archived course objects and orphan uploads. It is current object payload size, not total device use: non-current versions, incomplete multipart upload parts, replication overhead and filesystem overhead are excluded. A paginated scan is not an atomic snapshot; concurrent writes may change its result. A successful empty listing is zero. Failed, malformed, timed-out or page-limited scans are incomplete. Last successful bytes/count/timestamp remain available; the latest attempt timestamp, completeness and safe error code explain freshness. A first failure yields unavailable, never zero.

Downloads are observed successful `GetObject` response body bytes, including HTTP 206 ranges. They exclude response headers, CDN cache hits and other traffic. Missing history and provider event loss cannot be recovered from signed URL issuance or predicted viewing. These values are **observed only**, never complete network egress. Unknown/missing byte counts are counted separately; an all-unknown month displays unavailable. Decimal byte strings preserve BigInt precision. Aggregation uses event time in UTC; first/last received timestamps show delivery, not guaranteed coverage.

The supported provider is MinIO `RELEASE.2025-09-07T16-13-09Z`. Its [audit implementation](https://github.com/minio/minio/blob/RELEASE.2025-09-07T16-13-09Z/internal/logger/audit.go) sets OutputBytes from the response recorder, with -1 for unknown. The [response recorder](https://github.com/minio/minio/blob/RELEASE.2025-09-07T16-13-09Z/internal/http/response-recorder.go) counts bytes actually written. The pinned [go.mod](https://github.com/minio/minio/blob/RELEASE.2025-09-07T16-13-09Z/go.mod) uses madmin-go/v3.0.109; its [audit schema](https://github.com/minio/madmin-go/blob/v3.0.109/logger/audit/entry.go) serializes OutputBytes as **`api.tx`**, separately from `api.txHeaders`. Changes to provider versions need a fresh schema review.

## Backend and access

- `GET /api/v1/admin/usage?month=YYYY-MM&cursor=<last-tenant-id>`: OWNER/FINANCE only, existing live role/session assurance middleware, no-store response. At most 50 academies per page; academy users, SUPPORT and ACADEMY cannot inspect it. There is no inventory mutation endpoint. `/admin/usage` displays source limitations, actual decimal bytes, timestamps and unknown/incomplete states.
- `POST /api/v1/usage/minio-audit`: independent provider authentication before a 64KiB, uncompressed, application/json singleton parser. Returns 204 for accepted, duplicate or irrelevant events. After valid provider authentication, malformed, unsupported or oversized deliveries are also acknowledged204 only after persisting a safe coverage-gap counter. Bad authentication returns403; disabled provider or transient database failure returns503 for retry. The 64KiB body bound is retained. The exact path is CSRF-exempt because it requires provider authentication. Authentication/JSON/provider failure responses are generic; raw audit data does not reach application error logging/Sentry.
- A SHA256 identifier combines provider deployment ID and request ID. Unique event insertion and monthly increments share one DB transaction, protecting retries/concurrency. Only tenant ID, hashed ID, month, actual/unknown byte count and timestamps persist. No raw object key, signed URL, token, access key, IP, student identity or audit body is stored. Unknown tenant IDs are ignored.
- Inventory is explicitly enabled by `USAGE_INVENTORY_ENABLED=true`. Every 15 minutes the existing cron lock runs at most 25 oldest/unscanned academies sequentially. Per-tenant PostgreSQL try-advisory locks prevent overlapping scans. Each scan is capped at 100 pages of 1,000 objects, 30 seconds overall; each listing await is actively aborted at the smaller of five seconds and the remaining deadline, leaving five seconds of the35-second DB transaction for persistence. A single tenant transaction failure is safely logged and the bounded batch continues. Hitting bounds reports incomplete; this scan ceiling is not a storage quota. DB outages return a safe job failure log. Large academies needing higher scan bounds need an explicit future inventory continuation design.

## Deployment contract (controller executes)

Apply migration `20261011200000_tenant_usage_metering` and build the generated Prisma client before enabling jobs/provider delivery. The schema has `TenantStorageUsage`, `TenantDownloadUsageEvent` and `TenantMonthlyDownloadUsage`; migration `20261011210000_minio_audit_health` adds global `MinioAuditHealth` gap telemetry. No backfilled estimates exist. Retain event deduplication rows; deleting them while replay remains possible would allow double counting.

Backend environment:

```text
USAGE_INVENTORY_ENABLED=true
MINIO_AUDIT_TOKEN=<generated random secret of at least 32 characters>
MINIO_AUDIT_DEPLOYMENT_ID=<actual existing MinIO deployment ID>
```

Use the existing AWS endpoint, bucket and credentials for listing. Required provider permission is `s3:ListBucket` for the tenant prefix in the configured bucket. Do not expose or log credential values.

MinIO single audit destination environment, with a dedicated persistent private volume at `/audit-queue`:

```text
MINIO_AUDIT_WEBHOOK_ENABLE=on
MINIO_AUDIT_WEBHOOK_ENDPOINT=<private backend or verified HTTPS endpoint>/api/v1/usage/minio-audit
MINIO_AUDIT_WEBHOOK_AUTH_TOKEN=Bearer <same generated backend secret>
MINIO_AUDIT_WEBHOOK_BATCH_SIZE=1
MINIO_AUDIT_WEBHOOK_QUEUE_DIR=/audit-queue
MINIO_AUDIT_WEBHOOK_QUEUE_SIZE=10000
MINIO_AUDIT_WEBHOOK_MAX_RETRY=0
MINIO_AUDIT_WEBHOOK_RETRY_INTERVAL=3s
MINIO_AUDIT_WEBHOOK_HTTP_TIMEOUT=5s
```

The [pinned configuration source](https://github.com/minio/minio/blob/RELEASE.2025-09-07T16-13-09Z/internal/logger/config.go) defines these environment keys. The [HTTP target](https://github.com/minio/minio/blob/RELEASE.2025-09-07T16-13-09Z/internal/logger/target/http/http.go) sends `auth_token` verbatim as Authorization; batch size 1 emits one JSON object with application/json and a trailing newline. Zero max retry retries indefinitely; a persistent queue can replay deliveries. Queues can still overflow/drop events. Protect provider queue files: unlike the application usage tables, MinIO's own queued audit events may contain raw request secrets/identifiers. Restrict volume access and backup exposure. Monitor provider failed-message counts, queue capacity and delivery lag. Never describe this as lossless billing telemetry.

Prefer the private container network; an externally reachable endpoint must use verified HTTPS. Keep generated secrets in protected server configuration and exclude bodies/Authorization from proxy logs. Restart/reconfigure MinIO only through the approved release runbook. Do not derive a fake deployment ID or send invented provider events to production.

Before rollout, validate with an ephemeral local MinIO instance or an existing scoped read whose real provider event can be correlated privately. Validate recorded origin bytes, retry deduplication and scan completion through OWNER/FINANCE access. Enablement alone is not evidence of successful live collection. No subagent configured production during implementation.

Deployment identity discovery uses an already configured protected `mc` alias and a filtered JSON pipeline:

```bash
mc admin info --json <protected-alias> | jq -er '.info.deploymentID // .deploymentID'
```

The [mc admin info source](https://github.com/minio/mc/blob/RELEASE.2025-08-13T08-35-41Z/cmd/admin-info.go) wraps the [server InfoMessage](https://github.com/minio/madmin-go/blob/v3.0.109/info-commands.go) whose deployment identity is `deploymentID`. Capture that single value privately into deployment configuration. Do not print full admin-info JSON, environment dumps, audit records or alias credentials.

The queue volume must be owned by the actual UID/GID of the running MinIO process (inspect deployment configuration privately; do not assume a fixed numeric user), directory mode0700, mounted only into MinIO, and separate from public object paths. Avoid privileged broad chmod/chown across existing data. Start with a private dedicated volume; confirm writable access before reconfiguration.

Retry/replay evidence: HTTP target `startQueueProcessor` explicitly branches `maxRetries == 0` back to retry on failures; `initDiskStore` opens the configured store and starts `store.StreamItems`. The [pinned store implementation](https://github.com/minio/minio/blob/RELEASE.2025-09-07T16-13-09Z/internal/store/store.go) lists saved keys on startup and retries failed sends at three-second intervals. HTTP target `SendFromStore` deletes a saved key only after successful delivery. Persistence narrows loss windows but does not establish lossless/durable collection: memory buffer drops, queue capacity, abrupt process/storage failures and oversized/unrecognized events remain gaps.

Provider [audit metrics](https://github.com/minio/minio/blob/RELEASE.2025-09-07T16-13-09Z/cmd/metrics-v3-audit.go) expose failed_messages, target_queue_length and total_messages per target_id through the operator's existing metrics endpoint. HTTP target Stats computes QueueLength from the in-memory channel, so it must not be mistaken for the complete on-disk backlog; also monitor private queue volume disk usage/file backlog without reading raw records. Target failures increment failed-message counts per attempt and may include retries, not a unique lost-event count. The application reports observed-only coverage even when those health values are currently clear.

Terminal delivery policy: the pinned [store.sendItems implementation](https://github.com/minio/minio/blob/RELEASE.2025-09-07T16-13-09Z/internal/store/store.go#L131-L167) retries the current queue key before attempting later keys. Permanent400/413 responses would block every later download observation. Authenticated terminal failures therefore persist only a global rejection-attempt counter, last rejection timestamp and one safe reason (INVALID_EVENT, PAYLOAD_TOO_LARGE or UNSUPPORTED_ENCODING), then acknowledge204 so the queue advances. If counter persistence fails the endpoint returns503; there is no unconditional silent acknowledgment. OWNER/FINANCE API/UI display the counter and potential coverage gap. These are delivery attempts, not unique events, unique lost downloads or missing bytes: response loss/replay can increment them again. Rejected events cannot safely be attributed to an academy; their raw bodies/identifiers are never stored. Ordinary relevant download retries remain deduplicated. Monthly first/last receipt timestamps are atomic database LEAST/GREATEST extrema, with explicit UTC conversion independent of server session timezone.

For delivery routing, use the direct private backend endpoint where possible. An upstream proxy that emits413 before forwarding an oversized audit would reproduce queue head blockage without letting the backend record a coverage gap; its provider route must allow the backend's bounded terminal-delivery policy to run. Keep private network ingress restricted and assess authenticated delivery throughput separately from browser API rate limits.
