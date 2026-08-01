-- Store the location the user actually typed.
--
-- Before this migration, `city` / `country` / `countryCode` were accepted by the
-- API, converted into keyed deterministic indexes, and then discarded. The
-- plaintext was never persisted and never returned, so every location a user
-- entered was silently lost and the timeline rendered an empty location label.
--
-- These columns hold readable text. They are sensitive plaintext until client
-- encryption exists (see docs/decisions/ADR-0003-gate-zero-knowledge-claims.md).

-- AlterTable
ALTER TABLE "memories" ADD COLUMN "city" TEXT;
ALTER TABLE "memories" ADD COLUMN "country" TEXT;
ALTER TABLE "memories" ADD COLUMN "country_code" TEXT;
