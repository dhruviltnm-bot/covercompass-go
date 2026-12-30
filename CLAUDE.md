# CLAUDE.md — Cover Compass Go Frontend

> **Cover Compass Go** is the broker application. It started on 2026-11-10 as a fresh-start copy
> of `haulage-motor-fleet-frontend` (`feature/risk-scoring-portal` at 5b4b09d). Much of what
> follows still describes that haulage portal; update each section as the broker app moves away from it.
> Cover Compass Go is live at https://d34i8amlwi50x0.cloudfront.net. Every change pushed to `Dev`,
> including a merged PR, deploys it automatically (§11).

## 0. Cover Compass Go: broker demo on a mock API (2026-11-10)

This overrides anything below that disagrees. The app is a **standalone broker demo**: no backend,
nothing Relentless or underwriting-related may appear on screen.

- **Mock API** (`src/mock/`): `config/env.ts` `USE_MOCK_API = true`; `api/client.ts` hands every
  request to `mock/mockApi.ts` instead of the network. Data lives in the browser (`localStorage`,
  `mock/db.ts`); the profile menu's "Reset demo data" restores the starting examples. Uploaded files
  never leave the browser: only their names and sizes are recorded.
- **Risk Scoring** (reworked 2026-11-12, project owner): `/risk-scoring` opens with a **client
  dropdown**. For that client, the broker uploads the fact finder the client filled in and sent back,
  or picks one of theirs from Fact Finder Autofill, then scores it against one of their own **fact
  finder templates**. Each template question can carry `scoring` (an expected answer, points per
  yes/no answer, per number/money/years range, or per keyword in a text answer, plus "anything else"
  and "not answered" points); each template has `score_bands`. Penalty points, 0 is best; a blank
  answer counts at its "not answered" points (worst case). Engine: `lib/templateScoring.ts` (pure,
  used by the mock and the screens). Points are edited per template at
  `/settings/templates/:id/scoring` (`TemplateScoringPage.tsx`). The score page `/risk-scoring/:id` (`RiskScorePage.tsx`) is laid out like the
  desk's Risk Scoring step (2026-11-19) from the same parts (`submission-workspace/risk-scoring/RiskScoreSections.tsx`,
  `RiskScoreSummary.tsx`, `RiskQuestionsPanel.tsx`): "Ask the client" instead of "Ask the broker", no Internal tag,
  Delete in the Re-run menu. **Every point and band in
  `mock/scoring.ts` is a made-up example**: brokers will send their own. The old haulage scoring
  (Relentless-derived question set, points, demo answers, report pages) was **deleted** at the project
  owner's request, so none of its data or scoring reaches the screen or the bundle. Don't bring it back.
  Records: `mock/riskScores.ts` (`RiskScoreRecord` in `api/types.ts`); a risk score copies the
  template's questions when made, and "Rescore with the template's latest points" picks up edits.
- **Placement desk** (2026-11-17, project owner: "the platform needs to be insurer agnostic… the
  underwriter side"): the haulage portal's underwriter workspace, brought over with no Relentless
  references. Screen wording is neutral: **"Placement desk"**, never "underwriter"/"underwriting"
  (`lib/utils.ts` relabels the `underwriter` role and `underwriter_review` status).
  - **View as**: the profile menu switches any demo account between the broker's view and the desk's
    ("View Underwriter Desk"; `mock/accounts.ts` `demoView`, kept per browser; `PUT /me/view`; `AuthContext.switchView`).
    `/me` returns role `broker` or `underwriter` to match, so the haulage code's `isBrokerOnly`
    checks work unchanged. Every desk account sees and works every submission ("all review together").
  - **Broker**: "Placement Submissions" (`/submissions`): send a risk in (`/submissions/new-submission`,
    documents or the fleet rating engine), see only their own, get the published VRI back.
  - **Desk**: its own sidebar: Desk Dashboard (`/desk`, `features/dashboard/DashboardPage.tsx`),
    Submissions, Risk Scoring, Insurer Matching, Market Intelligence, Settings. `/dashboard` sends the
    desk to `/desk` (`routes/HomeDashboard.tsx`).
  - **Workspace** (`/submissions/:id`, `features/submission-workspace/`, `features/fleet-submission/`):
    Upload → **Risk Scoring** → Analyse → Review → Publish. The Risk Scoring step
    (`steps/RiskScoringStep.tsx`) uses **Cover Compass Go's template scoring**, not Relentless's: the
    submission's documents are read as the completed fact finder (`POST /risk-scores` with
    `submission_id`) and scored against a broker template. Laid out like the live platform's screen (2026-11-19, `risk-scoring/` beside `steps/`): a header bar (template, last scored, Re-run menu), the summary (ring gauge, total, band, the template's **score thresholds**), "Top things to resolve" (the answers adding most points), tabs (**Questions** by section with status chips, a section list and search, rows opening to "How it scores" and Enter/Edit; **Ask the broker**; **Sources & method**), then the decision card. No flags, no Q-codes from the live question set and no BHJ/Zurich thresholds: numbers are template order. Approving it gives the **Risk Report**
    (`/risk-scoring/:id/report`, `RiskReportPage.tsx`). **Generate VRI** (`POST
    /submissions/:id/generate-vri`) then unlocks the **VRI Report** (Very Rough Indication): from the
    document analysis, or straight from the **fleet rating engine** calculation. Two different reports
    (project owner). `riskScoringGate.ts` is this app's own gate, not the haulage one.
  - **Mock**: records in `mock/submissions.ts` (`Root.desk`, shared across the platform since schema 13; was one per brokerage), routes in `mock/deskApi.ts`.
    `rate()` is a **made-up demo rating engine** (burning cost, loss ratio, vehicle weights) and every
    VRI figure is an example. Analyses take 6 seconds. Four demo submissions are seeded.
  - **The mock follows the live haulage API** (2026-11-19, checked against `haulage-motor-fleet-frontend`
    at `5b4b09d`, whose workspace screens Go shares unchanged):
    - **Analysing documents:** reads a made-up fleet and four years of claims experience from them
      (`demoExtractedFleet`) and rates it with `rate()`.
    - **The VRI report follows the live fleet report** (2026-11-20, checked against
      `haulage-motor-fleet-backend` `reporting/services.py` and `run_fleet_analysis`):
      - **From documents:** `structured_summary` holds the company details, the extraction
        counts, coverage issues, risk findings (with `rating`), next steps, the live **47-item**
        fleet fact finder (`complete`/`missing`), the rating (`fleet_rating`, apportionment,
        `invoice`) and key rating factors in live's two-line form.
      - **From the fleet rating engine:** only the rating, the key rating factors and live's
        manual-entry checklist (4 items checkable, the rest "Not captured…").
      - **Not in fleet reports:** `decision`, `pricing` or `claims`, as on live. So the report
        shows no VRI Determination, Claims History or Pricing Breakdown, and the price comes from
        `invoice.total_payable`.
      - **Three sections,** as live: `summary` (the rating trail), `compliance_assessment` and
        `recommendations` (empty on the engine path). Re-selecting an analysis refreshes only
        `summary`.
      - **Kept fresh:** `structured_summary` is rebuilt on every read (`reportResponse`), and a
        report saved with the old four sections is rebuilt the first time it's read.
      - **The engine path's analysis run** shows as "manual-entry" on the `auto` provider.
    - **An upload's `comment`** becomes a comment on every file in the batch
      (`additional_documents_response` when it answers a request).
    - **The timeline:** oldest first, one row per file, with `actor_role`. A broker's view leaves
      out desk-internal events (`INTERNAL_ACTIONS` in `deskApi.ts`), and so does their row's last
      activity.
      - **Wording** is live's `TIMELINE_LABELS` (`TIMELINE_LABEL` in `deskApi.ts`): "Generate VRI
        chosen", "Report approved", "Report rejected", "Report published", "Additional documents
        requested".
      - **Left off, as on live:** starting an analysis, creating the report and running the engine.
      - **"Analysis finished":** a system row per finished run (live "AI analysis finished"), desk
        only.
    - **Statuses** follow live's `_compute_display_status`, in its order:
      - "Additional Documents Required", then Published / Approved / Rejected, then "Under Analysis"
        while a run is going;
      - while the VRI is locked, "Risk Scoring" / "Risk Score Approved" (the broker sees "With the
        Placement Desk", live "With Underwriting");
      - otherwise live's label for the status ("Submitted", "Analysis Complete"…).
      - The rows themselves still show Published / Declined / Approved from the report
        (`statusFor`).
    - **A finished run** leaves `ai_processing` for `ai_completed`.
    - **The submission** carries `broker_name` / `brokerage_name` for the Client Quote's Broker row.
  - **Desk sidebar, live's order** (2026-11-20): Desk Dashboard, Risk Scoring Workspace, Fact Finder
    Checker, Submissions, then Insurer Matching and Market Intelligence. `AppShell` remembers the list
    a submission was opened from again (`rememberSubmissionList`, as live; `/risk-scoring` counts for
    the desk only).
  - **Risk Scoring Workspace** (2026-11-20, live's page): on the desk, `/risk-scoring` is
    `features/dashboard/RiskScoringWorkspacePage.tsx`: the Submissions table narrowed to
    `isAtRiskScoringStage`, no tiles, "New Risk Score" → `/risk-scoring/new`
    (`NewFleetSubmissionPage riskScoring`, the Risk Scoring workflow). A broker's `/risk-scoring` is
    still their client risk scores (`DeskOrBroker` in `routes/HomeDashboard.tsx`). The desk's
    standalone client risk scores are no longer listed on the desk.
  - **Fact Finder Checker** (2026-11-20, live's, demo guide §6e; `features/fact-finder-checker/`,
    `mock/factFinderComparisons.ts`, `/fact-finder-checker`, desk only, part of the `risk_scoring`
    area): live's screens, report, PDF and Word download, with live's API shapes and counting. The
    difference: a broker's fact finder is checked against **one of the organisation's own fact
    finder templates** (chosen when starting, changeable on re-run; `template_id`), never the
    Relentless question set ("Template question" column). The mock "reads" the file from the shared
    question bank, varied by file name (other wording, a few Different, combined contact question,
    New ones); every wording is a made-up example. Stored per organisation in
    `Db.factFinderComparisons`, filled in on first use (no schema change). Runs take 6 seconds.
  - Left out on purpose: Relentless's risk scoring (its question set, points, flags, broker questions,
    report pages), the broker directory and "Add Broker" modal (the desk picks one of the demo broker
    accounts instead), live's greyed-out "Fleet Rating Engine" sidebar item, and personal-motor
    "Compare documents". Notifications are still empty.
- **Market insight** (2026-11-25, project owner; `mock/marketInsights.ts`, `MarketInsightsPage.tsx`,
  `/market-intelligence/:marketKey`): a broker's Market Intelligence opens on the markets (Cyber,
  Commercial motor…). Each has a synopsis, what our quotes show, what the market is saying, and ideas
  for clients. The earlier insurer figures are the "Insurer performance" tab.
  - **Brokers only:** the desk keeps its own page unchanged, and `/market-insights` refuses insurers,
    because it's drawn from brokers' quotes. Only totals leave; a placement is named only to its own
    brokerage, with Quote Comparison access.
  - **Rates are calculated, never typed in:** quoted against expiring premium, adjusted for exposure,
    from an example history plus the demo's placements. Under 10 quotes shows no rate. The synopsis is
    written from the figures and says when quotes and market disagree.
  - **Outside sources are Examples:** nothing is collected online, and no real publisher is named.
- **Cover Adequacy Checker** (2026-11-25, project owner; `features/cover-adequacy/`, `/cover-adequacy`,
  brokers only): replaces the **broker's** Risk Scoring. It measures how well a client is protected,
  never how good a risk they are. UI on the mock API for sign-off; no backend yet.
  - **Underwriters are untouched:** `/risk-scoring`, its components, scoring, records and endpoints
    stay as they were (also for "View Underwriter Desk"). A broker's `/risk-scoring` redirects here.
    Old broker risk scores are kept and open by direct link. `RiskScoresListPage` is unrouted but kept.
  - **Flow:** upload policies, check and correct them (`PolicyReview`), confirm, then the score, top
    three gaps ("Show all"), a gap's detail in `Inspector`, and tabs for the rest.
  - **Scoring:** `lib/coverAdequacy.ts` (pure, deterministic, shares nothing with risk scoring) and
    `config/cover-adequacy.json` (expected covers, minimums, weights, bands: all **PLACEHOLDER**).
    Change `version` with any config change; each score stores it. Expired or not-started isn't held,
    two policies of a type count at the higher limit, and no policies means no score.
  - **Wording:** a prompt for a conversation, not advice; never "risk score", "good risk" or "bad risk".
  - **Example data:** files aren't read; values come from the file name and are marked Example until
    confirmed. Access area `cover_adequacy`, copied from Risk Scoring in `upgradeTeam`.
- **Presentation Builder** (2026-11-25, project owner; `features/presentation-builder/`,
  `mock/presentations.ts`, `/presentation-builder`, sidebar just below Quote Comparison): the broker
  drops in everything on a client (schedules, proposal forms, emails, contracts, claims, risk
  management) plus a free-text explanation, adds public sources, and gets one presentation by section
  with each line's source, what's still missing, and a tick and Edit per line.
  - **Files** are sorted by name (`lib/presentationDocuments.ts`); the broker can change the kind.
  - **Real vs example:** the client record, the broker's words and file names are real. What a
    document "says" and every public finding is **Example** text, labelled on screen: nothing is read
    or looked up. Public findings start unticked until the broker checks them.
  - **Update presentation** after a change keeps edits and ticks (`changed`, `buildPresentation`).
  - Access area `presentation_builder` (brokers only). Saved access maps get it in `upgradeTeam`: the
    same level if the person had one level everywhere, else No access. `Db.presentations` is filled
    in on load, so no schema change.
  - **Not built yet:** the report insurers receive ("Create report (coming soon)"), sending it,
    suggested insurer questions, and matching similar past risks (both need quote data).
