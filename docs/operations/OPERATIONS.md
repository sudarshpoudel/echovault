# Operations

Status: Local development implemented; production operating model planned
Last reviewed: 2026-07-31

## Current supported environment

The repository defines a local development stack:

- Fastify API on port 3000;
- Next.js web application on port 3001;
- FastAPI AI service on port 8001;
- PostgreSQL, Redis, MinIO, and Keycloak through Docker Compose;
- an alternative SQLite and local-filesystem development mode.

The alternative modes are not equivalent. SQLite/local media/dev authentication must not be used to infer PostgreSQL, S3, Keycloak, or production AI behavior.

Local setup is not yet reproducible from a clean clone: the no-Docker path depends on ignored/generated configuration, while the Docker path lacks Keycloak realm bootstrap and has an inconsistent Prisma migration baseline. Until those issues are resolved and tested, local operation is best-effort rather than a supported developer-service commitment.

## Environment policy required before launch

At minimum, EchoVault needs isolated development, test, staging, and production environments with:

- separate identities, credentials, databases, buckets, queues, encryption keys, and logs;
- no production content in development or CI;
- controlled promotion of versioned, scanned artifacts;
- infrastructure change review and rollback;
- least-privilege human and service access;
- documented data residency and retention.

## Service objectives

No production service-level objective is approved yet. Before external beta, owners must define and instrument:

- API and capture availability;
- upload completion and retry success;
- playback and signed-URL success;
- queue delay and AI job completion;
- data durability and restore success;
- export completion;
- authorization and privacy regression rates.

Targets should follow observed user needs and architecture capacity. An unmeasured availability promise is not an SLO.

## Observability baseline

Required telemetry includes request IDs, service/version, latency, status, dependency health, queue age, retry counts, storage operations, and security events. It must exclude memory content, transcripts, raw location, credentials, private media URLs, and unnecessary identity data.

Alerts require an owner, user impact description, response action, and noise review. Dashboards without response ownership are not an operating system.

## Deployment baseline

- Reproducible dependency installation and builds.
- Automated tests and privacy/security gates before promotion.
- Immutable image or artifact identifiers.
- Database migration compatibility and rollback/forward strategy.
- Health, readiness, and dependency checks.
- Progressive rollout or equivalent blast-radius control.
- Fast rollback that does not corrupt schema or encrypted data.
- Recorded approver and change provenance.

The current CI workflow is an intention that requires execution validation; repository path assumptions, coverage targets, external services, and dependency results must be tested in the actual GitHub environment.

## Backup and recovery

Production launch is blocked until the company approves:

- data classification and backup scope;
- backup frequency and retention;
- geographic and account isolation;
- backup encryption and key separation;
- recovery point objective (RPO);
- recovery time objective (RTO);
- restore verification cadence;
- deletion propagation and legal holds;
- provider-exit and bulk-export procedures.

Restore exercises must prove that database records, object metadata, content, permissions, and cryptographic material remain mutually consistent. If users exclusively hold content keys, recovery limitations must be explicit and tested.

## Incident response

Before production, maintain runbooks for:

- compromised credentials or signing keys;
- unauthorized vault or media access;
- object-store exposure;
- destructive database or migration events;
- corrupted or missing media;
- malicious uploads;
- AI content retention or inappropriate synthesis;
- identity-provider outage;
- regional or provider failure;
- accidental deletion and failed restore.

Each incident requires severity, commander, communication owner, evidence handling, containment, recovery, notification analysis, and a blameless corrective-action review.

## Capacity and cost

Audio, video, AI inference, egress, backup retention, and long-lived storage dominate likely cost. Cost controls must not silently reduce durability or quality. Unit economics should be measured per preserved and retrieved memory, not only per account.
