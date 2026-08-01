# Architecture Decision Records

ADRs preserve why material decisions were made and when they should be challenged.

## Index

| ADR | Status | Decision |
|---|---|---|
| [ADR-0001](ADR-0001-repository-as-source-of-truth.md) | Accepted | Use the repository as the canonical company documentation source. |
| [ADR-0002](ADR-0002-service-language-boundaries.md) | Accepted, provisional | Use Fastify/TypeScript for the primary API and FastAPI/Python for ML workloads. |
| [ADR-0003](ADR-0003-gate-zero-knowledge-claims.md) | Accepted | Gate zero-knowledge and encryption claims on end-to-end evidence. |
| [ADR-0004](ADR-0004-deletion-lifecycle.md) | Accepted, partial implementation | Delete stored objects before database rows; make bereavement mode reversible. |
| [ADR-0005](ADR-0005-licensing-and-contributor-ip.md) | Accepted, pending legal review | Proprietary licence; contributions require a written IP agreement. |

## Required format

Every ADR includes:

- status and date;
- context and decision;
- alternatives considered;
- privacy, security, operational, and product consequences;
- evidence or assumptions;
- reconsideration triggers.

Statuses are Proposed, Accepted, Superseded, Rejected, or Deprecated. “Accepted” does not mean beyond challenge; it means the repository currently operates under that decision.

Use the next sequential number. Do not rewrite an accepted ADR to hide a changed decision—add a superseding ADR.
