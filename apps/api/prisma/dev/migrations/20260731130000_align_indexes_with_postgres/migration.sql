-- Align the SQLite development database with the PostgreSQL target schema.
--
-- The baseline migration was generated from an earlier schema and never created
-- these three indexes, so the two engines disagreed on query shape. Filtering a
-- timeline by year or country did a full scan locally while the PostgreSQL
-- schema declared an index for it — the kind of difference that only shows up
-- once there is enough data to hurt.
--
-- Index names follow Prisma's convention (<table>_<column>_<column>_idx), which
-- matches memories_vault_id_memorized_at_idx in the baseline migration.

-- CreateIndex
CREATE INDEX "memories_vault_id_year_blind_index_idx" ON "memories"("vault_id", "year_blind_index");

-- CreateIndex
CREATE INDEX "memories_vault_id_country_blind_index_idx" ON "memories"("vault_id", "country_blind_index");

-- CreateIndex
CREATE INDEX "audit_logs_target_id_occurred_at_idx" ON "audit_logs"("target_id", "occurred_at");
