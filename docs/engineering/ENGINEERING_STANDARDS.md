# Engineering Standards

Status: Active baseline
Last reviewed: 2026-07-31

These standards carry the engineering obligations from Constitution v1.2 into a
document that can evolve without mixing delivery practice into company principles.
They apply to product code, infrastructure, data changes, AI systems, and documentation.

## Design before irreversible implementation

- State the user outcome, scope, trust assumptions, failure modes, and non-goals before
  building a material feature.
- Use an ADR for decisions that alter trust boundaries, public contracts, persistence,
  cryptography, identity, service ownership, or difficult-to-reverse behavior.
- Prefer the smallest design that satisfies the requirement and leaves a clear path for
  removal or extension.
- Prototype labels must survive into the interface and documentation; a polished screen
  does not change its status.

## Code quality

- Optimize for readability, explicit behavior, and maintainability over cleverness.
- Keep modules cohesive and make security-relevant control flow easy to inspect.
- Validate input at the boundary and preserve typed contracts across services.
- Do not duplicate trust decisions across clients and services without a named source of
  truth.
- Comments describe current behavior or clearly labeled target behavior. Names such as
  `secure`, `private`, and `encrypted` do not substitute for enforcement.

## Changes and review

- Keep changes focused enough to review and roll back safely. Separate unrelated work.
- Explain intent, risk, user impact, validation, migration behavior, and known gaps in the
  change description.
- Require independent review for trust-sensitive or irreversible changes. Cryptography
  and high-risk security designs require qualified specialist review.
- Resolve high-severity findings or record a time-bounded, owned risk acceptance before
  release.
- Use meaningful commit messages and preserve authorship and decision history.

## Testing and verification

- Test behavior in proportion to user impact and failure cost; critical privacy,
  authorization, deletion, migration, recovery, and consent paths require automated
  regression coverage.
- Include success, denial, malformed input, dependency failure, retry, concurrency, and
  rollback cases where applicable.
- A mocked unit test does not establish an external integration or production control.
- Coverage percentages are diagnostic signals, not release evidence by themselves.
- A changed capability status requires reproducible evidence and an update to the
  implementation-status document.

## APIs, data, and compatibility

- Version and document externally consumed API behavior, including errors and
  authorization requirements.
- Validate contracts at service boundaries and add compatibility tests where separate
  runtimes or deployment schedules meet.
- No breaking API or schema change ships without a migration, compatibility window, or
  explicit coordinated cutover plan.
- Database migrations must be reviewed against the actual target engine and exercised on
  production-like data before promotion.
- Destructive data changes require backup, restore, idempotency, and rollback or
  forward-recovery analysis.

## Dependencies and supply chain

- Pin and lock dependencies reproducibly; review updates rather than accepting them
  blindly.
- Scan source, dependencies, secrets, containers, and release artifacts at appropriate
  gates.
- Record artifact provenance and deploy immutable versions.
- Remove abandoned dependencies and unused privileges when their cost exceeds their
  value.

## Documentation

- Documentation is part of the change, not deferred cleanup.
- Current state and target state must be visibly separate.
- Every public or trust-sensitive claim needs scope, evidence, exceptions, owner, and a
  verification date.
- Keep setup instructions executable from a clean clone or label the exact gap.
- Never place credentials, private user content, or exploitable operational detail in
  repository documentation.

## Definition of done

A change is done only when the applicable work is complete:

1. Intended behavior and non-goals are clear.
2. Data, privacy, security, accessibility, and abuse impacts were considered.
3. Implementation and migrations are reviewable and compatible.
4. Critical behavior and failure paths are tested.
5. Logs, metrics, alerts, and rollback exist where operationally necessary.
6. Documentation, status labels, API contracts, and customer copy are accurate.
7. Known residual risk has an owner and an explicit disposition.

Not every change needs every artifact. The author and reviewer must be able to explain
why an omitted gate is inapplicable.
