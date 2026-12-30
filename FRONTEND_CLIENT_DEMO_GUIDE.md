# Frontend Client Demo Guide

**Purpose:** this document tells a frontend developer exactly which existing API
endpoints to call, in what order, to build a **minimal proof-of-concept UI** for a
client demonstration of the Relentless AI Platform's core workflow: invite a
user → upload documents → run AI analysis → review/edit/approve/publish a
report.

**Source of truth:** every endpoint, field, and status value below is taken
directly from `docs/architecture/openapi-phase1.yaml` (v4.0.0). **No new
endpoint has been invented.** Anywhere the spec doesn't define something the
demo would want, it is called out explicitly under **"Not supported by the
current API"** rather than papered over.

**One exception (2026-10-30): §6d, Risk Scoring (Haulage Fleet).** It was specified ahead of the
backend so the frontend could be built in parallel. **The backend is now implemented and tested
locally (same day). It is not yet deployed to any environment.** The shapes in §6d are the ones
the code returns, and `openapi-phase1.yaml` has been updated to match.

**Base URLs** (from the spec's `servers` block):

| Environment | URL |
|---|---|
| Dev | `https://api.dev.relentless-ai-platform.example.co.uk` |
| Prod | `https://api.relentless-ai-platform.example.co.uk` |

All routes are prefixed `/api/v1`. Authentication is a Cognito-issued JWT
bearer token on every request except `POST /api/v1/auth/login`,
`POST /api/v1/invitations/{token}/accept`, and the three `/health`/`/ready`/`/live`
probes.

---

## Frontend Tech Stack

Per `docs/requirements/Enterprise_AI_Underwriting_Platform_Architecture_FINAL.md` §4.1, the
frontend is **React + TypeScript**. For this POC, kept minimal — no framework or library beyond
what's needed to build the flow below:

| Concern | Choice |
|---|---|
| Language / UI | TypeScript, React 18 |
| Build tool | Vite (no SSR need — this is a login-gated app, not public/SEO-facing) |
| Routing | React Router v6 |
| Server state / polling | TanStack Query (`refetchInterval` for the two polling points in §12) |
| Forms | React Hook Form + Zod |
| Styling | Tailwind CSS |
| Markdown rendering | `react-markdown` + `rehype-sanitize` (report `content` is Markdown, never HTML — sanitize since it's underwriter-editable) |
| API types | Generate from `docs/architecture/openapi-phase1.yaml` (`openapi-typescript` or `orval`) rather than hand-typing — it's the authoritative contract and will drift otherwise |

Local dev assumes the backend's default CORS setting: frontend on `http://localhost:3000`, API at
`http://localhost:8000/api/v1`. Run on a different port, or update the backend's
`CORS_ALLOWED_ORIGINS` to match (see `docs/deployment/DEBUGGING.md`, "Changing a non-secret config
value").

## Files to Move to the New Frontend Repo

| File | Why |
|---|---|
| `FRONTEND_CLIENT_DEMO_GUIDE.md` (this file) | Full screen flow + request/response JSON |
| `docs/api/FRONTEND_INTEGRATION_GUIDE.md` | Submission → Document → AI Orchestration detail |
| `docs/architecture/openapi-phase1.yaml` | Authoritative API contract — source for generated types |
| `docs/api/API_GUIDELINES.md` | The one shared error response shape |
| `docs/requirements/VRI_Report_Format_Reference.md` | Target report layout (design reference only — not what the API returns today, see §13) |
| `docs/ai-analysis/HAULAGE_FLEET_KNOWLEDGE_BASE.md` | Haulage Fleet business rules/rating methodology (see §6a) |

---

## 0. Critical terminology note — read this before building the "Invite User" screen

The brief requires that the UI **never say "Company"** — only "User" /
"Invite User" / "Users". This is achievable, but it does not map onto a single
tidy endpoint, because in the actual API, **Company** and **User** are two
different resources:

- `POST /api/v1/users/invite` invites a **User** with a role (`company_admin`,
  `underwriter`, or `broker`) — but its request body (`InvitationCreateRequest`)
  only accepts `email` and `role`. There is **no `company_id` field**. A
  Company Admin/Underwriter calling it is scoped to their *own* company
  automatically — but a **Super Admin** has no "own company", so this endpoint
  alone cannot be used to bootstrap the very first user from nothing.
- `POST /api/v1/companies` is the endpoint that actually does this: it
  **creates a new tenant company and auto-invites its first Company Admin in
  one call** (`CompanyCreateRequest: { name, email }` → `CompanyCreateResponse`,
  which is a `Company` plus `admin_invitation_token`). This is the only
  Super-Admin-callable endpoint that produces a usable invitation with no
  pre-existing company context.

**Recommendation for this demo:** use `POST /api/v1/companies` as the "Invite
User" action, and use `GET /api/v1/companies` as the data source for the
"Users" list screen. Relabel the fields in the UI only — `name` → "User Name"
(or "Organisation Name" if that reads better to the client), `email` → "User
Email". Do not rename or restructure the request/response — just don't render
the word "Company" anywhere in copy.

This also conveniently solves the rest of the demo: a **Company Admin** role
is authorised to perform *every remaining step* in this workflow single-handedly
(create submission, upload documents, trigger AI analysis, select an AI
review, edit report sections, approve, and publish). So the one "User" the
Super Admin invites for the demo should be invited as a Company Admin, and
that same account can walk the entire rest of the flow without needing a
second Broker/Underwriter account. See the per-endpoint role notes below for
where this was confirmed against the spec.

---

## 1. Super Admin Login

### `POST /api/v1/auth/login`
- **Purpose:** authenticate with email/password; backend-mediated (ADR-0003)
  — the frontend never talks to Cognito directly, this endpoint calls
  Cognito's Admin APIs server-side.
- **Auth required:** No (`security: []`)
- **Request headers:** `Content-Type: application/json`
- **Path parameters:** none
- **Query parameters:** none
- **Request body** (`LoginRequest`):
  ```json
  { "email": "admin@example.com", "password": "string" }
  ```
- **Response `200`** (`LoginResponse`):
  ```json
  { "access_token": "eyJraWQ...", "token_type": "bearer", "expires_in": 3600 }
  ```
- **Possible errors:** `401` invalid email or password.
- **Frontend usage notes:** store `access_token` (e.g. in memory or
  `sessionStorage`) and send it as `Authorization: Bearer <access_token>` on
  every subsequent call. Use `expires_in` (seconds) to know when the token
  will expire, and store `refresh_token` to get a new access token before
  then — see §4 "Staying logged in".

### `GET /api/v1/me`
- **Purpose:** resolve the currently authenticated user — call this right
  after login to get the user's `id`, `roles`, and `company_id` for routing
  the UI (e.g. show the Super Admin's "Invite User" screen only if
  `roles` includes `super_admin`).
- **Auth required:** Yes
- **Response `200`** (`UserProfile`):
  ```json
  {
    "id": "b3f1...", "email": "admin@example.com", "full_name": "...",
    "company_id": null, "roles": ["super_admin"], "status": "active"
  }
  ```
- **Frontend usage notes:** `company_id` is `null` for a Super Admin.

**Not supported by the current API:** there is no endpoint to create the
*first* Super Admin account — it must be seeded/provisioned out-of-band (ops
process), not via this OpenAPI surface. For the demo, assume a Super Admin
account already exists (ask the backend team for demo credentials, or use
whatever local seeding mechanism the backend README documents).

---

## 2. Invite User (Super Admin screen)

### `POST /api/v1/companies`
- **Purpose:** the "Invite User" action for the Super Admin. Creates a new
  tenant and auto-invites its first Company Admin to the given email.
- **Auth required:** Yes (Super Admin only)
- **Request headers:** `Content-Type: application/json`
- **Request body** (`CompanyCreateRequest`):
  ```json
  { "name": "Jane Doe", "email": "jane@example.com" }
  ```
- **Response `201`** (`CompanyCreateResponse` = `Company` + `admin_invitation_token`):
  ```json
  {
    "id": "9c21...", "name": "Jane Doe", "email": "jane@example.com",
    "status": "active", "deleted_at": null, "created_at": "2026-07-29T09:00:00Z",
    "admin_invitation_token": "9f8a7b6c..."
  }
  ```
- **Possible errors:** validation error if `name`/`email` missing; presumably
  `409`/`400` on duplicate email (not explicitly documented in the spec).
- **Frontend usage notes:** the invited user is created with an email in the
  background (best-effort SES delivery). **Keep `admin_invitation_token` from
  the response** — for a demo environment, SES may still be in sandbox mode
  and unable to deliver to unverified addresses, so use this token directly
  to build the "accept invitation" link (`/accept-invite?token=...`) rather
  than relying on the email arriving. This is exactly why the spec returns
  the token in the response — it is a documented manual fallback, not a
  workaround you're inventing.

### `GET /api/v1/companies`
- **Purpose:** the "Users" list screen for the Super Admin (relabelled —
  don't show the word "Company" in the UI).
- **Auth required:** Yes (Super Admin only)
- **Query parameters:** `q` (free-text search, optional)
- **Response `200`**:
  ```json
  {
    "items": [
      { "id": "9c21...", "name": "Jane Doe", "email": "jane@example.com", "status": "active", "deleted_at": null, "created_at": "..." }
    ],
    "page": { "total": 1, "page": 1, "page_size": 50 }
  }
  ```
- **Frontend usage notes:** `status` is `active`/`suspended` at this level —
  it does not tell you whether the invitation itself has been accepted yet.
  For that, pair this list with `GET /api/v1/invitations?status=pending` (below).

### `GET /api/v1/invitations?status=pending`
- **Purpose:** show which invited users haven't accepted yet — useful for a
  "pending" badge next to each row in the Users list.
- **Auth required:** Yes
- **Query parameters:** `company_id` (Super Admin only), `status` (`pending`/`accepted`/`expired`), `page`, `page_size`
- **Response `200`**:
  ```json
  {
    "items": [
      { "id": "...", "company_id": "9c21...", "email": "jane@example.com", "role": "company_admin", "status": "pending", "expires_at": "...", "accepted_at": null }
    ],
    "page": { "total": 1, "page": 1, "page_size": 50 }
  }
  ```
- **Note:** the invitation `token` field is **never** returned by this list
  endpoint (only its hash is persisted) — only the original creating call
  (`POST /api/v1/companies` or `POST /api/v1/users/invite`) returns the raw
  token.

**Optional / stretch, not required for the minimal demo:** if you later want
the invited Company Admin to invite their own team (Underwriter/Broker)
without a Super Admin, that's `POST /api/v1/users/invite` (`InvitationCreateRequest: { email, role }`, scoped to the caller's own company automatically) — same request/response shape pattern as above, just called by a Company Admin instead of a Super Admin.

---

## 2a. Logout (Super Admin) — switch accounts for the demo

The rest of the demo (§3 onward) runs as the **invited Company Admin**, not the Super Admin. In a
single-browser demo this means the presenter must explicitly log out of the Super Admin session
before accepting the invitation and logging in as the new user — otherwise the frontend is still
holding (and sending) the Super Admin's bearer token while the invited user tries to act.

### `POST /api/v1/auth/logout-event`
- **Purpose:** records a logout event for audit purposes only (see full detail in §4 — this is the
  same endpoint, called here because this is *when* the demo needs it, not where it's fully
  documented).
- **Auth required:** Yes (send it with the Super Admin's still-valid token before discarding it)
- **Response:** `202` (logout event recorded)
- **Frontend usage notes:** this call does **not** invalidate the JWT server-side — it only writes
  an audit entry. The actual "log out" step, functionally, is the frontend discarding the stored
  `access_token` (memory/`sessionStorage`) and routing back to the Login screen. **Both parts
  matter for the demo:** call the endpoint (so the audit trail shows an explicit logout, not just a
  silent token expiry — the two are indistinguishable in the audit log per §4), *and* clear local
  state, otherwise a stray `Authorization` header from the old session can cause confusing `403`s
  on the next screen.

---

## 2b. Manage Users (Company Admin only) — Reset Password & Change Role

**Added 2026-09-07.** Two account-management actions, both gated to **Company Admin (own company
users only) or Super Admin (any user)** — the same authority rule, so it's natural to put them on
the same "manage user" screen (e.g. a row action menu on the Users list from §2's
`GET /api/v1/companies`, or a per-user detail screen). Neither is available to an Underwriter or
Broker, and neither is available to a Company Admin acting on a user outside their own company.

### `POST /api/v1/users/{userId}/reset-password`
- **Purpose:** "Reset Password" action for a user who forgot theirs — this is not a self-service
  "forgot password?" link on the login screen (there is no such public/unauthenticated endpoint in
  this API); it's an admin action a Company Admin or Super Admin performs on someone else's
  account.
- **Auth required:** Yes (Company Admin — own company only; Super Admin — any user)
- **Path parameters:** `userId`
- **Request body:** none
- **Response `202`:** empty body. A brand-new temporary password has been set as the user's real
  credential (Cognito, or the local hash in dev/test) and emailed to them directly — the response
  itself never contains the password.
- **Possible errors:** `404` if `userId` doesn't exist; `403` if the caller isn't a Company Admin
  in the same company (or Super Admin).
- **Frontend usage notes:**
  - There is currently **no** self-service "change my own password" endpoint. A user who receives
    a temporary password this way can only get it reset again by an admin — they cannot change it
    themselves once logged in. Don't build a "change password" form under the user's own profile
    yet; there is nothing to call.
  - The new password is sent by email, not returned by the API — the frontend has nothing to
    display from this call beyond a confirmation toast ("Password reset — an email has been sent
    to `{email}`.").
  - This call is async-safe to fire-and-forget on the UI side: the `202` only confirms the reset
    itself happened; the email send is backgrounded server-side and never blocks or fails this
    response.

### `PATCH /api/v1/users/{userId}`
- **Purpose:** "Change Role" (and/or activate/deactivate) action on an existing user. Roles are
  single-role-per-user in this platform (ADR-0002) — this replaces the user's one role, it does
  not add an additional one.
- **Auth required:** Yes (Company Admin — own company only; Super Admin — any user)
- **Path parameters:** `userId`
- **Request body** (`UserUpdateRequest` — both fields optional, send only what's changing):
  ```json
  { "roles": ["underwriter"], "status": "active" }
  ```
  `roles`, if present, must contain **exactly one** role (`company_admin`/`underwriter`/`broker`/
  `super_admin`) — an array of any other length is rejected as a validation error before it ever
  reaches the database.
- **Response `200`** (`UserProfile`):
  ```json
  { "id": "u2...", "email": "bob@example.com", "full_name": "Bob Broker", "company_id": "9c21...", "roles": ["underwriter"], "status": "active" }
  ```
- **Possible errors:** `404` if `userId` doesn't exist; `403` if the caller isn't a Company Admin
  in the same company (or Super Admin); `400` if `roles` isn't a single-item array.
- **Frontend usage notes:** this is the only supported way to change a user's role. Do **not**
  build a "delete this user, re-invite them with a different role" flow instead — it isn't safe:
  `users.email` has a permanent unique constraint even after a soft-delete/deactivate, and a
  deleted user's row is still referenced by their past submissions/documents/reports/comments, so a
  real delete-and-recreate would either fail outright or lose that history. Changing `roles` in
  place on the same user keeps their `id`, email, and all prior activity intact.

---

## 2c. Change My Own Password (any logged-in user)

**Added 2026-09-07.** Closes the gap §2b's admin-triggered reset leaves open: a user who just
logged in with a temporary password an admin emailed them (§2b) still had no way to replace it
with a password of their own choosing. Unlike §2b, this is **not** role-restricted — every
logged-in user (Broker, Underwriter, Company Admin, Super Admin) can call it on themselves, and
only on themselves; there is no `userId` in the path.

### `POST /api/v1/me/change-password`
- **Purpose:** "Change Password" action under the user's own account/profile menu.
- **Auth required:** Yes (any authenticated user, acting on their own account)
- **Request body** (`ChangePasswordRequest`):
  ```json
  { "current_password": "the-one-they-have-now", "new_password": "at-least-8-chars" }
  ```
- **Response `204`:** empty body — password changed immediately, no email, no re-login required
  (their existing bearer token stays valid until it naturally expires).
- **Possible errors:**
  - `401` if `current_password` is wrong — same "invalid credentials" semantics as login, this
    endpoint proves identity the same way `POST /auth/login` does.
  - `400` if `new_password` is identical to `current_password`, or fails the password policy
    (min. 8 characters; a real Cognito pool may enforce more).
- **Frontend usage notes:**
  - This is genuinely different from §2b: this one requires knowing the *current* password, so it
    only works for a user who can already log in. It is **not** a "forgot password" recovery path
    — a locked-out user still needs an admin to use §2b first.
  - A natural place to surface this: right after a user logs in with an admin-issued temporary
    password, prompt them to set their own. There's no API flag that marks a password as
    "temporary" though — the frontend would have to track that state itself (e.g. locally, after
    the §2b flow) if it wants to force this prompt rather than just offering it as a standing
    profile-menu option.

---

## 2d. Add Broker (Company Admin screen) / the single unified broker list

**Added 2026-09-10, unified 2026-09-11.** `GET /api/v1/brokers` is now the **one and only** place
to build a "brokers" screen from — build a single list/table here, never a second one sourced
from `GET /users`. Before 2026-09-11 those were two separate, overlapping sources (a real
logged-in platform Broker `User` only showed up via `GET /users`, not here) — that gap is closed:
every platform Broker `User` now has a row in this table too (backfilled once for existing
accounts, auto-created going forward the moment a Broker invitation is accepted, see §3). Key
each row's login-badge off the `login_allowed` boolean below, not off which endpoint you fetched
it from.

Originally added for a distinct concept — recording an **external** broker company + contact
person (e.g. "CFC Limited" / "John Smith") who requests quotes on this platform's behalf, without
needing a platform login. The broker's own employer (`company_name`) is free text, entered by the
Company Admin — distinct from `company_id` (this platform's own tenant) and from the later
per-submission `insured_company_name` (§7's "Get New Quote" flow — the end-customer requesting
insurance, a different thing again). A row backfilled/auto-created from an existing platform
Broker `User` has `company_name: null` — there's no external company on record for them; show
that as blank/"—" until a Company Admin fills it in via `PATCH`, don't default it to anything.

**Auth, updated 2026-09-11**: create is **Company Admin, Underwriter (own company), or Super
Admin** — mirrors `POST /users/invite`'s existing "Underwriter may invite a Broker" rule, extended
here for consistency. Update/delete/restore stay **Company Admin (own company) or Super Admin
only** — Underwriter can add a broker but not edit/deactivate one, same asymmetry as the identity
invite flow. `GET /brokers`/`GET /brokers/{id}` are open to **any** authenticated company user
(Broker, Underwriter, Company Admin), scoped to their own company, so an Underwriter creating a
submission on behalf of a broker contact can look one up without needing admin rights.

### `POST /api/v1/brokers`
- **Purpose:** the "Add Broker" action — records an external broker company/contact, with an
  optional toggle to also grant that contact platform login.
- **Auth required:** Yes (Company Admin or Underwriter — own company; Super Admin — any company
  via an explicit `company_id` query parameter, same pattern as `POST /users/invite` in §2)
- **Request body** (`BrokerCreateRequest`), without login:
  ```json
  { "first_name": "John", "last_name": "Smith", "company_name": "CFC Limited" }
  ```
  With login granted (`email` becomes required):
  ```json
  {
    "first_name": "John", "last_name": "Smith", "company_name": "CFC Limited",
    "email": "john@cfc.example", "grant_login": true
  }
  ```
- **Response `201`** (`Broker`), without login:
  ```json
  {
    "id": "b1a2...", "company_id": "9c21...", "first_name": "John", "last_name": "Smith",
    "email": null, "company_name": "CFC Limited", "user_id": null,
    "login_allowed": false, "invitation_token": null,
    "created_at": "2026-09-10T09:00:00Z", "deleted_at": null
  }
  ```
  With login granted (`grant_login: true`) — **added 2026-09-11**, note the new
  `invitation_token` field:
  ```json
  {
    "id": "b1a2...", "company_id": "9c21...", "first_name": "John", "last_name": "Smith",
    "email": "john@cfc.example", "company_name": "CFC Limited", "user_id": null,
    "login_allowed": false, "invitation_token": "9f8a7b6c...",
    "created_at": "2026-09-10T09:00:00Z", "deleted_at": null
  }
  ```
- **Possible errors:** `400` if `grant_login` is `true` but `email` is missing; `403` if the
  caller isn't Company Admin/Underwriter/Super Admin.
- **Frontend usage notes:**
  - `grant_login: true` triggers the **existing** invitation flow behind the scenes (same
    `role: broker` invitation §2/§3 already document) — it does not create a `User` immediately;
    `user_id` stays `null` in this response even when `grant_login` was `true`. It only becomes
    non-null once that person actually accepts the invitation (§3), and even then only the next
    time this broker record is read (`GET /brokers/{id}` or a `GET /brokers` list row) — there is
    no push/webhook for it.
  - **`invitation_token`** is populated **only** on this creating response, **only** when
    `grant_login` was `true` — the same manual-fallback token `POST /companies`/`POST
    /users/invite` already return (§2), for when invitation email delivery doesn't arrive (e.g. an
    SES account still in sandbox mode can only deliver to verified recipients). `GET /brokers`/
    `GET /brokers/{id}` never return it, on this row or any other — capture it in
    `AddBrokerModal.tsx`'s success state (e.g. "copy invite link" affordance, same UX as the
    Invite User screen in §2) at creation time, or it's gone for good; there's no way to retrieve
    it again later.
  - There is currently no "grant login later" action on an existing contact-only broker — the
    choice is made at creation time only. If you need to add login for a broker created without
    it, that's not yet supported by the API.
  - Inviting a Broker the "old" way (§2's `POST /users/invite`, `role: broker`) now also lands a
    row here automatically the moment that person accepts (`login_allowed: true`, `company_name:
    null`) — you don't need to separately call `POST /brokers` for someone invited that way.

### `GET /api/v1/brokers`
- **Purpose:** **the** broker list screen — every broker on the platform, whether an
  externally-added contact or a real logged-in platform Broker `User`. Also doubles as the
  lookup a submission-creation screen would use to attribute a quote to an existing broker.
- **Auth required:** Yes (any authenticated company user)
- **Query parameters:** `search` (case-insensitive substring match against
  `company_name`/`first_name`/`last_name`), `company_id` (Super Admin only), `page`, `page_size`
- **Response `200`:**
  ```json
  {
    "items": [
      { "id": "b1a2...", "company_name": "CFC Limited", "first_name": "John", "last_name": "Smith", "login_allowed": false, "...": "..." },
      { "id": "c3d4...", "company_name": null, "first_name": "Jane", "last_name": "Underwriter", "login_allowed": true, "...": "..." }
    ],
    "total": 2, "page": 1, "page_size": 50
  }
  ```
- **Frontend usage notes:** render the login badge/column off `login_allowed`, not off any other
  field — a `null` `company_name` (the second row above) means a real platform Broker `User` with
  no external company ever recorded, not a data-loading error; show it blank, with an "edit" path
  to fill it in (`PATCH /brokers/{id}`).

### `GET /api/v1/brokers/{brokerId}` / `PATCH /api/v1/brokers/{brokerId}` / `DELETE /api/v1/brokers/{brokerId}` / `POST /api/v1/brokers/{brokerId}/restore`
- Standard get/update/soft-delete/restore, matching every other soft-deletable resource in this
  API. `PATCH`/`DELETE`/`restore` are Company Admin (own company)/Super Admin only; `GET` is open
  to any authenticated company user (same scoping as the list endpoint above).

### Attributing a submission to a broker contact
`POST /api/v1/submissions` and `PATCH /api/v1/submissions/{submissionId}` both accept an optional
`broker_contact_id` (a `Broker.id` from this section) — purely descriptive attribution, e.g. "this
quote request came from CFC Limited/John Smith." **This is deliberately separate from, and never
a substitute for, `broker_id`** (§2's existing field, unaffected by this section): `broker_id`
governs which logged-in platform Broker can see the submission (unchanged); `broker_contact_id`
never affects who can see anything, even if that `Broker` record's `user_id` later gets linked to
a real logged-in user. Don't build a UI that implies granting a broker login retroactively
unlocks visibility of submissions already attributed to them via `broker_contact_id` — it does
not, by design.

---

## 3. User Invitation Email & Acceptance Flow

There is **no separate "send invitation email" endpoint** — email dispatch is
a side-effect of `POST /api/v1/companies` (and of `POST /api/v1/users/invite`),
handled server-side via SES. The frontend has nothing to call for step 3
itself beyond what's already covered in §2 — it only needs to render the
"accept invitation" screen the emailed link points to.

### `POST /api/v1/invitations/{token}/accept`
- **Purpose:** the invited user lands here (via the emailed link, or the
  fallback token from §2), sets their password, and completes their profile.
- **Auth required:** No (`security: []`) — the `token` in the URL is the credential.
- **Path parameters:** `token` (string, from the invitation email or the API fallback)
- **Request body** (`InvitationAcceptRequest`):
  ```json
  { "full_name": "Jane Doe", "password": "at-least-8-chars" }
  ```
- **Response `200`** (`UserProfile`, `status` now `active`):
  ```json
  { "id": "...", "email": "jane@example.com", "full_name": "Jane Doe", "company_id": "9c21...", "roles": ["company_admin"], "status": "active" }
  ```
- **Possible errors:** not explicitly enumerated in the spec — expect
  `400`/`404` for an invalid or expired token (not documented; verify against
  the running backend).
- **Frontend usage notes:** on success, route straight to the Login screen
  (§4) — this endpoint does not itself return an access token, so the user
  must log in with their new password next.

---

## 4. User Login

Same endpoint as §1 (`POST /api/v1/auth/login`) — any accepted user (Company
Admin, Underwriter, Broker) authenticates the same way as the Super Admin.

- **JWT/token handling:** `LoginResponse.access_token` is a bearer token, same
  shape regardless of role. Send `Authorization: Bearer <access_token>` on
  every request.
- **Staying logged in (added 2026-11-06):** the `access_token` lasts **1 hour
  from login**, whether or not the user is active. Without a refresh, users
  see "Your session has expired" partway through their work. Login now also
  returns a `refresh_token` (valid 30 days). Use it like this:
  - **Store both tokens** from the login response. Keep the `refresh_token`
    somewhere that survives a page reload (e.g. `localStorage`) if users
    should stay logged in across tabs/reloads; otherwise `sessionStorage`.
  - **Refresh before expiry:** about 5 minutes before `expires_in` runs out,
    call `POST /api/v1/auth/refresh` (below) and replace both stored tokens
    with the response.
  - **Refresh on `401` too:** if any call returns `401`, call
    `/auth/refresh` once, then retry the original request with the new
    token. Only if the refresh itself returns `401` should you show "Your
    session has expired" and send the user to login. A laptop that was
    asleep will miss the timer, so this path matters.
  - **One refresh at a time:** if several requests fail with `401` at once,
    share a single in-flight refresh call between them instead of starting
    one per request.
  - **Uploads:** retrying a failed upload after a refresh needs the original
    file still in memory, so keep it until the upload succeeds.
- **`POST /api/v1/auth/refresh`**
  - **Auth required:** No — don't send `Authorization` (the access token may
    already have expired).
  - **Request body:** `{ "refresh_token": "<from login or last refresh>" }`
  - **Response `200`:** same shape as login:
    ```json
    { "access_token": "eyJraWQ...", "token_type": "bearer", "expires_in": 3600, "refresh_token": "eyJjdHk..." }
    ```
    `refresh_token` is currently the same value you sent, but always store
    whatever comes back, in case rotation is turned on later.
  - **Errors:** `401` — refresh token invalid, expired (30 days after
    login), revoked by logout, or the user was disabled. Send the user to
    login.
- **Logout:** `POST /api/v1/auth/logout-event`
  - **Purpose:** records a logout for audit, and revokes the refresh token
    if you send it — call it on explicit sign-out.
  - **Auth required:** Yes
  - **Request body (optional):** `{ "refresh_token": "<stored refresh token>" }`.
    Always send it, otherwise the refresh token keeps working for up to 30
    days after logout.
  - **Response:** `202` (logout event recorded)
  - **Frontend usage notes:** the current `access_token` stays valid until
    its own expiry (at most 1 hour), so the frontend must also discard both
    stored tokens locally. Session/token expiry (as opposed to an explicit
    logout click) is not audited at all — there is no Cognito trigger
    equivalent for that case.
- `POST /api/v1/auth/login-event` exists in the spec but is an **internal**
  endpoint invoked by a Cognito Lambda trigger, not something the frontend
  ever calls directly.

---

## 5. Dashboard

Per the brief, keep this screen to a single primary action: **"Compare
Documents."** No API call is strictly required to render this screen — it's
just a button.

**Frontend usage notes:** clicking "Compare Documents" should start a new
submission (§6). Everything else the spec offers for a dashboard
(`GET /api/v1/dashboard/my-tasks`, `/pending-reviews`, `/ai-queue`,
`/recent-reports`, `/statistics`) is optional decoration, not required for
the minimal demo — listed here for completeness only, not to be built unless
the client demo benefits from it:

| Endpoint | Purpose |
|---|---|
| `GET /api/v1/dashboard/my-tasks` | role-aware task list |
| `GET /api/v1/dashboard/pending-reviews` | items awaiting the caller's review |
| `GET /api/v1/dashboard/ai-queue` | AI processing queue status (Company Admin/Super Admin) |
| `GET /api/v1/dashboard/recent-reports` | recently published reports |
| `GET /api/v1/dashboard/statistics` | aggregate stats |

---

## 5a. Submission List (status/progress overview)

**Added 2026-08-19.** Not required for the minimal "Compare Documents" demo, but this is the
endpoint to build a real submissions list/table screen against — it returns everything needed to
show status and latest activity at a glance without opening each submission.

### `GET /api/v1/submissions`
- **Purpose:** paginated, enriched list of submissions.
- **Auth required:** Yes. Super Admin → all companies; Company Admin/Underwriter → own company,
  all brokers; Broker → own submissions only.
- **Query params:** `company_id`, `broker_id`, `underwriter_id`, `status`, `date_from`, `date_to`,
  `page` (default 1), `page_size` (default 50). There is **no** free-text search param, despite
  what the OpenAPI spec's `qParam` might suggest — omit it.
- **Response `200`** (flat envelope — `{items, total, page, page_size}`, **not** a nested
  `{items, page: {...}}` shape):
  ```json
  {
    "items": [
      {
        "id": "e1a2...",
        "status": "documents_pending",
        "display_status": "Additional Documents Required",
        "product_line": "personal_motor",
        "insured_company_name": "Friend Haulage Ltd",
        "insured_company_number": "01234567",
        "created_at": "2026-08-19T09:00:00Z",
        "submitted_at": "2026-08-19T09:05:00Z",
        "updated_at": "2026-08-19T09:12:00Z",
        "created_by": { "id": "u1...", "name": "Ada Underwriter", "role": "underwriter" },
        "broker": { "id": "u2...", "name": "Bob Broker", "role": "broker" },
        "underwriter": { "id": "u1...", "name": "Ada Underwriter", "role": "underwriter" },
        "document_count": 2,
        "last_document_upload": { "uploaded_by": "u2...", "uploaded_by_name": "Bob Broker", "uploaded_at": "2026-08-19T09:10:00Z" },
        "report_status": null,
        "report_published": false,
        "pending_documents_reason": "Missing proof of ID",
        "last_activity": { "occurred_at": "2026-08-19T09:12:00Z", "label": "Additional documents requested", "actor_name": "Ada Underwriter" },
        "risk_scoring": null
      }
    ],
    "total": 1,
    "page": 1,
    "page_size": 50
  }
  ```
- **Frontend usage notes:**
  - `display_status` is the field to render as the headline status chip (e.g. "Additional
    Documents Required", "Under Analysis", "Approved", "Rejected", "Published") — **do not** use
    the raw `status` field for this; `status` is the raw 11-state lifecycle value and is not
    automatically kept in sync with report/AI outcomes (nothing on the backend advances it when a
    report is approved/rejected/published or when AI analysis completes).
  - `created_by` is who actually clicked "create" — it can differ from `broker` when a Company
    Admin or Underwriter created the submission on behalf of a broker. It's `null` only if the
    creating actor's audit trail is somehow missing (shouldn't happen in practice).
  - `document_count`/`last_document_upload` reflect current, non-deleted documents only.
  - `pending_documents_reason` is only populated while `status` is `documents_pending` — it's the
    most recent additional-documents-request message (see §6c below).
  - This is a genuinely different response shape from `GET /api/v1/submissions/{id}` (which
    returns the plain `Submission` object, unenriched) — don't try to reuse one type for both.
  - **Added 2026-10-30 (Risk Scoring, §6d):** a new
    `risk_scoring` field. For an internal user on a Haulage Fleet submission that has been
    risk-scored, it is
    `{ "status": "approved", "current_score": 96, "band_key": "ok_to_quote", "band_label": "OK to quote", "decision": "generate_vri" }`.
    It is `null` for personal lines, for fleet submissions not yet scored, and **always for
    Brokers** (the report is internal). `display_status` gains four fleet-only values. They are
    applied while `risk_scoring_required` is true and the VRI is still locked: on every such
    submission for the new portal (header `X-Risk-Scoring-Enforced: true`, §6d), and for the
    existing portal only once Risk Scoring has been started on it, so its list reads exactly as
    before:
    - **"With Underwriting"**: the only one a Broker ever sees for this stage. No risk detail
      reaches a Broker.
    - **"Risk Scoring"**: scoring is required and not yet approved.
    - **"Risk Score Approved"**: approved, no decision yet.
    - **"Not Proceeding"**: the underwriter chose Do not proceed. The submission is not closed
      and can still go on to Generate VRI.

    "Additional Documents Required", "Under Analysis" and the report-derived values still take
    priority over these when they apply.
  - **Also changed 2026-10-30:** for a Broker, `last_activity` now skips the internal
    underwriting events their own timeline (§6c) already hides: "AI analysis finished", report
    approve/reject, and every Risk Scoring event. Previously the list row could show one of these
    to a Broker even though the timeline didn't.

---

## 5b. Notifications (bell icon / activity inbox)

**Not previously documented here, even though it's been fully built since the Notification
module landed** — this is the "see some activity" option to put in the header/top bar. Three
endpoints, all self-scoped (the caller's own notifications only, no role restriction) and already
covered by the OpenAPI spec. Fires on three events: a submission is received, an AI Review is
ready to view, a report is published — each gated by the recipient's own company's
`NotificationPreferences` (Tenancy module), so a user may legitimately see fewer than expected if
a Company Admin has turned one of those three off.

### `GET /api/v1/notifications/unread-count`
- **Purpose:** the number to show on the bell icon's badge.
- **Auth required:** Yes — any authenticated user, own notifications only.
- **Response `200`:**
  ```json
  { "count": 3 }
  ```
- **Frontend usage note:** counts `channel: in_app` rows only — a queued/sent email notification
  never contributes to this badge.

### `GET /api/v1/notifications`
- **Purpose:** the dropdown/panel list when the bell icon is clicked.
- **Auth required:** Yes — any authenticated user, own notifications only.
- **Query params:** `read` (bool, optional — `false` to show only unread), `page` (default 1),
  `page_size` (default 50).
- **Response `200`** (flat envelope, same shape as every other list endpoint in this API —
  `{items, total, page, page_size}`, not the OpenAPI spec's nested `{items, page}` shape):
  ```json
  {
    "items": [
      {
        "id": "n1...",
        "channel": "in_app",
        "template_code": "report_ready",
        "payload": { "submission_id": "e1a2..." },
        "status": "sent",
        "read_at": null,
        "sent_at": "2026-08-19T09:12:00Z"
      }
    ],
    "total": 1,
    "page": 1,
    "page_size": 50
  }
  ```
  **Real `template_code` values today** (`NotificationTemplate`): `submission_received`,
  `report_ready` (an AI Review is ready to view), `report_published`. Every payload today is just
  `{ "submission_id": "..." }` — use it to deep-link to that submission (e.g. `GET /submissions/
  {submission_id}/timeline`, §6c, for the full context) and pick the notification's display text
  from `template_code`, since there's no separate human-readable "title"/"body" field in the
  response.
- **Frontend usage note:** this is the *recipient's* inbox, not a per-submission activity feed —
  for "what happened on this submission," use `GET /submissions/{id}/timeline` (§6c) instead;
  this endpoint is "what should I, personally, go look at."

### `POST /api/v1/notifications/{notificationId}/read`
- **Purpose:** mark one notification read (e.g. on click).
- **Auth required:** Yes — self-scoped; returns 403 (not 404) if the notification belongs to
  another user.
- **Response `200`** (`Notification`, with `read_at` now set):
  ```json
  { "id": "n1...", "channel": "in_app", "template_code": "report_published", "payload": { "submission_id": "e1a2..." }, "status": "sent", "read_at": "2026-08-19T10:00:00Z", "sent_at": "..." }
  ```
- **Frontend usage note:** call this on click-to-open, then decrement the bell badge locally (or
  re-fetch `unread-count`) rather than re-fetching the whole list.

---

## 6. Upload Documents

This is a two-step flow: create a submission, then batch-register documents
against it (which returns presigned upload targets the frontend uploads
directly to).

### `POST /api/v1/submissions`
- **Purpose:** creates the container ("Compare Documents" click triggers this).
- **Auth required:** Yes — any company user (Broker, Underwriter, or Company Admin; ADR-0004's
  open workflow RBAC for the POC phase). Omit `broker_id` to create the submission for yourself,
  regardless of your role; only Super Admin is blocked (no company context to create it under).
- **Request body** (`SubmissionCreateRequest`):
  ```json
  { "broker_id": null, "notes": "Demo submission" }
  ```
- **Response `201`** (`Submission`):
  ```json
  {
    "id": "e1a2...", "company_id": "9c21...", "broker_id": "...",
    "underwriter_id": null, "status": "draft", "notes": "Demo submission",
    "insured_company_name": null, "insured_company_number": null,
    "created_at": "...", "submitted_at": null, "document_count": 0, "deleted_at": null
  }
  ```
- **Frontend usage note:** `broker_id: null` resolves to the calling user's own `user_id` in the
  response, whatever their role — no separate Broker account is needed for this minimal demo.
- **Added 2026-08-12 — `insured_company_name`/`insured_company_number` (both optional strings,
  max 255/100 chars).** For a Broker "Get New Quote" flow that asks for the prospective insured's
  own company name/registration number **before** any document upload — pass them straight on
  this same `POST /api/v1/submissions` call:
  ```json
  { "notes": "Demo submission", "insured_company_name": "Friend Haulage Ltd", "insured_company_number": "01234567" }
  ```
  These are distinct from `company_id` above (the tenant brokerage/MGA using this platform, not
  the client being insured) and from the later AI-extracted
  `structured_summary.company_details` (§7 — only exists post-upload, once documents have been
  analysed). Both are also editable afterwards via `PATCH /api/v1/submissions/{id}` (same two
  field names, `SubmissionUpdateRequest`) while the submission is still a Broker-owned draft.

### `POST /api/v1/submissions/{submissionId}/documents`
- **Purpose:** register a batch of 1–20 files against the submission in one
  call; returns one **presigned S3 POST target per file**, in request order.
- **Auth required:** Yes — any company user, own submission/company (ADR-0004)
- **Path parameters:** `submissionId` (uuid)
- **Request body** (`DocumentBatchUploadRequest`, one entry per file):
  ```json
  {
    "documents": [
      { "filename": "policy.pdf", "content_type": "application/pdf", "size_bytes": 245678, "document_type": "policy" },
      { "filename": "schedule.xlsx", "content_type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "size_bytes": 98214, "document_type": "schedule" }
    ]
  }
  ```
- **Accepted file types** (`SupportedContentType`): PDF, DOC, DOCX, XLS, XLSX,
  PPT, PPTX, CSV, TXT, RTF, XML, JSON, HTML.
- **Limits:** 1–20 documents per request (`minItems`/`maxItems` on the
  schema); **all-or-nothing** — if any single item fails validation, none are
  created. Maximum file size in bytes is **not specified anywhere in the
  spec** — don't invent a number for the UI; check with the backend team if
  the demo needs a hard limit message.
- **Added 2026-08-19 — optional `comment`/`responds_to_comment_id` on the batch (not per file).**
  If the broker is uploading in response to an underwriter's request (§6c), pass a comment
  describing the batch:
  ```json
  {
    "documents": [ "...as above..." ],
    "comment": "Here's the missing proof of ID and the updated schedule.",
    "responds_to_comment_id": "cmt1..."
  }
  ```
  This creates one `SubmissionComment` (visible via §6c's endpoints) linked to every document in
  the batch — omit both fields for a plain upload with no accompanying message.
- **Response `201`** (`DocumentBatchUploadResponse`):
  ```json
  {
    "documents": [
      {
        "document": { "id": "d1...", "submission_id": "e1a2...", "approval_status": "pending", "current_version": { "version_number": 1, "original_filename": "policy.pdf", "virus_scan_status": "clean", "is_current": true, "...": "..." }, "...": "..." },
        "upload_url": "https://s3.eu-west-2.amazonaws.com/bucket-name",
        "upload_fields": { "key": "...", "policy": "...", "x-amz-signature": "...", "...": "..." }
      }
    ]
  }
  ```
- **Frontend usage notes — how to upload multiple files:**
  1. Call this endpoint once with metadata for every file (filename,
     content_type, size_bytes) to get back one presigned target per file.
  2. For each returned entry, build a `multipart/form-data` `POST` directly
     to `upload_url`, with every key in `upload_fields` added as a form field
     **followed by** the actual file blob as the final `file` field (standard
     S3 presigned-POST convention — the fields must be defined in a
     `multipart/form-data` request per the standard S3 POST policy contract,
     which is what `upload_fields` encodes). This upload goes straight from
     the browser to S3, **not** through this backend.
  3. ~~Poll `GET /api/v1/submissions/{submissionId}/documents` afterwards to
     confirm `virus_scan_status` moves from `pending` to `clean`~~ — **no
     longer needed.** No virus scanner is wired up in this phase, so
     `virus_scan_status` is now created as `clean` immediately (never
     `pending`) — proceed straight to AI analysis after upload, don't poll
     this field at all.

### `GET /api/v1/submissions/{submissionId}/documents`
- **Purpose:** list/poll all documents attached to the submission.
- **Auth required:** Yes (same visibility as `GET /submissions/{id}`)
- **Response `200`:** array of `Document`.

---

## 6a. Haulage Fleet Submissions (a second product line)

**Added 2026-08-03 — a new product line, distinct from everything in §1–§13**, which are all
built for personal-lines, single-vehicle motor insurance. Commercial Haulage Fleet is a different
data shape entirely: many vehicles, an aggregated multi-year Confirmed Claims Experience (CCE)
instead of a personal driving record, and a price that is **calculated by deterministic Python
code**, never LLM-estimated (`docs/architecture/adr/0005-deterministic-fleet-rating-engine.md`).
Full business/rating detail: `docs/ai-analysis/HAULAGE_FLEET_KNOWLEDGE_BASE.md`.

### Create a Haulage Fleet submission

Same endpoint as §6, one extra field on `SubmissionCreateRequest`:

```json
{ "notes": "Demo fleet submission", "product_line": "haulage_fleet" }
```

`product_line` defaults to `"personal_motor"` if omitted — every existing submission and every
call site in §6–§13 above is completely unaffected. The response `Submission` now carries
`"product_line": "haulage_fleet"`. This single field is what makes `POST .../ai-reviews/retry`
(§7) route to the fleet extraction + rating pipeline instead of the personal-lines one.

**Added 2026-10-30 — Risk Scoring step for new fleet submissions (§6d).** A fleet submission
created from now on comes back with `"risk_scoring_required": true` and `"vri_unlocked_at": null`.

The backend enforces the step **only for requests from the new Risk Scoring portal**, which sends
the header `X-Risk-Scoring-Enforced: true` (§6d, "Two frontends, one backend"):
- **Old portal (no header).** Nothing is locked. Its analysis and report flow works exactly as
  before.
- **New portal (header sent).** Until the risk score is approved and **Generate VRI** chosen, the
  backend refuses the following with `409 risk_scoring_incomplete`:
  - `retry`, `prompt` and `force-provider` (§7)
  - `POST /ai-reviews/{id}/select` (Create Report on the direct-entry path)

Fleet submissions created before this change have `risk_scoring_required: false` and are never
gated. See §6d for the full step, its endpoints and the frontend build checklist.

### Two ways to get vehicle/claims data onto a fleet submission

1. **Enter data directly** via the endpoints below — this is the **recommended path for the
   frontend to build against**: fully wired end-to-end (see the fixed status note below),
   synchronous (no polling anywhere), and doesn't depend on document storage/extraction quality.
2. **Upload documents and let AI Orchestration extract them** — same `retry`/poll flow as §7,
   routed differently server-side based on `product_line`. More realistic long-term, but depends
   on `document_storage=s3` with real bytes and real Bedrock access (same pre-existing limitation
   §7 already documents for personal lines) — treat as a later enhancement, not what to build
   the UI around first.

**Status (fixed 2026-08-03): the direct-entry path now reaches a `Report`.** `POST .../fleet-
rating-calculations` wraps its result into an `AIReview` automatically and returns its id
(`ai_review_id`) in the response — pass that straight to `POST /ai-reviews/{id}/select` (§8) to
get a `Report`, no document upload needed at all. This is exactly what §6b below builds.

### `POST /api/v1/submissions/{submissionId}/vehicles`
- **Purpose:** add one Vehicle Schedule row.
- **Auth required:** Yes — any company user, own submission/company (ADR-0004)
- **Request body** (`VehicleCreateRequest`):
  ```json
  { "vehicle_type": "44T", "cover": "COMP", "vehicle_make": "DAF", "vehicle_model": "XF", "registration_number": "ABC123" }
  ```
- **Response `201`** (`Vehicle`): same fields plus `id`, `submission_id`.
- **Frontend usage notes:** call once per vehicle — **there is no batch-create endpoint** for
  vehicles (unlike document upload's batch endpoint, §6), so a "paste/import a schedule" UI must
  loop one `POST` per row itself. `vehicle_type` must be one of the bands in `docs/ai-analysis/
  HAULAGE_FLEET_KNOWLEDGE_BASE.md` §1.2 (`Car`, `High-performance Cars`, `3.5T`, `7.5T`, `18T`,
  `26T/32T`, `44T`, `More than 44T`, `Special Type`, `Trade Plate`); `cover` is one of
  `COMP`/`LUFT`/`TPO`/`TPFT`. Neither is enforced by a database constraint (these are still
  client-unconfirmed placeholder values, knowledge base §8) — **render both as dropdowns, not free
  text**, to avoid a silently-zero-rated category from a typo.

### `GET /api/v1/submissions/{submissionId}/vehicles`
List every Vehicle Schedule row for a submission.

### `DELETE /api/v1/fleet-vehicles/{vehicleId}`
Soft-delete a Vehicle Schedule row. Response `204`.

### `POST /api/v1/submissions/{submissionId}/claims-experience-periods`
- **Purpose:** add one 12-month Confirmed Claims Experience period.
- **Request body** (`ClaimsExperiencePeriodCreateRequest`):
  ```json
  {
    "policy_period_start": "2023-05-21", "policy_period_end": "2024-05-19",
    "accounting_year": 2023, "vehicle_years": 7.82, "total_number_of_claims": 5,
    "number_of_ws_and_nil_claims": 1, "amount_claims_paid_ad": 6600,
    "amount_claims_paid_ft": 2500, "amount_claims_paid_tp": 132865,
    "claims_smoother": 115000, "inflation_percentage": 7.5, "include": true
  }
  ```
- **Response `201`** (`ClaimsExperiencePeriod`): the above plus `id`, `submission_id`, and a
  computed, read-only `total_claims_cost` (paid + outstanding across AD/FT/TP — never send this
  field yourself).
- **Frontend usage notes:** the example above is the client's own Friend Haulage Ltd worked
  example (knowledge base §5) — a good realistic value set for a demo. `number_of_ws_and_nil_claims`
  and `claims_smoother` are underwriter judgement calls, not derived by the API — see knowledge
  base §8 items 3–4 for why there's no rule to automate them yet; render them as plain editable
  number fields with a short explanatory tooltip, not something the UI calculates.

### `GET /api/v1/submissions/{submissionId}/claims-experience-periods`
List every CCE period for a submission.

### `POST` / `GET /api/v1/submissions/{submissionId}/claims-listing-entries`
Same pattern, one individual claim per call (`ClaimsListingEntryCreateRequest`/
`ClaimsListingEntry` — `loss_type`, `driver`, `liability`, `amount_paid`, etc.). **Not consumed by
the rating engine at all** — reserved for a future claims root-cause capability (the client's
"Challenge 4", not built yet, knowledge base §7.4). Build this screen last/optionally; nothing
downstream depends on it.

### `POST /api/v1/submissions/{submissionId}/fleet-rating-calculations`
- **Purpose:** run the deterministic rating engine against **whatever Vehicle Schedule + CCE data
  is currently persisted** for the submission, persist an immutable snapshot of every intermediate
  value, and wrap it into a selectable `AIReview`.
- **Request body** (`FleetRatingCalculationRequest`, all fields optional):
  ```json
  {
    "override_ccpv_input": 4250, "number_of_vehicles_on_cce": 11,
    "commercial_discount_percentage": 0.1, "ipt_percentage": 0.12
  }
  ```
  `override_ccpv_input: 0` (the default) defers to the calculated overall inflated CCPV.
  **Added 2026-08-04:** `commercial_discount_percentage`/`ipt_percentage` (KB §5.4/§6.8's downstream
  invoice block) are **fractions**, not 0-100 numbers — `0.1` for 10%, not `10`. Both default to
  `0.0` — the client hasn't confirmed real per-deal figures yet (KB §8 item 8), and a `0.0` default
  still produces a valid, honest Total Payable (`== Calculated GWP`), not a blocked state. Don't
  send `10`/`12` expecting percent semantics.
- **Response `201`** (`FleetRatingCalculation`):
  ```json
  {
    "id": "...", "submission_id": "...", "calculated_at": "...", "calculated_by": "...",
    "ai_review_id": "3f2a1b9c-...",
    "inputs_snapshot": { "periods": ["..."], "vehicle_counts": {"...": "..."} },
    "result_snapshot": {
      "fleet_rating": { "periods": ["..."], "subtotals": {"...": "..."}, "override_variant": {"rate_required_excl_ipt": 71923.08, "...": "..."} },
      "rpv_apportionment": { "base_rpv": {"COMP": 105, "LUFT": 35, "TPO": 75, "TPFT": 90}, "categories": ["..."], "advisory_total_premium": 73155.0 },
      "invoice": { "calculated_gwp": 73155.0, "commercial_discount_amount": 7315.5, "discounted_gwp": 65839.5, "ipt_amount": 7900.74, "total_payable": 73740.24, "rate_adequacy": 0.9153 }
    }
  }
  ```
  **Added 2026-08-04:** `result_snapshot.invoice` — the final `Calculated GWP → −discount →
  Discounted GWP → +IPT → Total Payable` figure, plus its own rate-adequacy check (`discounted_gwp
  / required_premium`), distinct from `rpv_apportionment.rate_adequacy`'s advisory-only check.
  Rendered into the `summary` report section alongside everything else in this response; also
  reachable raw via `Report.structured_summary.invoice` once selected (§8/§13's "raw JSON" pattern).
- **Possible errors:** `400` if no CCE periods are recorded for the submission yet.
- **Frontend usage notes:** returns the full result **synchronously — no polling, unlike §7's AI
  analysis**. `ai_review_id` is the key field: pass it straight to `POST /ai-reviews/{id}/select`
  (§8) to produce a `Report`. Calling this endpoint again (e.g. after adding a vehicle, or trying
  a different `override_ccpv_input`) is a normal "recalculate" action — nothing is ever
  overwritten, each call adds a new `FleetRatingCalculation` and a new `AIReview` (superseding the
  previous one, same as retrying personal-lines AI analysis does).

### `GET .../fleet-rating-calculations/latest` and `GET .../fleet-rating-calculations`
Fetch the most recent calculation, or the full history (newest first), for a submission.
`ai_review_id` is always `null` on these two — it's only populated on the `POST` response, at the
moment the review is created.

---

## 6b. Haulage Fleet Frontend Workflow (build this)

A concrete screen-by-screen workflow for the **direct-entry path** (§6a) — hand this section to
whoever is building the fleet UI. It reuses §8–§11 (Review/Edit/Approve/Publish Report) completely
unchanged; everything fleet-specific happens before that point.

### Screen 1 — New Fleet Submission
- **Action:** a "New Fleet Submission" button (separate from, or a toggle alongside, the existing
  "Compare Documents" button in §5's Dashboard).
- **Call:** `POST /api/v1/submissions` with `{ "product_line": "haulage_fleet", "notes": "..." }`.
- **Result:** store the returned `Submission.id`; navigate to Screen 2.

### Screen 2 — Vehicle Schedule
- **Purpose:** build up the fleet's vehicle list — a table/spreadsheet-like UI, not a single form.
- **On load:** `GET /api/v1/submissions/{id}/vehicles` — render as rows.
- **"Add Vehicle" row/modal:** a small form (make, model, **type** dropdown, **cover** dropdown,
  registration, VIN, first/last date on cover) → `POST /api/v1/submissions/{id}/vehicles` → append
  the returned row to the table.
- **Delete:** a bin icon per row → `DELETE /api/v1/fleet-vehicles/{vehicleId}` → remove from the
  table (no confirmation dialog needed — it's a soft delete).
- **Navigation:** a "Next: Claims History" button, enabled once at least one vehicle exists (the
  engine can still run with zero vehicles, but a fleet with no vehicles isn't a meaningful demo).

### Screen 3 — Claims Experience (CCE)
- **Purpose:** one row per policy year — this is the data the price is actually calculated from.
- **On load:** `GET /api/v1/submissions/{id}/claims-experience-periods`.
- **"Add Period" row/modal:** dates, accounting year, vehicle-years, claim counts, paid amounts
  (AD/FT/TP), outstanding amounts, smoother, excess, inflation %, an "include this period" toggle
  → `POST /api/v1/submissions/{id}/claims-experience-periods`.
- **Display `total_claims_cost`** (read-only, returned by the API) as a computed column so the
  user can sanity-check it against their own source document.
- **Navigation:** "Calculate Rating" button, enabled once at least one period exists (the API
  returns `400` otherwise — disable the button rather than letting the user hit that error).

### Screen 4 — Calculate & Preview
- **Purpose:** let the underwriter see the price before committing to a report.
- **Fields:** an optional "Override CCPV" number input (defaults to blank/0 → the API defers to
  the calculated figure) and an optional "Number of vehicles on CCE" input (defaults to blank →
  the API falls back to the current Vehicle Schedule count).
- **Call:** `POST /api/v1/submissions/{id}/fleet-rating-calculations` with those two optional
  fields. **No polling** — show a brief spinner, then render the result directly from the
  response (it's synchronous).
- **Render:** pull the headline figure from
  `result_snapshot.fleet_rating.override_variant.rate_required_excl_ipt` and show the RPV table
  from `result_snapshot.rpv_apportionment.categories` (same shape as the worked example in §6a) —
  this is your "preview the price" moment, before the user commits to turning it into a report.
- **"Recalculate" button:** re-run this same call (e.g. after changing the override) — just
  replace the previously-shown result, no need to keep old previews on screen.
- **"Create Report" button:** `POST /api/v1/ai-reviews/{ai_review_id}/select` using the
  `ai_review_id` from the calculation response → navigate to Screen 5 (§8's Review Report) with
  the returned `Report`. **Updated 2026-10-30:** when the submission has
  `risk_scoring_required: true`, the button is replaced by **"Next: Risk Scoring"** (Screen 4a).
  Create Report moves to the end of Screen 4a and stays disabled until `vri_unlocked_at` is set;
  otherwise `select` returns `409 risk_scoring_incomplete`. Keep the last `ai_review_id` from
  this screen so Screen 4a can use it.

### Screen 4a — Risk Scoring (added 2026-10-30, mandatory for new fleet submissions)
- **Purpose:** score the risk against the Relentless question set before any report is created.
  This is the same step and the same `RiskScoringStep` component as the document-upload path;
  §6d has every endpoint and the full UI specification.
- **On this path specifically:**
  - There are usually no documents. **Run risk scoring** initialises the assessment with every
    question *Not answered*, except company details already keyed in (trading name, address,
    registration number and so on, which show as `source: "manual_entry"`).
  - The underwriter enters the remaining answers with the row editor's **Enter answer** action.
  - The score starts at or near the worst case (414) and comes down as answers are entered. That
    is expected behaviour (§6d, "How the score works").
  - Documents can still be uploaded from inside the step. After that, **Re-run risk scoring**
    reads them.
- **Navigation:** Approve risk score → **Generate VRI**, which here means **Create Report**:
  1. `POST .../risk-assessment/decision {generate_vri}`
  2. `POST /ai-reviews/{ai_review_id}/select`
  3. Go to Screen 5.

  **Do not proceed** keeps the submission parked on this screen.

### Screen 5 onward — Review / Edit / Approve / Publish
Identical to §8–§11 — no fleet-specific differences. `Report.sections[0]` (`summary`) renders the
full calculation trail as Markdown (CCE table, premium variants, RPV matrix, and — added
2026-08-04 — the base RPV table and the final invoice block: Calculated GWP → discount →
Discounted GWP → +IPT → Total Payable); the same data is also available raw on
`Report.structured_summary.fleet_rating`/`.rpv_apportionment`/`.invoice` if you'd rather build
custom components (same "two ways to render" choice §13 already describes for personal lines).
Also note: as of this update, a `Report` now only ever has **3** sections (`summary`/
`compliance_assessment`/`recommendations`) — `policy_comparison` was never rendered by any product
line and is no longer seeded as a permanently-empty fourth; don't build UI that assumes 4 fixed
section slots. **Updated 2026-08-04**: `compliance_assessment` now renders a fact-finder
completeness table for a direct-entry fleet report too (§7's "AI-driven fact-finder/risk-findings
automation" note) — but `recommendations` still renders **empty** on this path specifically (no
document text exists to derive `next_steps` from without an AI call to ground it in). A
document-upload fleet report (§6a's other path) can populate both, if the second AI call succeeds.
Don't build UI that assumes either card is always populated — both are legitimately empty in some
flows, not a bug.

### Sequence diagram

```mermaid
sequenceDiagram
    actor U as Underwriter
    participant API as Backend API

    U->>API: POST /submissions (product_line: haulage_fleet)
    API-->>U: Submission (status: draft)
    loop once per vehicle
        U->>API: POST /submissions/{id}/vehicles
        API-->>U: Vehicle
    end
    loop once per CCE period
        U->>API: POST /submissions/{id}/claims-experience-periods
        API-->>U: ClaimsExperiencePeriod (incl. total_claims_cost)
    end
    U->>API: POST /submissions/{id}/fleet-rating-calculations
    API-->>U: FleetRatingCalculation (result_snapshot, ai_review_id)
    Note over U: Preview screen — "Recalculate" loops back to the line above
    U->>API: POST /submissions/{id}/risk-assessment/run (Screen 4a, §6d)
    U->>API: PATCH .../risk-assessment/answers/{code} (enter answers)
    U->>API: POST .../risk-assessment/approve
    U->>API: POST .../risk-assessment/decision {generate_vri}
    API-->>U: RiskAssessment — Submission.vri_unlocked_at set
    U->>API: POST /ai-reviews/{ai_review_id}/select
    API-->>U: Report (status: draft)
    U->>API: POST /reports/{id}/approve
    API-->>U: Approval (decision: approved)
    U->>API: POST /reports/{id}/publish
    API-->>U: Report (status: published, locked)
```

---

## 6c. Communication Thread (document requests, comments, uploads, actions)

**Added 2026-08-19.** Applies to both product lines. This is the underwriter ↔ broker
back-and-forth: the underwriter asks for something, the broker replies and uploads, repeat as
needed, all recorded against the submission as one chronological thread. Everything here reuses
existing submission/document/audit structures — there is no separate "conversation" resource.

### The building blocks

| Action | Endpoint | Notes |
|---|---|---|
| Underwriter requests documents | `POST /api/v1/submissions/{id}/request-additional-documents` | `{ "reason": "..." }`. Transitions the submission to `documents_pending` **and** creates a `SubmissionComment` (`comment_type: additional_documents_request`) carrying `reason` — so the message shows up in both places below. |
| Broker replies with a general note | `POST /api/v1/submissions/{id}/comments` | `{ "comment": "...", "comment_type": "general" }` (comment_type defaults to `general` if omitted) |
| Broker uploads documents with an explanatory note | `POST /api/v1/submissions/{id}/documents` | Add `comment`/`responds_to_comment_id` to the batch body (§6) — creates a `comment_type: additional_documents_response` comment linked to every document in that batch |
| Read the flat comment list | `GET /api/v1/submissions/{id}/comments` | Oldest first, includes `comment_type`/`responds_to_comment_id`, but **not** author name/role (raw `author_id` only) |
| Read the full enriched thread | `GET /api/v1/submissions/{id}/timeline` | **Use this one for the thread UI** — see below |

### `GET /api/v1/submissions/{submissionId}/timeline` — the one endpoint for the thread UI
- **Purpose:** the full chronological history of a submission — comments, document
  requests/uploads, and report actions (approve/reject/publish) — with author name/role and
  message content already resolved. This is the same endpoint documented in earlier sections as a
  generic "activity timeline"; it now carries enough content to render the actual conversation,
  not just a label.
- **Auth required:** Yes — same visibility as `GET /submissions/{id}`. A Broker's view excludes
  internal underwriting moments (AI review completion, report approve/reject) it was never meant
  to see — everything else (comments, document requests/uploads, report published) is visible.
- **Response `200`** (oldest first):
  ```json
  [
    {
      "occurred_at": "2026-08-19T09:00:00Z",
      "label": "Submission created",
      "actor_type": "user",
      "actor_user_id": "u2...",
      "actor_name": "Bob Broker",
      "actor_role": "broker",
      "action": "submission_created",
      "resource_type": "submission",
      "resource_id": "e1a2...",
      "message": null,
      "comment_id": null,
      "comment_type": null,
      "responds_to_comment_id": null
    },
    {
      "occurred_at": "2026-08-19T09:12:00Z",
      "label": "Additional documents requested",
      "actor_type": "user",
      "actor_user_id": "u1...",
      "actor_name": "Ada Underwriter",
      "actor_role": "underwriter",
      "action": "additional_documents_requested",
      "resource_type": "submission_comment",
      "resource_id": "cmt1...",
      "message": "Missing proof of ID",
      "comment_id": "cmt1...",
      "comment_type": "additional_documents_request",
      "responds_to_comment_id": null
    },
    {
      "occurred_at": "2026-08-19T09:20:00Z",
      "label": "Document uploaded",
      "actor_type": "user",
      "actor_user_id": "u2...",
      "actor_name": "Bob Broker",
      "actor_role": "broker",
      "action": "document_uploaded",
      "resource_type": "document",
      "resource_id": "d2...",
      "message": "proof_of_id.pdf",
      "comment_id": "cmt2...",
      "comment_type": "additional_documents_response",
      "responds_to_comment_id": "cmt1..."
    }
  ]
  ```
- **Frontend usage notes:**
  - Render one entry per array element, oldest at the top. Use `label` for the default one-line
    summary; use `message` (when present) as the expandable/secondary text — a comment's text, or
    a document event's filename.
  - `comment_id`/`responds_to_comment_id` let you visually thread a reply under the request it
    answers, if you want that level of UI polish — otherwise chronological order alone already
    tells the right story.
  - `actor_name`/`actor_role` are `null` only for system/AI-originated entries (no human actor) —
    fall back to `actor_type` (`system`/`ai`) for those.
  - This is an **additive** extension of the previously-documented `TimelineEvent` shape
    (`occurred_at`/`label`/`actor_type` only) — every new field is nullable, so nothing that
    already consumed just those three fields breaks.

---

## 6d. Risk Scoring (Haulage Fleet) — new mandatory step before the VRI

**Added 2026-10-30; extended 2026-11-03 to match Relentless's own hand-built Risk Scoring Report
(see "2026-11-03 update" below — read that first). Status: backend implemented and tested
locally (unit, Testcontainers integration, smoke). Not yet deployed.** Every shape below is what
the code returns. Open points
for Relentless are tracked in `docs/risk-scoring/OPEN_QUESTIONS.md`. Source requirements: `docs/Risk Scoring
Attachements/Rrelentless Haulage motor fleet Enhancements.md` (requested by Kevin Friend,
Relentless). Reference data: the Relentless *Haulage Motor Fleet Factfinder V1.0 09/26* and the
Zurich/Relentless *Haulage Question Set 1.04 Risk Scoring* workbook. Backend design: ADR-0009.

### What changes, in one paragraph

Every **new** Haulage Fleet quote gets a mandatory **Risk Scoring** step straight after documents
are uploaded:

1. The backend reads the broker's documents and matches them against the Relentless question set
   (Q1–Q107, plus sub-questions).
2. For each question it records an answer (Answered / Not answered / Unclear) and the evidence for
   it.
3. A **deterministic** rules engine works out the score and band from the scoring workbook. The
   AI only finds answers; it never decides points.
4. The underwriter reviews and edits the answers, then approves the score.
5. Only after approval do **Generate VRI** and **Do not proceed** appear.
6. **Run analysis stays locked until the underwriter clicks Generate VRI.** The backend enforces
   this, not just the UI.
7. A **Download Risk Scoring Report** is available as soon as the risk has been scored.

The report is **internal to Relentless**: Brokers never see it, and every endpoint below returns
`403` to a Broker. Personal-lines submissions are completely unaffected.

### 2026-11-03 update: matching Kev's report, and a simpler page

**Why.** Relentless hand-scored the S & R Pearson pack in a spreadsheet,
`docs/Risk Scoring Attachements/SR Pearson - Risk Scoring Report.xlsx`, and said it "gives what
Kev asked for". They also said our Risk Scoring page is too busy: underwriters want it "simple and
straightforward". The backend now returns everything that spreadsheet contains. The page should be
rebuilt around the same structure, which is **one summary, then tabs**. The final layout is being
agreed with Relentless in a session, so treat the layout below as the proposal to build once
confirmed.

**What the backend now returns (all additive; nothing was removed or renamed):**

| Kev's sheet | API field(s) | Where documented |
|---|---|---|
| Score now / worst case, band on each, "is the outcome settled?", headroom before the next band | `score.best_case_score`, `worst_case_score`, `band_best_case`, `band_worst_case`, `outcome_settled`, `headroom_to_next_band`, `next_band` | "How the score works" and the GET below |
| "Questions answered 68 / still to answer 46, of which 38 carry points" | `score.questions_total`, `questions_answered`, `questions_outstanding`, `questions_outstanding_with_points` | GET below |
| By-section table (questions / answered / outstanding / scored / still to score / max) | `sections[].questions_total`, `answered_count`, `outstanding_count`, `confirmed_points`, `outstanding_points`, `max_points` | GET below |
| Statuses Answered / **Derived** / **Partly answered** / Not answered / Unclear | `answers[].status` gains `derived` and `partly_answered` | GET below |
| Short source ("MF p4"), scoring rule in words ("0 Yes / 5 No"), points still to score | `answers[].short_source`, `evidence[].short_ref`, `rule_summary`, `points_still_to_score` | GET below |
| Flags tab (type + priority) and "Top things to resolve" | `flags[]`, `top_to_resolve[]` | GET below |
| Ask the broker (ordered by points, broker-friendly wording) | `outstanding-questions` → `questions[]` with `broker_wording`, `points_at_stake` | its own section below |
| Claims tab | `claims` | GET below |
| Sources & method (documents, short codes, "not signed") | `documents[]` | GET below |
| The downloaded report | `report-downloads` now returns **everything above in one call**, including `ask_the_broker` | its own section below |

**Proposed simplified page (for agreement with Relentless before building):**

```
┌ Risk Scoring · Internal            Last run 10:42   [Download PDF]   [Re-run ▾]   ┐
├────────────────────────────────────────────────────────────────────────────────────┤
│ Score now 27 · Worst case 216 / 414                                                │
│ Band now: OK to quote   Worst case: Refer to BHJ   ⚠ Not settled – 123 pts headroom │
│ 68 answered · 46 to answer (38 carry points)                                       │
├ Top things to resolve ─────────────────────────────────────────────────────────────┤
│ ● High  Q45  O-licence holder's name not confirmed. Decline if not insured's name  │
│ ● High  Q70  Hazardous site visits not clear — refer to Zurich if yes              │
│ ● Med   Fleet size  Schedule lists 16 vehicles; the CCE records 17                 │
├ [Questions] [Ask the broker] [Flags] [Claims] [Documents] ─────────────────────────┤
│  To review | Still to answer | Answered                         (search)           │
│  Q22  Licences checked before employment   Not answered    —       0/10  [Enter]   │
│  Q23  Periodic licence checks              Yes, quarterly  MF p7   0/10  ▸         │
├────────────────────────────────────────────────────────────────────────────────────┤
│ [Approve risk score]  →  [Generate VRI]  [Do not proceed]                          │
└────────────────────────────────────────────────────────────────────────────────────┘
```

- **Summary card** (replaces the gauge, split bars, sections grid and sticky live-score bar):
  - Line 1: `score.best_case_score` as "Score now", then `worst_case_score` / `max_score`.
  - Line 2:
    - `band_best_case.label`, then `band_worst_case.label`.
    - If `outcome_settled` is `true`, show "Settled".
    - Otherwise show "Not settled — `headroom_to_next_band` points of headroom before
      `next_band.label`".
  - Line 3: the question counts.
  - The by-section table can sit in a collapsible "By section" row under the summary.
- **Top things to resolve:** `top_to_resolve[]`, already in priority order and capped at 7.
  - For a flag with a `question_code`, an **Answer** button jumps to that question.
  - A flag without one (an AI observation) expands to show its `evidence`.
- **Tabs** (there is no Tabs component yet; add one on Radix Tabs, already in `radix-ui`):
  - **Questions:** three sub-filters replace the five filter tiles and the 5-colour legend. Apply
    them in this order, so every question lands in exactly one:
    1. To review: `has_conflict`, or `status` is `unclear` or `partly_answered`
    2. Answered: `points !== null` (answered, derived or not applicable). An AI answer nobody has
       confirmed yet (`review_state === "suggested"`) stays here, with a small "not yet confirmed"
       mark. It does not move to To review, or most answers would sit there straight after a run.
    3. Still to answer: everything else

    Each question is one compact row: code, question, `answer_display`, `short_source`,
    `points`/`max_points`, and a status chip. Clicking the row expands it to show the evidence,
    `rule_summary`, any flags for that question, and the Confirm / Edit / Reject buttons.
  - **Ask the broker:** `outstanding-questions` → `questions[]` (already points-ordered), with the
    Copy and Send to broker buttons moved here.
  - **Flags:** `flags[]`, grouped by `priority`.
  - **Claims:** `claims` (hide the tab when it is `null`).
  - **Documents:** `documents[]`, the enquiry details, the versions used, and "Upload more
    documents".
- **Remove:**
  - the inner workflow tracker (it duplicates the main stepper)
  - the separate upload card (now in the Documents tab)
  - the Score history button (move it into the Re-run menu)
- **PDF:** see `report-downloads` below. It stays a frontend-built PDF, with sections in the same
  order as Kev's sheet.

### Two frontends, one backend — send `X-Risk-Scoring-Enforced: true`

The Risk Scoring flow ships as a **separately deployed frontend** (the new portal), while the
existing frontend (the old portal) keeps running unchanged against the **same backend**. The
backend tells them apart by one request header:

> **The new portal must send `X-Risk-Scoring-Enforced: true` on every API request.** Add it once
> as a default header in the API client (e.g. an axios/fetch interceptor). The old portal never
> sends it and needs no change.

| | New portal (sends the header) | Old portal (no header) |
|---|---|---|
| Risk Scoring endpoints (§6d) | Fully working | Fully working (never called) |
| `risk_scoring_required` / `vri_unlocked_at` on `Submission` | Returned | Returned (ignored) |
| `retry` / `prompt` / `force-provider` / `select` before Generate VRI | **`409 risk_scoring_incomplete`** | Allowed, exactly as before |
| Risk labels in `GET /submissions` `display_status` | Every gated fleet submission ("Risk Scoring", "Risk Score Approved", "Not Proceeding"; "With Underwriting" for Brokers) | Only once Risk Scoring has been started on that submission, so effectively never |

- **Both portals can work on the same submission safely.** The same fleet submission is locked
  for the new portal and unlocked for the old one, because the lock is decided per request.
- **A backend-wide override exists for later.** `RISK_SCORING_ENFORCED` (Helm
  `env.riskScoringEnforced`, default `false`) applies the lock to every request whether or not the
  header is sent. Turn it on only once the old portal has been retired.
- **The new portal should still disable** Run analysis / Create report itself while
  `risk_scoring_required && vri_unlocked_at === null` (checklist items 1, 2 and 6 below). The 409
  is a safety net, not the primary UX.
- **This is a workflow guard, not a security control.** Any internal user can already perform
  every VRI action (ADR-0004); the header only says which workflow the caller follows.
- **CORS:** the new portal's domain (new bucket/CloudFront URL) must be added to the backend's
  `env.corsAllowedOrigins`. Custom headers are already allowed.

### How the score works — read this before designing the score header

- **Penalty points: 0 is best.** The maximum possible score is **414**: Company information 8,
  Risk Management 262, Operational Road Risks 47, Use 42, Drivers 26, Vehicles 29, Vehicle
  schedule 0, Claims Experience 0.
- **Bands** come from the scoring workbook and are returned by the API, so never hard-code them:

  | Score | `band.key` | Meaning |
  |---|---|---|
  | 0–150 | `ok_to_quote` | OK to quote |
  | 151–300 | `refer_bhj` | Refer to BHJ for approval |
  | 301+ | `refer_zurich` | Refer to Zurich underwriting for approval |

- **Unanswered and Unclear questions count at worst case** (their maximum points) until they are
  answered. A thin presentation therefore *starts* in a high band and improves as answers arrive.
  This was decided on 2026-10-30. It is stored as rule-set policy data, so Relentless can change
  it without a deploy; always render what the API returns.
- **Figures returned** (`score` object):
  - `confirmed_points`: points from Answered and Derived questions.
  - `outstanding_points`: the maximum points still sitting on Not answered, Unclear or Partly
    answered questions. This is Kevin's "total points left to be scored": answering those
    questions can only bring the score **down** by up to this amount.
  - `current_score` = `confirmed_points + outstanding_points`. **The stored band, approval, score
    history and the dashboard band are all based on this figure, unchanged.**
  - `max_score`: 414 for rule set 1.04.
- **Kev's headline, added 2026-11-03 (show these on the page, decided 2026-11-03):**
  - `best_case_score`: equals `confirmed_points`. This is Kev's **"current points score" / "score
    now"**: what the risk scores if every open question comes back with its 0-point answer.
  - `worst_case_score`: every open question at its maximum (equals `current_score` under the
    worst-case policy).
  - `band_best_case` and `band_worst_case`: the band for each case.
  - `outcome_settled`: `true` when both cases fall in the same band, so no open answer can move
    the risk.
  - `headroom_to_next_band` and `next_band`: how many points open answers can still add before
    the best case crosses into `next_band`. These are `null` in the top band. On S & R Pearson
    the values are 27 / 216, OK to quote / Refer to BHJ, not settled, 123 points before BHJ.
  - `questions_total`, `questions_answered` (answered, derived or not applicable),
    `questions_outstanding` and `questions_outstanding_with_points`.
- **Answer statuses:**
  - **Derived** (`derived`): the documents imply the answer rather than stating it, e.g. Q104 from
    the vehicle schedule's values, or Q93 from a 5-year CCE. It scores exactly like Answered, and
    still has verified evidence.
  - **Partly answered** (`partly_answered`): the documents cover only part of the question, e.g.
    "last 5 years" where it asks "ever". It scores like Unclear (worst case) until the underwriter
    resolves it, which is exactly how Kev's sheet treats it.
  - The workbook contains no partial-answer rules.
- **About 34 questions carry 0 points.** They are informational (e.g. trading name, website), but
  still appear in the report as Answered or Not answered. `rule_summary` reads "Info only" for
  them.
- **Referral and decline notes** (e.g. *"Decline if red"* for credit checks) still come back as
  `referral_note` / `decline_note`.
  - **Since 2026-11-03 the backend also turns them into `flags[]`**, raised only when the answer,
    or its absence, actually triggers them. For example, Q45 not answered gives *"O-licence
    holder's name not confirmed. Decline if not in the insured's name."*, priority high.
  - Prefer the flags over raw note chips.
  - **Flags never change the score.**

### `GET /api/v1/submissions/{submissionId}` — two new fields on `Submission`

```json
{ "...": "...", "product_line": "haulage_fleet", "risk_scoring_required": true, "vri_unlocked_at": null }
```

- `risk_scoring_required`: `true` for every Haulage Fleet submission created after this feature
  ships. **Existing fleet submissions are `false`.** They keep working exactly as before, and
  Risk Scoring is optional for them: show the step as "Optional" and don't gate anything.
- `vri_unlocked_at`: set when the underwriter clicks **Generate VRI** on an approved score.
  Cleared again if an answer changes after approval (see *Approve* below).
- **Gate rule for the stepper:** `risk_scoring_required && vri_unlocked_at === null` → the
  workspace must sit on Risk Scoring, and Run analysis (or Create Report on the manual path) is
  disabled. The new portal should disable these itself; the backend also returns `409` for its
  requests (which carry `X-Risk-Scoring-Enforced: true`) as a safety net.

### `GET /api/v1/risk-scoring/question-sets/active`
- **Purpose:** the active question catalogue and scoring rules. Use it to build the answer-entry
  controls (option dropdowns, number inputs) and to show the maximum points per question. Cache
  it per session.
- **Auth required:** Yes. Super Admin, Company Admin and Underwriter. **Broker → `403`.**
- **Response `200`** (`RiskQuestionSetResponse`):
  ```json
  {
    "question_set": { "id": "qs1...", "name": "Haulage Motor Fleet Factfinder", "version": "V1.0 09/26" },
    "rule_set": { "id": "rs1...", "version": "1.04", "source_document": "Haulage Question Set_Zurich_Final_1.04_22.09.2026",
                  "unanswered_policy": "worst_case", "partial_policy": "unclear", "max_score": 414 },
    "bands": [
      { "key": "ok_to_quote", "min": 0, "max": 150, "label": "OK to quote", "action": null },
      { "key": "refer_bhj", "min": 151, "max": 300, "label": "Refer to BHJ for approval",
        "action": "BHJ referrals should be sent to hmfzurich@backhouses.co.uk" },
      { "key": "refer_zurich", "min": 301, "max": null, "label": "Refer to Zurich underwriting for approval",
        "action": "Generic email to be advised" }
    ],
    "sections": [
      { "key": "risk_management", "label": "Risk management", "display_order": 2, "max_points": 262,
        "questions": [
          { "code": "Q23", "wording": "Do you check existing drivers' licences periodically, or use systems that notify the company?",
            "answer_type": "choice", "max_points": 10, "parent_code": null, "subsection": null,
            "options": [ { "key": "quarterly", "label": "Yes — quarterly", "points": 0 },
                         { "key": "half_yearly", "label": "Yes — half yearly", "points": 2 },
                         { "key": "annually", "label": "Yes — annually", "points": 4 },
                         { "key": "automatic_notification", "label": "Yes — we are automatically notified", "points": 0 },
                         { "key": "no", "label": "No", "points": 10 } ],
            "ranges": null,
            "referral_note": null, "decline_note": null }
        ] }
    ]
  }
  ```
- **Frontend usage notes:**
  - `answer_type` is one of `yes_no` | `choice` | `number` | `text` | `date` | `group`:
    - `yes_no` / `choice` → a dropdown or radio group over `options`
    - `number` → a numeric input; `ranges` (`[{min, min_inclusive, max, max_inclusive, points}]`,
      `null` = unbounded) shows which bracket it falls into
    - `text` / `date` → a free input (dates as `YYYY-MM-DD`)
    - `group` → a heading only (Q41). It has no answer and no points; its sub-items do.
  - `subsection` groups Operational Road Risks questions ("Policy & governance", "Driver
    management", ...). Render it as a sub-heading when present.
  - Sub-questions have a `parent_code`: Q41's six fitted-equipment items (`Q41.alarms` …
    `Q41.reversing_sensors`) and Q47a/Q47b. Render them indented under their parent.
  - Show each option's points next to it in the underwriter UI. The report is internal, so this is
    fine and is exactly what Relentless asked for.

### `POST /api/v1/submissions/{submissionId}/risk-assessment/run`
- **Purpose:** start, or re-run, risk scoring. This is the **"Run risk scoring"** button. The
  same call after uploading more documents is **"Re-run risk scoring"**.
- **Auth required:** Yes. Internal roles only; **Broker → `403`.**
- **Request body (optional, added 2026-10-30):** `{ "force_provider": "auto" }`. No body, `{}` and
  `"auto"` all mean the same thing.
  - **`force_provider`**: `"auto"` / `"bedrock"` / `"self_hosted"`. It works exactly as on the
    VRI's `POST .../ai-reviews/retry` (see "Choosing the AI provider" below).
  - **What `"auto"` does:** it routes by document sensitivity. Broker presentations almost always
    contain personal data (driver names, dates of birth), so in practice **`auto` means
    self-hosted.**
  - **Self-hosted only works while a Super Admin has the GPU model switched on** (the Super
    Admin GPU switch under "Choosing the AI provider" below). Until then every AI request fails.
  - **Build a provider picker next to "Run risk scoring"**, the same as the VRI's. Default it to
    **Bedrock** whenever `GET /self-hosted-inference/status` reports `ready: false`.
- **Response `202`** (`RiskAssessment`, see the GET below). `status` is `"processing"` when new
  documents were sent to be read. If there was nothing new to read, it comes back already
  `"scored"` (or unchanged, if it was already scored or approved). That includes the manual-entry
  path with no documents at all.
- **Sync vs async:** **asynchronous**, on the same `JobQueue` as AI analysis (§7). Poll the GET
  below.
- **Incremental and repeatable:**
  - Only documents the assessment hasn't already read are sent to the AI.
  - Re-running with no new documents makes **no AI call** and returns the same score. That is
    deliberate; it is how "the same documents give the same score" is guaranteed.
  - **Answers the underwriter has confirmed, edited or entered are never overwritten by a
    re-run.** If a new document disagrees with them, the answer is flagged `has_conflict: true`
    and the new evidence is attached.
- **Possible errors:**
  - `403`: the caller is a Broker.
  - `404`: the submission isn't visible to the caller.
  - `400` `validation_failed`: the submission isn't `haulage_fleet`.
  - `409` `risk_scoring_in_progress`: a run is already processing. Keep polling instead.
- **If AI requests fail** (for example, the self-hosted model is switched off), the run ends with
  `status: "failed"`. Answers found so far are kept, and the documents stay unread, so a re-run
  retries them.
  - `last_error` says how many requests failed. When they went to self-hosted, it also says a
    Super Admin can start the model, or the user can re-run with Bedrock.
  - Show `last_error` as-is, next to the provider picker and the Re-run button.

### `GET /api/v1/submissions/{submissionId}/risk-assessment`
- **Purpose:** the full Risk Scoring report — everything the step screen renders.
- **Auth required:** Yes. Internal roles only; **Broker → `403`.**
- **Response `200`** (`RiskAssessment`). This is also returned by `run`, the PATCH, `approve` and
  `decision`. Before the first run it is `status: "not_started"`, with `score: null` and
  `answers: []`.
  ```json
  {
    "id": "ra1...",
    "submission_id": "e1a2...",
    "status": "scored",
    "is_draft": true,
    "version_number": 7,
    "last_run_at": "2026-10-30T10:02:00Z",
    "last_error": null,
    "unprocessed_document_count": 0,
    "question_set": { "id": "qs1...", "name": "Haulage Motor Fleet Factfinder", "version": "V1.0 09/26" },
    "rule_set": { "id": "rs1...", "version": "1.04" },
    "enquiry": {
      "insured_company_name": "S & R Pearson & Sons Ltd",
      "insured_company_number": "01234567",
      "broker": { "id": "u2...", "name": "Bob Broker" },
      "broker_contact": { "id": "b1...", "company_name": "CFC Limited", "contact_name": "John Smith" },
      "date_received": "2026-10-29T23:11:00Z"
    },
    "score": {
      "current_score": 216, "confirmed_points": 27, "outstanding_points": 189, "max_score": 414,
      "band": { "key": "refer_bhj", "label": "Refer to BHJ for approval", "min": 151, "max": 300 },
      "best_case_score": 27, "worst_case_score": 216,
      "band_best_case": { "key": "ok_to_quote", "label": "OK to quote", "min": 0, "max": 150 },
      "band_worst_case": { "key": "refer_bhj", "label": "Refer to BHJ for approval", "min": 151, "max": 300 },
      "outcome_settled": false, "headroom_to_next_band": 123,
      "next_band": { "key": "refer_bhj", "label": "Refer to BHJ for approval", "min": 151, "max": 300 },
      "questions_total": 114, "questions_answered": 68, "questions_outstanding": 46,
      "questions_outstanding_with_points": 38
    },
    "sections": [
      { "key": "risk_management", "label": "Risk management", "max_points": 262,
        "confirmed_points": 25, "outstanding_points": 115,
        "questions_total": 53, "answered_count": 31, "outstanding_count": 22,
        "not_answered_count": 17, "unclear_count": 1, "partly_answered_count": 4, "derived_count": 5 }
    ],
    "answers": [
      {
        "question_code": "Q12", "section_key": "risk_management", "subsection": null,
        "display_order": 12, "parent_code": null,
        "wording": "Do you employ a full-time transport manager?",
        "answer_type": "yes_no",
        "status": "answered",
        "not_applicable": false,
        "selected_option_key": "yes", "numeric_value": null, "text_value": null,
        "answer_display": "Yes",
        "points": 0, "max_points": 5, "unplaceable": false,
        "source": "ai", "review_state": "suggested", "confidence": 0.93,
        "has_conflict": false,
        "evidence": [
          { "document_id": "d1...", "document_name": "Motor Factfinder 2026 - S & R Pearson & Sons Ltd.pdf",
            "location": "Page 4", "quote": "Full time Transport Manager employed", "value": "yes",
            "short_ref": "MF p4" }
        ],
        "short_source": "MF p4",
        "points_still_to_score": 0,
        "rule_summary": "0 Yes / 5 No",
        "broker_wording": "Do you employ a full-time transport manager?",
        "scheme_query": null,
        "referral_note": null, "decline_note": null,
        "underwriter_note": null,
        "updated_by": null, "updated_at": "2026-10-30T10:02:00Z"
      }
    ],
    "flags": [
      { "kind": "decline", "priority": "high", "ref": "Q45",
        "detail": "O-licence holder's name not confirmed. Decline if not in the insured's name.",
        "source": "rule", "question_code": "Q45", "evidence": [] },
      { "kind": "conflict", "priority": "medium", "ref": "Fleet size",
        "detail": "The vehicle schedule lists 16 vehicles; the AXA CCE records 17 notifiable vehicles.",
        "source": "ai", "question_code": null,
        "evidence": [ { "document_id": "d3...", "document_name": "CCE - S & R.PDF", "location": "Page 1",
                        "quote": "Number of notifiable vehicles on cover 17", "short_ref": "CCE p1" } ] },
      { "kind": "scheme_query", "priority": "low", "ref": "Q34",
        "detail": "Salaried drivers score 6 and non-salaried drivers score 0. Please confirm this direction is intended.",
        "source": "rule", "question_code": "Q34", "evidence": [] }
    ],
    "top_to_resolve": [ { "...": "the first high/medium flags, as above, at most 7, no scheme queries" } ],
    "documents": [
      { "document_id": "d2...", "name": "Motor Factfinder 2026 - S & R Pearson & Sons Ltd.pdf",
        "content_type": "application/pdf", "pages": 15, "short_code": "MF",
        "description": "Everywhen motor fleet factfinder, renewal 02/11/2026",
        "notes": ["Not signed or dated by the client"] }
    ],
    "claims": {
      "periods": [
        { "label": "2024/25", "vehicle_years": 14.0, "claims": 1, "ad_paid": 87080.0, "tp_paid": 3680.0,
          "outstanding": 0.0, "incurred": 90760.0, "claims_per_vehicle_year": 0.0714 }
      ],
      "total": { "label": "5-year total", "vehicle_years": 65.5, "claims": 4, "ad_paid": 90293.03,
                 "tp_paid": 12104.83, "outstanding": 5298.0, "incurred": 107695.86,
                 "claims_per_vehicle_year": 0.0611 },
      "average_cost_per_claim": 26923.97,
      "incurred_per_vehicle_year": 1644.21,
      "largest_claim": 90760.0,
      "largest_claim_share": 0.8427,
      "listing": [
        { "date_of_loss": "26/09/2025", "registration": "PX22 ZTP", "status": "closed", "total": 90760.0,
          "description": "Swerved to avoid oncoming vehicle; vehicle tipped" }
      ]
    },
    "approval": null,
    "decision": null
  }
  ```
- **New fields (2026-11-03), all additive:**
  - **`flags[]`**: everything the underwriter should look at, **most urgent first** (sorted by
    priority, then kind, then factfinder order).
    - `kind`:
      - `decline`, `referral` or `action`: from the scoring workbook's notes, raised by the answer
        or by its absence.
      - `conflict`: two documents disagree.
      - `uw_judgement`: needs the underwriter's judgement.
      - `missing_document`: e.g. a factfinder that isn't signed.
      - `scheme_query`: a question for Relentless about the scoring itself. Always low priority.
    - `source`: `rule` (from the workbook or the answers) or `ai`.
    - **`ai` flags are observations from an extra AI check of the documents.** Each one is kept only
      if its quoted evidence was found in the document, the same check the answers get.
    - **Flags never change the score.**
  - **`top_to_resolve[]`**: the summary list: high and medium flags, no scheme queries, at most 7.
  - **`documents[]`**: every document read, with `pages` (PDFs only), `short_code` (e.g. GF, MF,
    VS, CCE, CL), a one-line `description` and `notes` (e.g. "Not signed or dated by the client").
    `short_code` drives the short source references.
  - **`claims`**: the CCE periods and claims listing read from the documents, with Kev's derived
    figures.
    - **Claims carry no points** in the current scheme. Label the tab "Not scored".
    - `largest_claim_share` is a fraction; 0.84 means 84%.
    - `claims` is `null` when no CCE or claims listing was found.
  - Per answer:
    - `short_source` and `evidence[].short_ref`: short source references such as "MF p4".
    - `rule_summary`: the scoring rule in words, e.g. "0 Yes / 5 No" or "Info only".
    - `points_still_to_score`: `max_points` while outstanding, otherwise 0.
    - `broker_wording`: how the question is put to the broker.
    - `scheme_query`: shown in the expanded row when present.
  - Per section: `questions_total`, `outstanding_count`, `partly_answered_count` and
    `derived_count`. `answered_count` now includes derived and not-applicable questions.
  Once approved and decided:
  ```json
  "approval": { "approved_by": "u1...", "approved_at": "2026-10-30T11:00:00Z", "approved_score": 96 },
  "decision": { "decision": "generate_vri", "reason": null, "decided_by": "u1...",
                "decided_at": "2026-10-30T11:01:00Z", "score_at_decision": 96 }
  ```
  `approved_by`, `decided_by` and `answers[].updated_by` are user ids. Resolve them to names with
  the users list you already load for the workspace.
- **`answers` lists every answerable question exactly once (114 for rule set 1.04)**, in
  factfinder order. Two extra flags:
  - `not_applicable: true`: settled at 0 points by a workbook rule, e.g. Q74 and Q75 when Q73
    says no hazardous goods are carried. `status` may still read `not_answered`, and
    `answer_display` is `"Not applicable"`. **Treat these as answered**, not outstanding.
    `not_applicable_because` says why: a list of `{question_code, wording, answer}`, e.g.
    `[{"question_code": "Q73", "wording": "Do you carry any hazardous goods…", "answer": "No
    hazardous goods carried"}]`. Show "Not applicable because Q73 is *No hazardous goods
    carried*", with Q73 as a link to that question. Show no answer box: an answer entered here is
    ignored while that earlier answer holds. To change it, the underwriter changes the earlier
    question. Q42 has two entries (Q41 telematics **and** cameras both No); join them with "and".
    The list is empty when `not_applicable` is false.
  - `unplaceable: true`: answered, but the value matches no scoring rule, so it is scored as
    outstanding. Highlight it so the underwriter corrects it.
  - `points` is `null` whenever the question is still outstanding (worst case); its maximum then
    counts in `outstanding_points`.
- **Status values:**
  - `RiskAssessment.status`: `not_started` → `processing` → `scored` → `approved`. It can also be
    `failed` (show `last_error` and a Re-run button). An answer change after approval moves it
    back to `scored`.
  - `answer.status`: `answered` | `derived` | `partly_answered` | `not_answered` | `unclear`
    (`derived` scores like `answered`; `partly_answered` scores like `unclear`). Confirming a
    `derived` answer keeps it `derived`; confirming a `partly_answered` one makes it `answered`.
  - `answer.source`: `ai` | `form_field` (read directly from a completed Relentless factfinder
    PDF) | `manual_entry` (keyed on the New quote screen) | `underwriter`
  - `answer.review_state`: `suggested` (AI, not yet reviewed) | `confirmed` | `edited` |
    `rejected`
  - `decision.decision`: `generate_vri` | `do_not_proceed`
- **Polling:** after `run`, poll every 3 seconds while `status === "processing"`. A real run on
  Bedrock took about 25 seconds: the questions are read in about 8 batches of up to 15. Allow up
  to 15 minutes anyway, because self-hosted runs are much slower (§7). Stop on `scored`,
  `approved` or `failed`.
- **How to build Kevin's four report sections from this one response.** All of it is
  client-side grouping of `answers`; there are no separate endpoints. (Since 2026-11-03 the
  simplified layout in the "2026-11-03 update" above supersedes the card stack. These groupings
  still apply inside its Questions tab.)
  1. **Questions answered by the presentation**: `points !== null`, which covers `answered`,
     `derived` and `not_applicable`. Columns:
     - question
     - `answer_display`
     - `short_source` (expand for the full evidence)
     - `points` / `max_points`
     - a status/review badge
  2. **Questions still to be answered**: `points === null && !not_applicable` (not answered,
     unclear, partly answered). Show `max_points`, and sort by points by default: Kev's own report
     orders its "Ask the broker" list that way.
  3. **Current points score**: Kev's figure is `score.best_case_score` ("score now"), shown with
     `band_best_case`. Show `worst_case_score` and `band_worst_case` beside it.
  4. **Total points left to be scored**: `score.outstanding_points`.

  Also render:
  - **Unclear, partly answered and in conflict**: `status` is `"unclear"` or
    `"partly_answered"`, or `has_conflict` is set. Show *every* evidence entry side by side so the
    underwriter can resolve them. In the simplified layout, this is the "To review" filter.
  - **Enquiry details**: `enquiry`.
  - **Versions used**: "Scored against Factfinder V1.0 09/26 · Rules 1.04", from
    `question_set` and `rule_set`.
  - **Per-section subtotals**: `sections[]`, e.g. a small table or progress bars.
- **"New documents not yet scored" banner:** when `unprocessed_document_count > 0` (documents
  uploaded since the last run), show *"N new document(s) haven't been risk-scored yet"* with a
  **Re-run risk scoring** button.
- **Rendering evidence quotes:** a quote may contain `...` (joined parts of one passage) and the
  tokens `[TICKED]` / `[ ]` (how the backend renders tick boxes from broker forms). Show them
  as-is, or style `[TICKED]` as a ticked-box icon.
- **Evidence is mandatory for AI answers.** Every `answered`, `derived` or `partly_answered`
  answer with `source` of `ai` or `form_field` has at least one `evidence` entry. If the backend
  can't verify the quote against the document text, it marks the answer `unclear` instead. The UI
  never needs to handle an evidence-less AI answer.
- **Company registration numbers are no longer masked** (since 2026-11-03). They are public
  record, and the Q6 credit-check flag needs them. Other 8-digit numbers (e.g. bank account
  numbers) are still redacted before any AI call.

### `PATCH /api/v1/submissions/{submissionId}/risk-assessment/answers/{questionCode}`
- **Purpose:** the underwriter's edits — confirm, edit or reject an AI answer, enter an answer
  for an outstanding question, or resolve an Unclear one.
- **Auth required:** Yes. Internal roles only; **Broker → `403`.**
- **Request body** (`RiskAnswerUpdateRequest`):
  ```json
  { "action": "edit", "selected_option_key": "annually", "numeric_value": null, "text_value": null, "note": "Confirmed by phone with broker 30/10" }
  ```

  | `action` | Use for | Value fields |
  |---|---|---|
  | `confirm` | Accept the current answer as-is (`review_state` → `confirmed`) | none |
  | `edit` | Change an existing answer (`source` → `underwriter`, `review_state` → `edited`) | required |
  | `enter` | Answer a Not answered or Unclear question (`source` → `underwriter`, `review_state` → `confirmed`) | required |
  | `reject` | Discard the answer; the question goes back to `not_answered` (worst-case points) | none |

  Value fields depend on `answer_type`: `selected_option_key` for `yes_no` / `choice` (must be
  one of the question's `options[].key`), `numeric_value` for `number`, and `text_value` for
  `text` / `date` (dates as `YYYY-MM-DD`). `note` is optional on every action and is internal.
- **Response `200`:** the full updated `RiskAssessment`. The score and band are **already
  recalculated**, so replace your state with it. No polling.
- **Possible errors:**
  - `400` `validation_failed`: missing or invalid value, or an unknown option key.
  - `404`: unknown `questionCode` (or a `group` heading such as `Q41`), or risk scoring has never
    been run for this submission.
  - `409` `risk_scoring_in_progress`: a run is processing; disable editing while
    `status === "processing"`.
- **Manual-entry path:** an answer can be entered before any run. Clicking **Run risk scoring**
  once first is simplest, because it creates the assessment.
- **Frontend usage notes:**
  - Confirm, Edit and Reject are row actions on answered and unclear rows. **Enter answer** is a
    row action on outstanding rows. Each opens an inline editor driven by the question's
    `answer_type` / `options` from `question-sets/active`.
  - After every PATCH, briefly highlight the score header (it changed) and the band pill if the
    band moved.
  - **If the assessment was `approved`, any PATCH resets it to `scored`** and clears both the
    `decision` and `Submission.vri_unlocked_at`. Show a confirm dialog before the first edit on an
    approved score: *"Editing this answer will un-approve the risk score. You'll need to approve
    it and choose Generate VRI again."* After the PATCH, refetch the submission.

### `GET /api/v1/submissions/{submissionId}/risk-assessment/history`
- **Purpose:** how the score moved — a "Score history" drawer or timeline.
- **Auth required:** Yes. Internal roles only.
- **Response `200`:**
  ```json
  [
    { "version_number": 1, "current_score": 301, "band_key": "refer_zurich", "trigger": "run", "changed_question_code": null,
      "actor_id": null, "created_at": "2026-10-30T10:02:00Z" },
    { "version_number": 2, "current_score": 293, "band_key": "refer_bhj", "trigger": "answer_edit", "changed_question_code": "Q23",
      "actor_id": "u1...", "created_at": "2026-10-30T10:15:00Z" }
  ]
  ```
  `trigger` is one of `run` | `document_added` | `answer_edit` | `approval` | `approval_reset`.
  `actor_id: null` means the system (an automated run); otherwise it is a user id.

### `POST /api/v1/submissions/{submissionId}/risk-assessment/approve`
- **Purpose:** the **"Approve risk score"** button. It locks the score and marks Risk Scoring
  complete.
- **Auth required:** Yes. Internal roles only.
- **Request body:** none.
- **Response `200`:** `RiskAssessment` with `status: "approved"`, `is_draft: false` and
  `approval` populated (user, time and approved score).
- **Possible errors:** `409` if `status` isn't `scored` (not run yet, still processing, failed,
  or already approved).
- **Frontend usage notes:** it is fine, and expected, to approve with outstanding or Unclear
  questions still open. No question is mandatory; they just keep their worst-case points. Show a
  soft warning in the confirm dialog: *"12 questions are still unanswered and 3 are unclear —
  they're scored at their maximum points. Approve anyway?"*

### `POST /api/v1/submissions/{submissionId}/risk-assessment/decision`
- **Purpose:** the **Generate VRI** and **Do not proceed** buttons, shown only once
  `status === "approved"`.
- **Auth required:** Yes. Internal roles only.
- **Request body** (`RiskDecisionRequest`):
  ```json
  { "decision": "generate_vri" }
  ```
  ```json
  { "decision": "do_not_proceed", "reason": "Operator licence restricted — outside appetite" }
  ```
- **Response `200`:** `RiskAssessment` with `decision` populated.
  - `generate_vri` also sets `Submission.vri_unlocked_at`. Refetch the submission and move the
    workspace to **Run analysis** (upload path) or **Create report** (manual path).
- **Possible errors:**
  - `409` `risk_score_not_approved`: the score isn't approved.
  - `400` `validation_failed`: `reason` is missing or blank on `do_not_proceed`.
  - `409` `conflict`: `do_not_proceed` after `generate_vri` has already been chosen for the same
    approved score. To go back, edit an answer, which resets the approval.
- **Frontend usage notes:**
  - **Do not proceed does not close or decline anything.** The submission stays in the list
    (display status "Not Proceeding"), with the report and all evidence kept. Run analysis stays
    locked. The underwriter can come back later and click **Generate VRI**, which is allowed
    after `do_not_proceed`. Keep the Generate VRI button visible in that state.
  - Use a modal with a required reason textarea for Do not proceed.
  - The underwriter may also simply leave without choosing either. That is valid; the submission
    waits on the Risk Scoring step.

### `GET /api/v1/submissions/{submissionId}/risk-assessment/outstanding-questions`
- **Purpose:** Kev's **"Ask the broker"** list: every question still to answer, **ordered by
  points at stake** (highest first, questions with no points last), in plain broker-ready wording.
  Changed 2026-11-03: it was previously in factfinder order, using the factfinder's own wording.
- **Auth required:** Yes. Internal roles only.
- **Response `200`:**
  ```json
  {
    "questions": [
      { "question_code": "Q22", "wording": "Do you check driver licences prior to employment?",
        "broker_wording": "Do you check driving licences before a driver starts?",
        "section_label": "Risk management", "display_order": 20022,
        "points_at_stake": 10, "status": "not_answered" },
      { "question_code": "Q45", "wording": "Is the operator's licence in the same name as the name of the insured?",
        "broker_wording": "Is the Operator's Licence held in the name of the insured company?",
        "section_label": "Risk management", "display_order": 20051,
        "points_at_stake": 10, "status": "not_answered" }
    ],
    "sections": [
      { "label": "Risk management", "questions": [ { "...": "the same items, in factfinder order" } ] }
    ],
    "plain_text": "Please could you provide answers to the following:\n\n1. Do you check driving licences before a driver starts?\n2. Is the Operator's Licence held in the name of the insured company?\n..."
  }
  ```
  - Unclear and partly answered questions are included alongside Not answered ones. The broker
    just sees a question.
  - `sections` is the same list grouped by factfinder section, for anyone who prefers that view.
  - **`points_at_stake` and `status` are internal**: show them in the underwriter's tab, never
    in anything sent to the broker. **`plain_text` carries the questions only** (`broker_wording`,
    in points order).
- **Frontend usage notes:**
  - Render this as the **Ask the broker** tab: a numbered list in `questions` order showing
    `broker_wording`, with `points_at_stake` as a small grey "10 pts" on the right.
  - Two actions:
    - **"Copy outstanding questions"** puts `plain_text` on the clipboard.
    - **"Send to broker"** opens the existing **Request Documents** modal (§6c,
      `POST /submissions/{id}/request-additional-documents`) with `reason` prefilled from
      `plain_text`, so the underwriter can edit it before sending.
  - The broker replies through the normal upload path, either with answers or with a completed
    Relentless factfinder, and the underwriter then clicks **Re-run risk scoring**. Underwriter
    edits are preserved (see `run`).

### `POST /api/v1/submissions/{submissionId}/risk-assessment/report-downloads`
- **Purpose:** the **Download Risk Scoring Report** button. **This is the single report API**: it
  logs the download (user, time and report version) and returns everything the PDF needs in one
  call.
- **Auth required:** Yes. Internal roles only. **Never show this button to a Broker.**
- **Request body:** none.
- **Response `200`:**
  ```json
  {
    "version_number": 7, "is_draft": true, "downloaded_at": "2026-10-30T10:20:00Z",
    "report": { "...": "full RiskAssessment, as GET above — score summary, sections, answers, flags, top_to_resolve, documents, claims" },
    "ask_the_broker": { "...": "exactly the outstanding-questions response above" }
  }
  ```
- **Why the PDF is built on the frontend (decided 2026-11-03):**
  - Relentless will keep asking for small layout and design changes. Making those in the frontend
    is quicker, needs no backend release, and keeps the PDF identical to the page, since both are
    rendered from the same data and components.
  - The backend generates no file, has no PDF library and has no Excel export. Revisit this only if
    the backend ever has to email, attach or archive the exact PDF.
- **PDF section order (matches Kev's spreadsheet):**
  1. **Summary**: enquiry details, versions, score now / worst case / max, both bands, settled
     or headroom, question counts, and the by-section table.
  2. **Top things to resolve**: `report.top_to_resolve`.
  3. **Questions**: one table of all `report.answers` in factfinder order, with these columns:
     - code
     - section
     - question
     - status
     - `answer_display`
     - `short_source`
     - `points`
     - `max_points`
     - `points_still_to_score`
     - `rule_summary`
     - notes (`underwriter_note`, conflict, scheme query)
  4. **Ask the broker**: `ask_the_broker.questions`, with points.
  5. **Flags**: `report.flags`, with type and priority.
  6. **Claims**: `report.claims` (omit the section when it is `null`), labelled "Claims carry no
     points in the current scheme".
  7. **Sources & method**: `report.documents` (name, format, pages, short code, notes), plus a
     short fixed method note owned by the frontend:
     - "Answered = stated in the pack."
     - "Derived = calculated from or clearly implied by the pack."
     - "Points are applied only to Answered and Derived questions."
     - "Worst case = score now + all points still to score."
  8. Approval and decision, as before.
- **How to render it:**
  - **Default:** the existing browser print (`window.print()` with print CSS and
    `break-before: page` between sections). It is the quickest to tweak.
  - **If Relentless wants a one-click `.pdf` file** with fixed page headers and footers: switch
    to `@react-pdf/renderer`. It is still frontend-only and uses the same response.
- **Frontend usage notes:**
  - **When it is enabled:** as soon as `status` is `scored` or `approved` (the endpoint returns
    `409` before that). Never make it depend on Generate VRI. Keep it available forever after,
    including after a VRI is generated or the underwriter chooses Do not proceed. It is also
    disabled while a re-run is `processing`.
  - **How to produce the PDF:** the same browser approach as the existing report download
    (`ReportViewPage` → `window.print()`, with `print:` styles).
    1. Call this endpoint.
    2. Navigate to the new route **`/submissions/:submissionId/risk-scoring/report`**, passing the
       returned snapshot through router state or the query cache.
    3. Render a print layout and call `window.print()`.

    Don't re-`GET` on the print page; print exactly the snapshot that was logged.
  - **When `is_draft` is `true`** (the score isn't approved), show a large diagonal **"DRAFT"**
    watermark on every printed page and a "Draft — not approved" line in the header.
  - **What the printout must contain:** the sections in the order above, plus each answer's
    source and review state (so underwriter edits are visible), approval status (who and when),
    and the decision if made. Footer: *"Internal — Relentless only. Not for distribution to
    brokers."*

### Admin-only (no demo UI required)
- **Nothing has to be uploaded by a Super Admin before Risk Scoring works.** The 1.04 question
  set and scoring rules are seeded by the release's database migration.
- **The GPU on/off switch** (`GET /self-hosted-inference/status`, `POST .../enable`,
  `POST .../disable`, Super Admin only) is documented under "Choosing the AI provider" below.
  It's the same switch the VRI uses. Risk Scoring only needs it when the provider is self-hosted,
  which `force_provider: "auto"` usually picks.
- `POST /api/v1/risk-scoring/reference-data` (Super Admin only) publishes a new version of the
  question set *and* scoring rules together, as one JSON document. The shape is the committed
  seed, `backend/app/risk_scoring/reference_data/haulage_v1.04.json`. This is how Relentless
  changes questions, points or bands without a code deploy.
  - The document is validated before anything is saved, and an inconsistent one is refused with
    `422` naming every problem: a rule for an unknown option, a question with no rule, gapped
    bands.
  - Assessments already in progress keep the version they were scored against.
- `GET /api/v1/risk-scoring/rule-sets/{id}/coverage` (internal roles) returns:
  - `questions_without_rule` and `rules_without_question`: the requirement doc's Step 2.8 check
  - `zero_point_questions`
  - `corrections`: the documented differences from the source workbook

### Frontend build checklist (`haulage-motor-fleet-frontend`)

1. **Stepper, document-upload path** (`src/features/submission-workspace/workspaceSteps.ts`):
   - Add `"risk_scoring"` to `WorkspaceStepKey`. The fleet step list becomes Upload documents →
     **Risk Scoring** → Run analysis → Review & approve → Publish.
   - Personal lines keeps the old four-step list, so choose the list by `product_line`.
   - `deriveCurrentStep`: after the existing "upload" checks, return `"risk_scoring"` when
     `risk_scoring_required && vri_unlocked_at === null`.
   - `deriveCompletedSteps`: mark `risk_scoring` complete once `vri_unlocked_at` is set.
   - `hasUnanalyzedDocuments` is unchanged.
2. **Stepper, manual path** (`src/features/fleet-submission/fleetWorkspaceSteps.ts`): add
   `"risk_scoring"` between `"calculate"` and `"review"`. `CalculatePreviewStep`'s **Create
   Report** button moves to after Risk Scoring and is disabled until `vri_unlocked_at` is set.
3. **New `RiskScoringStep.tsx`** in `src/features/submission-workspace/steps/`, shared by both
   paths. It contains:
   - the Run / Re-run button and polling
   - the score header (current score / 414, band pill, points left)
   - the four sections
   - the Unclear / conflicts block
   - enquiry details and versions
   - the new-documents banner
   - Approve, Generate VRI, Do not proceed and Download
   - Copy outstanding questions and Send to broker
   - a Score history drawer
4. **Answer editing**: an inline row editor (Confirm / Edit / Reject / Enter answer) driven by
   `question-sets/active`, plus a confirm dialog when editing an approved score.
5. **Upload inside the step**: reuse `DocumentUploadWorkspace`'s existing upload component in the
   Risk Scoring step. After the upload succeeds, show the "Re-run risk scoring" banner. Don't
   auto-run.
6. **`AnalyzeStep.tsx`**: disable **Run AI Analysis** with the explanation *"Approve the risk
   score and click Generate VRI first"* while gated. The backend's 409 is only the safety net. Also handle `409 risk_scoring_incomplete`
   from `retry` / `prompt` / `force-provider` / `select` by refetching the submission and
   returning the user to Risk Scoring.
7. **Do not proceed modal**: a required reason textarea. A `DeclineReportModal.tsx`-style modal
   is a good template.
8. **New print route** `/submissions/:submissionId/risk-scoring/report` in
   `src/routes/router.tsx`, using `ReportViewTopBar`-style chrome, a DRAFT watermark and
   `window.print()`.
9. **Dashboard and submission list** (`DashboardPage.tsx`):
   - New `display_status` values: "Risk Scoring", "Risk Score Approved", "Not Proceeding" and,
     for Brokers only, "With Underwriting" (§5a).
   - An optional band column from the new `risk_scoring` field on `SubmissionListItem` (§5a).
   - `deriveStatusLabel` / `deriveFleetStatusLabel` gain matching labels for the workspace
     header.
10. **Broker role**: never call any `/risk-assessment` or `/risk-scoring` endpoint as a Broker.
    In the stepper, a Broker sees the Risk Scoring step as a neutral *"With Underwriting"* state
    with no report, score, band or download. Hide the band column in their list (`risk_scoring`
    is `null` for Brokers anyway).
11. **New quote screen wording** (`ChooseEntryMethodStep.tsx`, "Upload documents" option). This
    is a proposal; **confirm the final wording with Roger**:
    *"Upload the broker's presentation: the Vehicle Schedule, Confirmed Claims Experience (CCE),
    claims listing, and the broker's general and motor factfinders — or a completed Relentless
    Haulage Motor Fleet Factfinder."*
12. **Request header (do this first)**: send `X-Risk-Scoring-Enforced: true` on **every** API
    request from the new portal, as a default header in the API client. Without it, the new
    portal behaves like the old one (no backend lock, no risk labels in the list).
13. **Types**: copy the updated `docs/architecture/openapi-phase1.yaml` into the frontend repo and
    run `npm run generate:api-types` to pick up
    `RiskAssessment`, `RiskAnswerUpdateRequest`, `RiskDecisionRequest`,
    `RiskQuestionSetResponse` and the new `Submission` / `SubmissionListItem` fields.
14. **Simplified page (2026-11-03, build once the layout is agreed with Relentless).** On branch
    `feature/risk-scoring-portal`, everything is in `src/features/submission-workspace/steps/
    RiskScoringStep.tsx` and `.../risk-scoring/`:
    - **Types:** extend `src/api/types.ts` (`RiskScore`, `RiskSectionSummary`, `RiskAnswer`) and
      add `RiskFlag`, `RiskDocumentRead`, `RiskClaimsSummary`, plus the new
      `RiskOutstandingQuestions` and `RiskReportDownload` shapes. Regenerate
      `src/api/generated/types.ts`. Add `derived` and `partly_answered` to the status model in
      `riskScoringModel.ts`, mapping each to one colour (5 statuses, down from 9 visual states;
      show review state as a small tick).
    - **Summary card:** replace `RiskScoreSummary`'s gauge, split bars and sections grid with the
      two-line summary plus a collapsible by-section table.
    - **Remove `LiveScoreBar`:** the summary updates in place. Show a toast with the score change
      after each save.
    - **Remove `RiskWorkflowTracker`:** the main stepper already shows the stage.
    - **"Top things to resolve" list** from `top_to_resolve`.
    - **New `src/components/Tabs.tsx`** on Radix Tabs, with Questions / Ask the broker / Flags /
      Claims / Documents.
    - **Questions tab:**
      - three sub-filters (a `SegmentedControl`) replace the five filter tiles and the legend
      - `RiskAnswerList` becomes compact rows, expanded on click to show the evidence,
        `rule_summary`, flags for the question and the actions
    - **Move into tabs:**
      - Copy outstanding questions and Send to broker go to the Ask the broker tab
      - Upload more documents and the enquiry details go to the Documents tab
      - Score history goes into the Re-run menu
    - **Print page:** rebuild `RiskScoringReportPage.tsx` in the PDF section order above, from the
      `report-downloads` response only. `RiskScoreSummary` / `RiskAnswerList` are shared with the
      print page, so change them together.

### Sequence diagram (document-upload path)

```mermaid
sequenceDiagram
    actor U as Underwriter
    participant API as Backend API

    U->>API: POST /submissions (product_line: haulage_fleet)
    API-->>U: Submission (risk_scoring_required: true, vri_unlocked_at: null)
    U->>API: POST /submissions/{id}/documents (+ direct-to-S3 upload)
    U->>API: POST /submissions/{id}/risk-assessment/run
    API-->>U: 202 RiskAssessment (status: processing)
    loop every 3s until scored/failed
        U->>API: GET /submissions/{id}/risk-assessment
    end
    API-->>U: RiskAssessment (status: scored, score, band, answers + evidence)
    opt underwriter works the risk
        U->>API: PATCH .../risk-assessment/answers/{code} (confirm/edit/reject/enter)
        API-->>U: RiskAssessment (recalculated score + band)
        U->>API: GET .../risk-assessment/outstanding-questions
        U->>API: POST /submissions/{id}/request-additional-documents (reason = plain_text)
        Note over U,API: broker uploads answers → POST .../risk-assessment/run again
    end
    opt any time once scored
        U->>API: POST .../risk-assessment/report-downloads
        API-->>U: snapshot (is_draft) → print route → window.print()
    end
    U->>API: POST .../risk-assessment/approve
    API-->>U: RiskAssessment (status: approved)
    alt Generate VRI
        U->>API: POST .../risk-assessment/decision {generate_vri}
        API-->>U: RiskAssessment (decision) — Submission.vri_unlocked_at set
        U->>API: POST /submissions/{id}/ai-reviews/retry (now allowed — §7 onward unchanged)
    else Do not proceed
        U->>API: POST .../risk-assessment/decision {do_not_proceed, reason}
        Note over U: Submission stays listed ("Not Proceeding"); Generate VRI still available later
    end
```

### Acceptance checks the frontend owns (from the requirement doc §7)
- [ ] Risk Scoring appears directly after Upload documents (or after Calculate & preview on the
      manual path) on every new fleet quote.
- [ ] Brokers can't see or download the report; no risk-scoring call is made with a Broker token.
- [ ] Generate VRI is hidden or disabled until `status === "approved"`.
- [ ] Run analysis / Create report is disabled until Generate VRI is clicked.
- [ ] Editing an approved score warns first, then shows it as un-approved.
- [ ] A Do not proceed submission stays in the list and can later go on to Generate VRI.
- [ ] Download works without generating a VRI, and pre-approval downloads print with DRAFT.
- [ ] Every question appears in exactly one of three groups, checked in this order. If
      `has_conflict` is set, or `status` is `unclear` or `partly_answered`, it is To review (a
      conflict never sits under Answered). Otherwise, with `points !== null` (answered, derived or
      not applicable) it is Answered, including unconfirmed AI answers. Everything else is Still to
      answer.
- [ ] The summary shows score now (`best_case_score`), worst case, both bands and settled or
      headroom; on the S & R Pearson pack it reads close to Kev's 27 / 216 / 123.
- [ ] The Ask the broker list is in points order and the text sent to the broker carries no
      points or notes.
- [ ] The downloaded PDF has Kev's sections in order (Summary, Top things to resolve, Questions,
      Ask the broker, Flags, Claims, Sources & method) and is built from one `report-downloads`
      call.

---

## 6e. Fact Finder Comparison — compare another company's question list with ours

**Added 2026-11-06. Status: backend implemented and tested locally (unit + Testcontainers
integration). Not yet deployed, and not yet run against a real Bedrock model.** Backend design:
ADR-0010. A **separate workflow** from submissions. A comparison is its own record (not a
submission), so it never appears in the submission list, dashboard or timeline.

**Internal only:** every endpoint returns `403` to a Broker. Super Admin, Company Admin and
Underwriter can use it.

### What it does

The user uploads another company's Fact Finder. The backend compares its questions with the
Relentless question set used for Risk Scoring (Q1–Q107 plus sub-questions; 114 questions) and
puts every question in one of four categories:

| Category | Meaning | Left column (ours) | Right column (theirs) |
|---|---|---|---|
| **Matched** | Same question, or the same meaning in different words — an answer to one fully answers the other | ✓ | ✓ |
| **Different** | Same topic, but the requirement differs (e.g. 3 years vs 5 years, all drivers vs HGV drivers) | ✓ | ✓ |
| **New** | Only in the uploaded Fact Finder | empty | ✓ |
| **Missing** | Only in ours | ✓ | empty |

How the backend decides (so the UI can explain it if asked):
- The AI reads the uploaded file and lists its questions **verbatim**. Each wording is checked
  against the document. Anything the AI wrote that isn't in the document is left out and listed in
  `unverified_questions`.
- Near-identical wordings are matched without the AI (`match_method: exact_text`). The AI
  proposes the other links (`match_method: ai`).
- Plain code, not the AI, decides each category, so the counts always add up.

### Screens and API calls

**Screen 1 — Company details & documents** (same fields as a new submission)

1. Broker dropdown: `GET /api/v1/brokers` (the existing broker directory).
2. Create:
   ```http
   POST /api/v1/fact-finder-comparisons
   { "broker_contact_id": "<broker id>", "insured_company_name": "S & R Pearson & Sons Ltd",
     "insured_company_number": "01234567", "notes": null }
   ```
   → `201` with the comparison (`status: "draft"`). A Super Admin adds `?company_id=<uuid>`.
3. Supporting documents (optional, kept for reference only; the comparison doesn't read them):
   ```http
   POST /api/v1/fact-finder-comparisons/{id}/documents
   { "documents": [ { "filename": "vehicle schedule.pdf", "content_type": "application/pdf",
                      "size_bytes": 81234, "role": "context" } ] }
   ```
   → `201 { "uploads": [ { "document": {...}, "upload_url": "...", "upload_fields": {...} } ] }`.
   Upload each file's bytes to `upload_url` with `upload_fields`, exactly as for submission
   documents (§6).

**Screen 2 — Upload the Fact Finder to compare**

Same call with `"role": "question_list"`, one file only:
- **Accepted:** PDF (scans are read too), Word `.docx`, Excel `.xlsx`, CSV.
- **Refused with `400`:** old `.doc` / `.xls` files. The error's `detail` tells the user to
  re-save the file. Show it as-is.
- **Replacing:** uploading another question list replaces the previous one.

`GET /api/v1/fact-finder-comparisons/{id}/documents` lists the current files, each with a
short-lived `download_url`.

**Screen 3 — Compare**

```http
POST /api/v1/fact-finder-comparisons/{id}/run        (body optional: {"force_provider": "auto"})
```
→ `202` with `status: "processing"`. Poll `GET /api/v1/fact-finder-comparisons/{id}` every few
seconds until `status` is `completed` or `failed`. A comparison typically takes about 1–3 minutes.

| Response | What it means | What to show |
|---|---|---|
| `400` from run | No question list uploaded yet | Ask the user to upload one |
| `409` from run | Already running | Keep polling |
| `failed` status | The run didn't finish | Show `last_error`. It is written for the user (e.g. "No text could be read from 'x.pdf'…") |

A **re-run** keeps serving the previous report until the new one completes.

**Screen 4 — Comparison report**

```http
GET /api/v1/fact-finder-comparisons/{id}/report?category=all|matched|different|new|missing
```

```jsonc
{
  "comparison": { "id": "…", "insured_company_name": "…", "broker_contact": { "contact_name": "John Smith", "company_name": "CFC Limited" },
                  "status": "completed", "run_number": 1, "completed_at": "…",
                  "unverified_questions": [ { "wording": "…", "ref": "4.2", "section": null, "page": 3 } ] },
  "question_set": { "name": "Relentless Haulage Motor Fleet Factfinder", "version": "1.04" },
  "category": "all",
  "summary": {
    "rows":   { "matched": 61, "different": 14, "new": 22, "missing": 41, "all": 138 },
    "ours":   { "total": 114, "matched": 58, "different": 15, "missing": 41 },
    "theirs": { "total": 95,  "matched": 60, "different": 13, "new": 22 }
  },
  "rows": [
    { "id": "…", "category": "different",
      "ours":   { "code": "Q30", "section": "risk_management", "section_label": "Risk management",
                  "wording": "Do you carry out post-incident interviews?", "answer_type": "yes_no" },
      "theirs": { "id": "…", "ref": "3.4", "section": "Accident management",
                  "wording": "Do you interview drivers within 48 hours of an incident?",
                  "answer_format": "yes_no", "options": ["Yes", "No"], "page": 2 },
      "difference_types": ["threshold"],
      "difference_note": "Theirs adds a 48-hour time limit; ours has none.",
      "confidence": 0.86, "low_confidence": false, "match_method": "ai" }
  ]
}
```

Suggested layout:

```
┌ Fact Finder comparison · S & R Pearson & Sons Ltd · CFC Limited (John Smith) · v1.04 ┐
│ [All 138] [Matched 61] [Different 14] [New 22] [Missing 41]       [Re-run]           │
│ Ours: 58 of 114 matched · 15 different · 41 missing                                  │
│ Theirs: 60 of 95 matched · 13 different · 22 new                                     │
├──────────── Relentless question ─────────┬──────────── Uploaded question ────────────┤
│ Risk management                                                                       │
│ Q12 Do you employ a full-time transport  │ 2.1 Do you employ a full time transport   │ Matched
│     manager?                             │     manager?                    p1        │
│ Q30 Do you carry out post-incident       │ 3.4 Do you interview drivers within 48    │ Different
│     interviews?                          │     hours of an incident?       p2        │
│     ⓘ Threshold — Theirs adds a 48-hour time limit; ours has none.                   │
│ Q31 Are collision review findings used…  │ —                                         │ Missing
├──────────────────────────────────────────┴───────────────────────────────────────────┤
│ New in uploaded Fact Finder                                                           │
│ —                                        │ 5.2 What colour are your vehicles? p4     │ New
└───────────────────────────────────────────────────────────────────────────────────────┘
```

- **Filter chips** use `summary.rows`. Filter either locally (the full report is small) or with
  `?category=`. `summary` is the same whatever the filter.
- **Order:** rows come in report order: our questions in question-set order, then the new
  questions in the uploaded document's order. Group the left column by `ours.section_label`, and
  put `new` rows under a "New in uploaded Fact Finder" heading.
- **One question, several rows:** a question can appear on more than one row when it pairs with
  several on the other side. One broad uploaded question can cover three of ours. That is
  expected; don't de-duplicate.
- **Different rows:** show `difference_types` as tags (`scope`, `time_period`, `threshold`,
  `answer_format`, `detail_level`, `split_or_combined`) and `difference_note` under the row.
- **Matched rows** can also carry a note, e.g. "Same question, answered differently: ours is
  yes/no, theirs is free text." Show it when present.
- **`low_confidence: true`:** show a small "check" badge.
- **`unverified_questions`:** if not empty, show a collapsed notice: "N questions couldn't be found
  word-for-word in the document and were left out." List them.
- **Optional:** highlight the word-level differences between the two wordings on `matched` /
  `different` rows (e.g. with the `diff` npm package). Purely cosmetic.

**Other calls:** `GET /api/v1/fact-finder-comparisons?page=1&page_size=50` (list, newest first)
and `DELETE /api/v1/fact-finder-comparisons/{id}` (soft delete; `409` while running).

### Acceptance checklist

- [ ] A Broker never sees the menu item; every call returns `403` for them.
- [ ] Screen 1 reuses the broker directory dropdown and the insured company fields.
- [ ] Uploading a `.doc` or `.xls` Fact Finder shows the backend's re-save message.
- [ ] The page polls until `completed` or `failed`, and shows `last_error` on failure.
- [ ] Chips show `summary.rows` counts, and each chip filters the rows. "All" shows everything.
- [ ] Two columns side by side. Missing rows have an empty right column; new rows have an empty
      left column.
- [ ] Different rows show their tags and note. Low-confidence rows show a "check" badge.

---

## 7. AI Analysis

**Flagged naming issue in the spec:** the only endpoint that produces an AI
analysis run is literally named "retry" (`POST
/submissions/{id}/ai-reviews/retry`). There is **no separate "first run"
trigger endpoint** — the spec's own description says polling
`GET .../ai-reviews` is how you observe the result of *any* run, first or
subsequent. For this demo, treat "retry" as your "Run AI Analysis" button;
there's nothing else in the spec to call.

### Choosing the AI provider — Bedrock vs. self-hosted (frontend-controlled, no backend lockout)

**Yes — the frontend fully controls which provider runs, on every single analysis, with no
system-level block.** `openapi-phase1.yaml`'s own `POST .../force-provider` summary states this
explicitly: *"there is no system-level block for sensitive documents — this is a deliberate client
decision (blueprint §10.3)."* Confirmed again directly (ADR-0007, 2026-08-24/25): a proposal to add
a hard environment-level Bedrock lockout for cost control was considered and explicitly **rejected**
for exactly this reason — `Settings.self_hosted_only` exists in the codebase but is never enabled
anywhere, so it has zero effect on any deployed environment. This mechanism is unchanged by that
ADR; it's documented here because the guide never previously spelled it out.

`AIProvider` is a three-value enum used in both places below: `auto` (default — routes on
`SensitivityClassifier`'s recommendation), `bedrock`, `self_hosted`. Two ways to set it:

1. **On a first run** — pass `force_provider` in the `retry` request body below (`"auto"` if you
   just want the system's recommendation).
2. **On an existing `AIReview`** — call `POST /ai-reviews/{aiReviewId}/force-provider` (documented
   below `retry`) to re-run it against a specific provider.

Either way, overriding away from `auto` requires `override_reason` (a short string — e.g. "Company
policy requires self-hosted for this document type") or the call returns `400`; picking `auto`
itself never needs one. Once a run completes, `AIReview.provider`/`AIReview.routing_reason` (and,
once a report exists, `Report.ai_provider_used`) tell you which provider actually ran and why —
render that on the review/report screen (e.g. a small "Analysed via Bedrock" / "Analysed via
self-hosted" badge) rather than assuming it matches what was requested for `auto`.

**Self-hosted is a real, working model as of 2026-08-25**, served via a `llama.cpp` CPU inference
server — ADR-0007 — wherever ops has deployed it (`selfHostedInference.enabled=true` in the
relevant environment's Helm values); it is no longer always a placeholder stub. **Model switched
2026-08-26 from Phi-3.5-mini-instruct to Llama-3.2-1B-Instruct for ~55-60x better throughput**
(ADR-0007's Post-Acceptance Correction #3) — dev's current speed is a real, measured ~7-9
tokens/sec (a 30-token response completes in ~8 seconds), not the earlier ~0.14 tokens/sec figure.
**But there is a different, still-open caveat: extraction reliability, not speed.** Measured
directly: greedy/deterministic decoding on the simplest possible extraction test returned an empty
result 3/3 times; the non-zero sampling temperature now used (`0.7`) achieves only ~67% success
(2/3) on that same trivial test. **Rehearse the specific demo document/prompt beforehand rather
than attempting a first live extraction** — the risk isn't long waits any more, it's an
occasionally-empty result. **UX recommendation, not yet built into the API response:** show a
"private processing" indicator when `force_provider`/the resolved provider is `self_hosted`, per
blueprint §25.2's own suggestion — latency is no longer the main reason, but self-hosted output
should still be visually distinguished from Bedrock's.

**Update, 2026-08-27 — dev is now GPU-backed, not CPU (ADR-0008).** Self-hosted moved from CPU
(`t3.medium`, Llama-3.2-1B-Instruct) to a real GPU node (`g4dn.xlarge`, Llama-3.1-8B-Instruct) —
measured generation throughput is now ~33-35 tokens/sec (verified via `nvidia-smi` GPU residency
and real completion requests, not estimated), a genuinely larger/higher-quality model than the CPU
path ever ran. The ~67% reliability figure above was measured against the smaller 1B CPU model on
the simplest possible test — it has **not** been re-measured against the new 8B GPU model on the
platform's real structured-output schema, so don't assume it's fixed or still applies; treat
self-hosted's reliability as an open question again until someone runs that comparison for real.

**New, 2026-08-27 — the GPU node only runs when a Super Admin turns it on (real cost control).**
Unlike Bedrock (always available, pay-per-token), the self-hosted GPU node is a real EC2 instance
that costs money by the hour while running, and it does **not** reliably scale itself down when
idle (a genuine limitation of the underlying autoscaler, not something the frontend can work
around) — so a Super Admin now has to explicitly start it before self-hosted can be used, and
should explicitly stop it after testing to avoid it running (and billing) indefinitely. **Build
this as a Super Admin-only toggle**, most naturally next to wherever provider/model settings
already live:

- `GET /api/v1/self-hosted-inference/status` — any authenticated user may call this (read-only).
  Returns `{enabled, ready, replicas, ready_replicas}`. `enabled` means "someone asked for it to be
  on"; `ready` means "it's actually up and can serve a request right now" — these differ during the
  few-minutes cold start after enabling (a real EC2 launch + NVIDIA driver init + model download/
  load), so poll `status` after calling `enable` and only show self-hosted as usable once `ready`
  is `true`, not just `enabled`.
- `POST /api/v1/self-hosted-inference/enable` — **Super Admin only**, `403` for anyone else. Starts
  the GPU node. Returns the same status shape as `GET .../status`.
- `POST /api/v1/self-hosted-inference/disable` — **Super Admin only**, `403` for anyone else. Stops
  the GPU node — this is the only way to actually stop it billing; it will not stop on its own.

**Suggested UX**: an on/off switch plus a small status line ("Off" / "Starting… (~2-3 min)" /
"Ready") on a Super Admin settings screen — poll `status` every few seconds while `enabled && !ready`
after clicking "Enable", the same poll-until pattern §12 already documents for AI analysis. Consider
disabling the self-hosted option in the provider picker (§ above) entirely for non-Super-Admins
when `status.ready` is `false`, so a Broker/Underwriter doesn't pick a provider that isn't actually
running yet and get a confusing failure.

### `POST /api/v1/submissions/{submissionId}/ai-reviews/retry`
- **Purpose:** trigger AI analysis, producing a new `AIReview`.
- **Auth required:** Yes — any company user, own submission/company, or Super Admin (ADR-0004)
- **Path parameters:** `submissionId`
- **Request body** (`AIReviewRetryRequest`, all fields optional):
  ```json
  { "prompt_override": null, "model_override": null, "force_provider": "auto" }
  ```
  See "Choosing the AI provider" above for what `force_provider` does and when `override_reason`
  would be needed (not applicable on `retry` itself — see the dedicated `force-provider` endpoint
  below for that).
- **Response `202`** (`AIAnalysisResult`, starts `pending`):
  ```json
  {
    "id": "a1r1...", "submission_id": "e1a2...", "status": "pending",
    "provider": "auto", "routing_reason": null, "confidence_score": null,
    "result": null, "created_at": "..."
  }
  ```
- **Sync vs async:** **asynchronous** — enqueued via `JobQueue` (`LocalJobQueue`/`SQSJobQueue` per
  environment, ADR-0006) rather than run inline with the request. The `202` response is just an
  acknowledgement either way.
- **Possible errors (added 2026-10-30):** `409` with
  `{"detail": "...", "error_code": "risk_scoring_incomplete"}`.
  - **Only for requests that send `X-Risk-Scoring-Enforced: true`** (the new Risk Scoring
    portal, §6d), or for every request if the backend's `RISK_SCORING_ENFORCED` override is on.
    The existing portal never sends the header, so this endpoint behaves for it exactly as
    before.
  - **When:** a Haulage Fleet submission with `risk_scoring_required: true` whose
    `vri_unlocked_at` is still `null` (the risk score is not approved, or Generate VRI has not been
    clicked).
  - **Also returned by:** `PATCH /ai-reviews/{id}/prompt`, `POST /ai-reviews/{id}/force-provider`
    and, on the direct-entry path, `POST /ai-reviews/{id}/select`.
  - **Frontend handling:** disable **Run AI Analysis** while gated, so this should never actually
    be hit. If it is, refetch the submission and return the user to the Risk Scoring step (§6d).
  - Personal-lines submissions and pre-existing fleet submissions never get this error.
- **Polling:** there is no `GET` for a single `AIAnalysisResult` by id. Poll
  `GET /api/v1/submissions/{submissionId}/ai-reviews` instead, and watch for a
  new `AIReview` entry (match on `ai_analysis_result_id`) whose `status`
  becomes `generated`.
- **Status values:**
  - `AIAnalysisResult.status`: `pending` → `processing` → `completed` | `failed`
  - `AIReview.status`: `generated` | `superseded` | `selected_for_report` | `discarded`

### `POST /api/v1/ai-reviews/{aiReviewId}/force-provider`
- **Purpose:** re-run analysis for an existing `AIReview`, forcing (or explicitly resetting to
  `auto`) a specific provider — the mechanism for "let the user pick Bedrock vs. self-hosted after
  seeing the first result," e.g. a dropdown/toggle next to an already-`generated` review.
- **Auth required:** Yes — same visibility rule as `retry` (ADR-0004)
- **Path parameters:** `aiReviewId`
- **Request body** (`ForceProviderRequest`):
  ```json
  { "provider": "self_hosted", "model": null, "override_reason": "Client requested private processing for this submission." }
  ```
  - `provider` (required): `auto` | `bedrock` | `self_hosted`.
  - `override_reason` is **required whenever `provider` isn't `auto`** — omitting it returns
    `400`. Not required when resetting to `auto`.
  - `model`: optional free-text model identifier override; leave `null` for the environment's
    configured default model for that provider.
- **Response `202`** (`AIAnalysisResult`, starts `pending`) — same shape as `retry`'s response;
  poll `GET .../ai-reviews` the same way.
- **Response `400`**: missing `override_reason` when overriding away from `auto`.
- **Effect:** supersedes the review's prior `generated` sibling(s) for that submission the same
  way `retry` does — the new run's review, once `generated`, is what you'd `select()` (§8) to
  refresh the report, same "immediately call select" rule as the ⚠️ box below.

### `GET /api/v1/submissions/{submissionId}/ai-reviews`
- **Purpose:** list all AI Reviews for the submission (poll target; also
  supports showing multiple runs side-by-side for comparison, if the demo
  wants that later).
- **Auth required:** Yes (same visibility as `GET /submissions/{id}`)
- **Response `200`**: array of `AIReview`:
  ```json
  [
    {
      "id": "ar1...", "submission_id": "e1a2...", "ai_analysis_result_id": "a1r1...",
      "prompt_template_id": null, "model_identifier": "...", "provider": "auto",
      "status": "generated", "routing_mode": "auto", "override_reason": null,
      "classification_snapshot": null, "compared_to_ai_review_id": null,
      "reviewed_by": null, "review_notes": null, "selected_at": null, "created_at": "..."
    }
  ]
  ```
- **Frontend usage notes:** poll this on an interval (e.g. every 2–3s) after
  calling `retry`, stop once you see the matching review reach `generated`
  (or the whole flow reach `failed` — surface that as an error state).

**Not supported by the current API:** no webhook/SSE/websocket push for AI
completion — polling is the only documented mechanism.

---

### ⚠️ Critical — retrying analysis on a submission that already has a Report does NOT update that Report

**Read this before building any "Resume" / "re-run analysis" / "request additional documents then
re-analyse" screen** (exactly the flow needed once a Company User rejects a report and the Broker
uploads more documents — confirmed as a real production bug on 2026-08-12, see `PROGRESS.md`'s
"Haulage Fleet — the actual root cause" and "Broker Workflow Review" entries for the full incident).

Calling `retry` again (e.g. after the Broker adds a missing document) creates a **new** `AIReview`
that becomes `generated` — but the submission's **existing `Report` keeps pointing at the OLD
review** until something explicitly calls `POST /ai-reviews/{id}/select` on the new one.
`select`/`retry` do not do this for each other automatically; they are two separate calls, and
skipping the second one after a re-run leaves the UI showing stale/wrong report content
indefinitely, even though a newer, correct analysis already exists and is sitting `generated`,
unselected.

**The rule for any screen that can trigger a re-analysis on a submission that might already have a
report:**
1. Call `retry` as normal.
2. Poll `GET .../ai-reviews` until the **newest** review (by `created_at`, or match on the fresh
   `ai_analysis_result_id` from the `retry` response) reaches `status: "generated"` — same as
   §12's existing poll helper.
3. **Immediately call `POST /ai-reviews/{that_new_id}/select`** — do not stop after step 2 and
   wait for a separate user click, unless the UI explicitly frames that click as "load the new
   analysis into the report" (which itself must call `select`).
4. Only then route the user to the Review Report screen (§8) — its `PATCH`/`approve`/`reject`
   actions should always be acting on the report that was just refreshed from the newest review,
   not a stale one.

This applies identically to a fresh first-time submission (where no report exists yet — `select`
creates one) and to a resubmission-after-rejection (where a report already exists — `select`
updates it: refreshes the `summary` section, bumps `current_version_number`, and resets `status`
back to `draft`, per §8/§9).

---

**Haulage Fleet routing (added 2026-08-03):** this same `retry` endpoint, called on a submission
whose `product_line` is `"haulage_fleet"` (§6a), runs an entirely different worker — it extracts
Vehicle Schedule/CCE/Claims Listing rows (not an applicant/vehicle summary) and prices the
submission with a deterministic engine, never an LLM estimate. Everything below this note (the
`structured_summary` shape, §8's rendering) describes the **personal-lines** path only — a fleet
submission's `AIAnalysisResult.result.structured_summary` looks completely different:

**Frontend call count — still just ONE `retry` call** (important, don't build a second button/
endpoint call for this): as of 2026-08-04 (note below), the fleet worker internally makes **two**
sequential AI calls — extraction first, then a narrative call — but both happen inside the same
single background-task run that this one `retry` request kicks off. The frontend never sees or
triggers the second call directly; it just keeps polling the same `GET .../ai-reviews` as before
and waits for `status: "generated"`, same as everything else in this section. `POST /ai-reviews/
{id}/select` (§8) that comes after **does not call AI at all** — by that point both AI calls have
already finished and committed; `select` just packages the already-computed `structured_summary`
into a `Report`.

**This guarantee is now actually enforced, not just intended (fixed 2026-08-08).** Until this fix,
the `AIReview` was created (and became visible as `generated`) right after the *first* call, before
the narrative call had even started — a real submission was observed with `select()` firing in
that window, permanently freezing `compliance_assessment`/`recommendations` empty even though the
narrative fields merged into the database moments later (those two sections are never re-rendered
once a report exists, by design, to protect underwriter edits — see §8's `PATCH .../sections/{id}`
note). The `AIReview` is now created only after the narrative call has been attempted, whatever its
outcome — so a real narrative failure (§7's `fleet_narrative_analysis_failed`, still possible) now
looks like a `generated` review with an incomplete `structured_summary`, not a `select()` race.
```json
{
  "company_details": {
    "company_name": "Friend Haulage Ltd",
    "trading_address": "Unit 4, Haulage Way, Leeds, LS1 1AA",
    "business_entity_type": "Limited",
    "business_trade": "General haulage of palletised goods",
    "business_type": ["General Haulage", "Trunking"],
    "company_registration_number": "01234567",
    "business_established_date": "1998",
    "director_bankruptcy_history": "No",
    "company_website": "https://friendhaulage.example",
    "contact_name": "J. Friend",
    "contact_email": "j.friend@friendhaulage.example",
    "vat_registered": "Yes"
  },
  "vehicles_extracted": 11, "claims_experience_periods_extracted": 3,
  "claims_listing_entries_extracted": 0, "extraction_notes": null,
  "fleet_rating_calculation_id": "3f2a...",
  "coverage_issues": ["No telematics fitted across the fleet."],
  "risk_findings": [
    {
      "category": "Claims frequency", "severity": "warning",
      "title": "Above-average claims frequency for a haulage fleet",
      "rationale": "Revised claims frequency of 42.49% over the CCE window.",
      "rating": "Moderate Concern"
    }
  ],
  "next_steps": {
    "broker": ["Request an up-to-date CCE covering the missing period."],
    "underwriter": ["Refer for Company Admin sign-off given fleet size."]
  },
  "fact_finder_checklist": {
    "template_name": "Haulage Fleet Fact-Finder Checklist v5 (...)",
    "items": [
      {"item": "Vehicle Schedule — Vehicle Type & Cover per Vehicle", "status": "complete", "notes": null},
      {"item": "Client Business Details (Name, Industry, Trading History)", "status": "missing", "notes": "..."}
    ],
    "summary_statement": "4/47 fact-finder items confirmed complete."
  },
  "key_rating_factors": [
    "Fleet size and vehicle category mix (11 vehicles: 44T x4, 26T/32T x3, ...)",
    "Claims history: 5 claim(s) across 3 Confirmed Claims Experience period(s)"
  ]
}
```
**Added 2026-08-07 as `client_name`; replaced 2026-08-11 by `company_details`.** No home existed
anywhere for "who is buying this insurance" — the original `client_name` was a single flat string.
It's now the full `company_details` object, matching the client's own factfinder "Company
information" section field for field (company name, trading address, business entity type,
business trade/type, company registration number, when the business was established, director
bankruptcy/disqualification history, company website, contact name/email, VAT registration
status) — the answer to a frontend gap flagged 2026-08-11: only the bare name was ever captured,
not the rest of what the client's own document actually asks for. The key is always present, `null`
for any field the documents don't state, never omitted (reinforced in the prompt after the same
class of Bedrock silent-omission issue flagged below).

**No longer rendered into `summary` (removed 2026-09-07, client feedback).** It used to render as
its own "## Company Details" table ahead of the extraction counts — the client asked for this
removed, since the same information is already captured earlier in the report: the Broker's own
"Get New Quote" screen already asks for `insured_company_name`/`insured_company_number` up front
(§6's `POST /submissions` note above), before any document upload. `company_details` itself is
unaffected — it's still populated and still reachable on `structured_summary` for any bespoke UI
that wants it (e.g. reconciling the Broker-entered name against what the documents actually say),
just no longer duplicated into the Markdown.

**`extraction_notes` — also no longer rendered into `summary` (removed 2026-09-07, same client
feedback pass).** It used to append as a "**Extraction notes:**" line under "## Fleet Submission —
Extracted Data" whenever populated. The client said this point is already covered elsewhere in the
report (the same underlying facts show up via `coverage_issues`/`fact_finder_checklist` items when
they matter to the assessment). The field itself is unaffected — still populated, still on
`structured_summary` — just not duplicated into the Markdown.

**Added 2026-08-07 — `key_rating_factors`.** A section from the client's separate sample broker
report (`docs/ai-analysis/VRI_Sample_Report_Client_Broker.pdf`) that had no equivalent anywhere. A
**deterministic consolidation of fields already on this object** — never a new AI call, never a
separate broker-facing report — so build off it for either an Underwriter's full view or a
Broker's summary view from this one `Report`. Applies to **both product lines** (see the
personal-lines example further down this section too): render `key_rating_factors` as a flat
bullet list (`summary` section, heading "## Key Rating Factors Considered"). Always present — `[]`
when there's nothing to consolidate, never absent.

**`assumptions_and_exclusions` — removed 2026-09-09.** Added alongside `key_rating_factors` above
(same 2026-08-07 pass) as a 2-column `assumption`/`detail` table (`compliance_assessment` section,
heading "## Assumptions & Stated Exclusions"), consolidated from `fact_finder_checklist`'s
"missing" rows plus `coverage_issues`. Removed after a frontend review found every row was a
provable 1:1 restatement of the Fact-Finder Compliance Checklist's own "missing" rows already
shown right above it — same item text, same note, just relabelled "Not confirmed: ..." — a
redundant card once the frontend renders `structured_summary` directly instead of the Markdown.
The key is no longer present on `structured_summary` at all (not even as `[]`).

**`key_rating_factors` narrowed 2026-09-07 (client feedback).** It used to also append one line
per distinct `risk_findings` category (e.g. "Above-average claims frequency for a haulage fleet
(Claims frequency)") — removed after a real generated report showed this as a near word-for-word
duplicate of the risk-findings cards rendered right below it in `compliance_assessment`. Only the
two structural facts shown in the example below (fleet/vehicle mix, claims volume) remain — nothing
here restates `risk_findings` any more.

The actual calculation trail (every intermediate value) is not duplicated onto this small object —
fetch it via the `Report` once selected (§8 renders it into the `summary` section, and also
surfaces it raw as `structured_summary.fleet_rating`/`.rpv_apportionment`/`.invoice` (added
2026-08-04, §6a) on the `Report` itself, same "raw JSON reachability" pattern as the personal-lines
fields below).

**Added 2026-08-04 — AI-driven fact-finder/risk-findings automation.** `coverage_issues`/
`risk_findings`/`next_steps`/`fact_finder_checklist` above render into `compliance_assessment`/
`recommendations` (§8) through the **exact same** generic renderers personal lines already uses —
no fleet-specific rendering code exists. Two different code paths populate them:
- **Document-upload path** (`retry`, this section): a **second** AI call, made server-side after
  the deterministic calculation succeeds — still within the same `retry`-triggered background
  task, not a separate endpoint the frontend calls (see the "Frontend call count" note above) —
  grounded in that calculation's own figures (never recomputes them) plus the extracted document
  text — all four fields populated. If this second call fails, the calculation/`AIReview` from
  the first call are unaffected (already committed); only the narrative fields stay absent.
- **Direct-entry path** (§6a/§6b, `POST .../fleet-rating-calculations`): no document text exists
  to run an LLM against, so this is a lightweight **AI-free** completeness check instead —
  populates `fact_finder_checklist` only (checked against the calculation's own recorded inputs),
  never `risk_findings`/`next_steps`.

Both paths check against the same checklist (`FLEET_FACT_FINDER_CHECKLIST_ITEMS`, `app.fleet.
infrastructure.provider_registry`) — now **v5, 47 items** (2026-08-11): per an explicit user
instruction, since the client's own real factfinder is the template actually in use and a growing
checklist was adding to the AI narrative call's generation time, v4's 52 items were trimmed to
remove the 5 items sourced only from third-party research (v3's Aviva-based additions) with no
corresponding question anywhere in the client's real document — "Typical Annual Mileage per
Vehicle Category", "Usual Operating Radius of Operations", "Nature of Operation & Recent/Planned
Fleet Changes", "Temporary/Hired-In Vehicles (Days per Annum)", and "Owner-Drivers Who Insure
Their Vehicles Separately". "Driver Turnover in the Past 12 Months" was also a v3/Aviva addition
but stayed — the real document independently asks about it. Every v2 item stayed too: cross-checked
against the real document, each has a corresponding question in it, so `Risk Motor FF_Example.pdf`
was never the sole grounding for those topics, only the first documented one.

Before the v5 trim: **v4, 52 items** (2026-08-10) was reworked against the client's own real, blank
"Motor Fleet Factfinder (Haulage)" template
(`docs/ai-analysis/Factfinder_rrelentless.pdf`), which superseded v3's Aviva-research-based items
for 16 topics with no prior home — company legal-entity/director-bankruptcy disclosure, Operator's
Licence name-match/operating-centre detail, S-marked/immediate prohibitions, non-employee driving
permission, private/high-value vehicle exposure, customer trailers in custody, plant/lifting
equipment, current policy history, and driver HR/welfare checks (pre-employment, post-accident,
medical fitness, mobile-phone policy). Before that: v3 (36 items) added 6 items after researching
Aviva's real, publicly-mirrored "Motor Fleet Factfinder — Haulage" once the client said no further
documents were coming (typical mileage per vehicle category, usual operating radius, nature-of-
operation/change disclosure, temporary/hired-in vehicles, driver turnover, owner-drivers); v2 (30
items) was reworked against a different real client document
(`docs/ai-analysis/Risk Motor FF_Example.pdf` — trailers, Operator's Licence/DVSA compliance,
driver risk, hazardous goods, none of which existed before that). Still an honestly-labelled
stand-in for a real, versioned, company-managed template concept — not itself client-confirmed as
"the" official checklist (KB §8 item 12).

**Added 2026-08-04 — claims root-cause pattern (no dedicated feature, prompt-only):** if a
submission's uploaded documents include a detailed Claims Listing (not just the CCE aggregate),
the document-upload path's narrative AI call is now told to look for a genuine pattern in the
claims (a repeated loss type, a driver/vehicle appearing more than once, a fault trend) and record
it as a `risk_findings` entry — never inventing a cause the documents don't support, and never
from the CCE aggregate alone. This is the client's "Challenge 4" (KB §9) — still not a dedicated
root-cause tool, just the existing narrative call reacting to richer input when it's present.

**Demo documents**: `poetry run python ../scripts/generate_fleet_demo_documents.py` (from
`backend/`) regenerates **four** ready-to-upload files under `docs/ai-analysis/demo-documents/`:

- `friend_haulage_ltd_fleet_rating_advisor.xlsx` (2-sheet `.xlsx` — Vehicle Schedule + CCE) and
  `friend_haulage_ltd_vehicle_schedule.csv` (Vehicle-Schedule-only `.csv`) — from the client's own
  real Friend Haulage Ltd worked example (KB §5). Either alone already produces a full, real fleet
  rating.
- `friend_haulage_ltd_factfinder.xlsx` and `friend_haulage_ltd_claims_listing.xlsx` (**added
  2026-08-08, factfinder reworked 2026-08-10 for checklist v4**) — **entirely fabricated demo
  content, not real client data.** The worked example never covered fact-finder-style operational
  detail (Operator's Licence/DVSA compliance, trailers, driver risk profile, hazardous goods, etc.,
  plus v4's additions — company legal-entity/director-bankruptcy disclosure, non-employee driving,
  private/high-value vehicle exposure, plant/lifting equipment, current policy history, and driver
  HR/welfare checks) or a per-claim Claims Listing, so uploading only the two files above leaves a
  demo report's Fact-Finder Compliance Checklist mostly "missing", its Assumptions & Stated
  Exclusions section full of "not confirmed" rows, and its Underwriting Risk Assessment findings
  sparse. Upload all four together for a demo report that reads as substantially complete instead —
  one deliberate flaw is included on purpose (an amber DVSA Roadworthiness score, a licence
  prohibition, a driver's 6-point conviction) so the risk-findings narrative has something genuine
  to surface; a spotless fleet would look implausible and exercise nothing. The Claims Listing also
  deliberately repeats one driver across 3 claims and one loss type ("reversing") across 2, so the
  existing claims-root-cause prompt instruction (confirmed 2026-08-04, below) has a real pattern to
  find — previously untested in any demo run, since no Claims Listing demo document existed at all
  before this.

  **Extended 2026-08-11** for full `company_details` coverage (§7's `company_details` object,
  which replaced the earlier flat `client_name`): the factfinder's "Client Business Details" rows
  now also state trading address, business trade/type, business established date, company
  website, and contact name/email — every `company_details` field, not just the company name. A
  stray, misnamed duplicate of the vehicle-schedule CSV
  (`leave_friend_haulage_ltd_vehicle_schedule.csv`, never referenced anywhere by that name — this
  script always writes `friend_haulage_ltd_vehicle_schedule.csv`) had also accumulated in the
  demo-documents folder and was deleted; regenerating now produces exactly the four files listed
  above, not five.

**Update (2026-07-29) — real content-based analysis now backs this endpoint.** Previously the AI
only ever saw a one-sentence prompt built from each document's `document_type` label. It now
extracts real text from every attached PDF (text-layer only, no OCR), masks common PII before
sending anything to any provider, combines every document's text into one prompt, and asks Bedrock
for **structured** output via forced tool-use — not just free prose. Fetch this via
`GET /api/v1/submissions/{submissionId}/ai-reviews` (`ai_analysis_result_id`) and then the
underlying `AIAnalysisResult.result` object (there's no direct `GET` for it by id — join it via the
review, or read it back off `GET /reports/{reportId}` once selected, since it's rendered into the
report sections too):

```json
{
  "summary": "...", "key_points": ["..."], "model_identifier": "...",
  "raw_response": { "...": "..." },
  "structured_summary": {
    "policy_number": "ABC12345", "premium": "£4,820", "vehicles": 12, "drivers": 18,
    "claims_5yr": 2, "risk_score": 72,
    "coverage_issues": ["Windscreen cover missing", "Driver age restriction"],
    "recommendation": "Refer to underwriter",

    "applicant": {
      "full_name": "John Michael Patterson", "date_of_birth": "15 May 1982",
      "occupation": "Information Technology Manager", "employment_status": "Employed Full-Time",
      "current_address": "42 Riverside Drive, London, SW10 8QP", "years_at_address": 7,
      "marital_status": "Married"
    },
    "additional_drivers": [
      {
        "full_name": "Sarah Elizabeth Patterson", "date_of_birth": "22 August 1980",
        "relationship": "Spouse", "driving_experience_years": 17,
        "licence_type": "Full UK Licence", "claims_summary": "1 claim in 2021 (£1,200)"
      }
    ],
    "vehicle": {
      "make_model": "BMW 3 Series Sedan (F30)", "registration": "BM17 XYZ", "year": 2017,
      "engine": "2.0L Petrol, 184 bhp", "transmission": "Manual", "annual_mileage": 12000,
      "primary_use": "Social, Domestic & Pleasure", "overnight_parking": "Private driveway",
      "security_features": [
        { "feature": "Alarm system", "status": "Fitted" },
        { "feature": "GPS tracker", "status": "Not Fitted" }
      ]
    },
    "driving_history": [
      {
        "full_name": "John Michael Patterson", "licence_type": "Full UK Licence",
        "years_driving": 18, "licence_expiry_date": "12 March 2029", "penalty_points": 0,
        "convictions": "None on record", "disqualifications": "None",
        "medical_conditions": "None declared"
      }
    ],
    "claims": {
      "by_year": [
        { "year": "2024", "count": 1, "total_cost": "£2,850" },
        { "year": "2025 (YTD)", "count": 1, "total_cost": "£3,200" }
      ],
      "detail": [
        {
          "date": "15 March 2024", "type": "third-party collision", "fault_percentage": null,
          "amount": "£2,850", "status": "settled", "notes": "other party at fault, closed"
        }
      ]
    },
    "risk_findings": [
      {
        "category": "Claims frequency", "severity": "warning",
        "title": "Two claims in 24 months",
        "rationale": "Two claims within the last two years increases risk exposure.",
        "rating": "Moderate Concern"
      }
    ],
    "next_steps": {
      "broker": ["Contact applicant with the VRI figure, framed as indicative not binding."],
      "underwriter": ["Expected turnaround once missing documents are returned: 2 business hours."]
    },

    "decision": {
      "status": "pass", "status_headline": "Submission Approved for VRI Issuance",
      "status_detail": "All critical information provided. Ready for quotation.",
      "vri_amount": "£2,095",
      "decision_summary": "This submission meets underwriting criteria for VRI issuance. Note this figure may vary once a deeper document review is completed."
    },
    "fact_finder_checklist": {
      "template_name": "Fact-Finder Template v2.1 (effective 15 January 2025)",
      "items": [
        { "item": "Applicant Full Name", "status": "complete", "notes": "John Michael Patterson (confirmed)" },
        { "item": "Medical Conditions Affecting Driving", "status": "missing", "notes": null }
      ],
      "summary_statement": "18 of 19 required fields are complete. No follow-up request needed."
    },
    "pricing": {
      "base_premium": "£1,400",
      "adjustments": [
        { "label": "Claims loading", "amount": "+£210", "percentage": 15, "reason": "2 claims in 24 months", "direction": "addition" },
        { "label": "Age & experience discount", "amount": "-£81", "percentage": -5, "reason": "over 40 with clean record", "direction": "discount" }
      ],
      "subtotal": "£1,357",
      "insurance_premium_tax": { "percentage": 12, "amount": "+£163" },
      "estimated_annual_premium": "£1,520"
    },
    "key_rating_factors": [
      "Vehicle and driver profile (1 vehicle(s), 2 driver(s))",
      "Claims history: 2 claim(s) in the last 5 years"
    ]
  }
}
```
`key_rating_factors` is the same consolidated field the fleet example above describes — added
2026-08-07, applies identically to personal lines (see that note for what to render and where).
`assumptions_and_exclusions` no longer appears here either — removed 2026-09-09, see that same
note.

**`decision`/`fact_finder_checklist`/`pricing` are LLM output following written instructions in the
prompt (the exact checklist item list and pricing rule percentages the client's own reference
report uses), not a validated deterministic calculation or a real compliance-template lookup —
treat pricing figures here the same way the client's own report frames the whole VRI: indicative,
not a formal quote.

`structured_summary` is `null` whenever nothing could be extracted (no documents, non-PDF only,
or — in this demo, if you're running `document_storage=local` — no real bytes were ever stored, so
extraction always falls back to the old metadata-only prompt; this only produces real output
against `document_storage=s3` with actual uploaded PDF bytes).

**Every field above can independently be `null`/missing/an empty array** — the LLM only populates
what the source documents actually state; it's told to leave a field blank rather than guess. Build
the UI to hide or grey out a block when its data is absent, not to assume every submission will
populate every card. See §13 below for exactly which parts of the client's target report format
this now covers, and which parts are still a real gap — not something to paper over in the demo.

**Correction (2026-07-30) — this JSON is shown here for reference only; there is no endpoint that
returns it directly.** `AIReviewResponse` (what `GET .../ai-reviews` actually returns) carries only
`ai_analysis_result_id` — no `result`, no `structured_summary` — and there is no `GET` for a single
`AIAnalysisResult` by id anywhere in the API. The **only** place this data is actually reachable is
`GET /reports/{reportId}` (and `GET /submissions/{id}/report`)'s new `structured_summary` field —
see §8 below — which means you must call `POST /ai-reviews/{id}/select` first to create the report,
same as the Markdown-rendered version always required.

---

## 8. Review Report

### `POST /api/v1/ai-reviews/{aiReviewId}/select`
- **Purpose:** select an AI Review as the source for the report. Get-or-creates
  the submission's one report (a submission has at most one).
- **Auth required:** Yes — any company user, own submission/company (ADR-0004)
- **Path parameters:** `aiReviewId` (uuid)
- **Request body:** none
- **Response `200`** (`Report`):
  ```json
  {
    "id": "rep1...", "submission_id": "e1a2...", "created_from_ai_review_id": "ar1...",
    "status": "draft", "current_version_number": 1, "published_version_number": null,
    "ai_provider_used": "auto",
    "sections": [
      { "id": "sec1...", "section_type": "summary", "content": "## Summary\n...", "display_order": 1, "is_ai_generated": true }
    ],
    "structured_summary": { "applicant": { "...": "..." }, "vehicle": { "...": "..." }, "...": "..." }
  }
  ```
- **Possible errors:** `400` if the target `AIReview` is not `generated`
  (already `superseded`/`discarded`/`selected_for_report`).
- **Frontend usage notes:** a second `select` call on an already-created
  report adds a new version and resets its status to `draft`, forcing
  re-approval — useful if the demo wants to show "try a different AI review."
  **⚠️ This second call is not automatic — see §7's "Critical" callout above.** Nothing else
  refreshes an existing report from a newer `AIReview`; if a "Resume"/re-analysis screen calls
  `retry` again but never calls `select` again on the resulting review, the report the user sees
  stays exactly as stale as it was before the retry.
- **`structured_summary` (added 2026-07-30):** the exact same object shown in §7's example — the
  **only** reachable path to that raw JSON anywhere in the API (see §7's correction above). `null`
  whenever nothing was extracted. This field is present on every endpoint below that returns a
  `Report` (`select`, both `GET`s, `update_section`, `publish`) — always the structured data behind
  the report's *current* `created_from_ai_review_id`, so it updates if the report is re-selected
  from a different AI Review.

### `GET /api/v1/submissions/{submissionId}/report`
- **Purpose:** look up the submission's report without needing to already
  know its `reportId` (the only place `reportId` is otherwise returned is the
  `select` response above).
- **Response `200`**: `Report`. **`404`** if no report has been created yet.

### `GET /api/v1/reports/{reportId}`
- **Purpose:** get the current version of a report, including sections and
  AI provider transparency.
- **Auth required:** Yes — same visibility as submissions (ADR-0004 removed the prior "Broker may
  only view once published" restriction — a Broker can now view/act on their own submission's
  report before publish too).
- **Response `200`**: `Report` (same shape as above).

### `GET /api/v1/reports/{reportId}/versions`
- **Purpose:** full append-only version history — useful if the demo wants
  to show an audit trail of edits.
- **Response `200`**: array of `ReportVersion`
  (`edit_source`: `ai_generated` | `underwriter_edit` | `company_admin_edit` | `platform_admin_audited_edit`).

**Frontend usage notes for rendering:** `ReportSection.content` is **Markdown,
never HTML** — render it with a Markdown component client-side; don't expect
pre-rendered HTML from the API.

---

## 9. Edit Report

### `PATCH /api/v1/reports/{reportId}/sections/{sectionId}`
- **Purpose:** edit a single report section's content.
- **Auth required:** Yes — any company user, own submission/company, or Super Admin (ADR-0004)
- **Path parameters:** `reportId`, `sectionId` (both uuid)
- **Editable fields:** only `content` (Markdown string) — nothing else on a
  section is editable via this endpoint (not `section_type`, not
  `display_order`).
- **Request body** (`ReportSectionUpdateRequest`):
  ```json
  { "content": "## Summary\nRevised summary text..." }
  ```
- **Response `200`** (`Report`, with a new version created — never edits in place):
  full `Report` object as in §8, `current_version_number` incremented,
  `status` reset to `draft`.
- **Possible errors:** `409` if the report is locked (already published).
- **Frontend usage notes:** every edit forces re-approval — after any section
  edit, the UI should route the user back to the approve step (§10), not
  straight to publish.

---

## 10. Approve Report

### `POST /api/v1/reports/{reportId}/approve`
- **Purpose:** approve the current report version.
- **Auth required:** Yes — any company user, own submission/company, independently
  authoritative, no sequential sign-off required (ADR-0004)
- **Request body** (`ApprovalDecisionRequest`, optional):
  ```json
  { "comments": "Looks good." }
  ```
- **Response `200`** (`Approval`):
  ```json
  { "id": "app1...", "report_id": "rep1...", "reviewer_id": "...", "decision": "approved", "comments": "Looks good.", "decided_at": "...", "expires_at": null }
  ```
- **State change:** report `status` → `approved` (a prerequisite for publish, §11).
- **Possible errors:** `409` if the report is already locked (published).
- **Frontend usage notes:** anyone with access may override a previous
  approve/reject decision at any point before publish — no need to guard the
  button on "has someone already decided."

*(Reject exists too, at `POST /api/v1/reports/{reportId}/reject`, same request/response shape with `decision: "rejected"` — include it in the demo only if you want to show the "changes requested" path; not required for the happy-path flow.)*

### `GET /api/v1/reports/{reportId}/approvals`
- **Added 2026-08-12** — closes a real gap found during the Broker workflow review: previously,
  `reject()`'s (and `approve()`'s) `comments` — the actual reason text — only ever reached whoever
  called that endpoint, in that one response. There was no way for anyone (in particular, the
  submission's own Broker, checking back later after being told "changes requested") to read a
  past decision's comments again.
- **Purpose:** full append-only approve/reject history for a report, including every decision's
  `comments`.
- **Auth required:** Yes — same visibility rule as `GET /reports/{id}`.
- **Response `200`**: array of `Approval` (newest first is not guaranteed — sort client-side by
  `decided_at` if display order matters):
  ```json
  [
    { "id": "app1...", "report_id": "rep1...", "reviewer_id": "...", "decision": "rejected", "comments": "Missing claims history — please upload the last 3 years.", "decided_at": "..." }
  ]
  ```
- **Frontend usage notes:** on a "Rejected"/"Changes Requested" submission screen (Broker-facing
  or otherwise), call this to render the actual reason — don't rely solely on a `SubmissionComment`
  (`POST/GET /submissions/{id}/comments`) some Company Users may separately post; this endpoint is
  the authoritative source for *why a report specifically was rejected*, always populated whenever
  `reject`/`approve` was ever called, with no extra step required from whoever rejected it.

---

## 11. Publish Report

### `POST /api/v1/reports/{reportId}/publish`
- **Purpose:** publish the report — the final, terminal step.
- **Auth required:** Yes — any company user, own submission/company (ADR-0004)
- **Request body:** none
- **Response `200`** (`Report`):
  ```json
  { "id": "rep1...", "status": "published", "current_version_number": 2, "published_version_number": 2, "...": "..." }
  ```
- **Status after publishing:** `published_version_number` is set and the
  report is **permanently locked** — `409` on any further mutation (section
  edits, re-select, approve, reject).
- **Possible errors:** `409` if the report is not yet `approved`, or is
  already published/locked.
- **Frontend usage notes:** publishing just locks the report permanently — a Broker can already
  view/act on their own submission's report before this point too (ADR-0004), so there's no
  "Broker access unlocks here" moment to build UI around any more.

---

## 12. Keeping the UI Live — Status Polling (no manual refresh)

**Not supported by the current API:** there is no WebSocket/SSE/webhook push anywhere in this
spec. Every status change that happens "in the background" (AI analysis) is only observable by
polling a `GET`. Rely on manual page refresh for this and the demo will visibly stall on a stale
"pending" badge — build one small reusable polling helper instead.

There are three different "status" surfaces in this workflow, and only one of them actually needs
polling:

| Status | Where | Needs polling? | Terminal states |
|---|---|---|---|
| `Document.current_version.virus_scan_status` | `GET .../submissions/{id}/documents` | **No** — no scanner is wired up in this phase; every version is created `clean` immediately, never `pending`. Don't gate any button on this field. | `clean` (always, in practice) |
| `AIAnalysisResult.status` / matching `AIReview.status` | `GET .../submissions/{id}/ai-reviews` | **Yes** | `AIReview.status: generated` (success) or timeout (treat as failure — see §7) |
| `Report.status` (`draft` → `approved` → `published`) | response body of `select` / `PATCH .../sections/{id}` / `approve` / `reject` / `publish` | **No** | — every one of these calls is synchronous and returns the *new* `Report` object directly in its own response; just re-render from that response, don't poll for it |

### A reusable poll-until helper

```ts
async function pollUntil<T>(
  fetchFn: () => Promise<T>,
  isDone: (result: T) => boolean,
  { intervalMs = 2500, timeoutMs = 60_000 }: { intervalMs?: number; timeoutMs?: number } = {}
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  while (true) {
    const result = await fetchFn();
    if (isDone(result)) return result;
    if (Date.now() > deadline) throw new Error("Timed out waiting for status change");
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
}
```

**Document upload:** no polling needed — `virus_scan_status` is already `clean` in the upload
response itself (see §6), so proceed straight to triggering AI analysis.

**AI analysis (after calling `retry`):**

```ts
const { id: analysisResultId } = await triggerAiRetry(submissionId);
const reviews = await pollUntil(
  () => listAiReviews(submissionId),
  (list) => list.some((r) => r.ai_analysis_result_id === analysisResultId && r.status === "generated"),
);
```

If the timeout is hit before a `generated` review appears, surface that as a failure state in the
UI (there's no `failed` value to check directly — the spec never exposes a single-item `GET` for
`AIAnalysisResult`, so "never reached `generated`" is the only failure signal available; see the
"Not Supported" list in §7).

**Report workflow (select → edit → approve → publish):** don't apply the same pattern here — each
of those five calls already returns the fully updated `Report` synchronously, so just do
`setReport(await response.json())` after each action. Polling `GET /reports/{reportId}` is only
worth adding as a light "refresh on screen focus" safety net (e.g. a second admin approved it from
another tab), not as a wait-for-completion loop.

Always clear the polling loop on component unmount / navigation away, and stop immediately on
reaching a terminal state — don't keep polling after `clean`/`infected` or `generated` just because
the interval is still running.

---

## 13. Target Report Output Format — all sections now backed, one caveat

The client has supplied a reference report (`VRI_Report_Complete_updated.html`) showing the
intended look of a finished VRI (Very Rough Indication) determination report. A full field-by-field
breakdown of this reference report is recorded in `docs/requirements/VRI_Report_Format_Reference.md`
— that's the authoritative spec; this section is the frontend-facing summary of what's real today.

**Update (2026-07-30) — every rendered section of the reference report now has a backing field**
(full detail: `PROGRESS.md`'s "VRI Report Format Phase A" and "closing the fact-finder checklist
and pricing gap" entries). Status per reference-report section:

| Reference report section | Status | Where it comes from |
|---|---|---|
| §1 VRI decision (status/headline/figure/summary) | **Available** | `structured_summary.decision` |
| §2 Applicant & household (incl. additional drivers array) | **Available** | `structured_summary.applicant` / `.additional_drivers[]` |
| §3 Vehicle + security checklist | **Available** | `structured_summary.vehicle` (incl. `.security_features[]`) |
| §4 Driving history & licence details | **Available** | `structured_summary.driving_history[]` (correlate to a driver by `full_name`) |
| §5 Claims history (by-year table + per-claim narrative) | **Available** | `structured_summary.claims.by_year[]` / `.detail[]` |
| §6 Fact-finder compliance checklist | **Available (see caveat below)** | `structured_summary.fact_finder_checklist` |
| §7 Categorized underwriting risk findings | **Available** | `structured_summary.risk_findings[]` |
| §8 Itemised pricing/margin calculation | **Available (see caveat below)** | `structured_summary.pricing` |
| §9 Recommended next steps (broker vs underwriter) | **Available** | `structured_summary.next_steps.broker[]` / `.underwriter[]` |
| §10 Report metadata / audit trail | Commented out in the client's own HTML — not rendered even in their reference, so not built. If ever needed: not from AI, assemble from `Report`/`AIReview`/`Submission` timestamps + `model_identifier` you already have | existing endpoints |

**Added 2026-08-07 — one more field, not from this reference report.** `structured_summary.
key_rating_factors[]` comes from the client's separate sample broker report instead (`docs/
ai-analysis/VRI_Sample_Report_Client_Broker.pdf`) — see §7 above for the full explanation and
example JSON. Generic (personal lines and fleet alike), deterministically consolidated from
fields already covered by the table above, not new AI output. A sibling field,
`.assumptions_and_exclusions[]`, was added the same pass and removed 2026-09-09 as a provable 1:1
restatement of `fact_finder_checklist`'s own "missing" rows — see §7 above.

**The one real caveat — §6 and §8 are LLM output, not validated calculation/lookup.** The
fact-finder checklist is checked against a **hardcoded** 19-item list matching the client's own
sample (no real versioned-template concept exists in this backend). The pricing breakdown is
computed by the LLM **following a fixed set of named rules given to it in the prompt** (also
matching the client's own sample rules exactly), not a deterministic rating engine — there is no
independent calculator behind it. Render both normally (the client's own report frames the whole
VRI as indicative, not a formal quote, so this fits the product's own positioning), just don't
present the pricing figures as validated/audited numbers in any surrounding copy you add.

**Two ways to render what is available**, depending on how close a visual match you need:
- **Simplest — render the Markdown as-is.** `GET /api/v1/reports/{reportId}` already returns all
  of the above pre-rendered into the `summary`/`compliance_assessment`/`recommendations` sections'
  Markdown `content` (tables, bullet cards) — this is what this guide's §8 ("Review Report") above
  already tells you to render with a Markdown component. Fastest path, but it'll look like
  Markdown tables, not the client's
  styled cards/checklists.
- **Closer visual match — build custom components off the raw `structured_summary` JSON.** It's on
  the `Report` response itself (§8's `structured_summary` field — the object shown in §7's example
  above), reachable via `GET /api/v1/reports/{reportId}` or `GET /api/v1/submissions/{id}/report`
  once a report has been selected. Build your own applicant card / vehicle table / driving-history
  table / claims table / colour-coded risk-finding cards / two-column next-steps lists to match the
  reference HTML's actual styling
  (`success`/`warning`/`critical` severity → colour, as in the reference doc). This is the
  recommended approach if the goal is genuinely matching the client's expected look — remember
  every field can be `null`/absent (§7's note above) and the UI must degrade gracefully per field,
  not per whole section.

---

## Frontend Screen Flow

1. **Login** (Super Admin) — `POST /api/v1/auth/login`
2. **Users List** — `GET /api/v1/companies` + `GET /api/v1/invitations?status=pending`
3. **Invite User** — `POST /api/v1/companies`
4. **Logout** (Super Admin) — `POST /api/v1/auth/logout-event` + discard the stored token
   client-side. **Required for the demo**, not optional: the next steps authenticate as the
   *invited* user, and the frontend must not still be holding the Super Admin's bearer token when
   that happens. See §2a below.
5. *(User receives email / uses fallback token)*
6. **Accept Invitation / Set Password** — `POST /api/v1/invitations/{token}/accept`
7. **User Login** — `POST /api/v1/auth/login`
8. **Dashboard** (single "Compare Documents" button)
9. **Compare Documents (new submission)** — `POST /api/v1/submissions`
10. **Upload Files** — `POST /api/v1/submissions/{id}/documents` → direct-to-S3 upload → poll `GET /api/v1/submissions/{id}/documents`
11. **Run AI Analysis** — `POST /api/v1/submissions/{id}/ai-reviews/retry` → poll `GET /api/v1/submissions/{id}/ai-reviews`
12. **Review Report** — `POST /api/v1/ai-reviews/{id}/select` → `GET /api/v1/reports/{id}`
13. **Edit Report** (optional) — `PATCH /api/v1/reports/{id}/sections/{sectionId}`
14. **Approve Report** — `POST /api/v1/reports/{id}/approve`
15. **Publish Report** — `POST /api/v1/reports/{id}/publish`

See §12 for how to keep the status badges on screens 10–15 auto-updating during the demo instead
of relying on manual page refreshes.

**Haulage Fleet alternative (§6a/§6b):** steps 9–15 are replaced for a fleet submission — create
the submission with `product_line: "haulage_fleet"` (step 9), then follow §6b's own screen flow
(Vehicle Schedule → CCE → Calculate & Preview → select) instead of steps 10–12 — the recommended
path, fully wired end-to-end and synchronous throughout. Uploading an extractable Vehicle
Schedule/CCE document and running steps 10–12 as normal is also possible (§7's routing note) but
depends on real S3/Bedrock access, so treat it as a later enhancement, not the primary build
target.

**Haulage Fleet — Risk Scoring (added 2026-10-30, §6d):** every new fleet submission inserts a
mandatory **Risk Scoring** step.
- **Document-upload path:** after step 10 (Upload Files) and before step 11 (Run AI Analysis).
- **Direct-entry path:** after §6b's Calculate & Preview and before `select`.

The sub-flow is:
1. `POST .../risk-assessment/run`, then poll `GET .../risk-assessment`.
2. The underwriter edits answers with `PATCH .../risk-assessment/answers/{code}`.
3. `POST .../risk-assessment/approve`.
4. `POST .../risk-assessment/decision`. Only `generate_vri` unlocks the next step.

**Download Risk Scoring Report** (`POST .../risk-assessment/report-downloads` → print route) is
available at any point after scoring. None of this is ever shown to a Broker.

---

## API Mapping Table

| Screen | API Endpoint | Method | Purpose |
|---|---|---|---|
| Login | `/api/v1/auth/login` | POST | Authenticate, get bearer token |
| Refresh session | `/api/v1/auth/refresh` | POST | Swap refresh token for a new access token |
| Session resolve | `/api/v1/me` | GET | Get current user profile/role |
| Users List | `/api/v1/companies` | GET | List invited users (Super Admin) |
| Users List (pending) | `/api/v1/invitations?status=pending` | GET | Show outstanding invites |
| Invite User | `/api/v1/companies` | POST | Create user + send invitation |
| Accept Invitation | `/api/v1/invitations/{token}/accept` | POST | Set password, activate account |
| Manage User (reset password) | `/api/v1/users/{id}/reset-password` | POST | Company Admin/Super Admin only — generates + emails a new temporary password (§2b) |
| Manage User (change role) | `/api/v1/users/{id}` | PATCH | Company Admin/Super Admin only — change `roles`/`status` in place, never delete + re-invite (§2b) |
| Change My Password | `/api/v1/me/change-password` | POST | Any logged-in user, on themselves only — requires current password (§2c) |
| Add Broker | `/api/v1/brokers` | POST | Add an external broker company/contact; optional `grant_login` (§2d) |
| Broker Directory List | `/api/v1/brokers` | GET | Search/list broker directory records, own company (§2d) |
| Manage Broker | `/api/v1/brokers/{id}` | GET/PATCH/DELETE | Get/update/soft-delete a broker directory record (§2d) |
| User Login | `/api/v1/auth/login` | POST | Authenticate as invited user |
| Logout | `/api/v1/auth/logout-event` | POST | Record logout, revoke refresh token |
| Dashboard | *(none required)* | — | Static screen, one button |
| Notification Bell (badge) | `/api/v1/notifications/unread-count` | GET | Unread in-app count (§5b) |
| Notification Bell (panel) | `/api/v1/notifications` | GET | List the caller's notifications (§5b) |
| Notification Bell (click) | `/api/v1/notifications/{id}/read` | POST | Mark one read (§5b) |
| Submission List | `/api/v1/submissions` | GET | Enriched, paginated list — status/progress at a glance (§5a) |
| Compare Documents | `/api/v1/submissions` | POST | Create a submission |
| Upload Files | `/api/v1/submissions/{id}/documents` | POST | Register batch upload, get presigned S3 targets; optional `comment` (§6c) |
| Upload Files (poll) | `/api/v1/submissions/{id}/documents` | GET | Confirm upload/virus-scan status |
| Request Documents | `/api/v1/submissions/{id}/request-additional-documents` | POST | Underwriter asks broker for more (§6c) |
| Communication Thread | `/api/v1/submissions/{id}/timeline` | GET | Enriched comments/uploads/actions, chronological (§6c) |
| Comments (raw) | `/api/v1/submissions/{id}/comments` | POST/GET | Post/list a submission's flat comment list (§6c) |
| AI Processing | `/api/v1/submissions/{id}/ai-reviews/retry` | POST | Trigger AI analysis (`force_provider` picks Bedrock/self-hosted/auto, §7) |
| AI Processing (poll) | `/api/v1/submissions/{id}/ai-reviews` | GET | Poll for completed AI Review |
| AI Processing (re-run w/ provider) | `/api/v1/ai-reviews/{id}/force-provider` | POST | Re-run an existing review forcing Bedrock/self-hosted/auto (§7) |
| Review Report | `/api/v1/ai-reviews/{id}/select` | POST | Create/update report from AI Review |
| Review Report | `/api/v1/reports/{id}` or `/api/v1/submissions/{id}/report` | GET | Fetch report content |
| Edit Report | `/api/v1/reports/{id}/sections/{sectionId}` | PATCH | Edit a section's Markdown content |
| Approve Report | `/api/v1/reports/{id}/approve` | POST | Approve current version |
| Approval History | `/api/v1/reports/{id}/approvals` | GET | Full approve/reject history, incl. rejection reason text |
| Publish Report | `/api/v1/reports/{id}/publish` | POST | Publish and lock the report |
| *Fleet:* Add Vehicle | `/api/v1/submissions/{id}/vehicles` | POST/GET | Add/list Vehicle Schedule rows (§6a) |
| *Fleet:* Delete Vehicle | `/api/v1/fleet-vehicles/{id}` | DELETE | Soft-delete a Vehicle Schedule row |
| *Fleet:* CCE Periods | `/api/v1/submissions/{id}/claims-experience-periods` | POST/GET | Add/list Confirmed Claims Experience periods |
| *Fleet:* Claims Listing | `/api/v1/submissions/{id}/claims-listing-entries` | POST/GET | Add/list individual claims (not rating input yet) |
| *Fleet:* Run Calculation | `/api/v1/submissions/{id}/fleet-rating-calculations` | POST/GET | Run/list the deterministic rating engine; POST returns `ai_review_id` (§6b) |
| *Fleet:* Latest Calculation | `/api/v1/submissions/{id}/fleet-rating-calculations/latest` | GET | Most recent calculation for a submission |
| *Fleet Risk Scoring:* Question set | `/api/v1/risk-scoring/question-sets/active` | GET | Active questions, options, points, bands — drives answer editors (§6d; internal roles only) |
| *Fleet Risk Scoring:* Run | `/api/v1/submissions/{id}/risk-assessment/run` | POST | Start/re-run scoring (202, async, incremental) (§6d) |
| *Fleet Risk Scoring:* Report | `/api/v1/submissions/{id}/risk-assessment` | GET | Score, band, answers + evidence — poll after run (§6d) |
| *Fleet Risk Scoring:* Edit answer | `/api/v1/submissions/{id}/risk-assessment/answers/{code}` | PATCH | Confirm/edit/reject/enter an answer; returns recalculated score (§6d) |
| *Fleet Risk Scoring:* Score history | `/api/v1/submissions/{id}/risk-assessment/history` | GET | How the score moved (§6d) |
| *Fleet Risk Scoring:* Approve | `/api/v1/submissions/{id}/risk-assessment/approve` | POST | Approve and lock the risk score (§6d) |
| *Fleet Risk Scoring:* Decision | `/api/v1/submissions/{id}/risk-assessment/decision` | POST | `generate_vri` (unlocks VRI) or `do_not_proceed` (+ reason) (§6d) |
| *Fleet Risk Scoring:* Chase broker | `/api/v1/submissions/{id}/risk-assessment/outstanding-questions` | GET | Outstanding question wording only, for the broker (§6d) |
| *Fleet Risk Scoring:* Download | `/api/v1/submissions/{id}/risk-assessment/report-downloads` | POST | Log download + return snapshot to print (DRAFT if unapproved) (§6d) |
| *Fleet Risk Scoring:* Admin import | `/api/v1/risk-scoring/reference-data` | POST | Super Admin only — publish a new question set + rule set version without a deploy (§6d) |
| *Fleet Risk Scoring:* Coverage | `/api/v1/risk-scoring/rule-sets/{id}/coverage` | GET | Questions/rules gap check, zero-point questions, workbook corrections (§6d) |
| Self-Hosted GPU Toggle (status) | `/api/v1/self-hosted-inference/status` | GET | `{enabled, ready, replicas, ready_replicas}` — any authenticated user (§7) |
| Self-Hosted GPU Toggle (on) | `/api/v1/self-hosted-inference/enable` | POST | Start the GPU node — **Super Admin only** (§7) |
| Self-Hosted GPU Toggle (off) | `/api/v1/self-hosted-inference/disable` | POST | Stop the GPU node — **Super Admin only**, the only way to actually stop billing (§7) |
| *Fact Finder Comparison:* Start | `/api/v1/fact-finder-comparisons` | POST | Broker contact + insured company (§6e) |
| *Fact Finder Comparison:* Upload | `/api/v1/fact-finder-comparisons/{id}/documents` | POST | `role: question_list` (the Fact Finder) or `context` (§6e) |
| *Fact Finder Comparison:* Compare | `/api/v1/fact-finder-comparisons/{id}/run` | POST | Start the comparison; poll `GET .../{id}` (§6e) |
| *Fact Finder Comparison:* Report | `/api/v1/fact-finder-comparisons/{id}/report` | GET | Side-by-side rows, counts, `?category=` filter (§6e) |

---

## Sequence Diagram

```mermaid
sequenceDiagram
    actor SA as Super Admin
    participant API as Backend API
    actor U as Invited User

    SA->>API: POST /auth/login
    API-->>SA: access_token
    SA->>API: POST /companies (name, email)
    API-->>SA: Company + admin_invitation_token
    SA->>API: POST /auth/logout-event
    API-->>SA: 202 (logout recorded)
    Note over SA: Frontend discards the Super Admin's stored token
    Note over API,U: Invitation email sent (SES, best-effort)<br/>fallback: use admin_invitation_token directly
    U->>API: POST /invitations/{token}/accept (full_name, password)
    API-->>U: UserProfile (status: active)
    U->>API: POST /auth/login
    API-->>U: access_token
    U->>API: POST /submissions
    API-->>U: Submission (status: draft)
    U->>API: POST /submissions/{id}/documents (batch metadata)
    API-->>U: presigned S3 upload targets
    U->>API: (direct to S3, not this backend) upload file bytes
    U->>API: POST /submissions/{id}/ai-reviews/retry
    API-->>U: AIAnalysisResult (pending)
    U->>API: GET /submissions/{id}/ai-reviews (poll)
    API-->>U: AIReview (status: generated)
    U->>API: POST /ai-reviews/{id}/select
    API-->>U: Report (status: draft)
    U->>API: PATCH /reports/{id}/sections/{sectionId}
    API-->>U: Report (new version, status: draft)
    U->>API: POST /reports/{id}/approve
    API-->>U: Approval (decision: approved)
    U->>API: POST /reports/{id}/publish
    API-->>U: Report (status: published, locked)
```

---

## Not Supported by the Current API (do not build around invented endpoints)

- **No first-Super-Admin bootstrap endpoint** — must be seeded/provisioned outside this API.
- **Refresh tokens (added 2026-11-06)** — login returns a 30-day `refresh_token`; `POST /auth/refresh` swaps it for a new access token. See §4 "Staying logged in".
- **Logout revokes the refresh token only** — `POST /auth/logout-event` with `{ "refresh_token": ... }` revokes it, but an already-issued access token stays valid until it expires (at most 1 hour), so the frontend must also discard it locally.
- **No dedicated "first AI analysis" endpoint distinct from retry** — `POST /submissions/{id}/ai-reviews/retry` is the only trigger, for first and subsequent runs alike.
- **No polling/GET for a single `AIAnalysisResult` by id, and no webhook/SSE push for AI completion** — poll `GET /submissions/{id}/ai-reviews` instead.
- **(Risk Scoring, §6d, added 2026-10-30) No server-generated Word/PDF file for the Risk Scoring Report.**
  - **How download works instead:** the same browser print-to-PDF approach as the existing report
    download. `POST .../risk-assessment/report-downloads` logs the download and returns the
    snapshot; the frontend print route renders it.
  - **No automatic start:** risk scoring starts from the **Run risk scoring** button. Nothing
    starts it on upload, because the backend gets no "upload complete" signal.
  - **No automatic dispatch of the Zurich/BHJ referral** implied by the band; it's display text
    only.
- **No documented maximum file size** for document uploads (only the 1–20-files-per-batch limit is specified).
- **(Added 2026-09-07, updated same day) No public self-service "forgot password?" endpoint on the login screen** — a locked-out user who doesn't remember their password at all still needs a Company Admin/Super Admin to trigger `POST /users/{id}/reset-password` (§2b) for them; there is no unauthenticated "forgot password" flow on the login page itself. Once logged in (with either their normal password or an admin-issued temporary one), a user **can** now set their own new password via `POST /me/change-password` (§2c) — that gap is closed.
- **Approval Rules** (`/companies/{id}/approval-rules`) is schema/API-ready but explicitly Phase 2 (`x-phase: 2`) — no automatic enforcement exists to demo.
- **Departments/Teams** fields exist on `UserProfile` (`department_id`, `team_id`) but have no API surface at all in Phase 1/2 — don't build screens around them.
- **No fact-finder compliance checklist and no real pricing/rating engine** — these two sections of the client's reference VRI report format have no backing field at all; everything else in the reference format is now covered by `structured_summary` (see §13's mapping table).
- **(Haulage Fleet, §6a/§6b) No batch-create endpoint for vehicles/CCE periods/claims listing entries** — unlike document upload's 1–20-per-request batch endpoint (§6), each row is its own `POST`. A "paste/import a spreadsheet" UI must loop client-side.
- **(Haulage Fleet, §6a/§6b, updated 2026-08-04) No dedicated claims root-cause tool** — the
  client's "Challenge 4" still has no dedicated methodology/UI built (`docs/ai-analysis/
  HAULAGE_FLEET_KNOWLEDGE_BASE.md` §8 item 11, still open). The document-upload path's narrative
  AI call will surface a pattern as a `risk_findings` entry *if* a detailed Claims Listing is
  among the uploaded documents (§7's same-titled note) — but there's no dedicated screen/report
  section for it. **Update (2026-08-08):** the generated demo documents now include one
  (`friend_haulage_ltd_claims_listing.xlsx`, §7's "Demo documents" note), with a deliberate
  repeated-driver/repeated-loss-type pattern built in — upload it alongside the others to actually
  exercise this in a demo run; without it, still expect nothing here. **Fact-finder/
  risk-findings (Challenge 2) is now built** (§7's "AI-driven fact-finder/risk-findings
  automation" note) using a placeholder checklist pending the client's real template — a fleet
  report's `compliance_assessment`/`recommendations` sections are no longer always empty, but the
  checklist content itself isn't client-confirmed yet.
- **(Haulage Fleet, updated 2026-08-04) No dynamic/company-configurable rating settings** —
  vehicle-type weights, cover weights, the Special Type/Trade Plate flat rate, operational loss
  ratio, and commission overhead are all still hardcoded Python constants, not an editable settings
  screen. Confirmed as real values that need to become configurable (`docs/ai-analysis/
  HAULAGE_FLEET_KNOWLEDGE_BASE.md` §12.4), but not built yet — a dedicated future task, not a quick
  change. **Exception, added 2026-08-04**: the invoice block's commercial discount % and IPT % are
  now request-suppliable fields (`FleetRatingCalculationRequest`, §6a) — a simpler, per-calculation
  mechanism, not the durable admin-managed configuration table §12.4 describes, but no longer
  entirely absent from the API surface. The minimum-premium-adequacy threshold remains unwired to
  any behaviour either way (KB §8 item 9, still open).
