# ADR-0001: Repository as Documentation Source of Truth

Status: Accepted
Date: 2026-07-31

## Context

The prior constitution lived in a GitHub wiki, which is a separate Git repository and was absent from a normal project clone. It also mixed durable principles with changing architecture and roadmap details.

## Decision

Keep the canonical constitution and company documentation in the main repository. Separate durable obligations from product plans, architecture, security, operations, status, and decisions.

External systems may render or reference these documents but are not canonical copies.

## Alternatives considered

- **GitHub wiki only:** easy to edit, but separately cloned, weakly coupled to code review, and easy to lose or drift.
- **README only:** highly visible, but too broad for governance and detailed operating documents.
- **External document platform:** useful for collaboration, but access, export, history, and code alignment depend on another system.

## Consequences

- Documentation changes receive the same review and history as code.
- The repository remains portable.
- Contributors must keep status and architecture documents current.
- Sensitive operational material must still be stored in an access-controlled system; this public/repository documentation should define the policy without exposing secrets.

## Reconsideration triggers

- The company adopts a controlled documentation platform with reliable export, review, ownership, and repository synchronization.
- Repository visibility makes a specific document inappropriate to store here.