- **Quote comparison** (placements): `mock/placements.ts`, types hand-written in `api/types.ts`.
- **Sign-in**: the demo accounts in `mock/accounts.ts` (platform admin, Roger, James, Daniel, Jeevan) share
  one password checked as a salted PBKDF2 hash (never store the password itself). Anyone invited
  signs in with the password they chose when accepting (hash under `covercompass-go.passwords`).
  Needs HTTPS or localhost (Web Crypto). This keeps casual visitors out; it is not real security,
  since the demo data ships with the site.
- **Underwriter accounts** (2026-11-18, project owner): the underwriting side mirrors brokerages.
  - The platform admin invites an **Underwriter Account Owner** (`/admin/underwriter-accounts`,
    the same `BrokerAccountsPage` with `type="underwriter"`). That makes an underwriter
    organisation (`Firm.type`).
  - The owner invites **Underwriters** on the same **Team and Permissions** page as a brokerage
    (`/team-management`; roles, areas and wording follow the organisation type, `useFirm` in
    `TeamManagementPage.tsx`), with access per desk area (`UNDERWRITER_AREAS`: Submissions, Risk Scoring,
    Insurer Matching, Market Intelligence, Settings).
  - Both are always on the desk: role `underwriter`, kind `account_owner` or `underwriter`,
    `/me/access` `firm_type`. They have no "View as".
  - **The desk is shared across the platform** (`Root.desk`, schema 13; each submission has
    `company_id`):
    - every underwriter organisation saw every brokerage's submissions; since My Network (below)
      an insurer sees only those sent to it, plus older ones;
    - a broker using "View Underwriter Desk" (kept for demos) sees only their own brokerage's.
  - An underwriter organisation's desk risk scores and templates are its own (`loadDb()`).
  - Demo: **Northgate Underwriting**, Sophie (owner) and Liam (underwriter), on the shared password.
- **My Network** (2026-11-18, project owner; `features/network/`, `mock/network.ts`, routes in
  `mockApi.ts`): a brokerage's own panel of insurers, at `/settings/my-network` (account owners only;
  a card at the top of Settings; laid out like Team and Permissions).
  - **Connect Insurer** (broker owner, by email): an insurer already on Cover Compass gets a
    connection request in its alerts ("Awaiting insurer") and its owner **accepts or declines** on
    its own My Network page; an insurer not on Cover Compass gets a sign-up invitation (a new
    underwriter organisation, as the admin makes one; "Invited to join", Copy invite link) and is
    connected as soon as its owner joins (`acceptInvite`). **View** opens the other organisation's profile (logo, name, business address, contact details; `ConnectionProfileModal`), where **Disconnect** is; Withdraw and Remove stay on the row.
  - **Who receives a submission** (`DbSubmission.recipients`, set at creation): a broker's goes to
    their brokerage's connected insurers, or to every insurer on Cover Compass if they choose
    (**Send to** on the new submission, `SendToChoice`; it starts on every insurer when nobody is
    connected). Since 2026-11-19 that second choice, "Choose insurers on Cover Compass", lists every insurer
    (network first, with location and logo), all ticked to start; the broker unticks any, and only the
    ticked ones receive it (`insurer_ids` on `POST /submissions`, `send_to: "selected"` when not all). Recipients get an alert in Activity ("sent you a request for quote for",
    `notifyRequestForQuote`) and the submission in their desk's Submissions. The demo sends no real email.
    An insurer's own submission (from documents a broker emailed them) stays with that insurer.
    Submissions made before 2026-11-18 have no recipients and every insurer still sees them. The
    workspace header shows **Sent to**, and the broker's view lists each insurer in a **Sent for quotation
    to** card (`SentToCard`, 2026-11-19; `sent_to.recipients`). A submission made before My Network
    reports every insurer, since every insurer sees it.
  - Store: `Root.network`, filled in on load when missing (the demo brokerage starts connected to
    Northgate Underwriting), so no schema change. Activity area `network` (owners only).
