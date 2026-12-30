# Task Log — 1 Sep to 22 Sep 2026

Compiled from `PROGRESS.md`'s session log and `git log` (commit history confirms the same dates).
**All recorded work in this window falls between 2026-09-07 and 2026-09-11** — no commits or
progress entries exist for 1–6 Sep or 12–22 Sep.

---

## 2026-09-07

**1. Account management — Reset Password, Change Role, Change My Own Password**
- Wired up three new endpoints: `POST /users/{userId}/reset-password`, `PATCH /users/{userId}`
  (roles), `POST /me/change-password`.
- Added `canManageUserAccount` (Company Admin own-company / Super Admin only — stricter than the
  existing Activate/Deactivate authority).
- Added "Reset password"/"Change role" actions on Manage Brokers and Teams pages; new self-service
  "Change password" button in the app header.
- Same-day follow-up: hid the "Reset password" button at the project owner's request (plumbing
  left in place, not deleted) — not ready to demo yet.

**2. Risk findings — dropped `recommended_action`**
- Matched a backend schema change: risk-finding cards no longer show a "Recommended action" line,
  per client feedback that it read as clunky.

**3. Print/PDF export — tightened spacing to reduce page count**
- Client feedback: the Quotation panel (premium + adequacy verdict + GWP table) was splitting
  awkwardly across pages 1/2 in the exported PDF.
- Halved print-only vertical spacing across the report; made the Quotation panel atomic
  (`break-inside: avoid`); shrank the report title/hero-figure font sizes for print.
- Two same-day follow-ups after checking the real exported PDF: hid the on-screen status banner
  from print output, and widened the adequacy paragraph so it wraps tighter — both aimed at
  stopping the Quotation panel jumping to page 2.

---

## 2026-09-08

**1. Report design system rework**, matching the client's reference VRI Determination Report PDF
- New navy/gold/burgundy colour tokens and a serif font for report "hero" figures.
- New shared components: `SectionHeading`, `ReportCoverPage` (letterhead-style cover with
  prospective-insured/premium cards and a KPI stat grid).
- Refactored report sections into a numbered-section-list pattern; restyled tables, risk-finding
  cards, and the Next Steps section to match the reference layout.
- Verified against a real generated PDF using headless Chrome, catching and fixing two real print
  bugs along the way (a broken CSS comment, a table column overflow).

**2. Follow-up — removed duplication, unified letterheads**
- Removed the "Quotation" section (redundant with the new cover page) and the on-screen status
  banner entirely.
- Short Report and Broker Report now share the Full Report's letterhead cover styling (Broker
  Report uses a reduced variant that hides internal risk-assessment figures).

**3. Follow-up — fixed a stale cross-reference and a print page-split**
- The "Advisory rate adequacy" note was cramped inside a narrow stat tile (causing a mid-paragraph
  page break) and referenced the now-removed "Quotation" section. Moved it to a full-width
  paragraph below the tiles and corrected the wording.

**4. Follow-up — Broker selection on "New Quote"**
- Underwriter/Company Admin can now pick which Broker a fleet quote is being created "on behalf
  of", via a new picker on the Company Details step.

**5. Follow-up — Broker selection made mandatory**
- Removed the "Myself" fallback for Underwriter/Company Admin; Continue/Skip are disabled until a
  broker is actually selected; added a proper empty state when no brokers exist yet.

**6. Follow-up — "Add Broker" (create + activate an account in one step)**
- Built a way to create a broker account that's immediately usable, without the broker completing
  an invite themselves (chains invite + auto-accept with a shared static password — flagged as a
  known, project-owner-accepted trade-off, later replaced — see 10 Sep).

**7. Follow-up — Manage Brokers UI polish**
- Made "Add Broker" and "Invite broker" equally visible (both primary/blue buttons with icons);
  reworked the Add Broker modal layout and success state.

**8. Removed "Auto-generated" labels** from report sections (review screen and printed/downloaded
report).

**9. Reverted the serif font** on two specific cover-page values ("Prospective Insured"/"Estimated
Annual Premium") after project-owner feedback, while leaving serif figures elsewhere unchanged.

**10. Fixed a print bug**: the Fact-Finder Checklist / Assumptions & Exclusions / Next Steps
sections could strand their "SECTION 0X" heading alone on a page with content starting on the
next. Fixed the print pagination rules and re-verified against a generated PDF with a large mock
dataset.

---

## 2026-09-09

- `2f32a90` — Add Broker button and UI changes.
- `a4b2d7f` — All feedback items from a review round completed.
- `147696d` — Report shortened/condensed as much as possible (further print/length tightening
  following the report redesign).

---

## 2026-09-10

**Broker Directory built, replacing the "Add Broker" static-password hack**
- The backend added a proper `/api/v1/brokers` resource (external broker company/contact for
  attribution only, not a login `User`).
- Built a new "Broker Directory" screen and endpoint wrapper, replacing the 8-Sep static-password
  workaround entirely: deleted `AddBrokerModal`/`useAddBroker`/the static-password config file.
- Wired the "New Quote" broker picker to source from the real Broker Directory instead.
- Noted RBAC nuance: create/edit/delete on Broker Directory records is Company Admin/Super Admin
  only, narrower than the existing broker-invite authority (Company Admin or Underwriter).

---

## 2026-09-11

A high-volume day of iterative fixes/reversals based on same-day project-owner feedback:

1. **Reverted the standalone "Broker Directory" screen** back into one combined "Manage Brokers"
   list with a single "Broker" picker — having two separate broker concepts/screens was confusing.
   Merged broker `User`s, pending invitations, and directory contacts into one list.
2. **Emails normalised to lowercase** before every API call (login, invite, create broker, etc.) —
   fixed case-sensitive login failures and duplicate-looking accounts for the same address.
3. **Backend unified `GET /brokers` into the sole broker-list source** — every broker `User` now
   gets a row there too; reworked the combined-list logic and removed "Invite Broker" as a
   separate entry point ("Add Broker" + "Grant login" toggle now covers it).
4. **Wired up `Broker.invitation_token`** — "Add Broker" now shows a proper success screen with a
   copyable accept-invite link when login was granted (previously closed immediately with no
   confirmation).
5. **Moved "My Team" off the dashboard** into the top navigation bar, next to "Dashboard".
6. **Redesigned the top nav** as a segmented tab-style control with icons — plain text links didn't
   read as clickable.
7. **Two small fixes**: replaced a real UK company name ("CFC Limited") used as placeholder/example
   text with a fictional one ("ABC Limited"); made the email field read-only when editing a broker
   who already has a linked login account (editing it there didn't actually change their sign-in
   email, which was misleading).
8. **"Add Broker" widened to Underwriter** for *creation* only (matching Underwriter's existing
   authority to invite brokers) — corrected the same day after over-widening it to edit/delete too;
   settled on: Underwriter can add, but only Company Admin/Super Admin can edit/delete/restore.
9. **"Manage Brokers" Status column fix** — stopped the Status column repeating what the Login
   column already showed (e.g. "No login" next to "No"); Status now reflects the record's own
   lifecycle only.
10. **Bug fix** — login error was rendering twice on the login screen (a duplicate error-message
    state being set in two places).
11. **Small copy fix** in the "Grant login" checkbox label on the Add Broker modal.

`npm run typecheck`/`lint`/`build` were run clean after each change throughout this period, per
the project's session-log convention; most changes are flagged in `PROGRESS.md` as **not yet
exercised against a live backend session** — worth a live click-through pass before demoing.
