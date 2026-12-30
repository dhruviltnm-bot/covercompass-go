# Relentless AI Platform — Backend Implementation Blueprint

**Document type:** Backend Architecture & Implementation Blueprint
**Version:** 4.0
**Status:** All architectural open questions resolved — ready for final client sign-off
**Classification:** Confidential
**Language:** British English
**Scope:** Phase 1 (Foundation) and Phase 2 (Growth), designed for extension into Phase 3+
**Source of truth:** `Enterprise_AI_Underwriting_Platform_Architecture_FINAL.md` (v2.2, July 2026) — see §1.8 for one confirmed, intentional deviation from it
**Author:** Principal Software Architect review, prepared for Jeevan / Phoenix Innovate

> Once approved, this document is the implementation contract. Subsequent work implements modules incrementally against this blueprint. Any deviation should be raised as an Architecture Decision Record (ADR) under `docs/architecture/adr/`, not made silently in code.

---

## Changelog: v3.0 → v4.0

1. **Model Routing Policy compliance stance — locked in**, replacing the open question with a governing statement: the platform does not enforce application-level restrictions on AI provider selection; Company Admin/Super Admin may select any configured provider or model; every override requires a reason, captures the classification snapshot, and is fully audited; regulatory/contractual compliance for that choice is the deploying organisation's responsibility, not the application's (§10.3).
2. **Underwriter document authority expanded**: approve, reject, request replacement, or request additional documents for any submission within their company; Company Admin retains override authority over any Underwriter decision (§4.3, §9.3 — new).
3. **Modular monolith confirmed** with final wording — Phase 1/2 build as a DDD modular monolith with enforced module boundaries so contexts can be extracted into independent services later without major refactoring (§0.3).
4. **Build-once-promote confirmed** with final wording — one immutable image built once, promoted dev → prod, never rebuilt (§0.3).
5. **Retention confirmed**: audit logs, report versions, approval history, AI review history, and document metadata retained a minimum of seven years by default; per-company configurable retention is a future capability the schema already anticipates (`company_settings.retention_settings`, §6) (§16.4 — new).
6. **GPU infrastructure removed entirely from Phase 1 and Phase 2** — this is a substantive architecture change, not a minor confirmation, and is treated as such throughout this document (§1.8, §7.2, §10.3, §18, §23).
7. **Cost estimates approved** as the Phase 1/2 baseline; GPU, vector databases, and additional AI providers are future-phase items to be costed and reviewed separately when proposed (§1.5).
8. **Multi-Tenancy Isolation established as an explicit, named architectural principle** (not merely a design detail): every query, endpoint, service, worker, search operation, and AI workflow must enforce company isolation; RLS is defence-in-depth and never a substitute for application-layer authorisation (§0.6, cross-referenced throughout).

---

## 0. Document Control, Assumptions & Relationship to the Source Document

### 0.1 Relationship to the source architecture document

Unchanged in spirit from v1.0–v3.0. One point now needs stating plainly rather than left implicit: **§1.8 of this version records a confirmed, intentional deviation from the source document** (removal of the Phase 1 GPU node group). Everywhere else, this blueprint continues to operationalise the source document rather than override it.

### 0.2 Decisions confirmed with the client (D1–D8)

D1 AWS Organizations, separate dev/prod accounts. D2 GitHub Actions + Helm. D3 pluggable self-hosted model (now CPU-based in Phase 1/2, §1.8). D5 Postgres job queue in Phase 1, SQS in Phase 2. D6 RLS as defence-in-depth (elevated to a named principle, §0.6). D7 cost-tiered sizing (dev remains minimal; prod baseline now lower still, without GPU, §1.5). D8 build-once-promote images — confirmed final (§0.3).

### 0.3 Decisions confirmed with final governing wording in this round

- **D4 — Modular monolith, confirmed**: *"Phase 1 and Phase 2 will be implemented as a modular monolith following Domain-Driven Design principles. The architecture must maintain clear module boundaries so individual domains can be extracted into independent services in future phases without major refactoring."* This is the client's own final wording, adopted verbatim as the governing statement for D4 (see §3 for the bounded-context boundaries this depends on).
- **D8 — Build-once-promote, confirmed**: *"Build once, promote the same immutable Docker image through Dev → Production. No rebuilding between environments."* Adopted verbatim (§18.2 for the CI/CD mechanics this drives).
- **Retention, confirmed**: *"Audit logs, report versions, approval history, AI review history, and document metadata should be retained for a minimum of seven years by default. The architecture should allow retention policies to be configured per company in the future."* (§16.4.)
- **Cost estimates, confirmed**: *"Current infrastructure sizing and cost estimates are approved for Phase 1 and Phase 2. Future phases may introduce GPU workloads, vector databases, and additional AI providers, which will be reviewed separately."* (§1.5.)

