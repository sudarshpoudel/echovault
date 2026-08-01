# EchoVault

> *Where Memories Live Forever*

EchoVault is an early-stage family memory platform for capturing voices, stories,
photos, and context in a shared archive. The long-term product direction includes
private multilingual narration, durable preservation, family collaboration, and
carefully governed legacy experiences.

The repository is a development implementation, not a production service. Client-side
content encryption, a production authentication flow, durable AI processing, backup
and recovery, and production operations are not yet complete. Do not use this build
for irreplaceable or sensitive memories.

## Project governance

- [Onboarding](docs/ONBOARDING.md) — start here on your first day
- [Project constitution](CONSTITUTION.md)
- [Security policy](SECURITY.md) — how to report a vulnerability, and what is already known
- [Licence](LICENSE) — proprietary, all rights reserved ([ADR-0005](docs/decisions/ADR-0005-licensing-and-contributor-ip.md)) — durable mission, principles, claim rules,
  release gates, and decision authority
- [Documentation index](docs/README.md) — map of the repository's source-of-truth
  documents
- [Implementation status](docs/status/IMPLEMENTATION_STATUS.md) — what is verified,
  partial, a prototype, planned, or blocked
- [Security and privacy](docs/security/SECURITY_AND_PRIVACY.md) — current controls,
  gaps, threats, and production gates
- [Engineering standards](docs/engineering/ENGINEERING_STANDARDS.md) — how changes
  are designed, reviewed, tested, migrated, and documented
- [Product roadmap](docs/product/ROADMAP.md) — outcome-based sequencing, not a
  delivery promise

Trust-sensitive product statements must follow the evidence standard in the
constitution. A field or function named `encrypted*` is not proof that the client
encrypted its value.

## Repository map

```text
echovault/
├── apps/
│   ├── api/          Fastify REST API (Node.js and TypeScript)
│   ├── web/          Next.js web application
│   ├── mobile/       Expo and React Native prototype
│   └── ai/           FastAPI AI service skeleton
├── packages/
│   ├── crypto-core/  Blind-index, HMAC, and signed-URL primitives
│   └── shared-types/ Shared TypeScript contracts
├── infra/docker/     Container definitions
├── docs/             Product, architecture, security, operations, status, and ADRs
└── CONSTITUTION.md   Governing project principles
```

## Current development scope

The most complete path is the local web application backed by the Fastify API. It
includes development flows for creating a vault, capturing and retrieving memories,
timelines, family views, time locks, sharing, and local media storage. Several screens
are product prototypes and do not persist or enforce everything their interface
describes.

Important boundaries:

- The web client currently sends readable titles and display names in API fields named
  `encryptedTitle`, `encryptedName`, and `encryptedDisplayName`.
- The no-Docker development path uses a fixed development identity and local storage.
- The AI endpoints and workers are scaffolds; transcription and narration models are
  not wired into a durable processing pipeline.
- The mobile application is a UI prototype with sample data, not a production client.
- The checked-in Prisma migration history identifies SQLite while the primary schema
  targets PostgreSQL. Reconcile and validate the baseline before relying on migrations.

See [System Architecture](docs/architecture/SYSTEM_ARCHITECTURE.md) for component and
trust-boundary details.

## Prerequisites

- Node.js 20 or newer
- npm
- Python 3.12 for the intended ML dependency path
- Docker Desktop for the containerized infrastructure path

## Local development

### Fastest path — SQLite, no Docker

Install Node.js 20 or newer, then from the repository root:

```bash
make start
```

That installs dependencies, creates the local SQLite database, and runs the API
(`:3000`) and web app (`:3001`) together. Open http://localhost:3001 and stop both
with Ctrl-C. It also creates `apps/api/.env.local` on first run and generates a
`VAULT_SIGNING_KEY` into it; that file is gitignored.

New to the project? Read [docs/ONBOARDING.md](docs/ONBOARDING.md) first — it covers
the five things about this build that surprise people.

This path uses a fixed development identity instead of real authentication, and it
stores readable content. Do not put irreplaceable memories in it. To remove the local
database and uploaded media afterwards: `cd apps/api && node restore-docker.mjs`.

### Infrastructure-backed path

Install the JavaScript dependencies from the repository root:

```bash
npm install
```


Copy the example environment file and replace every `CHANGE_ME` value. For local
MinIO, the compose file defines `http://127.0.0.1:9000`, access key `minioadmin`, and
secret `minioadmin_dev_only`. Generate `VAULT_SIGNING_KEY` with the command documented
in `.env.example`.

