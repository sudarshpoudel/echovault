# Outcome Roadmap

Status: Active planning framework
Last reviewed: 2026-07-31

This roadmap is ordered by trust dependencies, not marketing breadth. Dates and staffing commitments belong in the planning system, not this document.

## Now: establish a trustworthy foundation

Exit outcomes:

- Customer-facing privacy and durability claims match the product.
- Development bypasses and production authentication paths are unambiguously separated.
- A reviewed encryption and key-management design exists before zero-knowledge implementation work is represented as complete.
- Core web capture, playback, update, deletion, export, and failure behavior is reliable.
- Data deletion covers database records, object storage, derived artifacts, backups, and share tokens according to policy.
- Dependency, CI, test, logging, and configuration baselines are reproducible.
- Backup, restore, incident, and environment policies are defined before external production use.

## Next: make capture and retrieval excellent

Exit outcomes:

- Voice, text, photo, and supported import flows use one consistent media pipeline.
- Timeline, search, metadata, albums, and family context use intentional data models rather than title heuristics.
- Mobile provides a supported capture and playback experience against the same API contracts.
- Accessibility, offline/interrupted capture, upload recovery, and cross-device behavior are verified.
- Export packages contain documented formats and pass restore tests.

## Then: introduce private intelligence

Exit outcomes:

- Transcription and narration workers run through a durable queue with idempotency, retries, observability, and lifecycle controls.
- The privacy model for AI processing is approved and accurately disclosed.
- Transcripts, translations, summaries, and narration preserve provenance and can be corrected or removed.
- Model quality is evaluated across supported languages, including Nepali, before broad claims are made.
- Semantic retrieval is introduced only after resolving its relationship with zero-knowledge encryption.

## Then: support real family collaboration

Exit outcomes:

- Invitations, roles, revocation, and shared-vault access are end-to-end complete.
- Cryptographic key sharing and membership changes have recovery and compromise procedures.
- Minor, guardian, deceased-member, and bereavement rules are enforced by the service rather than UI state.
- Sharing is revocable, scoped, auditable, and compatible with encrypted content.

## Research-gated: legacy and synthetic identity

The following remain research until legal, clinical, safety, consent, and abuse requirements are approved:

- digital inheritance and executor access;
- the Last Memory Protocol;
- memorial or bereavement automation;
- messages to future or unborn recipients;
- voice cloning and posthumous synthesized speech;
- legal archive or long-term preservation guarantees.

## Reconsideration rule

If user research shows that the capture-and-retrieval loop is not valuable without a planned advanced feature, the roadmap may change. The evidence and tradeoff must be recorded; breadth alone is not evidence.
