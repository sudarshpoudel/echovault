# Glossary

Status: Active
Last reviewed: 2026-07-31

These definitions reduce ambiguity in product, engineering, legal, and customer-facing
language. Status meanings are defined in the [documentation index](README.md).

## Product terms

**Vault**
An access-controlled container for memories and membership. A vault is not, by its name
alone, evidence of encryption or a particular legal ownership structure.

**Memory**
A domain record that groups source media, descriptive context, dates, permissions, and
derived artifacts. A memory may exist without media while capture is incomplete.

**Source media**
User-provided or user-recorded audio, video, image, document, or text treated as the
original record. It must remain distinguishable from transformations.

**Derived artifact**
A transcript, translation, title, summary, narration, thumbnail, embedding, or other
value created from source media. Its provenance and deletion lifecycle follow the
source memory.

**Family member**
An authorized vault participant. The term does not assume a biological, marital, legal,
or culturally specific relationship.

**Guardian**
A research-stage product role for constrained future access or stewardship. It has no
legal authority or enforced product behavior in the current implementation.

**Legacy experience**
Any product flow involving posthumous access, digital inheritance, memorialization,
future delivery, or a deceased person's identity. These flows are research-gated.

## Trust and security terms

**End-to-end encryption (E2EE)**
Encryption in which covered content is readable only at authorized endpoints, with the
service unable to obtain the necessary plaintext keys. The exact endpoints, content,
metadata, recovery paths, and exceptions must be stated.

**Zero knowledge**
A product claim that the service cannot access specified plaintext content. It is not
synonymous with TLS, database encryption, object-storage encryption, encrypted-looking
field names, or hashing. EchoVault does not currently meet the evidence gate for this
claim.

**Encryption at rest**
Encryption applied to stored media or disks, often with provider- or server-controlled
keys. It limits some storage exposure but does not prevent the service from reading
content.

**Blind index**
A deterministic keyed representation used for limited lookup without storing the source
value in that index. It may leak equality and frequency patterns and is not a general
semantic-search solution.

**Signed URL**
A time-limited URL authorizing a specific storage operation. It is a bearer capability;
anyone who obtains it may use it until expiry unless additional controls apply.

**Deletion**
Completion of the documented lifecycle for active records, source media, derived
artifacts, shares, caches, logs, and backups. Deleting only a database row is not proof
of complete deletion.

**Durability**
The measured probability and operational ability to retain and recover data within
defined scope, retention, RPO, and RTO. “Forever” is not a durability metric.

## AI terms

**AI-generated**
Content materially synthesized or transformed by a model. It must be labeled when it
could reasonably be mistaken for source content or a person's own words.

**Voice cloning**
Synthesis intended to imitate an identifiable person's voice. It is different from a
generic narrator and requires specific consent, abuse controls, revocation, provenance,
and legal review.

**Supported language**
A language with defined user workflows, evaluated quality thresholds, accessibility and
failure handling, operational monitoring, and an accountable owner. Accepting a locale
code in an API is not language support.