### 0.4 Model Routing Policy — compliance stance, resolved (not merely flagged)

Superseding the "compliance sign-off requested" framing in v3.0 §25.1/§26, the governing statement is now: *"The platform must not enforce application-level restrictions on AI provider selection. Company Admin and Super Admin are authorised to select any configured AI provider or model for analysis. All provider overrides must require a reason, capture the document classification snapshot, and be fully audited. Any regulatory or contractual compliance requirements remain the responsibility of the deploying organisation rather than the application."* This is adopted as the architectural principle governing §10.3 in full. The engineering implication is unchanged from v3.0 (no system-level block, mandatory audit trail) — what's changed is that this is now a stated design principle rather than an open question awaiting sign-off.

### 0.5 Remaining minor items

None outstanding from the original open-questions list — see the Changelog above and §26 for the closure of each item. The one item genuinely new in this round (rather than a resolution of a prior question) is the GPU removal in §1.8, which is substantial enough that it gets its own risk treatment in §23 rather than being filed away as "resolved and done."

### 0.6 Core principle: Multi-Tenancy Isolation (new, elevated in this round)

Stated once, prominently, because it governs almost everything else in this document: **every database query, API endpoint, service method, background worker job, search operation, and AI workflow must enforce company isolation. Cross-company data access is prohibited except for explicitly audited Super Admin operations.** Row-Level Security (§5.3/D6) is defence-in-depth — it exists to catch the case where an application-layer check is missing or buggy, and it must never be relied upon as a substitute for that application-layer check being written correctly in the first place. Concretely, this principle is enforced at:

- **Repositories** (§13): every query method takes/derives a company scope; there is no "unscoped" query method available to call by accident.
- **Services** (§13): object-level authorisation always re-confirms the resource's company matches the caller's, even though the repository layer should already have filtered by it — belt and braces, not redundant.
- **Background workers** (§14): every job payload carries its company_id and the worker sets the same RLS session variable a request-scoped web transaction would.
- **Search and dashboard** (`query/`, §2, §9.5/§9.4 in the v2.0 numbering carried forward): the one documented exception to strict per-context repository access is still bound by this principle — cross-context reads are allowed, cross-company reads are not, except for a Super Admin's explicitly scoped queries.
- **AI workflows** (§10): an `ai_reviews` row, a prompt template resolution, a routing decision — all resolve within the requesting company's scope; a company's custom prompt library (§10.4) is never visible to or usable by another company.

Any new module, endpoint, or worker added later should be checked against this principle before it ships, in the same way new endpoints are checked against the RBAC matrix (§4.3).

---

## Table of Contents

1. Multi-Account, Environment & Network Strategy
2. Repository & Project Structure
3. Domain-Driven Module Boundaries
4. Role Hierarchy & RBAC Permission Matrix
5. Database Schema & ERD
6. Company Settings & Configuration
7. Document Ingestion & Format Support
8. Versioning & Soft Delete
9. Submission & Approval Workflow State Machines
10. AI Orchestration: Model Routing Policy, Prompt Library & AI Review Design
11. API Specification (OpenAPI-style)
12. Authentication Mechanics
13. Service & Repository Layers
14. Background Worker Architecture
15. Event Flows
16. Notification Centre, Activity Timeline & Audit Strategy
17. AWS Service Integration & Observability
18. Deployment Architecture
19. Testing Strategy
20. Coding Standards
21. Git Branching Strategy
22. CI/CD Pipeline
23. Development Roadmap & Milestones
24. Module Dependencies & Recommended Build Order
25. Risks & Recommended Improvements
26. Open Questions for Sign-Off (now closed out)

---

## 1. Multi-Account, Environment & Network Strategy

Sections 1.1–1.7 (AWS Organizations topology, SCPs, four-layer dev/prod isolation, cost governance, bootstrap, region/egress policy) are **unchanged from v1.0–v3.0**.

