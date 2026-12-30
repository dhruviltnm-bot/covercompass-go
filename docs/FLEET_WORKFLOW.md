# Haulage Fleet workflow — how it works

This is the frontend-implementation companion to `FRONTEND_CLIENT_DEMO_GUIDE.md` §6a/§6b (the
authoritative screen-by-screen spec) — it documents what was actually built in `src/`, why it's
structured the way it is, and where the remaining gaps are. Read the demo guide first for the
underlying API contract; read this for how this repo's code implements it.

Haulage Fleet is a second product line alongside the original personal-lines (single-vehicle
motor) workflow — `Submission.product_line` is `"personal_motor"` (default) or `"haulage_fleet"`
(ADR-0005). The two share almost nothing about how a price is derived (many vehicles + aggregated
multi-year claims experience, priced by a **deterministic Python engine**, never an LLM estimate)
but share everything about how a report is reviewed, approved, and published — see §4 below.

---

## 1. Two ways onto a fleet submission's report — both built

The API supports two paths from a fleet submission to a `Report`, and this repo now builds both:

1. **Direct entry ("Manual entry")** — enter Vehicle Schedule rows and Confirmed Claims Experience
   (CCE) periods through dedicated endpoints, then run the rating engine synchronously. No
   document upload, no polling, no dependency on document-storage/extraction quality.
2. **Document upload ("Upload documents")** — upload a spreadsheet/PDF and let AI Orchestration
   extract the same data, then price it, via the same `POST .../ai-reviews/retry` endpoint the
   personal-lines flow uses (routing switches on `product_line` server-side).

**Frontend call count for path 2 — still just one `retry` call.** The demo guide's §7 update
(2026-08-04) clarifies that the fleet worker makes **two** sequential AI calls internally
(extraction, then a narrative call grounded in the extraction's own figures) — but both happen
inside the one background task that a single `retry` request kicks off. The frontend never
triggers the second call separately; it just polls `GET .../ai-reviews` until `status:
"generated"`, exactly like personal lines. `POST /ai-reviews/{id}/select` afterwards makes no AI
call at all — by then both calls have already finished and committed.

This is exactly why path 2 could be built with **zero new components**: `UploadStep`/`AnalyzeStep`
(and `ReviewStep`/`PublishStep`, already shared — see §3) never checked `product_line` in the
first place, so the entire existing personal-lines page component works unchanged for a fleet
submission too. It's been renamed `DocumentUploadWorkspace.tsx` (was `PersonalMotorWorkspace.tsx`)
to reflect that it's genuinely shared now, not personal-lines-specific.

---

## 2. Screen-by-screen

Entry point: **Dashboard** (`DashboardPage.tsx`) has a second button, "+ New Fleet Submission",
next to "Compare Documents". Unlike "Compare Documents" (which routes to a file-picker page
first), this creates the submission immediately —
`POST /submissions { product_line: "haulage_fleet" }` — and navigates straight to the workspace.

Every fleet submission then lives at the same URL as any other submission,
`/submissions/:submissionId` — see §5 for how that resolves to the right UI, and to the right
*path* within the fleet UI.

### Screen 0 — Choose entry method

`steps/ChooseEntryMethodStep.tsx`. Shown only for a fleet submission with **no** fleet data of any
kind yet (no vehicles, no CCE periods, no calculation, no documents). Two options:

- **Enter details manually** → Screens 1–5 below.
- **Upload documents** → delegates wholesale to `DocumentUploadWorkspace` (Upload → Analyze →
  Review → Publish, §1's path 2).

There's no API field recording which path a submission is on — the choice only exists in local
component state, and only until real data exists. From that point on,
`fleetWorkspaceSteps.ts`'s `deriveFleetEntryMode` infers the path from data (documents present →
`"automation"`; vehicles/CCE/calculation present → `"manual"`) — checking `documents` first,
since the extraction worker on path 2 also writes real Vehicle/CCE rows once it runs, so a
submission on that path will eventually show both. This means Screen 0 never reappears once
either path has produced anything, including on a fresh page load days later.

### Manual entry — Screens 1–5

| # | Screen | Component | Purpose | Endpoint(s) |
|---|---|---|---|---|
| 1 | Vehicle Schedule | `steps/VehicleScheduleStep.tsx` | Add every vehicle on the fleet, one row at a time (no batch-create — the API has none for vehicles) | `GET`/`POST /submissions/{id}/vehicles`, `DELETE /fleet-vehicles/{id}` |
| 2 | Claims Experience | `steps/ClaimsExperienceStep.tsx` | Add one 12-month CCE period per policy year — this is the data the price is actually calculated from | `GET`/`POST /submissions/{id}/claims-experience-periods` |
| 3 | Calculate & Preview | `steps/CalculatePreviewStep.tsx` | Run the deterministic rating engine, preview the price, then commit it to a report | `POST`/`GET .../fleet-rating-calculations`, `GET .../fleet-rating-calculations/latest` |
| 4 | Review & Approve | `submission-workspace/steps/ReviewStep.tsx` (reused, unchanged) | Edit report sections, approve | `POST /ai-reviews/{id}/select`, `PATCH /reports/{id}/sections/{id}`, `POST /reports/{id}/approve` |
| 5 | Publish | `submission-workspace/steps/PublishStep.tsx` (reused, unchanged) | Lock the report permanently | `POST /reports/{id}/publish` |

Screens 4–5 are the **exact same components** the personal-lines flow uses. Everything
fleet-specific happens before a `Report` exists; once `CalculatePreviewStep`'s "Create report"
button calls `select`, the rest of the journey is identical for both product lines (demo guide
§6b: "no fleet-specific differences").

#### Vehicle Schedule (`vehicle_type`/`cover`)

Both fields render as dropdowns (`components/Select.tsx`, options in `fleetOptions.ts`), not free
text — neither is enforced by a database constraint on the backend, so a typo would silently
zero-rate a vehicle category. The option lists come from the demo guide's own text (`Car`,
`High-performance Cars`, `3.5T` … `44T`, `More than 44T`, `Special Type`, `Trade Plate`;
`COMP`/`LUFT`/`TPO`/`TPFT`) — the knowledge-base document that would formally confirm these values
(`docs/ai-analysis/HAULAGE_FLEET_KNOWLEDGE_BASE.md`) isn't present in this repo, so treat the list
as a client-unconfirmed placeholder, same caveat the demo guide itself carries.

