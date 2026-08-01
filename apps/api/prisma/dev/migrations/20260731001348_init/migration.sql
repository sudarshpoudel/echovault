-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "keycloak_id" TEXT NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "vaults" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "owner_id" TEXT NOT NULL,
    "encrypted_name" TEXT NOT NULL,
    "storage_used_bytes" BIGINT NOT NULL DEFAULT 0,
    "is_in_bereavement_mode" BOOLEAN NOT NULL DEFAULT false,
    "guardian_user_id" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "vault_members" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "vault_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'MEMBER',
    "encrypted_display_name" TEXT NOT NULL,
    "is_deceased" BOOLEAN NOT NULL DEFAULT false,
    "deceased_at" DATETIME,
    "joined_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "vault_members_vault_id_fkey" FOREIGN KEY ("vault_id") REFERENCES "vaults" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "vault_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "memories" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "vault_id" TEXT NOT NULL,
    "created_by_user_id" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PROCESSING',
    "encrypted_title" TEXT NOT NULL,
    "is_title_ai_generated" BOOLEAN NOT NULL DEFAULT false,
    "memorized_at" DATETIME NOT NULL,
    "year_blind_index" TEXT,
    "country_blind_index" TEXT,
    "city_blind_index" TEXT,
    "has_gps_consent" BOOLEAN NOT NULL DEFAULT false,
    "encrypted_gps" TEXT,
    "is_minor_tagged" BOOLEAN NOT NULL DEFAULT false,
    "age_lock_type" TEXT,
    "age_lock_date" DATETIME,
    "age_lock_age_years" INTEGER,
    "age_lock_target_user_id" TEXT,
    "transcript_available" BOOLEAN NOT NULL DEFAULT false,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "memories_vault_id_fkey" FOREIGN KEY ("vault_id") REFERENCES "vaults" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "memories_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "media_items" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "memory_id" TEXT NOT NULL,
    "mediaType" TEXT NOT NULL,
    "storage_key" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "file_size_bytes" BIGINT NOT NULL,
    "duration_seconds" INTEGER,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "captured_at" DATETIME,
    "is_canary" BOOLEAN NOT NULL DEFAULT false,
    "canary_fingerprint" TEXT,
    "uploaded_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "media_items_memory_id_fkey" FOREIGN KEY ("memory_id") REFERENCES "memories" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "narrations" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "memory_id" TEXT NOT NULL,
    "language_code" TEXT NOT NULL,
    "storage_key" TEXT NOT NULL,
    "is_voice_clone" BOOLEAN NOT NULL DEFAULT false,
    "confidence_score" REAL,
    "generated_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "narrations_memory_id_fkey" FOREIGN KEY ("memory_id") REFERENCES "memories" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "event_type" TEXT NOT NULL,
    "actor_id" TEXT,
    "target_id" TEXT,
    "target_type" TEXT,
    "request_id" TEXT,
    "ip_hash" TEXT,
    "occurred_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX "users_keycloak_id_key" ON "users"("keycloak_id");

-- CreateIndex
CREATE UNIQUE INDEX "vault_members_vault_id_user_id_key" ON "vault_members"("vault_id", "user_id");

-- CreateIndex
CREATE INDEX "memories_vault_id_memorized_at_idx" ON "memories"("vault_id", "memorized_at");

-- CreateIndex
CREATE UNIQUE INDEX "narrations_memory_id_language_code_key" ON "narrations"("memory_id", "language_code");

-- CreateIndex
CREATE INDEX "audit_logs_actor_id_occurred_at_idx" ON "audit_logs"("actor_id", "occurred_at");