```bash
cp .env.example .env
docker compose up -d
docker compose ps
```

The compose stack starts PostgreSQL, Redis, MinIO, and Keycloak on loopback interfaces.
Keycloak still requires an `echovault` realm and matching client configuration; the
compose file does not import them automatically.

Generate the PostgreSQL baseline migration, then apply it:

```bash
make db-baseline                       # writes apps/api/prisma/migrations/0000_init/
cd apps/api && npx prisma migrate deploy
```

`make db-baseline` uses `prisma migrate diff --from-empty`, so it needs no running
PostgreSQL. Review the generated SQL and commit it; after that, add changes as new
migrations rather than regenerating.

The SQLite development schema and its migrations live separately in
`apps/api/prisma/dev/`, so the two histories no longer collide. `make check` (also a
CI gate) fails if they drift apart.

### Application processes

Once the selected database and environment are configured:

```bash
# Terminal 1: API on http://localhost:3000
cd apps/api
npm run dev:docker      # `npm run dev` is the local SQLite path

# Terminal 2: web application on http://localhost:3001
cd apps/web
npm run dev
```

The API health endpoint is `http://localhost:3000/health`.

The no-Docker launcher is `apps/api/dev-local.mjs` (wrapped by `make dev-api`). It
bootstraps `apps/api/.env.local` from `apps/api/.env.local.example` and uses the
committed SQLite schema in `apps/api/prisma/dev/`.

### AI service skeleton

```bash
cd apps/ai
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn src.main:app --host 127.0.0.1 --port 8001 --reload
```

Windows activation and invocation differ by shell. Required AI and object-storage
variables are listed in `.env.example`. A running service exposes scaffold endpoints;
it does not by itself enable Whisper transcription or Coqui narration.

### Mobile prototype

```bash
cd apps/mobile
npx expo start
```

## Quality commands

Run commands that match the area changed:

```bash
npm test --workspaces
npm run typecheck --workspaces
npm run lint --workspaces
npm run build --workspaces

cd apps/api && npm run test:privacy
cd apps/ai && python -m pytest tests/ -v
```

Passing tests establish only the properties they assert. They do not establish
end-to-end encryption, production readiness, durability, or regulatory compliance.

## Architecture

```text
Web / mobile clients
        |
        v
Fastify API ---- PostgreSQL
    |  |  |----- Redis
    |  |-------- S3-compatible object storage
    |----------- Keycloak
    |
    `----------- FastAPI AI service (prototype boundary)
```

Fastify is the primary application API. FastAPI is reserved for Python-native ML
workloads. This boundary is recorded in
[ADR-0002](docs/decisions/ADR-0002-service-language-boundaries.md).

## Security posture

Implemented controls include loopback binding in local compose configuration, guarded
development-auth bypasses, authorization checks on primary API resources, signed-URL
and blind-index primitives, structured-log redaction, and security-focused tests.

This is not yet a verified zero-knowledge or end-to-end encrypted system. Required
work includes a reviewed client cryptosystem and key lifecycle, authenticated
production clients, storage deletion verification, persistent audit evidence,
dependency remediation, backup and restore tests, and operational incident readiness.
See [Security and Privacy](docs/security/SECURITY_AND_PRIVACY.md).

## Contribution and decisions

Use focused branches and conventional commits where practical:

```bash
git checkout -b feat/short-description
git commit -m "feat(scope): concise description"
```

Changes that materially affect privacy, cryptography, data durability, identity,
service boundaries, public APIs, or irreversible data behavior require an Architecture
Decision Record under `docs/decisions/`. Every material change must update the relevant
source-of-truth document in the same pull request.

The complete change, review, compatibility, testing, and definition-of-done policy is
in [Engineering Standards](docs/engineering/ENGINEERING_STANDARDS.md).

## Ownership

EchoVault is an independent project created by Suju Sapkota & Darsan Poudel. No cloud-provider or
third-party affiliation is implied.

## Shortcut for kanchu (Read Makefile, CONSTITUTION.md, SECURITY.md)
To start the app, first create a folder named Echovault in desktop, use the folder as repo destination and run below commands in your VS code terminal:

cd ~/Desktop/Echovault/echovault
make start


## Later when you are on echovault folder you can just run
make start

#Then this is the link for local host
http://localhost:3001