- **Platform admin screens** (2026-11-18, project owner, from cover-compass25's `/cc` CC Staff
  Dashboard, Blog left out; `features/admin/`, `/admin/*` routes in `mockApi.ts`):
  - **Overview** (the admin's home, `/admin/overview`): figures and marketplace across every
    organisation.
  - **Account lists** and an **organisation page** (`/admin/accounts/:id`): people (switch one
    off), invitations (invite, new link, withdraw), details and logo, plan, modules, documents.
  - **Reports** across organisations (listed, not opened).
  - **System settings**.
  - **Plan** (`Firm.plan`): tier is a label only; `max_users` counts members plus waiting
    invitations and is enforced on every invite.
  - **Modules** (`Firm.features`, a missing key is on): a module that's off is No access for
    everyone at that organisation, owner included (`withModules` in `actorFor`, plus a check in
    `authorise`). Settings is never switchable.
  - **Settings** (`Root.settings`):
    - `invite_days` replaces the fixed 7 days for new links;
    - `min_password_length` (at least 10) is checked at invite acceptance and Change password;
    - maintenance blocks sign-in and invite acceptance for everyone but the admin;
    - `default_plan` is what new organisations start on.
  - Schema 14 (`upgradeFrom13`).
- **Activity** (2026-11-18, project owner; `features/activity/`, `mock/activity.ts`): an
  **Activity** item in every sidebar (`/activity`), and the bell now shows the same feed.
  - **What gets recorded:**
    - **Rules table:** every change through the mock API is recorded once, by the table of rules
      in `mock/activity.ts`, run around each handler in `handleMockRequest`. A failed change
      records nothing.
    - **Desk events:** placement desk changes come from the desk's own events (`fromDeskEvent`)
      and are shared with the brokerage whose submission it is.
    - **Joining:** accepting an invitation records "joined".
    - **Left out:** noise such as each typed answer or each ticked prompt.
    - **Adding a route:** a new route that changes data needs a rule there to appear in the feed.
  - **Who sees what** (`visible`):
    - **Platform admin:** everything, with an organisation filter.
    - **Account owner:** their organisation, plus what Cover Compass did to it.
    - **Broker or underwriter:** "My organisation" in the areas they can view (never team or
      platform entries), or "Mine" (what they did, or what was done to them).
  - **Storage:** kept in `Root.activity`, newest first, capped at 600. A store without it builds it
    from the existing data (`activityHistory.ts`), so no schema change was needed.
  - **New items:** the bell and the sidebar badge count new activity by other people since
    `Root.activityRead[person]`. Opening the page or closing the bell marks it seen. Every
    successful mutation refreshes the feed (`App.tsx` `MutationCache`).
  - **Notifications endpoint:** the old `/notifications` mock routes and `useNotifications` were
    removed.
- **User types and access** (2026-11-17, project owner; `lib/access.ts`). Three kinds of sign-in
  (five since 2026-11-18, with the two above):
  - **Platform admin** (`admin@covercompass.co.uk`, role `super_admin`). Sees only **Broker
    Account Owners** (`/admin/broker-accounts`, `features/admin/`). It invites an account owner by
    **email only**; that makes a new organisation (unnamed until the owner accepts) with the owner's
    invite link. It can also switch a broker account off, which blocks sign-in for
    everyone at that brokerage.
  - **Broker Account Owner** (team role `company_admin`: Roger, James and Daniel since 2026-11-20,
    project owner, and Jeevan since 2026-11-23; a brokerage can have several). A demo account
    missing from saved data is added as an owner on load (`addMissingDemoOwners`). The account holder, with full access. Manages the
    team in **Team and Permissions** (`/team-management`). Data saved before 2026-11-20 is upgraded
    once on load (`promoteDemoOwners`, marker `Root.demoOwnersPromoted`), no schema change.
  - **Broker** (role `broker`, e.g. the seeded Sarah Mitchell, who can't sign in). Has No
    access, View only or Full for each of ten areas, chosen by the owner when inviting (`AccessGrid`)
    and editable later.
  - **Each broker account is a separate brokerage with its own data.** `mock/db.ts` schema 12 holds
    `firms` and a workspace per firm. `loadDb()` returns the current request's firm, which
    `mockApi.ts` sets from the signed-in person. On load, a one-brokerage database (schema 10, or
    Dev's flat schema 11) moves into the demo firm, and a firms schema 11 gains the desk. A second
    firm (Hartley Rural Brokers, owner invite pending) is seeded.
  - **Roles vs kinds:** `/me` roles follow "View as" (`broker` / `underwriter`; the platform admin
    `super_admin`). Account ownership comes only from `/me/access` `kind`, never from the role.
  - **Checks:**
    - The mock API (`authorise` in `mockApi.ts`) refuses any change without Full. It also refuses
      reads of Attack Intelligence, Market Intelligence, Documents and Emails without View.
    - Other lists (clients, comparisons, templates…) stay readable because screens use them as
      pickers. The screens hide what a person can't view: the sidebar, `RequireAccess` routes, the
      dashboard sections and the "New …" buttons, plus a "View only" banner.
    - **Team and Permissions** (`/team-management`, `TeamManagementPage.tsx`, 2026-11-18, project
      owner: "too complex… simplify"): one list of everyone in the brokerage (name, email, user
      type, permissions, status), pending invites in the same list. **No teams** (groups of
      brokers): removed, and dropped from older data on load (`upgradeTeam`). Everyone in the
      brokerage can see it read-only (`GET /team`, without invites for non-owners); only the
      owner invites (email, with user type and permissions behind a disclosure, Broker with full
      access by default), edits user type and permissions, and deactivates or activates someone (both in the Edit popup). Names and job titles
      belong to each person's own profile. `/brokers` and `/teams` redirect here.
    - Reset demo data is for the owner (also the admin), and the admin screen is for the admin.
  - **Invites are links** (project owner, 2026-11-17: "just use link", no codes to type):
    `/accept-invite/<token>`, a 32-hex token, valid 7 days. No email is sent, so the owner or admin
    clicks **Copy invite link** (shown straight after inviting, and in the invitations list) and
    passes it on. **Invites are email only** (project owner, 2026-11-17: less typing, fewer mistakes;
    a broker invite also carries role and access). On the link page the person adds first name,
    last name and job title, and a new organisation's owner also its **organisation name**, then
    chooses a password and is signed in. Everything else (department, phone, bio, specialisms) is
    added in My profile, which has separate First name / Last name fields for everyone; the owner
    can rename the organisation there. **Dropdowns (2026-11-18, project owner):** job title and
    department (lists per organisation type, with "Other…" to type one), areas of specialisation
    (a checkbox dropdown, with "Add another") and country come from `lib/profileOptions.ts`, through
    `components/PickField.tsx` (`SelectWithOther`, `MultiSelectField`). The owner also keeps the
    organisation's **company details** in My profile: Dev's registered details (Companies House
    and VAT numbers, registered address; checks in `lib/companyDetails.ts`) plus the live Cover
    Compass's phone and website (`Firm.details`, `CompanyDetails`; `OrganisationDetails` is the
    same type). Everyone else sees them read-only, and the platform admin edits the same fields.
    The owner (broker or underwriter) can also upload an **organisation logo** there
    (`CompanyDetails.logo`): resized in the browser to fit 400 × 200 (`lib/logoImage.ts`) and
    kept as a PNG/JPEG/WebP `data:` URL in the demo store (the mock refuses anything else, or over
    400 KB). It shows in the sidebar (`/me/access` `firm_logo`), on the platform admin's account
    lists and at the top of the comparison report. Fields follow the live Cover Compass (Admin Setup asks
    first/last name, company name, job title; its profile adds department). They choose a password and are signed
    in. A used, withdrawn or unknown link is refused, and "New link" stops the old link working.
    Invites saved with the earlier 8-character codes keep working (`upgradeInvite`).
  - **Cache:** the query cache is cleared on every sign-in and sign-out, so nothing cached crosses
    between brokerages.
- **Screens** (`routes/router.tsx`): Dashboard (`features/broker-dashboard/`), Quote Comparison and
  Submissions & Quotes (`features/quote-comparison/`), Risk Scoring (`features/risk-score/`: the list
  page with the client dropdown, and `/risk-scoring/:id`). A sidebar item with `comingSoon` is greyed out ("Soon").
  The submission workspace, the VRI and fleet manual entry were deleted on 2026-11-10 and came
  back on 2026-11-17 as the **placement desk** (above), without Relentless's risk scoring. Team
  management came back on 2026-11-13 (below). The Fact Finder Checker and the haulage risk
  scoring and its report pages are still gone; the rest of this file still mentions them.
- **Modules from the original Cover Compass** (2026-11-13, cover-compass25, on the mock API, in Go's
  own design): **Insurer Matching** (`features/insurer-matching/`, `mock/insurerMatching.ts`: appetite
  guides plus the original's rule-based score, so every score shows its reasons; an unknown client
  detail scores neutral, never as a match), **Attack Intelligence** (`features/attack-intelligence/`,
  `mock/attackIntelligence.ts`: weak points from a farm/motor/commercial/cyber library, opportunity
  score from severity, insurers from the matching engine), **Market Intelligence**
  (`features/market-intelligence/`, `mock/marketIntelligence.ts`: seeded figures, labelled "Demo market
  data"), and team management (`features/team/`, `mock/team.ts`; since 2026-11-18 one **Team and
  Permissions** page, see "User types and access"). Appetite guide contents and market figures are demo data, not insurers' real appetite.
- **Profile, Documents, Emails, comparison PDF** (2026-11-17, from cover-compass25, mock API):
  `/profile` (`features/profile/`, `mock/profiles.ts`; profile menu also has Change password, saved
  per account in this browser only under `covercompass-go.passwords`, untouched by Reset demo data),
  `/documents` (`features/documents/`, `mock/documents.ts`: built from the file names each feature
  already records, so it stores nothing; files can't be downloaded), `/emails` (`features/emails/`,
  `mock/emails.ts`: templates, recorded but **never sent**; "Open in email app" is a `mailto:`), and
  a PDF of the comparison report (`ComparisonReportPage.tsx`, `/quote-comparison/:id/report`, browser
  print). New collections are now back-filled per workspace in `loadRoot()`'s upgrade path; bump
  `SCHEMA_VERSION` only when the shape or starting data must change, and add an upgrade step that
  keeps people's demo work (as `upgradeFrom10` does).
- **Adding a client** (2026-11-12, "too onerous"): one **+ Add Client** button opens `/clients/new`
  (`NewClientPage.tsx`): upload a document first (read into the client), or enter details manually.
  Only client reference, client name and product type (`coverage_type`) are asked for; the rest is
  added later by opening the client (View) and choosing Edit details.
- **Client Management** (`features/clients/`, 2026-11-11) and **Fact Finder Autofill**
  (`features/fact-finder-autofill/`, 2026-11-11; the name is `FEATURE_NAME` in `factFinderModel.ts`):
  a broker's own fact finder templates are uploaded in **Settings** (`features/settings/`) and read
  into questions; last year's schedules fill them in (mock: `mock/factFinders.ts`, a shared question
  library so one question means the same in every template). Each answer keeps its source document,
  page, quote and confidence; the broker fills the gaps, finalises and downloads a Word file.
- **Quote Comparison** (`features/quote-comparison/`, reworked 2026-11-11 to match Risk Scoring):
  upload the insurers' quotes (no client fields; client and insurers are read from the documents),
  then three stages in order: 1 Check the Quotes, 2 Compare the Excesses, 3 Compare the Policy
  Wordings. Important differences (`severity` high/medium) come first; the full detail is behind
  "Show full detail" and in the Word report. **Kept simple (2026-11-23, "too busy"):** the detail
  page (`PlacementDetailPage.tsx`) shows each stage as one **side-by-side grid** (`ComparisonGrid` in
  `Findings.tsx`, same day, "still not easy to find the differences"): insurers as columns, one row
  per line, the insurer that stands out highlighted red/amber with an icon (`differingInsurers` in
  `placementModel.ts`: the insurers named in the finding's first sentence, the others when it says
  "Only X…", else whoever doesn't share the most common value); "Differences" / "All lines" toggle
  (replaces "Show full detail"); area chips, which on Stage 1 are the Error Checker's checks; cards
  per line on phones. Each insurer card counts the lines it differs on and, clicked, narrows every
  stage to them. No page-wide "Key differences" block, one Error Checker banner, one Sign off, and
  each stage's prompts and "Mark as checked" at its foot. Stage 3 follows the class's **comparison checklist**
  (Settings, `ChecklistsSection.tsx`). Demo farm comparison (Progeny vs Victor) follows the
  prospective customer's notes.
  **Stage 1 is the Error Checker** (2026-11-11, "do they all match?"): eight checks in
  `lib/errorChecker.ts` (sums insured, covers and perils, sections, vehicle registrations, drivers,
  working dogs, limits and conditions, unrequested additions), a green light or red/amber flags,
  and broker prompts that must be confirmed before Stage 1 can be marked checked. Every step is
  kept in the comparison's **audit record** (Consumer Duty) and printed in the report. Perils are
  free-text comparison lines under "Covers and perils", not a structured perils list: a real
  backend may want one. Open with the customer: Victor's livestock excess is £450 in the email but
  £400 in the meeting notes (demo uses £450); "Rural" and what "Passport" means are still to confirm.
- **Design**: the project owner's DESIGN.md: Hanken Grotesk + JetBrains Mono (Google Fonts), Deep
  Azure accent `#0284C7`, slate text, `#F8FAFC` canvas, white sidebar with a dark active pill.
  **Enterprise review (2026-11-23, project owner):**
  - **Fonts:** the brand fonts now actually load. `--family-text`/`--family-mono` in `tokens.css` list
    them first; before, the system font stack came first, so Macs showed SF Pro and Windows Segoe UI.
  - **Readable greys:** `tailwind.config.js` overrides `slate-400/500/600` so every text grey passes
    WCAG AA on white and on the canvas (400 is 4.8:1; Tailwind's own was 2.6:1). Don't put
    `slate-400/500` text on a dark surface: use `slate-300` there.
  - **Calmer surfaces:** callout backgrounds are about 8% colour (were 18%).
  - **One primary colour:** primary buttons are the accent blue, through `Button`. Dark navy is only
    for a selected state (sidebar pill, chosen filter), never an action.
  - **Status colour only where it means something:** soft tinted pills, not solid fills.
  - The submission workflow's screens kept their layout: only the shared tokens reach them.
  - **Second pass (2026-11-24, whole platform):** one solid primary button per screen (the header
    shortcut is secondary and hidden where the page has the same action); charts in the accent blue
    (`--chart-brand`), never the old burgundy; pills and chips only for exceptions or what needs a
    look, plain text for the normal case (Team, risk-score question statuses). PROGRESS.md lists it.
- Before shipping, build and search `dist/` for relentless, bhj and underwriting wording. **"VRI" is
  allowed since 2026-11-17** (the desk's VRI Report), so `deploy.yml` no longer blocks it.
  **The rule is about where content came from, not the words themselves** (project owner,
  2026-11-11): anything taken from the Cover Compass repo (`Phoenix-Innovate/cover-compass25`) is
  fine even if it names Zurich or an underwriting firm (Client Management's insurer list includes
  Zurich Insurance, CFC Underwriting and Pen Underwriting). Only content from the haulage/Relentless
  work must stay out.

This file orients any future session (human or Claude) working in this repository. Read this
before making changes. Keep it in sync with reality — if a convention here stops being true,
update this file in the same change that makes it untrue.

---

## 1. What this project is

A **minimal client-demo proof-of-concept UI** for the Relentless AI Platform's core workflow:
invite a user → accept invitation → log in → upload documents → run AI analysis → review/edit →
approve → publish a report.

This is **not** the full Phase 1/2 product surface — it is deliberately scoped to the one happy
path documented in `FRONTEND_CLIENT_DEMO_GUIDE.md`, built against the API exactly as specified in
`docs/architecture/openapi-phase1.yaml` (v4.0.0). No endpoint, field, or behaviour is invented
beyond what that spec defines; anywhere the spec is silent or ambiguous, the gap is documented
rather than papered over (see §7 below and the demo guide's own "Not Supported by the Current
API" section).

**Source-of-truth documents** (read these before touching anything architectural):

| Doc | What it's for |
|---|---|
| `FRONTEND_CLIENT_DEMO_GUIDE.md` | The screen-by-screen build spec — which endpoint, in what order, with what request/response shapes. This is the primary spec for this repo's UI. |
| `docs/architecture/openapi-phase1.yaml` | The authoritative API contract (v4.0.0). Source for generated TypeScript types. |
| `docs/architecture/BACKEND_IMPLEMENTATION_BLUEPRINT.md` | Backend architecture context (RBAC matrix, state machines, multi-tenancy principle). Read for *why* the API behaves the way it does; don't build frontend infrastructure from it — it's a backend document. |
| `docs/DEBUGGING.md` | The **backend team's** operational runbook for the deployed dev environment (EKS/kubectl/Terraform). Not a frontend concern day-to-day, but §1/§5 are the source of the API base URL, CORS behaviour, and known backend quirks that affect this frontend (see §7). |
| `docs/FLEET_WORKFLOW.md` | Frontend-implementation companion to the demo guide's §6a/§6b — how the Haulage Fleet product line's screens/hooks/components actually map to the API, and its own list of known gaps. Read this alongside the demo guide when touching anything under `src/features/fleet-submission/`. |

---

## 2. Tech stack (per the demo guide's §"Frontend Tech Stack" — do not deviate without a reason)

| Concern | Choice |
|---|---|
| Language / UI | TypeScript, React 18 |
| Build tool | Vite |
| Routing | React Router v6 |
| Server state / polling | TanStack Query (`refetchInterval` for the two polling points — virus scan status, AI review status) |
| Forms | React Hook Form + Zod |
| Styling | Tailwind CSS |
| Markdown rendering | `react-markdown` + `rehype-sanitize` — report `content` is Markdown, **never** HTML, and is underwriter-editable, so it is sanitized before render, always |
| API types | Generated from `docs/architecture/openapi-phase1.yaml` via `openapi-typescript` — never hand-typed. Regenerate with `npm run generate:api-types` whenever the spec file changes. The rest of the app imports domain types from `src/api/types.ts` (a thin alias layer over the generated `paths`/`components`), never straight from `src/api/generated/types.ts` — see §6. |

No state management library beyond TanStack Query + React context (auth state) — this app's
surface area does not justify Redux/Zustand/etc. Don't add one without a concrete reason.

---

## 3. API base URL — single configuration point

**`src/config/env.ts` is the only place the API base URL is defined or read from.** Nothing else
in the codebase should hardcode a URL or read `import.meta.env.VITE_API_BASE_URL` directly —
always import from this module. This is a direct requirement from the project owner: changing
environments must be a one-line/one-file change.

Current known values:

| Environment | URL | Notes |
|---|---|---|
| Deployed dev (default) | `http://k8s-relentle-relentle-88e21c66a5-128751192.eu-west-2.elb.amazonaws.com/api/v1` | **HTTP only, no TLS/domain yet** (per `docs/DEBUGGING.md` §1). This hostname changes if the ALB/Ingress is ever recreated — get the current value with `kubectl get ingress -n relentless relentless-backend -o jsonpath='{.status.loadBalancer.ingress[0].hostname}'` (backend team's command, not something this frontend can run). Updated 2026-08-27 after the ALB/Ingress was recreated (old hostname ended `-1343893275`). |
| Local backend (optional, if ever running the backend locally per the demo guide) | `http://localhost:8000/api/v1` | Only relevant if someone runs the FastAPI backend on a laptop; not the primary path for this demo. |
| Production | Not yet provisioned — no prod AWS account exists yet (`docs/DEBUGGING.md` §1: "prod does not exist yet"). Do not build a hardcoded prod URL; leave it as a documented placeholder until real infrastructure exists. |

**Known consequence of HTTP-only backend:** a page served over HTTPS cannot call the ALB directly
— the browser blocks it as mixed content. **Revised 2026-10-30**: the deployed site is now HTTPS
(CloudFront, §11), which works only because the build uses the relative `VITE_API_BASE_URL=/api/v1`
and CloudFront's `/api/*` behaviour proxies that to the ALB over HTTP server-side — the same idea as
the Vite dev proxy below. Any *other* HTTPS hosting must do the same (or wait for backend TLS);
never point an HTTPS-served build at the absolute `http://` ALB URL.

**CORS:** the backend's `CORS_ALLOWED_ORIGINS` must include whatever origin this frontend runs on
(e.g. `http://localhost:5173` for Vite's default dev port). That setting lives in the **backend**
repo's Helm values (`docs/DEBUGGING.md` §11 "Changing a non-secret config value") — it is out of
this repo's control. If API calls fail with a CORS error in the browser console (not a 401/403,
which come from missing/invalid auth, but a CORS preflight failure with no response body at all),
that is the backend team's config to fix, not something to work around here — **except for local
dev**, where `vite.config.ts`'s `server.proxy` (added 2026-07-29) sidesteps it entirely: the
default `.env.development` sets `VITE_API_BASE_URL=/api/v1` (a relative path), so the browser only
ever calls same-origin `http://localhost:5173/api/...`, and Vite's own dev server proxies that
request to the real backend **server-to-server** — CORS is a browser-only mechanism and never
applies to that hop, the same reason `curl`/Swagger UI were never affected by it. This is a
dev-only convenience, not a real fix: it doesn't help a real hosted/deployed build of this app
(no dev-server proxy exists there), so a genuine deployment still needs the backend's
`CORS_ALLOWED_ORIGINS` updated for real. See `.env.example` for how to switch back to calling the
backend directly (bypassing the proxy) if that's ever needed for testing.

**Related, likely to surface next**: the document upload step (`FileDropzone` → direct-to-S3
upload) is a *separate* cross-origin request straight from the browser to the S3 bucket
(`relentless-ai-platform-documents-dev`), which needs its **own** S3 bucket CORS configuration
(distinct from the backend's `CORS_ALLOWED_ORIGINS`) to allow `POST` from this app's origin. Not
yet hit/confirmed against the real backend — flag it here so it isn't mistaken for a repeat of the
same bug if/when it comes up.

---

## 4. Authentication

- Login is backend-mediated (ADR-0003 in the backend blueprint) — this frontend never talks to
  Cognito directly. `POST /api/v1/auth/login` returns `{ access_token, token_type, expires_in }`.
- **Token storage: `sessionStorage`**, via a React context (`src/auth/AuthContext.tsx`) —
  **revised 2026-08-11** at the project owner's explicit request. The original design (still worth
  knowing the reasoning behind) was in-memory-only — never `localStorage`, never `sessionStorage`
  — to minimise XSS exposure, at the cost of losing the session on every refresh. That trade-off
  turned out to be too disruptive in practice, so the session (access token, its real
  `expires_in`-derived expiry, and the fetched `UserProfile`) is now persisted to `sessionStorage`
  on login and restored on mount if not yet expired — a deliberate middle ground: it survives a
  page refresh, but still clears when the tab/window closes (unlike `localStorage`), and a
  client-side timer calls `reportSessionExpired()` the moment the real expiry passes rather than
  leaving a dead token sitting in storage. If this ever needs to survive a full browser restart
  too, that's a further, separately-confirmed step up to `localStorage` — don't make that change
  without asking, since it widens the XSS exposure window further still.
- **Refresh tokens (added 2026-11-06, demo guide §4 "Staying logged in").** Login also returns a
  30-day `refresh_token`; `POST /api/v1/auth/refresh` (no `Authorization` header) swaps it for a
  new access token in the login response's shape. It's stored next to the access token in the
  same `sessionStorage` session (not `localStorage`, per the point above). `AuthContext` renews
  ~5 minutes before `expires_in` runs out; `apiFetch` (`api/client.ts`) also refreshes once on any
  401 and retries the request, sharing one in-flight refresh between concurrent 401s
  (`refreshSession`). "Your session has expired" shows only when the refresh itself is rejected.
  A restored session whose access token has already expired is kept and renewed, not dropped.
  Without a refresh token (none returned), the old behaviour applies: the session ends at expiry.
- **No first-Super-Admin bootstrap endpoint.** Per `docs/DEBUGGING.md` §5, the first Super Admin
  is created by the backend team running `kubectl exec ... python -m app.scripts.bootstrap_super_admin`
  directly against the cluster — this frontend cannot create one. **A Super Admin account must
  already exist before this app's login screen is useful for the "Invite User" step of the demo.**
  Confirm credentials exist before a demo/dev session; this is not something to build around.
- Logout: call `POST /api/v1/auth/logout-event` with `{ refresh_token }` (records the logout and
  revokes the refresh token; the access token stays valid until it expires) **and** clear both
  stored tokens/context. Both steps are required — see the demo
  guide §2a/§4 for why (a stray `Authorization` header from a discarded session causes confusing
  403s on the next screen, e.g. when switching from the Super Admin account to the invited user's
  account mid-demo).
- **Account management — added 2026-09-07** (demo guide §2b/§2c): three distinct password/role
  actions, not to be confused with each other.
  - **Reset Password** (`POST /api/v1/users/{userId}/reset-password`) — an admin action a Company
    Admin (own company users only) or Super Admin (any user) performs on someone *else's*
    account. Sets a brand-new temporary password and emails it directly; the response never
    contains it, so the UI only ever shows a confirmation toast. The endpoint wrapper and mutation
    hooks (`resetUserPassword` in `users.ts`, `useResetBrokerPassword`/`useResetUnderwriterPassword`
    in `useCompanyBrokers.ts`/`useCompanyUnderwriters.ts`) exist and work, but the "Reset password"
    button itself is **deliberately hidden** on "Manage Brokers"/"Teams" as of 2026-09-07 (project
    owner request — not ready to demo yet). Don't re-add the button without confirming first; the
    plumbing is intentionally left in place for whenever it's turned back on.
  - **Change Role** (`PATCH /api/v1/users/{userId}` with `{ roles: [role] }`) — same authority as
    Reset Password (`canManageUserAccount` in `useAuth.ts`: Company Admin own company, or Super
    Admin any user) — stricter than the existing `canInviteBroker`/`canInviteUnderwriter` checks
    that gate Activate/Deactivate: an Underwriter can activate/deactivate a Broker but may **not**
    change their role.
  - **Change Role** (`PATCH /api/v1/users/{userId}` with `{ roles: [role] }`) — same authority as
    Reset Password (`canManageUserAccount`). Single-role-per-user (ADR-0002), so this replaces the
    user's one role rather than adding to it. `useUpdateBrokerRole`/`useUpdateUnderwriterRole`,
    same two screens; the role picker deliberately excludes `super_admin` (CLAUDE.md §8 — don't
    render an action a role can't perform on a company-scoped screen that Super Admin never
    reaches anyway).
  - **Change My Own Password** (`POST /api/v1/me/change-password`) — self-service, any logged-in
    user, on themselves only, requires `current_password`. No refresh-token/re-login needed on
    success. `useChangeMyPassword`/`ChangePasswordModal` (`src/features/account/`), reachable from
    a "Change password" button in `AppShell.tsx`'s header next to Log out. Genuinely different
    from Reset Password — this one only works for a user who can already log in; a locked-out
    user still needs an admin to use Reset Password first.

---

## 5. UI/copy rules

- **Never say "Company"**: the brief requires the UI never uses the word "Company" anywhere in
  copy — only "User" / "Invite User" / "Users". The underlying API resource is still `Company`
  (`POST/GET /api/v1/companies`) — **do not rename or restructure the request/response shape**,
  only relabel in the UI layer. **Settled 2026-08-14**: for the Super Admin's company-creation
  ("Invite User") flow specifically, `name` → "Organisation Name" and `email` → "Organisation
  Email" (`InviteUserModal.tsx`, `inviteUserSchema.ts`, and the Users list table headers in
  `UsersListPage.tsx`) — clearer than the generic "User Name"/"User Email" since this form creates
  a tenant, not an individual person. **Settled 2026-08-14 (same day)**: the action's own
  button/modal title also moved from "Invite User" to "Create Organisation" (`UsersListPage.tsx`'s
  header/empty-state buttons, `InviteUserModal.tsx`'s modal title and submit button, and the
  related error copy) for the same reason — it creates a tenant, not an individual user account.
  The success-state copy ("... has been invited") and the "Accept-invitation link" field are left
  as-is, since the call genuinely does auto-invite the new tenant's first Company Admin. This is
  scoped to that company-creation context only: the separate broker-invite flow
  (`src/features/brokers/`, inviting an individual person by email to an existing company) keeps
  its own "Invite broker"/"Broker email" wording and is unaffected. The screen name itself
  ("Users" page title) is unchanged. This relabeling happens at the presentation
  layer only (component copy/labels), never in variable names that map to the API contract, to
  avoid the two drifting apart silently.
- **Always use British English**: all user-facing copy (labels, buttons, headings, error/empty
  states, toasts, alt text) and all prose in this repo's own docs (this file, `PROGRESS.md`,
  `README.md`) must use British spelling — e.g. "organisation" not "organization", "colour" not
  "color", "licence" (noun) not "license", "behaviour" not "behavior", "-ise"/"-yse" endings
  (e.g. "authorise", "analyse") not "-ize"/"-yze". This applies to copy and documentation
  prose only, never to code-level identifiers that must match external contracts —
  `openapi-phase1.yaml` field/schema names (e.g. `company.name`, request/response keys), npm
  package names, CSS/Tailwind class names, and any third-party API's own vocabulary stay exactly
  as that contract defines them, even where American spelling is baked in. When in doubt, spell
  the way a UK insurance underwriter would.

---

## 6. Project structure

```
src/
├── config/
│   └── env.ts              # THE single API base URL config point (§3)
├── api/
│   ├── client.ts             # fetch wrapper: attaches Authorization header, parses errors
│   ├── types.ts               # THE domain-type alias layer (§2) — import types from here, not generated/
│   ├── generated/
│   │   └── types.ts          # openapi-typescript output — regenerate, don't hand-edit
│   └── endpoints/             # one file per resource area, thin wrappers around client.ts
│       ├── auth.ts            # login/getMe/logout-event + changeMyPassword (§4, added 2026-09-07)
│       ├── users.ts           # companies + invitations endpoints (§5 relabeling happens above this layer);
│       │                      # also resetUserPassword/updateUserRole (§4, added 2026-09-07)
│       ├── submissions.ts     # also comments/timeline (§6c) — reuses the submission resource, no separate module
│       ├── documents.ts
│       ├── aiReviews.ts
│       ├── reports.ts
│       ├── notifications.ts   # added 2026-08-19 — bell icon (§5b)
│       ├── riskScoring.ts     # added 2026-10-30 — Haulage Fleet Risk Scoring (§12); internal roles only
│       ├── factFinderComparisons.ts # added 2026-11-06 — Fact Finder Checker (demo guide §6e); internal roles only
│       └── brokers.ts         # added 2026-09-10 — Broker Directory CRUD (§7); consumed by
│                               # features/brokers/, NOT a separate feature (folded back in
│                               # 2026-09-11) — the broker-User invite/activate endpoints stay
│                               # in users.ts, unaffected
├── auth/
│   ├── AuthContext.tsx        # in-memory token + UserProfile state (§4)
│   ├── useAuth.ts
│   └── RequireRole.tsx        # route guard by role
├── features/                   # one folder per screen/workflow area, feature-based (not type-based)
│   ├── login/
│   ├── accept-invite/
│   ├── users/                  # Super Admin "Users" list + "Invite User"
│   ├── account/                 # self-service Change Password (§4, added 2026-09-07) —
│   │                            # ChangePasswordModal.tsx, mounted from AppShell.tsx
│   ├── dashboard/               # Built against the enriched GET /submissions (§5a).
│   │                            # SubmissionsBrowser.tsx (filter tiles + table) backs SubmissionsPage.tsx
│   │                            # (`/submissions`). The dashboard itself shows figures and charts
│   │                            # (analytics/, 2026-11-04): counted in the browser from every
│   │                            # submission (useAllSubmissions → dashboardMetrics.ts), plain-SVG
│   │                            # charts in charts.tsx — no chart library
│   ├── notifications/           # bell icon (§5b, added 2026-08-19) — NotificationBell.tsx + its hook
│   ├── brokers/                 # "Manage Brokers" — ONE combined list/ONE "Broker" picker (§7),
│   │                            # sourced entirely from GET /brokers (api/endpoints/brokers.ts) —
│   │                            # every broker, login-capable or not, keyed off Broker.login_allowed.
│   │                            # One entry point, "Add Broker" (AddBrokerModal.tsx; its "Grant
│   │                            # login" toggle covers what a separate "Invite Broker" used to).
│   │                            # A brief 2026-09-10 session split this into two screens/pickers
│   │                            # and a three-source client merge; both reverted 2026-09-11 — see
│   │                            # useCompanyBrokers.ts's own doc comment.
│   ├── comparison-workspace/       # "Fact Finder Checker" (renamed from "Comparison Workspace" 2026-11-09; demo guide §6e, ADR-0010): Fact Finder
│   │                            # comparisons, their own records (never submissions). List, New comparison
│   │                            # (details + the one Fact Finder upload, then runs), comparison page (run → report). Internal only
│   └── submission-workspace/   # the guided Upload → Analyze → Review → Approve → Publish flow, plus
│                                # CommunicationThread.tsx (§6c, added 2026-08-19). Risk Scoring (§12):
│                                # steps/RiskScoringStep.tsx, risk-scoring/ (its sub-components +
│                                # riskScoringModel.ts), riskScoringGate.ts, hooks/useRiskScoring.ts;
│                                # print page in report-view/RiskScoringReportPage.tsx
├── components/                 # shared, presentational-only: Button, Card, StatusPill, Modal,
│                                # Spinner, MarkdownRenderer, FileDropzone, PollingBanner, Stepper,
│                                # ActivityTimeline (added 2026-08-19 — read-only GET .../timeline
│                                # list, shared between CommunicationThread.tsx and the dashboard's
│                                # "View activity" modal)
├── hooks/
│   └── usePollUntil.ts         # thin wrapper around TanStack Query's refetchInterval + stop condition
├── lib/
│   └── utils.ts
├── routes/
│   └── router.tsx
└── styles/
    └── index.css
```

Conventions:

- **Feature-based, not type-based** folders under `features/` — each screen/workflow owns its
  components, hooks, and query logic together. Shared, truly generic UI lives in `components/`.
- **API calls never happen directly inside a component.** Every endpoint call goes through
  `api/endpoints/*.ts`, wrapped in a TanStack Query hook (e.g. `useSubmission(id)`,
  `useCreateSubmission()`) defined alongside the feature that uses it. This keeps `client.ts` the
  single place auth headers/error handling/base URL are applied.
- **Types come from `src/api/types.ts`**, not `src/api/generated/types.ts` directly. The spec
  (`openapi-phase1.yaml`) marks almost no properties `required`, so the raw generated output makes
  nearly every field optional even though a real response always has them populated — `api/types.ts`
  strips that optionality once (`DeepRequired`, response types only; request types are left as-is
  since their optionality is real) so the rest of the app isn't scattering `?? fallback`/optional
  chaining everywhere. Don't hand-write a parallel interface for something the spec already
  defines — alias/compose from `components["schemas"]` in `api/types.ts` instead.
- **Visual language — the reference project's design system** (`../cc-poc-frontend`,
  `packages/ui`), ported 2026-11-02 on top of the 2026-10-30 colour adoption. Both portals share it.
  - **Tokens:** `src/styles/tokens.css`, mapped in `tailwind.config.js` as
    `rgb(var(--x-rgb) / <alpha-value>)`. **Light mode only**: the project owner confirmed there
    will be no dark mode. Every token is a fixed colour, with the reference's `color-mix()` tints
    and callouts pre-computed. Don't reintroduce runtime `color-mix()`: where a browser lacks it,
    every token colour silently falls back to black and white. New UI uses the semantic names only:
    - surfaces and text: `bg-bg-elevated`, `bg-bg-elevated-2`, `bg-fill`, `text-label`,
      `text-label-secondary`, `border-separator`;
    - accent: `bg-accent-fill`, `text-accent-text`, `bg-tint-accent`;
    - tones: `bg-tint-{green,orange,red,indigo}`, `bg-callout-*`, `text-*-text`;
    - type scale: `text-large-title`, `text-title-1/2/3`, `text-headline`, `text-body`,
      `text-callout`, `text-subheadline`, `text-footnote`, `text-caption`;
    - radii and shadows: `rounded-control`/`card`/`sheet`, `shadow-card`/`float`/`raised`.
    Tailwind's own palettes still exist, but don't reach for them in new UI.
  - **Plain white backgrounds (client request, 2026-11-02):** no grey panels behind text and no
    canvas dot grid or glows (`CanvasBackdrop` renders nothing). A panel that needs to stand
    apart gets white with a `border-separator` edge, never `bg-bg-elevated-2` or a grey fill.
  - **Keep the report palette separate:** the `brand`/`navy`/`report-*` scales stay only for the
    report documents and their print CSS. Never restyle those through the tokens.
  - **Class composition:** `cx` (`lib/utils.ts`) runs through `cn` (`lib/cn.ts`, tailwind-merge
    taught the custom scales), so a passed `className` overrides a component's default.
  - **Shell:** `AppShell` is the reference split view: a 240px sidebar from `lg`, a slide-over
    drawer below that. Revised 2026-11-04 from the project owner's mock-ups:
    - Sidebar top: the brand, **Cover Compass Go** (2026-11-10, replacing the haulage app's
      "Rrelentless"), "Cover" in dark navy and "Compass Go" in the wordmark's blue, over "Broker
      Platform", beside the compass icon (`public/cover-compass-icon.png`; a 64px copy is `public/favicon.png`), with
      the notification bell beside it. The `logo`/`logo-deep` burgundy tokens are now unused. The logo and name are
      one component, `components/layout/BrandLogo.tsx`, also used on the sign-in and invitation
      pages (`AuthLayout`, 2026-11-05) — change the brand there, not in either page.
    - Nav in two groups (order revised 2026-11-09): "Operations & Underwriting" (Dashboard, Risk
      Scoring Workspace, Fact Finder Checker, Submissions, then Fleet Rating Engine greyed out and
      not clickable — no page of its own yet) and "People & Access" (Manage Brokers, Teams &
      Permissions). Role-gated exactly like the routes; a Broker sees Dashboard and Submissions only.
      New Submission is no longer in the sidebar (2026-11-09); the Dashboard's "New Submission"
      button starts one, and Dashboard stays lit on that page.
    - Fact Finder Checker (`/fact-finder-checker`; added 2026-11-06 as "Comparison Workspace",
      renamed 2026-11-09, old addresses redirect; demo guide §6e) is **switched off for live**
      (`FACT_FINDER_CHECKER_ENABLED = false` in `comparisonModel.ts`, 2026-11-09): greyed out in
      the sidebar and every address redirects to the dashboard. Flip the constant when it's ready.
    - Risk Scoring Workspace (`/risk-scoring`, 2026-11-05, internal roles only) is the Submissions
      table narrowed to the Risk scoring stage (`isAtRiskScoringStage` in `submissionRowModel.ts`,
      the same rule as the Stage column), without the filter tiles. Submissions still lists
      everything, these included.
      A submission opened from it gets the **Risk Scoring workflow** stepper (2026-11-06): Upload
      documents → Risk Scoring → "Risk score approved" (done once the assessment is `approved`;
      no screen of its own). Opened from Dashboard or Submissions, the same submission keeps the
      full VRI stepper. Generate VRI switches the open page to the full stepper and records
      Submissions as the list it came from (`DocumentUploadWorkspace.tsx`, `RISK_SCORING_WORKFLOW_STEPS`).
      Its header has a "New Risk Score" button (2026-11-09) to its own page, `/risk-scoring/new`
      (`NewFleetSubmissionPage` with `riskScoring`): titled "New risk score", "How it works" lists
      only the three Risk Scoring steps, no manual entry, and the new risk opens in the Risk Scoring
      workflow with Back returning to this list. The sidebar keeps Risk Scoring Workspace selected
      there. The general New Submission page resets the remembered list away from Risk Scoring, so
      the full workflow shows.
    - Foot: the signed-in user as a card with a Log out icon, then Change password.
    - **No top toolbar from `lg`**, so pages start at the top; below `lg` a toolbar holds the menu
      button, the app name and the bell.
  - **Layout patterns:**
    - Home pages open with `HeroBand` + `PageHeader` (`components/layout/PageHeader.tsx`).
    - Detail pages (`WorkspaceLayout`): the title and "Activity & messages" on the page itself,
      then "Where it stands" as a banner and the stepper in its own `Card`. The back link shows
      below `lg` only; from `lg` the sidebar is the way back. Both point at the list the
      submission was opened from (Dashboard, Submissions or Risk Scoring Workspace,
      `lib/lastSubmissionList.ts`, 2026-11-05), and the sidebar keeps that item selected.
    - Sign-in and invitation pages use `AuthLayout`: a navy brand panel with the workflow points
      from `lg`, beside one card on the light canvas.
    - Pages use the full content width; the shell's side gutter is the only horizontal space.
      Don't cap a page with `max-w-*` (project owner, 2026-11-02: no large left/right margins).
      Only the printable report documents keep their own page width.
  - **Colour comes from section hues, as in the reference.** `SectionTitle`, `Disclosure` and
    `KeyFigure` take a `hue`: `accent`, `teal`, `plum` or `coral`. `SpotlightCard` gives a hue
    edge and a wash. A hue marks the kind of section and is never a status. Give each section its
    own hue rather than making everything blue.
  - **Components** (`src/components/`, ported from the reference — reuse, don't hand-roll):
    - Controls: `Button`, `IconButton`, `SegmentedControl`, `Checkbox`, `RadioGroup`, `Switch`.
    - Content: `Card`, `Callout` (`Alert` wraps it), `Disclosure`, `InsetGroupedList`/`Row`,
      `DataTable`, `ProgressBar`, `Avatar`.
    - Headings and dashboard widgets: `SectionTitle`, `NumberBadge`, `FigureTile`, `HeadlineTile`,
      `AttentionFlag`.
    - Workflow: `StatusTimeline`, `Stepper`, `Tabs` (page-level tabs on Radix, added 2026-11-03 for
      Risk Scoring; `SegmentedControl` stays for sub-views inside a panel).
    - Turn indicators: `TurnPill`, `WhereItStands`.
    - Dialogs and floating surfaces: `Modal` (the reference Sheet; use `ModalActions` for the
      footer bar), `Popover`, `Menu`, `Tooltip`, `Inspector`, toasts (`useToast`, for
      confirmations only — errors stay inline).
    - Fields and upload: `TextField`, `TextArea`, `Select`, `FileDropzone`, `UploadList`.
      All field styling lives in `components/fieldStyles.ts` (`controlClasses`, `FIELD_HEIGHT`).
      Any raw `<input>` must use those too, never hand-written classes.
    - Feedback and empty states: `PlainError`, `ConfirmationPage`, `EmptyState`.
  - **Icons:** `lucide-react` at stroke 1.75. The old hand-drawn `components/icons/` are gone.
  - **Status colours:** one per stage, in `StatusPill.tsx`'s table. Each pill pairs its colour
    with a glyph:
    - grey: draft;
    - sky: with underwriting;
    - indigo: risk scoring;
    - violet: the system working (`PollingBanner` too);
    - amber: needs attention;
    - teal: approved;
    - green: done;
    - red: declined or failed;
    - slate on white: waiting on someone else.
    Don't reuse violet or the accent blue for anything else that could read as a status.
  - **Whose turn:** `TurnPill`/`WhereItStands` show whose turn it is, derived only from real API
    state:
    - the dashboard row uses `features/dashboard/submissionRowModel.ts`;
    - the workspace uses `features/submission-workspace/whereItStands.ts`.
    These are presentation only and never gate an action.
  - **Buttons by meaning:**
    - `primary`: your next step;
    - `tinted`: important but secondary;
    - `secondary`: neutral actions such as Cancel or Close;
    - `plain`: a quiet row action;
    - `confirm` (green tint): open or confirm something finished;
    - `destructive`: red tint;
    - `destructive-plain`: red text, for removing from a list.
    The old names `outline`/`danger`/`success`/`successSoft` remain as aliases only.
- **Polling** uses the `pollUntil` pattern documented in the demo guide §12, implemented once as
  `usePollUntil` and reused for every polling point (virus scan status, AI review status, and —
  Risk Scoring portal only, §12 — the risk assessment every 3s while `processing`; and the Fact
  Finder comparison every 3s while `processing`, demo guide §6e). Report
  status changes are **never** polled — every report-lifecycle call (`select`/`PATCH
  sections`/`approve`/`reject`/`publish`) returns the updated `Report` synchronously; just
  re-render from that response.

---

## 7. Known gaps in the API — do not build around these as if they exist

Carried forward from the demo guide's own "Not Supported by the Current API" list, plus one item
from `docs/DEBUGGING.md`. Treat all of these as constraints to design around and flag in the UI
where relevant, not problems to silently solve with invented frontend logic:

- No first-Super-Admin bootstrap via the API — provisioned out-of-band (§4).
- No access-token revocation — `logout-event` revokes the refresh token only (§4).
- No dedicated "first AI analysis" endpoint — `POST .../ai-reviews/retry` is the only trigger, for
  first and subsequent runs alike. Label the button "Run AI Analysis" in the UI regardless of the
  endpoint's literal name.
- No polling/GET for a single `AIAnalysisResult` by id, and no webhook/SSE push anywhere in this
  API — poll `GET .../ai-reviews` instead, and treat "never reached `generated`" as the only
  failure signal (there's no explicit `failed` value surfaced through that list endpoint). **This
  no longer blocks getting at the raw `structured_summary` JSON, though** — see the entry below;
  it's reachable a different way, once a report has been selected.
- No documented maximum upload file size.
- **Resolved 2026-07-29 (ADR-0004, "open workflow RBAC for the POC phase")**: `openapi-phase1.yaml`
  and `FRONTEND_CLIENT_DEMO_GUIDE.md` were updated so that **any company user (Broker, Underwriter,
  or Company Admin) can now single-handedly walk the entire submission → upload → AI analysis →
  report → approve → publish workflow for their own submission**, not just Company Admin. This also
  resolved the previous `broker_id` ambiguity: omitting `broker_id` on `POST /submissions` now
  resolves it to the calling user's own user id, for any role — the throwaway-Broker-invite
  fallback this frontend previously built for that gap has been removed (`submissions.ts`). Super
  Admin still can't create a submission (no company context) and never reaches this part of the UI
  (`RequireRole` on `/dashboard`/`/submissions/:id` already excluded Super Admin from day one).
- `structured_summary` on an `AIAnalysisResult`/`AIReview` is only populated when
  `document_storage=s3` **and** real PDF bytes were uploaded — confirmed this deployment runs with
  S3-backed storage, so real structured output is expected. It is still `null`-able (e.g. non-PDF
  documents, or nothing extractable) — the UI must handle both the populated and `null` case
  gracefully, never assume it's always present.
- **Resolved 2026-07-30 — `structured_summary` is now reachable as raw JSON, not just Markdown
  prose.** Previously the only place this data reached the frontend at all was pre-rendered into
  `sections[].content` server-side (no `GET` for a single `AIAnalysisResult` by id existed to fetch
  it directly). The backend now also returns it as `Report.structured_summary` — present (though
  `null`-able) on every endpoint that returns a `Report` (`select`, both report `GET`s,
  `update_section`, `publish`). `src/api/types.ts`'s `StructuredSummary` type models its shape
  (hand-authored — the OpenAPI schema only declares `additionalProperties: true`, an intentionally
  loose bag, same as `AIAnalysisResult.result`). `ReportDocument.tsx` renders it via
  `StructuredSummarySections.tsx` as bespoke cards/tables matching the reference report's styling
  — **in addition to**, never instead of, the Markdown `sections[]`: `structured_summary` always
  reflects the *original* AI extraction behind `created_from_ai_review_id`, while `sections[]` is
  the only underwriter-editable/approvable content (`SectionEditor` edits `sections[]`, never
  `structured_summary`), so it remains the source of truth for what was actually approved.
- **Resolved 2026-07-30 — every section of the client's target VRI report format is now backed.**
  `structured_summary` (see the demo guide §13's mapping table) covers `applicant`,
  `additional_drivers`, `vehicle`, `driving_history`, `claims`, `risk_findings`, `next_steps`,
  alongside the original 8 flat fields, **plus** `decision`/`fact_finder_checklist`/`pricing` added
  in the immediate follow-up that closed the remaining fact-finder-checklist/itemised-pricing gap.
  `StructuredSummarySections.tsx` renders all of them (`DecisionSection`, `ApplicantHouseholdSection`,
  `VehicleSection`, `DrivingHistorySection`, `ClaimsSection`, `FactFinderChecklistSection`,
  `RiskFindingsSection`, `PricingSection`, `NextStepsSection`) via `ReportDocument.tsx`. **Caveat:**
  `fact_finder_checklist`/`pricing` (and `decision`) are LLM output following a fixed rule set given
  in the prompt (matching the client's own reference sample), not a validated deterministic
  rating/rules engine or a real versioned compliance-template lookup — render them normally (the
  client's own reference report already frames the whole VRI as indicative, not a formal quote),
  just don't present the figures as validated/audited in any surrounding copy. Every field
  (including nested objects/arrays) can independently be `null`/absent — the UI must degrade
  gracefully per-field, not assume a fully-populated object, and must never fabricate numbers to
  visually match the client's reference report.
- The self-hosted AI provider is a deterministic stub in this deployment (`SELF_HOSTED_AI_ENDPOINT`
  unset — `docs/DEBUGGING.md` §5). If the demo ever exposes provider selection, don't be surprised
  by canned-looking self-hosted output; it isn't a bug.
- **Resolved 2026-08-25 — `useRetryAiAnalysis` no longer hardcodes `force_provider: "bedrock"`.**
  The self-hosted provider (a `llama.cpp`-served Llama-3.2-1B-Instruct model, ADR-0007) is now
  actually live in this deployment, so the original workaround (forcing Bedrock on every call
  because `"auto"` routing resolved to an unusable self-hosted stub) no longer applies.
  `useRetryAiAnalysis` (`useAiWorkflow.ts`) now takes the `AIProvider` chosen in the UI as its
  mutate variable and forwards it as `force_provider` verbatim — no `override_reason` needed on
  `retry` itself (only the dedicated `force-provider` endpoint for re-running an *existing* review
  requires one when moving away from `auto`). `AnalyzeStep.tsx` exposes this as a `Select` next to
  the "Run Analysis" button (Bedrock / Self-hosted / Auto, defaulting to Bedrock), with a caveat
  note shown when Self-hosted is picked: extraction reliability on self-hosted is still a real,
  open issue (~67% success with the temperature-0.7 sampling now used, occasionally an empty
  result — not a frontend bug), so Bedrock stays the reliable default and self-hosted is
  opt-in rather than the other way round. `ReviewStep.tsx`'s report header renders
  `report.ai_provider_used` as a `StatusPill` with a "(private processing)" suffix when it's
  `self_hosted`, per the demo guide §7's own UX recommendation.
- **Changed 2026-08-31 — "AI" removed from workflow copy; provider picker relabelled; self-hosted
  reliability caveat updated for a model upgrade.** Three separate, same-day changes:
  1. Client-facing copy no longer uses the word "AI" anywhere in the workflow (project owner
     request — the term didn't read as trustworthy/clear to the client). `AnalyzeStep.tsx`'s
     provider `Select` label changed from "AI provider" to "Processing method"; its
     `PROVIDER_OPTIONS` labels changed from "Bedrock (cloud)"/"Self-hosted (private processing)"
     to **"Standard processing"/"In-house processing"** — plain, non-technical names a client
     understands without needing to know what "Bedrock" or "self-hosted" mean. The same two labels
     are now applied wherever `report.ai_provider_used` is rendered via `humanizeStatus`
     (`lib/utils.ts`'s `STATUS_LABEL_OVERRIDES`, the same mechanism already used to relabel
     `ai_processing`/`ai_completed` submission statuses) — this is what drives `ReviewStep.tsx`'s
     report-header `StatusPill`, which also dropped its now-redundant "(private processing)"
     suffix since the label itself says it. `ChooseEntryMethodStep.tsx`'s two "AI Orchestration"
     mentions, `NotificationBell.tsx`'s `report_ready` notification text ("AI analysis is ready to
     review" → "Analysis is ready to review"), and `SelfHostedInferenceToggle.tsx`'s Super
     Admin-only GPU toggle heading/body/error copy were reworded the same way. **Underlying API
     values are unchanged** — `bedrock`/`self_hosted` (the `AIProvider` type), `force_provider`,
     endpoint names, etc. This is presentation-layer relabeling only, the same precedent as the
     "never say Company" rule (§5) — don't let the two vocabularies drift into being treated as
     the same thing when reading old code comments that still say "Bedrock"/"self-hosted"/"AI".
  2. `AnalyzeStep.tsx`'s "Run Analysis" button is now disabled outright (not just warned) when
     In-house processing is selected and `GET /self-hosted-inference/status` reports it's off —
     previously the amber warning showed but the button stayed clickable, so a user could still
     kick off a run that would fail only after the full 10-minute poll timeout.
  **Picker hidden 2026-11-06** (project owner: only Standard processing is used for now, and the
  choice confused users): `SHOW_PROCESSING_METHOD_PICKER = false` in `processingProviders.ts`
  hides it on both Run VRI Analysis and Risk Scoring, so every run uses "bedrock". The options
  and In-house plumbing are kept; flip the constant to bring the picker back.
  3. The self-hosted model deployed has since been upgraded to **Llama-3.1-8B-Instruct**,
     superseding the Llama-3.2-1B-Instruct/~67%-success figures in the entry above. Confirmed by
     the project owner against one real submission
     (`0ccf2b35-172f-4a97-8b7d-0b17cfbc72fb`) to produce results comparable in accuracy to
     Bedrock — `AnalyzeStep.tsx`'s caveat text was softened accordingly, dropping the "extraction
     is currently less reliable"/"occasionally returns an empty result" framing. **This is one
     confirmed observation, not a re-measured statistic** — no new success-rate percentage has
     been established, so don't invent one if asked to cite a number here; if a real one is ever
     measured, record it here rather than guessing.
- **Virus scanning defaults new documents straight to `virus_scan_status: "clean"`** in this dev
  deployment (confirmed 2026-07-29, after an earlier session found uploads stuck on `pending`
  indefinitely — see `PROGRESS.md`). The frontend's polling/gating logic (`useDocuments.ts`,
  `workspaceSteps.ts`) doesn't assume any particular delay, so this needed no code change — but it
  does mean the `infected` alert path (`UploadStep.tsx`) can't currently be exercised end-to-end
  against this deployment. Don't "fix" the missing pending/scanning delay if you notice it; it's
  this environment's real scanning being effectively disabled, not a frontend bug.
- Backend is HTTP-only, no TLS yet (§3) — a real constraint on how/where this frontend can be
  hosted for a demo.
- **No "cancel invitation" endpoint.** `InvitationStatus` is only `pending | accepted | expired` —
  there's no way to revoke a sent invite before it's accepted. "Manage Brokers"
  (`src/features/brokers/BrokersListPage.tsx`) therefore only offers **Resend invite** (re-calls
  `POST /users/invite` for the same email — a real, working action) and deliberately has no Cancel
  button, rather than faking one. Confirmed with the project owner 2026-08-13; revisit if a cancel
  endpoint is ever added.
- **`POST /submissions/{id}/request-additional-documents`'s response has no field for the typed
  `reason`.** Wiring up "Request more documents" as a distinct action from declining a report
  (`ReviewStep.tsx`/`RequestDocumentsModal.tsx`, added 2026-08-13) surfaced that the reason text
  isn't retrievable again after the call returns — there's no comments/audit UI in this app to
  persist it either. The broker's dashboard/workspace shows a generic "more documents requested"
  state (`Submission.status === "documents_pending"`, the one value of the 11-state lifecycle this
  frontend now genuinely advances itself), not the specific reason. Don't build a "why" display for
  this without a real place to read it back from.
  **Resolved 2026-08-19**: the backend now writes `reason` as a real `SubmissionComment`
  (`comment_type: additional_documents_request`), readable via the new `GET .../comments` and the
  enriched `GET .../timeline` (demo guide §6c). `CommunicationThread.tsx` (mounted in
  `DocumentUploadWorkspace.tsx`, both roles) now renders that reason — and any reply — as a real
  chat-style thread, and `UploadStep.tsx` auto-links a reply's document batch to the open request
  via `responds_to_comment_id`. The dashboard's own generic status handling is unaffected; this
  just adds a real place to read/write the "why" that didn't exist before.
- **Fixed 2026-08-13 — `documents_pending` was a permanent dead end.** No endpoint ever clears
  `documents_pending` back off (see above), but `workspaceSteps.ts`'s `deriveCurrentStep` used to
  treat it as an unconditional override, forcing the underwriter/Company Admin's workspace to
  "upload" and — since `deriveCompletedSteps` derives completed/reachable steps from that same
  return value — making analysis/review/publish permanently unreachable from then on, even once
  the requested document was actually uploaded and clean. `deriveCurrentStep` no longer reads
  `submissionStatus` at all; it's purely the same document/AI-review/report signals as everywhere
  else, so the workflow naturally advances again the moment a clean document exists.
  `documents_pending` is instead surfaced as a non-blocking banner (`DocumentUploadWorkspace.tsx`)
  with a "Go to Upload" jump. `deriveStatusLabel`'s dashboard "More documents requested" label is
  untouched by this fix and shows whenever `submissionStatus === "documents_pending"`, regardless
  of `step` — a same-day follow-up briefly made it conditional on `step === "upload"` (to hint
  that the broker had responded) and that broke the common case where the request lands on top
  of an already-clean, already-analysed document set: `step` skips past "upload" there, so the
  label silently stopped showing at all even with nothing new uploaded yet. Reverted; there is
  still no way to show "the broker has responded" more precisely than the raw status without a
  real timestamp/audit signal, and no comment/reply text either (the reason gap above still
  applies). **A second same-day regression from that same revert**: since `documents_pending`
  and `published` are both permanent (neither ever clears), a submission that had documents
  requested at some point and *later* got fully approved and published showed "More documents
  requested" forever instead of "Published". Fixed by checking `report.status ===
  "published"/"locked"` first, before the `documents_pending` check — publish is genuinely
  terminal and must always win once reached. Current precedence in `deriveStatusLabel`:
  **published/locked → documents_pending → derived step-based labels.** Don't reorder this
  without re-deriving why — both permanent-status checks need to coexist without either one
  permanently masking the other.
- **Fixed 2026-08-13 — a Broker could view the client quote before it was published.**
  `ClientQuoteViewPage.tsx` (`/submissions/:id/report/client-quote`, the only report view a Broker
  ever reaches — `ReportViewPage.tsx` auto-redirects them there) rendered `ClientQuoteDocument`
  unconditionally whenever a `Report` existed, with a "hasn't been published yet" warning shown
  above it rather than gating the render itself — so the warning was decorative, not a real gate.
  Unlike `ReportViewPage`'s intentional pre-publish render (internal roles need to see the draft
  while reviewing it — only its PDF/print button is publish-gated there), a Broker never reaches
  any internal review screen, so this page is the only thing standing between them and
  unapproved/unfinalised content. The content now only renders for a Broker once
  `report.status` is `published`/`locked`; the warning copy is also now role-specific (a Broker
  gets a pure wait-for-underwriting message, not a "continue the workflow to review/approve/
  publish" CTA they have no ability to act on).
- **Fixed 2026-08-13 — "Run analysis again" stayed disabled after `documents_pending` was
  resolved by a broker upload.** `AnalyzeStep.tsx`'s `canRerun` only checked
  `reportQuery.data?.status === "rejected"` (at the time, a decline was still recoverable — see
  the entry below for why that's no longer true), so once the underwriter/Company Admin navigated
  back to the Analyze step after requesting (and receiving) more documents, the button was
  disabled — there was no way to fold the newly-uploaded document into a fresh analysis at all.
  `canRerun` now also allows a rerun whenever `submissionQuery.data?.status ===
  "documents_pending"`: a fresh `ai-reviews/retry` run over the updated documents, then
  `ReviewStep`'s existing "Use latest analysis" pulls it into the report as a new version. Same
  known gap as above applies (nothing clears `documents_pending`), so this is permanently
  available once it's been set.
- **Changed 2026-08-13 — declining a report is now a terminal, permanent end state, not a
  recoverable one.** Previously `canRerun`/`ReviewStep`'s action row treated `rejected` the same
  as `documents_pending` — recoverable via a fresh analysis rerun and re-approval (see the entry
  above, as originally written). Confirmed with the project owner this isn't the intended
  behaviour: a decline should end the workflow outright, the same way publish is a terminal state
  — no further analysis, approval, or publishing should ever be possible on that submission again,
  and the broker should see only the decline status/message with nothing further required of
  them. Changed: `AnalyzeStep.tsx`'s `canRerun` no longer includes the `rejected` case (only
  `documents_pending` still permits a rerun); `ReviewStep.tsx` hides
  Approve/Decline/Request-more-documents once `report.status === "rejected"` (previously only
  hidden for `approved`/`published`/`locked`) and hides the "Use latest analysis" banner too;
  `DocumentUploadWorkspace.tsx`'s broker branch stops rendering `UploadStep` once declined. This
  also surfaced (and fixed) the same precedence bug already documented above for
  published/locked vs. `documents_pending`: `workspaceSteps.ts`'s `deriveStatusLabel` and
  `DocumentUploadWorkspace.tsx`'s broker-facing title/banner logic both checked `documents_pending`
  *before* `rejected`, so a submission that ever had documents requested at any point earlier in
  its history would keep showing "More documents requested" forever instead of reflecting a fresh
  decline — same "permanent flag masks another permanent flag" class of bug, same fix shape:
  check `rejected` before `documents_pending`. Current precedence in `deriveStatusLabel`:
  **published/locked → rejected → documents_pending → derived step-based labels.**
- **Changed 2026-08-19 — the dashboard's "Your submissions" table now reads from the enriched
  `GET /submissions` (demo guide §5a, `SubmissionListItem`) instead of the plain `Submission` list
  plus three separate per-row fetches.** `PersonalMotorSubmissionRow.tsx`/`FleetSubmissionRow.tsx`/
  `SubmissionRowShell.tsx`/`useCompanyDirectory.ts` are gone — `SubmissionRow.tsx` alone now
  renders a row straight from the one enriched item (no more per-row `useDocuments`/`useAiReviews`/
  `useSubmissionReport` calls, no more a separate company-directory lookup for the broker's name).
  This is a genuinely different status vocabulary from the single-submission workspace's own
  `workspaceSteps.ts` (`display_status` is the backend's own coarser label, e.g. "Additional
  Documents Required" — not `deriveStatusLabel`'s exact strings), by deliberate choice confirmed
  with the project owner: the dashboard row is only ever an entry point, and clicking through
  always lands on `DocumentUploadWorkspace`'s own truthful, unaffected step derivation regardless
  of what's shown here — so getting the row's exact wording slightly wrong is low-stakes, unlike a
  change to `workspaceSteps.ts` itself (left untouched). `SubmissionRow.tsx`'s `actionLabel`/
  `toneFor` are a best-effort mapping over `report_published`/`report_status`/`status`/
  `document_count`, not a reimplementation of `deriveStatusLabel` — don't try to make the two
  vocabularies match exactly. `useSubmissions.ts` fetches a single `page_size: 100` page (not real
  pagination) — a pragmatic cap for this POC's scale, not a hard product decision.
- **Added 2026-08-19 — Notifications bell** (`features/notifications/`, demo guide §5b): a header
  bell icon backed by `GET /notifications`/`GET /notifications/unread-count`/
  `POST /notifications/{id}/read`. These endpoints already existed in the spec but weren't
  previously documented or built. The unread badge uses a 60s `refetchInterval` — the one new
  polling loop in this app beyond the two CLAUDE.md §6 already names (virus scan, AI review); kept
  deliberately modest since there's still no webhook/SSE push anywhere in this API.
- **Confirmed 2026-08-19 — `SubmissionListItem.last_activity` doesn't update on report approval.**
  It's an opaque backend field (`ActivitySummary`: `occurred_at`/`label`/`actor_name`, no
  event-type discriminator) with no documented guarantee it reflects report-lifecycle changes —
  confirmed it still shows a stale document-request comment after a report has since been approved
  but not yet published. `SubmissionRow.tsx`'s `activityCaptionFor` works around the one
  concretely-reported case (approved-but-not-published) by overriding the caption to "Report
  approved" instead of trusting `last_activity`, the same precedence-order shape as `statusFor`'s
  published/rejected checks — safe here because approval can only happen after any earlier
  document-request comment in this workflow's own sequencing, not a general fix for `last_activity`
  staleness elsewhere (there's no timestamp to reconcile it against `report_status` by). Revisit if
  further staleness is reported for other transitions (e.g. after publish) — there's currently no
  field the frontend could use to detect it generically.
- **Confirmed 2026-08-19 — an AI Review can be `select`ed exactly once, ever.** The spec is
  explicit: `POST /ai-reviews/{id}/select` requires the target's `status` to be `generated`, and
  400s if it's already `superseded`/`discarded`/`selected_for_report` — there is no "reselect".
  This surfaced as a real bug report: `ReviewStep.tsx` had briefly (same day, since reverted)
  auto-applied *every* newly-completed analysis the instant it landed, which burns each one in
  turn before the underwriter ever gets to compare runs — after 3 reruns, runs 1 and 2 were
  already permanently unselectable. Fixed by only auto-applying the very first completed analysis
  (nothing to lose — no report exists yet to prefer over it); every later rerun surfaces as a
  one-click "Use latest analysis" prompt instead of applying itself, so it stays selectable until
  the underwriter actually chooses one. `ReviewStep.tsx`'s "Analysis history" panel lists every
  review ever run (not just the currently-selectable ones) so a burned run is still visible with a
  "No longer available — already applied earlier" note, rather than silently disappearing or
  offering a button that would 400. The same bug report also caught a real UI issue worth noting
  even outside this constraint: every "Use this analysis" button in that panel shared one
  mutation's blanket `isPending`, so triggering any select lit up every button's spinner at once —
  fixed by checking `useMutation`'s own `variables` against each row's review id
  (`isReviewPending`), so only the row actually being changed shows a spinner (all rows still
  disable while any select is in flight, to prevent firing two at once).
- **Added 2026-08-24 — `CompanyDetailsStep.tsx`'s "Skip" option, and the
  `insured_company_name`/`insured_company_number` backfill it needed.** Both fields on that step
  were already optional all the way through `POST /submissions` (`SubmissionCreateRequest` has no
  `required` array server-side) — `organisationName`'s frontend-only `min(1)` in
  `companyDetailsSchema.ts` was the sole thing forcing it, so a "Skip" button was added next to
  "Continue" that submits with both fields empty. This surfaced a real gap: `SubmissionListItem`
  (the enriched `GET /submissions` the dashboard reads, §7 "2026-08-19" entry above) only has the
  raw `insured_company_name`/`insured_company_number` fields, not `structured_summary` — so a
  skipped submission's dashboard row would show the `Submission <id>` fallback forever, even after
  AI analysis extracts a real name into `structured_summary.company_details` (fleet-only field,
  personal lines uses `applicant.full_name` instead). Surfacing `structured_summary` on the
  dashboard row was ruled out — that would mean a per-row `GET /submissions/{id}/report` call,
  reintroducing exactly the N+1 fetch pattern the 2026-08-19 change deliberately removed. Instead,
  `ReviewStep.tsx` (shared by every entry path — document-upload and fleet manual-entry alike) now
  backfills the submission itself once via the newly-added `PATCH /submissions/{id}`
  (`updateSubmission` in `submissions.ts`, previously unwrapped despite already existing in the
  spec) the first time `structured_summary.company_details.company_name` appears and
  `Submission.insured_company_name` is still empty (`backfilledCompanyDetailsRef`, same
  fire-once-per-report guard shape as `autoSelectedReviewIdRef` above) — after that, the real
  dashboard fields are populated and the row reads normally. **This call must stay silent/
  best-effort**: the spec limits a Broker to editing submission metadata only while
  `status === draft`, and by the time a report with `structured_summary` exists it never still is
  — so a Broker-initiated backfill is expected to 403 by design, not a bug to fix; the mutation's
  `onError` is intentionally a no-op rather than surfacing an error to the user for a background
  convenience call they didn't trigger themselves.
- **Resolved 2026-09-10 — Broker Directory (`/api/v1/brokers`) replaces the "Add Broker" static-
  password hack.** The 2026-09-08 "Add Broker" feature (`src/features/brokers/`) worked around a
  real gap — no way to create a caller-facing "broker on behalf of" record without a full
  invite-and-accept — by creating a real, login-capable `User` with a shared static password
  (`ADD_BROKER_STATIC_PASSWORD`), a known, project-owner-accepted security trade-off (see that
  file's own now-deleted doc comment, preserved in `PROGRESS.md`'s 2026-09-08 entry). The spec
  closed this gap properly: `Broker` records an external company/contact for attribution only
  (`Submission.broker_contact_id`) — never a `User`, no login unless `grant_login` explicitly
  sends a real invitation. `broker_contact_id` is purely descriptive — it never affects who can
  see a submission, even once that `Broker` record's `user_id` later gets linked to a real
  logged-in user via `grant_login`; don't build a UI that implies otherwise.
  **Revised 2026-09-11** — this was first built as a standalone "Broker Directory" screen/picker
  (`src/features/broker-directory/`) alongside the existing "Manage Brokers"/`CompanyDetailsStep`
  broker picker. The project owner found two separate broker concepts/screens confusing and asked
  for **one single "Broker" option, same as before**: `src/features/broker-directory/` is gone —
  `useCompanyBrokers.ts` (`src/features/brokers/`) now merges broker `User`s and Broker Directory
  contacts into the one list `BrokersListPage.tsx` and `CompanyDetailsStep.tsx` both already read,
  with a single "Add Broker" button (`AddBrokerModal.tsx`, same name/location as the original
  2026-09-08 hack, now backed by the real `POST /brokers`). `CompanyDetailsStep`'s picker resolves
  each combined option to whichever field actually applies — `broker_id` (ownership) for a real
  `User`, `broker_contact_id` (attribution) for a contact — never both; see
  `companyDetailsSchema.ts`'s `CompanyDetailsSubmission` doc comment. `createSubmission()`
  (`api/endpoints/submissions.ts`) once again takes both `brokerId` and `brokerContactId`
  parameters, independently optional.
  **Unified further, same day (2026-09-11)** — the backend closed the remaining gap: `GET
  /brokers` is now **the sole source** for the whole broker list, full stop. Every Broker `User`
  is guaranteed a row here too (backfilled once for pre-existing accounts, auto-created going
  forward the moment a Broker invitation is accepted) — `Broker.login_allowed` (computed as
  `user_id is not null`) is what a row's login state is now keyed off, not which endpoint
  produced it. `useCompanyBrokers.ts` no longer does a three-source client-side merge; `GET
  /brokers` is the one primary list query, with `GET /users`/`GET /invitations?status=pending`
  demoted to **enrichment-only** lookups (a `loginAllowed` row's real `active`/`deactivated`
  status, matched via `user_id`; a contact-only row's "is there a still-pending invite to resend"
  flag, matched via email) — neither is a second place to *list* brokers from any more. This also
  made the standalone "Invite Broker" button/modal (`InviteBrokerModal.tsx`,
  `inviteBrokerSchema.ts`, deleted) redundant: "Add Broker"'s "Grant login" toggle sends the exact
  same invitation, plus captures name/company upfront — the underlying `POST /users/invite`
  mutation (`useInviteBroker.ts`) survives only because "Resend invite" still needs it. **A
  judgment call, not spec-mandated**: `DELETE /brokers/{id}` on a `loginAllowed` row has no
  documented effect on the linked `User`'s own login — `BrokersListPage.tsx` deliberately doesn't
  offer Delete on such a row (Edit and Activate/Deactivate only); Delete/Restore stay available
  for a contact-only row, where the effect is unambiguous. Revisit if the API ever documents what
  deleting a login-linked `Broker` row actually does.
  **`invitation_token` wired up, same day (2026-09-11)**: once the spec/demo guide caught up
  (`Broker.invitation_token`, populated only on `POST /brokers`'s own response when `grant_login`
  was true, same "only the creating call, only once" rule as `Invitation.token`/
  `CompanyCreateResponse.admin_invitation_token`), `AddBrokerModal.tsx` gained a real success
  state (it previously just closed immediately on create) showing a `CopyableLinkField` fallback
  accept-invite link when a token comes back — same component/copy the "Invite User" screen
  (`InviteUserModal.tsx`) already uses for the identical reason (SES may be sandboxed). Edit mode
  still closes immediately — no token concept applies there.
- **Fixed 2026-09-11 — emails sent to the API are now always lowercased first.** Case-sensitive
  email handling (e.g. a login attempt in a different case than the address was invited with)
  previously caused sign-in mismatches and duplicate-looking accounts for what was really the same
  address. `src/lib/utils.ts`'s `normalizeEmail` (`.trim().toLowerCase()`) is applied at the
  `api/endpoints/*.ts` layer — the one place every email-carrying request funnels through — not
  scattered across each form's `onSubmit`, so no call site can forget it: `auth.ts`'s `login`,
  `users.ts`'s `inviteUser` (covers "Invite Broker", "Invite Underwriter", and "Resend invite" —
  all three already go through this one wrapper) and `createCompany` (Super Admin's "Invite
  User"/Organisation Email), and `brokers.ts`'s `createBroker`/`updateBroker` ("Add Broker").
  `POST /invitations/{token}/accept` takes no email (tied to the invitation token server-side), so
  needs no change.
- **Widened 2026-09-11 — `POST /brokers` (create only) now allows Underwriter, matching
  `POST /users/invite`'s own "Underwriter may invite a Broker" rule.** The Broker Directory
  launched Company-Admin-only for every write (§2d's original wording). Confirmed same day that
  the backend widened **create specifically** to match `canInviteBroker`'s existing Company Admin
  **or** Underwriter authority — but `PATCH`/`DELETE`/restore on an *existing* broker **stay
  Company Admin/Super Admin only**, the same create-vs-manage asymmetry the identity invite flow
  already has (an Underwriter can invite a Broker but not reset their password/change their role).
  Enforced backend-side at both the router `require_role` gate and a new `BrokerService.
  _ensure_can_create`, kept separate from the unchanged `_ensure_can_manage` that still guards
  update/delete/restore. `BrokersListPage.tsx` keeps **two** separate gates accordingly:
  `canManage` (`canInviteBroker`) for the "Add Broker" button and Activate/Deactivate (an
  unrelated `PATCH /users/{id}` call); `canManageContact` (`canManageUserAccount`, narrower) for
  Edit/Delete/Restore on an existing record. `CompanyDetailsStep.tsx`'s inline "Add Broker" stays
  on `canInviteBroker` alone — it only ever creates, never edits. `docs/architecture/
  openapi-phase1.yaml`/`FRONTEND_CLIENT_DEMO_GUIDE.md` §2d's own RBAC wording updated to match.

---

## 8. Security & coding conventions

- **Least privilege in the UI too**: gate screens/actions by the roles the spec actually assigns
  (RBAC notes are inline throughout the demo guide and the OpenAPI spec's endpoint summaries) —
  don't render an action a role can't perform and rely on the API's 403 to hide it after the fact.
- **Never render report `content` as raw HTML** — always through `react-markdown` +
  `rehype-sanitize`, since it's user-editable Markdown (§2, §6).
- **No secrets in the frontend.** The API base URL is not a secret; nothing else needs to be
  configured client-side for this demo (no API keys, no client secrets — Cognito auth is entirely
  backend-mediated).
- Keep components small and presentational where possible; business/query logic lives in hooks,
  not JSX.
- Prefer explicit loading/error/empty states over optimistic rendering — this is a demo where
  every network call's real state should be visible (the polling banners, the virus-scan/AI-review
  pending states, etc. are a feature of the demo, not just UX polish, per the demo guide §12).
- Lint/format: ESLint + Prettier, TypeScript `strict: true`. Do not loosen `strict` to make
  something compile faster — fix the type instead.

---

## 9. What this repo is deliberately not building (yet)

Per the demo guide's explicit "optional/stretch, not required" callouts — do not build these
unless asked:

- The `/dashboard/*` endpoints (`my-tasks`, `pending-reviews`, `ai-queue`, `recent-reports`,
  `statistics`). **Revised 2026-11-04**: the dashboard now has figures and charts at the project
  owner's request, but they're counted from `GET /submissions`, since these endpoints have no
  response schema in the spec. Switch to `statistics` once the backend defines it (PROGRESS.md
  2026-11-04 lists the backend asks). Never show a figure the API can't back — leave it out.
- Report rejection path (`POST /reports/{id}/reject`) — only the happy-path approve→publish is
  required for the demo; reject exists in the API if this changes.
- A second Broker/Underwriter account or role-switching demo beyond Super Admin → invited Company
  Admin. Since ADR-0004 (§7) made the whole submission workflow open to any company role, this
  would be trivial to add if ever wanted (any invited role can already walk the full flow) — just
  not built, since one Company Admin account is sufficient for the demo.
- Approval Rules (`/companies/{id}/approval-rules`) — explicitly Phase 2 (`x-phase: 2`), no
  enforcement to demo.
- Department/Team fields on `UserProfile` — schema-only, no Phase 1/2 API surface.
- Audit log / full version history screens — `GET /reports/{id}/versions` and
  `GET /audit-log` exist and could be added later for an audit-trail demo, but are not part of the
  minimal flow.

---

## 10. Working conventions for future sessions

- **Update `PROGRESS.md`** at the end of any session that changes code — what's done, what's next,
  anything discovered that isn't yet reflected here.
- **Update this file** if a convention changes (e.g. a new shared component pattern, a decision
  reversal on token storage). Treat drift between this file and the actual code as a bug.
- Don't invent API behaviour. If the spec is ambiguous (as flagged in §7), test against the real
  deployed dev backend before assuming, and record what was actually observed in `PROGRESS.md`.
- This frontend has no test suite yet (POC scope) — if that changes, document the chosen approach
  (Vitest + React Testing Library is the natural default for this stack) here.

---

## 11. Deployment

- **Cover Compass Go hosting (2026-11-12) — this is the live one.**
  `https://d34i8amlwi50x0.cloudfront.net`, set up by hand with the AWS CLI. Nothing is
  Terraform-managed.
  - **Account:** AWS `307857335317`. Use CLI profile `covercompass-sandbox`, because the terminal's
    default profile is a different account.
  - **Distribution:** `E18OZPESC7ZG2Z`. PriceClass_100, HTTP/2+3, redirect to HTTPS, the managed
    `CachingOptimized` policy, and the default certificate.
  - **Bucket:** `covercompass-go-frontend-307857335317` in eu-west-2. It's private: Block Public
    Access on, no website hosting, SSE-S3. The policy lets only this distribution read it, through
    OAC `covercompass-go-frontend-oac` (`EF91IH2Q7Z1L0`).
  - **Deep links:** viewer-request CloudFront Function `covercompass-go-spa-rewrite`. Any path whose
    last part has no extension goes to `/index.html`.
  - **No `/api/*` behaviour:** the build runs on the mock API (§0), so nothing calls a server.
  - **Existing resources:** `cc-poc-frontend-demo-*` in the same account belongs to another app.
    Leave it alone.
  - **GitHub Actions (2026-11-12):** these workflows replace the haulage `deploy.yml`,
    `deploy-risk-scoring.yml` and `deploy-portal.yml`, which were deleted.
    - `.github/workflows/deploy.yml` runs on every push to **`Dev`** (capital D), including a
      merged PR, and can also be started from the Actions tab. It type-checks, lints, builds, fails
      on Relentless/BHJ wording in `dist/` (VRI allowed since 2026-11-17), then runs the upload and
      invalidation steps below.
    - `ci.yml` checks every PR into `Dev` or `main` (type-check, lint, build) and never deploys.
    - **AWS access:** GitHub OIDC, through the account's existing provider. The role is
      `covercompass-go-frontend-github-deploy`, with inline policy
      `deploy-covercompass-go-frontend`. It allows S3 list, get, put and delete on this bucket and
      invalidations on this distribution only.
    - **Who can use the role:** its trust policy accepts only this repo's `Dev` branch, in both of
      GitHub's `sub` formats (plain `repo:PhoenixInnovate/...`, and the ID-based
      `repo:PhoenixInnovate@72648172/...@*` this organisation uses). To deploy from another branch
      too, add it there.
    - **Repo settings (project owner, 2026-11-12: nothing account-specific in code).** Add these
      as repo **Variables** under Settings → Secrets and variables → Actions → Variables. They are
      not Secrets: `deploy.yml` reads only `vars.*`.
      - `AWS_REGION` = `eu-west-2`
      - `AWS_ROLE_ARN` = `arn:aws:iam::307857335317:role/covercompass-go-frontend-github-deploy`
      - `S3_BUCKET_NAME` = `covercompass-go-frontend-307857335317`
      - `CLOUDFRONT_DISTRIBUTION_ID` = `E18OZPESC7ZG2Z`

      A missing one fails the run straight away. No AWS keys are stored, because OIDC replaces
      them.
  - **Redeploy by hand** (fallback): with `AWS_PROFILE=covercompass-sandbox`, run `npm run build` and search
    `dist/` (§0). Then:
    1. `aws s3 sync dist/assets s3://covercompass-go-frontend-307857335317/assets --delete --cache-control "public,max-age=31536000,immutable"`
    2. `aws s3 sync dist s3://covercompass-go-frontend-307857335317 --delete --exclude "assets/*" --exclude index.html --cache-control "public,max-age=3600"`
    3. `aws s3 cp dist/index.html s3://covercompass-go-frontend-307857335317/index.html --cache-control no-cache`
    4. `aws cloudfront create-invalidation --distribution-id E18OZPESC7ZG2Z --paths "/*"`
  - **The sign-in password ships with the build:** the build includes whatever hash
    `mock/accounts.ts` holds.
  - **Historical:** everything below in this section describes the haulage portals' old hosting in
    account `042743438718`.
- **Hosting — CloudFront + private S3 (since 2026-10-30)**: `https://d1jajhqkpdmqx.cloudfront.net`
  (distribution `E2LHCG50NUOHKY`, PriceClass_100, default `*.cloudfront.net` certificate — no
  custom domain). Origin 1: bucket `relentless-ai-platform-frontend-dev` (`eu-west-2`, AWS account
  `042743438718`) via its **REST** endpoint with Origin Access Control
  (`relentless-ai-platform-frontend-dev-oac`) — the bucket is fully private (Block Public Access
  on, no website hosting, policy only allows this distribution). Origin 2: the backend ALB (HTTP
  only, 60s read timeout) behind an `/api/*` behaviour — `CachingDisabled`, all methods,
  `AllViewerExceptHostHeader` (forwards `Authorization`, `X-Risk-Scoring-Enforced`, cookies, query
  strings; `Host` deliberately not forwarded so the ALB/Ingress still routes). SPA deep links are
  handled by the CloudFront Function `relentless-frontend-spa-rewrite` (viewer-request, default
  behaviour only: any extension-less URI → `/index.html`) — **not** by distribution-wide custom
  error responses, which would also rewrite the API's real 403/404s (e.g. "no report yet") into
  a 200 HTML page. A missing static asset returns 403 (OAC has no `ListBucket`) — expected.
  The old `http://…s3-website…` URL no longer works. Cost: ~$0/month (inside CloudFront's always-free
  tier: 1 TB, 10M requests, 2M function invocations, 1,000 invalidation paths).
- **Second portal (Risk Scoring, §12) — added 2026-10-30**: `https://darkx8s1lrcdt.cloudfront.net`
  (distribution `E11CXKGH9YK0OM`), private bucket `relentless-ai-platform-frontend-risk-dev`.
  Identical setup to the one above — it **reuses** the same OAC and `spa-rewrite` function (both
  are distribution-independent) and the same `/api/*` → ALB behaviour; only the S3 origin differs.
- **Historical: the haulage workflows** were switched off on 2026-11-10 and deleted on
  2026-11-12. They were replaced by the Cover Compass Go `deploy.yml` and `ci.yml` above.
  Everything below describes the haulage portals' old hosting and pipeline only.
- **Pipeline**: one reusable workflow, `.github/workflows/deploy-portal.yml` (`workflow_call`):
  `npm ci` → `typecheck` → `lint` → `npm run build` with `VITE_API_BASE_URL=/api/v1` (a literal —
  the CloudFront-relative path, not environment-specific) and `VITE_RISK_SCORING_PORTAL` from its
  `risk-scoring-portal` input → `aws s3 sync dist/ --delete` → `aws cloudfront create-invalidation
  --paths "/*"`, authenticated via GitHub OIDC (no long-lived AWS keys). It fails fast if the
  bucket/distribution input is empty (an unset Variable). Two thin callers, one per portal:
  `deploy.yml` (existing portal, push to `main`) and `deploy-risk-scoring.yml` (Risk Scoring
  portal, push to `feature/risk-scoring-portal` — switch its trigger to `main` once Risk Scoring
  is merged there; until then never point it at `main`, or it would deploy the old portal into the
  new bucket). Each caller has its own concurrency group. Repo Variables (not Secrets — none is
  sensitive, per §3/§8): `AWS_ROLE_ARN` (shared), `S3_BUCKET_NAME` + `CLOUDFRONT_DISTRIBUTION_ID`
  (existing portal), `RISK_S3_BUCKET_NAME` + `RISK_CLOUDFRONT_DISTRIBUTION_ID` (Risk Scoring
  portal). (`VITE_API_BASE_URL` is no longer read by the workflows.) Region (`eu-west-2`) is a plain workflow `env:` value, not
  a Variable. **Repository-level Variables, not a GitHub Environment** — unlike the sibling
  backend repo's `cd.yml` (which uses an `environment: dev` gate), this repo's variables are set at
  the repo level (Settings → Secrets and variables → Actions → Variables), so the workflow has no
  `environment:` key. Keep this in sync if that repo setting ever changes.
- **IAM / OIDC**: the GitHub OIDC provider (`token.actions.githubusercontent.com`) already existed
  in this AWS account before this pipeline was added — created by the **backend** repo's
  `infrastructure/terraform/modules/github_oidc` for its own `cd.yml`. AWS allows only one such
  provider per URL per account, so this repo's setup **reuses that provider** rather than creating
  a second one. It does, however, use its **own** IAM role
  (`relentless-ai-platform-frontend-dev-github-actions`), since the backend's existing role's trust
  policy is scoped only to the backend repo. Its inline policy (`s3-sync-frontend-dev-bucket`)
  allows S3 list/get/put/delete on **both** portal buckets plus `cloudfront:CreateInvalidation` on
  **both** distributions only. Its trust policy already allows any branch of this repo. The trust policy's `sub`/`repository` condition shape
  (a `StringEquals` on `repository` plus a two-pattern `StringLike` on `sub`, covering both
  plain-name and numeric-ID token formats) mirrors the backend module's own — it hit a real,
  documented `sub`-format gotcha there, so this reuses the already-working shape rather than
  re-deriving it. **If this pipeline is ever re-provisioned, do not attempt to create a new OIDC
  provider — check `aws iam list-open-id-connect-providers` first and reuse what's there.**
- **AWS setup is manual, not Terraform-managed** (unlike the backend) — the bucket, bucket policy,
  IAM role, and role policy were created directly via the AWS CLI, one time, not tracked in any IaC
  tool — the same is true of the CloudFront distribution, OAC, and function. If this frontend ever
  needs re-provisioning (new AWS account, renamed bucket), redo that setup by hand and update the
  Variables above, this section, and the documents bucket's CORS (next bullet).
- **CORS**: API calls are same-origin through the `/api/*` proxy, so the backend's
  `CORS_ALLOWED_ORIGINS` is not involved for the deployed site (adding the CloudFront origin there
  is harmless). The direct-to-S3 document upload is still cross-origin: the **documents** bucket
  (`relentless-ai-platform-documents-dev`, Terraform-managed in the backend repo) has
  `https://d1jajhqkpdmqx.cloudfront.net` in its CORS `AllowedOrigins` (applied 2026-10-30).
  **`https://darkx8s1lrcdt.cloudfront.net` (Risk Scoring portal) must be added there too** before
  uploads work from that portal.
- **If the deployed dev backend's ALB hostname ever changes** (§3): update the `backend-alb`
  origin's domain on **both** CloudFront distributions (`aws cloudfront update-distribution`) — no
  rebuild needed, since the builds only ever know `/api/v1`.

---

## 12. Two portals, one codebase — Haulage Fleet Risk Scoring (added 2026-10-30)

Demo guide §6d's Risk Scoring step ships as a **separately deployed portal** built from this same
codebase; the existing portal must keep working unchanged against the same backend.

- **This branch is always the Risk Scoring portal (revised 2026-11-02).** `feature/risk-scoring-portal`
  is the Risk Scoring portal only; the existing portal is developed on `main`. So
  `IS_RISK_SCORING_PORTAL` in `src/config/env.ts` is hard-coded `true`, and
  `VITE_RISK_SCORING_PORTAL` is no longer read. `npm run dev`, `npm run dev:risk` (kept as an
  alias) and every build all run the Risk Scoring portal. This was changed after a dev server
  started without the variable silently ran the old portal. Keep gating Risk Scoring code on the
  constant, usually via `riskScoringGate.ts` (`showsRiskScoringStep`/`isVriLocked`/
  `isRiskScoringOptional`), never by checking `risk_scoring_required` alone. That keeps the code
  readable and the constant easy to flip back if the branches ever merge.
- **`X-Risk-Scoring-Enforced: true`** is added to every request by `apiFetch` (`api/client.ts`)
  in the Risk Scoring build only — it's how the backend decides whether to apply the VRI lock
  (`409 risk_scoring_incomplete`) and the risk `display_status` labels. Not a security control.
- **Gate:** `risk_scoring_required && vri_unlocked_at === null` → the workspace sits on Risk
  Scoring, Run analysis/Create report are disabled. The 409 is only a safety net
  (`AnalyzeStep.tsx` refetches the submission on it). Older fleet submissions
  (`risk_scoring_required: false`) show the step as "optional" and gate nothing.
- **Brokers never call a risk-scoring endpoint** (they all 403): `RiskScoringStep` renders a
  neutral "With Underwriting" card for a Broker without mounting any risk hook, the print route
  is in the Company Admin/Underwriter-only `RequireRole` group, and the dashboard's Risk column is
  hidden for Brokers (`risk_scoring` is null for them anyway).
- **SPA routing deviation already in place (§11):** deep links are rewritten by a CloudFront
  Function, not error-response mapping — needed here too, since the risk endpoints' 403/404/409s
  must reach the app intact.
- **Simplified page (2026-11-03, demo guide §6d checklist item 14):** summary card → tabs
  (Questions / Ask the broker / Flags / Claims / Sources & method), and a print page in the order
  of Relentless's own Risk Scoring Report. "Top things to resolve" (`top_to_resolve[]`) sits
  between the summary and the tabs as a **collapsed-by-default** `Disclosure` (removed 2026-11-03,
  brought back 2026-11-04 at the project owner's request, collapsed so it takes little space).
  A flag's Answer (here and on the Flags tab) opens the same answer box inline under the flag
  (2026-11-04; it used to jump to the Questions tab), with a "See in Questions" link inside it. The print page folds it into one Flags section, straight
  after Summary. In the PDF each question prints once: open ones only under Ask the broker,
  the rest under Questions. Built ahead of the
  layout session with Relentless, so treat it as the proposal. Needs the 2026-11-03 backend
  fields, deployed to dev the same day. Flags are advisory and never change the score.
- **Restyled 2026-11-04 from the project owner's mock-up:** the summary card is white with a
  header bar, a ring gauge plus the large total, the band's action as a pill, and an "Underwriting
  thresholds" panel; no "unanswered questions counted at their maximum" note under the score. The
  Questions tab is one table with section heading rows, the section list on the left from `xl`,
  and "How it scores" chips coloured by points (lowest white, middle amber, highest red). "Ask the
  broker" has a "Download" menu: **PDF** (`report-view/BrokerQuestionsPage.tsx`) or **Word
  document** (`risk-scoring/brokerQuestionsDocx.ts`, added 2026-11-06 so the broker can type the
  answers in). Both list only Not answered questions in broker wording, with no points, via the
  shared `brokerQuestionSections`. The Word file is built in the browser with `docx`, which is
  imported only on demand so it stays out of the main bundle.
- **Not yet built/confirmed:** the New quote "Upload documents" wording (`ChooseEntryMethodStep`,
  Risk Scoring build only) is the guide's proposal, pending Roger's confirmation. Checklist item
  9's `deriveStatusLabel`/`deriveFleetStatusLabel` labels weren't added — neither function is
  rendered anywhere; the dashboard's risk labels come from the backend's `display_status`.
