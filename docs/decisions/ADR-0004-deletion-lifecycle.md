# ADR-0004: Deletion Lifecycle

Status: Accepted, partial implementation
Date: 2026-07-31

## Context

The Glossary defines deletion as "completion of the documented lifecycle for active
records, source media, derived artifacts, shares, caches, logs, and backups," and states
that "deleting only a database row is not proof of complete deletion."

`deleteMemory` deleted database rows only. It never removed stored objects, never
released the vault's storage quota, and in local development the object-delete helper was
an explicit no-op. Every memory a user deleted left its audio and photos readable on disk
indefinitely, while the interface said "Delete Forever." Deletion was also permanently
blocked once bereavement mode was set, because no code path could clear the flag.

Constitution principle 1 requires that people be able to delete their data. This is the
gap between that obligation and the implementation.

## Decision

### 1. Deletion order: storage first, database second

Stored objects are deleted before database rows. If any object cannot be deleted, the
operation fails and the memory remains intact.

The alternative — delete rows first, clean up storage afterwards — loses the storage keys
on failure and produces invisible orphans. For a product whose central promise is that
private content stays private, an orphan the system can no longer see is the worse
failure. We accept a visible, retryable partial state instead.

Object deletion is idempotent: deleting an object that is already gone succeeds, so a
retry after a partial failure can complete.

### 2. Storage accounting is part of deletion

`vault.storageUsedBytes` is decremented in the same transaction as the row deletion, and
clamped at zero because rows predating storage accounting can exceed the recorded total.

### 3. Bereavement mode is reversible

`PATCH /api/v1/vaults/:vaultId/bereavement` sets the flag in either direction, requires
GUARDIAN or OWNER, and audits both transitions. A deletion hold that cannot be lifted is
not a safeguard; it is data lock-in, which principle 1 prohibits.

This is a deliberately simple control. It is not the guardian-approval workflow the
product concept describes, and the interface must not claim that it is.

### 4. Scope not yet covered

This ADR does not implement, and the code must not claim:

- derived AI artifacts (transcripts, translations, narrations produced outside the
  `Narration` table);
- share tokens, which currently live in a development JSON file;
- backups and their expiry;
- log and audit retention;
- object-storage versioning and soft-delete windows in production;
- account-level and vault-level deletion, which have no endpoint at all.

## Alternatives considered

- **Database-first with a background reconciler:** the correct end state, and what a
  deletion journal gives us. Rejected for now because a journal with no worker, no
  retry policy, and no monitoring is a queue that silently fills up. It should land with
  its operational support, not before.
- **Best-effort storage deletion, log failures, report success:** rejected. It reproduces
  the current defect and adds a log line.
- **Soft delete with a restore window:** valuable product behavior, but it is a different
  promise. It cannot be introduced while the interface says content is removed.

## Consequences

- Deletion can now fail with a storage error. Clients must show that error rather than
  optimistically removing the item from the list.
- Deletion latency now depends on the object store.
- A partial failure can leave a memory with missing media. This is visible and retryable.
- Interface copy may say the database record and stored media are removed. It may not yet
  say backups, derived artifacts, or shares are removed.

## Reconsideration triggers

- A deletion journal with a monitored worker exists, making database-first ordering safe.
- Production object storage enables versioning or soft delete, which changes what
  "deleted" means and requires a matching claim review.
- Account deletion or legal retention obligations are introduced.
- Deletion latency becomes a user-visible problem at realistic media volumes.
