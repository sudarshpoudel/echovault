# Security and Privacy

Status: Pre-production security baseline
Last reviewed: 2026-07-31

## Critical status statement

EchoVault does **not yet implement verified end-to-end or zero-knowledge content encryption**. The current web development flow sends readable titles, names, locations, and story content to the API. Customer-facing claims must not describe the target encryption design as completed behavior.

This document records current controls and known gaps. It is not a certification or production-readiness approval.

## Protected assets

- original audio, video, photos, documents, and written stories;
- titles, transcripts, translations, summaries, and narrations;
- identity, family membership, relationship, minor, death, and guardian data;
- location, chronology, access patterns, share grants, and audit events;
- authentication tokens, API keys, signing keys, encryption keys, and recovery material;
- backups, exports, logs, support tooling, and model-processing artifacts.

## Current controls

- Fastify security headers and restrictive CORS configuration.
- JWT signature, issuer, audience, and algorithm validation against Keycloak JWKS.
- Role-aware vault membership checks on primary API modules.
- Global rate limiting and request schemas on primary routes.
- Structured logging with a typed safe context and redaction paths.
- Time-limited S3 presigned upload and download URLs in the intended storage flow.
- HMAC-based blind indexes scoped by vault.
- Constant-time comparison for signed tokens and the AI service API key.
- API privacy-regression tests for authentication and response hardening.
- Local services bound to loopback addresses in the development stack.

These controls are valuable but do not collectively establish zero knowledge, end-to-end encryption, secure deletion, or production readiness.

## Known high-priority gaps

1. **No client content encryption:** Web values populate `encrypted*` fields without encryption.
2. **No defined key lifecycle:** Device enrollment, family sharing, recovery, revocation, rotation, and loss are unresolved.
3. **Development-only media paths:** Direct local upload, cover, and share routes bypass the production media design. They now require authentication, and local media is served only against a signed token bound to a single object. The unauthenticated text-content route was removed. These remain development paths, not production controls.
4. **Incomplete deletion:** Memory deletion now removes stored objects before database rows and reclaims the vault storage quota (ADR-0004). Derived AI artifacts, share tokens, backups, log retention, and vault- or account-level deletion are still not covered.
5. **AI processing is a skeleton:** Trusted execution, decryption authority, temporary artifacts, callbacks, retries, and derived-data deletion are unresolved.
6. **Audit persistence is incomplete:** An `AuditLog` model exists, while application audit calls primarily emit structured logs.
7. **Share links are development-only:** Tokens are stored in a local JSON file. The public share view now returns signed media URLs instead of raw storage keys, but revocation, expiry enforcement beyond the token record, and the relationship to encrypted content are unresolved.
8. **Authentication clients are incomplete:** The API supports Keycloak JWT verification, but current web and mobile applications do not implement production OIDC sessions.
9. **Migration histories conflict:** Resolved in shape. The SQLite development schema and migrations live in `apps/api/prisma/dev/`, the PostgreSQL baseline is generated from the schema by `apps/api/db-baseline.mjs`, and `scripts/check-schema-parity.mjs` fails CI when the two schemas diverge. Neither path has been executed here.
10. **Dependency evidence is stale:** The stale committed audit report was untracked. `npm audit` in CI is now the only source of dependency evidence, and it has not yet been run in a hosted environment.
11. **Backup and restore are undefined:** There is no approved retention, RPO, RTO, restore exercise, or cryptographic backup model.
12. **Minor and legacy policies are not enforced end to end:** Some flags and UI concepts exist without a complete policy engine or consent record.

## Threat model questions that must be answered

- What can an attacker learn from database and object-store snapshots?
- What can an EchoVault administrator or compromised service account access?
- What happens when one family member or device is compromised?
- How are removed members prevented from reading new and old content?
- Can share recipients copy or retain plaintext after revocation, and how is that disclosed?
- What metadata remains observable under the chosen encryption design?
- How are malicious media files validated and isolated?
- Can generated voice or text misrepresent a living or deceased person?
- How are model prompts, caches, temporary files, and telemetry prevented from retaining content?
- What happens when users lose all key-bearing devices?

## Required gates before external production use

- Complete a system threat model and privacy impact assessment.
- Approve the content-encryption and key-management ADRs.
- Implement production authentication in supported clients.
- Remove or compile out development bypasses and routes from production artifacts; test that invariant.
- Verify authorization for every record and media path, including public sharing.
- Implement malware/content-type validation and resource limits for uploads.
- Implement idempotent deletion across database, object storage, derived AI data, shares, and backup policy.
- Establish secrets management, rotation, dependency scanning, SAST, and artifact provenance.
- Define audit retention and protected access to audit events.
- Perform independent penetration testing after the architecture stabilizes.
- Validate export, restore, account recovery, and security incident procedures.
- Review all customer-facing privacy, durability, and AI claims against evidence.

## AI and synthetic-media rules

- Source recordings remain distinguishable from synthesized output.
- Voice cloning is opt-in, purpose-limited, revocable, and research-gated.
- Posthumous synthesis requires documented authority and special review.
- Generated facts require grounding in available source material and visible provenance.
- Quality evaluation must include supported languages and culturally sensitive failure analysis.
- Private content is not training data by default.

## Incident principles

EchoVault must be able to identify an incident owner, preserve evidence, contain access, rotate affected credentials, assess content and metadata exposure, notify affected people as required, recover safely, and publish corrective actions. Specific runbooks and notification windows must be approved before production launch.
