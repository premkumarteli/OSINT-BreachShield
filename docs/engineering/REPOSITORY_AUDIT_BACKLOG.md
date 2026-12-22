# Repository Audit & Prioritized Engineering Backlog

**Repository:** `premkumarteli/OSINT-BreachShield`  
**Audit branch:** `audit/repository-engineering-backlog`  
**Base branch:** `main`  
**Base commit inspected:** `2732c3b4be5e61c021f344d59f748200324166db`  
**Audit date:** 2026-12-22  
**Status:** Static repository review; runtime verification not performed.

## Executive summary

The repository contains 463 tracked file entries across the Node/Express backend, Python/FastAPI OSINT service, two React frontend trees, Android gateway, Hardhat contracts, data, scripts, documentation and tests.

The architecture has useful modular boundaries and a meaningful set of tests. The highest-priority concerns found in the inspected implementation are:
1. OTP values are written to application logs by the email-delivery helper.
2. Android gateway networking explicitly permits cleartext HTTP, while the client logs authentication messages and inbound WebSocket payloads.
3. Authentication accepts tokens from URL query parameters and request bodies.
4. Python-service proxy routes have inconsistent timeout and upstream-response handling.
5. The repository has two frontend trees, while root build/test scripts target only `frontend/`; `frontend-v2/` is not represented in the root scripts.
6. The root test command omits scraper tests, contract tests and the separately-defined blockchain backend test suite.

This document is an engineering backlog, not a claim that every item has been reproduced. No source implementation was changed in this audit PR.

## Scope and limitations

### Inspected
- Repository metadata, default branch and recursive Git tree (463 tracked files).
- Root and service manifests, environment templates and architecture/results documentation.
- Backend startup, auth guard, OTP delivery, search orchestration, AI proxy routes, source registry, database helper and risk engine.
- Python OSINT service startup and phishing classifier.
- Android manifest, network security configuration, backup/extraction rules, Gradle configuration and WebSocket manager.
- Existing test inventory and root/backend package scripts.

### Not executed
- No local checkout or runtime environment was available through this repository inspection.
- No npm, Python, Gradle or Hardhat test/build command was executed.
- No live OTP, Telegram, database, blockchain, Android or deployed-service test was performed.
- The review is broad but not a line-by-line security certification of all 463 tracked files. Items marked **verify** require follow-up evidence before being treated as confirmed vulnerabilities.

## Prioritized backlog

Priority definitions:
- **P0 — Immediate:** credential/PII exposure or a security boundary that should be addressed before production use.
- **P1 — High:** correctness, reliability or release-integrity issue with material operational impact.
- **P2 — Medium:** maintainability, coverage, deployment clarity or measurable quality improvement.
- **P3 — Low:** cleanup and longer-term optimisation.

