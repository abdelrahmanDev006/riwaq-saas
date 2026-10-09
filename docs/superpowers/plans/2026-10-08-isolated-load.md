# Isolated load testing implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Measure production-image behavior across realistic authenticated load, public load, writes, media, bursts and recovery.
**Architecture:** Disposable network+database+storage, exact deployed images, trusted local test HTTPS CA and owner-computer generator throughSSH. Host aggregate CPU/memory bounds and production watchdog.
**Tech Stack:** DockerCompose, NodeHTTPS/Prisma/S3, JSONevidence.
**Spec:** docs/superpowers/plans/2026-10-08-isolated-load-spec.md

## Global Constraints

- Test deployed b3b4a92 images without changing product code.
- No production database/env/volumes or rate-limit modifications.
- New internal Docker network prohibits external egress.
- Aggregate test slice CPUQuota150%, MemoryMax3G.
- HTTPS gateway bound127.0.0.1:17443, SSH local tunnel sameport.
- No emails/payment/provider messages; syntheticcredential files remain private.
- Report every failure and resource mismatch; no claims of identicalproductioncapacity.

### Task 1: Seed and load harness
**Files:** Create scripts/load/seed.cjs, scripts/load/run.cjs, scripts/load/README.md.
**Interfaces:** seed.cjs runs inside disposablebackend, exportsprivatefixtureJSONto/app/load-fixture.json. run.cjs runs locally with LOAD_PORT=17443, LOAD_CA=<testCA>, LOAD_FIXTURE=<localprivatefixture>, LOAD_OUTPUT=<evidencedir>, LOAD_STOP_FILE=<watchdogstopfile>. TLS servername riwaq-academy.org and HTTPHost headerapi.riwaq-academy.org (tenantlandingload Hostload-one.riwaq-academy.org); connectionhostname127.0.0.1 ONLY. MinIO gatewayHostminio:9000, sameTLStransport, signedURLpathqueryunchanged. Never connect a URL fromfixture orAPI directly to an externalhost. Seedguard DBname riwaq_load only, ROOT_DOMAINriwaq-academy.org, SMTP/Resend/Sentry blank. JWTsessionfixturesprivate no tokens inresults. Synthetic object2MiB viaMinIO owncredentials.
- [x] Read spec, actualroutes/schema/authsigning/sessionvalidators, implement exactly400students and2tenants. bcrypt onepasswordhash reused syntheticaccounts. Include realteacher/studentlogins, CSRF andcookie smoke plus frozenrights andcross-tenant denial; implement boundedrequest profiles fromspec. Use rootmonitor stopfile andfiniteallprofiles/drain; cap requests timeout5sec andpayloadsize4MiB, keepalive maxSockets450, exactpercentilesandsuccess/errorreports; quiz assertions meaningful correctanswersscore; progresspersistchecks. Limit writes tooneprogressupdateperstudentperstage andonequizsubmissionperstudententiretest. Entireload code no productionmodifications. Add usageinstructions and limitations.
- [x] Syntaxcheck node --check eachfile; selfreview allguard/error paths; commit onlyscripts/load and write task1report withcommandsoutput.

### Task 2: Provision, execute, review and clean
**Files:** docs/audits/2026-10-08-isolated-load-report.md, docs/audits/2026-10-08-isolated-load-evidence/*.
**Interfaces:** Consume Task1fixture/harness interfaces. Controller owns infra/watchdog. Reviewer receives harnessdiff+executionevidence and assesses scenario validity, safety and statisticalclaims.
- [x] Build disposableCompose from existing nativeverification config with exactcurrentimages, ownproject/volume/internalnetwork, separateMinIO, no copied.env. Settestslicelimits. CreateownCAgateway/TLStunnel; verify isolation/imageSHA/DBguard.
- [x] Seed400students, rerun stage smoke; recordunexpectedfailures and correct harnesscontracts withoutchangingproduct orhidingpriorresults.
- [x] Execute profiles and resources/watchdog; inspectDBwrittenquiz/progress counts; recordhealth/containermemoryCPU/OOM/restarts, cleanup onlyownedproject volumes/tunnel/testslice.
- [x] Review validresults and sourceunchanged; writehonestArabicreport withfullcoverage,issues,hostlimits andcapacitybounds.

## Recorded execution outcome

Task 1 and Task 2 completed with retained failed/incomplete runs. Local required phases completed; overall load verdict failed. Initial external full remains incomplete; tail completed with failed workload outcomes. Completion records execution and reporting, not load success.

Actual watchdog sampled CPU approximately every three seconds and required three high samples (approximately nine seconds), unlike the six-second sustained threshold in the original spec. Health stop required two bad/slow probes approximately 15 seconds apart plus probe duration. These differences are disclosed; aggregate resource ceilings remained CPUQuota 150% and MemoryMax 3G.
