# EchoVault 🎙

> *Where Memories Live Forever*

A privacy-first family memory preservation platform. Record voices, attach photos, generate AI narrations in 20+ languages including Nepali, and preserve them forever — encrypted so only your family can ever read them.

---

## What's Inside

```
echovault/
├── apps/
│   ├── api/          — Fastify v5 REST API (Node.js / TypeScript)
│   ├── web/          — Next.js 16 web app
│   ├── mobile/       — Expo / React Native mobile app (iOS + Android)
│   └── ai/           — FastAPI AI service (Whisper transcription + Coqui TTS narration)
├── packages/
│   ├── crypto-core/  — Zero-knowledge crypto primitives (blind indexes, HMAC, signed URLs)
│   └── shared-types/ — Shared TypeScript types across all packages
└── infra/
    └── docker/       — Production Dockerfiles (Red Hat UBI, non-root)
```

---

## Do You Need Accounts / External Services?

**For local development — NO.** Everything runs on your machine via Docker:

| Service | What it does | Runs via Docker? |
|---|---|---|
| PostgreSQL | Database | ✅ Yes — `docker compose up` |
| Redis | Job queue & rate limiting | ✅ Yes — `docker compose up` |
| MinIO | S3-compatible file storage (audio, photos) | ✅ Yes — `docker compose up` |
| Keycloak | Login / authentication | ✅ Yes — `docker compose up` |

**You only need external accounts when deploying to production (later):**
- A cloud provider for PostgreSQL (e.g. Neon, Supabase, or any PostgreSQL host)
- An S3-compatible storage provider (Cloudflare R2, Backblaze B2, AWS S3, or keep MinIO)
- A server to host the API and AI service

**You do NOT need:**
- An AWS account
- A Google Cloud account
- Any paid service — the entire dev stack is free and self-hosted

---

## Prerequisites

Install these once on your machine:

| Tool | Version | Install |
|---|---|---|
| Node.js | ≥ 20 | https://nodejs.org |
| Python | 3.12 recommended (3.13 for core, 3.12 for ML deps) | https://python.org |
| Docker Desktop | Latest | https://docker.com/products/docker-desktop |

That's it.

---

## Local Development Setup

### 1. Clone and install dependencies

```bash
git clone https://github.com/YOUR_USERNAME/echovault.git
cd echovault
npm install
```

### 2. Copy environment file

```bash
cp .env.example .env
```

The `.env.example` is already pre-filled with values that match the local Docker stack. **No changes needed for local dev.**

### 3. Start the infrastructure (Docker)

```bash
docker compose up -d
```

This starts:
- **PostgreSQL** on `localhost:5432`
- **Redis** on `localhost:6379`
- **MinIO** on `localhost:9000` (S3 API) + `localhost:9001` (browser console)
- **Keycloak** on `localhost:8080` (takes ~60 seconds to start)

Check everything is running:
```bash
docker compose ps
```

### 4. Run database migrations

```bash
cd apps/api
npx prisma migrate dev --name init
cd ../..
```

This creates all the database tables.

### 5. Generate signing key

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

Copy the output and paste it as `VAULT_SIGNING_KEY` in your `.env` file.

### 6. Start the API

```bash
cd apps/api
npm run dev
```

API runs at: `http://localhost:3000`  
Health check: `http://localhost:3000/health`

### 7. Start the web app

In a new terminal:
```bash
cd apps/web
npm run dev
```

Web app runs at: `http://localhost:3001`

### 8. Start the AI service

In a new terminal:
```bash
cd apps/ai
python -m venv .venv
.venv/Scripts/pip install -r requirements.txt   # Windows
# or: .venv/bin/pip install -r requirements.txt  # Mac/Linux

# Set required env vars (copy from .env):
set AI_SERVICE_API_KEY=test-ai-key-not-real
set COS_ENDPOINT=http://localhost:9000
set COS_BUCKET=echovault-media
set COS_ACCESS_KEY_ID=minioadmin
set COS_SECRET_ACCESS_KEY=minioadmin_dev_only

uvicorn src.main:app --host 127.0.0.1 --port 8001 --reload
```

AI service runs at: `http://localhost:8001`

### 9. Start the mobile app

In a new terminal:
```bash
cd apps/mobile
npx expo start
```

Scan the QR code with the **Expo Go** app on your phone ([iOS](https://apps.apple.com/app/expo-go/id982107779) / [Android](https://play.google.com/store/apps/details?id=host.exp.exponent)).

---

## Running Tests

```bash
# All tests at once
npm test --workspaces

# API tests (25 tests — includes 20 privacy regression tests)
cd apps/api && npm test

# Crypto core tests (21 tests — 100% line coverage)
cd packages/crypto-core && npm test

# AI service tests (10 tests)
cd apps/ai && .venv/Scripts/python -m pytest tests/ -v
```

---

## Architecture

```
Mobile App  ──┐
Web App     ──┤──→  API (Fastify)  ──→  PostgreSQL
              │         │           ──→  Redis (job queue)
              │         │           ──→  MinIO (object storage)
              │         │           ──→  Keycloak (auth)
              │         └──→  AI Service (FastAPI)
              │                     ──→  Whisper (transcription)
              │                     ──→  Coqui TTS (narration × 20 languages)
              └─────────────────────────────────────────────
```

**Zero-knowledge design:** Memory content (audio, photos, transcripts) is encrypted client-side before upload. The API server stores only encrypted blobs and blind indexes — it mathematically cannot read your memories.

---

## Security

- All services bind to `127.0.0.1` — never `0.0.0.0`
- JWT authentication via Keycloak OIDC on every API route
- Content encrypted before leaving device
- Blind indexes for searchable fields — no plaintext in database
- Signed URLs for all media (1 hour expiry)
- Privacy regression test suite runs on every commit
- No PII in logs — structured JSON logging with redaction
- Audit log on every vault/memory operation (immutable)

---

## Git Workflow

```bash
# Feature branch
git checkout -b feat/your-feature-name

# Commit (conventional commits)
git commit -m "feat(module): description"
git commit -m "fix(module): description"
git commit -m "chore: description"

# Push
git push origin feat/your-feature-name
```

---

## Environment Variables

See [`.env.example`](.env.example) for a full list with descriptions.

For local dev, copy it to `.env` and only change `VAULT_SIGNING_KEY` (generate with the command above). Everything else works with Docker defaults.

---

## Roadmap

| Phase | What's built |
|---|---|
| **MVP (now)** | Record audio, attach photos, store encrypted, AI narration in 20 languages, family vault, time-lock |
| **V1** | Voice cloning (narration in your parent's actual voice), public family archive sharing, mobile app published to stores |
| **V2** | 100-year data guarantee, estate integration, cultural preservation partnerships |

---

*Built by Darsan Poudel. EchoVault is independent — no cloud provider affiliations.*