| ID | Priority | Area | Finding / risk | Recommended work | Acceptance criteria |
|---|---|---|---|---|---|
| BS-001 | P0 | OTP / logging | `backend/auth/routes/auth.js` logs the recipient and plaintext OTP in `sendOtpEmail()`. The OTP is also included in the email subject. Console logs are commonly retained by hosts and log aggregators. | Remove OTP from logs and subject. Log only a correlation ID, masked destination and delivery outcome. Ensure test OTP capture is confined to an explicit test-only adapter that cannot run in production. | Automated test proves production logger output never contains the OTP; email subject contains no OTP; test-only delivery remains deterministic. |
| BS-002 | P0 | Android transport | `AndroidManifest.xml` sets `usesCleartextTraffic=true`; `res/xml/network_security_config.xml` permits cleartext globally. The WebSocket client converts HTTP URLs to `ws://`. This permits unencrypted transport when an HTTP endpoint is configured. | Require HTTPS/WSS in release builds; disable cleartext globally; allow local development HTTP only through a debug-specific network-security configuration/build variant. | Release APK rejects HTTP/WS endpoints; debug local development remains documented and scoped; instrumentation test verifies release network policy. |
| BS-003 | P0 | Android secret/data logging | `WebSocketManager.kt` logs the serialized authentication message and full inbound WebSocket message text. Authentication payloads and SMS/job contents may therefore enter logcat. | Redact credentials and message bodies; log event type, request ID and status only. Review all Android logs for tokens, phone numbers, OTPs and SMS bodies. | Tests for logging/redaction demonstrate that gateway token, admin token, phone number and SMS body never appear in production logs. |
| BS-004 | P1 | Authentication | `backend/middleware/authGuard.js` accepts bearer tokens, cookies, request-body tokens and query-string tokens. Query tokens can leak through URL history, reverse-proxy logs, analytics and referrers. | Remove query/body token transports unless a documented compatibility requirement exists. Prefer Authorization header or HttpOnly, Secure, SameSite cookies with CSRF protections as appropriate. | Tests reject tokens in query/body; accepted transports and cookie flags are explicitly tested. |
| BS-005 | P1 | Gateway authentication | Android `WebSocketManager.kt` falls back to a token derived from the device ID when no gateway token is present and persists that value. The security properties and server-side acceptance path must be traced before release. | Trace registration, token issuance, storage, rotation, revocation and server-side WebSocket verification. Ensure device IDs are identifiers, never authenticators; issue cryptographically random per-device credentials. | End-to-end tests prove an unregistered device ID alone cannot authenticate; tokens are random, scoped, revocable and rotated. |
| BS-006 | P1 | Upstream API reliability | `backend/api/ai.js` calls Python endpoints without explicit timeout/abort handling and generally parses JSON without checking `resp.ok`. A slow or non-JSON upstream can tie up requests or produce misleading 500s. | Centralize a typed Python-service client with bounded timeouts, response-status validation, schema validation, cancellation and consistent error mapping. | Tests cover timeout, connection refusal, 4xx/5xx, malformed JSON and valid responses; requests terminate within configured budgets. |
| BS-007 | P1 | Search/source correctness | `backend/services/searchService.js` combines source results using `Promise.allSettled`, but source failures are not surfaced as structured partial-result metadata in the inspected path. A no-hit sentinel can be returned even when sources failed. | Return per-source status (success, empty, unavailable, timeout), freshness timestamp and provenance. Never present “no records found” when all relevant sources failed. | Contract tests distinguish confirmed-empty from unavailable/partial results; UI communicates source coverage. |
| BS-008 | P1 | Demo/live data integrity | `scraper/osint_service.py` explicitly boots in DEMO MODE when Telegram credentials are absent. The service must ensure simulated packets cannot be confused with real OSINT hits by API consumers or risk scoring. | Make source mode explicit in every response; use a separate demo adapter/dataset; block demo data from production risk scoring and audit claims. | Tests prove demo records carry a non-removable demo provenance marker and cannot be represented as live findings. |
| BS-009 | P1 | Release/test integrity | Root `package.json` runs backend and `frontend/` tests only. Backend script omits its separate `test:blockchain`; root scripts omit scraper tests, contract tests, Android tests and `frontend-v2/`. | Define a documented CI matrix with service-specific jobs and an explicit supported-product matrix. Add workflows for Node, Python, Hardhat and Android; include build checks for the active frontend. | CI runs all maintained suites; skipped suites are explicitly justified; required checks block merge. |
| BS-010 | P1 | Frontend source of truth | Both `frontend/` and `frontend-v2/` contain independent React applications and test suites. Root `build` and `test` target `frontend/` only. This creates a risk that changes to the apparent newer UI are not built or tested in release workflows. | Decide which frontend is canonical. Record the decision in architecture docs, remove/deprecate the unused tree or wire it into scripts and deployment. | One declared production frontend; root build, test and deployment all target the same app; no stale duplicate source tree. |
| BS-011 | P1 | Android data protection | Manifest enables backup and references generic backup/data-extraction rules that contain no explicit exclusions. Gateway preferences/database may contain server and authentication material; actual backup behaviour needs confirmation. | Inventory stored secrets and personal data; exclude credentials, tokens, SMS queue and sensitive database files from backup/device transfer, or encrypt with a non-exportable key strategy. | Backup/restore tests and manifest policy prove secrets and queued SMS content are not exported. |
| BS-012 | P1 | Search/API validation | Search route accepts `req.body.query` and passes it to the service; explicit schema/length validation was not evident in the inspected route. Other AI proxy routes accept caller-provided text, URL and record objects with limited validation. | Add request schemas, size limits, normalization and URL scheme/host policy where relevant. Apply rate limits and per-user quotas to expensive endpoints. | Invalid/oversized inputs rejected before upstream work; abuse/rate-limit tests pass. |
| BS-013 | P1 | Risk scoring | `backend/analytics/riskEngine.js` derives exposure from text regexes and record-block heuristics. Text-format changes or source-specific wording can alter counts and score. | Move toward typed normalized breach records and source-specific parsers; version the scoring contract; add calibration and regression fixtures. | Golden dataset regression tests, source-specific parser tests and documented score semantics; no unsupported precision claims. |
| BS-014 | P2 | Environment configuration | Root and backend `.env.example` files overlap but differ; root template includes Ollama variables while backend template includes a `SKIP_OTP` warning. Configuration loading is repeated across modules. | Define one canonical configuration schema and generate/validate service-specific templates. Fail fast for missing production secrets and invalid URLs. | Config schema tests; examples match runtime requirements; no insecure production defaults. |
| BS-015 | P2 | Database resilience | `backend/auth/db.js` creates a MySQL pool lazily and exposes query/close operations; architecture and environment templates mention JSON fallback, but fallback behaviour and consistency boundaries need a complete trace. | Document and test database mode selection, migration/schema versioning, failure semantics and whether JSON fallback is supported in production. Avoid silent split-brain persistence. | Integration tests for MySQL unavailable/startup/recovery; explicit mode indicator; no silent data loss or inconsistent auth state. |
| BS-016 | P2 | Blockchain durability | `backend/blockchain/merkleBatcher.js` persists a queue/history and anchors batches. Recovery, concurrent writes, retry/dead-letter handling and crash windows need fault-injection coverage. | Add deterministic crash/restart tests around dequeue, history persistence, anchor submission and history update. Make batch IDs collision-resistant and retries idempotent. | Fault-injection suite proves no silent event loss/duplicate anchoring; integrity verifier covers pending, anchored and dead-letter states. |
| BS-017 | P2 | Python dependency/runtime | `scraper/requirements.txt` pins some dependencies but uses open-ended minimums for ML libraries and combines heavy ML dependencies with the API runtime. | Produce a reproducible lock/constraints file; separate optional ML extras from the minimal API runtime; document CPU/RAM and model-download requirements. | Clean environment install is repeatable; API can boot without optional ML stack; CI validates supported Python versions. |
| BS-018 | P2 | Phishing model lifecycle | `scraper/ai/phishing_classifier.py` attempts local-only model loading then remote loading, and degrades to a disabled classifier when dependencies/model loading fail. The model revision is `main`. | Pin an immutable model revision and artifact checksum; expose readiness and degraded state; avoid silently treating unavailable classification as safe. | Reproducible model artifact; readiness health check; API returns explicit unavailable state, never a SAFE classification on load failure. |
| BS-019 | P2 | Android release hardening | `app/build.gradle.kts` currently sets `isMinifyEnabled = false`, target SDK 34 and release build configuration with no visible release-specific endpoint/security configuration. | Establish release build types, current target SDK policy, shrinking/obfuscation rules and signing/reproducible build process. | Release build passes static checks; no debug endpoints/logging; target SDK and signing documented. |
| BS-020 | P2 | Observability | Service logs are mostly console/print/logcat statements; correlation across Node, Python, Telegram, Android and blockchain operations is not consistently demonstrated. | Add request/task correlation IDs, structured redacted logs, metrics for source availability and upstream latency, and operational health/readiness endpoints. | Trace one search across services without exposing PII; dashboards/alerts for timeouts, errors and source health. |
| BS-021 | P3 | Documentation accuracy | README, architecture, audit report and results documents may not consistently describe the same runtime state. The root architecture document identifies `frontend/` as dashboard while a second frontend tree exists. | Reconcile README and architecture against the chosen runtime. Label implemented, experimental, demo-only and planned capabilities separately. | Documentation claims map to source paths and tests; stale setup paths and unsupported “dark web” claims removed. |
| BS-022 | P3 | Repository hygiene | Root scripts and batch helpers, research artefacts, datasets and multiple report copies increase maintenance surface. | Classify generated/research artefacts; retain reproducibility metadata; move large generated outputs to releases/artifact storage where appropriate. | Repository contains source and intentionally versioned assets only; documented data provenance and retention. |

