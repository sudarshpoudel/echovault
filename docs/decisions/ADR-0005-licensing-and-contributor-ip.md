# ADR-0005: Licensing and Contributor IP

Status: Accepted, pending legal review
Date: 2026-07-31

## Context

The repository had no root licence. Under copyright law an unlicensed work is
"all rights reserved" by default, so the practical effect was already proprietary —
but silence is not a decision, and a reader cannot tell the difference between
"deliberately proprietary" and "nobody thought about it."

Worse, `apps/mobile/LICENSE` contained **Expo's MIT licence, copyright "650
Industries, Inc. (aka Expo)"** — a `create-expo-app` template artifact. Left in
place it asserted, on its face, that the mobile application directory was
MIT-licensed and owned by a third party. Both statements were false. A permissive
grant a company did not intend to make, and a false copyright attribution, are
exactly the findings that surface in IP diligence during financing or acquisition,
and they are far cheaper to fix now than to unwind later.

The project also intends to take on contributors. Code written by a contributor is
owned by that contributor unless there is an agreement saying otherwise. Merging
such code without one leaves permanent ambiguity in the ownership of the codebase.

## Decision

1. **A root `LICENSE` declares the work proprietary**, all rights reserved, with an
   explicit note that third-party dependencies remain under their own terms and
   that viewing the repository grants no licence.

2. **The Expo template licence is deleted.** It described neither the ownership nor
   the licensing of this code.

3. **Contributions are accepted only under a written agreement** assigning or
   licensing the contribution to the copyright holder. For employees and
   contractors this belongs in their engagement agreement; for outside
   contributors it requires a CLA. Neither exists yet, so no outside contribution
   may be merged until one does.

4. **Copyright is currently held by an individual.** It must be assigned to the
   company entity once one is incorporated. Investors and acquirers expect the
   entity to own the IP; an individual holding it is a diligence finding.

## Alternatives considered

- **Permissive open source (MIT/Apache-2.0):** would suit community adoption and
  is what the accidental Expo file implied. Rejected for now, and the asymmetry is
  the reason: a proprietary licence can be relaxed to a permissive one at any time,
  but a permissive grant cannot be withdrawn from code already released under it.
  Choosing proprietary today preserves every option; choosing permissive today
  forecloses one permanently.
- **Copyleft (AGPL) with commercial dual licensing:** a credible model for a
  privacy product, since it discourages closed forks while allowing paid exceptions.
  Deserves real consideration later. Premature now — dual licensing requires
  contributor agreements to be in place first, which is precisely what is missing.
- **Leave it unlicensed:** the legal default is already all-rights-reserved, so this
  changes little in law. Rejected because it reads as an oversight, gives
  contributors no guidance, and leaves the false Expo attribution unaddressed.

## Consequences

- The repository is unambiguously proprietary. Anyone who wants to use the code
  needs a written agreement.
- Outside pull requests cannot be merged until a CLA exists. This is a deliberate
  brake and should be stated wherever contributions are invited.
- If the repository is public, people can still read and fork it under the hosting
  platform's terms. Public visibility and permissive licensing are different things,
  and the licence says so.
- Open sourcing all or part of the codebase later remains fully available.
- No lawyer has reviewed the licence text. It is a considered default, not legal
  advice, and requires review before public release, external contribution, a
  commercial agreement, or a financing event.

## Evidence and assumptions

- `apps/mobile/LICENSE` was verified as verbatim Expo template text before removal.
- Every workspace `package.json` is marked `"private": true`, so nothing was
  publishable to npm under an unintended licence.
- Assumption: the project intends to be a commercial product. If it becomes a
  community project, this ADR should be superseded rather than quietly edited.

## Reconsideration triggers

- A company entity is incorporated — assign copyright and update the holder.
- Outside contributions are wanted — a CLA must land first.
- A component (for example `packages/crypto-core`) would benefit more from public
  scrutiny than from secrecy. Cryptographic code in particular is usually stronger
  when it can be audited openly, and carving it out under a permissive licence is a
  reasonable future move.
- Legal review recommends different terms.
- An enterprise customer, investor, or acquirer requires specific licensing.
