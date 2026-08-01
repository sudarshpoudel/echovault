# EchoVault Documentation

The repository is the canonical documentation home. GitHub pages, tickets, presentations, and product copy may point here, but they do not replace it.

## Start here

1. [Onboarding](ONBOARDING.md) — first day, one command, and the landmines
2. [Company Constitution](../CONSTITUTION.md)
3. [Implementation Status](status/IMPLEMENTATION_STATUS.md)
4. [Product Strategy](product/PRODUCT_STRATEGY.md)
5. [Outcome Roadmap](product/ROADMAP.md)
6. [System Architecture](architecture/SYSTEM_ARCHITECTURE.md)
7. [Engineering Standards](engineering/ENGINEERING_STANDARDS.md)
8. [Security and Privacy](security/SECURITY_AND_PRIVACY.md)
9. [Operations](operations/OPERATIONS.md)
10. [Architecture Decisions](decisions/README.md)
11. [Glossary](GLOSSARY.md)

## Status vocabulary

Every material capability uses one of these labels:

| Status | Meaning |
|---|---|
| Verified | Implemented and supported by current evidence such as tests or an inspected production control. |
| Partial | A real implementation exists, but important paths or guarantees are incomplete. |
| Prototype | Demonstrates an interaction or technical direction; not production-ready. |
| Planned | Accepted as desired work but not implemented. |
| Research | Requires unresolved product, legal, safety, or technical discovery. |
| Blocked | Cannot proceed until a named dependency or decision is resolved. |

## Documentation rules

- Describe current and target state separately.
- Link claims to code, tests, ADRs, or operational evidence.
- Do not turn a TODO into a completed feature through wording.
- Record material decisions in an ADR instead of silently rewriting history.
- Update the implementation-status document in the same change that materially changes capability status.
- Review security-sensitive documents before public releases and after material incidents.

## Ownership and review cadence

Until dedicated teams exist, the repository owner is accountable for document accuracy. Ownership should move to named product, security, engineering, and operations leads as the company grows.

- Constitution: after material company-policy decisions; formal version required.
- Implementation status: every material feature or control change.
- Architecture and security: every trust-boundary or data-flow change.
- Engineering standards: after material changes to delivery, review, or quality policy.
- Roadmap: at planning boundaries; outcome changes rather than task-by-task churn.
- Operations: after incidents, recovery exercises, or deployment changes.
