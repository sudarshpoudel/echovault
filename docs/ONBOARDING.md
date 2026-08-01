# Onboarding

Status: Active
Last reviewed: 2026-07-31

For anyone opening this repository for the first time. Read it end to end — it is
deliberately short.

## 1. Get it running

Install **Node.js 20 or newer** from [nodejs.org](https://nodejs.org). Nothing else.
No Docker, no Python, no database server, no virtual environment.

```bash
make start
```

That installs dependencies, creates a local SQLite database, and runs both servers.
First run takes a few minutes; after that it is seconds. Open
**http://localhost:3001** and stop everything with Ctrl-C.

If `make` is unavailable, `node scripts/start.mjs` does the same thing.

| Command | What it does |
|---|---|
| `make start` | Everything. Use this. |
| `make dev-api` / `make dev-web` | One server at a time, when you want separate logs |
| `make dev-db` | Reapply migrations and regenerate the Prisma client after a schema change |
| `make check` | The claim and schema-parity gates CI runs |
| `make test` | Test suites |

## 2. Five things that will surprise you

Read these before filing a bug.

1. **There is no login.** Local development uses a fixed identity injected by the API.
   Every browser session is the same person. Real authentication (Keycloak OIDC) exists
   on the API side but no client implements it.
2. **Content is stored readable.** Fields named `encryptedTitle`, `encryptedName`, and
   `encryptedDisplayName` contain plain text. The name describes the target design, not
   current behaviour. See
   [ADR-0003](decisions/ADR-0003-gate-zero-knowledge-claims.md). Do not treat a field
   name as evidence of a security property, and do not put irreplaceable or sensitive
   memories in this build.
3. **The AI service is not running and is a skeleton.** Narration and transcription
   return a clear 501. That is expected, not a broken install.
4. **`/legacy` is switched off.** The composer is gated behind
   `NEXT_PUBLIC_ENABLE_LEGACY_PROTOTYPE` and defaults to off, because the flow collects
   a final message to a family member and does not save it. Turning it on is a product
   decision requiring an ADR, not a config change.
5. **Local development runs SQLite; production targets PostgreSQL.** Two schemas,
   deliberately: `apps/api/prisma/dev/schema.prisma` and
   `apps/api/prisma/schema.prisma`. `make check` fails if they drift apart. This has
   already caught a real bug — an enum value that SQLite accepted and PostgreSQL would
   have rejected.

## 3. What is actually built

Do not infer capability from a route name, a UI control, or an environment variable.
[Implementation Status](status/IMPLEMENTATION_STATUS.md) is the operational truth
document and is kept honest on purpose. Read it before estimating anything.

Roughly: capture, timeline, playback, editing, and deletion work. Encryption,
production authentication, AI processing, backups, sharing, and deployment do not.

## 4. Before you open a pull request

```bash
npm run typecheck --workspaces
make check
make test
```

`make check` runs two gates that are easy to trip and important not to bypass:

- **Claim check** — the constitution lists terms requiring review before they reach
  customer-facing text ("zero knowledge", "forever", "permanent", and others). If you
  add one, either reword it, write the sentence that discloses the limitation, or record
  a reviewed exception in `docs/claims/allowlist.json` with an owner and an expiry date.
  Adding an exception is a claim review. It is meant to cost something.
- **Schema parity** — the SQLite and PostgreSQL schemas must match apart from
  enum→String and Decimal→Float.

**Before your first contribution:** this repository is proprietary and
contributions are accepted only under a written IP agreement — an engagement
agreement for employees and contractors, or a CLA for outside contributors. See
[ADR-0005](decisions/ADR-0005-licensing-and-contributor-ip.md). No outside pull
request can be merged until that exists.

Commit messages follow Conventional Commits (`feat(scope): …`, `fix(scope): …`) because
CI enforces the format on pull requests.

## 5. How decisions get made

Material decisions — anything touching trust boundaries, persistence, cryptography,
identity, or public contracts — are recorded as
[ADRs](decisions/README.md) rather than settled in chat. Anyone can challenge an
accepted ADR with evidence; seniority does not substitute for evidence.

The obligations those decisions answer to are in
[CONSTITUTION.md](../CONSTITUTION.md). It is short and it is not decoration — the claim
check, the release gates, and the status vocabulary all come from it.

## 6. Where to read next

| Question | Document |
|---|---|
| What is built, really? | [Implementation Status](status/IMPLEMENTATION_STATUS.md) |
| How is it put together? | [System Architecture](architecture/SYSTEM_ARCHITECTURE.md) |
| What are the security gaps? | [Security and Privacy](security/SECURITY_AND_PRIVACY.md) |
| How do we write and review changes? | [Engineering Standards](engineering/ENGINEERING_STANDARDS.md) |
| What does this word mean here? | [Glossary](GLOSSARY.md) |
| Why was it done this way? | [Decisions](decisions/README.md) |
| What are we building next? | [Roadmap](product/ROADMAP.md) |
| How do I report a security issue? | [Security Policy](../SECURITY.md) |
| Who owns this code? | [LICENSE](../LICENSE) and [ADR-0005](decisions/ADR-0005-licensing-and-contributor-ip.md) |

## 7. Switching to Docker and PostgreSQL later

The SQLite path exists because it is fast and needs nothing installed. It is not the
target. When you move to the containerised stack:

```bash
make db-baseline    # generates the PostgreSQL baseline — no server required
docker compose up -d
make db
```

`docker compose` runs dependencies only — PostgreSQL, Redis, MinIO, Keycloak. Application
code runs natively. Containerising the dev loop itself costs file-watching speed and
debugger attach for very little benefit; the Dockerfiles in `infra/docker/` are for
production images.