### 1.8 GPU infrastructure removed from Phase 1 and Phase 2 (new, substantial change)

The client has confirmed: *"No GPU infrastructure is required for Phase 1 or Phase 2. The architecture should remain compatible with future self-hosted GPU deployments without affecting current implementations."*

This is a genuine architecture change, not a cost tweak, and it deserves being spelled out rather than folded into a sizing table:

- The source architecture document specifies a GPU node group (`0–4 × g4dn.xlarge`) as part of **Phase 1** (source doc §5.3). This blueprint's Phase 1/2 no longer provisions one, anywhere, in any environment (dev already had it disabled per D7; it is now equally absent from prod). **This is the one confirmed, intentional deviation from the source document referenced in §0.1.**
- The Kubernetes cluster design (§18) becomes single-node-group: the CPU node group only (`t3.small` dev / `t3.medium`–`t3.large` prod), everywhere, in every environment, for both phases.
- **Self-hosted AI in Phase 1/2 runs CPU-based**, not GPU-based. The `SelfHostedProviderAdapter` (§10.3) is backed by a CPU-optimised inference runtime (e.g. `llama.cpp` or an equivalent CPU-mode server) running a smaller, quantised open-weight model, deployed as an ordinary Deployment on the existing CPU node group. This is the recommended resolution to a real fork this change creates — flagged plainly rather than silently assumed:
  - **Option A (recommended, adopted here)**: keep a genuinely functioning "self-hosted/private" provider option available in Phase 1/2, accepting a real quality/latency trade-off against a GPU-backed model, so the platform's dual-path privacy story (source doc Part 4.4) still has two real paths, not one.
  - **Option B (not adopted, noted for completeness)**: treat self-hosted as unavailable until Phase 3 introduces GPU, meaning Phase 1/2 AI analysis is effectively Bedrock-only regardless of sensitivity classification or routing choice.
  - If Option B was actually intended, that's a one-line configuration change (don't deploy the CPU-based adapter), not a redesign — the adapter interface is identical either way, which is exactly the point of the pluggable design established back in D3.
