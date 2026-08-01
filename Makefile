# EchoVault — Developer Makefile
# Run `make help` to see all commands.
# All commands assume you are in the echovault/ directory.

.PHONY: help start dev dev-db check db-baseline setup up down db test test-api test-ai test-crypto dev-api dev-web dev-ai clean

# ─────────────────────────────────────────────────────────────
# Help
# ─────────────────────────────────────────────────────────────

help:
	@echo ""
	@echo "  EchoVault Developer Commands"
	@echo "  ─────────────────────────────────────────────"
	@echo "  LOCAL DEV (no Docker — start here)"
	@echo "  make start       — Install, migrate, and run the API + web app together"
	@echo "  make dev-api     — Start only the API on port 3000"
	@echo "  make dev-web     — Start only the web app on port 3001"
	@echo "  make dev-db      — Reapply migrations after a schema change"
	@echo "  make check       — Claim + schema-parity gates (same as CI)"
	@echo "  make db-baseline — Generate the PostgreSQL baseline migration (no server needed)"
	@echo ""
	@echo "  DOCKER / PRODUCTION-SHAPED"
	@echo "  make setup       — Full first-time setup (install + infra + migrate)"
	@echo "  make up          — Start Docker infrastructure (Postgres, Redis, MinIO, Keycloak)"
	@echo "  make down        — Stop Docker infrastructure"
	@echo "  make db          — Run database migrations"
	@echo "  make test        — Run all tests"
	@echo "  make test-api    — Run API tests"
	@echo "  make test-ai     — Run AI service tests"
	@echo "  make test-crypto — Run crypto-core tests"
	@echo "  make dev-ai      — Start AI service in dev mode (port 8001)"
	@echo "  make clean       — Remove coverage dirs and dist dirs"
	@echo ""

# ─────────────────────────────────────────────────────────────
# Local dev (no Docker) — the fastest path from a clean clone
# ─────────────────────────────────────────────────────────────

# One command: prerequisites, dependencies, database, then both servers.
start:
	node scripts/start.mjs

# `make dev` is muscle memory for a lot of people — send it to the same place.
dev: start

dev-db:
	@echo "→ Creating/updating the local SQLite database..."
	cd apps/api && node db-dev.mjs

check:
	node scripts/check-claims.mjs
	node scripts/check-schema-parity.mjs

db-baseline:
	cd apps/api && node db-baseline.mjs

# ─────────────────────────────────────────────────────────────
# Setup — Docker path, run once after cloning
# ─────────────────────────────────────────────────────────────

setup:
	@echo "→ Installing Node.js dependencies..."
	npm install
	@echo "→ Starting infrastructure..."
	docker compose up -d
	@echo "→ Waiting for Postgres to be ready..."
	sleep 8
	@echo "→ Generating the PostgreSQL baseline (if missing) and migrating..."
	cd apps/api && node db-baseline.mjs --if-missing && npx prisma migrate deploy
	@echo ""
	@echo "✅ Setup complete!"
	@echo ""
	@echo "Next steps:"
	@echo "  1. Generate VAULT_SIGNING_KEY:"
	@echo "     node -e \"console.log(require('crypto').randomBytes(64).toString('hex'))\""
	@echo "  2. Add it to your .env file"
	@echo "  3. Run: make dev-api"
	@echo ""

# ─────────────────────────────────────────────────────────────
# Infrastructure
# ─────────────────────────────────────────────────────────────

up:
	docker compose up -d
	@echo "✅ Services running:"
	@echo "   PostgreSQL → localhost:5432"
	@echo "   Redis      → localhost:6379"
	@echo "   MinIO      → localhost:9000 (API) | localhost:9001 (console)"
	@echo "   Keycloak   → localhost:8080 (takes ~60s to start)"

down:
	docker compose down

db:
	cd apps/api && npx prisma migrate deploy

# ─────────────────────────────────────────────────────────────
# Tests
# ─────────────────────────────────────────────────────────────

test: test-crypto test-api test-ai
	@echo ""
	@echo "✅ All tests complete"

test-api:
	cd apps/api && npm test

test-crypto:
	cd packages/crypto-core && npm test

test-ai:
	cd apps/ai && .venv/bin/python -m pytest tests/ -v

# ─────────────────────────────────────────────────────────────
# Dev servers
# ─────────────────────────────────────────────────────────────

dev-api:
	cd apps/api && npm run dev:local

dev-web:
	cd apps/web && npm run dev

dev-ai:
	cd apps/ai && uvicorn src.main:app --host 127.0.0.1 --port 8001 --reload

# ─────────────────────────────────────────────────────────────
# Cleanup
# ─────────────────────────────────────────────────────────────

clean:
	rm -rf apps/api/dist apps/api/coverage
	rm -rf apps/web/.next
	rm -rf packages/crypto-core/dist packages/crypto-core/coverage
	rm -rf packages/shared-types/dist
