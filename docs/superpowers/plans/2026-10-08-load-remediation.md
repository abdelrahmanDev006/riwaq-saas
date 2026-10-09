# Load remediation implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix confirmedpublicSSR/rateidentity/clientCSRF bugs, diagnose/repairmeasuredperformance, verifyanddeploy.
**Architecture:** ExistingExpress/Nextflows; route-boundSSR HMAC trust withNginxvisitorIP, request-localdedup; singleflightCSRF; evidence-drivenperformancewithisolatedseparategenerator.
**Tech Stack:** Node22, Express, Next16.3.8, PostgreSQL15, Redis, Docker.
**Spec:** docs/superpowers/specs/2026-10-08-load-remediation-design.md

## Global Constraints

- Preserveoriginaldirtyworkspace; usecodex/load-remediationisolatedworktree.
- SSR_PROXY_SECRET dedicated32+bytes,runtimefront/backend only; neverJWT_SECRET orNEXT_PUBLIC.
- HMACbindGET+exactpublicrequestpath+singlevalidatedIP+timestampTTL30s; invalidsignaturefallbacknormalbudget; neverauth/payment exemption.
- NginxoverwritesX-Real-IPandfrontportloopback; source/liveconfigreviewedbeforetrustenabled.
- Auth/paymentIPfailclosedlimitsunchanged; tenant/role/session contextauthoritativeDB.
- CSRFsingleflight8sdeadline; oneknownCSRF403retryonly; neverretryambiguouswritefailure.
- Disposableappquota1.5CPU3GiB,generatorseparate0.5CPU512MiB,total2CPU; providerblank/privatefixtures; productionmonitoralways.
- Deploymentauthorizedpreviously; candidateimages+backup+exactsource+safe.env/nginxrollbackbeforecutover; no realfinancialaction.

### Task 1: Public SSR transport and rate identity
**Files:** frontend/lib/serverApi.ts+publicpage/metadata/errorboundary+tests; backend/middlewares/rateLimit.middleware.ts+newSSRverificationutils/tests; docker-compose.yml,deploy.sh,.env.example,scripts/preflight.sh.
**Interfaces:** createSSRheaders(method,path,visitorIP,timestamp,secret) and verifiedSSRVisitorIP(req):string|null restrictedGET/publicroutes; frontendreadNextheadersX-Real-IPtrustedNginx. Bothsame canonicalHMACformatdocumentedtests. RuntimeSSR_PROXY_SECRET configoptionalolddeploydisabled, failonpresentweak32 mismatchdeploymentreadiness. publiclimiterkeyByidentity+authMaxexisting1000; signedSSR keyvalidatedvisitorIP general/publiconly credentiallimitsnottrust. serverApiGet<T>(path):Promise<T|null> returnsnull ONLY404, otherwisetypedtemporaryerror withsafeArabicview; neverHTTPfallbackretry429/5xx. PublicSEOmetadatafall backneutralmetadataonerror, mainpublicpagesrenderunavailablewithoutnotFound. Sitemaptemporarybackendproblem503notempty200. Do notrewriteunrelated publiccontrollerdata.
- [ ] Reproduce publicsameIPJWTcollision viareal Express limiter tests; spoof/IP/signature/path/age/expiry/invalidsecret cases; frontend realHTTPtransporttests distinguish404vs429/500/timeout andsinglefetchmetadatarequest. RED recorded.
- [ ] Implement minimaltrustedidentity/errors/dedup, configurationandNginxX-Real-IPoverwrite. RuntimefrontbaseURLneverclientchosen. SSRsignaturecanonical exact /api/v1 path bindingquery. Do notsign protected/endpoints; no secretsbrowserbundle. MissingIP/secret normalbudget.
- [ ] GREEN targeted tests/types/selfreview; commitownfiles and taskreport withredgreenoutputs. Controllerownsproductioncredentials/configchange, notworker.

### Task 2: Browser CSRF failure behavior
**Files:** frontend/lib/api.ts pluscomponenttest/APItransporttest andtest:UIcommandifneeded.
**Interfaces:** ensureCsrfToken():Promise<string> sharedinflight bounded8s, serverfailure rejectsrequestbeforedispatch. Recoverknown403code/message once; no retrytimeouts4295xx. Preserveexistingauthrefresh/cookies/accountcleanup andCSRFcache reset/sessionchanges.
- [ ] RED concurrentwritesoneissuance, failedissuancenoPOST, stale403onerecovery, timeoutonwriteonePOSTonly, APIbaseoriginindependence.
- [ ] MinimalimplementationandGREEN realadapter/HTTPorjsdom contracttests; commitownfilesandreport.

### Task 3: Performance verification and authorized rollout
**Files:** measuredhotspotsONLYafterCPU/querytrace andfailingtests; loadtoolsprofilingifneeded; docs/audits/remediationreport+evidence.
**Interfaces:** rootbaselineoldb3imageswithownriwaq_loadDB, CPUprofilegeneration controlledSIGTERM, separate generatorCPUquota. CandidateimmutableSHAimages withSSRtestkey andproxyXRealIP. No resetsactualproduction.
- [ ] Rootprofilebaseline+dataset+generatorboundedseparate; recordCPUfunctions/DBlatency/loadgeneratorlag; hypothesizeonehotspot, regression/performancegate red, minimalfixreview.
- [ ] Targetedfullsecurity/functionalgates; comparebefore/afteridenticalresources dataset/profile andprimarynegativechecks.
- [ ] Independentfinalreview; onefixwave; buildverifiedimmutablecandidate, privatebackup/.envSSRkey+Nginxbackups controlledrollout (useralreadyapproved), prodsourceidentity+health+boundedroute/liveprotectedfixtureschecks thencleanupownedtests.
- [ ] Honestcomplete report includes failedphases, exactsource, initialconstraints, residualperformanceandexternalproviderlimits.