#### Claims Experience (CCE)

The "Add period" form (`ClaimsExperienceStep.tsx`) covers every field on
`ClaimsExperiencePeriodCreateRequest` — policy period dates, accounting year, vehicle-years, claim
counts, paid/outstanding amounts by AD/Fire & Theft/Third Party, the claims smoother, excesses,
inflation %, and an "include this period" toggle. It defaults to the client's own Friend Haulage
Ltd worked example (demo guide §6a) rather than zeros, so a demo run can click straight through
without inventing numbers. `total_claims_cost` is shown as a read-only column — it's computed
server-side, never entered.

There's no `DELETE` endpoint for CCE periods in the API (unlike vehicles), so there's no remove
action here — matches the spec rather than inventing one.

#### Calculate & Preview

Runs `POST .../fleet-rating-calculations` synchronously (no polling, unlike AI analysis) with four
optional inputs (Override CCPV, Number of vehicles on CCE, Commercial discount %, Insurance
Premium Tax %). Renders straight from the response:

- Headline: `result_snapshot.fleet_rating.override_variant.rate_required_excl_ipt`
- `result_snapshot.rpv_apportionment.base_rpv` per cover code
- `result_snapshot.rpv_apportionment.categories` — rendered **generically** (a table built from
  whatever keys the engine actually returns) rather than assuming named fields. Neither this repo
  nor the demo guide has a confirmed schema for what a category row contains beyond the worked
  example's placeholder `["..."]` — see `api/types.ts`'s `FleetRatingResultSnapshot` comment.
