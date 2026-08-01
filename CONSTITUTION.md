# EchoVault Company Constitution

Version: 1.3
Originally created: 2025
Ratified: 2026-07-31
Owner: Darsan Poudel
Status: Active

## Purpose

This constitution defines the durable obligations of EchoVault. It governs product, engineering, design, operations, data use, and AI behavior.

It is intentionally separate from the current architecture and roadmap. Those documents change frequently; these obligations should not.

Applicable law and binding regulatory obligations take precedence. Within EchoVault, this constitution takes precedence over roadmaps, specifications, architecture decisions, and implementation convenience. A conflicting decision must be changed or recorded as a time-bounded exception.

## Mission

EchoVault helps people preserve and pass on the voices, stories, context, and history of those they love.

The product is not merely file storage. It is a private, durable, human archive designed to remain understandable and portable across generations.

The tagline **Where Memories Live Forever** expresses the aspiration. It is not a technical durability guarantee. Product and legal claims must describe only commitments EchoVault can demonstrate.

## Non-negotiable principles

### 1. People own and control their memories

- EchoVault does not claim ownership of user content.
- People must be able to export and delete their data, subject only to clearly disclosed legal or shared-vault constraints.
- Product design must avoid lock-in, coercive retention, and dark patterns.
- Business incentives must not depend on exploiting private memory content.

### 2. Privacy is an architectural property

- Privacy claims must be supported by the actual data flow, key lifecycle, logs, backups, support tools, and operational access model.
- A field name, database setting, or storage-provider encryption option is not proof of end-to-end or zero-knowledge encryption.
- EchoVault must minimize the plaintext, metadata, credentials, and identifiers available to every service.
- Private content must not be used to train models unless the person gives separate, informed, revocable consent.

### 3. Consent, dignity, and context come first

- Recording, sharing, synthesis, and voice cloning require clear authority and appropriate consent.
- Memories involving minors, vulnerable people, or deceased people require heightened safeguards.
- Bereavement and legacy experiences must be designed with clinical, legal, cultural, and accessibility review appropriate to their risk.
- EchoVault must preserve attribution and distinguish a person's words from summaries, translations, reconstructions, and generated content.

### 4. AI assists; people remain in control

- AI output must be labeled when a reasonable person could mistake it for authentic human content.
- AI must not silently invent biographical facts, alter source memories, or impersonate a person.
- People must be able to review, correct, reject, regenerate, or disable AI-derived output.
- High-impact AI features require evaluation for accuracy, cultural harm, consent, privacy, and abuse before release.

### 5. Security and reliability are release requirements

- Authentication, authorization, encryption, key management, input validation, rate limiting, auditability, dependency management, and incident response are part of the feature—not follow-up work.
- Sensitive changes require a threat model and adversarial review proportional to their risk.
- Recovery procedures must be tested, not merely documented.
- Known critical risks cannot be hidden behind aspirational language or a roadmap label.

### 6. Durability must be measurable

- EchoVault must define retention, redundancy, backup, recovery, migration, and export behavior for every supported environment.
- Recovery point and recovery time objectives must be approved before production launch.
- EchoVault must never promise recovery that the cryptographic design makes impossible.
- Format portability and verified export are part of long-term preservation.

### 7. The experience must respect real families

- Core capture, playback, retrieval, export, and consent flows must be accessible and understandable without technical expertise.
- The product must support linguistic and cultural diversity without treating one family structure or geography as the default.
- Emotional design may be warm; it must never manipulate grief, fear, or urgency.

### 8. Ship in honest stages

- Every capability is labeled as verified, partial, prototype, planned, research, or blocked.
- Demonstrations and local-development shortcuts must not be represented as production controls.
- The smallest trustworthy product is preferable to a broad product whose promises exceed its implementation.
- Experimental work must have an owner, exit criteria, and a path to removal.

### 9. Trust is earned through evidence

- Public claims must be traceable to tests, controls, measurements, or reviewed designs.
- Incidents and material limitations must be handled transparently.
- Metrics may improve the product, but they may not override consent, dignity, privacy, or user control.

## Product claim standard

The following terms require explicit review before use in customer-facing material:

- zero knowledge
- end-to-end encrypted
- anonymous
- private
- secure
- permanent or forever
- unrecoverable
- deleted
- AI-generated in a person's voice

A claim review must identify its scope, evidence, exceptions, responsible owner, and last verification date.

## Release gates

A user-facing feature is not complete until the applicable gates pass:

1. Product intent and success criteria are written.
2. Data collected, derived, retained, shared, and deleted is documented.
3. Authentication, authorization, consent, abuse, and recovery paths are reviewed.
4. Tests cover critical behavior and privacy regressions.
5. Logs and analytics exclude content and unnecessary personal data.
6. Accessibility and failure states are verified.
7. Operational ownership, monitoring, rollback, and incident handling exist.
8. Customer-facing claims match the released implementation.

## Decision governance

- Material technical and product decisions use Architecture Decision Records (ADRs).
- ADRs must include alternatives, tradeoffs, privacy impact, operational impact, and reconsideration triggers.
- A decision may be challenged by anyone using evidence. Seniority does not substitute for evidence.
- Reversible decisions should be made quickly; irreversible or trust-sensitive decisions require deeper review.
- Exceptions to this constitution require an owner, written rationale, risk acceptance, expiry date, and remediation plan.

## Sources of truth

- `CONSTITUTION.md`: durable company obligations.
- `docs/product/`: product strategy and outcome roadmap.
- `docs/architecture/`: current and target system design.
- `docs/engineering/`: engineering and change-management standards.
- `docs/security/`: security, privacy, and threat-model material.
- `docs/operations/`: deployment, reliability, backup, and incident practices.
- `docs/status/IMPLEMENTATION_STATUS.md`: current implementation truth.
- `docs/decisions/`: accepted and proposed decisions.
- `docs/claims/allowlist.json`: reviewed exceptions to the product claim standard, enforced by `scripts/check-claims.mjs` in CI.
- `SECURITY.md`: vulnerability reporting, scope, and safe harbour.
- `LICENSE`: ownership and contribution terms.
- `docs/GLOSSARY.md`: shared meanings for product and trust-sensitive terms.
- Code and automated tests: evidence of implemented behavior, not substitutes for policy.

## Amendments

An amendment must include the reason, affected promises, migration implications, approver, and effective date. Privacy or ownership protections may not be weakened silently.

### Version history

- **1.0 (2025):** Initial constitution.
- **1.1 (2025):** Added AI principles.
- **1.2 (2025):** Expanded architecture, roadmap, and security principles.
- **1.3 (2026-07-31):** Separated durable obligations from changing plans; added claim governance, consent, AI provenance, measurable durability, release gates, and evidence-based decision review.