- **Cost impact**: the "+ variable GPU spend" line is removed from the prod cost baseline (§1.5's sizing reference table); the confirmed-approved cost estimates in this round (§0.3) reflect the GPU-free baseline.
- **Upgrade path preserved, not lost**: introducing a real GPU node group in Phase 3 (or earlier, if requirements change) means adding the node group and swapping the CPU-based adapter for a GPU-backed one (`vLLM`/TGI, as originally designed) — the `ProviderRegistry` pattern (§10.3) means this is additive, not a rewrite.

---

## 2. Repository & Project Structure

Unchanged from v3.0, aside from `infrastructure/self_hosted_ai/` now containing a CPU-based adapter (`llama.cpp`-backed) as the Phase 1/2 default rather than the GPU-backed `VLLMSelfHostedAdapter` referenced in earlier versions — the latter remains a documented future adapter for Phase 3, not deleted from the design, just not the one built first.

---

## 3. Domain-Driven Module Boundaries

Unchanged from v2.0/v3.0. §0.3's confirmed modular-monolith wording is the governing statement for why these boundaries matter — they are what makes extracting a context into an independent service later a bounded, well-understood piece of work rather than a rewrite.

---

## 4. Role Hierarchy & RBAC Permission Matrix

### 4.1–4.2 Role hierarchy and summaries

Unchanged from v3.0, aside from the Underwriter summary, now: *"Underwriter can approve, reject, request replacement, or request additional documents for any submission within their company. Company Admin retains authority to override any Underwriter decision."* — adopted verbatim.

### 4.3 RBAC permission matrix (v4.0 — new rows in bold, resolved footnote removed)

Only the changed rows are shown here; everything else in the matrix carries forward unchanged from v3.0 §4.3.

| Feature | Super Admin | Company Admin | Underwriter | Broker |
|---|:---:|:---:|:---:|:---:|
| Reject document | ❌ | ✅ | **✅ (confirmed, not inferred)** | ❌ |
| **Request document replacement (§9.3)** | ❌ | ✅ | **✅** | ❌ |
| **Request additional documents on a submission (§9.3)** | ❌ | ✅ | **✅** | ❌ |
| **Override any Underwriter document decision** | ❌ | **✅** | n/a | ❌ |

The Underwriter-reject footnote from v2.0/v3.0 is now removed — it's a confirmed capability, not an inference.

---

## 5. Database Schema & ERD

Unchanged from v3.0 §5, with one clarification rather than a schema change: "request replacement" and "request additional documents" (§9.3) are deliberately implemented on top of **existing** mechanisms rather than new tables, in keeping with the "reuse existing patterns, avoid duplicating functionality" principle:

- **Request replacement** of an existing document is the existing `POST /documents/{id}/reject` action (with `rejected_reason` capturing what needs fixing) — a document that needs replacing is, structurally, a rejected document awaiting a new version (§8.2/§8.3's existing versioning mechanism already handles the new upload resetting `approval_status` to `pending`).
- **Request additional documents** (something not yet uploaded at all, as distinct from replacing something that was) transitions the submission back to `documents_pending` (§9.1's existing state machine — no new state needed) with the reason captured in the existing `submission_status_history.reason` field.

No new tables were needed for either capability — both map cleanly onto mechanisms already designed for other reasons, which is itself a small piece of evidence the earlier design choices (versioning, the 11-state lifecycle) were general enough to absorb a new requirement without a schema migration.

---

## 6. Company Settings & Configuration

Unchanged from v3.0 §6, with `retention_settings` now explicitly confirmed as the field that will carry a future per-company override of the 7-year default (§16.4) — previously a placeholder shape, now a purpose-confirmed one.

---

## 7. Document Ingestion & Format Support

Unchanged from v3.0 §7.

---

## 8. Versioning & Soft Delete

Unchanged from v3.0 §8 (Markdown report content, append-only versioning, platform-wide soft delete).

---

## 9. Submission & Approval Workflow State Machines

### 9.1–9.2 Submission lifecycle, approval decision model

Unchanged from v2.0/v3.0.

### 9.3 Underwriter document actions and Company Admin override authority (new in v4.0)

Underwriter document authority is now explicitly: approve, reject, **request replacement**, or **request additional documents**, for any submission within their company (§4.2/§4.3). Company Admin retains override authority over any Underwriter decision on a document — concretely, a Company Admin can reverse an Underwriter's approval/rejection, or make their own approval/rejection decision regardless of what an Underwriter already decided, consistent with Company Admin's general "full administrative authority within their own company" (§4.2). Every override is captured through the same audit mechanism as any other document action (§16.3's `document_approve`/`document_reject` actions, with the acting user and, where relevant, a note that this reverses a prior decision).

---

## 10. AI Orchestration: Model Routing Policy, Prompt Library & AI Review Design

### 10.1–10.2 Why AI Review is separate from Report, and the revised flow

Unchanged from v2.0/v3.0.

### 10.3 Model Routing Policy — compliance stance now a stated principle, and the GPU-removal impact

The engineering design from v3.0 stands unchanged (no system-level block on provider selection, mandatory `override_reason` + `classification_snapshot` audit trail on every manual override). What has changed in this round:

- The compliance stance is now a **stated architectural principle** (§0.4), not an open question — the wording there is the governing text for this section.
- **Self-hosted, in Phase 1/2, is CPU-based** (§1.8) rather than GPU-based. This does not change the `ProviderRegistry`/adapter interface at all — `SelfHostedProviderAdapter` is still the name of the port, and Bedrock/self-hosted/future-external-API are still the three provider families — only the concrete implementation backing "self-hosted" in Phase 1/2 changes, from a GPU-backed `VLLMSelfHostedAdapter` to a CPU-backed one. Every `ai_reviews` row still records which was actually used, same as before.
- The "auto" routing recommendation (§10.3 in v3.0) still runs the `SensitivityClassifier` and still surfaces a recommendation to the human chooser; with a CPU-based self-hosted option genuinely available (not just a stub, per §1.8 Option A), the recommendation logic doesn't need to change — it can still meaningfully recommend "self-hosted" for a sensitive document, it's just a CPU-served, not GPU-served, self-hosted.

### 10.4 Company Prompt Library

Unchanged from v3.0 §10.4.

### 10.5 AI Review aggregate

Unchanged from v3.0 §10.5.

---

## 11. API Specification (OpenAPI-style)

`docs/architecture/openapi-phase1.yaml` gains two additions for v4.0, both under the existing `/api/v1` prefix (§11.1, unchanged from v3.0):

- `POST /api/v1/submissions/{submissionId}/request-additional-documents` (Underwriter, Company Admin) — transitions the submission to `documents_pending` with a required `reason` field (§9.3, §5).
- The existing `POST /api/v1/documents/{documentId}/reject` summary is updated to note it also serves as "request replacement" (§5) — no new endpoint needed there, just documentation clarity.

Everything else in the v3.0 API surface is unchanged.

---

## 12. Authentication Mechanics

Unchanged from v2.0/v3.0.

---

## 13. Service & Repository Layers

Unchanged from v2.0/v3.0, with the Multi-Tenancy Isolation principle (§0.6) now stated as the explicit governing rule for why the base `Repository`/service authorisation pattern is designed the way it is, rather than that pattern existing without a named principle behind it.

---

## 14. Background Worker Architecture

Unchanged from v2.0/v3.0, with §0.6 now the explicit governing principle for why every job payload must carry `company_id` and every worker must set the RLS session variable before touching the database, exactly as a request-scoped web transaction would.

---

## 15. Event Flows

Unchanged from v3.0, plus one new event: `AdditionalDocumentsRequested` (§9.3), following the same Phase 1 in-process / Phase 2 EventBridge transport pattern as every other domain event.

---

## 16. Notification Centre, Activity Timeline & Audit Strategy

### 16.1–16.3 Notification Centre, Activity timeline, Comprehensive audit strategy

Unchanged from v3.0, with the audited-actions list (§16.3 in that version) gaining `additional_documents_requested` and `document_replacement_requested` alongside the existing `document_approve`/`document_reject`.

### 16.4 Retention policy — confirmed (new in v4.0)

Per §0.3's confirmed wording: audit logs, report versions, approval history, AI Review history, and document metadata are retained a **minimum of seven years by default**. This applies platform-wide today; `company_settings.retention_settings` (§6) is the confirmed future extension point for a company-specific override, not built as an active feature yet (no Phase 1/2 API exposes changing it away from the platform default) but the schema shape is already correct for when it is. S3 lifecycle rules (moving older document version originals to Glacier after a defined age, per the risk noted in v2.0 §25.2) implement the storage side of this; the RDS-held metadata (audit entries, version rows) simply isn't deleted inside the retention window at all, consistent with the platform-wide soft-delete/never-hard-delete principle (§8.4).

---

## 17. AWS Service Integration & Observability

Unchanged from v3.0, minus the GPU-specific alarm row from v2.0's alerting table (§11.3 there, "GPU node scale-to-zero failure") — with no GPU node group in Phase 1/2 (§1.8), that alarm is not applicable until Phase 3 introduces one.

---

## 18. Deployment Architecture

### 18.1 Cluster layout — single node group in Phase 1/2

Updated per §1.8: one EKS cluster per account, **one CPU node group only** (no GPU node group) — `t3.small` dev, `t3.medium`–`t3.large` prod, per the sizing table in §1.5 (now without a GPU row). Everything else from v2.0/v3.0 (ingress/TLS, ECR/build-once-promote per §0.3, rolling deployment strategy) is unchanged.

### 18.2 Build-once-promote — confirmed final wording

Per §0.3: one immutable image built once per commit, promoted dev → prod unchanged, never rebuilt. This was already the v1.0 design (D8); it's now confirmed with the client's own final wording as the governing statement.

---

## 19. Testing Strategy

Unchanged from v3.0, plus a test asserting `SelfHostedProviderAdapter`'s CPU-based Phase 1/2 implementation and a future GPU-based implementation both satisfy the same `ProviderAdapter` contract test suite (§25.2, v3.0) — this is what proves the Phase 3 GPU upgrade path in §1.8 is genuinely additive rather than aspirational.

---

## 20. Coding Standards

Unchanged.

---

## 21. Git Branching Strategy

Unchanged.

---

## 22. CI/CD Pipeline

Unchanged, aside from the image-promotion mechanics now explicitly matching §18.2's confirmed final wording rather than being a v1.0 recommendation awaiting confirmation.

---

## 23. Development Roadmap & Milestones

M1 (Platform skeleton) no longer provisions a GPU node group in any environment (§1.8) — CPU node group only, in both dev and prod, from the start. M4 (AI Gateway & AI Review) builds the CPU-based `SelfHostedProviderAdapter` (§1.8/§10.3) rather than a GPU-backed one; this is very slightly simpler to stand up than the original GPU-backed plan (no GPU node group, no KEDA/Cluster Autoscaler tuning for it), so if anything M1/M4's original duration estimates (v2.0 §21) are now slightly conservative rather than needing to grow. No other roadmap changes from this round.

---

## 24. Module Dependencies & Recommended Build Order

Unchanged from v2.0/v3.0.

---

## 25. Risks & Recommended Improvements

### 25.1 Model Routing Policy risk — now a stated, accepted trade-off rather than an open question

§0.4's confirmed wording resolves what v3.0 §25.1 flagged as needing compliance sign-off — the client has stated the compliance responsibility sits with the deploying organisation, not the application. This blueprint's obligation is unchanged: the audit trail (`override_reason`, `classification_snapshot`, always written) must actually work, tested per v3.0 §19's dedicated test. The risk itself (a human can route sensitive data to a managed provider) hasn't gone away — it's been consciously accepted, which is a different thing from unresolved, and is recorded here as such rather than dropped from the risk register entirely.

### 25.2 GPU removal — risk and trade-off (new in v4.0)

| Risk | Impact | Mitigation |
|---|---|---|
| CPU-based self-hosted inference is materially slower and likely lower-quality than a GPU-backed model | Sensitive-document analysis may take noticeably longer, or produce less capable output, than standard-document analysis via Bedrock | Set expectations explicitly in the frontend/UX (e.g. a visible "private processing — may take longer" indicator) rather than presenting both paths as equivalent; revisit if Phase 3 GPU is pulled forward |
| A CPU-based self-hosted model choice (specific model, quantisation level) isn't yet made | Can't finalise exact latency/quality numbers until a model is chosen | Choosing the specific CPU-friendly model (e.g. a small quantised Llama/Mistral variant) is an implementation-time decision within M4, not a blueprint-level one — flagged so it isn't missed, not solved here |
| Reduced privacy-path capability could be perceived as undermining the source document's "Privacy-First AI Architecture" principle (source doc §4.2) | Stakeholder/communications risk, not a technical one | The dual-path design is structurally intact (two real, distinct providers) — communicate the trade-off as "same architecture, CPU-served instead of GPU-served in Phase 1/2," not as "the private path was removed" |

### 25.3 Risks and improvements carried from v1.0–v3.0

Unaffected by this revision, except where GPU-specific: RLS as defence-in-depth (now under the umbrella of §0.6's named principle), build-once-promote (now confirmed, §0.3), RBAC matrix drift risk, version-history storage growth, Postgres FTS scaling ceiling, prompt/model drift, legacy Office format conversion isolation. The v2.0/v3.0 "GPU cold-start latency" and "pod-level GPU autoscaling (KEDA)" items are deferred to Phase 3+ wholesale, since there is no GPU infrastructure in Phase 1/2 for either to apply to (§1.8).

---

## 26. Open Questions for Sign-Off (closed out in this version)

Every item from the v1.0–v3.0 open-questions lists is now resolved:

| # | Item | Resolution |
|---|---|---|
| 1 | Model Routing Policy compliance stance | Resolved — §0.4, stated principle |
| 2 | Underwriter document rejection/replacement authority | Resolved — §4.3, §9.3 |
| 3 | Modular monolith acceptance (D4) | Resolved — §0.3, confirmed final wording |
| 4 | ECR/build-once-promote mechanism (D8) | Resolved — §0.3, confirmed final wording |
| 5 | Audit/version/approval/AI-review/document retention | Resolved — §16.4, confirmed 7-year minimum, per-company override anticipated |
| 6 | GPU keep-warm trade-off | Superseded — GPU removed entirely from Phase 1/2, §1.8 |
| 7 | Sizing/cost estimates | Resolved — §0.3, approved as Phase 1/2 baseline |
| — | Multi-tenancy isolation as an explicit principle | Not a prior open question, but added proactively at the client's request — §0.6 |

No open architectural questions remain. The one item worth a human decision rather than an engineering one is noted in §25.2: the specific CPU-friendly model choice for the Phase 1/2 self-hosted adapter is an implementation-time decision within milestone M4, not a blueprint-level gap.

---

*Blueprint Version 4.0 — July 2026*
*Classification: Confidential*
*Language: British English*