## Immediate engineering sequence

### Sprint 0 — Contain exposure (P0)
1. Remove OTP logging and OTP from email subject.
2. Remove sensitive Android WebSocket logging.
3. Enforce TLS/WSS for Android release builds.
4. Add regression tests for all three.

### Sprint 1 — Authentication and gateway trust (P1)
1. Restrict JWT transports.
2. Trace gateway registration/authentication end to end.
3. Replace device-derived fallback credentials with server-issued random credentials.
4. Add rate limits and request validation to sensitive routes.

### Sprint 2 — Service reliability and truthful results (P1)
1. Centralize Python upstream client with timeout/status/schema handling.
2. Introduce per-source result status and provenance.
3. Separate demo mode from live intelligence.
4. Define and test no-hit vs source-unavailable semantics.

### Sprint 3 — Build and verification coverage (P1)
1. Select canonical frontend.
2. Add CI matrix for Node, Python, contracts and Android.
3. Include the blockchain backend test suite.
4. Add end-to-end smoke tests with mocked external services.

### Sprint 4 — Data integrity and operations (P2)
1. Version the normalized breach record and scoring contract.
2. Fault-inject Merkle batch persistence/recovery.
3. Validate database fallback semantics.
4. Add structured redacted telemetry and reproducible ML dependencies.

