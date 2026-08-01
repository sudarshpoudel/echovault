# ADR-0003: Gate Zero-Knowledge Claims on Evidence

Status: Accepted
Date: 2026-07-31

## Context

Repository and product copy describe EchoVault as zero knowledge and client-side encrypted. Current clients send readable content to the API, and no complete content-key lifecycle exists. Continuing to state the target design as current behavior creates material trust and legal risk.

## Decision

Treat end-to-end and zero-knowledge encryption as planned until all of the following are true:

1. A reviewed threat model and key-hierarchy ADR exist.
2. Supported clients encrypt covered data before it crosses the declared trust boundary.
3. Server, storage, logging, backup, export, sharing, search, recovery, and AI flows are verified against the design.
4. Automated tests demonstrate that plaintext covered by the claim is not transmitted or stored outside permitted boundaries.
5. Independent security review validates the claim and its exceptions.
6. Customer-facing language states the exact scope and limitations.

## Alternatives considered

- **Keep aspirational claims during development:** rejected because users cannot distinguish intention from current protection.
- **Call storage-provider encryption zero knowledge:** rejected because provider/server-controlled encryption does not remove server access.
- **Remove the privacy goal:** rejected because user-controlled privacy remains central to the product thesis.

## Consequences

- Current documentation and product copy require correction.
- Some AI and search designs may be constrained or require explicit opt-in trust models.
- Development may move more slowly, but future claims will be defensible.
- Field names such as `encryptedTitle` cannot be treated as evidence.

## Reconsideration triggers

The evidence checklist may be refined after cryptographic and legal review. The requirement that claims match actual behavior is not subject to removal.
