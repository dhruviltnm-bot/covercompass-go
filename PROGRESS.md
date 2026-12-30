# PROGRESS.md — Relentless AI Platform Frontend

Living record of what's done, what's pending, and what's been decided-but-not-yet-built. Update
this at the end of any session that changes code or makes a new decision. See `CLAUDE.md` for
project conventions and architecture.

---

## 2026-11-24 — Enterprise design review, second pass (whole platform, workflow included)

Project owner's request: review every page and module, simplify what's busy, keep all behaviour.
Every page was screenshotted for the broker, the desk and the platform admin before and after.

**Across the app**
- **One primary button per screen:** the header shortcut ("+ Quote Comparison" / "+ New
  Submission", `AppShell`) is now a secondary button, and hidden where the page already has the
  same action (`/quote-comparison`, the desk's `/desk` and `/submissions`). The desk used to show
  two "New Submission" buttons.
- **Charts in the brand blue:** the line charts still used the haulage burgundy (`--logo`);
  `--chart-brand` is now the accent `#0284c7`. Workflow stages are one blue, with amber for
  awaiting documents, green for published and coral for declined (`bandColours.ts`); the decisions
  donut uses green for published and blue for approved.

**Pages**
- **Desk dashboard:** five figure tiles in one row with a small icon by the label; recent activity
  and the workflow breakdown first, then volume and decisions, then risk charts and brokers; less
  space under the greeting.
- **Submissions (broker and desk):** filter tiles (`HeadlineTile`) lose the coloured icon squares;
  the chosen tile has one accent look instead of each tile's own tint.
- **Team and Permissions:** user type, "Full access" and "Active" are plain text; pills only for
  the exceptions (Invited, Invite expired, Inactive, No access).
- **Risk score questions (risk score page and the desk's Risk Scoring step):** only "Scores points"
  and "Not answered" are chips; "As expected" and "Not scored" are quiet text, and no-points
  questions show "–" instead of "N/A". The ring shows the share of the maximum instead of
  repeating the total.
- **Workspace banner:** "With the broker" (was "With The broker"); "Review answers" only when it's
  the desk's turn.
- **My profile:** your details first, then company details; heading on the left and fields on the
  right from `xl`; one sticky save bar for both cards; placeholders no longer upper-case mono.
- **Admin overview:** one hue on the top tiles. **Broker dashboard:** "signed off" and "View all"
  captions no longer in monospace.

Type-check, lint and build pass; no Relentless/BHJ wording in `dist/`.

## 2026-11-23 — Quote comparison: insurers side by side

Still hard to see how the insurers differ: each insurer's position was hidden until a row was
opened. Each stage is now one grid (`ComparisonGrid`, `Findings.tsx`), replacing `FindingList`,
`DetailTable` and `ErrorCheckerChecks`:
- one column per insurer (name and premium in the header), one row per line with its severity,
  finding and suggestion; every value visible without clicking;
- the insurer that stands out is highlighted (red to resolve, amber to check, with an icon). Worked
  out by `differingInsurers` (`placementModel.ts`) from the finding's first sentence ("Only X…"
  means the others), else the odd value out;
- "Differences (n)" / "All lines (n)" toggle and area chips; on Stage 1 the chips carry the Error
  Checker's pass/fail/not-in-the-quotes icons;
- insurer cards say "Differs on N to resolve · M to check" and filter every stage to that insurer
  ("Only where Victor differs ×");
- on phones each line is a card listing the insurers' values.
Checked on the demo farm at 1440px and 390px; type-check, lint and build pass.

## 2026-11-23 — Enterprise design review: contrast, fonts and busy pages

Project owner's request: review every page as an enterprise designer, improve contrast and
readability, and simplify busy pages, without touching the submission workflow.

**Across the app**
- **Brand fonts:** Hanken Grotesk and JetBrains Mono now load (`tokens.css`). The system font stack
  used to come first, so the app looked different on every OS.
- **Readable greys:** `slate-400/500/600` are darker (`tailwind.config.js`), and `--label-tertiary`
  with them. The lightest caption grey went from 2.6:1 to 4.8:1, so every text grey passes WCAG AA.
- **Callouts:** backgrounds softened from about 18% to 8% colour, so info banners no longer shout.
- **One primary colour:** Add Client, Upload template, Sign-off and the checklist "+" were black
  hand-made buttons and are now the accent blue.

**Pages**
- **Clients:** 2,163px → about 1,150px.
  - Reference and industry moved under the name.
  - Status is a soft pill and renewal is coloured text, red inside 30 days and amber inside 60
    (`clientModel.ts` `soft`/`text`).
  - Product type and insurer have room, so they no longer cut off; the row actions are quiet icons.
  - Inline editing is kept: it's the only place to change status, product type and insurer.
- **Team and Permissions:** a one-line permissions summary ("8 of 10 areas, 3 full · 5 view only",
  list behind Show) instead of up to 11 chips; emails on one line; Account owner pill no longer black.
- **Market Intelligence:** win rates in one calm blue (green only at 70%+), not red below 50%;
  rank picked out only for the top three.
- **Activity:** one panel with day headings instead of a card per day.
- **Dashboard:** the highlighted tile is accent-tinted instead of black (its caption was unreadable).
- **Platform admin:**
  - Overview's top tiles are white with the hue on the label, not four different pastels.
  - Broker Account Owners shows one owner in full and "+3 more: …" for the rest.

**Deliberately not changed**
- **Submission workflow** (`/submissions/*`, submission workspace, fleet submission, desk
  dashboard, Fact Finder Checker): no layout changes, only the shared tokens. `KeyFigure` is used
  there, so the admin page restyles its own tiles instead of changing the component.
- **Risk score page:** shares its parts with the workspace's Risk Scoring step.
- **Template scoring and Fact Finder pages:** long because they are long forms with a section list
  and filters, not because they are cluttered.

## 2026-11-23 — Quote comparison page made simpler

The comparison page (`/quote-comparison/:id`) was too busy: about 6,400px tall for the demo farm,
with every difference shown twice (a page-wide "Key differences" block, then again in the stage),
the Error Checker banner twice and Sign off twice. Now (about 2,100px):
- insurers and one Error Checker banner, then straight into the three stage tabs (counts coloured
  red/amber);
- each stage's differences as one compact list (`FindingList` in `Findings.tsx`): severity, item and
  finding on one line, opening to each insurer's position and the suggestion; "Expand all";
- Stage 1's checks as one compact list (`ErrorCheckerChecks`), its prompts (`ErrorCheckerPrompts`)
  moved to the foot of the stage beside "Mark stage N as checked", so the broker reads first and
  confirms last;
- one Sign off (the banner above the stages once all three are checked).
`FindingCard` is unchanged (the broker dashboard still uses it).

## 2026-11-23 — Jeevan's own demo account

`jeevan@covercompass.co.uk` joins the demo brokerage as a Broker Account Owner (full access), on the
shared demo password, so nobody has to sign in as Roger. Added to `DEMO_ACCOUNTS` and the seeded team;
browsers with older demo data get him on load (`addMissingDemoOwners` in `mock/team.ts`), with no
reset needed.

## 2026-11-20 — Roger, James and Daniel are all Broker Account Owners

Project owner's request: full access for all three demo accounts. James and Daniel are now
`company_admin` with full access in the seed (`mock/team.ts`; Daniel's limited `DANIEL_ACCESS` is
gone). Browsers with older demo data are upgraded once on load (`promoteDemoOwners`, marker
`Root.demoOwnersPromoted`), so there's no need to reset demo data, and an owner changed afterwards in
the demo stays changed. Verified through the mock on fresh and older data.

## 2026-11-20 — Placement desk brought in line with the live underwriter portal

Checked against `haulage-motor-fleet-frontend` `feature/risk-scoring-portal` (f3ce30f, live).
- Submissions list: already the same as live (`SubmissionsBrowser`/`SubmissionRow`/`submissionRowModel`
  differ only in wording); unchanged.
- Risk Scoring Workspace: added for the desk (live's list of submissions at the Risk scoring stage,
  "New Risk Score"). Sidebar renamed and reordered to live's.
- Fact Finder Checker: added (list, new comparison, comparison page with run/re-run, report with
  filters, PDF and Word), checked against the organisation's own templates instead of Relentless's
  question set. Mock in `mock/factFinderComparisons.ts`, activity rules added.
- Restored `rememberSubmissionList(pathname)` in `AppShell` (lost in 08b01ce), so a submission opened
  from Desk Dashboard / Submissions / Risk Scoring Workspace keeps that list lit and its back link.
- Verified: tsc, eslint, build, `dist/` wording check, a Node run of the mock, and the pages in Chrome.
- Fixed: after Generate VRI, "Run VRI Analysis" span forever until a refresh. The automatic run was
  started inside an effect; React StrictMode's dev remount detached `useMutation`'s observer, so the
  poll never started. `AnalyzeStep` now starts it on the next tick (cancelled on cleanup). The same
  code is on live (`haulage-motor-fleet-frontend`), so it has the same problem in dev.

## Current status: Full POC implemented, not yet run

Every screen in the demo guide's happy path has been built (see "Completed" below). **Nothing has
been run, installed, type-checked, or linted yet** — this session's sandboxed shell was unavailable
(disk space), so all of this was hand-written without `npm install`/`tsc`/`eslint` ever executing.
Treat this as a careful first draft, not verified-working code, until someone runs the commands in
"First real session with npm — do this first" below.

---

## Decisions confirmed with the project owner (2026-07-29)

| Decision | Choice | Rationale |
|---|---|---|
| API base URL | `http://k8s-relentle-relentle-88e21c66a5-1343893275.eu-west-2.elb.amazonaws.com/api/v1` (deployed dev, HTTP only) | Real deployed backend, per `docs/DEBUGGING.md` §1 |
| Token storage | In-memory only (React context) | Smaller XSS exposure than sessionStorage; session lost on refresh is an accepted trade-off for a demo |
| `Submission.broker_id` handling | ~~Try `POST /submissions` without `broker_id` first; on rejection, fall back to auto-inviting a throwaway Broker and retry~~ — **superseded 2026-07-29**: ADR-0004 made omitted `broker_id` resolve to the caller's own user id for any role; the fallback was removed | The spec itself was updated to resolve this ambiguity, rather than the frontend needing to work around it |
| Document storage backend | S3 (real file storage) | Confirmed by project owner — real structured AI output (`structured_summary`) should be obtainable, not just the metadata-only fallback |
| ESLint | Kept (not skipped) | Low setup cost, already documented as a convention in CLAUDE.md §2/§8; the project owner left this to my judgement |
| Super Admin account | Already exists, confirmed by project owner | No bootstrap needed before first login |

## First real session with npm — do this first

In order, before writing any more feature code:

1. `npm install`
2. **Run the real API type generator and diff it against the hand-authored stand-in:**
   `npm run generate:api-types`, then compare the output against the current
   `src/api/generated/types.ts` (which was hand-transcribed from the spec by hand this session,
   *not* generated — see the warning comment at the top of that file). Replace it with the real
   output; fix any type mismatches this surfaces in `api/endpoints/*.ts` or the feature components.
3. `npm run typecheck` — fix whatever the hand-written code gets wrong (some risk areas noted
   below).
4. `npm run lint` — the ESLint config uses `--max-warnings 0`; a couple of `eslint-disable` comments
   were added deliberately (`AuthContext.tsx` for `react-refresh/only-export-components`,
   `LoginPage.tsx` for `react-hooks/exhaustive-deps`) — if lint reports either as unused, remove
   the comment; if lint reports new violations, fix them rather than suppressing.
5. `npm run dev` and walk the real flow against the deployed dev backend: Login (Super Admin) →
   Invite User → Logout → Accept Invite → Login (Company Admin) → Compare Documents → Upload →
   Run AI Analysis → Review & Approve → Publish.

## Known risk areas to verify first against the real backend

These are places where the implementation follows the spec/demo guide's documented intent, but
the exact runtime behaviour is untested (per CLAUDE.md §7's list, this frontend can't invent the
answer — it has to be observed):

- ~~`broker_id` fallback~~ — **resolved 2026-07-29**, see "ADR-0004" session log entry below.
- **File `content_type` on upload** (`src/features/submission-workspace/hooks/useDocuments.ts`):
  uses the browser's own `file.type`, cast to the spec's `SupportedContentType` enum. Some file
  types (`.rtf` especially) are inconsistently reported across browsers/OSes and may not exactly
  match the enum's expected MIME string, in which case the backend's own validation will reject it
  — not a bug to silently work around, but worth knowing before demoing with anything but PDFs.
- **`structured_summary` rendering**: per the demo guide §7, this data is described as being
  "rendered into the report sections too" once selected — this build renders `ReportSection.content`
  as-is (Markdown) and does not attempt to separately re-fetch or re-parse `structured_summary`,
  since there's no supported way to fetch it after the fact (no single-`AIAnalysisResult`-by-id
  endpoint). If the real report sections don't actually include this data in prose form, the Review
  screen will look sparser than the client's reference report — that's the real API gap documented
  in CLAUDE.md §7/demo guide §13, not something this build papered over.
- **CORS**: confirm `CORS_ALLOWED_ORIGINS` on the deployed backend includes
  `http://localhost:5173` (Vite's default dev port) — backend-side Helm values change
  (`docs/DEBUGGING.md` §11), out of this repo's control.

---

## Completed

- [x] Reviewed all reference docs (`FRONTEND_CLIENT_DEMO_GUIDE.md`,
      `docs/architecture/BACKEND_IMPLEMENTATION_BLUEPRINT.md`, `docs/architecture/openapi-phase1.yaml`,
      `docs/DEBUGGING.md`).
- [x] Created `CLAUDE.md` and this file; confirmed all open architectural decisions with the
      project owner (table above).
- [x] **Scaffold**: Vite + React 18 + TypeScript (strict) + Tailwind + ESLint/Prettier,
      `package.json`, `tsconfig*.json`, `vite.config.ts`, `.env.example`/`.env.development`,
      `README.md`.
- [x] **Config**: `src/config/env.ts` (single API base URL source, CLAUDE.md §3).
- [x] **API layer**: `src/api/client.ts` (bearer-token fetch wrapper, error normalization),
      `src/api/endpoints/{auth,users,submissions,documents,aiReviews,reports}.ts`. `src/api/generated/types.ts`
      is now the real `openapi-typescript` output (regenerated 2026-07-29); `src/api/types.ts` is the
      new alias layer every other file imports domain types from (see CLAUDE.md §6).
- [x] **Auth**: `src/auth/AuthContext.tsx` (in-memory token), `useAuth.ts`, `RequireRole.tsx` route
      guard.
- [x] **Shared components**: Button, Card, StatusPill, Modal, Spinner, MarkdownRenderer (sanitized),
      FileDropzone, PollingBanner, Stepper, TextField, EmptyState, Alert, AppShell/PageHeader
      layout.
- [x] **Login** (`features/login`) + **Accept Invite** (`features/accept-invite`) — RHF + Zod forms.
- [x] **Users / Invite User** (`features/users`, Super Admin only) — never says "Company" in copy
      (CLAUDE.md §5); shows the `admin_invitation_token` fallback link since SES may be sandboxed.
- [x] **Dashboard** (`features/dashboard`) — single "Compare Documents" button, per the demo guide.
- [x] **Submission Workspace** (`features/submission-workspace`) — one guided page with a 4-step
      stepper (Upload → Analyze → Review & Approve → Publish) derived from real submission/AI
      review/report state, not a separately-tracked wizard step. Approve is folded into the
      Review screen rather than being a separate page/step.
- [x] **Routing** (`src/routes/router.tsx`) — role-aware landing redirect, `RequireRole` guards on
      `/users` (Super Admin) and `/dashboard` + `/submissions/:id` (Company Admin/Underwriter/Broker).

## Not yet done

- [x] ~~Run the real `openapi-typescript` codegen~~ — done 2026-07-29; `src/api/types.ts` alias
      layer built on top of it (see session log).
- [ ] `npm run typecheck` / `npm run lint` against the current code — not run this session either
      (still no shell access); the `DeepRequired` alias layer and the endpoint-file import changes
      are believed-correct from manual review, not compiler-verified. Run these before trusting it.
- [ ] End-to-end manual walkthrough against the real deployed dev backend, including the
      now-simplified `createSubmission` (no more broker_id fallback to exercise).
- [ ] Verify a Broker/Underwriter account (not just Company Admin) can walk the full workflow now
      that ADR-0004 permits it — not yet tried, since the demo has so far only used the invited
      Company Admin account.

## Future improvements (explicitly out of scope for this POC unless requested)

- Report rejection path (`POST /reports/{id}/reject`).
- Dashboard widgets beyond the one button (`my-tasks`, `pending-reviews`, `ai-queue`,
  `recent-reports`, `statistics`).
- Second Broker/Underwriter account demo, role-switching beyond Super Admin → Company Admin.
- Audit log / report version history UI (`GET /audit-log`, `GET /reports/{id}/versions`).
- A richer VRI-format report layout (fact-finder checklist, categorised risk findings, pricing
  breakdown) — real backend work needed first (see demo guide §13, `CLAUDE.md` §7); not a frontend
  task alone.
- Test suite (Vitest + React Testing Library) — not built yet, POC scope only.
- HTTPS/production hosting — blocked on the backend getting TLS (`docs/DEBUGGING.md` §1: dev is
  HTTP-only, no prod AWS account exists yet).

---

## Session log

### 2026-07-29 — Planning session
- Reviewed all reference docs, confirmed 4 open architectural questions, created `CLAUDE.md` and
  this file, presented the implementation plan for approval.

### 2026-07-29 — Build session
- Project owner approved the plan, confirmed a Super Admin account already exists, and left the
  ESLint decision to my judgement (kept it — low cost, already a documented convention).
- Implemented the full POC per the approved plan (see "Completed" above). Sandboxed shell was
  unavailable all session (disk space) — nothing was run; see "First real session" above for the
  exact next steps and known risk areas to verify first.

### 2026-07-29 — First real run, CORS error on login
- Confirmed via `curl`/Swagger UI that `POST /auth/login` works fine against the deployed dev
  backend — the failure was CORS-specific to the browser app (`http://localhost:5173`), exactly
  the risk flagged above, not a bug in `api/client.ts`.
- **Fix applied**: added a `vite.config.ts` dev-server proxy (`server.proxy`/`preview.proxy`,
  `/api` → the deployed dev backend, server-to-server) and changed `.env.development`'s
  `VITE_API_BASE_URL` to the relative path `/api/v1` so the browser only ever calls same-origin
  `http://localhost:5173/api/...`. This is a **dev-only** workaround — documented in `CLAUDE.md`
  §3 and `.env.example` — a real hosted/deployed build of this app still needs the backend's
  `CORS_ALLOWED_ORIGINS` updated for that origin.
- Flagged a likely-next issue: the S3 direct-upload step needs its own S3 bucket CORS
  configuration (separate from the backend's `CORS_ALLOWED_ORIGINS`) — not yet hit or confirmed.
- Still outstanding: this fix itself hasn't been run/verified (shell still unavailable this
  session) — confirm `npm run dev` actually resolves the CORS error before relying on it.

### 2026-07-29 — ADR-0004: open workflow RBAC + real generated types
- Project owner updated `FRONTEND_CLIENT_DEMO_GUIDE.md` and `docs/architecture/openapi-phase1.yaml`:
  any company user (Broker, Underwriter, Company Admin) can now single-handedly walk the entire
  submission → upload → AI analysis → report → approve → publish workflow, not just Company Admin.
  This also resolved the `broker_id` ambiguity (omitting it now resolves to the caller's own id for
  any role) — see CLAUDE.md §7.
- Discovered `src/api/generated/types.ts` had, at some point between sessions, actually been
  regenerated for real (`npm run generate:api-types` was run, presumably during the CORS
  troubleshooting session) — it's now genuine `openapi-typescript` output (`paths`/`components`
  wrapper), no longer this session's hand-authored stand-in.
- That real output makes nearly every field optional (the spec marks almost nothing `required`),
  which would have broken every `api/endpoints/*.ts` file's imports and cascaded `possibly
  undefined` errors through most feature components. Rather than that, built `src/api/types.ts`: a
  `DeepRequired` alias layer over `components["schemas"]` for response types (request types are
  left with their real, meaningful optionality) — documented as a deliberate compile-time
  assumption, not a runtime validation layer, in that file's header comment.
- Repointed all 15 files that imported from `@/api/generated/types` to `@/api/types` instead.
- Simplified `createSubmission` (`api/endpoints/submissions.ts`) to a plain two-line function —
  removed the now-obsolete throwaway-Broker-invite fallback entirely.
- Updated stale RBAC-specific comments (`PublishStep.tsx`'s publish message no longer implies
  publishing is what unlocks Broker visibility, since ADR-0004 removed that restriction already).
- Updated `CLAUDE.md` §2/§6/§7/§9 to describe the new alias layer and ADR-0004.
- **Not done this session**: no shell access again, so none of this was type-checked, linted, or
  run. The `DeepRequired` type and every edited file are believed-correct from manual review of the
  real generated schema shapes (compared field-by-field against the previous hand-authored types —
  they matched structurally; only optionality and the export format changed), but this needs
  `npm run typecheck && npm run lint && npm run dev` before being trusted.

### 2026-07-29 — S3 upload CORS confirmed; virus scan stuck `pending`
- **Confirmed** the previously-flagged S3 bucket CORS gap (CLAUDE.md §3 "Related, likely to surface
  next"): direct browser→S3 upload (`uploadFileToS3`, `src/api/endpoints/documents.ts:45`) was
  blocked by the browser with no `Access-Control-Allow-Origin` header from the
  `relentless-ai-platform-documents-dev` bucket. This is a separate CORS surface from the backend
  API's `CORS_ALLOWED_ORIGINS` — fixed by the project owner adding an S3 bucket CORS policy
  allowing `http://localhost:5173`. Also noted in passing: the backend API's own
  `CORS_ALLOWED_ORIGINS` was set to `http://localhost:3000`, not Vite's actual `:5173` dev port —
  worth double-checking that's been corrected too, since the dev-server proxy (§3) currently masks
  whether it has.
- **New, still-open issue**: after a successful upload, `Document.current_version.virus_scan_status`
  stays `pending` indefinitely — `usePollUntil` (`src/hooks/usePollUntil.ts`) has no timeout (unlike
  the demo guide §12's pseudo-code, which includes a 60s deadline), so the UI polls forever and
  `deriveCurrentStep` (`src/features/submission-workspace/workspaceSteps.ts:27-31`) never advances
  past `"upload"` since it requires every document's `virus_scan_status === "clean"`. This looks
  like the backend's virus-scanning service not completing — nothing in `docs/DEBUGGING.md`
  documents a stub/mock scanner or known scanning outage, and the OpenAPI spec's `virus_scan_status`
  enum (`pending`/`clean`/`infected`) has no fourth "disabled" value to design around, so this isn't
  an ambiguity to route around in the frontend. **Decision: flag to the backend team as an infra bug
  and do not add a frontend bypass** — the project owner explicitly chose not to short-circuit this
  safety gate. Next step is for the project owner to check the backend/scanner logs; if it turns out
  scanning is deliberately disabled in this environment, that should become a documented API/spec
  change (a real terminal status value), not a silent frontend workaround.
- **Resolved same session**: project owner confirmed the backend now defaults new documents'
  `virus_scan_status` straight to `"clean"`. Checked every frontend reference to
  `virus_scan_status` (`useDocuments.ts`, `workspaceSteps.ts`, `UploadStep.tsx`) — none of them
  assume a delay or a real intermediate `pending` window, so **no frontend code change was
  needed**; the existing poll-until-not-pending logic already handles an immediate `"clean"`
  response correctly. Documented in `CLAUDE.md` §7 as a known current-deployment behaviour (scanning
  effectively disabled) so a future session doesn't mistake the untested `infected` alert path for
  broken code.
- **AI provider forced to Bedrock**: project owner confirmed the self-hosted provider isn't live
  yet, and `"auto"` routing on `POST .../ai-reviews/retry` currently resolves to self-hosted.
  Updated `useRetryAiAnalysis` (`src/features/submission-workspace/hooks/useAiWorkflow.ts`) to pass
  `{ force_provider: "bedrock" }` on every call instead of an empty payload (the `AIReviewRetryRequest`
  schema already supported this field per `openapi-phase1.yaml:1753-1759` — no spec/type change
  needed). Documented in `CLAUDE.md` §7 as a temporary pin, to be revisited once self-hosted is
  live and `"auto"` routing is trustworthy again.

### 2026-07-30 — Resume-workflow dashboard, report preview, published report view, PDF export

Addressed four gaps the project owner flagged: no way to see/resume in-progress submissions, no
way to view a published report on its own, no preview of the compiled report before
approve/publish, and no PDF export.

- **Dashboard resume list**: added `listSubmissions()` (`api/endpoints/submissions.ts`, wraps
  `GET /api/v1/submissions`, unfiltered — RBAC already scopes results server-side) and a
  `useSubmissions` hook (`features/dashboard/useSubmissions.ts`). `DashboardPage.tsx` now lists
  every submission below the existing "Compare Documents" card, each with a `StatusPill` and one
  action: **Resume** (routes to the existing `/submissions/:id` workspace, which already resumes
  at the correct step via `deriveCurrentStep` — no changes needed there) for anything not yet
  published, or **View report** for anything with `submission.status === "published"`.
- **Shared `ReportDocument` component** (new: `features/submission-workspace/report/ReportDocument.tsx`):
  a read-only, print-friendly render of a full `Report` (letterhead, version/AI-provider metadata,
  each section via the existing `MarkdownRenderer`, honesty-disclaimer footer per CLAUDE.md §7/§13).
  `Report` only ever carries Markdown `sections` — there's no separate `structured_summary` field on
  it (that's folded server-side into a section's content already) — so this is purely a
  layout/branding task, nothing fabricated. This one component now backs all three "look at the
  finished report" surfaces below, so they can't drift apart.
- **Preview before approve/publish**: `ReviewStep.tsx` and `PublishStep.tsx` each gained a
  "Preview report" button opening `ReportDocument` in a `Modal`. Extended `Modal` (`components/Modal.tsx`)
  with an optional `size` prop (`"md"` default, unchanged; `"xl"` for this wider use) rather than
  building a second overlay component — the only prior caller (`InviteUserModal`) is unaffected.
- **View published report + PDF**: new route `/submissions/:submissionId/report` →
  `features/report-view/ReportViewPage.tsx`. Renders `ReportDocument` plus a "Download PDF" button
  (only shown once `report.status` is `published`/`locked` — a draft never gets a PDF affordance,
  so an unfinished report can't be mistaken for final) that calls `window.print()`; added `@media
  print` rules (`styles/index.css`) and `print:hidden` on `AppShell`'s header so only the report
  itself prints — no new dependency, per the project owner's own suggestion to use the browser's
  print-to-PDF path rather than a client-side PDF library.
- **Navigation**: added "← Back to dashboard" links on `SubmissionWorkspacePage` and
  `ReportViewPage`, and a "View published report" button on `PublishStep` immediately after a
  successful publish.
- **Verification**: `npm run typecheck`/`npm run build` (`tsc -b`) still fail, but confirmed via
  `git stash` that this is **pre-existing and unrelated** — missing `@types/node`/no
  `vite-env.d.ts` ambient types (breaks `vite.config.ts` and every `import.meta.env` read in
  `config/env.ts`), plus two latent bugs in `AuthContext.tsx`, none of which this session touched.
  Ran `tsc --noEmit` directly against `tsconfig.json` (bypassing the broken project-reference
  build) and confirmed zero errors in every file this session touched. `npm run lint` passes (0
  errors; one pre-existing warning in `StatusPill.tsx`, not from this session). Also loaded every
  new/edited module through a live Vite dev server to confirm they transform without error. Not
  yet exercised against the real backend in a browser (no report data was available to click
  through) — worth a manual pass once a submission has reached a published report.
- **Follow-up worth fixing separately** (found, not fixed, since it's unrelated to this session's
  task): add `@types/node` + a `vite-env.d.ts` (`/// <reference types="vite/client" />`) so
  `npm run typecheck`/`npm run build` actually run to completion — right now they fail before
  reaching most of `src`, which means most type errors in this codebase (including the two in
  `AuthContext.tsx` this session found) have never actually been caught by CI/local typecheck.

### 2026-07-30 — Rebrand, accurate submission status, step back-nav, UI polish

Follow-up fixes/requests after the project owner tried the previous session's build against the
real backend.

- **Rebrand**: "Relentless AI Platform" → "Relentless VRI Platform" (`index.html`, `AppShell.tsx`,
  `LoginPage.tsx`), and every screen-facing "AI" reference reworded ("Run AI Analysis" → "Run
  Analysis", "AI-generated" → "Auto-generated", "AI provider" → "Provider", report title
  "Submission Report" → "VRI Report", etc.). Scoped to **UI copy only** — same relabeling
  precedent as CLAUDE.md §5's "never say Company" rule — TypeScript identifiers, API field names
  (`ai_provider_used`, `AIReview`, `/ai-reviews` endpoints) and code comments/`console.debug`
  labels were left alone; renaming those would be a much larger refactor with no UI-visible
  effect. Also added two display-label overrides in `humanizeStatus` (`lib/utils.ts`) for the
  `SubmissionStatus` enum's `ai_processing`/`ai_completed` values, which the generic
  snake_case→Title-Case transform would otherwise render as "Ai processing"/"Ai completed".
- **Bug fix — dashboard status always "draft"**: confirmed against the real backend that
  `Submission.status` (the 11-state lifecycle) is never advanced by anything this frontend calls
  (no step calls `PATCH /submissions/{id}/status`), so showing it raw was always stale. Added
  `deriveStatusLabel` (`workspaceSteps.ts`, built on the existing `deriveCurrentStep`) and a new
  `SubmissionRow.tsx` component — one row = one small component so it can call its own
  `useDocuments`/`useAiReviews(id, null)`/`useSubmissionReport` hooks (confirmed all three resolve
  to a single fetch in this call pattern, not indefinite polling) and derive a truthful status
  from real progress instead.
- **Step back-navigation**: `Stepper.tsx` gained a `reachableKeys` prop (click-gate, separate from
  `completedKeys`'s checkmark visual). `SubmissionWorkspacePage.tsx` now tracks a local
  `viewedStep` override, lets the user click back to any already-reached step via the stepper, and
  shows a "You're viewing a previous step — Continue to <step> →" banner to get back; resets
  automatically whenever real progress advances so a stale back-view can't linger.
  `deriveCurrentStep`'s original wizard-step logic is unchanged — this only adds a display-layer
  override on top of it.
- **Clearer buttons**: added a `Button` `"outline"` variant (brand-colored border/text — more
  visible than the existing all-gray `"secondary"` against a white `Card`) and applied it to the
  "Preview report"/"Preview final report" buttons in `ReviewStep.tsx`/`PublishStep.tsx`.
- **Dashboard redesign**: moved "Compare Documents" into the page header's action slot (one clear
  primary action, not a whole hero card) and replaced the flex list with a proper table (same
  `thead`/`tbody` pattern as `UploadStep.tsx`'s document table) — columns: Submission, Status,
  Documents, Created, Action.
- **Button-ordering audit**: confirmed every existing paired button row (`InviteUserModal`'s
  Cancel/Send invite, `ReviewStep`'s per-section Cancel/Save) already puts cancel/negative left,
  confirm/positive right — no changes needed there. Relocated the "← Back to dashboard" link on
  `SubmissionWorkspacePage`/`ReportViewPage` to sit above the page header as its own left-aligned
  line (breadcrumb-style) rather than inside the header's right-side actions slot, freeing that
  slot for `ReportViewPage`'s "Download PDF" action — puts back/negative left, forward/positive
  right even though they're not literally one button row.
- **Verification**: same approach as last session — `npx tsc --noEmit -p tsconfig.json` (the
  project's own `tsc -b`/`npm run typecheck`/`npm run build` remain broken by the pre-existing,
  unrelated issue flagged last session) shows zero new errors, only the same two pre-existing
  `AuthContext.tsx` errors; `npm run lint` clean (0 errors, same one pre-existing unrelated
  `StatusPill.tsx` warning); every changed/new module loaded 200 through the already-running dev
  server as a transform smoke test. Not yet re-verified in a live browser against the backend by
  this session — worth a manual click-through, especially the dashboard's per-row status now that
  it fetches real documents/AI-review/report data per submission.

### 2026-07-30 — VRI report visual redesign, then wired up real `structured_summary` cards

Two passes in one day, driven by the project owner supplying the client's reference report
(`docs/architecture/VRI_Report_Complete.html`) and asking for the report preview/download to match
it as closely as possible.

**Pass 1 — restyle the Markdown-only report** (before the backend's raw-JSON fix existed): traced
every AI-analysis endpoint and confirmed the demo guide's own suggested "fetch `structured_summary`
JSON directly" path didn't correspond to any real endpoint at the time (no `GET` for a single
`AIAnalysisResult` by id, nothing embedded in the `AIReview` list) — the only reliably-populated
real-data path was the Markdown already inside `sections[].content`. Restyled that path instead of
building a fetch that couldn't work: added `remark-gfm` (`MarkdownRenderer.tsx`) so backend Markdown
tables actually render as tables; reworked `.markdown-content` (`styles/index.css`) with
reference-style tables/arrow-bulleted lists/blockquote callouts, plus `print-color-adjust: exact` so
colours survive to the printed PDF; rebuilt `ReportDocument.tsx`'s chrome (gradient header, status
banner, section styling, footer) to match the reference report. Deliberately did not build the
fact-finder checklist or pricing breakdown — no backing field for either.

**Pass 2 — backend closed the gap this same day**: a separate session fixed the reachability
problem this one had flagged — `Report.structured_summary` (and `GET .../submissions/{id}/report`)
now returns the raw AI-extraction JSON directly (`applicant`, `additional_drivers`, `vehicle`,
`driving_history`, `claims`, `risk_findings`, `next_steps`, plus the original 8 flat fields),
present on every endpoint that returns a `Report`. Regenerated `src/api/generated/types.ts` via
`npm run generate:api-types` (a real, mechanical run — the diff is otherwise only ADR-0004 comment
wording elsewhere in the spec, no logic changes to review), then hand-authored a `StructuredSummary`
type in `src/api/types.ts` (the OpenAPI schema only declares `additionalProperties: true`, same
loose-bag treatment as `AIAnalysisResult.result`) and threaded it onto the `Report` alias in place of
the untyped bag.

Built `StructuredSummarySections.tsx` (new) — bespoke cards/tables off that JSON (VRI decision
figure, applicant/household, vehicle + security features, driving history, claims by-year + detail,
colour-coded risk-finding cards by `severity` (`success`/`warning`/`critical`), two-column next
steps) matching the reference report's actual styling, each block rendering only when its own data
is present (every field can independently be `null`/absent per CLAUDE.md §13). Wired into
`ReportDocument.tsx` **alongside**, not instead of, the Markdown `sections[]`: `structured_summary`
always reflects the *original* AI extraction behind `created_from_ai_review_id`, while `sections[]`
remains the only underwriter-editable/approvable content (`SectionEditor` edits `sections[]`, never
`structured_summary`) — replacing the Markdown rendering outright would have silently hidden any
underwriter edit from the preview/published/printed report.

- **Verification**: `npx tsc --noEmit -p tsconfig.json` — zero new errors (same two pre-existing
  `AuthContext.tsx`/`env.ts` errors as every prior session). `npm run lint` clean on every
  touched/new file. Visually verified in a real headless-Chromium browser (Playwright, installed
  this session) via a temporary mock-data preview route — added, screenshotted, then fully removed
  (`router.tsx` reverted, temp component deleted) — confirming no console errors, correct rendering
  on-screen, correct colour-adjusted rendering under print-media emulation (the actual PDF-export
  path), and all three risk-finding severity tones rendering correctly. Not yet exercised against
  the real deployed backend in a live click-through (no real submission with populated
  `structured_summary` was available this session) — worth doing once one exists, particularly to
  confirm the backend's actual field-null patterns match what this UI degrades gracefully around.

### 2026-07-30 — Six project-owner-reported UX fixes

Project owner reported six issues from actually clicking through the deployed app. Addressed all
six; none required a backend/spec change.

- **Upload no longer auto-advances**: `deriveCurrentStep` (`workspaceSteps.ts`) still flips to
  `"analyze"` the instant every document clears its virus scan — that's real backend truth and
  wasn't changed. What changed is `SubmissionWorkspacePage.tsx`: it now holds the *visible* step on
  `"upload"` behind a new `confirmedPastUpload` flag (a `useEffect`-initialized local state, seeded
  `true` only when a submission is resumed already past upload, so nothing needs re-confirming on
  reload) until the user clicks a new "Continue to analysis →" button in `UploadStep.tsx` (shown
  once `readyToAdvance` — every document clean, none pending/infected). `deriveCurrentStep` itself
  is untouched; this is purely a display-layer gate, same pattern as the existing `viewedStep`
  back-navigation override.
- **"Compare Documents" no longer creates an empty submission**: previously created a `Submission`
  immediately on click, so navigating away before uploading anything left a permanent 0-document
  row on the dashboard. The button now navigates to a new route, `/submissions/new`
  (`NewSubmissionPage.tsx`) — files are picked locally first (no network call), and only on
  "Start comparison" does `useStartSubmission` (`features/dashboard/useStartSubmission.ts`) call
  `createSubmission()` then upload the picked files, before navigating to the real
  `/submissions/:id` workspace. A submission still can't exist without an id before its first
  document upload (the API requires the id), so this defers creation to the *last possible moment*
  — the click that also uploads — rather than truly "after" upload as literally requested.
- **Preview buttons restyled + renamed**: `ReviewStep.tsx`'s "Preview final report" and
  `PublishStep.tsx`'s "Preview report" buttons are now both just "Preview report" → "Preview", with
  a small eye glyph (new `components/icons/EyeIcon.tsx`, inline SVG — not worth a library for one
  icon) prepended for a clearer affordance. Renamed both for consistency, even though the request
  named only the Publish step's ("last page") button.
- **Delete (archive) added for submissions**: the API has no `DELETE /submissions/{id}` — grepped
  the full `paths:` list in `openapi-phase1.yaml` to confirm. `PATCH /submissions/{id}/status` does
  support transitioning to the lifecycle's terminal `archived` state, though (same soft-delete
  precedent as document/company delete elsewhere in this spec — "nothing transitions out of
  archived" per the spec's own note). Added `updateSubmissionStatus` (`api/endpoints/submissions.ts`),
  a `useArchiveSubmission` hook, and a "Delete" button + confirm `Modal` on each `SubmissionRow` that
  archives the submission; `DashboardPage.tsx` filters `status === "archived"` out of the visible
  list. This is a soft-delete, not a real deletion — the record still exists server-side.
- **Documents column fixed**: `Submission.document_count` was observed to always read `0`
  regardless of real uploads (an API/summary-field gap, not a frontend bug — same category as the
  already-documented `Submission.status` always reading `"draft"`, CLAUDE.md §7/2026-07-30 session
  above). `SubmissionRow` already calls `useDocuments(submission.id)` for status derivation, so the
  "Documents" column now reads `documentsQuery.data.length` (a real, live count from
  `GET .../documents`) instead of the stale summary field — no column-hiding needed since a working
  dynamic value was already one hook away.
- **Login no longer resumes the last-viewed step**: `RequireRole.tsx` was redirecting to `/login`
  with `state: { from: location }`, and `LoginPage.tsx` honored it after a successful login — so
  closing the browser (which drops the in-memory-only token, CLAUDE.md §4) and logging back in on a
  bookmarked/restored deep URL (e.g. `/submissions/abc123`) landed straight back on that submission
  instead of the dashboard. Removed the `from`-location redirect entirely from both files; login now
  always navigates to the role's home screen (`/users` for Super Admin, `/dashboard` otherwise).
- **Dashboard visual polish**: added a gradient welcome banner (first name from `UserProfile.full_name`
  when available) explaining what the tool does in plain language, and a 4-tile "How it works"
  strip (Upload → Analyse → Review & approve → Publish) above the submissions table for first-time
  users — presentation-only, doesn't change `workspaceSteps.ts`'s real step derivation. Reworded the
  submissions table's empty/loading copy to be more specific ("upload your first set of policy
  documents" instead of a generic "start your first one").
- **Verification**: `npx tsc --noEmit -p tsconfig.json` — zero new errors (same two pre-existing
  `AuthContext.tsx`/`env.ts` errors as every prior session, unrelated to this session). `npm run lint`
  (targeted at every touched directory) clean. Not yet exercised against the real deployed backend
  in a live click-through this session — worth a manual pass, particularly the new
  `/submissions/new` create-then-upload flow and the archive/delete action's actual RBAC behaviour
  (the spec's own wording for the status-transition endpoint doesn't fully pin down role scoping
  beyond "same visibility as GET" — see the endpoint's summary in `openapi-phase1.yaml`).

### 2026-07-30 — Wired up `decision`/`fact_finder_checklist`/`pricing` (backend's follow-up VRI pass)

Backend closed the demo guide §13's last two gaps (fact-finder checklist, itemised pricing) with
three new `structured_summary` fields — `decision`, `fact_finder_checklist`, `pricing` — LLM
output following a fixed rule set matching the client's own reference sample (see the demo guide's
and `openapi-phase1.yaml`'s updated wording). The frontend's hand-authored `StructuredSummary` type
and its renderer both stopped at `next_steps` and silently dropped all three.

- Added `StructuredSummaryDecision`/`StructuredSummaryFactFinderItem`/
  `StructuredSummaryFactFinderChecklist`/`StructuredSummaryPricingAdjustment`/
  `StructuredSummaryPricing` to `src/api/types.ts`, and the three new optional/nullable fields onto
  `StructuredSummary` — same treatment as every other field there (no `DeepRequired`, since the
  LLM only populates what the source documents state).
- `StructuredSummarySections.tsx`: added `DecisionSection` (status badge, headline, VRI figure,
  narrative), `FactFinderChecklistSection` (item/status/notes table, ✓/⚠ styled like the existing
  security-features table), and `PricingSection` (base premium → adjustments → subtotal → IPT →
  estimated annual premium, matching the reference report's line-item layout), placed per the demo
  guide §13's section ordering (checklist before risk findings, pricing after). `DecisionSection`
  supersedes the older flat-field `VriDecisionCard` only when `summary.decision` is present, falling
  back to the old card for any analysis run before this field existed (kept, not deleted).
- `ReportDocument.tsx`: updated the class-doc comment and footer "Important note" copy that
  previously said the fact-finder checklist/pricing breakdown weren't rendered — both now are, with
  the caveat reworded to "LLM estimates against a fixed rule set, not a validated
  compliance-template lookup or rating/pricing engine decision" rather than "not available".
- Updated `CLAUDE.md` §7's now-stale "still genuinely unavailable" entry to reflect the resolved gap
  (same reason CLAUDE.md itself gives for keeping it in sync — a convention document is a bug once
  it drifts from the code).
- **Verification**: `npx tsc --noEmit -p tsconfig.json` — zero new errors (same two pre-existing
  `AuthContext.tsx`/`env.ts` errors as every prior session). `npm run lint`/`eslint` on every touched
  file clean. Not yet exercised against the real deployed backend in a live click-through — worth a
  manual pass once a submission with the three new fields populated is available, to confirm the
  status-badge tone mapping (`pass`/`fail`/`review`) matches what the backend actually sends (only
  inferred from the reference sample's `"pass"` value — the spec doesn't enumerate `decision.status`).

## British English convention (2026-07-30)

Added an explicit rule to `CLAUDE.md` §5: all user-facing copy and this repo's own docs prose must
use British spelling (organisation, colour, licence, behaviour, -ise/-yse endings, etc.), never
American. Code-level identifiers that must match an external contract — `openapi-phase1.yaml`
field/schema names, npm package names, CSS/Tailwind class names, HTML/SVG spec attribute values —
are explicitly exempt, as are internal TypeScript identifiers/filenames (renaming those is a
separate, larger refactor not undertaken here). Audited all of `src/` (excluding the generated
`api/generated/types.ts`) for existing American-spelled UI copy: found and fixed one instance —
`DashboardPage.tsx`'s "How it works" strip read "Analyze", now "Analyse" — everything else was
already British. Also fixed two stray "behavior"s in this file's own prose (above) for consistency.

## S3 static-site deploy pipeline via GitHub OIDC (2026-07-31)

Built the first deployment pipeline for this repo, per the project owner's request (see `CLAUDE.md`
§11 for the full reference). Chose S3 static website hosting over CloudFront (simplest option
matching the backend's own HTTP-only posture — no mixed-content issue to solve). Checked the
sibling backend repo directly before provisioning anything, per the owner's instruction, so nothing
was recreated: reused the AWS account's existing GitHub OIDC provider (`042743438718`, created by
the backend's `infrastructure/terraform/modules/github_oidc`) under a **new**, frontend-scoped IAM
role (`relentless-ai-platform-frontend-dev-github-actions`) — the backend's existing role is
repo-scoped to itself, so it couldn't be reused directly, but its exact trust-policy shape (the
`repository`/`sub` condition pair, needed because of a real numeric-org/repo-ID gotcha the backend
team had already hit and fixed) was copied verbatim rather than re-derived.

- AWS side (manual CLI, not Terraform-managed — see `CLAUDE.md` §11 for why): bucket
  `relentless-ai-platform-frontend-dev` (`eu-west-2`), public-read bucket policy (`s3:GetObject`
  only, no listing), static website hosting with `index.html` as both index and error document (the
  SPA-refresh trick `createBrowserRouter` needs), new IAM role + scoped permission policy
  (list/get/put/delete on only this bucket).
- New `.github/workflows/deploy.yml`: push-to-main → `npm ci` → `typecheck` → `lint` → `vite build`
  → OIDC → `aws s3 sync --delete`. Repo Variables required (owner to add manually in GitHub, not
  set by this session — `gh` wasn't authenticated here): `AWS_ROLE_ARN`, `S3_BUCKET_NAME`,
  `VITE_API_BASE_URL`, plus a `dev` Environment.
- Local commit blocked from pushing: the stored git credential's PAT lacks the `workflow` scope
  needed to add/modify `.github/workflows/*` — the owner will push via their own auth.
- **CORS still needs a follow-up in the backend repo**: a static S3 deploy has no dev-proxy (unlike
  `vite.config.ts`'s local-only one), so the browser will call the backend ALB directly once
  deployed. The exact fix is confirmed (`infrastructure/helm/relentless-backend/values.yaml`'s
  `corsAllowedOrigins`, comma-separated, already holds the `localhost` origins from a prior session)
  but not yet applied — needs the S3 site's origin added and that repo's `cd.yml` to redeploy.

### CI actually ran typecheck/lint for the first time — three real, pre-existing bugs surfaced

Since no `.github/` workflow existed before this session, `npm run typecheck`/`npm run lint` had
apparently never been run to completion end-to-end (confirmed: this file's own "VRI Report Format"
entries note "same two pre-existing `AuthContext.tsx`/`env.ts` errors as every prior session" —
known, but never actually fixed because the full `tsc -b` pipeline never got far enough to be
gated on in CI). The very first workflow run failed; fixed at the root cause rather than removing
the gate, per `CLAUDE.md` §8:

1. **`"typecheck": "tsc -b --noEmit"` is an invalid flag combination** once project references
   exist (`tsconfig.json` → `tsconfig.node.json`) — `--noEmit` on top of `-b` (build mode) disables
   emit for every referenced project, which TypeScript rejects for a composite project
   (`TS6310`). Fixed by dropping `--noEmit` (`tsc -b` alone already only type-checks in this
   repo's setup, matching what `npm run build`'s own `tsc -b` step already does).
2. **`@types/node` was never a dependency**, so `vite.config.ts`'s `node:path` import and
   `__dirname` had no type declarations. Added as a devDependency.
3. **`src/vite-env.d.ts` never existed** — the standard Vite reference file that types
   `import.meta.env`. Without it, `src/config/env.ts`'s `import.meta.env.VITE_API_BASE_URL`/`.DEV`/
   `.PROD` accesses had no declarations. Added the standard one-line file.
4. **`api/types.ts`'s `LoginResponse` was miscategorised** — grouped with the request-type aliases
   (left as raw generated types) instead of the response-type section, which wraps everything in
   `DeepRequired` per the file's own documented convention (§6 in `CLAUDE.md`). Real effect:
   `access_token`/`expires_in` typed as optional even though a real login response always has them,
   breaking `AuthContext.tsx`'s `login()`. Moved it to the response section, wrapped in
   `DeepRequired` like every sibling response type.
5. **`StatusPill.tsx`'s `statusTone` export tripped `react-refresh/only-export-components`**
   under this repo's `--max-warnings 0` lint gate — the same class of warning `AuthContext.tsx`
   already suppresses inline for its own necessarily-co-located non-component export. Suppressed
   the same way for consistency rather than restructuring the file.
6. **`tsconfig.tsbuildinfo`/`tsconfig.node.tsbuildinfo`/`vite.config.d.ts` were committed to git by
   mistake** — `tsc -b`'s own incremental-build/declaration output, regenerated (and diverging)
   every time anyone runs `typecheck`/`build`. Untracked all three and added them to `.gitignore`.

Verified after all fixes: `npm run typecheck`, `npm run lint`, and `npm run build` all pass clean
from a fresh `npm install`.

## Direct-to-S3 upload failing on the deployed site: documents bucket CORS gap, now fixed (2026-07-31)

First real end-to-end test of the deployed static site
(`http://relentless-ai-platform-frontend-dev.s3-website.eu-west-2.amazonaws.com`) hit
`uploadFileToS3()` (`src/api/endpoints/documents.ts`) throwing `TypeError: Failed to fetch` /
`net::ERR_FAILED 204 (No Content)` on every upload, blocking "Start comparison". This is exactly
the gap flagged (but unconfirmed) in `CLAUDE.md` §3 — "Related, likely to surface next" — that the
documents bucket (`relentless-ai-platform-documents-dev`) needs its own CORS config, separate from
the backend's `CORS_ALLOWED_ORIGINS`.

The upload from `localhost:5173` worked fine, which briefly led to a wrong theory (a Chrome/S3
default-checksum interaction with bare `204` responses) before re-testing confirmed the real cause:
a live preflight `curl` with `Origin: http://relentless-ai-platform-frontend-dev.s3-website.eu-west-2.amazonaws.com`
returned a plain `403 Forbidden`, while the same check with `Origin: http://localhost:5173` returned
`200` with correct `Access-Control-Allow-*` headers. The bucket's CORS `AllowedOrigins` only had the
two localhost origins — the deployed site's origin was simply never added when the S3 deploy
pipeline was built (see the "S3 static-site deploy pipeline" entry above).

**Fixed**: updated the bucket's CORS config (via the `relentless-dev` AWS profile,
`aws s3api put-bucket-cors`) to add
`http://relentless-ai-platform-frontend-dev.s3-website.eu-west-2.amazonaws.com` alongside the
existing `http://localhost:3000`/`http://localhost:5173` entries. Verified with a re-run preflight
`curl` — now returns `200` with the correct `Access-Control-Allow-Origin` for the deployed origin.
This is a manual, non-Terraform AWS change (consistent with `CLAUDE.md` §11 — this bucket's own CORS
isn't IaC-managed either); if the documents bucket is ever re-provisioned, redo this CORS rule
alongside the other manual setup steps in that section.

## Rebrand: "Relentless VRI Platform" → "rrelentless - Haulage Motor Fleet Platform" (2026-07-31)

Project owner confirmed the exact new in-app display name, including the deliberate double-`r`
spelling. Scoped to **UI copy only**, same precedent as the 2026-07-30 "Relentless AI Platform" →
"Relentless VRI Platform" rebrand — TypeScript identifiers, file/component names, the npm package
name (`package.json`'s `name` field), the `env.ts` placeholder prod domain
(`api.relentless-ai-platform.example.co.uk`), and this repo's own doc titles (`CLAUDE.md`,
`README.md`, both still describing the overarching "Relentless AI Platform" project, distinct from
this demo's in-app display brand) were all left untouched — none of those are user-visible product
branding, and CLAUDE.md §5's "relabel at the presentation layer only" precedent applies here too.

Grepped `src/` case-insensitively for every "relentless"/"VRI Platform" occurrence and updated the
four that are actually rendered to a user:

- `index.html` — `<title>`.
- `src/features/login/LoginPage.tsx` — sign-in screen heading.
- `src/components/layout/AppShell.tsx` — authenticated-screen header brand line.
- `src/features/submission-workspace/report/StructuredSummarySections.tsx` — the hardcoded
  fallback VRI decision paragraph (`VriDecisionCard`, used when `summary.decision` is absent)
  that names the platform inline ("meets all of Relentless's underwriting criteria…" →
  "…rrelentless's underwriting criteria…").

Checked `ReportDocument.tsx`/`ReportViewPage.tsx` (report letterhead/title) and confirmed neither
ever named the platform directly (`"VRI Determination Report"`/`"VRI Report"` — generic document
titles, not brand strings), so nothing there needed changing.

**Not done, flag if wanted**: `npm run typecheck`/`npm run lint` not re-run this session — these
were plain string edits (one JSX heading split across lines in `LoginPage.tsx`/`AppShell.tsx` to
fit the longer name) with no type/logic surface, low risk, but worth confirming in the next real
`npm` session per §10.

## Haulage Fleet UI — direct-entry workflow built (2026-08-03)

`FRONTEND_CLIENT_DEMO_GUIDE.md` §6a/§6b and `docs/architecture/openapi-phase1.yaml` gained a
second product line (`product_line: "haulage_fleet"`, ADR-0005) since the last session — many
vehicles + aggregated Confirmed Claims Experience (CCE) instead of a personal driving record, and
a price calculated by a deterministic engine, never LLM-estimated. Built the direct-entry path
(§6b, "recommended path for the frontend to build against" — synchronous, no document
upload/extraction dependency):

- **Regenerated `src/api/generated/types.ts`** (`npm run generate:api-types`) — it predated the
  fleet section of the spec and had no `Vehicle`/`ClaimsExperiencePeriod`/`FleetRatingCalculation`/
  `ProductLine` schemas at all. Added the corresponding alias types to `src/api/types.ts`,
  including a hand-authored `FleetRatingResultSnapshot` for `FleetRatingCalculation.result_snapshot`
  (an `additionalProperties: true` bag, same treatment as `StructuredSummary` — its `categories`
  row shape isn't documented anywhere in this repo, since `docs/ai-analysis/
  HAULAGE_FLEET_KNOWLEDGE_BASE.md` that CLAUDE.md/the demo guide reference isn't present here —
  rendered generically rather than guessing field names, see `CalculatePreviewStep.tsx`).
- **New `src/api/endpoints/fleet.ts`**: vehicles (list/create/delete — no batch-create, unlike
  document upload), CCE periods (list/create — no delete endpoint exists), and
  `fleet-rating-calculations` (run/latest).
- **New `src/features/fleet-submission/`** feature: `FleetWorkspacePage.tsx` (Vehicle Schedule →
  Claims Experience → Calculate & Preview → Review & Approve → Publish), one step component per
  screen, plus `fleetWorkspaceSteps.ts` mirroring `workspaceSteps.ts`'s derived-step pattern. The
  last two steps reuse `ReviewStep`/`PublishStep` from `submission-workspace/` completely
  unchanged, per the demo guide's own note that they're identical for both product lines.
- **Split `/submissions/:submissionId` by `product_line`**: `SubmissionWorkspacePage.tsx` is now a
  thin dispatcher (fetches the submission once, then renders either the renamed
  `PersonalMotorWorkspace` or `FleetWorkspacePage`) — one canonical submission URL regardless of
  product line, and each branch owns its own hooks so a fleet submission never triggers
  personal-lines-only queries or vice versa.
- **Split the dashboard's `SubmissionRow` the same way** (`PersonalMotorSubmissionRow` /
  `FleetSubmissionRow`, sharing row/delete-modal markup via a new `SubmissionRowShell`) — a fleet
  submission has no documents, so the existing `deriveStatusLabel` ("no documents = draft") would
  have shown every in-progress fleet submission as permanently "Draft" on the dashboard. Added
  `deriveFleetStatusLabel` (vehicles/CCE periods/latest calculation/report-driven) instead.
- **Dashboard entry point**: a second button, "+ New Fleet Submission", next to "Compare
  Documents" — creates the submission immediately on click (no file-picking step first, unlike
  `NewSubmissionPage`, since the fleet engine runs off directly-entered data).
- Vehicle `type`/`cover` are dropdowns (new shared `src/components/Select.tsx`), not free text —
  per the demo guide, neither is DB-constrained, so a typo would silently zero-rate a category.
  The option lists (`fleetOptions.ts`) come from the demo guide's own text, since the knowledge
  base doc that would confirm them isn't in this repo — flagged as client-unconfirmed placeholders
  there, same as the guide itself flags them.
- CCE period "Add period" form defaults to the client's own Friend Haulage Ltd worked example
  values (demo guide §6a) rather than zeros, so a demo run can click straight through.

**Verified this session**: `npm run typecheck` and `npm run lint` both clean; `npm run dev` boots
and serves `/` (HTTP 200). **Not verified**: no click-through against a real backend (this
environment has no browser automation and no Company Admin/Super Admin credentials for the
deployed dev backend) — the full Vehicle Schedule → CCE → Calculate → Create Report → Approve →
Publish path needs a real walkthrough before a client demo, same as every other screen's caveat in
"Known risk areas" above. In particular: the exact shape of `result_snapshot.rpv_apportionment.
categories` rows is unconfirmed (rendered generically, see above) and the `FleetRatingCalculation`
"400 if no CCE periods recorded" error path is only guarded client-side by disabling the button,
not yet observed against the real API.

## Haulage Fleet doc update traced to one real rendering bug, fixed (2026-08-04)

`FRONTEND_CLIENT_DEMO_GUIDE.md` gained a further update after the previous session (no new API
endpoints — `docs/architecture/openapi-phase1.yaml` is unchanged vs the commit that already
implements the fleet UI): the fleet-rating engine's `structured_summary` output now also populates
`coverage_issues`/`risk_findings`/`next_steps`/`fact_finder_checklist` (previously personal-lines
only), via two different code paths (direct-entry: AI-free fact-finder-only check;
document-upload, not built here: a second grounded AI call populating all four).

Traced this through `StructuredSummarySections.tsx` rather than assuming it "just worked" from the
existing generic rendering, and found it didn't, for one field: **`coverage_issues` had no
independent render path** — it only ever rendered inside the legacy `VriDecisionCard` block, which
never renders once `decision`/`pricing` are populated (the newer `DecisionSection` path takes over
instead) and never renders at all for a fleet report (no `premium`/`policy_number`/etc.). This was
a real, pre-existing gap for *any* report using the newer `decision` field, not fleet-specific —
just newly visible because the updated demo guide's fleet example JSON is the first place
`coverage_issues` appears alongside a fields set that never triggers `VriDecisionCard`. Fixed by
adding a standalone `CoverageIssuesSection`, rendered unconditionally alongside the others.

Everything else in the doc update (the fact-finder/risk-findings automation itself, the
`compliance_assessment` Markdown section, the claims root-cause pattern-matching) is backend-only
behaviour the existing generic rendering already covers — confirmed by reading, not assumed.

**New**: `docs/FLEET_WORKFLOW.md` — a frontend-implementation companion to the demo guide's
§6a/§6b (screen-by-screen file map, API mapping, how `structured_summary` renders, known gaps),
referenced from `CLAUDE.md`'s source-of-truth table. `npm run typecheck`/`npm run lint` both clean
after the `StructuredSummarySections.tsx` change.

## Haulage Fleet: built the document-upload path too (2026-08-04, same day)

The demo guide's §7 "Frontend call count" clarification (added right after the previous entry
above) confirmed something worth acting on: the document-upload path onto a fleet submission
(demo guide §6a's "other way in") is, from this frontend's point of view, **identical** to the
personal-lines flow — one `POST .../ai-reviews/retry` call, one `GET .../ai-reviews` poll loop,
then the same `select`/approve/publish calls. The backend running two AI calls internally
(extraction, then a narrative call) inside that one `retry`-triggered background task doesn't
change anything the frontend does. That meant `UploadStep`/`AnalyzeStep`/`ReviewStep`/
`PublishStep` — none of which ever checked `product_line` — could be reused verbatim for a fleet
submission. Built this as a second entry method alongside the existing manual-entry wizard,
rather than replacing it, per the user's explicit ask to keep both:

- **Renamed `PersonalMotorWorkspace.tsx` → `DocumentUploadWorkspace.tsx`** (same content,
  unchanged) — it's genuinely shared across both product lines now, not personal-lines-specific.
  `SubmissionWorkspacePage.tsx`'s dispatcher updated to match.
- **New `steps/ChooseEntryMethodStep.tsx`** — "Enter details manually" vs "Upload documents",
  shown only for a fleet submission with no fleet data of any kind yet (no vehicles, no CCE
  periods, no calculation, no documents).
- **New `deriveFleetEntryMode`** (`fleetWorkspaceSteps.ts`) — there's no API field recording which
  path a submission is on, so this infers it from real data: documents present → `"automation"`
  (checked first — the extraction worker writes real Vehicle/CCE rows too once it runs, so a
  submission on this path will eventually show both); vehicles/CCE/calculation present →
  `"manual"`; neither → `null` (show the choice screen). This means the choice screen never
  reappears once either path has produced anything, including after a page reload.
- **`FleetWorkspacePage.tsx`** now makes this dispatch decision itself: `"automation"` renders
  `<DocumentUploadWorkspace />` directly (no wrapping fleet chrome — it's a complete page); `null`
  renders the fleet `AppShell`/`PageHeader` around `ChooseEntryMethodStep`; `"manual"` is the
  existing Vehicle Schedule → Claims Experience → Calculate & Preview wizard, unchanged.
- **`FleetSubmissionRow.tsx`** (dashboard) now also computes `deriveFleetEntryMode` and picks its
  status deriver accordingly — `"automation"` reuses `deriveStatusLabel` (the exact,
  product-line-agnostic function `PersonalMotorSubmissionRow` already uses) and shows a document
  count; otherwise `deriveFleetStatusLabel` and a vehicle count, as before. Without this, a fleet
  submission on the document-upload path would have shown "Draft" on the dashboard forever (no
  vehicles until extraction actually runs), the exact bug the original fleet-status split was
  built to avoid.

Updated `docs/FLEET_WORKFLOW.md` throughout to describe both paths as built (previously
documented path 2 as an explicit, deferred gap) — §1/§2/§5 rewritten, §4 updated for entry-mode
awareness, §6 turned into a running history section, §7's "no document-upload alternative" gap
removed (no longer true) and replaced with the entry-mode-heuristic caveat that replaced it.

**Verified this session**: `npm run typecheck` and `npm run lint` both clean. **Not verified**: no
click-through against a real backend — same caveat as the earlier fleet-build entry above, still
applies to both paths now.

## Diagnosed a published fleet report missing all narrative content (2026-08-04)

User generated a real PDF via the automation (document-upload) path and asked whether the missing
detail vs. a single-user (personal-lines) report was a backend gap or something forgotten in the
UI. Reviewed the PDF page by page: the deterministic-engine content (extraction counts, CCE table,
premium variants, RPV apportionment) rendered correctly, but the VRI decision box, Coverage
Issues, Fact-Finder Checklist, Risk Findings, Pricing breakdown, and Next Steps were all absent —
and the `compliance_assessment`/`recommendations` Markdown sections showed as empty headers with
no body content at all.

Traced the actual rendering path this PDF came from (`ReportViewPage.tsx` → `ReportDocument.tsx` →
`StructuredSummarySections.tsx`) rather than guessing, and confirmed (via `grep`) there is **no**
`product_line` branching anywhere in that pipeline — it's the identical code a personal-lines
report renders through, and every card component already degrades to "render nothing" when its
own field is null, never erroring. Concluded this matches the demo guide's own documented failure
mode for the second (narrative) AI call on this path: if it fails, the first call's calculation/
`AIReview` are already committed and render fine, but the narrative fields stay absent — exactly
what the PDF showed. Reported this analysis back rather than making a speculative code change, and
asked for the raw `GET /reports/{id}` JSON or backend logs to confirm before concluding further.
Backend investigation against that report's `ai_review_id` ("b717c23e...") is in progress as of
this entry (see the next entry below for what came out of the docs update that followed).

## Haulage Fleet: added the invoice block (commercial discount/IPT) (2026-08-04, same day)

A backend update (independent of the diagnosis above, though the same demo-guide review surfaced
it) added two new optional request fields to `POST .../fleet-rating-calculations` —
`commercial_discount_percentage`/`ipt_percentage`, both **fractions** (`0.1` for 10%, not `10`,
defaulting to `0.0` pending real client figures) — and a new `result_snapshot.invoice` block on
the response: `calculated_gwp` → `commercial_discount_amount` → `discounted_gwp` → `ipt_amount` →
`total_payable`, plus its own `rate_adequacy` (distinct from `rpv_apportionment`'s advisory-only
one).

**Found the OpenAPI spec hadn't actually been updated to match** — `FRONTEND_CLIENT_DEMO_GUIDE.md`
documented both new fields with example JSON, but `grep`ping `docs/architecture/
openapi-phase1.yaml` for them came back empty. Since this repo's own convention treats the spec
file as the source for generated types (CLAUDE.md §2/§6: "regenerate whenever the spec file
changes"), updated the spec directly — added `commercial_discount_percentage`/`ipt_percentage` to
`FleetRatingCalculationRequest`'s schema (no schema change needed for `result_snapshot.invoice`,
since `result_snapshot` is already `additionalProperties: true`) — and re-ran
`npm run generate:api-types` rather than hand-typing around a stale spec. **Flag this to whoever
owns the spec file normally**: if the backend team's own copy already has these fields defined
differently, reconcile against that instead of this edit.

Code changes:
- `src/api/types.ts` — `FleetRatingResultSnapshot.invoice` (hand-authored, same "additionalProperties
  bag" treatment as `fleet_rating`/`rpv_apportionment`).
- `src/api/endpoints/fleet.ts` — `runFleetRatingCalculation`'s default payload now includes both
  new fields (they're non-optional-with-default in the generated request type, same pattern as
  `override_ccpv_input`).
- `src/features/fleet-submission/steps/CalculatePreviewStep.tsx` — two new inputs ("Commercial
  discount %", "Insurance Premium Tax %"), entered as a normal 0-100 number and divided by 100
  before the request — the API's fraction convention is a real gotcha worth hiding from the user,
  not exposing as "enter 0.1 for 10%." Added an "Invoice" card rendering the new block, plus a
  `formatPercent` helper in `lib/utils.ts` for `rate_adequacy`.
- `docs/FLEET_WORKFLOW.md` — new session-history entries (reordered newest-first), §2/§7 updated.

**Verified this session**: `npm run typecheck` and `npm run lint` both clean. **Not verified**: no
click-through against a real backend, and specifically not yet confirmed whether the deployed
backend's actual `FleetRatingCalculationRequest`/`result_snapshot` shape matches what was just
added to the spec — reconcile against a real response before demoing this.

## Reconciled against the backend's own openapi-phase1.yaml (2026-08-04, same day)

The user replaced this repo's `docs/architecture/openapi-phase1.yaml` with the backend team's own
copy (validated with `openapi-spec-validator`, cross-checked field-by-field against the real
Pydantic schema on their side) — superseding the hand-edit from the entry above. Re-ran
`npm run generate:api-types` against it and diffed the result: **only description/comment text
changed** (clearer wording on `commercial_discount_percentage`/`ipt_percentage`/`result_snapshot`)
— field names, types, and defaults are byte-identical to what was guessed from the demo guide.
Checked every other code-level addition from that entry against the now-authoritative field names
(`api/types.ts`'s `FleetRatingResultSnapshot.invoice`, `api/endpoints/fleet.ts`'s default payload,
`CalculatePreviewStep.tsx`'s fraction conversion) — no drift, nothing to fix.
`npm run typecheck`/`npm run lint` both clean.

## Wired up `client_name`/`key_rating_factors`/`assumptions_and_exclusions` (2026-08-07)

The backend added three fields to `structured_summary` (see `docs/architecture/openapi-phase1.yaml`
and `FRONTEND_CLIENT_DEMO_GUIDE.md` §7's 2026-08-07 notes): `client_name` (Haulage Fleet — "who is
buying this insurance"), and `key_rating_factors[]`/`assumptions_and_exclusions[]` (deterministic
consolidations of existing fields, generic across both product lines). None of the three existed
yet on `StructuredSummary` in `src/api/types.ts` — added them, plus a new
`StructuredSummaryAssumption` (`assumption`/`detail`) interface for the latter's row shape.

`ClientQuoteDocument.tsx` (the broker/client-facing VRI quote) previously hardcoded "Prospective
Insured" to a fabricated placeholder company name, and rendered "Key Rating Factors Considered"/
"Assumptions & Stated Exclusions" from static, submission-agnostic arrays that had nothing to do
with the actual submission. Replaced all three with the real fields: "Prospective Insured" now
reads `structured_summary.client_name ?? .applicant.full_name`, falling back to "—" (not a
fabricated name) when neither is present; the two list/table sections now render from
`key_rating_factors`/`assumptions_and_exclusions` and hide entirely when empty, matching the rest
of this component's per-field degradation pattern. "Broker" and "Proposed Cover Period" still have
no backing field anywhere in the API, so those two keep their static placeholder copy.

`StructuredSummarySections.tsx` (the underwriter report) had no rendering at all for the two new
consolidated fields — added `KeyRatingFactorsSection` (bullet list, placed after Coverage Issues)
and `AssumptionsExclusionsSection` (2-column table in a `ColumnBox`, placed after the Fact-Finder
Checklist since most rows are checklist gaps) and wired both into the render order/comment in
`StructuredSummarySections()`.

`npm run typecheck`/lint on the changed files: clean (one pre-existing unrelated warning on
`ClientQuoteDocument.tsx`'s unused `formatTurnaround` — confirmed present before this session's
changes too, not introduced here).

## "Get New Quote" no longer creates a submission on click (2026-08-07, same day)

Same bug `useStartSubmission`/`NewSubmissionPage` already fixed for "Compare Documents" (personal
lines), but never applied to the Haulage Fleet button: clicking "Get New Quote" on the dashboard
called `useStartFleetSubmission().mutate()` immediately, creating a real `haulage_fleet`
submission before the user had even picked an entry method (manual vs. upload documents,
`ChooseEntryMethodStep`) — an abandoned click left a permanent 0-document/0-vehicle row on the
dashboard.

Added a pre-submission page, `NewFleetSubmissionPage.tsx` (`/submissions/new-fleet`), fronted by
the existing `ChooseEntryMethodStep`, mirroring how `NewSubmissionPage` already defers creation:
- **Manual entry** has nothing to defer on (no documents/files involved at all) — the submission
  is still created immediately once this method is chosen, same as before, via the existing
  `useStartFleetSubmission` (doc comment updated to reflect the new call site). Passes
  `state: { fleetEntryMode: "manual" }` on navigation so `FleetWorkspacePage` doesn't immediately
  ask the same "how would you like to build this" question again before any real vehicle/CCE data
  exists to derive it from (`FleetWorkspacePage.tsx`: seeds `entryModeChoice` from
  `location.state` via `useLocation`, real derived data still wins per the existing precedent).
- **Upload documents** now behaves exactly like `NewSubmissionPage`: a `FileDropzone` + file list,
  with the submission (and its documents) only created once ≥1 file is picked and "Start fleet
  submission" is clicked — new hook `useStartFleetDocumentSubmission.ts`, a straight copy of
  `useStartSubmission`'s create-then-batch-upload-then-S3-upload sequence with
  `product_line: "haulage_fleet"` hardcoded. No navigation-state trick needed here:
  `deriveFleetEntryMode` already resolves to `"automation"` the instant real documents exist.

`DashboardPage.tsx`'s "Get New Quote" button now just navigates to `/submissions/new-fleet`
(dropped the `useStartFleetSubmission` call/loading/error-alert it used to own directly). Added
the new route to `router.tsx`. `npm run typecheck` clean project-wide; `npm run lint` on every
changed/new file in this entry: clean (the pre-existing `formatTurnaround` warning above is the
only thing keeping the full-project `npm run lint` non-zero, unrelated to this change).

## Dashboard "Your submissions" list now shows the real client name (2026-08-07, same day)

`submission.notes` is always one of two static defaults (`createSubmission`'s fallback text —
"Demo submission" for personal lines via `useStartSubmission`, "VRI submission" for fleet via
`useStartFleetSubmission`/`useStartFleetDocumentSubmission`) — every row in the table showed the
exact same unhelpful label regardless of which real submission it was, since nothing ever sets a
per-submission name anywhere in this API.

Both row components (`PersonalMotorSubmissionRow.tsx`/`FleetSubmissionRow.tsx`) already fetch this
row's own `Report` via `useSubmissionReport` (for status derivation) — so once a report exists,
its `structured_summary.client_name` (Haulage Fleet)/`.applicant.full_name` (personal lines) is
already sitting there unused. Wired it up as a new `clientName` prop on `SubmissionRowShell.tsx`:
when present, it becomes the row's primary bold label, with the original notes/id text kept as a
small grey secondary line underneath rather than dropped; when absent (no report yet — still
uploading/entering data), the row renders exactly as it did before. Same fallback expression
`ClientQuoteDocument.tsx`'s "Prospective Insured" already uses, reused here rather than
reinvented. No new query — this piggybacks on data both rows were already fetching.

No API/type changes needed (`client_name`/`applicant.full_name` already added to `StructuredSummary`
in the entry above). `npm run typecheck`/lint on the three changed files: clean.

## Broker role: invite, submission, decline/resume, and report-routing flows built (2026-08-12)

Extended the app to support a second company-side actor, Broker, alongside the existing Company
Admin/Underwriter. `Role` already had a `broker` value and the backend already scoped
`GET /submissions` to "own only" for Broker and permitted `POST /users/invite` with that role — none
of this was wired into the frontend before this session. No backend/API changes were needed for any
of this; two deliberate frontend-only stopgaps were used where the API genuinely has no field yet
(see below), confirmed with the project owner before building rather than invented silently.

**Fixed a real bug while here**: the Super Admin's "Invite user" Copy button
(`InviteUserModal.tsx`) called `navigator.clipboard.writeText()` unguarded, unawaited, with no
success/failure feedback. `navigator.clipboard` is `undefined` outside a secure context, and this
app is deployed HTTP-only (§3) — so on anything but `localhost` the click silently threw and did
nothing. Extracted a new shared `src/components/CopyableLinkField.tsx` (feature-detects the
Clipboard API, falls back to `execCommand("copy")` via the input's existing text-selection, and
shows "Copied"/"Copy failed" on the button) and reused it for both this fix and the new Invite
Broker flow below, rather than duplicating the same bug-prone logic twice.

**Invite Broker** (`src/features/brokers/`): mirrors `InviteUserModal.tsx`'s form → success-screen
shape, but calls the already-existing, previously-unused `inviteUser()` endpoint
(`POST /users/invite`, `{email, role: "broker"}`) rather than `createCompany()` (the Super Admin's
company-creation flow) — a different endpoint/response shape (`Invitation.token`, not
`CompanyCreateResponse.admin_invitation_token`). Entry point is a new "Invite broker" button on
`DashboardPage.tsx`, gated on the signed-in user holding `company_admin` or `underwriter` (both
permitted by the endpoint's own documented RBAC; Broker itself doesn't see it). No changes needed to
`AcceptInvitePage.tsx` — it was already generic on the `token` query param regardless of role.

**Role-aware "Get New Quote"** (`NewFleetSubmissionPage.tsx`): a Broker-only user now sees a new
first screen (`BrokerCompanyDetailsStep.tsx`) asking for the insured's organisation name/reference
number before `ChooseEntryMethodStep` — skipped entirely for Broker, since manual Vehicle
Schedule/Claims Experience entry is an underwriting task, not theirs. **Stopgap, confirmed with the
project owner**: the API has no field for these two values on `Submission`/`SubmissionCreateRequest`
(only a post-AI-extraction field exists) — composed into the existing free-text `notes` field
instead (`brokerNotes.ts`), clearly commented as temporary pending a real backend field; nothing
parses it back apart. After a Broker's upload completes, they're redirected to `/dashboard` (not the
internal workspace) with a one-off "Thank you for submitting your documents…" banner, via the same
`location.state`-read-once idiom `fleetEntryMode` already used.

**Decline flow — didn't exist at all before this session** (`PROGRESS.md`'s "Future improvements"
list had it as explicitly out of scope). Added `rejectReport()`/`useRejectReport` mirroring
`approveReport`/`useApproveReport` exactly, and a "Decline / request changes" button next to
"Approve report" in `ReviewStep.tsx`, opening a new `DeclineReportModal.tsx`. **Second stopgap**: a
decline reason (`Approval.comments`) is only ever returned synchronously from the reject call
itself — no GET endpoint anywhere returns it again later, and `/audit-log` explicitly 403s Broker
per the spec — so there was no way for a Broker to read back *why* a report was declined. Reused the
existing, previously-unwrapped `GET/POST /submissions/{id}/comments` (`SubmissionComment`, scoped
identically to submission visibility) as that durable record: the decline modal writes the same
reason text there too. New `src/api/endpoints/submissionComments.ts` +
`useSubmissionComments.ts`.

**Found and fixed a real gap while wiring the decline→resume path**: re-running analysis after a
decline was silently impossible in three places even with the reject endpoint working —
`AnalyzeStep.tsx`'s "Run Analysis" button permanently disables itself once any review has ever
succeeded (never re-enables), and `ReviewStep.tsx`'s auto-select effect only fires when no report
exists yet, so a fresh AI review never gets pulled into an *existing* report even though
`selectAiReview`'s own endpoint already supports exactly that (adds a new version, resets status to
`draft`). Fixed both: `AnalyzeStep` now allows re-running when the report is `rejected`
(`canRerun`), and `ReviewStep` shows a "newer analysis available → Use latest analysis" prompt when
`latestReview.id !== report.created_from_ai_review_id`. Without this, "decline → Broker uploads more
→ Company User reruns analysis and continues review" would not have worked at all.

**Broker: rejected-submission view + additional documents** — `workspaceSteps.ts`/
`fleetWorkspaceSteps.ts` previously mislabelled a `rejected` report as "In review" on the dashboard;
both now return "Changes requested" (danger tone). `DocumentUploadWorkspace.tsx` (shared by both
personal-lines and fleet-document-upload submissions) gained a Broker-only early-return branch when
`report.status === "rejected"`: a banner, a new `RejectionFeedback.tsx` (renders the submission's
comments oldest→newest, latest emphasised), and the existing `UploadStep` pointed at the same
`submissionId` — never a new submission. Known accepted gap, not built: manual-entry fleet
submissions have no documents at all, so a decline on one of those has no resume path.

**Broker report routing** — reused the existing reduced "Client Quote" view
(`ClientQuoteDocument`/`ClientQuoteViewPage`) as the Broker's report rather than building a new
report type (confirmed with the project owner — there's no backend concept of a distinct "Broker
Report" schema, only a visibility rule). `ReportViewPage.tsx` now redirects a Broker-only user
straight to `/submissions/:id/report/client-quote` immediately after the `!submissionId` guard — one
choke point covering every entry path (dashboard row, `PublishStep`'s link, a typed URL).
`ClientQuoteViewPage.tsx`'s title reads "Broker Report" for that audience and its "← Back" button now
goes to `/dashboard` instead of the internal `/report` URL it used to hardcode (which would have
leaked Broker straight back into the page the new guard exists to keep them out of).
Underwriter/Company Admin see both views exactly as before — no change to their path.

`npm run typecheck`, `npm run lint` (`--max-warnings 0`), and `npm run build` all clean on the full
changeset. Not yet run end-to-end against the real deployed dev backend — do that next (Invite
broker → accept → Broker submits a quote → Company User declines with a reason → Broker sees it and
uploads more → Company User reruns analysis and publishes → Broker views the Broker Report).

## Broker "Resume" was still dropping them into the full internal workflow (2026-08-12, same day)

Real-account testing (project owner, logged in as a Broker) found that `DocumentUploadWorkspace.tsx`'s
Broker-only branch above was scoped too narrowly — it only replaced the Analyze/Review/Publish
workflow with the documents-only view when the report was `rejected`; for every other status
(`draft`/`in_review`/`approved`-not-yet-published/etc.) "Resume" still dropped a Broker straight into
the full guided workspace, including "Run AI Analysis" — a screen action that's explicitly not
theirs (that had been a known, called-out scope boundary in the plan for this feature, deliberately
left as ADR-0004's standing open-workflow behaviour, but the project owner wants it closed now that
it's been seen in practice).

Fix: the Broker-only early return in `DocumentUploadWorkspace.tsx` no longer checks
`report?.status === "rejected"` before applying — it now applies unconditionally for a Broker-only
user, on every visit regardless of status. Within it: shows the rejection banner + feedback only
when `status === "rejected"`, otherwise a neutral "our underwriting team is reviewing this" banner;
either way, ends with `UploadStep` so a Broker can always add or replace documents on the same
submission. Analyze/Review/Publish are now never reachable by a Broker via this page, full stop —
`npm run typecheck`/`lint` clean.

## Haulage Fleet — the actual root cause (2026-08-12, same day)

**Backfilling this entry**: `docs/architecture/openapi-phase1.yaml`'s `retry`/`select` endpoint
descriptions and `FRONTEND_CLIENT_DEMO_GUIDE.md`'s §7/§8 both already cite this exact heading as
the incident write-up behind their new ⚠️ Critical warnings — those doc edits landed in the working
tree before this entry did. Writing it now so the cross-reference resolves to something real.

**The root cause**: `POST .../ai-reviews/retry` always creates a brand-new `AIReview`, entirely
independent of whatever `Report` already exists for that submission — it never updates the
existing Report's underlying analysis. The *only* thing that ever pulls a review's content into a
Report is `POST /ai-reviews/{id}/select`, called with that specific review's id. Retrying analysis
a second time (e.g. because a Broker uploaded an additional document after a Company User
requested changes) produces a second, `generated` `AIReview` that just sits there unused — the
existing Report keeps showing the first review's stale content until something explicitly selects
the new one. Neither endpoint triggers the other automatically; skipping the second call after a
re-run leaves the UI showing wrong report content indefinitely, with no error anywhere to surface
it.

This frontend's own decline/re-analysis flow (see "Broker role: invite, submission, decline/resume,
and report-routing flows built" above — `AnalyzeStep.tsx`'s `canRerun`, `ReviewStep.tsx`'s "Use
latest analysis" prompt) already handles this correctly, built the same session from first-hand
tracing of the code rather than from a written rule. This entry, and the ⚠️ Critical sections now in
both reference docs, is that rule written down — so a future "resume"/"re-analyse" screen doesn't
get built without it.

## Broker Workflow Review (2026-08-12, same day)

Second backfilled entry, same situation as above — the review that produced three real additions
to the API contract, each superseding a frontend-only stopgap from the "Broker role..." session
entry with a real backend field/endpoint:

1. **`insured_company_name`/`insured_company_number`** — now real fields on
   `Submission`/`SubmissionCreateRequest`/`SubmissionUpdateRequest`. Superseded the earlier stopgap
   of composing the same two values into the free-text `notes` field (`brokerNotes.ts` — deleted).
   `createSubmission()` (`src/api/endpoints/submissions.ts`) now accepts and sends them directly;
   `useStartFleetDocumentSubmission.ts` threads them through from `NewFleetSubmissionPage.tsx`'s
   `BrokerCompanyDetailsStep`. Dashboard rows (`FleetSubmissionRow.tsx`/
   `PersonalMotorSubmissionRow.tsx`) now also fall back to this field for their `clientName` label,
   ahead of the generic notes/id fallback, for a submission that hasn't been AI-analysed yet.
2. **`GET /api/v1/reports/{reportId}/approvals`** — a real, durable, Broker-retrievable
   approve/reject decision history, superseding the earlier stopgap of dual-writing a
   `SubmissionComment` alongside every `reject` call (`src/api/endpoints/submissionComments.ts`
   and its hook — deleted). `reports.ts` gained `getReportApprovals()`; `useReportWorkflow.ts`
   gained `useReportApprovals()`/`reportApprovalsQueryKey()`, and both `useApproveReport`/
   `useRejectReport` now invalidate that query too. `RejectionFeedback.tsx` now renders this
   decision history (keyed by `reportId`, not `submissionId`) instead of submission comments.
3. **The retry→select gap** — see the entry above; already fixed in code the same session it was
   found, now also written down as a contract-level warning on both endpoints, not just tribal
   knowledge in a diff.

`npm run generate:api-types` was re-run against the updated spec (clean diff — only the two new
fields plus the new path); `npm run typecheck`/`lint`/`build` all clean on the resulting frontend
changeset.

## Fixed a real dead end: "Request more documents" permanently stuck the workspace on Upload (2026-08-13)

Reported by the project owner: an Underwriter clicking "Request more documents" got bounced to
the Upload step and then lost access to the rest of the workflow entirely — no way back to
Analyse/Review, even after the broker uploaded the requested document(s). Root cause traced to
`workspaceSteps.ts`'s `deriveCurrentStep`, which had an unconditional
`if (submissionStatus === "documents_pending") return "upload"` override. Since no endpoint ever
clears `documents_pending` back off (CLAUDE.md §7's known reason-field gap), and
`deriveCompletedSteps` derives completed/reachable steps from that same return value, this was a
genuine one-way trap: "upload" became the only reachable step forever, regardless of what
happened afterwards.

Fix: `deriveCurrentStep` no longer reads `submissionStatus` at all — it's purely the same
document/AI-review/report signals every other derivation in this app already uses, so
Analyse/Review/Publish stay reachable throughout and the workflow naturally advances again the
moment a clean document exists. `documents_pending` is now surfaced as a non-blocking `Alert`
banner in `DocumentUploadWorkspace.tsx` (with a "Go to Upload" jump button, shown regardless of
which step is currently displayed) instead of a hard navigation override. `deriveStatusLabel`
(dashboard rows) got the matching fix: "More documents requested" now only shows while there's
still genuinely no clean document; once the broker adds one, the label falls through to the real
progress label (e.g. "Ready for analysis") — so the underwriter/Company Admin can actually tell
from the dashboard that the broker has responded.

**Not fixed, and not a frontend bug to fix**: the project owner also asked for the broker's
"reply"/comment to be visible in the submission list. There is no comment/reply field anywhere in
the API — `request-additional-documents`'s own reason text isn't even retrievable after the call
returns (already documented in CLAUDE.md §7, confirmed again here). This session's fix only
restores navigation; it does not and cannot surface any actual reply text without a backend
change. Raised with the project owner and explicitly deferred — no further frontend workaround
planned unless a real field is added.

`npm run typecheck`/`lint` both clean on `workspaceSteps.ts`/`DocumentUploadWorkspace.tsx`.

## Fixed a real leak: Broker could view the client quote before publish (2026-08-13, same day)

Reported by the project owner right after the above fix: a Broker was able to view the report
before it was published. Traced to `ClientQuoteViewPage.tsx` (`/submissions/:id/report/
client-quote`) — the only report view a Broker ever reaches, since `ReportViewPage.tsx`
unconditionally redirects any Broker there. That page rendered `ClientQuoteDocument` whenever a
`Report` object existed at all; the "hasn't been published yet" warning was rendered *above* it,
not instead of it, so it was cosmetic rather than an actual gate. `ReportViewPage` itself does
render pre-publish content on purpose (internal roles use it to review a draft), but that
reasoning doesn't carry over to this page for a Broker, since they never see any of the internal
review screens — this is genuinely the only barrier between a Broker and unfinished report
content.

Fix: the `ClientQuoteDocument` render is now conditioned on `!isBroker || isPublished` — a
non-Broker viewer keeps seeing the pre-publish preview (unchanged), a Broker only sees it once
`report.status` is `published`/`locked`. Also split the warning copy by role: the old text told
everyone to "continue the workflow to review, approve, and publish" via a link into the
submission workspace — meaningless advice for a Broker, who has no review/approve/publish
capability there at all (they only see Upload). A Broker now gets a plain "it'll appear here once
your underwriting team publishes it" message with no dead-end CTA.

`npm run typecheck`/`lint` both clean on `ClientQuoteViewPage.tsx`.

## "Run analysis again" stayed disabled after a documents_pending upload (2026-08-13, same day)

Third fix in the same `documents_pending` chain today. Reported by the project owner: after the
navigation dead-end fix (above) let them get back to the Analyze step following a broker's
upload, "Run analysis again" was visible but disabled, so there was still no way to actually
re-run analysis over the newly-uploaded document. `AnalyzeStep.tsx`'s `canRerun` only recognised
one reason to allow a rerun once a review already existed: the report having been declined
(`reportQuery.data?.status === "rejected"`). "Underwriting requested more documents and the
broker just supplied them" is exactly the same shape of situation — a fresh document set that
needs a fresh analysis — but wasn't covered.

Fix: added a `useSubmission` fetch to `AnalyzeStep.tsx` and OR'd
`submissionQuery.data?.status === "documents_pending"` into `canRerun`. No other changes needed —
`ReviewStep.tsx`'s existing `hasNewerAnalysis`/"Use latest analysis" flow (already built for the
declined-report rerun case) already handles pulling whichever review is newest into the report as
a new version, so "pick the latest result for approval" (the project owner's own framing) was
already wired up once the button itself could be clicked.

`npm run typecheck`/`lint` both clean on `AnalyzeStep.tsx`.

## Broker "How it works" strip: added two more steps for the client demo (2026-08-13, same day)

The project owner asked for two more steps in `DashboardPage.tsx`'s `BROKER_HOW_IT_WORKS` (it had
only 2, vs. the Company Admin/Underwriter's 4) — one for "notified when underwriting requests
more documents", one for "notified when the report is published or rejected". Checked the spec
first, since this reads as a claim about real behaviour: `NotificationPreferences` only confirms
`email` as a channel for `report_published` — there's no confirmed notification path for
"additional documents requested" or "report rejected" at all. Flagged this to the project owner;
confirmed this is deliberately just demo copy to show the client the intended experience, not a
claim about what's currently wired up — real notifications are a later piece of work.

Added both steps worded as "you'll be notified" rather than "email", to avoid asserting a channel
the spec doesn't confirm for two of the three events. Grid layout (`grid-cols-2 sm:grid-cols-4`)
already fit 4 items without changes, matching the admin strip. **Not implemented**: no actual
notification-sending exists anywhere in this app for any of these events — this is presentation
only, same as the rest of the "How it works" strip.

`npm run typecheck`/`lint` both clean on `DashboardPage.tsx`.

## Regression in the earlier documents_pending fix, found and reverted (2026-08-13, same day)

The project owner caught it directly: the "Additional documents have been requested for this
submission" visibility that was previously always shown for the Company Admin/Underwriter's own
account had stopped showing up on the **broker's** submission list, immediately after the
"Fixed a real dead end" session earlier today. That session's matching change to
`deriveStatusLabel` — gating "More documents requested" on `step === "upload"`, so the label
would fall through to a real-progress label once the broker responded — was the actual cause:
`step` is derived purely from documents/AI-review/report signals, and `documents_pending` is
routinely requested on top of an already-clean, already-analysed document set (e.g. one extra
supporting document asked for mid-review), in which case `step` skips straight past "upload" and
the label silently disappeared, even with nothing new uploaded yet.

Reverted: `deriveStatusLabel` shows "More documents requested" unconditionally whenever
`submissionStatus === "documents_pending"` again, exactly as it did before today's session,
regardless of `step`. This was never actually required to fix the navigation dead end — that fix
lives entirely in `deriveCurrentStep`, which still (correctly) doesn't read `submissionStatus` at
all. The "let the underwriter tell the broker has responded from the dashboard" idea was my own
addition on top of the requested fix, not something asked for, and it wasn't safe to do with the
signals actually available — no timestamp exists to distinguish "waiting" from "just responded",
only "no documents at all" vs "some documents, clean or not", which doesn't track the request
boundary. Left as: the raw status is the only truthful signal for this one label, same as
before this whole investigation started.

`npm run typecheck`/`lint` both clean on `workspaceSteps.ts`.

## Second regression from the same revert, found immediately after (2026-08-13, same day)

The project owner caught this one too, right away: a submission with an already-published report
was showing "More documents requested" in the Broker/Company Admin submission list instead of
"Published". Cause: reverting `deriveStatusLabel` back to an unconditional check on
`submissionStatus === "documents_pending"` (previous entry, this session) reintroduced an older
problem from the *other* direction — `documents_pending` is exactly as permanent as `published`
is (neither ever clears), so once a submission had documents requested at any point in its
history and *later* got fully approved and published, the unconditional check won every time,
permanently hiding "Published" behind a stale request that had long since been fulfilled.

Fix: moved the `report.status === "published" || "locked"` check to the very top of the function,
before the `documents_pending` check — publish is the one genuinely terminal state in this
workflow and must always win once reached, regardless of what happened earlier. This made the
original `step === "publish"` branch's own published/locked check dead code (TypeScript correctly
flagged it as an impossible comparison once the early return existed) — removed it, that branch
now always means "approved, not yet published" by construction.

Net effect, precedence order in `deriveStatusLabel` is now: **published/locked (terminal, always
wins) → documents_pending (raw status, truthful while not yet published) → derived step-based
labels**. `npm run typecheck`/`lint` both clean.

## AI analysis poll timeout raised to 5 minutes (2026-08-14)

Project owner asked for the client-side "may have failed" timeout in `AnalyzeStep.tsx` to allow
~5 minutes, since a submission with many uploaded documents pushes the backend's sequential
extraction-then-narrative `ai-reviews/retry` pipeline past the previous 200s ceiling (itself a
prior raise from an original 60s, 2026-08-07). Changed `POLL_TIMEOUT_MS` from `200_000` to
`300_000`. This only affects the UI's own give-up guard (a plain `setTimeout` compared against
`pollStartedAt`) — the actual poll cadence (`usePollUntil`, 2.5s `refetchInterval`) is untouched
and keeps polling `GET .../ai-reviews` regardless of this constant until `isDone` or timeout.
No backend change; purely a frontend patience adjustment. `npm run typecheck`/`lint` both clean.

## Three new modules built: enriched Submission List, Notifications, Communication Thread (2026-08-19)

The project owner updated `docs/architecture/openapi-phase1.yaml` and
`FRONTEND_CLIENT_DEMO_GUIDE.md` (new §5a/§5b/§6c) with three additions and asked for them to be
reviewed and implemented. Ran `npm run generate:api-types` first to pick up the new
`SubmissionListItem`/`ActorSummary`/`SubmissionComment`/`CommentCreateRequest`/extended
`TimelineEvent`/`Notification` schemas, then added `DeepRequired` aliases for all of them in
`api/types.ts` per this file's existing convention.

- **Enriched Submission List (§5a)** — confirmed with the project owner to *replace* the
  dashboard's existing table (not just add plumbing alongside it), since it collapses what used to
  be a plain list plus three separate per-row fetches (`useDocuments`/`useAiReviews`/
  `useSubmissionReport`) plus a separate company-directory lookup into one paginated call.
  `useSubmissions.ts` now calls the real `{items, total, page, page_size}` envelope (the old
  `SubmissionListResponse` type modelled a nested `{items, page: PageInfo}` shape that was never
  actually right for this endpoint). `SubmissionRow.tsx` was rewritten as a single component reading
  straight from `SubmissionListItem`; `PersonalMotorSubmissionRow.tsx`, `FleetSubmissionRow.tsx`,
  `SubmissionRowShell.tsx`, and `useCompanyDirectory.ts` were deleted as dead code. See CLAUDE.md
  §7's 2026-08-19 entry for why the row's status wording is a deliberately best-effort mapping,
  not a reimplementation of `workspaceSteps.ts`'s `deriveStatusLabel` — the two vocabularies are
  allowed to differ since the dashboard row is only ever an entry point into the real, unaffected
  workspace logic.
- **Notifications bell (§5b)** — new `features/notifications/` (`NotificationBell.tsx` +
  `useNotifications.ts`) and `api/endpoints/notifications.ts`, mounted in `AppShell.tsx` for every
  authenticated user. These three endpoints already existed in the spec but were undocumented
  until this update. Unread badge count polls every 60s (no push/webhook exists anywhere in this
  API); the dropdown panel fetches on open. Clicking a notification marks it read and deep-links
  to the submission (`report_published` → the report view, everything else → the workspace).
- **Communication Thread (§6c)** — closes a gap this file has flagged since 2026-08-13 ("no
  comment API for document requests"): the backend now writes a request's `reason` as a real
  `SubmissionComment`, and a document batch upload can carry an optional `comment` linked back to
  it. Added `getSubmissionComments`/`postSubmissionComment`/`getSubmissionTimeline` to
  `api/endpoints/submissions.ts`, a `useCommunicationThread.ts` hook file, and
  `CommunicationThread.tsx` — mounted in `DocumentUploadWorkspace.tsx` for both the broker and
  underwriter branches (not yet in `FleetWorkspacePage.tsx`'s manual-entry path, which has no
  document-upload screen to speak of — lower priority, not built this session).
  `UploadStep.tsx` gained an optional note field that auto-links to the most recent open
  `additional_documents_request` comment via `responds_to_comment_id`, since this app's flow only
  ever has one live request at a time.

**Not yet verified against the real backend** — same caveat as every other session in this file:
this was built against the spec/demo guide as written, `npm run typecheck`/`lint`/`build` are all
clean, and the dev server boots, but nobody has walked the real request-documents → reply-with-
upload → thread-renders-correctly loop, or the notification bell's badge/click-through, against
the deployed dev backend yet. Do that before calling this done-done, especially:
- Whether `GET /submissions` really returns the flat `{items, total, page, page_size}` envelope
  the spec/demo guide now describe, matching `SubmissionListResponse`'s new shape here.
- Whether a Broker's `GET .../timeline` response is actually narrowed server-side the way the spec
  claims (this frontend renders whatever it's sent, with no client-side filtering of its own).
- The notification bell's `template_code` → display text mapping (`NotificationBell.tsx`'s
  `TEMPLATE_COPY`) only covers the three codes the demo guide names as "real" today.

One incidental note for whoever picks this up next: this session ran `npm run dev` briefly to
smoke-test that the app boots, and a stray `pkill -f "vite$"` used to stop it may have also killed
an unrelated, already-running dev server on port 5173 that predated this session — if your own
`npm run dev` window died unexpectedly around this time, that's why; just restart it.

## Dashboard/workspace feedback round: five real bugs, plus a hard API constraint discovered mid-fix (2026-08-19, same day)

The project owner reviewed the above session's work live and reported five issues. All five were
real:

1. Dashboard action button stuck on "Add documents" for the underwriter after a broker replied —
   `SubmissionRow.tsx`'s `actionLabel` checked `document_count`/`documents_pending` *before*
   branching on role, so the Broker-appropriate label leaked onto non-broker rows. Fixed by
   checking `isBroker` first.
2/3. Dashboard status caption stuck on the first request's comment text, and not always showing
  "Published" once published — both traced to the same root cause: the row was pinning its
  caption to `pending_documents_reason`, which (per CLAUDE.md §7) never clears once a request has
  ever been made, and the status pill trusted the backend's `display_status` even once
  `report_published` was true. Fixed: caption now always shows `last_activity` (the real most
  recent event); the pill checks `report_published`/`report_status` for the two terminal states
  before ever trusting `display_status`.
4. Workspace opened on Review (Step 3) instead of Analyze (Step 2) after a broker's reply —
   `deriveCurrentStep` never looked at documents once a report existed. Added
   `hasUnanalyzedDocuments` (shared with `AnalyzeStep`'s rerun gate, replacing its old
   `documents_pending`-forever check): if a document was uploaded after the most recent usable
   analysis, the workspace lands on Analyze.
5. "Use Latest Analysis" required a manual click, wanted to be automatic. Implemented — then the
   project owner reported it live (all "Use this analysis" buttons stuck spinning, and no way to
   reselect an earlier run after 3 reruns) and it turned out auto-applying *every* completed run
   the instant it lands is fundamentally incompatible with ever going back to an earlier one:
   `POST /ai-reviews/{id}/select` requires `status: generated` and 400s on anything
   `superseded`/`discarded`/`selected_for_report` — **each AI review can be selected exactly
   once, ever.** Asked the project owner directly which trade-off they wanted (see CLAUDE.md §7's
   2026-08-19 "Confirmed" entry for the full writeup); they chose auto-apply for the first
   analysis only, with every later rerun left as a one-click prompt so it stays selectable until
   chosen. Also fixed the shared-`isPending` bug that made every history-list button spin
   together, using `useMutation`'s own `variables` to scope the loading state per row.

`npm run typecheck`/`lint`/`build` all clean after every round of this. Still not run against the
real backend — in particular, the `hasUnanalyzedDocuments` timestamp comparison (item 4) and the
one-shot-select constraint (item 5) are both worth confirming live: the constraint is spec text,
not something observed against the deployed backend directly, though the project owner's own bug
report ("ran it 3 times, can't get back to run 1 or 2") is independent confirmation that something
in that family of backend behaviour is real.

## Dashboard caption still stale after approve-without-publish (2026-08-19, same day)

Follow-up report from the project owner: after approving a report but *not* publishing it, going
back to the submissions list still showed the caption line from an earlier document-request
comment, not anything reflecting the approval. Same root class of bug as items 2/3 above, one
step further down the chain — that fix moved the caption from `pending_documents_reason` to
`last_activity` on the theory that it was always "the real most recent event", but `last_activity`
turns out to be an opaque backend field (`ActivitySummary`: `occurred_at`/`label`/`actor_name`,
per `openapi-phase1.yaml`, no event-type discriminator) that itself doesn't get updated when a
report is approved — it's still just as capable of going stale as `pending_documents_reason` was,
there's simply no field the frontend can use to tell.

Fixed the same way as `statusFor`'s existing published/rejected precedence: added an
`activityCaptionFor` in `SubmissionRow.tsx` that, when `report_status === "approved"` and not yet
published, overrides the caption to "Report approved" (with the `underwriter` actor if present)
instead of trusting `last_activity`. This is safe specifically because approval can only happen
after any earlier document-request comment in this workflow's own sequencing — not a general
solution to `last_activity` staleness (there's no timestamp to compare it against `report_status`
by), just closing the one concretely-reported gap. `statusFor`'s pill also gained an explicit
"Approved" label for the same `report_status === "approved" && !published` case — previously it
fell through to the backend's `display_status`, which isn't confirmed to say anything clearer.
Published/rejected captions are untouched — no reported staleness there yet, and both are already
terminal on the pill itself. `npm run typecheck`/`lint` both clean; not yet verified against the
real backend since there's no way to inspect what `last_activity` value the deployed backend was
actually returning at the time the bug was reported.

## Dashboard "View activity" modal (2026-08-19, same day)

Follow-up request from the project owner: let a user see a submission's full activity/message
history straight from the dashboard row, without opening the submission workspace. This slots in
directly on top of the existing `GET .../timeline` plumbing (demo guide §6c) — no new endpoint
needed, and the endpoint already narrows a Broker's view server-side, so no extra role handling
was needed either.

Extracted the read-only rendering half of `CommunicationThread.tsx` (the `EventBubble`/
`ActivityRow` chat-bubble/activity-row list, previously private to that component) into a new
shared `src/components/ActivityTimeline.tsx` — takes `events`/`isLoading`/`isError` and renders
the same loading/error/empty/list states, with no dependency on the comment composer.
`CommunicationThread.tsx` now composes it instead of duplicating the rendering logic.

`SubmissionRow.tsx` adds a "View activity" text link under the status pill, opening a `Modal`
(`size="xl"`) that renders `ActivityTimeline` fed by `useSubmissionTimeline(submission.id,
isViewingActivity)`. `useSubmissionTimeline` (`useCommunicationThread.ts`) gained a second
`enabled` parameter (default `true`, unchanged for the workspace's own usage) so the dashboard
only fires the timeline fetch once a row's modal is actually opened — with potentially many rows
on the page, fetching every row's timeline eagerly would be wasteful. Reuses the same hook (and
therefore the same query cache key) as the workspace's own `CommunicationThread`, so opening the
modal then later opening the full workspace doesn't refetch redundantly.

`npm run typecheck`/`lint`/`build` all clean. Not yet clicked through against the real backend.

## AI provider choice — Bedrock vs. self-hosted (2026-08-25)

The self-hosted provider is now a real, working model in this deployment (ADR-0007 — `llama.cpp`,
Llama-3.2-1B-Instruct), not the earlier always-a-stub state, so the frontend's blanket
`force_provider: "bedrock"` workaround on every `ai-reviews/retry` call (added 2026-07-29 because
`"auto"` routing resolved to an unusable self-hosted stub at the time) no longer reflects reality.

- `useRetryAiAnalysis` (`useAiWorkflow.ts`) now takes the chosen `AIProvider` as its mutate
  variable instead of hardcoding `"bedrock"`, and forwards it straight through as `force_provider`
  — no `override_reason` needed on `retry` itself per the demo guide §7 (that's only required on
  the dedicated `force-provider` endpoint, for re-running an *existing* review).
- `AnalyzeStep.tsx` gained a provider `Select` (Bedrock / Self-hosted / Auto) shown whenever the
  "Run Analysis"/"Run analysis again" button is actually usable, defaulting to Bedrock. Picking
  Self-hosted shows an inline caveat: the demo guide documents extraction on self-hosted as still
  only ~67% reliable with the current sampling settings (occasionally an empty result) — real,
  not a frontend bug, so worth surfacing rather than letting someone discover it live.
- `ReviewStep.tsx`'s report header now renders `report.ai_provider_used` as a `StatusPill` (green
  for self-hosted, blue otherwise) with a "(private processing)" suffix for self-hosted, per the
  demo guide §7's own UX suggestion, instead of plain text.
- Updated `CLAUDE.md` §7's entry for this to mark it resolved rather than leaving the stale
  "revisit once self-hosted is live" note in place.

`npm run typecheck`/`lint` both clean. Not yet clicked through against the real backend — in
particular, whether Self-hosted actually behaves as the guide describes (vs. a further-updated
deployment) is worth confirming live before a demo that relies on it.

**Follow-up, same day**: project owner reported self-hosted runs genuinely taking longer than the
5-minute poll timeout, and asked for a direct two-option choice rather than three. `AnalyzeStep.tsx`:
`POLL_TIMEOUT_MS` raised 300_000 → 600_000 (10 minutes); `PROVIDER_OPTIONS` dropped the `auto`
entry, leaving just Bedrock/Self-hosted (still defaulting to Bedrock).

## Deployed dev backend ALB hostname changed (2026-08-27)

The Ingress/ALB behind the deployed dev backend was recreated, so its hostname moved from
`k8s-relentle-relentle-88e21c66a5-1343893275...` to `k8s-relentle-relentle-88e21c66a5-128751192...`
(same `.eu-west-2.elb.amazonaws.com` domain, path unchanged) — this is the documented "changes if
the ALB/Ingress is ever recreated" case CLAUDE.md §3 already calls out, not a bug. Updated
everywhere the old hostname was hardcoded: `src/config/env.ts`'s `FALLBACK_DEV_API_BASE_URL`,
`vite.config.ts`/`vite.config.js`'s `DEV_BACKEND_ORIGIN`, `.env.example`'s commented-out direct-URL
line, `docs/DEBUGGING.md`, and `CLAUDE.md` §3's own table. The GitHub Actions `VITE_API_BASE_URL`
repo Variable (used by the deploy pipeline for the hosted S3 build) is separate from all of the
above and was **not** changed here — it needs updating directly in repo Settings if the hosted
demo build should also point at the new hostname.

## Account management: Reset Password, Change Role, Change My Own Password (2026-09-07)

Implemented the three new endpoints the demo guide's §2b/§2c and `openapi-phase1.yaml` added this
session: `POST /users/{userId}/reset-password`, `PATCH /users/{userId}` (now also driving
`roles`, not just `status`), and the brand-new `POST /me/change-password`. Regenerated
`src/api/generated/types.ts` (`npm run generate:api-types`) to pick up `ChangePasswordRequest`
and the reworded summaries — the reset-password endpoint's route already existed in the spec, it
just wasn't wired to any UI yet.

- `api/endpoints/users.ts`: added `resetUserPassword(userId)` and `updateUserRole(userId, role)`
  (both thin wrappers, matching the existing `updateUserStatus` shape).
- `api/endpoints/auth.ts`: added `changeMyPassword(payload)`.
- `api/types.ts`: added `ChangePasswordRequest` alias.
- `auth/useAuth.ts`: added `canManageUserAccount` — Company Admin or Super Admin only. This is
  deliberately **stricter** than the existing `canInviteBroker`/`canInviteUnderwriter` checks: an
  Underwriter can activate/deactivate a Broker (manage-mirrors-invite, per the project owner's
  earlier instruction) but the demo guide is explicit that Reset Password/Change Role do **not**
  extend that far — only a Company Admin (own company) or Super Admin (any user) may reset
  someone's password or change their role.
- `features/brokers/useCompanyBrokers.ts` / `features/teams/useCompanyUnderwriters.ts`: `BrokerRow`/
  `UnderwriterRow`'s `"user"` variant gained a `roles` field (needed to preselect the current role
  in the Change Role modal); added `useResetBrokerPassword`/`useUpdateBrokerRole` and their
  Underwriter-screen equivalents.
- `features/brokers/BrokersListPage.tsx` / `features/teams/TeamsListPage.tsx`: each row's actions
  cell gained "Reset password" (fire-and-forget, inline success/error text — the `202` only
  confirms the reset happened, there's nothing else to display since the new password is emailed,
  never returned) and "Change role" (opens a small modal with a `Select` of
  Company Admin/Underwriter/Broker — **excludes `super_admin`**, since these are company-scoped
  screens Super Admin never reaches, per CLAUDE.md §8's "don't render an action a role can't
  perform"). Both actions are gated by the new `canManageUserAccount`, separately from the
  existing `canManage` (`canInviteBroker`/`canInviteUnderwriter`) that still gates
  Activate/Deactivate — on "Manage Brokers" specifically this means an Underwriter viewer sees
  Activate/Deactivate but not Reset Password/Change Role, whereas on "Teams" the two checks
  happen to coincide (Company Admin only either way).
- `features/account/` (new folder): `changePasswordSchema.ts` (Zod — new password ≥8 chars, must
  differ from current, confirm must match), `useChangeMyPassword.ts`, `ChangePasswordModal.tsx`
  (React Hook Form, same shape as `InviteBrokerModal.tsx`). Special-cases a `401` response as
  "Current password is incorrect." rather than the generic fallback message, since that's the
  documented failure mode for a wrong `current_password`.
- `components/layout/AppShell.tsx`: added a "Change password" button in the header next to Log
  out (any logged-in user, self-service), opening `ChangePasswordModal`.
- Updated `CLAUDE.md` §4 with a new "Account management" entry documenting all three actions and
  who's gated to what, and §6's project tree for the new `features/account/` folder and the two
  endpoint files' new exports.

`npm run typecheck`/`lint`/`build` all clean. Not yet clicked through against the real backend —
worth confirming live that Company Admin/Super Admin see the new actions and Underwriter/Broker
don't, and that a wrong current password on Change Password really does come back as a `401`
(not e.g. a `400`) before a demo that relies on the specific error copy.

**Same-day follow-up**: project owner asked to hide "Reset password" for now, keeping "Change
role" and the self-service "Change password". Removed the "Reset password" button (and its
`resetPassword` mutation call) from `BrokerActionsCell`/`UnderwriterActionsCell` in
`BrokersListPage.tsx`/`TeamsListPage.tsx` — the underlying endpoint/hooks (`resetUserPassword` in
`users.ts`, `useResetBrokerPassword`/`useResetUnderwriterPassword`) are left in place, just unused
by any component for now, so re-enabling it later is a one-line button re-add rather than
rebuilding the plumbing. `CLAUDE.md` §4 updated to flag this as deliberately hidden, not missing.
`npm run typecheck`/`lint` both clean.

## Risk findings: dropped `recommended_action` to match backend schema change (2026-09-07)

Backend removed "Recommended Action" from the shared `RISK_FINDINGS_SCHEMA`/`_render_risk_findings`
in response to client feedback that risk findings read as clunky fact-strings rather than concise,
natural-language risk indicators — `title` is now a short headline (e.g. "High concentration of
fault collisions") and `rationale` a single supporting sentence, with no recommended-action content
generated at all. Updated the frontend to match:

- `api/types.ts`: removed `recommended_action` from `StructuredSummaryFinding`.
- `features/submission-workspace/report/StructuredSummarySections.tsx`: `RiskFindingsSection` no
  longer renders a "Recommended action:" line under each finding card. `title`/`rationale`/`rating`
  rendering is unchanged — the content itself just reads differently now, which needed no
  structural change.

`npm run typecheck`/`lint` both clean.

**Not changed, deliberately, pending an Underwriting Manager decision** (per the client feedback
and the backend's own "deliberately not touched" list — don't build around these as settled):
- The standalone fleet "Company Details" section (`CompanyDetailsSection` in
  `StructuredSummarySections.tsx`) and "Key Rating Factors Considered"
  (`KeyRatingFactorsSection`/`ClientQuoteDocument.tsx`'s own copy of it) — client wants to discuss
  scope/level of detail with the Underwriting Manager first.
- Whether the backend-generated "Fleet Submission – Extracted Data" Markdown section (part of
  `sections[]`, not a frontend component — nothing to edit here beyond what the backend already
  trimmed) is needed at all, including the rate-per-vehicle apportionment table
  (`RpvApportionmentSection`) the client called out as duplicating analysis shown earlier.
- The client's page-level duplication complaint (pages 4/14, 8-9/15-17 "the same information
  effectively presented twice … just displayed differently") almost certainly describes the
  known, deliberate overlap between `StructuredSummarySections` (structured cards, e.g. the fact-
  finder checklist and risk findings) and the Markdown `sections[]` (e.g. `compliance_assessment`
  prose covering similar ground) rendered further down the same `ReportDocument` — see the
  doc-comment at the top of `StructuredSummarySections.tsx` explaining why this exists
  (`structured_summary` is the frozen original AI extraction; `sections[]` is the only
  underwriter-editable/approvable content, so it can't just be dropped from the export without
  losing the thing an underwriter actually approved). Resolving this is a report-content/product
  decision, not a bug fix — flagging here rather than unilaterally hiding either representation.
- Rating on worst-loss-year vs. average — on hold per the project owner, unrelated to this change.

## Print/PDF export: tightened spacing to reduce page count (2026-09-07)

Client fed back (against a real published-report PDF, `docs/architecture/rrelentless - Haulage
Motor Fleet Platform — Demo.pdf`) that pages were splitting awkwardly — most visibly, the
"Quotation" panel (headline premium + adequacy verdict + GWP breakdown table) split mid-card
across pages 1/2 — and asked to fit as much as possible onto each printed page throughout. Root
cause: the report's on-screen Tailwind spacing (generous padding/margins, a deliberate on-screen
reading affordance) was carrying straight into the browser's print output unchanged, so a
screen-height's worth of content routinely spilled a few lines onto the next printed page instead
of landing on a natural page boundary.

Fixed in `src/styles/index.css`'s existing `@media print` block (the one place print rules for
`.report-document` already lived, per the code comment on the earlier `break-inside: avoid`
decision) — added print-only overrides for the specific Tailwind vertical-spacing utilities used
throughout `ReportDocument.tsx`/`StructuredSummarySections.tsx` (`py-*`, `p-*`, `mb-*`, `mt-*`,
`pb-3`, `space-y-*`), roughly halving each. Horizontal (`px-*`) spacing is untouched — page count
on this single-column layout is driven by vertical height, not width. Screen-mode rendering
(reviewing a report in the browser before print) is completely unaffected — these are `@media
print` rules scoped to `.report-document`, not a change to the components' own classes.

Also added a new `quotation-panel` class on the Invoice/Quotation card's outer container
(`StructuredSummarySections.tsx`'s `InvoiceSection`) and a `break-inside: avoid` rule for it —
**a deliberate, narrow exception** to the existing "don't force whole top-level sections atomic"
policy (see the comment above it in `index.css`): that policy holds for the ~12-15 generic
sections, where forcing atomicity risks compounding into several times the real page count, but
the Quotation panel specifically is the single most important figure block in the report and,
once the padding above is trimmed, compact enough that forcing it atomic costs little — an
awkward mid-box split there looks worse than on plain text since it's a bordered, gradient-filled
card.

`npm run typecheck`/`lint` both clean. **Not yet re-verified against a real print/PDF export** —
this session couldn't render an actual report to PDF to confirm the new page count (needs a
logged-in session against a published report; no headless-browser/Playwright tooling exists in
this repo to automate that check). Worth confirming next time a report is printed that: the
Quotation panel no longer splits, and pages generally read as denser without feeling cramped —
if any single printed page still ends up mostly whitespace after this, look at whether the
`quotation-panel` atomic rule pushed it onto a fresh page unnecessarily and whether tightening the
general utilities further (e.g. `py-2`, the most-used class in this document, at 101 occurrences
mostly in table cells) is worth revisiting.

**Same-day follow-up — the whole Quotation panel was jumping to page 2, not just splitting.**
Reported after checking the real exported PDF (`docs/architecture/rrelentless - Haulage Motor
Fleet Platform — Demo.pdf`): the spacing trim above wasn't enough — the letterhead header + hero
"Estimated Annual Premium" figure combined were still taller than what was left of page 1 once the
Quotation panel was kept atomic, so the whole panel (not just part of it) was pushed onto a fresh
page, leaving page 1 mostly blank below the letterhead. Cross-checked `FRONTEND_CLIENT_DEMO_GUIDE.md`
for any other backend report-schema changes while investigating — confirmed the guide's
`risk_findings`/`company_details`/`extraction_notes`/`key_rating_factors` entries (all dated
2026-09-07) already match what was fixed in the recommended_action-removal change above; nothing
further needed there, the guide and this repo's types agree.

Added two more print-only overrides in `index.css`'s `@media print` block: `.report-document
header h1` (the report title, `text-2xl`/`sm:text-3xl` — needed a compound selector to beat the
`sm:` breakpoint variant, since Chrome evaluates it as active at print-page width) shrinks to
`1.25rem`, and `.report-document .text-5xl` (the shared "hero number" pattern — the headline
premium here, the legacy `VriDecisionCard`'s rough indication, and the client-quote export's own
headline amount, all three) shrinks from `3rem` to `2rem`. Both changes apply equally to
`ClientQuoteDocument.tsx` (same `.report-document` root class), so the client-quote PDF export
gets the same fit improvement. `npm run typecheck`/`lint` both clean.

Still not re-verified against a real print/PDF export (same tooling gap as above) — if page 1
still doesn't hold the whole Quotation panel after this, the next lever is shrinking the header's
own `py-10` further (currently overridden to `1rem`) or reducing the hero box's remaining
`px-6`/`py-6` padding, rather than adding more font-size cuts.

**Second same-day follow-up — still spilling to page 2; removed the status banner from print and
widened the adequacy paragraph so it wraps tighter.** Two more changes, both aimed at recovering
enough page-1 height for the whole Quotation panel:
- `ReportDocument.tsx`'s status banner (the "Report published — This is the final, locked version
  of this VRI report." block, with the status badge) now has `print:hidden`. Screen-mode review is
  unaffected (a Company Admin/Broker/Underwriter reviewing a draft/in-review report in the browser
  still sees it) — it's only suppressed in the printed/exported output, where it's redundant (the
  "Download PDF" button is itself gated on `isPublished` in every view page, so a printed report is
  always the published-status copy — there's no other status this banner would ever show in a real
  export).
- The adequacy explanation paragraph inside the Quotation hero box (`StructuredSummarySections.tsx`,
  the "The rating engine calculated that..." sentence) was capped at `max-w-md` (28rem) even in
  print, wrapping into 5 short lines. Added `print:max-w-none` so it uses the full available width
  in print (screen rendering, where a narrower reading width is genuinely preferable, is
  unaffected) — wraps into roughly 2-3 lines instead.

`npm run typecheck`/`lint` both clean. Still not independently re-verified against a real PDF
export in this session (same tooling gap noted above) — if the hero figure still lands on page 2
after this, the remaining levers are the header's `py-10` (currently `1rem` for print) and the
hero box's own `px-6`/`py-6` padding (currently untouched horizontally, `py-6` already reduced to
`0.5rem`).

## 2026-09-08 — Report design system rework to match the reference VRI Determination Report PDF

Reviewed `docs/architecture/VRI_Determination_Report_Friend_Haulage_Ltd_1.pdf` (the client's own
sample output) and reworked the report rendering/print layer to match its layout, typography,
colours, tables, and pagination as closely as possible. Scope was deliberately the presentation
layer only — no API/data logic changed, no new endpoints, no fabricated fields; every figure shown
was already being rendered somewhere on the report, just re-derived/reshaped for the new layout.

**Design tokens** (`tailwind.config.js`): added a `report.navy`/`report.gold`/`report.burgundy`
colour scale (separate from the existing unused `brand` blue scale — kept both rather than
repurposing `brand`, since `brand` isn't used anywhere in the report components and renaming it
risked an unrelated diff) and a `fontFamily.serif` stack (Georgia/Cambria/Times), used only for
report "hero figures" (headline premium, prospective-insured name) to match the reference PDF's
mixed-typography cover.

**New shared components** (`src/components/report/`):
- `SectionHeading.tsx` — the "SECTION 0X" eyebrow + bold navy title + short gold underline used
  identically at the top of every section now.
- `ReportCoverPage.tsx` — the dark navy gradient hero, prospective-insured/premium overlapping
  cards, and 4-box KPI stat grid (vehicles rated, fact-finder items, findings flagged,
  satisfactory) — all derived from `structured_summary` fields already rendered elsewhere on the
  report (never a new calculation). Degrades per-field for personal-motor reports (falls back to
  `applicant`/`vehicles` fields where `company_details`/`rpv_apportionment` are fleet-only).

**`StructuredSummarySections.tsx` refactor** — the component was previously a fixed sequence of
`<section><SectionTitle>...</SectionTitle>...</section>` blocks; each is now a plain
`*Content(...)` function returning inner content only (or `null`), and a new exported
`buildStructuredSummarySections(summary, mode)` assembles the non-null ones into a numbered list.
This lets `ReportDocument` continue the same "Section 0X" numbering from the structured-summary
blocks into the underwriter-editable Markdown `sections[]` afterwards, with no gaps regardless of
which blocks a given report happens to populate. `ColumnBox` was restyled from a bordered/shaded
card to a plain subheading + underline (matching the reference's "Prospective Insured"/"Premium by
Vehicle Category" style — a bold label above a full-width table, not a boxed card).
`KeyValueTable` dropped its "Field/Details" header row to match the reference's plain label/value
list. Risk findings are now numbered amber/emerald/red cards (numbered badge + icon + title,
matching the reference's Section 02) instead of plain left-border boxes. Next steps now render as
a dark-navy header bar ("For Broker / Policyholder" / "For Underwriter / Internal Review") with
numbered circular badges per item, matching the reference's Section 06 — extracted as an exported
`NextStepsGroup` so `ClientQuoteDocument.tsx` reuses the identical treatment. Added "Total" rows to
the RPV apportionment category table and the fleet-rating variants table (summing fields already
present, same pattern `ClientQuoteDocument.tsx` already used for its own apportionment total) —
these were genuine content gaps against the reference, not new data. Consolidated the Claims
Experience by Period table's "Claims"/"Revised" and "Claims cost"/"Revised cost" column pairs into
single "X → Y" arrow-format cells matching the reference exactly — this also fixed a real overflow
bug where the 8-column table didn't fit the printable page width (confirmed via a real generated
PDF, see below).

**`ClientQuoteDocument.tsx`** — same numbered-section-list pattern, retinted to the navy/gold
tokens, reuses `NextStepsGroup`. Still a deliberately distinct, reduced client-facing document
(different reference, `VRI_Sample_Report_Client_Broker.pdf`) — no cover-page hero added here.

**`ReportDocument.tsx`** — `mode="full"` now renders `ReportCoverPage` instead of the old plain
gradient `<header>`; `mode="short"` keeps the old simple header (a condensed variant, not modelled
on this reference). Replaced the bespoke `STATUS_BADGE_CLASSES` rectangular badge with the shared
`StatusPill` (pill-shaped, matching the reference's badge style). Added a `productLine?: string |
null` prop (plumbed from `ReportViewPage.tsx`'s already-fetched `submissionQuery.data?.product_line`
— no new fetch) so the cover can show real "Motor Fleet — Haulage"/"Personal Motor" copy instead of
a generic label.

**Print/pagination** (`src/styles/index.css`): added `.report-document .report-section {
break-before: page }` so each top-level section starts its own printed page, matching the
reference's one-section-per-page whitespace-heavy layout. This is a different mechanism from the
`break-inside: avoid` that was tried at the section level and reverted in an earlier session (see
above) — `break-before` only forces a fresh page to *start*, it never tries to keep an oversized
section intact, so it can't reproduce that ~22-page blowup; the first section is unaffected (a
forced break before the very first fragment in a print job is a no-op). Added a zebra-striping rule
(`.report-document table tbody tr:nth-child(even)`) that applies uniformly to every hand-styled
`<table>` in both documents without touching each one individually — a descendant-selector rule
has higher specificity than the single-class Tailwind utilities already on each cell, so it wins
without `!important`. Added print-only spacing overrides for the cover page's asymmetric
padding/negative-margin utilities, same rationale as the existing generic overrides above.

**Verified against a real generated PDF** (not just on-screen) — a temporary, throwaway QA route
(`/dev/report-preview`, mock data mirroring the reference Friend Haulage Ltd report) was rendered
via `vite dev` and printed with headless Chrome
(`--headless --print-to-pdf`), then read back page-by-page and compared against the reference PDF.
Caught and fixed two real issues this way: a CSS comment containing a literal `pt-*/pb-*` sequence
that closed the comment early and broke the whole stylesheet (the `*/` mid-comment), and the Claims
Experience table's column-count overflow noted above. The QA route/mock file were deleted and
`router.tsx` reverted before finishing — not a permanent addition. `npm run typecheck`/`lint` both
clean on the final state.

Not independently re-verified: the personal-motor code path (the reference PDF is Haulage Fleet
only; the personal-motor branches in `ReportCoverPage.tsx`/`StructuredSummarySections.tsx` are
straightforward null-coalescing fallbacks onto existing personal-lines fields, but weren't rendered
against real personal-motor data in this session). `ClientQuoteDocument.tsx`'s printed PDF output
also wasn't independently re-verified the same way (only `ReportDocument.tsx`, the direct match
target for the reference PDF, was) — its changes are the same mechanical retint/refactor pattern,
low risk, but worth a real print check next time that document is touched.

## 2026-09-08 (same day, follow-up) — dropped the Quotation section/status banner, unified Short
## Report and Broker Report onto the same letterhead cover

Three project-owner requests against the redesign above, all presentation-layer:

1. **Removed the "Quotation" section** (`StructuredSummarySections.tsx`) — its headline premium,
   adequacy verdict, and stat pills are already on the letterhead cover (`ReportCoverPage.tsx`), so
   it was pure duplication once the cover existed. Deleted `invoiceContent()` entirely (not
   commented out) and its entry in `buildStructuredSummarySections`'s candidate list — section
   numbering just closes the gap automatically since it's derived, not hard-coded. Also removed the
   now-dead `.quotation-panel` print CSS rule and rewrote the two comments in `index.css` that
   narrated the old "Quotation panel splits across pages 1/2" incident, since that scenario no
   longer exists (the cover is a separate, non-`.report-section` block; the removed invoice
   breakdown table — Calculated GWP/discount/IPT rows — isn't reproduced anywhere else, per the
   explicit ask that it's "no longer required").
2. **Removed the status banner** ("Report published"/"Report approved"/etc. row with the
   `StatusPill`) from `ReportDocument.tsx` entirely, along with the now-unused `bannerCopy()`
   helper and `StatusPill` import. It was already `print:hidden` (on-screen only), so this only
   affects the browser view, not any exported PDF.
3. **Short Report and Broker Report now share the Full Report's letterhead formatting** — content
   and logic in both are unchanged, only presentation:
   - `ReportDocument.tsx` no longer branches on `mode` for its header — `mode="short"` now renders
     the exact same `ReportCoverPage` as `mode="full"` (previously it fell back to a plain gradient
     `<header>`). Since the KPI stat row (findings/fact-finder counts) is fine for this audience —
     Short Report is still an internal, underwriter-facing view, not the broker's — no new
     `variant` was needed here.
   - `ClientQuoteDocument.tsx` (the Broker Report) replaced its own plain gradient `<header>` with
     `ReportCoverPage` too, but via a new `variant="letterhead"` prop that renders only the dark
     hero panel (badge/title/description/metadata row) and skips the prospective-insured/premium
     cards and KPI grid. That skip is deliberate, not just simpler styling: the KPI row surfaces
     `findings_flagged`/`satisfactory` counts, which is internal risk-assessment detail this
     document's own doc comment already says a broker must never see. `badgeLabel`/`headline`/
     `description` props let it supply its own copy ("Very Rough Indication (VRI)" / "Preliminary
     Price Value Report") instead of the VRI Determination Report defaults, and a `headlineOverride`
     also suppresses the auto-appended "Analysis & Rating Report" second line so a single-line
     custom headline doesn't get an unwanted second line stuck to it. Its "Prepared For"/"Reference"/
     "Report Date" metadata reads from data the document already computes/displays elsewhere
     (`prospectiveInsuredName`, the same `REL-VRI-…` id-derived reference, "now") — no new fields,
     no new fetch. "Submission Type" is simply omitted (no `productLine` passed in) rather than
     plumbed through, since it wasn't part of this document's existing content.
   - `ShortReportViewPage.tsx` now also passes `productLine={submissionQuery.data?.product_line}`
     through to `ReportDocument`, matching `ReportViewPage.tsx`, so its cover's "Submission Type"
     field populates the same way.

Re-verified against a real generated PDF the same way as the initial redesign (temporary
`/dev/report-preview` route + mock data + headless Chrome `--print-to-pdf`, deleted afterward,
`router.tsx` reverted): confirmed Section 01 is now "VRI Determination" (Quotation gone), no status
banner appears between the cover and Section 01, and the Broker Report's letterhead renders
correctly in the reduced `variant="letterhead"` form (badge/title/metadata row, no KPI grid) ahead
of its existing "This is NOT a formal quotation" notice and unchanged section content. `npm run
typecheck`/`lint` both clean.

## 2026-09-08 (same day, second follow-up) — fixed the RPV "Advisory rate adequacy" caveat: stale
## cross-reference + a print page-split

Reported: the last two lines of the "Advisory rate adequacy" note (Section 08, Rate Per Vehicle
Apportionment) were spilling onto a second printed page. Two compounding causes, both fixed in
`RpvApportionmentSection`/`rpvApportionmentContent()` in `StructuredSummarySections.tsx`:

1. The note lived *inside* the narrow emerald "Advisory rate adequacy" stat tile — one of three
   `sm:grid-cols-3` columns, so at print width (`sm:` is active at print-page width, not just
   narrow viewports) it only had roughly a third of the page to wrap in, forcing ~11px text into
   5+ lines with nothing stopping a mid-paragraph page break.
2. Its wording still said "See 'Rate adequacy' in the Quotation section above" — a dangling
   reference to the "Quotation" section removed earlier the same day (now redundant with the
   letterhead cover, see above). Left as-is it would have pointed underwriters at a section that no
   longer exists.

Fixed both by moving the note out of the cramped tile entirely, matching how the reference VRI
Determination Report PDF actually lays this out — a full-width paragraph *below* the three stat
tiles, not squeezed inside one of them (page 5 of
`docs/architecture/VRI_Determination_Report_Friend_Haulage_Ltd_1.pdf`). At full page width it wraps
to 2-3 lines instead of 5+, and the whole tile-row-plus-note block is now wrapped in a
`print-avoid-break` div as a safety net against any future overflow. Reworded the cross-reference
to "See the estimated annual premium and adequacy badge on the cover" — accurate against the
current layout, not a re-add of the removed section.

Re-verified with the same temporary-route-plus-headless-Chrome method as above, scoped to just this
section: confirmed the whole block (three tiles + note) now fits on a single printed page with room
to spare. `npm run typecheck`/`lint` both clean.

## 2026-09-08 (same day, third follow-up) — Underwriter/Company Admin can now pick a Broker "on
## behalf of" when starting a New Quote

Requested: on the fleet "New Quote" flow, an Underwriter or Company Admin should be able to select
which Broker the quote is for, at the top of the page, above the company-name field — a Broker
logged in themselves should see no change (still creates for themselves, as today).

`SubmissionCreateRequest.broker_id` was already a real, documented, server-supported field (the
demo guide's §6 already described "Company Admin creating on behalf of a broker... omit to create
for yourself") — it just wasn't wired through the frontend's `createSubmission()` wrapper at all.

Changes:
- `createSubmission()` (`api/endpoints/submissions.ts`) gained a fifth `brokerId?: string` param,
  mapped straight to `broker_id`.
- `useStartFleetSubmission`/`useStartFleetDocumentSubmission` (manual-entry and upload-documents
  fleet paths) both gained a `brokerId?: string` mutation argument, threaded straight through.
- `companyDetailsSchema.ts` gained an optional `brokerId` field; `CompanyDetailsStep.tsx` renders a
  new `Select` for it — "Broker" — above the existing "Company name"/"Company reference" fields,
  but only when a non-empty `brokerOptions` prop is passed in (so a Broker's own flow renders
  exactly as it did before, no new field at all). The picker's first option is "Myself", which
  submits with `brokerId: undefined` — same as omitting `broker_id` entirely, i.e. the calling
  user becomes the broker of record, unchanged from today's behaviour.
- `NewFleetSubmissionPage.tsx` gates the picker on `canInviteBroker(auth)` (Company
  Admin/Underwriter only — the exact "which roles can act on behalf of a Broker" predicate already
  used elsewhere for inviting/managing Brokers), sourcing options from `useCompanyBrokers()`
  filtered to `kind === "user" && status === "active"` (an unaccepted invitation has no real user
  id yet to use as `broker_id`, and a deactivated Broker shouldn't be selectable for a new quote).
  `useCompanyBrokers` gained an `{ enabled }` option (default `true`, so its one other call site in
  `BrokersListPage.tsx` is unaffected) so a Broker-only user's session never fires the two list
  queries behind a picker they'll never see.
- No changes needed to `SubmissionRow.tsx`/`SubmissionListItem` — the dashboard's "Broker" column
  already renders `submission.broker.name`, resolved server-side from whatever `broker_id` a
  submission was created with, so a quote created "on behalf of" a Broker will show that Broker's
  name there with no frontend change.

Not yet verified against the real deployed backend (would need a live Underwriter/Company Admin
session with at least one active Broker in the same company to exercise the picker end-to-end) —
`npm run typecheck`/`lint` both clean. Worth confirming next real session: that a submission created
this way actually appears correctly attributed on the *Broker's* own dashboard (not just the
creating Underwriter/Company Admin's), since that account never called `POST /submissions`
themselves.

## 2026-09-08 (same day, fourth follow-up) — Broker selection made mandatory for
## Underwriter/Company Admin, with a proper "no brokers yet" empty state

Follow-up to the broker-selection feature above, per project owner feedback that the initial
optional "Myself" fallback wasn't the right shape — a Company Admin/Underwriter starting a New
Quote must now actually pick a broker before proceeding, not default to becoming the broker of
record themselves. Changes, all in `CompanyDetailsStep.tsx` (`companyDetailsSchema.ts`/
`Select.tsx` touched in support):

- Card heading is now conditional: "Select Broker" whenever `brokerOptions` is passed in (Company
  Admin/Underwriter), unchanged "Who is this quote for?" for a Broker's own flow
  (`brokerOptions === undefined`, so this step renders exactly as before for them).
- Removed the "Myself" option from the broker `Select` entirely — for this flow there's no
  self-assign option any more.
- Both "Skip" and "Continue" are now `disabled` (via `Button`'s existing `disabled` prop) until a
  broker is actually selected, tracked with `useWatch({ control, name: "brokerId" })` rather than
  `getValues` (needs to be reactive to re-enable the buttons the instant a broker is picked, not
  just at submit time).
- `useCompanyBrokers`'s active-broker list being empty now swaps the whole card for an "Invite
  Broker" prompt (`Button` → `navigate("/brokers")`, the existing Manage Brokers screen,
  Company Admin/Underwriter-only per `router.tsx`) — there's nobody to select, so no point showing
  a form that can never be completed.
- `Select.tsx` gained two small, generic additions used by the new mandatory picker but available
  to any future required field: a `required` prop (renders a red `*` after the label) and a
  `helperText` prop (renders below the field, only when there's no validation `error` to show
  instead) — plus a dashed, tinted border on the surrounding field wrapper in
  `CompanyDetailsStep.tsx` itself to make the "you must fill this in" state visually obvious, per
  the request to make the dropdown "clean, clear, and easy to understand."

`companyDetailsSchema.ts`'s `brokerId` field itself is unchanged (still a plain optional string) —
the requirement is enforced at the UI layer (disabled buttons), not via zod, since the same schema
is still shared with the Broker's own unaffected flow where `brokerId` is never set at all.
`npm run typecheck`/`lint` both clean; not yet exercised against a live Underwriter/Company Admin
session (same caveat as the entry above).

## 2026-09-08 (same day, fifth follow-up) — "Add Broker" on Manage Brokers: create + activate a
## broker account in one step, without the broker completing an invite themselves

Requested: a second way to get a broker into the system, alongside the existing "Invite broker".
"Add Broker" should open a form (Email, First Name, Last Name, read-only "Under Company Name"),
and on Save create a broker account that's immediately usable (selectable in the new
`CompanyDetailsStep.tsx` broker picker, see the entries above) — described as needing "a hard-coded
static password in the backend" to activate it, with the account "not able to log in".

**This surfaced a real gap in the documented API worth recording**: per
`docs/architecture/openapi-phase1.yaml` (v4.0.0), there is no endpoint to create a user directly
with a caller-supplied password (`POST /users/invite` only takes `{email, role}`; a real password
is set exactly once, by the invitee, via `POST /invitations/{token}/accept {full_name, password}`),
and no field/flag anywhere (`UserProfile.status` is only `invited | active | deactivated`) that
marks an account as "active but cannot log in". Also, this frontend repo has no access to the
backend at all — "hard-code it in the backend" isn't actionable from here. Talked through the
trade-offs with the project owner and landed on a frontend-only implementation that reuses only
existing, already-documented endpoints:

- **`useAddBroker.ts`** (new) chains `inviteUser({email, role: "broker"})` then, using the real
  `invitation.token` the first call returns (only ever populated on that one response — confirmed
  via `Invitation`'s generated-type doc comment, never returned again by `GET /invitations`),
  immediately calls `acceptInvitation(token, {full_name, password: ADD_BROKER_STATIC_PASSWORD})` —
  i.e. the Company Admin/Underwriter completes the broker's own accept-invite step on their behalf,
  right there in the modal, instead of the broker ever seeing an email/link. The account comes out
  the other end fully `active`.
- **`src/config/addBrokerCredentials.ts`** (new) holds `ADD_BROKER_STATIC_PASSWORD` — one named
  constant, one file, per the "keep it in one central place" ask. Its doc comment is explicit about
  the real trade-off being accepted here (project-owner-confirmed, not a silent shortcut): this is
  a **real, working password on a real, fully active account** — there is no technical mechanism
  disabling login for it, only the convention that the broker is never told this value. Anyone who
  *is* told it (the "shared later if required for login" scenario from the original ask) can sign
  in as that broker. If a genuine, enforced "cannot log in" account type is ever needed, that
  requires a backend change (a real disabled/no-login status), not something this frontend can
  fake on its own.
- **`AddBrokerModal.tsx`** (new) — form fields in the requested order (Email, First Name, Last
  Name, read-only "Under Company Name" sourced from the newly-added `getCompany()` wrapper —
  `GET /companies/{companyId}`, not previously wrapped since only the Super-Admin-only
  `listCompanies` existed — resolved from `auth.user.company_id`), Save/Cancel buttons. On success,
  shows a confirmation and closes — no invite-link step, since there's no link to show.
- **"Invite broker" is completely unchanged** (`InviteBrokerModal.tsx`/`useInviteBroker.ts`/
  `inviteBrokerSchema.ts` untouched) — still the real flow for a broker who needs their own working
  login, sending the actual email/fallback link.
- `BrokersListPage.tsx` gained an "Add Broker" button next to "Invite broker" in the page header
  and in the empty state, both gated by the same `canInviteBroker` check the page already used.
  `BROKERS_QUERY_KEY`/`PENDING_BROKER_INVITES_QUERY_KEY` (previously module-private in
  `useCompanyBrokers.ts`) are now exported so `useAddBroker.ts` can invalidate the same list on
  success.

Known limitation, documented in `useAddBroker.ts` rather than solved: if the `acceptInvitation` call
fails after `inviteUser` already succeeded, there's no rollback — the invitation is simply left
pending, same as any other stalled invite (recoverable via the existing "Resend invite" action,
though a re-sent invite would need to go through the real accept-invite screen since "Add Broker"
only auto-completes the *original* token). `npm run typecheck`/`lint` both clean; not yet exercised
against a live Underwriter/Company Admin session.

## 2026-09-08 (same day, sixth follow-up) — Manage Brokers UI polish: "Add Broker" highlighted,
## both header buttons blue, nicer AddBrokerModal layout

Pure visual follow-up, no behaviour change:

- **`BrokersListPage.tsx`**: "Add Broker" and "Invite broker" are now both `Button`'s default
  `primary` (blue) variant (Add Broker was `ghost` before, effectively invisible next to the
  primary "Invite broker") — each with a small inline icon (new `UserPlusIcon`/`MailIcon` under
  `src/components/icons/`, following the existing `BellIcon`/`EyeIcon` no-library-inline-SVG
  convention). "Add Broker" additionally gets a `ring-2 ring-brand-300 ring-offset-2` halo to make
  it the visually emphasized action of the two, in both the page header and the empty-state's
  action row.
- **`AddBrokerModal.tsx`** reworked for a cleaner layout, same fields/behaviour as before: an intro
  banner (icon + one-line explanation that this activates the broker immediately with no invite
  email), First Name/Last Name side-by-side on a `sm:grid-cols-2` grid instead of stacked, "Under
  Company Name" restyled as a read-only info panel (bordered/tinted box showing the value) instead
  of a disabled `TextField` (which tends to look like a broken input rather than an intentionally
  non-editable field), a footer divider above Cancel/Save, and a nicer success state (a circular
  emerald checkmark badge plus a small name/email summary card instead of a single sentence).

`npm run typecheck`/`lint`/`build` all clean.

## Removed "Auto-generated" labels from the report and its download/print output

Requested: drop the small "Auto-generated" tag that appeared next to an AI-authored section's
heading. Removed both places it rendered — `ReviewStep.tsx` (the editable review screen) and
`ReportDocument.tsx` (the shared read-only/print component behind every report view and the
downloaded PDF, so removing it there covers "download" too). `SectionHeading`'s `trailing` prop is
left in place (still a generically useful slot on that shared component) even though nothing
currently passes it — not removed, since it's not dead code in the "never has a caller again"
sense, just currently unused. `npm run typecheck`/`lint` both clean.

## `ReportCoverPage.tsx`: reverted the serif font on "Prospective Insured"/"Estimated Annual
## Premium" cover values, partial reversal of the redesign entry above

Flagged before touching this: `font-serif` (Georgia/Cambria/Times, `tailwind.config.js`) on these
two cover values was added *earlier the same day* (see "Report design system rework" above)
specifically to match the reference VRI Determination Report PDF's own mixed serif/sans-serif
cover typography — not an accident. Confirmed with the project owner they still want it removed
from just these two, understanding that: (a) it now diverges from the reference PDF's cover
styling, and (b) other "hero figure" callouts elsewhere in the report that use the same
`font-serif` treatment (`StructuredSummarySections.tsx`'s premium/rough-indication figures,
`ClientQuoteDocument.tsx`'s rough-indication figure) were deliberately left unchanged, so those
still render in serif — only this cover page's two values now match the rest of *that page*
(labels, "Prepared For"/"Report Date" metadata, KPI stat numbers), not the rest of the report.
Revisit if the remaining serif figures are ever asked to be unified too.
`npm run typecheck`/`lint` both clean.

## Fixed a real print bug: Fact-Finder Checklist / Assumptions & Exclusions / Next Steps sections
## could orphan their "SECTION 0X" heading alone on a page, content starting on the next

Reported: three sections (whichever numbers they land on for a given report — Fact-Finder
Compliance Checklist, Assumptions & Stated Exclusions, Next Steps & Recommended Actions, since
section numbering is derived per-report, not fixed) print with just the "SECTION 0X" title on one
page and all their content starting fresh on the next, unlike every other section.

Root cause: `.report-section { break-before: page }` (`index.css`, from the same-day redesign
above) forces every top-level section to start on a fresh page, so a section's heading is always
the very first thing on that page. `ColumnBox` (wraps the Fact-Finder/Assumptions tables) and
`NextStepsGroup` (wraps each broker/underwriter step list) each wrapped their *entire* content —
heading plus every row/step, however many — in one `print-avoid-break` (`break-inside: avoid`)
block. For most sections that block is a handful of key-value rows and always fits comfortably in
whatever's left of a fresh page, so it never mattered. But these three can genuinely run long
(a full compliance checklist, a full exclusions list, up to a dozen-plus next-step items each for
broker and underwriter) — once that atomic block was taller than the space left after the
"SECTION 0X" heading, the whole thing got pushed to the next page as one piece, stranding the
heading alone. Individual `<tr>`s (`ColumnBox`'s tables) and individual `<li>`s (`NextStepsGroup`'s
steps) already had their own `print-avoid-break`/`break-inside: avoid`, so the actual mid-row/
mid-step splitting these outer wrappers were guarding against was never really at risk from
removing the outer one.

Fix (`StructuredSummarySections.tsx`/`index.css`): removed the outer `print-avoid-break` from both
`ColumnBox` and `NextStepsGroup`, so their content can paginate row-by-row/step-by-step like a
normal table instead of being forced atomic. To stop the sub-heading itself (the `ColumnBox` title,
`NextStepsGroup`'s navy header bar) from being strandable the same way, added a new
`print-keep-with-next` class (`break-after: avoid`) to each, so it always stays glued to whatever
renders immediately after it.

Verified against a real generated PDF, same throwaway `/dev/report-preview`-route +
mock-`Report`-data + headless-Chrome-`--print-to-pdf` method used earlier in this session
(route/mock file deleted afterward, `router.tsx` reverted) — built a mock with 24 fact-finder
items, 18 assumption rows, and 8+8 next-step items (enough to overflow a page): confirmed all
three sections' headings now render together with their content's first rows/steps on the same
page, with the remainder flowing onto a natural continuation page rather than the heading being
left alone. `npm run typecheck`/`lint`/`build` all clean.

## 2026-09-10 — Broker Directory (`/api/v1/brokers`) built, retiring the "Add Broker" static-password hack

`FRONTEND_CLIENT_DEMO_GUIDE.md` §2d / `openapi-phase1.yaml` added a real Broker Directory resource
(`POST/GET /brokers`, `GET/PATCH/DELETE /brokers/{id}`, `POST /brokers/{id}/restore`, plus
`broker_contact_id` on `Submission`) — an external broker company/contact recorded purely for
attribution, not a `User`. This is the proper fix for the 2026-09-08 "Add Broker" hack (see that
entry above): `AddBrokerModal.tsx`/`useAddBroker.ts`/`addBrokerCredentials.ts` created a real
login-capable `User` with a shared static password (`ADD_BROKER_STATIC_PASSWORD`) purely so a
Company Admin/Underwriter could pick a broker "on behalf of" when starting a quote — that file's
own doc comment already flagged it as a real, working credential on a real account with no
technical mechanism preventing login.

Confirmed with the project owner: **replace the hack**, don't just add the new resource
alongside it. Built:

- **New feature `src/features/broker-directory/`** (`useBrokerDirectory.ts`, `BrokerContactModal.tsx`
  create/edit, `BrokerDirectoryPage.tsx`, `brokerContactSchema.ts`) and **new endpoint file
  `src/api/endpoints/brokers.ts`** — deliberately separate from `src/features/brokers/`, which
  stays the login-`User`/"Invite broker" feature, unaffected. New route `/broker-directory`
  (`router.tsx`, same `company_admin`/`underwriter` `RequireRole` group as `/brokers`/`/teams`),
  linked from the dashboard next to "Manage brokers".
- **Deleted** `AddBrokerModal.tsx`, `useAddBroker.ts`, `addBrokerSchema.ts`,
  `src/config/addBrokerCredentials.ts`. `BrokersListPage.tsx` lost its "Add Broker" button/empty-
  state action; "Invite broker" is completely untouched.
- **`CompanyDetailsStep.tsx`** (the Company Admin/Underwriter "Select Broker" step,
  `NewFleetSubmissionPage.tsx`) now sources its picker from the Broker Directory instead of
  broker-role `User`s. The submission is created for the calling user themselves (`broker_id`
  omitted, ADR-0004) and merely *attributed* to the chosen contact via the new
  `broker_contact_id` — `createSubmission()` (`api/endpoints/submissions.ts`) had its `brokerId`
  parameter replaced with `brokerContactId` accordingly. Selecting a contact stays mandatory for
  these two roles, same UX as before.
- **RBAC nuance surfaced by the spec**: `POST`/`PATCH`/`DELETE`/restore on `/brokers` are Company
  Admin (own company) or Super Admin only — narrower than `canInviteBroker` (Company
  Admin **or** Underwriter) used everywhere else in the sibling `brokers` feature. Reused the
  existing `canManageUserAccount` helper (`useAuth.ts`) to gate "Add broker contact" inline in
  `CompanyDetailsStep.tsx` and the Edit/Delete/Restore actions on `BrokerDirectoryPage.tsx` — an
  Underwriter can select an existing contact but not create one; sees "ask a Company Admin" instead.
- This is the first real `DELETE` + `POST .../restore` pair this frontend actually implements —
  every other soft-delete here is a `PATCH .../status` flip. Modelled the confirm-then-mutate UX on
  `BrokersListPage.tsx`'s existing Deactivate confirm-modal rather than inventing a new pattern.

`npm run generate:api-types`/`typecheck`/`lint`/`build` all clean. **Not yet exercised against a
live session** — verifying `grant_login`'s invitation email, the mandatory-picker empty states for
Company Admin vs. Underwriter, and a real delete/restore round-trip all need a live backend login.

## 2026-09-11 — Reverted the standalone "Broker Directory" screen back into one combined "Manage Brokers"/one "Broker" picker; emails now lowercased before every API call

Two separate fixes from the project owner, both same day.

**1. Combine the broker flows back into one.** The 2026-09-10 entry above split brokers into two
concepts with two screens/two pickers: `src/features/brokers/` (login-capable broker `User`s,
"Manage Brokers") and a new `src/features/broker-directory/` (external contacts, "Broker
Directory"). Feedback: this reads as two different things to manage and pick from, confusing next
to the simpler "one Broker option" the app had before. Reverted to a single combined feature:

- `src/features/broker-directory/` deleted entirely (`BrokerDirectoryPage.tsx`,
  `useBrokerDirectory.ts`, `BrokerContactModal.tsx`, `brokerContactSchema.ts`). The `/broker-
  directory` route and the dashboard's "Broker directory" button are gone.
- `src/api/endpoints/brokers.ts` (the real `POST/GET/PATCH/DELETE /brokers` + restore wrappers)
  stays — it's the correct replacement for the 2026-09-08 static-password hack, just consumed
  differently now.
- **`useCompanyBrokers.ts`** (`src/features/brokers/`) is now the single source of truth: merges
  `GET /users` (role=broker), `GET /invitations?status=pending`, and `GET /brokers` (Broker
  Directory contacts) into one `BrokerRow[]` (`kind: "user" | "invitation" | "contact"`). A
  contact whose `user_id` has resolved (accepted a `grant_login` invite) is skipped, since the
  matching `user` row already represents that person — avoids showing the same broker twice.
  `BROKER_CONTACTS_QUERY_KEY` lives here now (was in the deleted `useBrokerDirectory.ts`); the
  contact mutations (`useCreateBrokerContact`/`useUpdateBrokerContact`/`useDeleteBrokerContact`/
  `useRestoreBrokerContact`) moved to a new `useBrokerContacts.ts` in the same folder.
- **`BrokersListPage.tsx`** ("Manage Brokers") renders the one combined list with two ways to add
  to it: **"Add Broker"** (`AddBrokerModal.tsx` — recreated at its original 2026-09-08 name/
  location, now backed by the real `POST /brokers` instead of the static-password hack; the
  "Company name" field is now genuinely the external broker's employer, not a read-only echo of
  the admin's own tenant name the old hack showed there) and **"Invite Broker"** (unchanged, real
  email-invite flow). A `contact`-kind row gets Edit/Delete/Restore instead of
  Activate/Deactivate, gated to `canManageUserAccount` (Company Admin/Super Admin — the spec's
  RBAC for Broker Directory writes is narrower than `canInviteBroker`, which still gates
  Activate/Deactivate on `user` rows and both "Add"/"Invite" buttons' visibility).
- **`CompanyDetailsStep.tsx`**'s "Select Broker" picker (`NewFleetSubmissionPage.tsx`) now reads
  the same combined list, one `<Select>`, one "Add Broker" inline action. Since a combined option
  can be either a real `User` or a contact, `companyDetailsSchema.ts` gained a
  `CompanyDetailsSubmission` type — `CompanyDetailsStep` resolves the single `brokerOptionId`
  selection into whichever one of `brokerId` (ownership, real `User`) / `brokerContactId`
  (attribution, contact) actually applies, never both. `createSubmission()`
  (`api/endpoints/submissions.ts`) takes both parameters again, independently optional.

**2. Emails normalized to lowercase before every API call.** Reported: case-sensitive email
handling caused login failures and duplicate-looking accounts for what was really one address in
a different case. Added `normalizeEmail` (`src/lib/utils.ts`, `.trim().toLowerCase()`) and applied
it inside the `api/endpoints/*.ts` wrapper functions themselves — `auth.ts`'s `login`, `users.ts`'s
`inviteUser` (covers Invite Broker, Invite Underwriter, and Resend Invite — all three already
shared this one function) and `createCompany`, and `brokers.ts`'s `createBroker`/`updateBroker` —
rather than in each form's `onSubmit`, so every current and future caller is covered without
relying on each call site remembering to do it. `POST /invitations/{token}/accept` takes no email
(resolved server-side from the token), so needed no change.

`npm run typecheck`/`lint`/`build` all clean. Updated `CLAUDE.md` §6/§7 to match (the combined
single-list design, and the email-normalization fix) in this same change. Not yet exercised
against a live session.

## 2026-09-11 (same day, follow-up) — backend unified `GET /brokers` into the sole broker-list source; dropped "Invite Broker" as a separate entry point

The user confirmed removing "Invite Broker" (per the entry above's reasoning: "Add Broker" +
"Grant login" is a strict superset), and separately reported today's backend work: 3 real bugs
fixed in new backend tests, a genuine gap closed (`POST /brokers` with `grant_login=true` now
returns an `invitation_token` manual fallback, matching every other invite-creating endpoint's own
precedent), 2 unrelated pre-existing issues fixed along the way (stale `poetry.lock`, a stale
smoke-test assertion), and — the part that changed this session's plan — `openapi-phase1.yaml`'s
`Broker` schema and `FRONTEND_CLIENT_DEMO_GUIDE.md` §2d had already been rewritten for a bigger
backend redesign than expected: **`GET /brokers` is now the one and only place to build a
"brokers" screen from.** Every platform Broker `User` is guaranteed a row in this same table now
too (backfilled once for existing accounts, auto-created going forward the moment a Broker
invitation is accepted) — a row's login state is `Broker.login_allowed` (computed as `user_id is
not null`), not which endpoint it came from. `GET /users`/`GET /invitations` are no longer a
second *list* source.

Regenerated `src/api/generated/types.ts` first (picked up `login_allowed`), then reworked around
it:

- **`useCompanyBrokers.ts`** no longer merges three list sources — `GET /brokers` is the one
  primary query. `GET /users`/`GET /invitations?status=pending` are demoted to **enrichment-only**
  lookups: a `loginAllowed` row's real account `status` (`Broker` itself has no status field —
  matched via `user_id`), and a contact-only row's "still-pending invite, can resend" flag
  (matched via email, since `Broker` doesn't expose invitation state either). `BrokerRow` is one
  shape now (`id`/`userId`/`loginAllowed`/`deleted`/`userStatus?`/`hasPendingInvite`), not a
  `kind`-discriminated union — **`id` (the `Broker` record's own id) and `userId` (the linked
  `User`'s id) are two different ids now**, easy to mix up: `updateUserStatus`/
  `resetUserPassword`/`Submission.broker_id` all key off `userId`, never `id`.
- **"Invite Broker" removed** (`InviteBrokerModal.tsx`, `inviteBrokerSchema.ts` deleted) — "Add
  Broker"'s "Grant login" toggle sends the identical invitation. `useInviteBroker.ts`'s mutation
  survives, now only backing "Resend invite" on a still-pending row, its form-values type inlined
  since the deleted schema file was its only consumer.
- **`BrokersListPage.tsx`** rebuilt around the one row shape: Name/Company/Email/Login (`Yes`/`No`
  badge off `login_allowed`)/Status columns, one "Add Broker" button. Actions: a `loginAllowed` row
  gets Edit (`canManageUserAccount`) + Activate/Deactivate (`canInviteBroker`, via `userId`) but
  **deliberately no Delete** — `DELETE /brokers/{id}`'s effect on a row already linked to a real
  `User` isn't documented anywhere, so this doesn't offer an action with an unknown effect on
  someone's login; a contact-only row gets Edit/Delete/Restore, plus "Resend invite" when a
  pending invite is detected. This no-Delete-on-linked-rows choice is a judgment call, not
  spec-mandated — flagged in `CLAUDE.md` §7 to revisit if the API ever documents the real cascade.
- **`NewFleetSubmissionPage.tsx`**'s `brokerOptions` mapping fixed for the same `id`-vs-`userId`
  distinction: a login-capable option's picker value must be `userId` (what `Submission.broker_id`
  actually references), not the `Broker` record's own `id`.
- **Not wired up**: the `invitation_token` fallback the user's backend summary described isn't yet
  in `openapi-phase1.yaml`'s `Broker`/`/brokers` definitions (only the schema's `login_allowed`
  unification landed there) — nothing in the frontend surfaces it yet. Revisit
  `AddBrokerModal.tsx`'s success state once the spec documents the field, per
  `CompanyCreateResponse.admin_invitation_token`'s existing precedent.

`npm run generate:api-types`/`typecheck`/`lint`/`build` all clean. `CLAUDE.md` §6/§7 updated in
this same change. Not yet exercised against a live session — the Activate/Deactivate-vs-Delete
split, "Resend invite" detection, and the unified list's empty/edit states all need a real backend
login to verify.

## 2026-09-11 (same day, second follow-up) — wired up `Broker.invitation_token`

The gap flagged in the entry directly above closed the same day: `openapi-phase1.yaml`'s `Broker`
schema gained `invitation_token` (nullable, populated only by `POST /brokers`'s own response when
`grant_login` was true — never by `GET /brokers`/`GET /brokers/{id}`, same "only the creating call,
only once" rule as `Invitation.token`), and `FRONTEND_CLIENT_DEMO_GUIDE.md` §2d got two response
examples (with/without `grant_login`) plus an explicit frontend usage note: capture it in
`AddBrokerModal.tsx`'s success state, same "copy invite link" UX as the Invite User screen.

Regenerated types, then gave `AddBrokerModal.tsx` a real success state — it previously closed
immediately on a successful create, with no confirmation screen at all. Now, on create (never on
edit — no token concept applies there): shows an `Alert` plus, only when `created.invitation_token`
is present, a `CopyableLinkField` (`${origin}/accept-invite?token=...`) — the exact same component
and copy `InviteUserModal.tsx` already uses for its own `admin_invitation_token` fallback, reused
rather than re-implemented.

`npm run generate:api-types`/`typecheck`/`lint`/`build` all clean. `CLAUDE.md` §7's "known gap"
entry updated to reflect this in the same change. Not yet exercised against a live session — the
success screen (with and without a token) needs a real "Add Broker" + "Grant login" round-trip to
verify.

## 2026-09-11 (same day, third follow-up) — moved "My Team" off the dashboard hero into the top nav

Requested: keep the dashboard hero's button row down to just "Manage brokers"/"Get New Quote".
"My Team" (`/teams`) moved to `AppShell.tsx`'s top nav, next to the existing "Dashboard" link —
same `canInviteBroker` gate it had on the dashboard button, same active-state styling as
"Dashboard". `npm run typecheck`/`lint`/`build` all clean.

## 2026-09-11 (same day, fourth follow-up) — top-nav redesign: plain text links didn't read as clickable

Immediate follow-up feedback on the entry above: "Dashboard"/"My Team" as plain text links (a
subtle colour change on hover, no visible affordance at rest) didn't look clickable — easy to miss
entirely. Redesigned `AppShell.tsx`'s nav as a segmented-control-style tab group instead of loose
links: a permanently-visible `bg-slate-100` pill track wraps both destinations, the active one gets
a white background + `shadow-sm` (`navLinkClass`, extracted once and shared by both `NavLink`s
rather than duplicated inline as before), and each destination now has a small icon
(`DashboardIcon.tsx` — four-tile grid; `TeamIcon.tsx` — two-person glyph, distinct from
`UserPlusIcon`'s single-person-plus used for "Add"/"Invite" actions) alongside its label, matching
this codebase's existing hand-drawn-SVG icon convention (`h-4 w-4`, `currentColor` stroke,
`viewBox 0 0 20 20`).

Verified visually, not just by reading the Tailwind classes: built a throwaway `/dev/nav-preview`
route (`DevNavPreview.tsx`, mocking `AuthContext` directly — no real login needed) rendering
`AppShell`'s real header, screenshotted via headless Chrome
(`--headless --screenshot`, same tool this session already had installed locally), and
cross-checked the rendered DOM (`--dump-dom`) to confirm both nav items carried the correct,
identical *inactive* class list (the screenshot's apparent highlight on "Dashboard" was a headless-
Chrome autofocus/-visible artifact, not a real bug — the DOM dump ruled that out directly rather
than guessing). Route/mock file deleted and `router.tsx` reverted afterward — confirmed clean via
`git diff src/routes/router.tsx` showing no changes.

`npm run typecheck`/`lint`/`build` all clean.

## 2026-09-11 (same day, fifth follow-up) — CFC Limited → ABC Limited; email no longer editable for a login-allowed broker

Two small fixes, both same day.

**1.** "CFC Limited" (used as the Broker Directory's example company name throughout
`AddBrokerModal.tsx`'s placeholder, `FRONTEND_CLIENT_DEMO_GUIDE.md`, and
`openapi-phase1.yaml`) is a real, listed UK company (CFC Underwriting) — replaced with "ABC
Limited"/`abc.example` everywhere. Regenerated `src/api/generated/types.ts` afterward since the
spec's doc comments carry the example text too.

**2.** Spotted while reviewing the edit form: `AddBrokerModal.tsx`'s email field stayed editable
in edit mode even for a `login_allowed: true` row (a broker already linked to a real `User`).
`PATCH /brokers/{id}`'s `email` only ever updates the Broker Directory record — it has no
connection to that person's actual sign-in credential — so letting it stay editable there
implied editing it would change their login email, when it silently wouldn't. Now shown
read-only (with an explanatory note) once `broker.login_allowed` is true; a plain contact-only
row keeps it editable as before, e.g. to fix a typo ahead of "Resend invite" re-sending to it.

`npm run generate:api-types`/`typecheck`/`lint`/`build` all clean.

## 2026-09-11 (same day, sixth follow-up) — "Add Broker" widened to Underwriter, not just Company Admin

Reported: "Add Broker" was hidden for Underwriter (`canManageContact`/`canAddBroker` gated to
`canManageUserAccount` — Company Admin/Super Admin only, matching the spec's original §2d
wording). Confirmed with the project owner that the backend RBAC for `POST`/`PATCH`/`DELETE`/
restore on `/brokers` now allows Underwriter too — the same authority Underwriter already had for
every other broker action (invite, activate/deactivate).

- `BrokersListPage.tsx`: `canManage`/`canManageContact` were two separate gates computed from
  `canInviteBroker`/`canManageUserAccount` respectively; since they're now the same authority,
  collapsed into one `canManage` (`canInviteBroker`) — `BrokerActionsCell` no longer takes a
  separate `canManageContact` prop. The "no Delete on a `loginAllowed` row" restriction from the
  entry two above is unaffected (that's about an undocumented API effect, not who's authorized).
- `CompanyDetailsStep.tsx`: `canAddBroker` switched from `canManageUserAccount` to
  `canInviteBroker` — now identical to `requiresBroker`'s own gate (`NewFleetSubmissionPage`'s
  `canSelectBroker`), so the "ask a Company Admin" empty-state fallback is currently unreachable
  in practice; left in place as a defensive fallback rather than deleted; documented as such.
- `src/api/endpoints/brokers.ts`, `openapi-phase1.yaml`, `FRONTEND_CLIENT_DEMO_GUIDE.md` §2d — RBAC
  wording updated to say Company Admin/Underwriter (own company) or Super Admin, matching reality.

`npm run generate:api-types`/`typecheck`/`lint`/`build` all clean.

**Corrected, same day (seventh follow-up)** — this was too broad. The actual backend change (per
the project owner, quoting the implementing PR) widens **create only**: `POST /brokers` now
accepts Company Admin, Underwriter (own company), or Super Admin, matching `POST /users/invite`'s
authority exactly — but `PATCH`/`DELETE`/restore **stay Company Admin/Super Admin only**, an
Underwriter can add a broker but not edit or deactivate one, the same create-vs-manage asymmetry
the identity invite flow already has (enforced backend-side via a new `BrokerService.
_ensure_can_create`, separate from the unchanged `_ensure_can_manage` guarding update/delete/
restore). Collapsing everything into one `canManage` gate (the previous entry) was wrong.

Reverted to two gates in `BrokersListPage.tsx`: `canManage` (`canInviteBroker`) for the page-level
"Add Broker" button and Activate/Deactivate (`PATCH /users/{id}`, a different endpoint entirely,
unaffected by any of this); `canManageContact` (`canManageUserAccount`, narrower — brought back)
for Edit/Delete/Restore on an existing record. `BrokerActionsCell` takes both props again.
`CompanyDetailsStep.tsx` needed no change — it only ever creates, so `canInviteBroker` alone was
already correct there. Doc comments in `brokers.ts`/`useCompanyBrokers.ts`'s `BrokerActionsCell`
comment, `openapi-phase1.yaml`, and `FRONTEND_CLIENT_DEMO_GUIDE.md` §2d corrected to describe the
asymmetric split, not a flat widening.

Also re-applied the "CFC Limited" → "ABC Limited" example-name fix from two entries above — the
backend team's own edit to these two shared doc files (to land the RBAC wording above) was made
against a copy that predated that fix, so it reverted it; reapplied via the same literal
find-and-replace, then regenerated `src/api/generated/types.ts`.

`npm run generate:api-types`/`typecheck`/`lint`/`build` all clean.

## 2026-09-11 (same day, eighth follow-up) — "Manage Brokers" Status column no longer repeats the Login column

Reported: a contact-only broker's Status column showed "No login", which just restates what the
separate Login column (Yes/No, off `login_allowed`) already says — confusing next to a
login-allowed row's Status showing "Active". `brokerStatusLabel` (`BrokersListPage.tsx`) now
treats Status purely as the record's own lifecycle (active/deactivated/invited/deleted),
decoupled from login state: a contact-only row with no pending invite now reads "Active" too
(it's a normal, active directory record — just one with no login granted), not a
login-state-flavoured "No login". `npm run typecheck`/`lint` clean.

## Current portal moved behind CloudFront (HTTPS), bucket made private (2026-10-30)

First step of the Risk Scoring rollout (demo guide §6d ships as a separate portal; this one must
keep working unchanged against the same backend). Full detail in `CLAUDE.md` §11.

- **New URL: `https://d1jajhqkpdmqx.cloudfront.net`** (distribution `E2LHCG50NUOHKY`). The old
  `http://relentless-ai-platform-frontend-dev.s3-website…` URL is retired (website hosting removed,
  Block Public Access on) — cut over only after the project owner confirmed the CloudFront URL
  worked end-to-end, including document upload.
- **Mixed content solved with an `/api/*` proxy, not backend TLS.** The ALB is still HTTP-only, so
  the build now uses `VITE_API_BASE_URL=/api/v1` and CloudFront forwards `/api/*` to the ALB
  (no caching, all methods, all headers except `Host`). No app code changed.
- **Deliberate deviation from the brief:** SPA routing uses a CloudFront Function, not
  distribution-wide 403/404 → `index.html` error responses — those would have masked the API's
  real 403/404s through the same distribution.
- **Documents bucket CORS** now includes the CloudFront origin (backend repo Terraform, applied
  by the backend side the same day).
- **Workflow**: single build with `/api/v1`, sync, then CloudFront invalidation. Needs the repo
  Variable `CLOUDFRONT_DISTRIBUTION_ID=E2LHCG50NUOHKY`. **This workflow change must reach `main`
  before the next push to `main`** — the old workflow would build with the absolute `http://` ALB
  URL (broken under HTTPS) and never invalidate the cache.
- Cost: ~$0/month (CloudFront always-free tier; pricing checked 2026-10-30).

## Risk Scoring portal built (demo guide §6d), branch `feature/risk-scoring-portal` (2026-10-30)

One codebase, two builds — see `CLAUDE.md` §12. `VITE_RISK_SCORING_PORTAL=true` builds the new
portal; without it the existing portal is unchanged (verified by building both: the existing
bundle doesn't contain the `X-Risk-Scoring-Enforced` header at all).

Done, against the §6d frontend build checklist:
- **12** header on every request (`api/client.ts`), **13** spec copied + `npm run generate:api-types`,
  `api/types.ts` aliases (`RiskAssessment`, `RiskAnswer`, `RiskQuestionSet`, …; the spec's untyped
  `sections`/`enquiry` filled in from the guide's example response).
- **1/2** stepper: Risk Scoring between Upload and Run analysis (upload path) and between
  Calculate & preview and Review (manual path); "(optional)" for older fleet submissions.
- **3/4/5/7** `RiskScoringStep`: run/re-run + 3s polling, score header and section subtotals,
  Unclear/conflict block, still-to-answer (factfinder order or by points), answered, inline
  Confirm/Edit/Reject/Enter editor, warning before editing an approved score, upload inside the
  step + "not yet risk-scored" banner, Approve (with unanswered/unclear warning), Generate VRI,
  Do not proceed (reason required, Generate VRI stays available), copy outstanding questions, Send
  to broker (prefills the existing Request Documents modal), score history.
- **6** `AnalyzeStep` disabled while locked; 409 `risk_scoring_incomplete` refetches the submission.
- **8** print route `/submissions/:id/risk-scoring/report` (snapshot via router state, DRAFT
  watermark, internal-only footer).
- **9/10** dashboard Risk column + risk status tones (non-Broker only); Broker sees "With
  Underwriting" and never calls a risk endpoint.
- **11** proposed New quote wording applied (Risk Scoring build only) — **pending Roger's
  confirmation**.

**Not yet verified against a real backend**: the Risk Scoring backend isn't deployed to dev yet
(pending the backend's develop → main merge). Only typecheck/lint/both builds have run. First run
against dev should walk §6d's acceptance checks end to end, including as a Broker.

## Risk Scoring portal deployed separately (2026-10-30)

- **URL: `https://darkx8s1lrcdt.cloudfront.net`** — distribution `E11CXKGH9YK0OM`, new private
  bucket `relentless-ai-platform-frontend-risk-dev`, same CloudFront setup as the existing portal
  (OAC and SPA function reused, same `/api/*` proxy). Cost: ~$0/month, same free tier.
- First deploy done by hand from `feature/risk-scoring-portal`; verified HTTPS redirect, deep
  links, `/api/v1/health` through the proxy, bucket not publicly readable, and that only this
  portal's bundle sends `X-Risk-Scoring-Enforced`.
- **Deploy is now configurable per portal**: reusable `deploy-portal.yml` plus one caller each
  (`deploy.yml` → existing portal from `main`; `deploy-risk-scoring.yml` → Risk Scoring portal from
  `feature/risk-scoring-portal`). Needs repo Variables `RISK_S3_BUCKET_NAME` and
  `RISK_CLOUDFRONT_DISTRIBUTION_ID`. When Risk Scoring merges to `main`, switch
  `deploy-risk-scoring.yml`'s trigger to `main`.
- Still needed outside this repo: add `https://darkx8s1lrcdt.cloudfront.net` to the documents
  bucket CORS (backend Terraform) for uploads; optionally to the backend's `corsAllowedOrigins`
  (not required — API calls are same-origin through the proxy).

## Risk scoring run: explicit processing method (2026-10-30, backend fix 0439894)

Backend found that a risk scoring run with no body defaults to `auto`, which routes broker
presentations (personal data) to the self-hosted GPU model — off in dev, so every request failed
and the score stayed at 414/414. `POST .../risk-assessment/run` now accepts `force_provider`
(spec + guide §6d updated). Frontend:
- `RiskScoringStep` has a "Processing method" picker (same Standard/In-house options as
  `AnalyzeStep`, now shared via `processingProviders.ts`), defaulting to Standard; every run and
  re-run sends it explicitly. In-house is blocked until `GET /self-hosted-inference/status` reports
  `ready` (stricter than `AnalyzeStep`'s `enabled` check — a cold-starting model fails too).
- `last_error` is shown verbatim on a failed run (it names the Super Admin GPU switch for
  self-hosted failures).
- Super Admin side needs nothing new: the existing GPU switch (`SelfHostedInferenceToggle`, Users
  page) is the same one; its copy mentions risk scoring in the Risk Scoring build. No reference-data
  upload is required — the 1.04 question set is seeded by the backend migration.

## Risk Scoring UI redesign (2026-10-30)

Project owner asked for a clearer, more colourful Risk Scoring screen with obvious statuses.
- **Workflow tracker**: Run → Review answers → Approve score → Decision, done/current/pending/
  stopped colours (`RiskWorkflowTracker.tsx`).
- **Score gauge**: 0–max bar split into the API's bands (green/amber/red), marker at the current
  score and a "best case" marker at confirmed points; score number coloured by band.
- **Status tiles = filters**: Needs attention / Still to answer / Confirmed / All answered / All,
  plus search and (for Still to answer) "Most points first".
- **Answer cards**: colour edge + badge per status (`answerVisualStatus`/`ANSWER_STATUS_META` in
  `riskScoringModel.ts` — conflict, needs correction, unclear, needs review, confirmed, edited,
  answered, not applicable, still to answer), points chip (green 0 / amber / red max / dashed
  outstanding), solid decline/referral chips, side-by-side evidence, icon buttons. Confirm is no
  longer offered on unplaceable or conflicting answers.
- **Decision panel**: one colour per state (`DecisionPanel.tsx`). New shared `Button` variant
  `success`.
- Checked visually with a temporary harness (seeded query cache, headless Chrome) — removed after.
  Not yet checked against real data.

## Full-width layout, reference-project restyle, Generate VRI hand-off, scoring report redesign (2026-10-30)

Project owner feedback (6 points) on the Risk Scoring portal, applied across both portals:

- **Full width.** `AppShell` no longer caps at `max-w-6xl`; header and `<main>` span the window
  with a side gutter. The workspace `Stepper` moved from a 220px side column to a horizontal row
  across the top (reference project's `Progression/Stepper` — one coloured bar per step), so step
  content gets the full width.
- **Restyle from `cc-poc-frontend`.** `brand-*` is now the reference "Clear Blue" (600 `#0a5ccf`,
  900 navy `#0b1b33`), plus `navy`, `card-edge` and `shadow-card` tokens (`tailwind.config.js`);
  Inter via Google Fonts (`index.html`). Navy app header; cards with a hairline edge and soft navy
  shadow; rounder buttons/inputs/modals. Same scale names, so existing classes restyled in place.
- **Status colours** follow the reference D-99 rule (`StatusPill.tsx` doc comment): blue your turn,
  **violet in progress**, green done, amber attention, red critical, **slate-on-white waiting on
  someone else**; every pill has a hairline ring + dot. `pending`/`processing`/`in_review` →
  progress; `draft`/`submitted`/`invited` and the dashboard's "With Underwriting" → waiting; an
  invitation's `pending` on the Users list passes `tone="waiting"` explicitly. `PollingBanner` is
  now violet with an "In progress" label, an elapsed "m:ss waiting" counter (time on this screen —
  no API field gives the job's own start) and a progress sweep; `Alert` gained a solid left edge.
- **Generate VRI now moves the workflow on.** Before, on the document path it only flipped the
  decision panel to "VRI released" and left the user on Risk Scoring (always so when the step was
  optional or opened from the stepper). `RiskScoringStep` takes `onVriReleased(provider)` /
  `onContinue`; after the decision it refetches the submission, then the workspace navigates. On
  the document path, if analysis is due, `AnalyzeStep` (`autoRunProvider`) starts the run once with
  the processing method chosen on Risk Scoring (skipped if a usable analysis already covers every
  document, the report is declined, or In-house is off). Button labels now say what happens:
  "Generate VRI & run analysis" / "& create report" (manual, no report) / "& continue", with a
  "What … does" explanation and VRI spelled out (Very Rough Indication). Released state offers
  "Continue to next step →".
- **Risk Scoring report** (`RiskScoringReportPage.tsx`) rebuilt in the final report's format:
  navy/gold letterhead, overlapping score (with gauge — `ScoreGauge` now exported) and
  approval/decision cards, KPI tiles, numbered `SectionHeading`s, data tables, footer — inside
  `.report-document` for the shared print rules (but no forced page break per section).

Verified: `typecheck`, `lint`, both portal builds; screenshots of the workspace pieces and the
report rendered from a temporary harness with sample data (removed). **Not yet clicked through
against the real backend** — worth one end-to-end run of Generate VRI on a document-upload fleet
submission to confirm the auto-start lands on Run analysis with the polling banner.

## UI polish pass: balanced layout, status colours, dashboard/workspace/login redesign (2026-10-30, follow-up)

Project owner feedback after the full-width change: the drop zone and forms looked out of
proportion at full width; asked for a polished, professional look overall and clearer submission
list statuses/buttons. Kept the navy + blue palette (it matches the report letterhead and the
reference project) and reworked layout instead:

- **Width:** `AppShell` content sits in a centred `PAGE_CONTAINER` (max 1680px). New quote is a
  centred `max-w-3xl` column with a two-step indicator; company name/reference side by side.
- **Workspaces:** new `WorkspaceLayout.tsx` (both `DocumentUploadWorkspace` and
  `FleetWorkspacePage`) — a header card naming the submission (insured, ref, notes, created; no raw
  `Submission.status`, which isn't kept in sync) with the stepper in its lower edge, and the step
  beside a sticky Activity & messages rail at `xl` (stacks below that). Fleet manual-entry gets no
  rail — it never showed the thread.
- **Upload step:** compact drop zone (icon, hover/drag states, keyboard-operable) and note on the
  left, uploaded files as a list with file-type tiles and scan pills on the right.
- **Dashboard:** navy hero with the four-step guide built in; five colour-coded tiles (All / In
  progress / Awaiting documents / Published / Declined) that filter the list; client-side search;
  table with status-tinted initials, file count folded into the subtitle (no Documents column).
  Actions: solid blue for the next step, soft green "View report", white "View", bin icon for
  Delete (confirmation modal unchanged).
- **Status colours:** `StatusTone` gained `review` (sky), `scoring` (indigo), `approved` (teal);
  report "Approved" and "Risk Score Approved" are now teal, distinct from emerald "Published".
- **Other:** split-screen login (copy gated on `IS_RISK_SCORING_PORTAL`), Analyse step controls in
  one row, list tables (Brokers/Teams/Users) share the dashboard's header band and hover, outlined
  red destructive actions; removed the "Add Broker" halo (it only existed to out-rank the since-
  removed "Invite Broker" button and now read as a stuck focus ring).

Verified: typecheck, lint, both portal builds; screenshots at 1600px and 1280px of the real app
against Playwright-mocked API responses (dashboard, upload, risk scoring, analyse, new quote,
brokers, teams, login). Review/Publish steps and the report pages weren't screenshotted (they
inherit the shared component styles).

## Risk Scoring: live score bar on the Questions card (2026-10-30, follow-up)

Reported: "Current points score doesn't update in real time when I confirm or provide an answer".
Investigated end to end. The backend (`services.update_answer` → `recalculate`) rescores on every
PATCH and returns the new assessment, which `useAssessmentWrite` writes straight into the cache.
A stateful Playwright mock confirmed the frontend does re-render (Reject: 84 → 90). Two real
causes for the impression:

1. **Confirm never moves the score, by design.** An extracted answer is already scored at its
   points; confirming only sets `review_state` to confirmed.
2. **The score card is far above the question list**, so a change happened off-screen.

Fix (`RiskScoringStep.tsx`, `LiveScoreBar`): a sticky score bar at the top of the Questions card
(score, band, confirmed, left to score), with the last save's effect for 6s — "Q3 saved — 84 → 78
−6" (green when lower, red when higher), or "score unchanged" with the reason on a Confirm.

**Same day, second report** ("Confirmed points / points left stay the same when I confirm, while
the question tiles change"): the real cause was two things called "Confirmed". The question tile
counts answers an underwriter confirmed or edited (moves on Confirm). The score box showed the
backend's `confirmed_points`, which is points from *every* answered question, reviewed or not
(the engine scores on status and value only, so Confirm can't move it). Fixed the presentation only:
the box is now "Points from answered questions" with a reviewed / still-to-review split
(`reviewedPointsSplit` in `RiskScoreSummary.tsx`, a sum of the per-answer `points` the API
returned). The split moves on Confirm. The live bar shows "Answered N (X reviewed)". The print
report's KPI reads "Answered Points". No backend change; if the owner wants unreviewed extracted
answers to count at worst case until confirmed, that's a scoring-rule change for the backend.

## Reference design system ported, sidebar shell, every screen reskinned (2026-11-02)

Request: make this platform look and feel almost exactly like `../cc-poc-frontend` (same purpose,
mock data there), keeping every screen on the real API. Confirmed with the project owner before
building:
- restyle both portals;
- use the reference's sidebar shell;
- light theme only for now;
- stay on Tailwind v3 and add the reference's UI dependencies.

**Foundation**
- **Tokens:** `src/styles/tokens.css` is the reference's light tokens verbatim. They're mapped in
  `tailwind.config.js` through `color-mix`, so opacity modifiers like `ring-orange/40` still work.
  The red, green, orange, gray and indigo entries extend Tailwind's own palettes rather than
  replacing them.
- **Utilities and font:** base-layer utilities (`material`, `canvas-dots`, `tabular`, the focus
  ring) are in `index.css`. Inter is now self-hosted via `@fontsource-variable/inter`; Google
  Fonts is gone.
- **Dependencies:** `radix-ui` 1.6.7, `lucide-react` 1.48.0, `class-variance-authority`, `clsx`,
  and `tailwind-merge` 2.6.0 (the Tailwind v3 line). Versions match the reference where it has
  them.
- **Class merging:** `cx` now runs through `cn`, which is tailwind-merge taught the custom scales.

**Components** (ported into `src/components/`; existing props kept so call sites didn't break):
- **Rebuilt on the reference look:**
  - Button (cva, reference variants plus aliases for the old names), Card, StatusPill (adds glyphs).
  - Alert (now `Callout`), the fields (adds `TextArea`), Modal (Radix Dialog / Sheet style, adds
    `ModalActions`).
  - Stepper (adds lock and owner captions), FileDropzone, EmptyState, PollingBanner, PageHeader.
- **New:**
  - Choice and Overlay controls, Toast.
  - Content (Callout, Disclosure, InsetGroupedList/Row, DataTable, ProgressBar, Avatar), Feedback.
  - Heading, Canvas, Decision (HeadlineTile/AttentionFlag), StatusTimeline, UploadList.
  - Turn (TurnPill/WhereItStands), plus `AuthLayout` and `BackLink`.
- **Removed:** the custom `components/icons/`; everything uses lucide now.

**Screens.** Hooks and logic are unchanged; markup only:
- **AppShell:** the 240px sidebar (identity, role-gated nav, Change password / Log out), a drawer
  below `lg`, and a frosted toolbar with the notification bell (now a Radix popover).
  "Manage brokers" is now in the sidebar for the roles that can invite.
- **Dashboard:**
  - Layout: the reference Workbench, with a light-canvas hero and "Needs your attention" flags.
  - Filters: `HeadlineTile`s, plus a "Your turn" filter.
  - Table: a "Next action" column showing turn pills, and an inset list on phones.
  - Code: the row rules moved unchanged to `submissionRowModel.ts`, and one dashboard-owned
    dialog now serves the activity and delete actions for every row.
- **Workspaces:** both use the reference placement header (back link, canvas card, "Where it
  stands", stepper). Whose turn is derived only from real state, in `whereItStands.ts`.
  - Upload: `UploadList`.
  - Analyse: the provider picker is a `SegmentedControl`.
  - Review: sections are `Disclosure` cards, with the reference action footer.
  - Publish: a `ConfirmationPage` once published.
  - Activity rail: kind glyphs and an All/Messages/Documents/Events filter.
- **Every dialog:** a `ModalActions` footer, Cancel as `secondary`, and `TextArea` fields.
- **Sign-in and invitation:** `AuthLayout` (centred card). Accept-invite gets a live
  password-rules checklist taken from its Zod schema.
- **Admin pages:** Users, Team and Brokers use `DataTable` with avatars, reference row-action
  meanings, and toasts for "Invite resent". The GPU control is now a `Switch`.
- **New quote / Compare documents:** reference form cards.
- **Fleet manual steps:** reference headings, the reference table header style, and tiles for the
  entry choice.
- **Risk Scoring:** status colours moved onto tokens, keeping each status distinct. The gauge is
  kept, since it suits a penalty scale better than a dial. Generate VRI is now the solid primary
  action.
- **Report views:** only the top-bar chrome changed (back link, `SegmentedControl`).
  `StructuredSummarySections`, `ReportCoverPage`, `ClientQuoteDocument`, `RiskScoringReportPage`'s
  body and all print CSS are untouched.

**Copy fixes forced by §5's "never Company" rule** (they were already in the UI):
- The header's role label now reads "Organisation Admin" (new `roleLabel`).
- Brokers: the "Company" column is now "Firm".
- New quote: "Company name"/"Company reference" are now "Organisation name"/"Organisation
  reference", and "Ask a Company Admin" is now "Ask an Organisation Admin".

**Deliberately not done**
- **Dark mode:** light only, per the decision above. It is one variable block away.
- **Stale `vite.config.js`:** not removed. `tsc -b` regenerates it from `vite.config.ts` on every
  build and Vite loads it first, so deleting it changes nothing.

**Pre-existing, not introduced here:** the existing-portal bundle contains the
`risk-assessment` endpoint strings. A pristine `HEAD` build in a worktree has them too, because
the gating is a runtime check, not dead-code elimination.

**Verified:**
- `npm run typecheck`, `npm run lint` (0 warnings), `npm run build`, and
  `vite build --mode risk`.
- Screenshots of the real built app against Playwright-mocked API responses (dashboard as
  Underwriter and Broker at 1440/390, workspace at 1440/390 and as Broker, login, Users, Teams,
  New quote).
- **Not verified:**
  - No click-through against the real dev backend.
  - The Review/Publish steps, the risk-scoring screen and the report pages weren't screenshotted.
  - Nothing has been committed.

## Colour pass: static light-mode tokens and the reference's hue vocabulary (2026-11-02, follow-up)

Reported: "mostly black and white, the colours are missing, card styles don't match the
reference." The project owner also confirmed there will be no dark mode.

**Changes**
- **Likely root cause, fixed:** every token colour used to be a runtime
  `color-mix(... calc(<alpha-value> * 100%) ...)`. Any browser or webview without `color-mix()`
  drops all tints, pills and token text to black on white, leaving cards with just an edge.
  `tokens.css` now holds fixed light-mode colours instead. The reference's translucent `--fill`
  and `--separator` and its 12% tints and 18% callouts are pre-computed onto white, and each
  colour has an `-rgb` triple that Tailwind maps as `rgb(var(--x-rgb) / <alpha-value>)`. The
  compiled CSS now contains no `color-mix()`.
- **Section hues, as on the live reference screens:**
  - `SectionTitle`, `Disclosure` and the new `KeyFigure` take an accent/teal/plum/coral hue.
  - New `SpotlightCard` (hue edge and wash).
  - Headings across the app now vary by hue instead of being all blue.
- **Review step:**
  - Report facts are hue `KeyFigure`s.
  - Each section card has its own glyph and hue, plus an "AI draft" pill.
  - In-app Markdown (`markdown-app`) gets the reference table, accent bullets and an accent
    callout. Report documents keep their own Markdown styling.
- **Dashboard:** a coloured Stage column (`stageFor` in `submissionRowModel.ts`), and "Get New
  Quote" is the solid primary, as the reference's "New request" is. Add Broker, Invite and Create
  organisation are solid primaries too.
- **Fleet calculation:** the headline rate sits in a teal `SpotlightCard`, the base RPV and
  advisory premium are hue tiles, and tables are framed.
- **Risk Scoring:** hued heading glyphs.

**Verified:**
- Typecheck, lint and both builds.
- Screenshots of the dashboard, Review and Risk Scoring against mocked APIs, compared with the
  live reference app run locally (`apps/workspace`, `apps/broker` and the gateway under
  `--mode mock`).

**Not verified:** I couldn't reproduce the black-and-white rendering, because Chrome here
supports `color-mix()`. The fix removes the dependency regardless.

## Full-width forms (2026-11-02, follow-up)

Reported: New quote (`/submissions/new-fleet`) had large empty margins on both sides.
- **Cause:** New quote (`NewFleetSubmissionPage`) and Compare documents (`NewSubmissionPage`) were
  the only screens capped at `max-w-3xl` (768px).
- **Fix:**
  - Removed the cap, so both pages use the full content width like every other screen.
  - Their document step's dropzone now spans the full card width, with the selected files listed
    below it. A side-by-side layout was tried first and left the drop box at half width.
- **Checked the other pages:** none have a page-level width cap. The only remaining caps are on
  prose lines, small empty states, the sign-in card, and the printable report documents (left
  alone).

**Verified:** typecheck, lint, build, and a screenshot at 1440px.

## Login: split-screen layout restored, in the new design (2026-11-02, follow-up)

Reported: the centred-card login didn't look good; bring back the earlier split screen (or
better).

`AuthLayout` (shared by Login and Accept invitation) is now a split screen:
- **From `lg`, a navy brand panel:**
  - the reference's hero navy, with its blue/teal/plum glows and a dot grid;
  - the brand mark and the headline;
  - three workflow points with hue icons (the middle one reads "Score the risk" in the Risk
    Scoring portal);
  - © line.
- **Beside it:** the form in one card on the light dot canvas.
- **Below `lg`:** only the card, with the brand mark above it.

Login now reads "Welcome back", has an arrow on Sign in, moves the "First time here?" note into an
inset panel inside the card, and puts "Trouble signing in?" under the card.

**Verified:** typecheck, lint, build, and screenshots at 1440px and 390px.

## Text fields restyled (2026-11-02, follow-up)

Reported: the text fields everywhere didn't look professional.

`components/fieldStyles.ts` is the one place all field styling lives. It's used by `TextField`,
`TextArea`, `Select`, `CopyableLinkField`, the dashboard search and the Risk Scoring question
search (the last two were hand-styled inputs and are now on the shared styling). Fields now have:
- 40px height (`FIELD_HEIGHT`, was 32px) and roomier padding;
- a soft light-grey border with a faint shadow, darkening on hover;
- on focus, an accent border and a soft 3px accent glow (replacing the heavy global focus ring
  on fields); on error, the same in red;
- medium-weight labels.

The Claims "Include this period" checkbox now matches the other checkboxes.

**Trade-off:** the resting border (`#cfd4dc`) is lighter than the reference's 3:1 control border.
The label, shadow and focus glow carry the affordance. Darken it if accessibility review asks for
3:1 at rest.

**Verified:** typecheck, lint, build, and screenshots (login with a focused field, New quote).

## Five-step workflow on the dashboard and login (2026-11-02, follow-up)

**Direction from the project owner:** treat this as a single-portal project. This branch
(`feature/risk-scoring-portal`) is the Risk Scoring portal and will be merged into `main` once
approved. The old portal on `main` is kept only as a backup for client testing; its fixes go on a
new branch from `develop`.

**Changes**
- **Dashboard:** "How it works" for internal users is now five steps, listed unconditionally:
  Upload → Risk scoring → Analyse → Review & approve → Publish. The grid is three columns at `lg`
  and five at `xl`. The Broker's own four-step list is unchanged, because risk scoring is
  internal-only (ADR-0009).
- **Login panel (`AuthLayout`):** the same five steps, each with its own hue icon.

**Still behind `IS_RISK_SCORING_PORTAL`:** the workspace Risk Scoring step, the `X-Risk-Scoring-
Enforced` header, and the dashboard's Risk column and stage. So with plain `npm run dev` the
workspace still shows four steps; `npm run dev:risk` shows the real five-step workflow. Removing
that gating changes behaviour (the VRI lock), so it's left for a separate, confirmed change.

**Verified:** typecheck, lint, build, and screenshots of the login and dashboard.

---

## 2026-11-02 — `npm run dev` now runs the Risk Scoring portal

This branch is the Risk Scoring portal only (the existing portal stays on `main`), so
`.env.development` now sets `VITE_RISK_SCORING_PORTAL=true`. `npm run dev:risk` and `.env.risk`
are gone. Local dev now matches the live Risk Scoring deploy; previously `npm run dev` ran the
existing portal, which has no Risk score column on the dashboard. That difference is why the
dashboard looked different locally and live.

## 2026-11-02 — Dashboard "Next action" always visible; Activity & messages moved to a slide-over

- **Dashboard table:** the Created column is gone; the created date and time now sit in the
  Submission cell's caption line. The Risk score column made the table overflow, which pushed
  "Next action" off-screen on the live Risk Scoring portal.
- **Workspace:** `CommunicationThread` is no longer a permanent 380px side rail. An "Activity &
  messages" button with the event count (`ActivityPanelButton`) sits at the top right of the
  header card and opens the thread in the right-hand `Inspector` sheet. The composer stays
  pinned to the sheet's bottom edge. `WorkspaceLayout`'s `rail` prop became `headerAction`, so
  every step now uses the full content width.

**Verified:** typecheck and lint. Not yet checked in a browser.

## 2026-11-02 — Dashboard "How it works" as a connected stepper; activity button tweaks

- **Dashboard:** the five separate "How it works" cards became one card with a connected stepper
  (`HowItWorks` in `DashboardPage.tsx`). Each step has a hue icon that matches the table's Stage
  column, a "Step N" caption, a title and a description, joined by a line. It runs across the card
  from `lg` and stacks vertically below that. The Broker's four steps get the same treatment. It
  is still help text only: no counts, nothing gated. The project owner picked this over a live
  per-stage count pipeline.
- **Activity & messages button:** its count is a solid blue pill, not red. The timeline has no
  unread state, so red wrongly read as "unread". A "Latest: <event> · <time>" line sits under the
  button.

**Verified:** typecheck and lint. Not yet checked in a browser.

## 2026-11-02 — White backgrounds everywhere; no more "VRI submission" placeholder

The client found text hard to read over the grey backgrounds.

- **Canvas removed:** `CanvasBackdrop` (`components/Canvas.tsx`) now renders nothing. The dot
  grid and soft glows behind the dashboard hero and the workspace header card are gone, so pages
  are plain white.
- **Grey panels made white:** every `bg-bg-elevated-2` panel (login and password-rules boxes,
  `FigureTile`, Risk Scoring summaries, Analyse options, others' messages in the activity thread,
  Markdown table headers) is now white with a `border-separator` edge.
- **Reports:** table headers and footers in the report documents (`StructuredSummarySections`,
  `ClientQuoteDocument`, `RiskScoringReportPage`, `.markdown-content th`) changed from
  `slate-100` to white, and header text from `slate-600` to `slate-800`. The report tables' zebra
  striping is gone too. This is a deliberate exception to CLAUDE.md's "keep the report palette
  separate", at the client's request.
- **"VRI submission":** new submissions no longer send a placeholder `notes` value (`notes` is
  optional in the spec). Old submissions still have "VRI submission" or "Demo submission" stored,
  so `userNotes` (`lib/utils.ts`) hides those two values. A submission with no insured name is now
  titled "Quote <first 8 characters of its id>" (`untitledQuoteName`), on the dashboard and in
  the workspace alike.

**Verified:** typecheck and lint. Not yet checked in a browser.

## 2026-11-02 — Risk Scoring portal no longer depends on an env variable

An underwriter couldn't see the Risk scoring step locally. The cause was not role-related: the dev
server had been started with `vite --mode risk`, and when `.env.risk` was deleted, Vite restarted
without `VITE_RISK_SCORING_PORTAL`. That ran the old portal. `IS_RISK_SCORING_PORTAL`
(`src/config/env.ts`) is now hard-coded `true` on this branch, and the variable is removed from
`.env.development` and `.env.example`. `npm run dev:risk` is back as an alias of `npm run dev`.
The deploy workflow's `risk-scoring-portal` input is now ignored on this branch.

**Verified:** typecheck and lint.

## 2026-11-02 — Copy changes, dashboard tiles, and a simpler workspace header

Project owner requests, on branch `roger-updates-02112026`:

- **Copy:** new login panel heading and steps (`AuthLayout.tsx`), "First time here?" now just
  "Ask your administrator to invite you to the team." (`LoginPage.tsx`), and the brand mark reads
  "Underwriting Platform". The dashboard intro text and "How it works" step 1 were reworded.
  Step 3 is now **"Run VRI Analysis"** everywhere it's named (stepper, Analyse step heading and
  button, Risk Scoring / decision copy, the "Your turn" line).
- **Dashboard filter tiles** (`HeadlineTile`, `Decision.tsx`): label and a tinted icon square on
  top, number below, no coloured top strip; the selected tile takes its colour's tint.
- **Risk score column:** shows "225 / 414 pts". The list item has no maximum, so the dashboard
  reads `rule_set.max_score` from the active question set once (`useRiskQuestionSet`, now with an
  `enabled` flag so Brokers never call it). A submission scored under an older rule set would show
  the current maximum; asking the backend to add `max_score` to `SubmissionListItem.risk_scoring`
  would fix that properly.
- **Workspace header, approved from a mock-up:** `WhereItStands` (`Turn.tsx`) is now one line
  (whose-turn pill, next action, optional button; on Risk Scoring that button is "Review answers",
  `ReviewAnswersButton`, which scrolls to the answers list) instead of four columns, and no longer takes a
  `status` prop, so `deriveStatusLabel`/`deriveFleetStatusLabel` are not rendered anywhere again.
  This also removes the contradictory "Ready for analysis" status shown during Risk Scoring. The
  stepper drops the repeated "Underwriting" caption (only Upload keeps "Broker or underwriting").
  The meta line holds Ref, Created and the product tag together, and the "Latest: …" caption under
  "Activity & messages" is gone.
- **Risk Scoring card:** a short "Internal" badge (full wording on hover), a one-line
  description, and Last run beside Score history / Download. Once a run exists, the processing
  method moves into a "Re-run…" dialog; the inline picker only shows before the first run.

**Verified:** typecheck and lint. Checked in the browser by the project owner via the mock-up only;
the built screens still need a look.

## 2026-11-03 — Risk Scoring page simplified to match Kev's Risk Scoring Report

Relentless said the page was too busy and sent their hand-built report for the S & R Pearson pack
(`SR Pearson - Risk Scoring Report.xlsx`). The backend now returns everything in it (demo guide
§6d, "2026-11-03 update"). This session built checklist item 14 against that. **Built ahead of the
layout session with Relentless**, so expect tweaks once it's agreed.

- **Spec/types:** copied the backend's updated `openapi-phase1.yaml` and regenerated types.
  `api/types.ts` now aliases `RiskScore`, `RiskSectionSummary` (no longer hand-written: the spec
  types it now), `RiskFlag`, `RiskEvidence`, `RiskDocumentRead`, `RiskClaimsSummary`/`Period` and
  `RiskOutstandingQuestion(s)` (now a named schema).
- **Page** (`RiskScoringStep.tsx`): one summary card (score now = `best_case_score`, worst case,
  both bands, settled or headroom, question counts, by-section table folded away), then "Top things
  to resolve" (`top_to_resolve`, Answer jumps to the question), then tabs on the new
  `components/Tabs.tsx` (Radix): Questions / Ask the broker / Flags / Claims (hidden when `null`) /
  Documents. Re-run and Score history share a "Re-run ▾" menu. A toast reports each save's effect
  on the score.
- **Removed:** the gauge, `RiskWorkflowTracker` (deleted), the sticky `LiveScoreBar`, the five
  filter tiles, the colour legend, the separate upload card (now in Documents) and the
  reviewed/to-review split.
- **Questions tab:** three sub-filters, in this order. **To review** = conflict, unplaceable,
  unclear or partly answered. **Answered** = has points, including AI answers nobody has confirmed
  yet (`suggested`) (the "not yet confirmed" mark was later removed, below). **Still to answer** = the rest.
  Every question is in exactly one. (First built with unconfirmed answers under To review; changed
  the same day once the backend team made the guide's layout section and acceptance check agree.
  Unplaceable stays under To review although the guide's rule doesn't name it: its value matches
  no scoring rule and has to be corrected.) Present this at the session as the recommendation.
  Confirm at the session. Rows are compact (code, question, answer, `short_source`, points, one
  of five status colours, plus a tick once reviewed) and expand to evidence, `rule_summary`, that
  question's flags and the actions.
- **"Top things to resolve" removed from the page (same day, project owner):** every item was
  already a question in the list below. The Questions tab now has coloured filter chips instead
  of the three-way switch (`QuestionFilterBar.tsx`, `QUESTION_FILTERS` in `riskScoringModel.ts`):
  **Show** = All / To review / Still to answer / Answered; **Focus on** = High / Medium / Low
  priority (the highest priority among a question's own flags), Conflicts, Check value, Unclear,
  Partly answered. One chip is active at a time, focus chips with nothing in
  them are hidden, and each uses the same colour as the chip it filters for. Flags not tied to a
  question get a "See Flags" pointer under a priority filter. (The printed report kept its Top
  things to resolve section at first; folded into Flags later the same day, below.)
- **Confirm removed (same day, project owner):** rows offer only Edit (Resolve for Unclear /
  Partly answered), Reject, or Enter answer. The "not yet confirmed" mark and Focus chip went with
  it. Confirm never changed the score. Its only effect was stopping a re-run from updating an AI
  answer; edited and entered answers keep that protection. The API's `confirm` action is now
  unused. The guide's §6d still mentions Confirm and "not yet confirmed": raise at the session.
- **PDF: "Top things to resolve" folded into Flags (same day, project owner):** it was only the
  most urgent of the same flags, so they printed twice. Flags now sits second, straight after
  Summary, grouped High → Medium → Low. New order: Summary, Flags, Questions, Ask the broker,
  Claims, Sources & method, Approval & decision. `top_to_resolve` is no longer used anywhere.
- **PDF: each question prints once (same day, project owner, to keep the PDF short):**
  - Questions lists only questions with an answer, grouped under section headings (the Section
    column went), with Pts / max in one column and "still to score" moved into Notes.
  - Open questions (anything in `ask_the_broker` — not answered, unclear, partly answered) appear
    only under Ask the broker, which gained a "Found so far" column so an Unclear / Partly
    answered question's current answer isn't lost.
  - Not-applicable questions are one line of codes.
  - Notes leave out "Documents disagree" / the scheme query when Flags already has a flag of that
    kind for the question.
  Not yet printed from a browser, so the page saving is unmeasured.
- **Not applicable now says why (same day):** the backend added `RiskAnswer.not_applicable_because`
  (`[{question_code, wording, answer}]`, backend commit `3f9ab33`; spec copied over, types
  regenerated). An opened Not applicable row shows "Not applicable because **Q73** is *No hazardous
  goods carried*, so it scores 0", with Q73 as a link that opens that question; several reasons
  are joined with "and" (Q42). Still no answer box, by design. The PDF's not-applicable line
  groups codes by reason ("Q74, Q75 — because Q73 is …"). `notApplicableReasons` falls back to a
  generic sentence on a backend without the field: **not on dev yet** when this was written.
- **Ask the broker:** `outstanding-questions` is now a query (`useOutstandingRiskQuestions`),
  loaded when the tab opens and invalidated by every write. Copy and Send to broker moved here.
- **Print page** (`RiskScoringReportPage.tsx`) rebuilt in Kev's order: Summary, Top things to
  resolve, Questions (one table, all columns), Ask the broker, Flags, Claims, Sources & method
  (+ fixed method note), Approval & decision. Built only from the `report-downloads` snapshot;
  page breaks before each long section.
- Typecheck, lint and build pass. **Not run against a backend yet.** The backend change (backend
  commit `b4c3999`) is now deployed to dev: the live `/openapi.json` has `top_to_resolve` and
  `best_case_score`. Next: run the page against dev, re-run the S & R pack and compare with Kev's
  27 / 216 / 123, the document short codes, the AI observations and the claims figures
  (65.5 vehicle years, £107,695.86, 84.27%).

## 2026-11-03 — Dashboard: removed "Needs your attention"

Project owner request: the section repeated what the filter tiles below it already show. Removed it
from `DashboardPage.tsx`, along with the "Your turn" list filter it was the only way into. The hero
subtitle still says how many submissions need you. **Verified:** typecheck and lint.

## 2026-11-04 — "Top things to resolve" back as a collapsed section; Documents tab renamed

Project owner request. `RiskScoringStep.tsx`:
- **Top things to resolve** is back, between the summary card and the tabs, as a `Disclosure`
  that starts **collapsed**, so it takes one row until opened. The header shows a count. It
  lists `top_to_resolve[]` with the Flags tab's `FlagList` rows. Answer jumps to the question;
  Evidence expands an AI observation. It is hidden when `top_to_resolve` is empty. The PDF is
  unchanged: these items still print under Flags.
- The **Documents** tab is now **Sources & method**, the same name as the PDF section. Only the
  label changed; the tab's internal value is still `documents`.

**Verified:** typecheck and lint. Not yet viewed in a browser.

## 2026-11-04 — Flags answer in place instead of jumping to Questions

Project owner request: "Answer" on a flag switched to the Questions tab and scrolled away, so the
underwriter lost their place in the Flags list. Now (`RiskFlags.tsx`, `RiskScoringStep.tsx`):
- **Answer** on a flag (Flags tab and Top things to resolve) opens the question's answer box
  **inline under that flag**: the question wording, its current answer and status, and the same
  `RiskAnswerEditor` the Questions tab uses. Saving goes through the same `handleSave`, so the
  approved-score warning and the "score now …" toast still apply; the box closes on success.
- Only the clicked row opens (`flagEditKey`, keyed per row, not per question), since several flags
  and the Top things list can point at the same question.
- A not-applicable question shows no answer box (an answer there would be ignored), and the box is
  read-only while scoring runs. A **See in Questions** link inside the box keeps the old jump for
  the full evidence and scoring guide.

**Verified:** typecheck and lint. Not yet viewed in a browser.

## 2026-11-04 — UI refresh from the project owner's mock-ups

Built from the project owner's HTML mock-ups, adapted to the design system (`CLAUDE.md` §6). Where
the mock-ups broke a `CLAUDE.md` rule (grey panels, `max-w-*` page caps, the word "Company",
step captions with no API behind them), the rule won.

- **Shell:** brand is "Rrelentless" / "Underwriting Platform" (double R intended) on a burgundy
  logo tile (`logo` tokens); bell moved into the sidebar; no top toolbar from `lg`; user card with
  Log out at the foot. Nav in two groups, "Operations & Underwriting" and "People & Access".
  Risk Scoring Workspace and Fleet Rating Engine are listed greyed out (no pages yet).
- **Submissions page** (`/submissions`): the dashboard's filter tiles and table, now one shared
  `SubmissionsBrowser`. No "Your turn" pill in the table's Next action column (phone list keeps it).
- **New submission:** `/submissions/new-fleet` renamed `/submissions/new-submission` (old path
  redirects); "Select broker" and a new "Business information" section with icon-tile headings.
- **Workspace:** title on the page, "Where it stands" as its own banner, stepper in its own card;
  back link below `lg` only.
- **Risk Scoring:** white summary card with a ring gauge, total, band pill and thresholds panel;
  one Questions table with section rows, section list from `xl`; "How it scores" chips coloured by
  points; Ask the broker "Download PDF" of Not answered questions only.
- **Verified:** typecheck and lint. Viewed in the browser by the project owner while building; not
  run through the whole workflow end to end yet.

## 2026-11-04 — Dashboard turned into figures and charts

The dashboard repeated the `/submissions` table, so it now shows figures and charts instead, built
from the project owner's two mock-ups. Everything is counted in the browser from `GET /submissions`
(`features/dashboard/analytics/`). Nothing is made up; widgets the API can't support yet are left
out, not faked.

- `useAllSubmissions` pages through the whole list (safety stop at 2,000, with a warning if hit);
  `dashboardMetrics.ts` does the counting; `charts.tsx` draws plain-SVG charts on the tokens (no
  chart library added); `DashboardAnalytics.tsx` lays it out. A period picker (30 / 90 days /
  12 months) filters by `created_at`, compared against the previous period of equal length.
- Revised the same day from the project owner's second mock-up; greeting is "Good morning/
  afternoon/evening". The line chart uses the logo burgundy (`--logo`). "How it works" (the five
  steps) moved to the New Submission page, under the title (`fleet-submission/HowItWorks.tsx`).
- **Tiles (all roles):** Total submissions, In progress, Awaiting documents, Published, Declined,
  each with an icon and, where comparable, the change against the previous period. Published and
  Declined count *of those received in the period* (no publish/decline date in the API yet).
- **Cards:** Submission volume (line with points), Workflow distribution (stage counts and shares,
  named as the five steps), Risk profile (average score, referral rate, band bars), Broker
  performance, Underwriting decisions (published / approved / pending / declined), Risk score
  distribution, Recent activity. Risk cards only for internal roles in the Risk Scoring portal.
  Brokers get the tiles, volume, workflow (Upload / With underwriting / Published / Declined),
  decisions and recent activity.
- Risk profile and Underwriting decisions are donuts (project owner's request): total in the
  middle, a legend with each part's count and share. Workflow distribution stays as bars (seven
  parts). Chart cards have plain titles, no icon circles; no glyphs on legend rows. Chart colours
  are tokens (`--chart-brand/-amber/-crimson/-empty`, with `--spot-teal`/`--spot-coral`), checked
  with the dataviz palette validator. Risk bands: teal → amber → crimson; decisions: published
  burgundy, approved teal, awaiting grey, declined coral.
- Workflow distribution bars are coloured by stage, following the status pills' hues (Upload amber,
  Risk scoring indigo, Generate VRI orchid, Review blue, Ready to publish teal, Published burgundy,
  Declined coral; `WORKFLOW_COLOURS`). Donut legends sit under the donut, with the score range
  separated from the band name.
- `reportPathFor` moved from `SubmissionRow.tsx` to `submissionRowModel.ts` (shared).

**Needs the backend (asked for, not built):**
1. `published_at` (and a declined/decided date) on `SubmissionListItem` — for "VRIs published"
   over time, published/declined *within* a period, and "Average time to VRI".
2. A defined response for `GET /dashboard/statistics` (server-side counts by stage, band, decision
   and broker, plus weekly series, filtered by date) so figures don't depend on loading every row.
3. A role-scoped recent-activity feed (`GET /audit-log` 403s for Underwriter; `last_activity` is one
   possibly stale event per submission).
4. `broker_contact` (id, name) on `SubmissionListItem`, so the brokers table includes Broker
   Directory contacts, not only login brokers.

**Verified:** typecheck, lint and build. Not yet viewed in a browser against real data.

## Submissions table fits without sideways scrolling (2026-11-05)

On the deployed portal (about 1,400px wide, so the `xl` columns showed) the submissions table
scrolled sideways and the Submission column squeezed to one word per line. The long risk-band
pill ("Refer to Zurich underwriting for approval") was the main cause, as it couldn't wrap.
Changes, all in `SubmissionRow.tsx`/`SubmissionsBrowser.tsx`:
- Submission cell: minimum width, details on two fixed lines (badge and file count, then the
  created date), and the broker name shown here below `xl`.
- Risk band pill wraps within 13rem instead of stretching the table.
- Stage column shows from `2xl` only (it repeats the status); Broker column from `xl`, and wraps.
- Next action never wraps.
The table's `overflow-x-auto` stays as a fallback only. Not yet checked in a browser against the
live data.

## PDF file names for the Risk Scoring and broker reports (2026-11-05)

Browsers name a "Save as PDF" file after `document.title`, so both print pages now set it while
mounted (`hooks/usePrintFileName.ts`, restored on leaving the page):
- Risk Scoring Report: `Risk Scoring Report - <insured> - REL-RSK-xxxxxxxx v<n> - [DRAFT -] YYYY-MM-DD`
  (the date is the logged download time).
- Broker questions: `Questions for the broker - <insured> - YYYY-MM-DD`.
Characters a file name can't hold (`\ / : * ? " < > |`) are removed. Chrome, Edge and Safari use
the title; checked by typecheck/lint only, not yet in a browser.

## Risk Scoring Workspace page (2026-11-05)

The sidebar's "Risk Scoring Workspace" is now a page (`/risk-scoring`,
`features/dashboard/RiskScoringWorkspacePage.tsx`), no longer greyed out. It reuses the
Submissions table (`SubmissionsBrowser`, new optional `include`/`showTiles`/`title`/empty-state
props), narrowed to submissions at the Risk scoring stage. `isAtRiskScoringStage` in
`submissionRowModel.ts` is the one rule for this and for the Stage column: no report yet, and the
backend's risk `display_status` ("Risk Scoring", "Risk Score Approved", "Not Proceeding", "With
Underwriting"). The Submissions page is unchanged and still lists every submission. Rows leave the
workspace by themselves once the stage moves on. Internal roles only (route guard and sidebar).
Not yet checked in a browser.

## Sidebar keeps the list you came from selected (2026-11-05)

Inside a submission the sidebar always lit "Dashboard" (its `match: ["/submissions/"]`, from the
2026-11-04 mock-up when Dashboard was the only list). Now `lib/lastSubmissionList.ts` remembers
the last list opened (Dashboard, Submissions or Risk Scoring Workspace) in `sessionStorage`. Inside
`/submissions/<id>…` the sidebar lights that item, and the workspace's below-`lg` back link
(`WorkspaceLayout`, which now works it out itself instead of taking `onBack`) returns there with
its name. Dashboard is the fallback: no stored value, blocked storage, or a Broker whose stored
list is Risk Scoring Workspace (internal only). Not yet checked in a browser.

## Risk Scoring: no score shown before the first result (2026-11-05)

While a run is processing (or after it failed), the assessment's `score` counts every unanswered
question at its maximum, so a first run showed "414 / 414, Refer to Zurich" with the thresholds and
tabs before anything had been read. `RiskScoringStep.tsx` now shows a "Your risk score will appear
here" placeholder instead of the summary, Top things to resolve, the tabs and the decision panel
until a run has read at least one document (`assessment.documents.length > 0`, the Sources &
method list). First built on `score.questions_answered > 0`, which failed the same day: manual
answers and not-applicable questions count as answered before anything is read, so a first run
still showed 414 / 414. A re-run keeps its earlier
answers, so it still shows the last result, faded, with "Showing the last result. It updates when
this run finishes." A scored assessment with no answers at all still shows normally (that score is
real). Not yet checked in a browser against a real run.

## Sign-in page logo matches the sidebar (2026-11-05)

`AuthLayout`'s own blue tile ("Relentless", a shield or truck icon depending on portal) is
replaced by the sidebar's brand: the burgundy shield-check tile with "Rrelentless" over
"Underwriting Platform". Both now render `components/layout/BrandLogo.tsx` (`onNavy` for white
text on the navy panel, `compact` for the small toolbar version). Covers the sign-in and
accept-invitation pages. The panel's "© Relentless" copyright line was left as it is.

## Privacy placeholders shown as "[hidden for privacy]" in Risk Scoring (2026-11-05)

The backend's privacy filter replaces details with tokens like `[REDACTED-BANK_ACCOUNT_NUMBER]`
before the documents are read. It labelled a company registration number (Q6, "CMW091234") as a
bank account number, which read as alarming on screen. The frontend now shows any `REDACTED-*`
token as "[hidden for privacy]" (`hideRedactionTokens` in `riskScoringModel.ts`): evidence quotes
and "Reads as" values, answers, flag details, and the Risk Scoring Report PDF. Display only.

**Backend asks (not fixable here):**
- The filter shouldn't redact company registration numbers (or should restore them after
  reading): the real value is lost from the evidence.
- That loss caused a false Q6 "Conflict" (the manual answer vs the redacted value). Conflict
  detection should ignore redacted values.
- The same token appears in VRI report content (`structured_summary`, fact-finder notes, Markdown
  sections). Left as it is on that side: those sections are editable text, so masking only on
  display would differ from what the editor shows.

## New Submission broker picker shows the broker's company (2026-11-05)

- The "Broker" dropdown on New Submission now reads "Name — Company" (`Broker.company_name`),
  falling back to the name alone when no company is set. `BrokerOption` gained `companyName`
  (`CompanyDetailsStep.tsx`), filled from `useCompanyBrokers`' rows in `NewFleetSubmissionPage.tsx`.
  Display only; the submitted `broker_id`/`broker_contact_id` is unchanged.

## Untitled submissions read "Submission <id>", not "Quote <id>" (2026-11-05)

- A submission with no `insured_company_name` (details step skipped, not yet backfilled from the
  analysis) is titled "Submission" + the first 8 characters of its id, on the lists and the
  workspace. `untitledQuoteName` renamed `untitledSubmissionName` (`lib/utils.ts`). When the
  company name exists it is still the title.

## Staying logged in: refresh tokens (2026-11-06)

Fixes "Your session has expired. Please log in again." appearing an hour into work. Built against
the backend's new `refresh_token` / `POST /auth/refresh` (demo guide §4 "Staying logged in").

- `api/client.ts`: holds both tokens. `refreshSession()` calls `/auth/refresh` with one shared
  in-flight promise. `apiFetch` refreshes once on a 401 and retries the request; it only ends the
  session if the refresh is rejected. A network failure during refresh is not treated as expiry.
- `AuthContext.tsx`: stores `refreshToken` in the `sessionStorage` session, refreshes ~5 minutes
  before expiry (retrying every 30s on network errors), and restores sessions whose access token
  already expired if a refresh token is held. Logout sends the refresh token so it's revoked.
- Kept `sessionStorage`. The guide suggests `localStorage` to survive a browser restart; CLAUDE.md
  §4 says not to make that change without the project owner's say-so.
- **Not yet verified end-to-end:** on 2026-11-06 the deployed dev backend still returned 404 for
  `POST /api/v1/auth/refresh`. Until it's deployed, login returns no `refresh_token` and the app
  behaves as before (session ends at expiry). Once deployed, check: login → wait or shorten the
  timer → request succeeds after refresh; logout → refresh with the old token gets a 401.

## Risk Scoring Workspace: its own three-step stepper (2026-11-06)

- A fleet submission opened from the Risk Scoring Workspace now shows Upload documents → Risk
  Scoring → **Risk score approved**, without Run VRI Analysis / Review & approve / Publish. The
  last step is a done marker: it (and Risk Scoring) turns green when the assessment's status is
  `approved`, and "Where it stands" then reads "Nothing — the risk score is approved".
- Decided with the project owner: the choice follows where the submission was opened from
  (`lastSubmissionList`), so the same submission opened from Dashboard/Submissions keeps the full
  VRI flow. Generate VRI switches to the full flow on the spot (so its analysis run has a step to
  show) and remembers Submissions as the origin list, since the submission leaves the risk list.
- Not yet checked in a browser against real data.

## "Processing method" picker hidden (2026-11-06)

- Project owner: only Standard processing is used for now. `SHOW_PROCESSING_METHOD_PICKER`
  (`processingProviders.ts`, `false`) hides the picker on Run VRI Analysis (`AnalyzeStep.tsx`) and
  on Risk Scoring's first run and Re-run dialog (`RiskScoringStep.tsx`). Runs use the existing
  default, "bedrock". Generate VRI's explanation no longer names a processing method.
- Left as they are: the report header's "Standard processing" pill (says which method was used)
  and the Super Admin's In-house processing on/off toggle.

## Risk Scoring Workspace: "New Submission" button (2026-11-06)

- Same button as on Submissions, opening the same New Submission page with `fromRiskScoring` in
  navigation state. The new submission then opens in the Risk Scoring workflow stepper, and Back
  on the New Submission page returns to the Risk Scoring Workspace.
- New Submission started from the sidebar, Dashboard or Submissions now clears a remembered
  "Risk Scoring Workspace" origin, so those submissions show the full VRI workflow.
- Assumes every new fleet submission in this portal is `risk_scoring_required` (the backend
  decides this). Not yet checked in a browser.

## Comparison Workspace: Fact Finder comparison built (2026-11-06)

- New sidebar item **Comparison Workspace** (`/comparison-workspace`; first built as "Comparison
  Engine", renamed the same day at the project owner's request), under Operations & Underwriting
  after Risk Scoring Workspace, Company Admin and Underwriter only. Built against demo guide §6e and
  the spec's `/fact-finder-comparisons` endpoints (`api/endpoints/factFinderComparisons.ts`,
  `features/comparison-workspace/`).
- Screens: list (newest first, Open/Delete; Delete disabled while comparing), New comparison
  (broker from `GET /brokers`, business name/reference, notes, optional supporting documents), and
  one comparison page with a display-only stepper: upload/replace the Fact Finder, Compare /
  Re-run (polled every 3s while `processing`, `last_error` shown on failure, 409 just resumes
  polling), then the report.
- Report: chips from `summary.rows` filter in the browser; Ours/Theirs summary lines; rows grouped
  by our section with new questions last under "New in uploaded Fact Finder"; difference tags and
  note; "Check" badge for `low_confidence`; collapsed list of `unverified_questions`. No
  de-duplication. The optional word-level diff highlighting wasn't built (it would add the `diff`
  package).
- `broker_contact_id` is always the Broker Directory id (`BrokerRow.id`), even for a
  login-capable broker, unlike a submission's `broker_id`.
- `.doc`/`.xls` aren't offered in the file picker, but a dropped one goes to the backend and its
  re-save message is shown as-is.
- Super Admin isn't offered the screen: the API allows it with `?company_id=`, but the app has no
  company picker for Super Admin.
- **Docs sync regression fixed:** the uncommitted copy of `openapi-phase1.yaml` and the demo guide
  brought in with §6e had also dropped the refresh-token material (`/auth/refresh`,
  `refresh_token`, `LogoutEventRequest`, guide §4 "Staying logged in"). It looked like a stale
  backend copy. Only those removals were reverted; the §6e additions were kept. Worth checking that
  the backend repo's own copy still has them.
- Typecheck, lint and build pass. **Not yet run against the backend**, which per §6e isn't deployed
  yet.
- Confirmed on dev the same day: `GET /fact-finder-comparisons` returns 404, like a made-up route
  (`/brokers` gives 401 without a login), and the deployed `openapi.json` has no fact-finder paths.
  So ADR-0010 isn't deployed yet. The list page now says so in plain words instead of "Not Found".
- **One upload only (same day, project owner):** having to upload on New comparison and again on
  the comparison page was confusing. New comparison now takes the Fact Finder itself (required),
  and its **Compare** button creates the comparison, uploads the file and starts the run in one go.
  The comparison page shows the file with **Replace file**, a three-step stepper (Details & Fact
  Finder → Compare → Comparison report), and a dropzone only if the first upload failed (with the
  backend's message, e.g. the `.doc`/`.xls` re-save one). §6e's optional supporting documents
  (`role: context`) were removed from the UI, since the comparison never reads them. The endpoint
  wrapper still accepts `context` if they're wanted back.
- **Business name optional (same day, project owner).** The API still requires
  `insured_company_name`, so a blank name sends the Fact Finder's file name without its extension
  instead. Business reference was already optional.

## 2026-11-06 — Risk Scoring approval and decision wording; "Do not proceed" is now "End here"

Project owner's wording, on branch `roger-UI-Updates-06112026`:
- **Approve risk score?** box: "N questions are still unanswered and M are unclear or partly
  answered. Approve anyway?" and "This locks the score at N points." Removed "they're scored at
  their maximum points", "(worst case)" and the sentence about choosing Generate VRI or Do not
  proceed.
- **Decision panel** (`DecisionPanel.tsx`): "Generate VRI moves this submission on to the VRI (Very
  Rough Indication) stage. End here keeps the submission in the risk scoring workspace." then
  "Generate VRI analysis produces the VRI report." The "What Generate VRI & run analysis does" box
  is gone. The button is always plain **Generate VRI** (the per-path labels and
  `RiskScoringStep`'s `generateAction` are removed). What it does is unchanged
  (`handleGenerateVri`).
- **"Do not proceed" → "End here"** in the button, the pop-up (`DoNotProceedModal.tsx` renamed
  `EndHereModal.tsx`), the panel afterwards ("Ended here") and the printed Risk Scoring report. The
  API value is still `do_not_proceed`. The dashboard's "Not Proceeding" status label comes from
  the backend's `display_status` and is unchanged.
- **No reason asked**: the End here pop-up is a plain confirmation (no reason box) and sends
  `{ decision: "do_not_proceed" }` only. This needs the backend change on
  `feat/end-here-optional-reason` (backend repo), which removes the "A reason is required to choose
  'Do not proceed'" 400. Until that's deployed, the deployed API rejects End here with that
  message. The API still accepts an optional `reason`, and older decisions keep and show theirs.
  The spec (`openapi-phase1.yaml`) and generated types are updated.

## 2026-11-06 — Ask the broker: download as PDF or Word

The Ask the broker tab's "Download PDF" button is now a **Download ▾** menu: **PDF** (the existing
print page, unchanged) or **Word document (.docx)**, so the underwriter can send the broker an
editable file to type the answers into (project owner).
- `risk-scoring/brokerQuestionsDocx.ts` builds it in the browser with `docx` (new dependency,
  pinned `9.5.1`, imported on demand, so a separate ~349 kB chunk that's only loaded when used).
  Layout: "Information request", insured name, the request text, Broker / Received / Date of
  request, then one table per section (Ref · Question · Answer), with an empty Answer cell for the
  broker. No points or internal notes.
- Same questions as the PDF: `brokerQuestionSections` (`riskScoringModel.ts`) now holds the
  Not-answered-only filter, used by both `BrokerQuestionsPage` and the Word builder.
- A Word build failure shows inline above the question list.
- Checked by building the real function with esbuild, running it on sample questions and reading
  the `.docx` back with `python-docx`. Unclear and Partly answered questions were left out, and
  empty sections dropped. `typecheck`, `lint` and a production build pass.

## 2026-11-09 — "Comparison Workspace" renamed "Fact Finder Checker"

Project owner's request. The sidebar item, page title and back links now say **Fact Finder
Checker**, and the address is `/fact-finder-checker` (`FACT_FINDER_CHECKER_PATH` in
`comparisonModel.ts`, the one place it's defined). The old `/comparison-workspace` addresses,
including `/new` and a comparison's id, redirect there (`routes/LegacyComparisonRedirect.tsx`), so
saved links keep working. Under the title, one short line ("Check a broker's fact finder against
the Rrelentless fact finder question set.") and then "Each question is marked" with the report's own four
pills (Matched, Different, New, Missing), instead of one long wrapping sentence. Code names (`features/comparison-workspace/`,
`factFinderComparisons.ts`, the API) are unchanged. The empty list now reads "No fact finders
checked yet". New comparison (`NewComparisonPage.tsx`) lost its Business information (name,
reference) and Notes fields: just the broker and the Fact Finder now, and the comparison is always
named after the file (the API still requires `insured_company_name`). Older comparisons that have a
reference still show it. Favicon: `public/favicon.svg` (new `public/` folder, copied to `dist/` by
Vite) is the Rrelentless logo, the burgundy tile and shield-check from `BrandLogo.tsx`, linked from
`index.html`; there was none before. Change it with the logo if the brand changes. Risk Scoring
Workspace's header button now reads "New Risk Score" (was "New Submission"; same page and
`fromRiskScoring` flag), part of making that workspace stand alone from VRI.
Its description now reads "Score each haulage fleet risk against the Rrelentless question set, then
approve the score.", the table is headed "Risk scores", and the empty state is risk-only. "New
Risk Score" now opens the workspace's own page, `/risk-scoring/new` (`NewFleetSubmissionPage`
with `riskScoring`, replacing the `fromRiskScoring` state flag): titled "New risk score", "How it
works" shows only Upload documents → Risk scoring → Risk score approved (`HowItWorks`'s
`riskScoring`), and manual entry is hidden since risk scoring reads the documents. The sidebar's
Risk Scoring Workspace item is no longer `exact`, so it stays lit there.
Sidebar reordered (project owner): Dashboard, Risk Scoring Workspace, Fact Finder Checker,
Submissions, Fleet Rating Engine; People & Access unchanged. New Submission removed from the
sidebar (the Dashboard's button still starts one; Dashboard stays lit there). **Fact Finder Checker
switched off for the live push**: `FACT_FINDER_CHECKER_ENABLED = false` (`comparisonModel.ts`) greys
the sidebar item out and redirects its addresses to the dashboard. Set it to `true` to turn it on. The Generate
VRI hand-off after approval stays (project owner). `typecheck`,
`lint` and `build` pass.

### 2026-11-09 — Risk Scoring Questions tab: filters reset the section

Choosing a filter chip (Still to answer, To review, Answered, All) now clears the section picked
on the left (`RiskScoringStep.tsx`), so the list shows every match. A section left selected used to
hide them all: "To review 4" opened onto an empty "No to review questions in Claims experience."
The empty message is now plain per filter, e.g. "No questions to review".

### 2026-11-09 — Q10 contact details: name and email as two boxes

Resolve/Edit on Q10 ("Contact details (name and email address)") now shows Contact name and
Email address (optional) (`RiskAnswerEditor.tsx`), so a name can be accepted without an email.
Saved as the one text answer the API holds: "Name — email", or "Name (no email given)"; saving
marks it Answered like any edit. Frontend only; Q10 stays one question (project owner chose this
over splitting it into two questions, which would need a backend migration).

### 2026-11-09 — Insured name from risk scoring instead of "Submission 95ee71f7"

A submission with no insured name entered ("Who it's for" skipped) showed "Submission <id>" in
every list and on its page, even after risk scoring had read the company's name. Backend branch
`fix/unreadable-answers-to-review`: `backfill_insured_details` (risk_scoring/services.py) fills a
blank `insured_company_name` from Q1 (trading name) and a blank `insured_company_number` from Q6
(company registration number), after each scoring run and each underwriter answer edit; it never
overwrites an entered value. Migration `e3b9d5a1c6f2` does the same once for submissions already
scored. The frontend already shows name + "Ref" everywhere and falls back to "Submission <id>"
only when no name is known; `useRiskAssessment` now refreshes the submission and lists when a run
finishes so the new name appears straight away.
Same day, follow-up: a submission's title is now the insured name **plus the start of its id**,
e.g. "Drury's Transport Limited 95ee71f7" (`submissionName` in `lib/utils.ts`), since one company
can have several submissions: list rows (`displayNameOf`), the submission page title and the
browser tab. "Submission 95ee71f7" stays the fallback when no name is known. The lists' search
matches the id part too. The printed reports keep the plain company name.

### 2026-11-12 — Cover Compass Go: Risk Scoring against the broker's own templates

Project owner: Risk Scoring should start from a client dropdown, then score the fact finder the
client filled in against the broker's own fact finder templates, each answer scoring points. Brokers
will send templates with expected answers and points; until then this is a mock-up with made-up
points, and **no Relentless data or scoring may be visible at all**.

- `/risk-scoring`: client dropdown at the top (`?client=` keeps the choice). Then (1) the client's
  completed fact finder (upload it, or pick one from Fact Finder Autofill) and (2) the template to
  score against; Score this fact finder. The list of risk scores sits underneath (that client's, or
  every client's). `/risk-scoring/new` redirects here.
- `/risk-scoring/:id`: total points, band and its action, counts (as expected / scores points / not
  answered / not scored), the band scale and points by section; then every question with the
  client's answer (the broker can fill in or change it, and it rescores straight away), the expected
  answer, how it scores (the matched rule highlighted) and the points. Approve / Reopen, Rescore with
  the template's latest points, Delete. An uploaded fact finder is "read" for 5 seconds first.
- Settings: each template has a **Scoring** page (`/settings/templates/:id/scoring`): score bands
  (name, top score, colour, what to do), and per question a Scored switch, the expected answer, and
  points per Yes/No, per range (number, money, years since a date) or per keyword, plus "Anything
  else" and "Not answered".
- Engine `lib/templateScoring.ts`; example points and bands `mock/scoring.ts`; records and seeds
  `mock/riskScores.ts` (five clients, two approved); mock routes `/risk-scores…` and
  `PUT /fact-finder-templates/:id/scoring`. Demo DB schema 9 (old browsers reseed).
- **Deleted**: the haulage scoring engine (`mock/riskEngine.ts`), its question set
  (`mock/data/questionSet.json`), demo answers, the submission workspace and risk scoring
  components, the risk report and broker-questions pages, the submission/document/risk endpoints and
  the old New Risk Score page. The dashboard's "Latest risk scores" and the Submissions & Quotes
  search now read the new risk scores.
- Checked: typecheck, lint and build pass; `dist/` has no Relentless, BHJ, VRI or haulage question
  set wording (only Cover Compass's own insurer list, e.g. CFC Underwriting, which is allowed).
  The seeded scores were run directly (0 to 310 points across the three bands); not yet clicked
  through in a browser.
- Next: replace `mock/scoring.ts` with the brokers' real expected answers and points when they send
  them; a downloadable risk score report if wanted.

## 2026-11-12 — Cover Compass Go deployed to its own S3 + CloudFront

The site is live at **https://d34i8amlwi50x0.cloudfront.net**. It runs in AWS account 307857335317
(CLI profile `covercompass-sandbox`). The resources are listed in CLAUDE.md §11, along with the
redeploy commands:
- private bucket `covercompass-go-frontend-307857335317`
- OAC `covercompass-go-frontend-oac`
- function `covercompass-go-spa-rewrite`
- distribution `E18OZPESC7ZG2Z`

- **No code changes were needed for the mock API.** `USE_MOCK_API` keeps every request in the
  browser, uploads stay on `mock://`, and HTTPS gives the sign-in check the Web Crypto it needs.
  Each visitor's data lives in their own browser's `localStorage`.
- **The sign-in password was changed the same day.** It's a new shared password, and only its
  hash is in `mock/accounts.ts`. The deployed build uses it. Share the password itself privately,
  never in the repo.
- **The `dist/` check before upload was clean.** There was no Relentless, BHJ or VRI wording.
  "Underwrit" appeared only in code names and the allowed Cover Compass insurer names. "Haulage"
  appeared only in the reworded Risk Scoring question set and the fictional demo companies.
- **Not done:**
  - ~~The GitHub deploy workflows still target the old account.~~ Done the same day:
    - `deploy.yml` now deploys on every push to `Dev`, through OIDC role
      `covercompass-go-frontend-github-deploy` in 307857335317.
    - `ci.yml` checks PRs into `Dev` and `main`.
    - The haulage workflows are deleted.
    - It reads four repo settings: AWS_REGION, AWS_ROLE_ARN, S3_BUCKET_NAME and
      CLOUDFRONT_DISTRIBUTION_ID (CLAUDE.md §11).
  - There's no custom domain.

## 2026-11-13 — Insurer Matching, Attack Intelligence, Market Intelligence and Team switched on

The five greyed-out sidebar items now have screens, rebuilt from the original Cover Compass
(cover-compass25) on the mock API and styled like the rest of Cover Compass Go (CLAUDE.md §0):
- **Insurer Matching** (`/insurer-matching`): choose a client and score them against every appetite
  guide (sector, cover, premium, claims record, regions, exclusions, specialty), with a working
  shortlist. The Appetite guides tab lists, filters, adds (reads for 5 seconds) and removes guides.
  Five Farm Combined guides are seeded (NFU Mutual, Intact, Victor, AGRi, Progeny).
- **Attack Intelligence** (`/attack-intelligence`, `/new`, `/:id`): upload a prospect's current policy
  and get weak points with quoted evidence, editable talking points, market benchmarks, a client
  summary, an approach and the insurers to approach. One farm analysis is seeded.
- **Market Intelligence** (`/market-intelligence`): filters, Overview, By class, Top performers and
  Appetite insights (empty in the original; here it's built from the appetite guides).
- **Manage Brokers** (`/brokers`) and **Teams & Permissions** (`/teams`): members, roles, activate and
  deactivate (not yourself, and never the last admin), invites with resend, withdraw and a demo
  Accept, teams, and a role permission table.
- **Fixed from the original:** the matching display bugs ("6800%" win rate, zero counts in toasts);
  placeholder buttons now work or are left out; market data is labelled as demo data.
- **Demo database schema is now 9**, so existing browsers reseed (their demo data resets).
- **Checked:** type-check, lint and build pass; the `dist/` wording check is clean. A Chrome run
  through every new flow passed with no console errors and no sideways scroll at phone width.
- **For a real backend:** appetite guide reading, the matching engine, attack analysis and market
  figures (from real placement outcomes) all need server equivalents. Roles need enforcing once
  sign-in is real.

## 2026-11-13 — Client details open as a page, not a popup

Project owner request: the eye button's popup was too cramped for a client's ~30 details and the
edit form. It now opens `/clients/:clientId` (`features/clients/ClientDetailPage.tsx`), and
`ClientDetailsModal.tsx` is deleted.
- Same four sections plus Notes, as full-width cards (two columns from `lg`), with a back link to
  Client Management. **Edit details** and **Delete** sit in the page header.
- Edit mode is `?edit=1`, so the browser's Back and Cancel both return to the details. It uses the
  same `ClientFormFields` as before. Delete asks first, then goes back to the list.
- An unknown or deleted client id shows "This client could not be found" with the back link.
- **Verified:** typecheck and lint; the dev server compiles the page. Not yet viewed in a browser.

## 2026-11-17 — Placement desk: the underwriter workspace, brought over from the haulage portal

Project owner: the platform is insurer agnostic, an e-trade placement partner for independent
brokers. Brokers send risks in; a desk of underwriters (here: the **placement desk**, neutral
wording) risk scores them, sends back a VRI, and later approaches insurers. First step: bring the
haulage portal's underwriter workspace (`haulage-motor-fleet-frontend`, branch
`Roger-feedbackupdates-16112026`) in, **with no Relentless references**.

- **View as** (profile menu): any demo account switches between the broker's view and the placement
  desk's. `/me` returns `broker` or `underwriter`. Every desk account works every submission.
- **Broker:** new sidebar item "Placement Submissions" (`/submissions`): New Submission (documents,
  or the fleet rating engine's manual entry), only their own submissions, the published VRI.
- **Desk:** Desk Dashboard (`/desk`, figures and charts), Submissions, Risk Scoring, Insurer
  Matching, Market Intelligence, Settings; header button "New Submission" (for a chosen broker).
- **Workspace** `/submissions/:id`: Upload → Risk Scoring → Analyse → Review → Publish, plus the fleet
  path (vehicles, claims experience, Calculate & preview). Report pages: full, short, client quote.
- **Two reports** (project owner): the **Risk Report** (risk scoring: the submission's fact finder
  scored against a broker template with Cover Compass Go's own engine, `/risk-scoring/:id/report`,
  printable) and the **VRI Report** (Very Rough Indication: from the analysis, or straight from the
  fleet rating engine when Generate VRI is clicked).
- **Not brought over:** Relentless's risk scoring (question set, points, flags, broker questions and
  its report pages), the Risk Scoring Workspace page, the Fact Finder Checker, the broker directory /
  Add Broker modal, personal-motor "Compare documents". The Relentless wording in the client quote's
  disclaimer, the VRI decision summary, How it works, the entry method text, the "Friend Haulage Ltd"
  placeholder and the claims form's sample figures were all rewritten or replaced.
- **Mock API:** `mock/submissions.ts` (records, a made-up burning-cost rating engine `rate()`, VRI
  content, four seeded submissions), `mock/deskApi.ts` (routes). Demo database schema 11 (browsers
  reseed). Uploads use `mock://` and skip S3. Inflation on claims periods is a percentage.
- **Deploy check:** `deploy.yml` no longer blocks "VRI" (allowed now); Relentless and BHJ still fail.
- **Checked:** typecheck, lint and build pass; `dist/` has no Relentless or BHJ wording ("underwriting"
  only in code keys and the allowed Cover Compass insurer names). A Node run of the mock passed 31
  checks: broker isolation, the VRI lock, risk score → approve → Generate VRI → analysis → edit →
  approve → publish → broker sees it, and the fleet engine path creating the VRI report. **Not yet
  clicked through in a browser.**
- **Next:** approaching insurers, chasing responses, comparing terms and a recommendation for broker
  approval (the placement workflow); notifications between broker and desk; real insurer appetite
  and turnaround data feeding Market Intelligence.

## 2026-11-17 — Profile, Documents, Emails and a PDF comparison report

A review against the live Cover Compass (cover-compass25, `origin/main` at 5481a1d; GitHub `main`
had newer commits that weren't checked) listed what Go was missing. The user chose four features
to bring across, all on the mock API:
- **My profile** (`/profile`, `features/profile/`): name, job title, phone, about, specialisms, plus
  counts of the broker's clients, comparisons, risk scores, fact finders and emails. Opened from the
  profile menu, which now also has **Change password**. The sidebar card shows the profile's name and
  title, and so does `GET /me`.
- **Change password**: checks the current password, then saves the new one per account in its own
  `localStorage` key (`covercompass-go.passwords`, own salt, PBKDF2) in `mock/accounts.ts`. Reset demo
  data leaves it alone. It works in that browser only: elsewhere the shared password still signs in.
- **Documents** (`/documents`, `features/documents/`, `mock/documents.ts`): every uploaded file's
  name, gathered from comparisons, fact finders, templates, risk scores, appetite guides and attack
  analyses. It has search and filters by client, kind and feature, and links to the record. Nothing
  new is stored. Files can't be downloaded, because the demo never keeps them; the page says so.
- **Emails** (`/emails`, `/emails/new`, `features/emails/`, `mock/emails.ts`): the original's three
  templates (Quote follow-up, Insurer shortlist, Meeting request) plus Blank. They fill in from the
  client, a comparison's premiums and the client's insurer shortlist. Send records the email but
  never sends it; **Open in email app** opens a `mailto:` link to send it for real. There's also an
  "Email client" button on a client's page and on a comparison.
- **Comparison PDF**: Download report on a comparison is now a menu with Word document and PDF. PDF
  opens `/quote-comparison/:id/report?print=1` (`ComparisonReportPage.tsx`), with the same content and
  order as the Word report, and opens the print dialog so the broker can choose "Save as PDF".
- **Database:** two new collections, `profiles` and `emails`. They're back-filled into an existing
  schema-10 database rather than bumping the schema, so nobody's demo data resets. One example email
  is seeded.
- **Checked:** type-check, lint and build pass; the `dist/` wording check is clean (only the
  original's insurer names). A headless Chrome run covered:
  - editing the profile (the sidebar updates);
  - Documents search, filters and links;
  - drafting, editing and sending an email;
  - the Word/PDF menu, and the PDF output itself;
  - a wrong current password (refused, still signed in), then a real change: the old password is
    refused and the new one signs in.
  No console errors. Not checked at phone width.
- **For a real backend:** real email sending (the original used Resend), stored files for download,
  and server-side passwords.

## 2026-11-17 — User types: platform admin, Broker Account Owner, broker with access per area

Project owner: a broker is like an account holder (**Broker Account Owner**, full access); add a
standard **broker** user; a main admin creates account owners; owners invite brokers with specific
access. Decisions: each broker account is a separate brokerage with its own data; the main admin is
a new account; access is No access / View only / Full per area; invited people sign in with their code.

- **Platform admin** `admin@covercompass.co.uk` (shared demo password): Broker accounts page only
  (`/admin/broker-accounts`): create (brokerage name + owner's name and email → an owner invite
  code and a sign-in link to pass on), new code, switch off/on.
- **Brokerages** (`mock/db.ts` schema 11): `firms` + a workspace per firm; `loadDb()` is the current
  request's firm. The demo data is Cover Compass Demo Brokers (Roger owner, James full access, Daniel
  limited: no Attack Intelligence, view-only Insurer Matching and Settings). Hartley Rural Brokers is
  seeded with its owner's invite pending. A new brokerage starts with the comparison checklists and the
  demo appetite guides only. A schema-10 database is moved into the demo firm (old Viewer → broker
  with View only everywhere).
- **Access** (`lib/access.ts`): ten areas, each No access / View only / Full (Market Intelligence and
  Documents at most View). The owner picks them when inviting and in Edit on Manage Brokers;
  Teams & Permissions shows everyone's access as a table (the old fixed role table is gone).
- **Checks:** sidebar, routes (`RequireAccess`), dashboard sections, "New …" buttons and a "View
  only" banner on screen; the mock API refuses changes without Full, and some reads without View
  (see CLAUDE.md §0 for which). Team screens are owner only; Reset demo data is owner or admin.
- **Invites:** "Have an invite code?" on sign-in → `/accept-invite` (email, code, new password),
  then signed straight in. "Accept for them" is gone.
- **Checked:** type-check, lint, build; `dist/` wording check clean (only the original's insurer
  names). Headless Chrome walkthrough:
  - the admin creates a brokerage; a wrong invite code is refused; the owner accepts and sees an
    empty brokerage (0 clients, while the demo firm has 13);
  - the owner invites a broker with Clients and Emails Full and Quote Comparison View only;
  - the broker accepts. Their sidebar shows only those areas. Risk Scoring, Settings and Manage
    Brokers redirect them. `/quote-comparison/new` sends them back. The View only banner shows and
    the New button is hidden;
  - Daniel's sidebar has no Attack Intelligence;
  - mock API calls as Daniel: a checklist edit is refused (view only), and Attack Intelligence, the
    team, admin and reset are refused. Creating a client is allowed;
  - switching a brokerage off stops its owner signing in;
  - an older schema-10 database upgrades and keeps its data.

  No console errors. Not checked at phone width.
- **Not done:** the profile menu's "Reset demo data" resets every brokerage (owner or admin only).
  View-only screens still show some edit controls inside pages (e.g. Settings, Risk Scoring
  answers); the API refuses those changes with a clear message rather than every control being hidden.

### Same day — invites are links, not codes

Project owner: "we do not need to use code for invite and just use link".
- Each invite now carries a 32-hex `invite_token`; the link is `/accept-invite/<token>`
  (`inviteLink` in `teamModel.ts`).
- Straight after inviting (Manage Brokers) or creating a broker account (Broker accounts), a dialog
  shows the link with **Copy invite link**; the invitations lists have the same button. "Resend" / "New
  code" became **New link**, which replaces the old link.
- The link page shows the person's name, email (fixed) and brokerage from a public
  `GET /auth/invites/<token>`, and asks only for a password. `POST /auth/accept-invite` now takes
  `{ token, password }`. The sign-in page's "Have an invite code?" box became "Open the invitation link
  you were sent".
- Older saved invites with codes keep working: the code becomes the token on load.
- Checked in headless Chrome:
  - the admin creates a brokerage and the copied link matches the clipboard;
  - an unknown link is refused;
  - the owner opens their link, sets a password and lands on the dashboard;
  - the owner invites a broker, and the broker uses the link, which then can't be used again;
  - the broker signs in later with email and password.

  No console errors. Type-check, lint and build pass.

## 2026-11-17 — Merged Dev (placement desk) with user types, invite links, profile, documents, emails

Dev's placement desk and this branch's work now run together. Where they disagreed, Dev's behaviour was kept:
- **Roles:** `/me` returns `broker` or `underwriter` to match the "View as" switch, exactly as on Dev.
  The platform admin is still `super_admin`. Whether someone owns the account now comes only from
  `/me/access` (`kind`), never from the role. The firm routes accept all three roles; `/desk` is unchanged.
- **Database:** both sides had called their data "schema 11", in different shapes, so it is now
  **schema 12**:
  - Dev's flat schema 11 and the old schema 10 move into the demo brokerage, keeping the desk.
  - This branch's schema 11, with brokerages, gains the desk: the demo brokerage gets the seeded
    submissions, others an empty desk.
  - A new brokerage starts with an empty desk.
- **Desk mock** (`deskApi.ts`):
  - `company_id` is the signed-in person's brokerage.
  - Names come from `personName`, so invited people show up.
  - A submission can be made for any active member of the brokerage.
  - `GET /users` lists the brokerage's members.
- **Sidebar and menu:**
  - The broker sidebar keeps the access filtering and adds "Placement Submissions".
  - The desk sidebar is Dev's, with each item filtered by access the same way.
  - The profile menu has My profile, View Underwriter Desk / View as broker, View Client Desk
    (coming soon), Change password, Reset demo data (owner and admin only) and Log out.
  - The platform admin gets no view switch.
- Dev's `documents.ts` endpoints and the library's `listLibraryDocuments` sit in one file.

## 2026-11-17 — Invites are email only; first and last names everywhere

Project owner: inviting should need only an email, so there is less to type and fewer mistakes. The person gives their own details when they accept.
- **Platform admin:** the screen and sidebar item are now **Broker Account Owners**. "New Broker Account Owner" asks only for an email.
  - It creates an unnamed organisation, listed as "Named when the owner accepts". The seeded Hartley firm is unnamed the same way.
- **Account owner → broker:** the invite asks only for email, role and access. The invitations list shows the email.
- **Invite link page:** asks for first name, last name, job title and password. A new organisation's owner also gives the **Organisation name**, which must be unique.
- **My profile:**
  - First name and Last name replace Name, and both are required. Saving updates the team lists too.
  - Organisation name can be edited by the owner; brokers see it read-only.
  - New Department field.
  - Profiles saved earlier have their name split at the first space.
- **Demo accounts:** Roger, James and Daniel have no last names in the data. They are asked for one the next time they save their profile.
- **Matched against the live Cover Compass** (cover-compass25):
  - Its Admin Setup asks first name, last name, company name, job title, email and password.
  - Its profile adds department, phone, bio and specialisms.
  - It has no FCA number field anywhere.
- **Verified in headless Chrome:**
  - The admin invites by email; the owner accepts, naming the organisation; the owner invites a broker by email; the broker accepts.
  - The blank-field errors show.
  - The organisation name is editable for the owner and read-only for the broker.
  - The admin list shows the name once the owner has accepted.
  - No console errors. Type-check, lint and build pass.


## 2026-11-17 — My profile: company name, registration number, VAT number and address

Project owner: the profile was missing the company address, VAT number and registration number,
and "Organisation name" should read "Company name".

- `/profile` is now two cards: **Company details** (company name, company registration number,
  VAT number, then a "Registered address" group: address line 1, line 2 (optional), town or city,
  county (optional), postcode, and a Country dropdown: United Kingdom first, then the countries of
  Europe, the United States and Canada A to Z, `COUNTRIES` in `lib/companyDetails.ts`) and **Your details** (the
  person's own fields, about you, specialisms). One Save for both.
- The company details belong to the brokerage (`Firm.details` in `mock/db.ts`), so everyone in
  it sees the same ones. Only the Broker Account Owner can change them, like the name; others see
  them read-only. API: `BrokerProfile.company_details`, `BrokerProfileUpdateRequest.company_details`
  (`CompanyDetails` in `api/types.ts`). No schema bump: older data simply has none.
- `lib/companyDetails.ts` tidies and checks them, shared by the page and the mock: Companies
  House number (8 digits, or 2 letters + 6 digits; short numbers padded with zeros), UK VAT
  number (GB/XI optional, 9 or 12 digits), UK postcode (checked only when the country is the UK,
  stored upper case with one space). Every field is optional, but an address once started needs
  line 1, town and postcode. Browser autofill hints (`organization`, `address-line1`, …) are set.
- Noticed, not changed: a demo account with no stored last name can't save its profile until a
  last name is entered (the page and the mock both require one).

## 2026-11-18 — Team and Permissions: one simple list, no teams

Project owner: the Teams & Permissions page was too complex; simplify onboarding and team
management, drop teams, and show each person's user type and permissions in one list.

- New page `/team-management` (`features/team/TeamManagementPage.tsx`), "Team and Permissions" in
  the sidebar. It replaces Manage Brokers (`/brokers`) and Teams & Permissions (`/teams`), which
  were deleted; both addresses redirect.
- One table: Name (or "Invited"), Email, User type, Permissions (Full access, or a pill per area
  they can open, "(view)" where View only), Status (Active, Inactive, Invited, Invite expired).
  Pending invites sit in the same list.
- The account owner: **Invite team member** (just the email; user type and permissions are tucked
  behind a disclosure, Standard with full access by default), **Edit** (user type and permissions
  only; names and job titles are each person's own, in My profile; the Edit popup also holds
  **Deactivate** (asks to confirm) or **Activate**, which take effect straight away), and on invites **Copy link**, **New link** (when expired) and **Withdraw**.
- Everyone else in the brokerage sees the same list read-only, with a note that only the account
  owner can make changes. The mock now lets anyone in the brokerage `GET /team`, but sends invites
  (whose links let someone join) to the owner only; every change is still owner only.
- Teams are gone: `Team`, `team_id`, `TeamCreateRequest`, `POST/DELETE /teams` and their hooks were
  removed. `upgradeTeam` now runs on every load and drops teams from older demo data.
- Checked against the mock (owner and broker views, invite, permission change taking effect, old
  data cleaned); type-check and lint pass.

## 2026-11-18 — Underwriter Account Owners and underwriters

The underwriting side now has the same structure as brokerages. The platform admin invites an
**Underwriter Account Owner** by email. That creates a new underwriter organisation, and the owner
invites **Underwriters**, choosing No access, View only or Full for each desk area. Both always work on
the placement desk (`/desk`).

The project owner decided four things:
- every underwriter organisation sees and works every brokerage's submissions;
- brokers keep "View Underwriter Desk" for demos, seeing only their own brokerage's submissions;
- underwriters have access per area;
- desk Risk Scoring uses the underwriter organisation's own templates, and its risk scores stay
  there.

- **Data (schema 13):**
  - `Firm.type` is `broker` or `underwriter`.
  - The placement desk moved from each workspace to `Root.desk`, shared across the platform. Each
    submission records its brokerage (`company_id`).
  - Upgrading from schema 11 or 12 merges every brokerage's desk into the shared one and keeps
    people's work. Every existing firm becomes a brokerage.
  - Upgrading also adds the example underwriter organisation, **Northgate Underwriting**:
    - Sophie (owner) and Liam (underwriter, Settings and Insurer Matching view only), both on the
      shared demo password;
    - a pending invite;
    - templates with scoring, and example clients.
- **Access** (`lib/access.ts`):
  - New area `submissions`, for underwriter organisations only.
  - `BROKER_AREAS` and `UNDERWRITER_AREAS` (Submissions, Risk Scoring, Insurer Matching, Market
    Intelligence, Settings), via `areasFor`.
  - New `UserKind` `underwriter`. Owners of either type stay `account_owner`.
  - The mock API refuses an underwriter organisation's changes outside its areas. Reads stay open,
    because desk screens use lists such as clients as pickers.
- **Desk visibility** (`deskApi.ts` `visible`): an underwriter organisation sees everything; a broker
  in the desk view sees their own brokerage's submissions; a broker otherwise sees only their own. A
  submission an underwriter starts must name a broker (the picker lists brokers from every
  brokerage), and it belongs to that broker's brokerage.
- **Screens:**
  - Admin "Underwriter Account Owners" (`/admin/underwriter-accounts`), the same page as broker
    accounts with a `type`.
  - "Manage Underwriters" (`/underwriters`) and Teams & Permissions, wording from `teamCopyFor`.
  - The desk sidebar has People & Access for the owner.
  - The profile menu shows "Underwriter Account Owner" or "Underwriter", with no "View as".
  - The `/submissions/*` routes are guarded by the `submissions` area for underwriter
    organisations only.
  - Invite-link wording follows the organisation type.
- **Checked:**
  - typecheck, lint and build pass, and `dist/` has no blocked wording;
  - a Node script ran 39 checks against the mock API: roles, access refusals, visibility, the broker
    picker, admin create → accept → sign in → switch off, and the schema-12 upgrade. All passed.
  - **Not yet clicked through in a browser.**
- **Open:**
  - Two underwriter organisations can each risk-score the same submission. The first one approved
    unlocks the VRI, which is shared.
  - A broker's Placement Submissions list no longer shows "Risk Scoring" stages, because brokers
    never see an underwriter organisation's risk scores. It shows the stage from the VRI onwards.
  - The desk's `roleLabel`/status wording ("Placement desk") is unchanged.

## 2026-11-18 — Dropdowns for profile details, and organisation contact details

Project owner: use dropdowns where possible (department, job title, areas of specialisation,
country) and add any broker or brokerage fields the live Cover Compass has that we were missing.

- **Compared with the live Cover Compass** (`cover-compass25`):
  - `profiles` has first and last name, job title, department, phone, bio and specialisations, all
    of which we already had;
  - `broker_companies` also has address, city, country, phone, website, domain and logo, which
    we were missing.
- **Dropdowns** (`lib/profileOptions.ts`, `components/PickField.tsx`):
  - Job title and Department use `SelectWithOther`. There are separate lists for brokerages and
    underwriter organisations, and "Other…" opens a text box. A saved value that isn't in the
    list shows as Other, so nothing is lost.
  - Job title is a dropdown on My profile, on the invite link page and in Edit team member.
  - Areas of specialisation uses `MultiSelectField`: a checkbox dropdown with the chosen areas
    shown as chips, plus "Add another". The list combines the live Cover Compass's areas and the
    demo's.
  - Country is a plain dropdown, with the UK and nearby jurisdictions first.
- **Organisation details:**
  - My profile has a new "Organisation details" section: address, town or city, postcode,
    country, organisation phone and website.
  - Only the account owner can edit them. Everyone else sees them read-only, and the mock
    refuses changes from anyone else with a 403.
  - An unknown country is refused with a 422.
  - Stored as `Firm.details`. The two seeded organisations get made-up example details, also
    filled in on existing saved data. No schema bump was needed.
- **Left out:**
  - the live Cover Compass's domain and logo upload;
  - postcode is our own addition, because the live Cover Compass puts it in the address.
- **Checks:**
  - typecheck, lint and build pass, and `dist/` has no blocked wording;
  - 7 new mock checks pass (details read, owner edit, 403 for a broker, 422 for an unknown
    country, profile dropdown values saved);
  - the 34 underwriter checks still pass;
  - not yet clicked through in a browser.

## 2026-11-18 — Organisation logo

Project owner: Broker Account Owners and Underwriter Account Owners can add their organisation's logo.

- **Where:** My profile, Organisation details, with Upload logo, Replace logo and Remove. It is saved
  with the profile, and only the account owner can change it. Everyone else sees it with no buttons,
  and the mock refuses changes from anyone else with a 403.
- **How it's stored:**
  - Allowed files are PNG, JPEG or WebP, up to 5 MB. `lib/logoImage.ts` scales the image to fit
    400 × 200 in the browser and saves it as PNG, falling back to WebP and then JPEG on white if
    it's large.
  - It's stored as a `data:` URL in `Firm.details.logo` (demo storage, nothing uploaded).
  - The mock accepts only those three image types, up to 400 KB, and refuses SVG.
  - A real backend would store the file instead.
- **Where it shows:**
  - the sidebar foot, above the signed-in person (`MyAccess.firm_logo`, refreshed when the profile
    is saved);
  - the platform admin's Broker and Underwriter Account Owners lists (`BrokerAccount.logo`);
  - the top right of the quote comparison report and its PDF.
- **Checks:**
  - typecheck, lint and build pass, and `dist/` has no blocked wording;
  - 8 new mock checks pass (add, see, broker refused, underwriter owner, SVG and oversize refused,
    admin list, remove);
  - the 34 underwriter checks still pass;
  - the image resizing runs only in a browser, so it hasn't been checked yet.

## 2026-11-18 — Platform admin catches up with the live Cover Compass

The project owner asked for a review of the live Cover Compass (cover-compass25) super admin. That
app's admin area is `/cc`, the "CC Staff Dashboard", with tabs Clients, Features, Analytics,
Marketplace, Reports and Blog. Go's platform admin only had the two owner lists.

The owner chose to bring over everything except Blog, plus an editable tier and user limit and a
System settings page that actually saves. The live app's settings page saves nothing.

- **Sidebar:** Overview (now the admin's home, `/admin/overview`), Broker Account Owners,
  Underwriter Account Owners, Reports, System settings.
- **Overview** (`AdminOverviewPage.tsx`, `GET /admin/analytics`): counted across every
  organisation and the shared desk.
  - Organisations, people (plus active in the last 7 days), documents (plus today), and the work
    done.
  - Documents per day for the last 14 days, and the most active organisations.
  - **Marketplace:** insurers by quotes, classes of business with average premium, and the average
    premium overall. These come from the comparisons and are labelled demo data.
- **Account lists:** search and status filter, Plan and People columns (`n of limit`), and the name
  links to the organisation. A new account owner's invite also sets tier and user limit, pre-filled
  from settings.
- **Organisation page** (`/admin/accounts/:id`, `AccountDetailPage.tsx`) has four tabs:
  - **People:** everyone with role, access, last sign-in and sign-in count. You can switch one
    person off or on, but not the only active owner.
  - **Invitations:** copy the link, make a new link, or **withdraw** an invitation (new; before
    this the admin couldn't). **Invite someone**: an owner, or a broker or underwriter with access.
  - **Details:** name, contact details and logo.
  - **Plan and modules:** tier, user limit, and one switch per module.
  - **Documents:** the organisation's files (names only, as in the library).
- **Modules** (`Firm.features`): a module that's switched off is No access for everyone at that
  organisation, owner included.
  - It's applied in `actorFor` (`withModules`), so `/me/access`, the sidebar and the routes hide it.
    `authorise` refuses changes, plus reads of the read-checked areas.
  - Settings can't be switched off.
  - The seeded Hartley Rural has Attack Intelligence off, to show the feature.
- **User limit** (`Firm.plan.max_users`, members plus waiting invitations):
  - enforced on the admin's invites and on the account owner's own Manage Brokers invites;
  - can't be set below the current member count.
- **Reports** (`AdminReportsPage.tsx`, `GET /admin/reports`): quote comparisons, risk reports and
  published VRIs from every organisation, with a short result each. It has type and organisation
  filters.
  - The admin can't open the reports themselves. Those pages read the organisation's own workspace,
    and letting the admin in would mean an admin read path through every report endpoint. That's
    left out unless asked.
- **System settings** (`SystemSettingsPage.tsx`, `Root.settings`):
  - **Invite link validity** (1 to 30 days) for every new invite or new link. The owner screens no
    longer say "7 days".
  - **Minimum password length** (10 to 64) at invite acceptance and Change password.
  - **Maintenance mode** with a message. Only the admin can sign in or accept an invite while it's
    on, and people already signed in carry on.
  - **Default tier and user limit** for new organisations.
- **Data:** `SCHEMA_VERSION` 14.
  - `upgradeFrom13` adds plans, modules and settings and keeps everyone's work. This was checked by
    upgrading a schema 13 store.
  - Seed plans: Demo Brokers Enterprise with no limit, Hartley Basic with 5, Northgate Professional
    with 10.
- **Not brought over:** Blog; the live app's "assign an existing user to a company" (Go users always
  join by invite); "permanently delete user" or company (left as switch off, which keeps data).
  Billing, audit-log viewing and impersonation aren't in the live app either.
- **Checks:**
  - typecheck, lint and build pass; `dist/` has no blocked wording (the "underwriting" hits are
    existing demo names and the live app's insurer list).
  - 28 checks pass in headless Chrome against the dev server:
    - **Invites:** invite, then withdraw, after which the link is refused; over-limit invites are
      refused; the limit can't go below the member count.
    - **Modules:** a module switched off is hidden from and refused to the owner, and comes back
      when switched on.
    - **People:** a person who is switched off can't sign in; the last owner can't be switched off.
    - **Settings:** invite days, maintenance (broker blocked, admin allowed) and password length
      all take effect.
    - **Overview, reports and documents:** analytics, reports and documents return data, and
      brokers get 403 on `/admin/*`.
    - **Screens:** every new screen renders with no console errors, and the Overview fits a phone
      width.

## 2026-11-18 — Activity for every user

Project owner: every kind of user should see their own and their organisation's activity, from
the left panel. Visibility is by role, and the bell shows other people's new activity (both
confirmed).

- **Screens:** an **Activity** item sits in every sidebar: under Overview for the platform admin,
  under Dashboard for brokers, and under Desk Dashboard on the desk. It has a tinted count of new
  items. The `/activity` page (`features/activity/ActivityPage.tsx`) groups entries by day, with
  an area filter.
  - **Platform admin:** everything, plus an organisation filter. Rows link to the organisation's
    page.
  - **Account owner:** "Organisation" or "Mine".
  - **Broker or underwriter:** "My organisation" or "Mine". Rows link to the thing itself.
- **Bell:** rebuilt on the same feed. It shows the latest 8, the new ones marked, and "See all
  activity". Closing it marks them seen. The old `/notifications` mock routes, which always returned
  nothing, are gone.
- **Recording:** `mock/activity.ts`.
  - **Rules table:** a table of rules covers comparisons, Settings (checklists, templates, scoring
    points), clients, fact finders, appetite guides and insurer matching, attack analyses, emails,
    risk scores, the team, organisation details and every platform admin action.
  - **Desk:** desk changes are read from the desk's event log, so they need no rules. They're
    shared with the submission's brokerage.
  - **Deletions:** these still name what was removed, because each rule's `before` runs ahead of
    the handler.
  - **Failures:** failed changes record nothing.
- **Visibility:**
  - **Brokers and underwriters:** organisation activity only in areas they can view (Daniel
    doesn't see Attack Intelligence). They never see team or platform entries, but "Mine" includes
    changes made to them (for example, "Roger changed the access of Daniel").
  - **Owners:** they also see what Cover Compass did to their organisation.
- **History:** the feed starts from what the demo data already records (people joining,
  invitations, comparison audit records, risk scores, fact finders, attack analyses, emails,
  appetite guides, desk events). An existing browser builds it on first load, so no schema change
  was needed.
- **Checks:**
  - typecheck, lint and build pass, and `dist/` is clean.
  - 22 activity checks pass in headless Chrome. They cover visibility for each role, live recording
    and the new-item count (not counting your own), deletions, failed changes, "Mine", desk entries
    shared with the brokerage, platform admin entries for owners only, the organisation filter,
    marking as read, and the screens with no console errors.
  - The 28 platform admin checks still pass.

## 2026-11-18 — Merged Dev (client's Company details and Team and Permissions) into this branch

Dev came first and this branch's work was kept on top of it.

- **Company details:** Dev's `CompanyDetails` (Companies House and VAT numbers, registered address,
  `lib/companyDetails.ts`) is the one organisation details type. It also holds this branch's
  phone, website and logo. `OrganisationDetails` is now just another name for it.
  - **My profile:** Dev's page, plus a "Contact details and logo" block, and this branch's job
    title, department and specialism dropdowns.
  - **Platform admin's Details tab:** the same fields, with the same checks.
  - **Saved data:** details saved in this branch's earlier shape (`address`, `city`) move to
    `address_line_1` and `town` on load (`companyDetailsOf`).
- **Team and Permissions:** Dev's single `/team-management` page replaces Manage Brokers, Manage
  Underwriters and Teams & Permissions for both kinds of organisation.
  - `/brokers`, `/underwriters` and `/teams` redirect to it.
  - It picks roles, areas and wording from the organisation type: Standard users in a brokerage,
    underwriters in an underwriter organisation.
  - "Valid for 7 days" became the link's real expiry, since the platform admin sets how long
    links last.
- **Teams removed:** Dev dropped teams (groups of brokers). They're gone from the underwriter seed
  and from the activity rules too.


## 2026-11-18 — My Network: a brokerage's own panel of insurers

Project owner: in Settings, a section for the broker's account owner to connect the insurers
(underwriter accounts) they already deal with, laid out like Team and Permissions.

- **Page:** `/settings/my-network` (`features/network/MyNetworkPage.tsx`), reached from a card at the
  top of Settings (`NetworkCard`). Account owners only (`RequireAccess ownerOnly`; the mock refuses
  others). Title "My Network", "Connect with insurers you already work with so they can receive your
  requests for submissions directly."
- **Connect Insurer** (email, optional name):
  - insurer already on Cover Compass → connection request, in the insurer's alerts; shown as
    **Awaiting insurer** until its owner **accepts or declines** (project owner's choice);
  - insurer not on Cover Compass → sign-up invitation (a new underwriter organisation with an owner
    invite link, as the platform admin makes one), shown as **Invited to join** with **Copy invite
    link** / **New link**; connected automatically when they sign up.
  - Broker's email or an existing connection is refused. Disconnect / Withdraw / Remove from either side.
- **Insurer side:** the same page lists connection requests (Accept / Decline) and connected brokerages.
- **View** (same day, project owner): every row has View, a profile popup
  (`ConnectionProfileModal.tsx`) with the other organisation's logo, company name, business address,
  phone, website, registration and VAT numbers (when set in My profile) and the contact email.
  **Disconnect** (with a confirm) lives in that popup; the row keeps Withdraw / Remove for requests.
  An insurer that hasn't joined yet has no profile, and the popup says so.
- **Requests for quote** (project owner: "automatically send their requests to insurers in their
  network… option to send them out to the full panel"): every broker submission goes to all the
  brokerage's connected insurers; **Send to** on the new submission can widen it to every insurer on
  Cover Compass (default when nothing is connected). Recipients get an Activity alert and the
  submission in their desk's Submissions; the workspace shows **Sent to**. No real email is sent.
- **Manual route:** explained on the page; an insurer can still create a submission itself from
  emailed documents, and that one stays with that insurer.
- **Visibility change:** insurers now see only submissions sent to them. Submissions made before
  today (no recipients) are still seen by every insurer, so the demo data is unchanged.
- **Mock:** `Root.network` (`mock/network.ts`), seeded on load (demo brokerage ↔ Northgate
  Underwriting, connected); `DbSubmission.recipients` / `send_to`; routes `GET/POST /network`,
  `GET /network/recipients`, `POST /network/:id/accept|decline|resend`, `DELETE /network/:id`;
  activity rules plus `notifyRequestForQuote`.
- **Checked:** 31 end-to-end checks against the mock (connect, invite and sign-up, request,
  decline, who sees which submission, alerts for owner and underwriter, the insurer's own
  submission, disconnecting, withdrawing and re-inviting) plus the earlier placement desk run;
  type-check and lint pass.
- **Not done:** real emails; a broker widening an existing submission to every insurer afterwards;
  choosing individual insurers per submission (project owner chose all connected insurers).

## 2026-11-19 — Submission workflow checked against the live platform

I compared the live haulage platform (`haulage-motor-fleet-frontend`, `feature/risk-scoring-portal`
at `5b4b09d`) step by step, for brokers and the desk.
- **Already identical:** Go's workspace screens (Upload, Run VRI Analysis, Review & approve,
  Publish, both modals, Activity & messages, the fleet rating engine steps, the report pages).
- **Where the gaps were:** in the mock API's data, plus two Relentless leftovers.

Fixed (submission workflow only):
- **VRI from documents had no price.** The document path now reads a made-up fleet and claims
  experience, the same every time for one submission, and rates it with `rate()` (no discount,
  12% IPT).
  - Both paths now fill `pricing`, `claims`, `fact_finder_checklist`, `coverage_issues` and fuller
    `company_details`.
  - The cover, VRI Determination, Pricing Breakdown, Claims, Fact-Finder checklist and the broker's
    Client Quote (Indicative Price, Premium Apportionment) all show.
- **A broker's upload note was dropped.** It is now a comment linked to each file, replying to the
  desk's request when there is one.
- **The thread now matches the live API:**
  - oldest first, with one "Document uploaded" row per file;
  - "Name · Role" on each row;
  - typed messages show their text (the action was `comment`, now `comment_added`);
  - a broker no longer sees risk scoring, analysis, report approve/decline or Generate VRI events.
- **List:**
  - The desk sees "Risk Scoring", with the action "Risk scoring", as soon as documents are in.
  - A broker sees "With the Placement Desk" instead of the desk's stages.
  - A finished analysis no longer stays "Running now".
- **Client Quote:**
  - the Broker row shows the real broker and brokerage, not "Ashcombe Commercial Brokers Ltd";
  - the VRI Reference is `VRI-xxxxxxxx`, not `REL-VRI-…` (`vriReference` in `lib/utils.ts`).
- **Rate adequacy** is rounded to 3 places, so a fully priced risk no longer reads "Below Target —
  100.0%".

Kept as on the live platform:
- report edits don't change a report that has `structured_summary`;
- no Activity button on the manual-entry path;
- no remove-document action;
- no confirmation before Approve or Publish.

Kept as Go's own decisions: template risk scoring, no Add Broker, "Company Name" / "Company Reg No".

Reports already saved in a browser keep their old content until "Reset demo data" or a new
analysis run.

Checked:
- type-check, lint and build;
- no Relentless, BHJ, `REL-VRI` or Ashcombe text in `dist/`;
- the whole flow driven against the mock in Node: James (broker) and Liam (Northgate desk), from
  new submission through risk score, Generate VRI, analysis, request documents, reply, approve and
  publish.

Not yet clicked through in a browser.

## 2026-11-19 — Desk Risk Scoring step laid out like the live platform

- `steps/RiskScoringStep.tsx` rebuilt on new `features/submission-workspace/risk-scoring/` parts
  (`RiskScoreSummary.tsx`, `RiskQuestionsPanel.tsx`, `riskQuestionModel.ts`), following the live
  Risk Scoring screen: header bar with Re-run menu, gauge + total + band + score thresholds, score
  breakdown, Top things to resolve, tabs (Questions by section, Ask the broker, Sources & method),
  decision card, then Generate VRI. Still Go's template scoring; no Relentless content (flags,
  question codes, BHJ/Zurich bands). Reopen is hidden once the VRI is released.
- Checked: type-check, lint, and a headless Chrome screenshot of a desk submission scored end to end.

## 2026-11-19 — Risk Scoring page matches the desk step

- `/risk-scoring/:id` (sidebar Risk Scoring → a client's score) now uses the same layout as the
  desk's Risk Scoring step: header bar with template, last scored and Re-run menu (Rescore, template
  points, Delete), the gauge summary with score thresholds, Top things to resolve, tabs (Questions by
  section, Ask the client, Sources & method) and the decision card.
- Shared parts moved to `submission-workspace/risk-scoring/RiskScoreSections.tsx`
  (`RiskScoringHeader`, `RiskScoreAnswers`, `RiskScoreDecision`, `ReviewAnswersButton`); the step uses them too.
- Wording follows the record: a submission's score says "Ask the broker" / "Entered on the desk" and
  shows the Internal tag; a client's score says "Ask the client" / "Entered by you".
- Removed the now-unused `BAND_BAR` from `riskScoreModel.ts`.
- Checked: type-check, lint, build, dist grep, headless screenshots of both screens.

## 2026-11-19 — Send to: choose the insurers on Cover Compass

- New submission, Send to: "Every insurer on Cover Compass" is now "Choose insurers on Cover
  Compass (n available)". Picking it lists every insurer organisation (your network first, marked
  "In your network", with its town and logo), all ticked; the broker unticks any. Upload is
  disabled with none ticked.
- `GET /network/recipients` returns `insurers`; `POST /submissions` takes `insurer_ids` (with
  `send_to: "everyone"`), refuses an empty choice, and stores `send_to: "selected"` when only some
  were picked. The workspace's "Sent to" names them.
- Checked: type-check, lint, build, headless screenshot as Roger.

## 2026-11-19 — Broker sees where a submission was sent

- The broker's submission view has a "Sent for quotation to" card (`features/network/SentToCard.tsx`):
  each insurer with its logo, town and "In your network", and how it was sent (network, every
  insurer, insurers chosen).
- `sent_to` now carries `recipients` and is never missing: a submission made before My Network
  (no recipients) reports every insurer on Cover Compass, as every insurer sees it, so its header's
  "Sent to" shows too.
- `InsurerMark` (logo or building icon) split out for the picker and the card.
- Checked: type-check, lint, build, headless screenshot as Roger.

## 2026-11-20 — Placement desk after Risk Scoring: matched to the live haulage platform

Compared Go with `haulage-motor-fleet-frontend` and `haulage-motor-fleet-backend`.
- **The screens already matched.** Analyse, Review and Publish, the report pages and the stepper
  are the same code in both repos, apart from wording.
- **The differences were all in the mock API.** Fixed in `mock/submissions.ts` and
  `mock/deskApi.ts` (details in CLAUDE.md §0, "The mock follows the live haulage API"):
  - **VRI report data** is now shaped like live fleet reports:
    - live's 47-item fleet fact finder;
    - findings with ratings, coverage issues and next steps;
    - key rating factors in live's two-line form;
    - the rating engine path carries only the rating plus live's manual-entry checklist;
    - no `decision`, `pricing` or `claims` (so no VRI Determination, Claims History or Pricing
      Breakdown, as on live).
  - **Report sections:** live's three (Summary as the rating trail, Compliance Assessment,
    Recommendations), no longer four with `policy_comparison`. Re-selecting an analysis refreshes
    only Summary.
  - **Timeline:** live's wording ("Generate VRI chosen", "Report approved/rejected/published") and
    an "Analysis finished" system row per finished run. No rows for starting an analysis or
    creating the report.
  - **List status:** live's labels and order ("Under Analysis", "Analysis Complete", "Approved",
    "Rejected", "Published"), replacing "VRI In Progress / VRI In Review / VRI Approved /
    VRI Published / Declined".
  - **Rating engine runs** show as "manual-entry" on the `auto` provider.
  - **Admin Reports list:** shows the invoice's total payable.
- **Saved demo data:** reports already in someone's browser are rebuilt on first read, so no
  reset is needed.
- **Deliberately not copied from live:**
  - live never moves the raw submission status forward after upload, so its list falls back to
    "Draft"; the mock keeps moving it;
  - live's "AI analysis finished" is "Analysis finished" here;
  - live's "(KB §…)" headings and "Underwriting Risk Findings" are "Risk Findings" / "For the
    Placement Desk".
- **Checked:** type-check, lint, build, dist grep. Both report paths were rendered with a node
  script. Not clicked through in a browser.

## 2026-11-25 — Presentation Builder

Project owner: a drag-and-drop "data dump" of everything a broker has on a client, plus public
information, put together in a digestible format for insurers. Report not wanted yet.

- **Screens:** list, New presentation (client, drop zone, explanation, public sources) and the
  presentation itself (Presentation and Company Information & Uploads tabs), just below Quote Comparison. Details in
  CLAUDE.md §0.
- **Also:** a new access area and module switch, Documents and Activity entries, an example for
  Apex Logistics.
- **Needs a backend:** reading the files, searching public sources (Companies House has an API;
  check each site's terms before scraping), and confirming findings are about the right company.
- **Later:** the report and its format (agree with brokers), sending to insurers, suggested
  questions, and suggesting insurers from similar risks placed before.
- **Checked:** end-to-end script on the mock; headless Edge run as Roger (real drop event, build,
  untick, edit, update keeps edits, phone width, no console errors); type-check, lint, build.

## 2026-11-25 — Cover Adequacy Checker replaces the broker's Risk Scoring (UI for sign-off)

Details in CLAUDE.md §0. Dashboard and Submissions & Quotes search show cover checks instead of risk
scores. New components: score panel, gap list, policy review form; everything else is reused.
- **Shared files, additions only:** router, `AppShell` (broker menu), types, access, team, db, mockApi,
  activity, documents. No risk-scoring, desk or shared component was changed. The `Tabs` scrollbar
  tweak made with Presentation Builder was undone; both new features set it on their own tabs.
- **Checked:** 29 script checks (scoring rules, config changes, flow, permissions); headless Edge run;
  underwriter pages' text and menus identical before and after; type-check, lint, build.
- **Not done:** no test runner was added (UI only), so the unit tests asked for are scripts outside the
  repo. Real reading of policies, agreed weights and minimums, and a screen to edit them.

## 2026-11-25 — Market insight in Market Intelligence (UI for sign-off)

Details in CLAUDE.md §0. New component: `RateTrendChart` (the dashboard charts only draw counts).
`InsurerPerformance` was split out of `MarketIntelligencePage` so both pages use it.
- **Checked:** script checks (like-for-like rates, synopsis, few quotes, access, privacy); headless
  Edge run; underwriter pages' text and menus identical before and after; type-check, lint, build.
- **Needs a backend:** collecting articles, reports and interviews (licences and site terms), writing
  the outside summary, and real quote history with exposure. Agree how brokerages consent to their
  quotes being pooled.
