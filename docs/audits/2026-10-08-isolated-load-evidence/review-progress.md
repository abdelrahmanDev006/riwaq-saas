# SDD ledger — plan: docs/superpowers/plans/2026-10-08-isolated-load.md
Baseline06145b8. Worktree isolatedverified; originaldirtyrepo preserved.
| Pair/task | Interface/self-consistency | Finding |
|1→2| privatefixture, localhostTLS, exactimages | consistent; controllerownsinfra |
|1| smoke vsloadsigning | realpasswordlogin smoke separatefromseededJWTload |
|2| strongtest vsproductionhost | aggregatequota limitscapacityclaim |
Ruling: Use current VPS isolated network+ownedvolumes with aggregate1.5CPU/3GiB limits instead of buying a new machine — protects production and no unauthorized purchase — cost: results are a constrained lower-bound, not exact full-server capacity.
Task1: in_progress /root/load_harness.
Task1: fix round1/5 original3Important addressed; newstopdelayfixedround2.
Task1: fix round2/5 stopdelayaddressed scopedreviewapproved.
Task1: complete (06145b8..a3bd9a4, review clean; initialsmoke44requestsPASS).
Ruling: Gateway proxy alone joins separate ingress bridge because internal Docker bridge suppresses published port — app/DB/storage remain egress-isolated; proxy has only fixed internal upstreams — cost: gateway itself has an external route, so its static configuration must remain constrained.
Initialwatchdog stopped test due productionhealth urllib defaultUser-Agent403; productioncurlhealthy. Preserved initialmetrics and zero-requestincompletefullrun. Correctedmonitoruses alreadyverifiedcustomUser-Agent; no productchange.
Task2: in_progress provisionedexactb3b4a92images, isolatedownedDB/media/Redis withquota; smokePASScaptured. Syntheticnamespaceupdated; isolatedRedisFLUSHDB oncebetweensmoke/fullrun disclosed.
Externalprofiles completed across initial+tail; initialremainsincomplete, tailfailed(noincompletephases). Countsquiz400correct/progress400 saved. Localbaseline2MiB wholefile200integritytrue4079ms4.11Mbps; externalnetworkisconcretemeasurementconfounder. Repeat locallytoisolateWAN.
Ruling: Add same-host generator sharing testproxy network namespace, under SAME1.5CPU/3GiB aggregate quota with512MiB/0.5CPU owncontainer ceiling — removes WAN confounder without raising aggregatepressure — cost: generator now consumes part of test CPU budget, so localresults still aren't full-VPS capacity.
Between independentlocalround reset ONLY ownedriwaq_load quiz/progress400rows and isolatedRedis; evidence before reset retained. No resetsduringprofiles or productionmods.
Task1runtimeguardfix482365d: review approved task-1-runtime-rereview.md; fullsourcecodeonlytestharnesschanges.
Task2external evidence: initialsmoke44requestsPASS; full6555requests,incompleteaftermissingcsrfheaderguard; tail5766requestsallrequiredtailphasescompleted,outcomefailed; SSR90requestsfailed; mediawholebaseline2MiB200SHA256match4079ms. Negative403 checks expected; loginburst20×429 expected. All externalrawreportsdurable.
Externalhealthyprobe defaultPythonUser-Agent403 reproduciblyverified; customownerUser-Agent200. Correctedwatchdogexternalhad one isolated2056mshealthtimeout duringlowCPUidle, no sustainedfailure. Must report this ratherthanallhealthy.
Firstlocalattempt had zero requests due stale remote teststopfile; preservedincompleteJSON, renamedowninitialsentinelbeforefreshlocalrun. No authcountsused inzeroattempt.
Task2local in_progress sameaggregatequota; Nodegenerator max0.5CPU512MiBunderparent150%3GiB. main48? freshfixturequiz/progressreset400rowsretainedprevcounts; isolatedRedisresetbetweenindependentroundonly.
Task2 allprofilescompleted in localrun12290requests outcomeFAILED within1.5CPU+3GiBaggregate; externalrowsalso retained. Total24745rows includes initialsmoke44 +external6555 +tail5766 +SSR90 +local12290. Zeroattemptsretained.
Localstorage50VU276requestsall200/206PASS, externalstoragefulltimeouts confirmexternalpathconfounder. LocalSQLfinal400progress/200quizallcorrect, nofinancialrows. Localrecoveryprotectedroutespassedpublic429persisted.
Productionwatch stopped test AFTER localfullcompleted15:56:14Z, two healthybut4.1sec slowprobes trigger15:57:09Z; CPUidle3-5%, causeunknown. Cleanupverified productionhealthy5, oldcontainerstarts/SHApreserved, ownedtestvolumes/networks/containers/slicedeleted. NoOOM/autorestarts; manualshutdownstateexitscaptured.
Task2 finalreviewin_progress /root/load_final_review.
Ruling: Complete final document-only scoped verification in controller after independent reviewer hitusage limit — prior independentreview already validated rawdata/harness; all3P2 doc/evidence corrections verified with assertions — cost: corrected document has no independent final confirmation.
Task2: complete (harnessreviewapproved; finaldocs P2addressed bycontroller afterusageblock; loadoutcomeFAILED, plannedphasescompleted).