- `advisory_total_premium`
- `result_snapshot.invoice` (added 2026-08-04): `calculated_gwp` → `commercial_discount_amount` →
  `discounted_gwp` → `ipt_amount` → `total_payable`, plus its own `rate_adequacy` (distinct from
  `rpv_apportionment`'s advisory-only one).

**The two new percentage fields are entered as a normal 0-100 number on screen** ("10" for 10%)
and divided by 100 before the request is sent — the API itself takes a **fraction**
(`commercial_discount_percentage: 0.1`, not `10`), a gotcha the demo guide explicitly calls out.
Both default to `0` server-side and are left blank by default here too, since there's no
client-confirmed per-deal figure yet (knowledge base §8 item 8) — a `0` still produces an honest
Total Payable (`== Calculated GWP`), not a blocked state.

"Recalculate" just calls the same endpoint again — every calculation is an immutable, additive
snapshot server-side (nothing is ever overwritten), so re-running after changing an override is a
normal action, not a special case.

"Create report" calls `POST /ai-reviews/{ai_review_id}/select` using the `ai_review_id` the
calculation response already carries, and hands off to the shared review/publish screens.

### Document upload — delegated entirely

Choosing "Upload documents" at Screen 0 renders `DocumentUploadWorkspace` in place of
`FleetWorkspacePage`'s own layout — no fleet-specific Upload/Analyze code exists or is needed. See
§1 for why, and §5 for how the delegation itself works.

---

## 3. Everything Report-related is shared, including `structured_summary`

Once a fleet report exists — via either path — it's rendered through the exact same
`ReportDocument.tsx` → `StructuredSummarySections.tsx` pipeline the personal-lines flow uses. Two
independent sources render side by side, same as personal lines:

- **`sections[]`** (Markdown, `section_type` values incl. `summary`/`compliance_assessment`) —
  rendered generically by `ReportDocument.tsx` regardless of `section_type`, so no fleet-specific
  rendering code was ever needed here. On the manual-entry path, `sections[0]` ("summary") carries
  the full calculation trail as Markdown (CCE table, premium variants, RPV matrix).
- **`structured_summary`** (raw JSON) — rendered as bespoke cards by `StructuredSummarySections.tsx`.
  For a fleet report this carries `fleet_rating`/`rpv_apportionment` (same figures as above, if
  you'd rather build custom components off the raw numbers — not done here, the Markdown section
  already covers it) plus the same `coverage_issues`/`risk_findings`/`next_steps`/
  `fact_finder_checklist` fields personal lines already populated. **These four render through the
  exact same components personal lines uses** (`FactFinderChecklistSection`, `RiskFindingsSection`,
  `NextStepsSection`, `CoverageIssuesSection`) — no fleet-specific UI exists or was needed for them,
  since every field in `StructuredSummary` already degrades gracefully when absent.

The four narrative fields populate differently depending on which of §1's paths produced the
report:

- **Manual entry**: no document text exists to ground an LLM call in, so this is an **AI-free**
  completeness check — only `fact_finder_checklist` is populated, checked against the
  calculation's own recorded inputs. `risk_findings`/`next_steps`/`coverage_issues` stay empty.
- **Document upload**: a second AI call (§1), grounded in the calculation's own figures plus
  extracted document text, populates all four fields — including a claims root-cause pattern in
  `risk_findings` if a detailed Claims Listing was among the uploaded documents (demo guide §7).

Neither path is a validated rules/compliance engine — the fact-finder checklist is a placeholder
item list pending the client's real template, and the pricing/rating figures are the deterministic
engine's actual output (unlike personal lines, where pricing is LLM-estimated) but still framed as
indicative, not a formal quote. Don't present any of it as more authoritative than that in
surrounding copy.

---

## 4. Dashboard: one shared list, entry-mode-aware status per row

`SubmissionRow.tsx` dispatches on `product_line` to `PersonalMotorSubmissionRow.tsx` or
`FleetSubmissionRow.tsx` (sharing row/delete-modal markup via `SubmissionRowShell.tsx`). This split
exists because `submission.status` (the backend's 11-state lifecycle) is never advanced by
anything this frontend calls, so a truthful dashboard status has to be derived from live data.

`FleetSubmissionRow` additionally has to account for §1's two paths: it fetches vehicles/CCE
periods/latest calculation *and* documents/AI reviews, calls the same `deriveFleetEntryMode` the
workspace page uses, and picks its status deriver accordingly:

- `entryMode === "automation"` → `deriveStatusLabel` (from `workspaceSteps.ts` — fully
  product-line-agnostic, the exact function `PersonalMotorSubmissionRow` already uses), and shows
  a document count.
- Otherwise (`"manual"`, or undecided/no data yet) → `deriveFleetStatusLabel`
  (`fleetWorkspaceSteps.ts`), and shows a vehicle count.

Fleet rows also carry a small "Fleet" badge next to the submission name.

---

## 5. `/submissions/:submissionId` is one URL, with a nested choice for fleet

`SubmissionWorkspacePage.tsx` is a thin dispatcher: it fetches the submission once, reads
`product_line`, and renders either `DocumentUploadWorkspace` (every `personal_motor` submission —
its only path) or `FleetWorkspacePage` (`haulage_fleet`). Each branch owns its own hooks/queries
from there, so a submission never triggers queries for a path it isn't on, beyond the one shared
initial submission fetch (a react-query cache hit, not a second network call).

`FleetWorkspacePage` then makes its own, nested dispatch decision based on `deriveFleetEntryMode`
(§2's Screen 0):

- `entryMode === "automation"` → renders `<DocumentUploadWorkspace />` directly, full-page — no
  wrapping fleet-specific chrome, since that component is a complete page in its own right.
- `entryMode === "manual"` → renders its own `AppShell`/`PageHeader`/`Stepper` layout, driving
  Screens 1–5.
- `entryMode === null` (no data yet) → renders that same chrome around `ChooseEntryMethodStep`.

One deliberate difference from the personal-lines flow within the manual path —
`fleetWorkspaceSteps.ts` only *derives a resume point* for the vehicles/claims/calculate screens
(so a submission reopened later lands somewhere sensible); moving forward through those three
screens while working on them is owned by explicit "Next"/"Calculate rating"/"Create report"
button clicks in local state, not by data derivation — otherwise adding a fleet's first vehicle
would immediately bounce the user to the claims screen mid-entry. Once a report exists,
review/publish **is** purely derived from `report.status`, same as personal lines.

---

## 6. Session history (newest first)

**2026-08-04 — added the invoice block (commercial discount/IPT).** A backend update landed
(independent of the diagnosis below): `FleetRatingCalculationRequest` gained
`commercial_discount_percentage`/`ipt_percentage` (both fractions, e.g. `0.1` for 10%, defaulting
to `0.0`), and `FleetRatingCalculation.result_snapshot` gained an `invoice` block —
`calculated_gwp` → `commercial_discount_amount` → `discounted_gwp` → `ipt_amount` →
`total_payable`, plus its own `rate_adequacy`.

**Note: `docs/architecture/openapi-phase1.yaml` hadn't actually been updated with these fields**
even though the demo guide already documented them — the spec file is this repo's source for
generated types (CLAUDE.md §2/§6), so it was updated here (the two new request properties on
`FleetRatingCalculationRequest`; `result_snapshot` needed no schema change, it's already
`additionalProperties: true`) and `npm run generate:api-types` re-run, rather than hand-typing
around a stale spec. If the backend team's own copy of the spec differs, reconcile against
whichever is actually deployed. Added two new inputs to `CalculatePreviewStep.tsx` (entered as a
normal 0-100 number, divided by 100 before the request — see §2's Calculate & Preview section for
the exact gotcha) and an "Invoice" card in the preview alongside the existing RPV table.

**2026-08-04 — diagnosed a published fleet report missing all narrative content.** The user
generated a real PDF via the automation path and compared it against a single-user (personal
lines) report: the deterministic-engine content (CCE table, premium variants, RPV apportionment)
rendered fine, but the VRI decision box, Coverage Issues, Fact-Finder Checklist, Risk Findings,
Pricing breakdown, and Next Steps were all absent, and the `compliance_assessment`/
`recommendations` Markdown sections were present as empty headers. Traced this through
`ReportViewPage.tsx` → `ReportDocument.tsx` → `StructuredSummarySections.tsx` (the PDF's actual
rendering path — confirmed no `product_line` branching exists anywhere in that pipeline, so it
would have shown the same bespoke cards a personal-lines report gets, had the data been present).
Concluded this was very likely the backend's own documented failure mode (§3: "if [the second AI
call] fails ... only the narrative fields stay absent") rather than a frontend gap, and asked for
the raw API response / backend logs to confirm — no code change made pending that confirmation.
Backend investigation (tracked against `ai_review_id` "b717c23e...") is ongoing as of this entry.

**2026-08-04 — built the document-upload path, fixed one rendering bug.** The demo guide's §7
"Frontend call count" clarification confirmed the document-upload path is just one `retry` call +
one poll loop from the frontend's point of view (§1) — the same conclusion that made it obvious
`UploadStep`/`AnalyzeStep`/`ReviewStep`/`PublishStep` could be reused verbatim rather than rebuilt.
Added `ChooseEntryMethodStep` and `deriveFleetEntryMode` so a fleet submission can go either way,
renamed `PersonalMotorWorkspace` → `DocumentUploadWorkspace` to reflect that it's shared now, and
made the dashboard row's status derivation entry-mode-aware (§4).

**2026-08-04 — traced a doc update to one real bug.** The fleet-rating engine's `structured_summary`
output grew four fields (`coverage_issues`/`risk_findings`/`next_steps`/`fact_finder_checklist`)
that personal lines already had. Tracing that through the existing rendering pipeline (rather
than assuming it "just worked") found that `coverage_issues` had no independent render path — it
only ever rendered inside the legacy `VriDecisionCard` block, which never renders once
`decision`/`pricing` are populated, and never renders at all for a fleet report. Fixed by adding a
standalone `CoverageIssuesSection`. Everything else in that update (the fact-finder/risk-findings
automation itself, the `compliance_assessment` Markdown section, the claims root-cause
pattern-matching) was backend-only behaviour the existing generic rendering already covered.

---

## 7. Known gaps (carried forward, not built)

- **No Claims Listing screen** — `POST`/`GET /submissions/{id}/claims-listing-entries` exist and
  are documented, but the rating engine doesn't consume them (only the CCE aggregate) and the demo
  guide marks this "optional/last, nothing downstream depends on it." The document-upload path's
  narrative AI call *will* use an uploaded Claims Listing if present (§3), but there's no screen to
  enter one directly, and the generated demo documents don't include one either.
- **`rpv_apportionment.categories`' exact row shape is unconfirmed** — rendered generically
  (`CalculatePreviewStep.tsx` builds a table from whatever keys are present) rather than guessing
  named fields, since no source document in this repo defines them.
- **Vehicle `type`/`cover` option lists are client-unconfirmed placeholders** (§2) — swap
  `fleetOptions.ts` if the client confirms a different list.
- **The `400` on `POST .../fleet-rating-calculations` with zero CCE periods** is only guarded
  client-side (the button is disabled until at least one period exists) — not yet observed against
  the real deployed backend.
- **The fact-finder checklist content isn't client-confirmed** — both paths check against the same
  16-item placeholder list (demo guide §7), pending the client's real template.
- **No settings screen for the engine's rating constants** (vehicle-type/cover weights, the
  Special Type/Trade Plate flat rate, operational loss ratio, commission overhead) — these are
  hardcoded backend constants per the demo guide's 2026-08-04 note, not something this frontend
  could expose even if a screen were built for them yet. **Exception**: commercial discount % and
  IPT % are no longer in this bucket — they're now per-calculation request fields (§2/§6), not a
  durable settings table, but no longer entirely absent from the API surface either. The
  minimum-premium-adequacy threshold remains unwired to any behaviour (still open).
- **Entry-mode detection is a data heuristic, not a stored flag** (§2/§5) — correct for as long as
  the manual path never uploads a document and the automation path always does, which holds today,
  but there's no API field pinning it down. If that assumption ever breaks (e.g. a future screen
  lets a manual-entry submission attach a supporting document), `deriveFleetEntryMode` would need
  revisiting.
