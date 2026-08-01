# System Architecture

Status: Current-state record with target constraints
Last reviewed: 2026-07-31

## Current system

EchoVault is an npm-workspace monorepo with four applications and two shared packages.

```text
Web (Next.js) ───────┐
Mobile (Expo) ───────┼──> API (Fastify / TypeScript) ──> Prisma database
                     │                 │                ├─> object storage
                     │                 │                ├─> Keycloak/JWKS
                     │                 │                └─> Redis (intended)
                     │                 └──> AI service (FastAPI / Python)
                     │                                  ├─> transcription worker
                     │                                  └─> narration worker
                     └────────────────────────────────────────────────────
```

### Components

| Component | Current responsibility | Status |
|---|---|---|
| `apps/web` | Local-development signup/session, capture UI, timeline, memory detail, and concept surfaces. | Partial |
| `apps/mobile` | React Native capture/timeline/player demonstration. | Prototype |
| `apps/api` | Vault, memory, family, media, narration routes; authorization middleware; Prisma access. | Partial |
| `apps/ai` | Authenticated queue-shaped HTTP endpoints and worker skeletons. | Prototype |
| `packages/crypto-core` | HMAC blind indexes, metadata signatures, tokens, and URL token helpers. | Partial; not content encryption |
| `packages/shared-types` | Shared domain and API TypeScript types. | Partial; not consistently consumed |

## Persistence

The production Prisma schema targets PostgreSQL. The repository also contains a SQLite development database and a SQLite-flavored initial migration created by an earlier local-development path. These are not one coherent migration history and must be reconciled before production deployment.

Current domain records are:

- User
- Vault
- VaultMember
- Memory
- MediaItem
- Narration
- AuditLog

Collections, albums, people, relationships, transcripts, embeddings, share grants, consent records, notification preferences, and key envelopes are not first-class persisted models today.

## Current request and data flows

### Web local-development flow

1. The browser stores a development session and vault identifier in `localStorage`.
2. Requests include a fixed development header accepted only when `NODE_ENV` is not production.
3. Titles, names, locations, and story content are currently created as plaintext by the web client.
4. Development media routes write files to the local filesystem and mark memories ready without an AI pipeline.

This flow is useful for local product development. It is not evidence of production authentication, encrypted content, durable media processing, or zero knowledge.

### Intended production media flow

1. An authenticated member creates a memory.
2. The API authorizes membership and returns a presigned object-storage upload URL.
3. The client uploads to S3-compatible storage.
4. The client confirms the upload; the API checks object existence and updates usage.
5. Authorized reads receive time-limited signed URLs.

The routes exist, but the complete production flow and deletion lifecycle require integration verification.

### AI flow

The API can request narration from the AI service, and the AI service validates an API key. Durable queuing, transcript storage, model execution, callbacks, retries, and encryption/key handling are not implemented.

## Trust boundaries

The design must explicitly account for:

- user device and browser runtime;
- public web origin;
- API identity and authorization boundary;
- identity provider;
- database administrators and support access;
- object-storage operators and signed URLs;
- queue and cache infrastructure;
- AI workers and model artifacts;
- logging, monitoring, backups, exports, and incident tooling;
- public share recipients.

## Target constraints

- A client-side content-encryption protocol requires a reviewed ADR and threat model.
- Key creation, storage, family sharing, rotation, revocation, recovery, and device loss must be designed together.
- AI cannot be described as operating on zero-knowledge content until its trusted execution and key access model is resolved.
- Search must state whether it leaks equality, frequency, chronology, relationship, or embedding information.
- Metadata must be classified; “encrypted content” does not make all surrounding metadata private.
- Object deletion, derived-artifact deletion, backup expiry, and share revocation must form one lifecycle.

## Required future ADRs

- client encryption and key hierarchy;
- family key distribution and recovery;
- production database and migration baseline;
- durable job queue and AI callback protocol;
- search under the selected privacy model;
- share-link grants for encrypted media;
- backup encryption and disaster recovery;
- audit-event storage and retention.
