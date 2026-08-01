# Implementation Status

Snapshot date: 2026-07-31
Scope: Repository state on `master` at the time of review

This is the operational truth document. It deliberately distinguishes working local behavior from production-ready capability.

## Capability matrix

| Area | Status | Evidence and limitations |
|---|---|---|
| Monorepo foundation | Partial | npm workspaces contain web, API, mobile, AI, crypto, and shared types. Build execution was not revalidated in this environment because Node.js was unavailable. |
| Web capture | Partial | Audio, text, upload, photos, metadata, and bulk import are wired to local-development API routes. Upload failures can be treated as non-fatal, and the production media flow is not used consistently. |
| Web retrieval | Partial | Dashboard, timeline, title/details editing, audio playback, text viewing, covers, deletion, and local sharing exist. Several surfaces rely on data not returned by the API or on heuristic title parsing. |
| Web concept features | Prototype | Map pins, cultural calendar, interview, guardian, diaspora, health score, albums, and narration include simulated or client-only behavior. The legacy composer is gated off by default and renders a non-interactive concept page. Bereavement is no longer client-only. |
| API domain routes | Partial | Vault, memory, media, narration, and family routes with schemas and access checks exist. Integration coverage and lifecycle completeness are limited. |
| Production authentication | Partial | API-side Keycloak JWT verification exists. Web and mobile production OIDC sessions are not implemented; local web uses a fixed development header. |
| Authorization | Partial | Primary API modules assert vault membership and roles. Development-only routes and public sharing use separate simplified paths. |
| Content encryption | Planned | HMAC helpers and encrypted-named fields exist, but clients currently send plaintext. No reviewed end-to-end key hierarchy exists. |
| Search | Prototype | Year/country/city blind indexes exist. Web title search and person grouping operate on readable titles. No vector or semantic search exists. |
| Object storage | Partial | S3-compatible presigned URL helpers and confirmation exist; local development uses filesystem routes. Object deletion is now integrated with memory deletion and storage accounting (ADR-0004). Local media requires a signed token bound to one object. Production behaviour is still unexercised. |
| AI service | Prototype | FastAPI endpoints authenticate and return queued responses. Transcription, title generation, narration, queue processing, callbacks, and model execution are TODOs. |
| AI language support | Prototype | Twenty language codes are synchronized across several files, but declared language support is not validated model capability. |
| Mobile application | Prototype | Navigation, record/play hooks, and screens exist with placeholder data and incomplete API/auth integration. Expo entry and asset configuration require reconciliation. |
| Family collaboration | Partial | Membership schema, access roles, member listing, invite service, and merged API view exist. Web invite is simulated and cryptographic sharing/revocation is unresolved. |
| Age locks and bereavement | Prototype | Database fields and service guards exist. Bereavement mode is now reversible through an audited API endpoint and the settings toggle reflects server state. AGE/MANUAL unlock evaluation, guardian approval workflow, and end-to-end policy are incomplete. |
| Public sharing | Prototype | Seven-day local share tokens and a public page exist. Storage, revocation, authorization, and encrypted-content behavior are not production designs. |
| Auditability | Partial | Structured logger and audit calls exist, plus an unused/underused audit table. Retention, tamper protection, and review workflows are undefined. |
| Automated tests | Partial | Crypto, API privacy/unit, and AI tests exist, including deletion-lifecycle tests and ADR-0003 tripwires that must fail when client encryption lands. No test run has been observed in this environment — Node.js is not installed here, so all new tests are unexecuted. |
| CI/CD | Prototype | A staged GitHub Actions workflow exists. Repository-root path assumptions and branch triggers were corrected and a product-claim gate was added, but no run has been observed in the hosted environment. |
| Dependency security | Blocked | The stale committed audit snapshot was untracked; `npm audit` in CI is now the only evidence path. No reproducible audit has been run yet, so current exposure is unknown. |
| Backups and disaster recovery | Planned | Docker volumes exist for local persistence; no approved production backup, restore, RPO, RTO, or recovery exercise exists. |
| Production deployment | Planned | Dockerfiles exist. Kubernetes, infrastructure-as-code, observability, secrets management, and a validated production topology do not. |
| Legacy and voice cloning | Research | Product concepts exist; consent, legal, clinical, safety, abuse, and technical requirements are unresolved. |

## Immediate truth gaps

- Claim enforcement is now partly automated. `scripts/check-claims.mjs` runs in CI and fails on unreviewed claim vocabulary; reviewed exceptions live in `docs/claims/allowlist.json` with an owner and an expiry date. A full claim inventory across marketing surfaces outside this repository still does not exist.
- The PostgreSQL baseline migration is generated offline from the schema by `make db-baseline` (no server required) and is generated in CI when absent, so the test suite runs against real PostgreSQL. It has not yet been generated and committed in this environment. Schema parity between the SQLite development schema and the PostgreSQL target is enforced by `scripts/check-schema-parity.mjs`.
- Local database records demonstrate that encrypted-named fields can contain plaintext.
- Shared TypeScript response types do not fully match current API response selections.
- Development routes and production-oriented routes still form two different media products, although both now require authentication and signed access.
- The mobile package combines Expo Router configuration with a manual React Navigation entry structure.
- The AI service says jobs are queued, but there is no durable queue worker implementation.
- Web accessibility lint rules are enforced at error severity and currently pass: form controls are labelled, interactive elements are reachable by keyboard, and dialogs close with Escape. This is lint-level conformance only — it is not an audit, and no assistive-technology testing with real users has been done.

## Definition of production-ready

“Production-ready” is not a single status for the repository. Each externally exposed capability must pass the constitution release gates, its security review, automated tests, operational ownership, failure-mode verification, and claim review.

## Update rule

Change a row only when evidence changes. A design, TODO, route name, UI control, or environment variable is not evidence that an end-to-end capability works.
