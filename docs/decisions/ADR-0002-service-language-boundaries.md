# ADR-0002: Service Language Boundaries

Status: Accepted, provisional
Date: 2026-07-31

## Context

The repository uses Fastify and TypeScript for the main API and FastAPI and Python for AI-facing workloads. The former constitution described the entire backend as FastAPI, which did not match the code.

## Decision

Retain the current boundary for now:

- TypeScript/Fastify owns identity integration, authorization, vaults, memories, media orchestration, family policy, and public API contracts.
- Python/FastAPI owns model loading and isolated transcription/narration execution.
- Shared contracts must be versioned and validated across the boundary.

This decision does not approve the current queue or AI data-access design; those require separate ADRs.

## Alternatives considered

- **All TypeScript:** fewer language boundaries, but less direct access to the Python ML ecosystem.
- **All Python:** one backend ecosystem, but requires rewriting the existing domain API and its TypeScript packages.
- **Embed Python execution in the API:** simpler topology initially, but mixes model resource risk with authorization and domain traffic.

## Consequences

- Each runtime can use its strongest ecosystem.
- Two dependency, security, observability, deployment, and on-call surfaces must be maintained.
- Job payloads and callbacks become security boundaries.
- Content must not cross the boundary until the privacy and key-access model is approved.

## Reconsideration triggers

- Team ownership cannot safely support two runtimes.
- The AI service remains only a thin HTTP wrapper with no model-specific benefit.
- Latency, deployment complexity, or incident history shows the split is harmful.
- A durable queue and data contract cannot be maintained without excessive duplication.
