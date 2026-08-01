# Security Policy

Last reviewed: 2026-07-31

## Current status — read this first

EchoVault is **pre-production**. There is no deployed service, no production
infrastructure, and no real user data. Everything in this repository is a
development build.

This matters for how you should read the rest of this file: reports here concern
source code, not a live system. There is currently nothing to breach.

## Reporting a vulnerability

**Do not open a public issue for a security problem.** Public issues are visible
before anything can be fixed.

Use **GitHub's private vulnerability reporting** on this repository:
Security tab → *Report a vulnerability*. It creates a private channel visible only
to the maintainer.

> Maintainer note: this must be switched on once per repository under
> Settings → Advanced Security → Private vulnerability reporting. If the option is
> not visible on the Security tab, it is not yet enabled — enable it before
> publishing this policy anywhere.

A dedicated `security@` address is **not yet active**. It is deliberately not
listed here rather than listed and unmonitored, because a reporting channel that
silently drops reports is worse than none. Establishing one is a prerequisite for
any public release.

### What to include

- what the issue is, and the impact you believe it has;
- the steps or a proof of concept that demonstrates it;
- the commit or branch you tested;
- how you would like to be credited, if the issue is confirmed.

### What to expect

- acknowledgement within **5 working days**;
- an assessment and intended fix within **30 days**, or an explanation of why it
  will take longer;
- credit in the fix, if you want it.

These are the commitments a single maintainer can actually meet. They will tighten
as the team grows. There is no bug bounty programme, and promising one that cannot
be funded would be dishonest.

## Scope

**In scope** — anything in this repository: the API, web app, mobile app, AI
service, shared packages, infrastructure definitions, and CI configuration.

**Out of scope**

- Any deployed environment, because none exists.
- Findings that depend on the local development bypasses. These are documented,
  intentional, and gated on `NODE_ENV !== 'production'` — see
  [docs/security/SECURITY_AND_PRIVACY.md](docs/security/SECURITY_AND_PRIVACY.md).
- Denial of service, volumetric, or stress testing.
- Social engineering of the maintainer or any third party.
- Automated scanner output submitted without a demonstrated impact.
- Third-party dependency CVEs with no demonstrated path to exploitation here.
  Dependency posture is tracked separately in the implementation status document.

## Already-known issues

Before reporting, please check the **Known high-priority gaps** section of
[docs/security/SECURITY_AND_PRIVACY.md](docs/security/SECURITY_AND_PRIVACY.md).

That list is published deliberately. This product's central promise is privacy, and
a list of gaps we are working through is more honest than silence. Reports that
restate a documented gap are welcome but will be closed as known; reports that show
a documented gap is **worse than described** are genuinely valuable.

The most important thing to know: **content is not encrypted end to end.** Fields
named `encrypted*` currently contain readable text. This is recorded in
[ADR-0003](docs/decisions/ADR-0003-gate-zero-knowledge-claims.md) and enforced by
an automated claim check, so no customer-facing text may describe it otherwise.

> Maintainer note: once real users exist, a public list of unfixed gaps becomes an
> attack roadmap rather than an honesty measure. At that point the list moves to a
> private tracker and this section links to a disclosure summary instead. That
> transition is a release gate, not an afterthought.

## Safe harbour

If you make a good-faith effort to comply with this policy, we will not pursue or
support legal action against you for your research.

Good faith means: work only against your own local instance, do not access, modify,
retain, or exfiltrate data belonging to anyone else, do not degrade any service,
give us reasonable time to fix an issue before disclosing it publicly, and stop as
soon as you have demonstrated the problem.

This authorisation covers only what this repository's copyright holder can
authorise. It does not grant permission to test third-party services, hosting
providers, or dependencies.

## Handling a confirmed issue

Drawn from the incident principles in [CONSTITUTION.md](CONSTITUTION.md): identify
an owner, preserve evidence, contain access, rotate affected credentials, assess
what content and metadata were exposed, notify affected people as required, recover,
and publish what changed.

Detailed runbooks and notification windows must be approved before production
launch. They do not exist yet, and this policy does not pretend otherwise.

## Secrets

If you find a credential, key, or token committed to this repository, report it
through the channel above and treat it as live until told otherwise. Note that
`VAULT_SIGNING_KEY` values generated by the local development bootstrap are
per-machine, gitignored, and protect nothing real.