## Review notes / evidence anchors

- OTP logging: `backend/auth/routes/auth.js`, `sendOtpEmail()`.
- JWT token sources: `backend/middleware/authGuard.js`, `verifyOtpToken()` and `requireAdminToken()`.
- Android cleartext policy: `android-gateway/app/src/main/AndroidManifest.xml`, `android-gateway/app/src/main/res/xml/network_security_config.xml`.
- Android WebSocket logging/fallback: `android-gateway/app/src/main/java/com/osint/breachshield/gateway/data/ws/WebSocketManager.kt`.
- Python upstream proxies: `backend/api/ai.js`; Telegram paging in `backend/api/search.js`.
- Source aggregation: `backend/services/searchService.js`, `backend/sources/registry.js`, `scraper/osint_service.py`.
- Frontend/test scope: root `package.json`, `frontend/package.json`, `frontend-v2/package.json`, `backend/package.json`, `contracts/package.json`, `scraper/requirements.txt`.
- ML deployment disclaimer: `RESULTS.md`.
- Android backup/release settings: `AndroidManifest.xml`, `backup_rules.xml`, `data_extraction_rules.xml`, `app/build.gradle.kts`.

## Explicit non-findings

- The presence of Telegram integration does not establish access to private channels or the dark web. The current documentation should describe only the configured and tested sources.
- The XGBoost metrics in `RESULTS.md` are reported research results, not proof of production deployment; the same document explicitly says the model is not deployed.
- No claim is made that the application is exploitable from the static snippets alone. P0/P1 items require focused tests and remediation validation.
- No test suite is reported as passing in this audit because no tests were executed.

## Exit criteria for this audit backlog

- Every P0 item has an owner, a test and a reviewed fix before production deployment.
- Every P1 item is either fixed or explicitly accepted with documented compensating controls.
- CI covers each maintained runtime.
- Demo/live provenance and model deployment state are visible to users and operators.
- README and architecture documentation match the actual production build.
