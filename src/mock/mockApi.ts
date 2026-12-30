/**
 * Cover Compass Go's mock API (2026-11-10). The demo has no backend: `api/client.ts` sends every
 * request here instead of over the network, and this answers with the same shapes the real API
 * would (`api/types.ts`), from the in-browser database in `db.ts`. Nothing leaves the browser.
 *
 * Covers what the broker demo uses: sign-in, quote comparisons (placements), clients, fact finder
 * templates and fact finders, and risk scores (a client's fact finder scored against a template).
 * Anything else answers 404, so a screen that strays outside the demo fails loudly in development.
 */
import { ApiError } from "@/lib/errors";
import type {
  NetworkConnectRequest,
  NetworkConnection,
  NetworkOverview,
  NetworkRecipients,
  NetworkStatus,
  AppetiteGuideCreateRequest,
  AttackAnalysis,
  CoverCheck,
  CoverCheckCreateRequest,
  CoverPolicy,
  Presentation,
  PresentationCreateRequest,
  PresentationDocumentInput,
  PresentationInformation,
  PresentationItemUpdateRequest,
  AttackAnalysisCreateRequest,
  BrokerProfileUpdateRequest,
  Client,
  EmailCreateRequest,
  EmailDraftRequest,
  EmailTemplateKey,
  InsurerMatchResult,
  TeamInviteRequest,
  TeamRole,
  TeamMemberUpdateRequest,
  TeamOverview,
  ClientCreateRequest,
  ClientUpdateRequest,
  FactFinder,
  FactFinderAnswer,
  FactFinderAnswerUpdateRequest,
  FactFinderCreateRequest,
  FactFinderDocument,
  FactFinderTemplateCreateRequest,
  ComparisonStage,
  QuestionScoring,
  RiskScoreCreateRequest,
  RiskScoreRecord,
  ScoreBand,
  TemplateScoringUpdateRequest,
  UserProfile,
} from "@/api/types";
import { PLATFORM_ADMIN, changeAccountPassword, demoView, setDemoView, passwordMatches, setAccountPassword, wastePasswordCheck } from "@/mock/accounts";
import type {
  AcceptInviteRequest,
  AdminAccountDetail,
  AdminAccountUpdateRequest,
  AdminAnalytics,
  AdminInviteRequest,
  AdminReportRow,
  AdminReportType,
  CompanyDetails,
  InvitePreview,
  MyAccess,
  BrokerAccount,
  BrokerAccountCreateRequest,
  OrganisationPlan,
  PlanTier,
  PlatformSettings,
  TeamInvite,
} from "@/api/types";
import { AREA_LABEL, NO_ACCESS, accessSummary, areaForApiPath, areasFor, canView, fullAccessFor, normaliseAccess, type AccessArea, type AccessMap, type FirmType, type UserKind } from "@/lib/access";
import { connectedInsurers, everyInsurer, networkOf, type DbConnection } from "@/mock/network";
import { COMPANY_DETAIL_KEYS, companyDetailsOf, joinName, personName, personNameAnywhere, profileFor, storedProfile, type Person } from "@/mock/profiles";
import { companyDetailsProblem, normaliseCompanyDetails } from "@/lib/companyDetails";
import { listDocuments } from "@/mock/documents";
import { EMAIL_TEMPLATE_LABEL, draftEmail } from "@/mock/emails";
import { NoWorkspaceError, defaultSettings, loadDb, loadDesk, loadRoot, newWorkspace, resetDemoData, saveDb, setCurrentFirm, uuid, type Db, type Firm } from "@/mock/db";
import { registerDeskRoutes } from "@/mock/deskApi";
import { registerFactFinderComparisonRoutes } from "@/mock/factFinderComparisons";
import { STAGE_NAME, STAGE_ORDER, applyChecklist, deriveState, placementFromDocuments, stageResult } from "@/mock/placements";
import { ERROR_PROMPTS } from "@/lib/errorChecker";
import { pagesFor, readDocuments, templateFromUpload } from "@/mock/factFinders";
import { applyRenewalStatus, blankDetails, extractFromDocument, reportTitle } from "@/mock/clients";
import { GUIDE_READ_MS, guideFilename, matchClient, readGuide } from "@/mock/insurerMatching";
import { COVER_READ_MS, finishReadingPolicies } from "@/mock/coverAdequacy";
import { policyProblems, scoreCover } from "@/lib/coverAdequacy";
import { PRESENTATION_BUILD_MS, buildPresentation } from "@/mock/presentations";
import { MAX_PRESENTATION_DOCUMENTS, PRESENTATION_CATEGORIES, isAcceptedFile } from "@/lib/presentationDocuments";
import { ATTACK_READ_MS, completeAnalysis, incumbentFrom } from "@/mock/attackIntelligence";
import { marketInsight, marketInsights } from "@/mock/marketInsights";
import { marketIntelligence } from "@/mock/marketIntelligence";
import { inviteStatus, inviteToken, type DbTeamInvite } from "@/mock/team";
import { finishReading, newRiskScore, rescore } from "@/mock/riskScores";
import { activityBefore, listActivity, markActivityRead, recordActivity, recordJoined } from "@/mock/activity";

/** How long Risk Scoring "reads" an uploaded fact finder for. */
const RISK_READ_MS = 5_000;
const ACCESS_TOKEN_SECONDS = 8 * 60 * 60;

export interface MockRequest {
  method: string;
  path: string;
  body: unknown;
  token: string | null;
}

// --- Helpers -------------------------------------------------------------------------------------

function fail(status: number, detail: string, errorCode?: string): never {
  throw new ApiError(status, detail, { detail, ...(errorCode ? { error_code: errorCode } : {}) });
}

/** A copy, so callers (and React Query's cache) never hold a reference into the database. */
function clone<T>(value: T): T {
  return value === undefined ? value : (JSON.parse(JSON.stringify(value)) as T);
}

function nowIso(): string {
  return new Date().toISOString();
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function toBase64(text: string): string {
  return btoa(String.fromCharCode(...new TextEncoder().encode(text)));
}
function fromBase64(text: string): string {
  return new TextDecoder().decode(Uint8Array.from(atob(text), (c) => c.charCodeAt(0)));
}

/**
 * The signed-in person (2026-11-17): the platform admin, or someone in a brokerage (its account
 * owner or a broker), with what they can use.
 */
export interface Actor extends Person {
  kind: UserKind;
  firm_id: string | null;
  /** A brokerage or an underwriter organisation (2026-11-18); null for the platform admin. */
  firm_type: FirmType | null;
  access: AccessMap;
}

const ADMIN_ACTOR: Actor = { ...PLATFORM_ADMIN, kind: "platform_admin", firm_id: null, firm_type: null, access: NO_ACCESS };

/** The role someone invited to this kind of organisation gets, unless they're its account owner. */
const memberRole = (firmType: FirmType): TeamRole => (firmType === "underwriter" ? "underwriter" : "broker");

/** On the placement desk: in an underwriter organisation, or a broker using "View Underwriter Desk". */
function isDeskActor(actor: Actor): boolean {
  return actor.firm_type === "underwriter" || demoView() === "desk";
}

/** Everyone in every brokerage, with their brokerage. */
function everyMember(root = loadRoot()) {
  return root.firms.flatMap((firm) => (root.workspaces[firm.id]?.team.members ?? []).map((member) => ({ firm, member, workspace: root.workspaces[firm.id] })));
}

function actorFor(firm: Firm, member: Db["team"]["members"][number], workspace: Db): Actor {
  const person: Person = {
    id: member.id,
    email: member.email,
    first_name: member.first_name,
    last_name: member.last_name,
    full_name: joinName(member.first_name, member.last_name),
    job_title: member.job_title ?? (firm.type === "underwriter" ? "Underwriter" : "Broker"),
  };
  const profile = storedProfile(workspace, person);
  const owner = member.role === "company_admin";
  return {
    ...person,
    full_name: profile.full_name,
    job_title: profile.job_title,
    kind: owner ? "account_owner" : firm.type === "underwriter" ? "underwriter" : "broker",
    firm_id: firm.id,
    firm_type: firm.type,
    access: withModules(owner ? fullAccessFor(firm.type) : normaliseAccess(member.access, firm.type), firm),
  };
}

/**
 * Modules the platform admin has switched off for an organisation (2026-11-18) are No access for
 * everyone there, its account owner included. Settings is never switched off.
 */
function moduleOff(firm: Firm | undefined, area: AccessArea): boolean {
  return area !== "settings" && firm?.features?.[area] === false;
}

function withModules(access: AccessMap, firm: Firm): AccessMap {
  const masked = { ...access };
  for (const area of Object.keys(masked) as AccessArea[]) if (moduleOff(firm, area)) masked[area] = "none";
  return masked;
}

/** Platform settings (2026-11-18). */
function settings(): PlatformSettings {
  return loadRoot().settings;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** The person with this id, if they may still sign in (active, in an active brokerage). */
function actorById(id: string): Actor | null {
  if (id === PLATFORM_ADMIN.id) return ADMIN_ACTOR;
  const found = everyMember().find(({ member }) => member.id === id);
  if (!found || found.member.status !== "active" || found.firm.status !== "active") return null;
  return actorFor(found.firm, found.member, found.workspace);
}

/** Every email in use on the platform, so no one belongs to two brokerages. */
function emailInUse(email: string): string | null {
  const lower = email.toLowerCase();
  if (lower === PLATFORM_ADMIN.email) return "That's the platform admin's email.";
  const root = loadRoot();
  if (everyMember(root).some(({ member }) => member.email.toLowerCase() === lower)) return "Someone with this email already has an account.";
  const invited = root.firms.some((f) => root.workspaces[f.id]?.team.invites.some((i) => !i.accepted_at && i.email === lower && inviteStatus(i) === "pending"));
  return invited ? "This email already has an invitation waiting." : null;
}

function issueTokens(account: { id: string }) {
  const exp = Date.now() + ACCESS_TOKEN_SECONDS * 1000;
  return {
    access_token: `demo.${toBase64(JSON.stringify({ sub: account.id, exp }))}`,
    token_type: "bearer",
    expires_in: ACCESS_TOKEN_SECONDS,
    refresh_token: `demo-refresh.${toBase64(JSON.stringify({ sub: account.id }))}`,
  };
}

function actorFromToken(token: string | null): Actor {
  if (!token?.startsWith("demo.")) fail(401, "Not signed in.");
  try {
    const { sub, exp } = JSON.parse(fromBase64(token.slice(5))) as { sub: string; exp: number };
    const actor = exp > Date.now() ? actorById(sub) : null;
    if (actor) return actor;
  } catch {
    // Fall through.
  }
  fail(401, "Your session has expired.");
}


function profileOf(actor: Actor): UserProfile {
  return {
    id: actor.id,
    email: actor.email,
    full_name: actor.full_name,
    company_id: actor.firm_id ?? "platform",
    department_id: null,
    team_id: null,
    // The platform admin is `super_admin`. Anyone in an underwriter organisation is `underwriter`
    // (2026-11-18). Anyone in a brokerage is `broker` in the broker's view and `underwriter` in the
    // placement desk's ("View as", 2026-11-17), so the haulage code's role checks work unchanged;
    // whether they own the account comes from `/me/access`.
    roles: [actor.kind === "platform_admin" ? "super_admin" : isDeskActor(actor) ? "underwriter" : "broker"],
    status: "active",
  } as UserProfile;
}

/** Record a sign-in on the person's team row. */
function recordSignIn(actor: Actor): void {
  if (!actor.firm_id) return;
  const member = loadRoot().workspaces[actor.firm_id]?.team.members.find((m) => m.id === actor.id);
  if (!member) return;
  member.last_login_at = nowIso();
  member.login_count += 1;
  saveDb();
}

/**
 * What a person may do (2026-11-17). The platform admin only manages broker accounts; only an
 * account owner manages the team or resets the demo; a broker needs Full for an area to change
 * anything in it, and View for the areas that are only read on their own screens. Lists other
 * screens use as pickers (clients, templates, comparisons…) stay readable, and the screens hide
 * what a broker can't view.
 */
const READ_CHECKED: AccessArea[] = ["cover_adequacy", "presentation_builder", "attack_intelligence", "market_intelligence", "documents", "emails"];
const OPEN_TO_EVERYONE = /^\/(me|me\/.*|auth\/.*|notifications.*|activity|activity\/read|self-hosted-inference\/status)$/;

/** Paths an underwriter organisation uses besides its areas: the desk's broker picker. */
const UNDERWRITER_EXTRA = /^\/(users|brokers|self-hosted-inference\/status)$/;

function authorise(actor: Actor, method: string, path: string): void {
  if (OPEN_TO_EVERYONE.test(path)) return;
  if (path.startsWith("/admin/")) {
    if (actor.kind !== "platform_admin") fail(403, "Only the platform admin can manage accounts.");
    return;
  }
  if (actor.kind === "platform_admin") {
    if (path === "/demo/reset") return;
    fail(403, "The platform admin has no organisation of its own. Sign in as a broker or underwriter to use this.");
  }
  // My Network (2026-11-18): the routes check for the account owner themselves; anyone in a
  // brokerage may ask who a new submission would go to.
  if (path === "/network" || path.startsWith("/network/")) return;
  // Team and Permissions (2026-11-18): everyone in the brokerage can see the list; only the owner changes it.
  if (path === "/team" && method === "GET") return;
  if (path === "/demo/reset" || path.startsWith("/team/")) {
    if (actor.kind !== "account_owner") fail(403, "Only your account owner can do this.");
    return;
  }
  const firmType = actor.firm_type ?? "broker";
  const area = areaForApiPath(path, firmType);
  // An underwriter organisation changes things in the desk's areas only, whoever is asking. Reads
  // stay open, as for brokers, because desk screens use lists such as clients as pickers.
  if (firmType === "underwriter" && method !== "GET" && !UNDERWRITER_EXTRA.test(path)) {
    if (!area || !areasFor("underwriter").some((a) => a.key === area))
      fail(403, "This isn't part of the placement desk.");
  }
  const isRead = method === "GET" || (method === "POST" && path === "/emails/draft");
  if (area && moduleOff(loadRoot().firms.find((f) => f.id === actor.firm_id), area)) {
    // Treated as No access, whoever is asking: lists other screens use as pickers stay readable.
    if (!isRead || READ_CHECKED.includes(area))
      fail(403, `${AREA_LABEL[area]} isn't switched on for your organisation. Contact Cover Compass.`);
    return;
  }
  if (!area || actor.kind === "account_owner") return;
  const level = actor.access[area];
  if (isRead) {
    if (level === "none" && READ_CHECKED.includes(area)) fail(403, `You don't have access to ${AREA_LABEL[area]}. Ask your account owner.`);
    return;
  }
  if (level !== "full")
    fail(403, `You have ${level === "view" ? "view-only" : "no"} access to ${AREA_LABEL[area]}, so you can't change anything there. Ask your account owner for Full access.`);
}

// --- Router --------------------------------------------------------------------------------------

type Handler = (match: string[], request: MockRequest, user: Actor) => unknown;

const routes: { method: string; pattern: RegExp; handler: Handler; public?: boolean }[] = [];
function route(method: string, pattern: string, handler: Handler, isPublic = false) {
  routes.push({ method, pattern: new RegExp(`^${pattern}$`), handler, public: isPublic });
}

const ID = "([^/]+)";

// Auth
route(
  "POST",
  "/auth/login",
  () => {
    throw new Error("handled in handleMockRequest");
  },
  true,
);
route(
  "POST",
  "/auth/refresh",
  (_m, { body }) => {
    const token = (body as { refresh_token?: string })?.refresh_token ?? "";
    try {
      const { sub } = JSON.parse(fromBase64(token.replace("demo-refresh.", ""))) as { sub: string };
      const actor = actorById(sub);
      if (actor) return issueTokens(actor);
    } catch {
      // Fall through.
    }
    fail(401, "Your session has expired.");
  },
  true,
);
route(
  "GET",
  `/auth/invites/${ID}`,
  ([token]): InvitePreview => {
    const match = inviteByToken(decodeURIComponent(token));
    if (!match) fail(404, BAD_LINK);
    const { firm, invite } = match;
    const { email, role, invited_by, expires_at } = invite;
    const needsName = invite.role === "company_admin" && !firm.name;
    return { email, role, invited_by, expires_at, firm_name: firm.name, firm_type: firm.type, needs_organisation_name: needsName, status: inviteStatus(invite) };
  },
  true,
);
route("POST", "/auth/logout-event", () => undefined);
route("GET", "/me", (_m, _r, user) => profileOf(user));
route("GET", "/me/access", (_m, _r, user): MyAccess => ({
  kind: user.kind,
  firm_id: user.firm_id,
  firm_type: user.firm_type,
  firm_name: user.firm_id ? (loadRoot().firms.find((f) => f.id === user.firm_id)?.name ?? null) : null,
  firm_logo: user.firm_id ? (loadRoot().firms.find((f) => f.id === user.firm_id)?.details?.logo ?? null) : null,
  access: user.access,
}));
route("PUT", "/me/view", (_m, { body }, user) => {
  if (user.kind === "platform_admin") fail(403, "The platform admin has no broker or desk view.");
  if (user.firm_type === "underwriter") fail(403, "An underwriter organisation always works on the placement desk.");
  setDemoView((body as { view?: string })?.view === "desk" ? "desk" : "broker");
  return profileOf(user);
});
route("POST", "/me/change-password", () => {
  throw new Error("handled in handleMockRequest");
});

// My profile (2026-11-17)
route("GET", "/me/profile", (_m, _r, user) => {
  if (user.kind !== "platform_admin") {
    const firm = currentFirm();
    return profileFor(loadDb(), user, firm.name, companyDetailsOf(firm.details));
  }
  // The platform admin has no brokerage, so nothing to count.
  const { id, email, full_name, job_title } = PLATFORM_ADMIN;
  return { id, email, first_name: "Platform", last_name: "Admin", full_name, organisation_name: "Cover Compass", company_details: null, job_title, department: null, phone: null, bio: null, specialisms: [], updated_at: null, stats: { clients: 0, comparisons: 0, risk_scores: 0, fact_finders: 0, emails_sent: 0 } };
});
route("PATCH", "/me/profile", (_m, { body }, user) => {
  if (user.kind === "platform_admin") fail(403, "The platform admin's details can't be changed in the demo.");
  const request = (body ?? {}) as BrokerProfileUpdateRequest;
  const db = loadDb();
  const current = storedProfile(db, user);
  const text = (value: string | null | undefined, fallback: string | null) =>
    value === undefined ? fallback : value === null ? null : value.trim() || null;
  const firstName = request.first_name === undefined ? current.first_name : request.first_name.trim();
  const lastName = request.last_name === undefined ? current.last_name : request.last_name.trim();
  if (!firstName) fail(422, "Enter your first name.");
  if (!lastName) fail(422, "Enter your last name.");
  const jobTitle = request.job_title === undefined ? current.job_title : request.job_title.trim();
  if (!jobTitle) fail(422, "Enter your job title.");
  if (request.organisation_name !== undefined) {
    const firm = currentFirm();
    const name = request.organisation_name?.trim() ?? "";
    if (name !== firm.name) {
      if (user.kind !== "account_owner") fail(403, "Only your account owner can rename the organisation.");
      if (!name) fail(422, "Enter your organisation's name.");
      if (organisationNameTaken(name, firm.id)) fail(409, "There's already an organisation with that name on Cover Compass Go.");
      firm.name = name;
    }
  }
  if (request.company_details !== undefined) {
    const firm = currentFirm();
    const current = companyDetailsOf(firm.details);
    const next = normaliseCompanyDetails({ ...current, ...request.company_details });
    if (COMPANY_DETAIL_KEYS.some((k) => next[k] !== current[k])) {
      if (user.kind !== "account_owner") fail(403, "Only your account owner can change the company's details.");
      const problem = companyDetailsProblem(next);
      if (problem) fail(422, problem);
      firm.details = next;
    }
  }
  // The team lists show the same name.
  const member = db.team.members.find((m) => m.id === user.id);
  if (member) Object.assign(member, { first_name: firstName, last_name: lastName });
  db.profiles[user.id] = {
    first_name: firstName,
    last_name: lastName,
    full_name: joinName(firstName, lastName),
    job_title: jobTitle,
    department: text(request.department, current.department),
    phone: text(request.phone, current.phone),
    bio: text(request.bio, current.bio),
    specialisms:
      request.specialisms === undefined
        ? current.specialisms
        : [...new Set(request.specialisms.map((s) => s.trim()).filter(Boolean))],
    updated_at: nowIso(),
  };
  saveDb();
  return profileFor(db, user, currentFirm().name, companyDetailsOf(currentFirm().details));
});

/**
 * Applies changes to an organisation's details (the platform admin, 2026-11-18), with the same
 * tidying and checks as "My profile" (`lib/companyDetails.ts`).
 */
function updateOrganisationDetails(firm: Firm, changes: Partial<CompanyDetails>): void {
  const next = normaliseCompanyDetails({ ...companyDetailsOf(firm.details), ...changes });
  const problem = companyDetailsProblem(next);
  if (problem) fail(422, problem);
  firm.details = next;
}

// Document library (2026-11-17): gathered from every feature, nothing stored of its own.
/** Which access area each kind of library document belongs to. */
const DOCUMENT_AREA: Record<string, AccessArea> = {
  quote_comparison: "quote_comparison",
  fact_finder: "fact_finder",
  template: "settings",
  risk_scoring: "risk_scoring",
  appetite_guide: "insurer_matching",
  attack_intelligence: "attack_intelligence",
  presentation_builder: "presentation_builder",
  cover_adequacy: "cover_adequacy",
};
route("GET", "/documents", (_m, _r, user) => {
  // Only documents from areas this person can see.
  const items = listDocuments(loadDb()).filter((d) => canView(user.access, DOCUMENT_AREA[d.feature] ?? "documents"));
  return { items, total: items.length };
});

// Email Integration (2026-11-17): recorded in the demo, never actually sent.
route("GET", "/emails", () => {
  const items = [...loadDb().emails].sort((a, b) => new Date(b.sent_at).getTime() - new Date(a.sent_at).getTime());
  return { items, total: items.length };
});
route("POST", "/emails/draft", (_m, { body }, user) => {
  const request = body as EmailDraftRequest;
  if (!(request.template in EMAIL_TEMPLATE_LABEL)) fail(422, "Choose a template.");
  const db = loadDb();
  const client = request.client_id ? (db.clients.find((c) => c.id === request.client_id) ?? null) : null;
  const placement = request.placement_id ? (db.placements.find((p) => p.id === request.placement_id) ?? null) : null;
  const profile = storedProfile(db, user);
  return draftEmail(request.template, {
    client,
    placement,
    match: client ? (db.matches[client.id] ?? null) : null,
    brokerName: profile.full_name,
    brokerTitle: profile.job_title,
  });
});
route("POST", "/emails", (_m, { body }, user) => {
  const request = body as EmailCreateRequest;
  const to = request.to?.trim() ?? "";
  if (!to) fail(422, "Enter who the email is to.");
  if (!to.split(/[,;]/).every((a) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a.trim()))) fail(422, "Check the email address.");
  if (!request.subject?.trim()) fail(422, "Add a subject.");
  if (!request.body?.trim()) fail(422, "Write the email.");
  const db = loadDb();
  const client = request.client_id ? (db.clients.find((c) => c.id === request.client_id) ?? null) : null;
  const email = {
    id: uuid(),
    template: (request.template in EMAIL_TEMPLATE_LABEL ? request.template : "blank") as EmailTemplateKey,
    client_id: client?.id ?? null,
    client_name: client?.client_name ?? null,
    placement_id: request.placement_id ?? null,
    to,
    subject: request.subject.trim(),
    body: request.body,
    sent_by: storedProfile(db, user).full_name,
    sent_at: nowIso(),
  };
  db.emails.push(email);
  saveDb();
  return email;
});
route("DELETE", `/emails/${ID}`, ([id]) => {
  const db = loadDb();
  if (!db.emails.some((e) => e.id === id)) fail(404, "Email not found.");
  db.emails = db.emails.filter((e) => e.id !== id);
  saveDb();
  return undefined;
});
route("GET", "/users", (_m, _r, user) => {
  const person = (m: Db["team"]["members"][number]) => ({ id: m.id, email: m.email, full_name: joinName(m.first_name, m.last_name) });
  // An underwriter's broker picker (2026-11-18): every active broker, in every active brokerage.
  if (user.firm_type === "underwriter") {
    const items = everyMember()
      .filter(({ firm, member }) => firm.type === "broker" && firm.status === "active" && member.status === "active" && member.can_sign_in)
      .map(({ firm, member }) => ({ ...person(member), full_name: firm.name ? `${joinName(member.first_name, member.last_name)} (${firm.name})` : joinName(member.first_name, member.last_name) }));
    return { items };
  }
  return { items: loadDb().team.members.filter((m) => m.status === "active" && m.can_sign_in).map(person) };
});

// Things the shared screens ask for that the demo doesn't use
// Activity (2026-11-18): the feed, and the bell's count of new activity by other people.
route("GET", "/activity", (_m, request, user) => {
  const query = new URLSearchParams(request.path.split("?")[1] ?? "");
  return listActivity(user, {
    scope: query.get("scope"),
    organisation: query.get("organisation"),
    area: query.get("area"),
    limit: Number(query.get("limit")) || undefined,
  });
});
route("POST", "/activity/read", (_m, _r, user) => {
  markActivityRead(user);
  return undefined;
});
route("GET", "/brokers", () => ({ items: [], total: 0, page: 1, page_size: 100 }));
route("GET", "/self-hosted-inference/status", () => ({ enabled: true, ready: true, replicas: 1, ready_replicas: 1 }));

// Placement desk: submissions, documents, analyses, VRI reports, the fleet rating engine (deskApi.ts)
registerDeskRoutes(route, fail, ID);
// Fact Finder Checker (2026-11-20): the desk checks a broker's fact finder against a template.
registerFactFinderComparisonRoutes(route, fail, ID);
// Quote comparisons
const COMPARISON_READ_MS = 7_000;

/** Finishes reading a new comparison once its time is up. */
function settlePlacement(index: number) {
  const db = loadDb();
  const placement = db.placements[index];
  if (placement.stage !== "reading") return;
  if (Date.now() - new Date(placement.created_at).getTime() < COMPARISON_READ_MS) return;
  const documents = placement.insurers.reduce((n, i) => n + i.documents.length, 0);
  db.placements[index] = deriveState({
    ...placement,
    stage: "quotes",
    updated_at: nowIso(),
    audit: [...placement.audit, { at: nowIso(), by: "Cover Compass", action: "Quotes read", detail: `${documents} documents` }],
  });
  saveDb();
}

function placementIndex(id: string): number {
  const index = loadDb().placements.findIndex((p) => p.id === id);
  if (index < 0) fail(404, "Comparison not found.");
  settlePlacement(index);
  return index;
}

route("GET", "/placements", () => {
  const db = loadDb();
  db.placements.forEach((_p, i) => settlePlacement(i));
  const items = [...db.placements].sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
  return { items, total: items.length };
});
route("GET", `/placements/${ID}`, ([id]) => loadDb().placements[placementIndex(id)]);
route("POST", "/placements", (_m, { body }, user) => {
  const documents = (body as { documents?: { name: string }[] })?.documents ?? [];
  if (documents.length < 2) fail(422, "Upload the quotes from at least two insurers.");
  const db = loadDb();
  const placement = placementFromDocuments(uuid(), documents.map((d) => d.name), db.checklists, Date.now(), user.full_name);
  db.placements.push(placement);
  saveDb();
  return placement;
});
route("POST", `/placements/${ID}/prompts/${ID}`, ([id, promptId], { body }, user) => {
  const db = loadDb();
  const index = placementIndex(id);
  const placement = db.placements[index];
  const prompt = ERROR_PROMPTS.find((p) => p.id === promptId);
  if (!prompt) fail(404, "Unknown prompt.");
  if (placement.signed_off_at) fail(409, "This comparison has been signed off.");
  const confirmed = (body as { confirmed?: boolean })?.confirmed ?? true;
  const prompts = { ...placement.prompts_confirmed };
  if (confirmed) prompts[promptId] = { by: user.full_name, at: nowIso() };
  else delete prompts[promptId];
  db.placements[index] = {
    ...placement,
    prompts_confirmed: prompts,
    updated_at: nowIso(),
    audit: [...placement.audit, { at: nowIso(), by: user.full_name, action: confirmed ? "Prompt confirmed" : "Prompt unticked", detail: prompt.text }],
  };
  saveDb();
  return db.placements[index];
});
route("POST", `/placements/${ID}/stages/${ID}`, ([id, stage], { body }, user) => {
  const db = loadDb();
  const index = placementIndex(id);
  const placement = db.placements[index];
  if (placement.stage === "reading") fail(409, "Wait for the quotes to be read.");
  if (placement.signed_off_at) fail(409, "This comparison has been signed off.");
  if (!STAGE_ORDER.includes(stage as ComparisonStage)) fail(404, "Unknown stage.");
  const checked = (body as { checked?: boolean })?.checked ?? true;
  if (checked && stage === "quotes" && ERROR_PROMPTS.some((p) => !placement.prompts_confirmed[p.id]))
    fail(409, "Confirm each Error Checker prompt first.");
  const stages = new Set(placement.stages_checked);
  if (checked) stages.add(stage as ComparisonStage);
  else stages.delete(stage as ComparisonStage);
  db.placements[index] = deriveState({
    ...placement,
    stage: "quotes",
    stages_checked: STAGE_ORDER.filter((s) => stages.has(s)),
    updated_at: nowIso(),
    audit: [
      ...placement.audit,
      {
        at: nowIso(),
        by: user.full_name,
        action: `${STAGE_NAME[stage as ComparisonStage]} ${checked ? "checked" : "reopened"}`,
        detail: checked ? stageResult(placement, stage as ComparisonStage) : null,
      },
    ],
  });
  saveDb();
  return db.placements[index];
});
route("POST", `/placements/${ID}/sign-off`, ([id], _r, user) => {
  const db = loadDb();
  const index = placementIndex(id);
  const placement = db.placements[index];
  if (placement.stage !== "complete") fail(409, "Check all three stages before signing off.");
  db.placements[index] = deriveState({
    ...placement,
    signed_off_at: nowIso(),
    signed_off_by: user.full_name,
    updated_at: nowIso(),
    audit: [...placement.audit, { at: nowIso(), by: user.full_name, action: "Signed off", detail: null }],
  });
  saveDb();
  return db.placements[index];
});

// Comparison checklists (Settings)
route("GET", "/comparison-checklists", () => {
  const items = loadDb().checklists;
  return { items, total: items.length };
});
route("POST", "/comparison-checklists", (_m, { body }) => {
  const name = (body as { class_of_business?: string })?.class_of_business?.trim();
  if (!name) fail(422, "Enter the class of business.");
  const db = loadDb();
  if (db.checklists.some((c) => c.class_of_business.toLowerCase() === name.toLowerCase()))
    fail(409, "There's already a checklist for that class of business.");
  const checklist = { id: uuid(), class_of_business: name, areas: [], updated_at: nowIso() };
  db.checklists.push(checklist);
  saveDb();
  return checklist;
});
route("PUT", `/comparison-checklists/${ID}`, ([id], { body }) => {
  const db = loadDb();
  const checklist = db.checklists.find((c) => c.id === id);
  if (!checklist) fail(404, "Checklist not found.");
  const areas = ((body as { areas?: string[] })?.areas ?? []).map((a) => a.trim()).filter(Boolean);
  checklist.areas = [...new Set(areas)];
  checklist.updated_at = nowIso();
  // Open comparisons for this class pick the change up straight away.
  db.placements = db.placements.map((p) =>
    p.class_of_business === checklist.class_of_business && !p.signed_off_at ? applyChecklist(p, checklist) : p,
  );
  saveDb();
  return checklist;
});
route("DELETE", `/comparison-checklists/${ID}`, ([id]) => {
  const db = loadDb();
  if (!db.checklists.some((c) => c.id === id)) fail(404, "Checklist not found.");
  db.checklists = db.checklists.filter((c) => c.id !== id);
  saveDb();
  return undefined;
});

// Clients
route("GET", "/clients", () => {
  const db = loadDb();
  db.clients = db.clients.map((c) => applyRenewalStatus(c));
  saveDb();
  const items = [...db.clients].sort((x, y) => y.updated_at.localeCompare(x.updated_at));
  return { items, total: items.length };
});
route("POST", "/clients/extract", (_m, { body }) => {
  const filename = (body as { filename?: string })?.filename ?? "client document.pdf";
  return { source_document: filename, details: extractFromDocument(filename, Date.now()), coverage_type: "Commercial Combined" };
});
route("POST", "/clients", (_m, { body }) => {
  const request = body as ClientCreateRequest;
  const name = request.client_name?.trim();
  if (!name) fail(422, "Enter the client's name.");
  const reference = request.client_reference?.trim() || null;
  if (reference && loadDb().clients.some((c) => c.client_reference?.toLowerCase() === reference.toLowerCase()))
    fail(409, `Another client already has the reference ${reference}.`);
  const created = nowIso();
  const client: Client = applyRenewalStatus({
    ...blankDetails(name),
    ...request,
    client_name: name,
    client_reference: reference,
    id: uuid(),
    report_title: reportTitle(name),
    status: "draft",
    coverage_type: request.coverage_type ?? null,
    current_insurer: request.current_insurer ?? null,
    created_at: created,
    updated_at: created,
  });
  loadDb().clients.push(client);
  saveDb();
  return client;
});
route("PATCH", `/clients/${ID}`, ([id], { body }) => {
  const db = loadDb();
  const index = db.clients.findIndex((c) => c.id === id);
  if (index < 0) fail(404, "Client not found.");
  const request = body as ClientUpdateRequest;
  const name = request.client_name !== undefined ? request.client_name.trim() : db.clients[index].client_name;
  if (!name) fail(422, "Enter the client's name.");
  const updated: Client = {
    ...db.clients[index],
    ...request,
    client_name: name,
    report_title: reportTitle(name),
    updated_at: nowIso(),
  };
  // A changed status sticks; otherwise a renewal inside 60 days moves it to Renewal Approaching.
  db.clients[index] = request.status ? updated : applyRenewalStatus(updated);
  saveDb();
  return db.clients[index];
});
route("DELETE", `/clients/${ID}`, ([id]) => {
  const db = loadDb();
  if (!db.clients.some((c) => c.id === id)) fail(404, "Client not found.");
  db.clients = db.clients.filter((c) => c.id !== id);
  saveDb();
  return undefined;
});

// Fact finder templates (Settings)
route("GET", "/fact-finder-templates", () => {
  const items = [...loadDb().templates].sort((a, b) => Number(b.is_default) - Number(a.is_default) || b.uploaded_at.localeCompare(a.uploaded_at));
  return { items, total: items.length };
});
route("POST", "/fact-finder-templates", (_m, { body }, user) => {
  const request = body as FactFinderTemplateCreateRequest;
  const name = request.name?.trim();
  if (!name) fail(422, "Give the template a name.");
  if (!/\.(pdf|docx?)$/i.test(request.file_name ?? "")) fail(422, "Upload the template as a PDF or Word document.");
  const db = loadDb();
  const template = templateFromUpload(uuid(), name, request.file_name, user.id, nowIso());
  if (!db.templates.length) template.is_default = true;
  db.templates.push(template);
  saveDb();
  return template;
});
route("PATCH", `/fact-finder-templates/${ID}`, ([id], { body }) => {
  const db = loadDb();
  const template = db.templates.find((t) => t.id === id);
  if (!template) fail(404, "Template not found.");
  const request = body as { name?: string; is_default?: boolean };
  if (request.name !== undefined) {
    if (!request.name.trim()) fail(422, "Give the template a name.");
    template.name = request.name.trim();
  }
  if (request.is_default) for (const t of db.templates) t.is_default = t.id === id;
  saveDb();
  return template;
});
route("DELETE", `/fact-finder-templates/${ID}`, ([id]) => {
  const db = loadDb();
  const template = db.templates.find((t) => t.id === id);
  if (!template) fail(404, "Template not found.");
  db.templates = db.templates.filter((t) => t.id !== id);
  if (template.is_default && db.templates[0]) db.templates[0].is_default = true;
  saveDb();
  return undefined;
});

// Fact finders
const FACT_FINDER_READ_MS = 7_000;

function settleFactFinder(factFinder: FactFinder) {
  if (factFinder.status !== "reading") return;
  if (Date.now() - new Date(factFinder.updated_at).getTime() < FACT_FINDER_READ_MS) return;
  const client = factFinder.client_id ? (loadDb().clients.find((c) => c.id === factFinder.client_id) ?? null) : null;
  const read = readDocuments(factFinder.sections, factFinder.documents, client, factFinder.client_name, nowIso());
  // Answers the broker already typed or checked are kept.
  for (const [id, answer] of Object.entries(factFinder.answers)) {
    if (answer.source === "broker" || answer.confirmed) read[id] = answer;
  }
  factFinder.answers = read;
  factFinder.status = "in_review";
  factFinder.updated_at = nowIso();
  saveDb();
}

function findFactFinder(id: string): FactFinder {
  const factFinder = loadDb().factFinders.find((f) => f.id === id);
  if (!factFinder) fail(404, "Fact finder not found.");
  settleFactFinder(factFinder);
  return factFinder;
}

route("GET", "/fact-finders", () => {
  const db = loadDb();
  db.factFinders.forEach(settleFactFinder);
  const items = [...db.factFinders].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  return { items, total: items.length };
});
route("POST", "/fact-finders", (_m, { body }, user) => {
  const request = body as FactFinderCreateRequest;
  const db = loadDb();
  const template = db.templates.find((t) => t.id === request.template_id);
  if (!template) fail(422, "Choose a fact finder template. Add one in Settings first.");
  const clientName = request.client_name?.trim();
  if (!clientName) fail(422, "Choose or enter the client.");
  if (!request.documents?.length) fail(422, "Upload last year's schedule documents to read.");
  const created = nowIso();
  const factFinder: FactFinder = {
    id: uuid(),
    client_id: request.client_id,
    client_name: clientName,
    template_id: template.id,
    template_name: template.name,
    status: "reading",
    documents: request.documents.map((d) => ({ ...d, pages: d.pages || pagesFor(d.name, d.size_bytes) })),
    sections: template.sections,
    answers: {},
    created_at: created,
    updated_at: created,
    created_by: user.id,
    finalised_at: null,
    finalised_by: null,
  };
  db.factFinders.push(factFinder);
  saveDb();
  return factFinder;
});
route("GET", `/fact-finders/${ID}`, ([id]) => findFactFinder(id));
route("PATCH", `/fact-finders/${ID}/answers/${ID}`, ([id, questionId], { body }) => {
  const factFinder = findFactFinder(id);
  if (factFinder.status === "reading") fail(409, "Wait for the documents to be read.");
  if (factFinder.status === "finalised") fail(409, "Reopen the fact finder to change it.");
  const exists = factFinder.sections.some((s) => s.questions.some((q) => q.id === questionId));
  if (!exists) fail(404, "Question not found.");
  const request = body as FactFinderAnswerUpdateRequest;
  const current: FactFinderAnswer = factFinder.answers[questionId] ?? {
    value: null,
    source: null,
    confidence: null,
    evidence: null,
    confirmed: false,
    updated_at: null,
  };
  const next = { ...current, updated_at: nowIso() };
  if (request.value !== undefined) {
    const value = request.value?.trim() || null;
    if (value !== current.value) {
      next.value = value;
      next.source = value === null ? null : "broker";
      next.confidence = null;
      next.evidence = value === null ? null : current.evidence;
    }
    next.confirmed = value !== null;
  }
  if (request.confirmed !== undefined) next.confirmed = request.confirmed && next.value !== null;
  factFinder.answers[questionId] = next;
  factFinder.updated_at = nowIso();
  saveDb();
  return factFinder;
});
route("POST", `/fact-finders/${ID}/documents`, ([id], { body }) => {
  const factFinder = findFactFinder(id);
  if (factFinder.status === "finalised") fail(409, "Reopen the fact finder to add documents.");
  const documents = (body as { documents: FactFinderDocument[] }).documents ?? [];
  if (!documents.length) fail(422, "Choose the documents to add.");
  factFinder.documents.push(...documents.map((d) => ({ ...d, pages: d.pages || pagesFor(d.name, d.size_bytes) })));
  factFinder.status = "reading";
  factFinder.updated_at = nowIso();
  saveDb();
  return factFinder;
});
route("POST", `/fact-finders/${ID}/finalise`, ([id], _r, user) => {
  const factFinder = findFactFinder(id);
  if (factFinder.status !== "in_review") fail(409, "Only a fact finder being checked can be finalised.");
  factFinder.status = "finalised";
  factFinder.finalised_at = nowIso();
  factFinder.finalised_by = user.full_name;
  factFinder.updated_at = nowIso();
  saveDb();
  return factFinder;
});
route("POST", `/fact-finders/${ID}/reopen`, ([id]) => {
  const factFinder = findFactFinder(id);
  if (factFinder.status !== "finalised") fail(409, "This fact finder isn't finalised.");
  factFinder.status = "in_review";
  factFinder.finalised_at = null;
  factFinder.finalised_by = null;
  factFinder.updated_at = nowIso();
  saveDb();
  return factFinder;
});
route("DELETE", `/fact-finders/${ID}`, ([id]) => {
  const db = loadDb();
  if (!db.factFinders.some((f) => f.id === id)) fail(404, "Fact finder not found.");
  db.factFinders = db.factFinders.filter((f) => f.id !== id);
  saveDb();
  return undefined;
});

// Insurer Matching and appetite guides (2026-11-13)
function settleGuides() {
  const db = loadDb();
  let changed = false;
  for (const guide of db.guides) {
    if (guide.status !== "processing") continue;
    if (Date.now() - new Date(guide.created_at).getTime() < GUIDE_READ_MS) continue;
    guide.data = readGuide(guide.underwriter_name, guide.coverage_category);
    guide.status = "processed";
    guide.updated_at = nowIso();
    changed = true;
  }
  if (changed) saveDb();
}

route("GET", "/appetite-guides", () => {
  settleGuides();
  const items = [...loadDb().guides].sort((a, b) => a.underwriter_name.localeCompare(b.underwriter_name));
  return { items, total: items.length };
});
route("POST", "/appetite-guides", (_m, { body }, user) => {
  const request = (body ?? {}) as Partial<AppetiteGuideCreateRequest>;
  const name = request.underwriter_name?.trim();
  if (!name) fail(422, "Enter the insurer's name.");
  const category = request.coverage_category?.trim() || "Other";
  const type = request.document_type ?? "appetite_guide";
  const at = nowIso();
  const guide = {
    id: uuid(),
    underwriter_name: name,
    document_type: type,
    coverage_category: category,
    filename: request.filename?.trim() || guideFilename(name, type),
    status: "processing" as const,
    data: null,
    uploaded_by: user.full_name,
    created_at: at,
    updated_at: at,
  };
  loadDb().guides.push(guide);
  saveDb();
  return guide;
});
route("DELETE", `/appetite-guides/${ID}`, ([id]) => {
  const db = loadDb();
  if (!db.guides.some((g) => g.id === id)) fail(404, "Appetite guide not found.");
  db.guides = db.guides.filter((g) => g.id !== id);
  saveDb();
  return undefined;
});

function findClient(id: string): Client {
  const client = loadDb().clients.find((c) => c.id === id);
  if (!client) fail(404, "Client not found.");
  return client;
}

route("GET", `/insurer-matches/${ID}`, ([clientId]) => loadDb().matches[findClient(clientId).id] ?? null);
route("POST", `/insurer-matches/${ID}/run`, ([clientId]) => {
  settleGuides();
  const db = loadDb();
  const client = findClient(clientId);
  const processed = db.guides.filter((g) => g.status === "processed");
  if (!processed.length) fail(422, "Add an appetite guide first: matching scores clients against them.");
  const shortlisted = new Set((db.matches[client.id]?.matches ?? []).filter((m) => m.shortlisted).map((m) => m.underwriter_name));
  const result: InsurerMatchResult = {
    client_id: client.id,
    client_name: client.client_name,
    analysed_at: nowIso(),
    guides_analysed: processed.length,
    matches: matchClient(client, processed).map((m) => ({ ...m, shortlisted: shortlisted.has(m.underwriter_name) })),
  };
  db.matches[client.id] = result;
  saveDb();
  return result;
});
route("POST", `/insurer-matches/${ID}/shortlist/${ID}`, ([clientId, guideId], { body }) => {
  const result = loadDb().matches[findClient(clientId).id];
  const match = result?.matches.find((m) => m.guide_id === guideId);
  if (!result || !match) fail(404, "Run the match again: this insurer isn't in the latest results.");
  match.shortlisted = Boolean((body as { shortlisted?: boolean } | null)?.shortlisted);
  saveDb();
  return result;
});

// Cover Adequacy Checker (2026-11-25): brokers only. Separate from the risk scores above.
const COVER_FILE = /\.(pdf|docx?|xlsx?)$/i;
const MAX_COVER_DOCUMENTS = 20;

function requireBrokerage(): void {
  if (currentFirm().type !== "broker") fail(403, "The Cover Adequacy Checker is for brokers.");
}

function findCoverCheck(id: string): CoverCheck {
  requireBrokerage();
  const db = loadDb();
  const index = db.coverChecks.findIndex((c) => c.id === id);
  if (index < 0) fail(404, "Cover check not found.");
  const check = db.coverChecks[index];
  if (check.status === "reading" && Date.now() - new Date(check.reading_started_at).getTime() >= COVER_READ_MS) {
    db.coverChecks[index] = finishReadingPolicies(check, Date.now(), uuid);
    saveDb();
  }
  return db.coverChecks[index];
}

function coverDocuments(input: { name: string; size_bytes: number }[] | undefined, already: number): CoverCheck["documents"] {
  const documents = input ?? [];
  if (already + documents.length > MAX_COVER_DOCUMENTS) fail(422, `Add up to ${MAX_COVER_DOCUMENTS} documents.`);
  return documents.map((d) => {
    const name = d.name?.trim() ?? "";
    if (!COVER_FILE.test(name)) fail(422, `${name || "A document"} must be a PDF, Word or Excel file.`);
    return { id: uuid(), name, size_bytes: Number(d.size_bytes) || 0, read: false };
  });
}

/** The broker's corrected policies, tidied. A corrected value is no longer an example. */
function coverPolicies(check: CoverCheck, input: CoverPolicy[] | undefined): CoverPolicy[] {
  if (!Array.isArray(input)) fail(422, "The policies couldn't be saved.");
  const date = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
  return input.map((p) => ({
    id: p.id || uuid(),
    document_id: check.documents.some((d) => d.id === p.document_id) ? p.document_id : null,
    document_name: check.documents.find((d) => d.id === p.document_id)?.name ?? null,
    cover: p.cover || null,
    insurer: p.insurer?.trim() ?? "",
    limit: typeof p.limit === "number" && Number.isFinite(p.limit) ? p.limit : null,
    extensions: (p.extensions ?? []).map((e) => e.trim()).filter(Boolean),
    start_date: date(p.start_date),
    expiry_date: date(p.expiry_date),
    example: Boolean(p.example),
  }));
}

function inReview(id: string): CoverCheck {
  const check = findCoverCheck(id);
  if (check.status === "reading") fail(409, "Wait for the policies to be read.");
  if (check.status === "scored") fail(409, "Choose Edit policies to change this check.");
  return check;
}

function touchCoverCheck(check: CoverCheck): CoverCheck {
  check.updated_at = nowIso();
  saveDb();
  return check;
}

route("GET", "/cover-checks", () => {
  requireBrokerage();
  const items = loadDb()
    .coverChecks.map((c) => findCoverCheck(c.id))
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  return { items, total: items.length };
});
route("GET", `/cover-checks/${ID}`, ([id]) => findCoverCheck(id));
route("POST", "/cover-checks", (_m, { body }, user) => {
  requireBrokerage();
  const request = (body ?? {}) as Partial<CoverCheckCreateRequest>;
  if (!request.client_id) fail(422, "Choose the client.");
  const client = findClient(request.client_id);
  const documents = coverDocuments(request.documents, 0);
  if (!documents.length) fail(422, "Upload at least one policy or schedule.");
  const at = nowIso();
  const check: CoverCheck = {
    id: uuid(),
    client_id: client.id,
    client_name: client.client_name,
    industry: client.industry,
    status: "reading",
    documents,
    policies: [],
    result: null,
    reading_started_at: at,
    created_by: user.full_name,
    created_at: at,
    updated_at: at,
  };
  loadDb().coverChecks.push(check);
  saveDb();
  return check;
});
route("PUT", `/cover-checks/${ID}/policies`, ([id], { body }) => {
  const check = inReview(id);
  check.policies = coverPolicies(check, (body as { policies?: CoverPolicy[] } | null)?.policies);
  return touchCoverCheck(check);
});
route("POST", `/cover-checks/${ID}/documents`, ([id], { body }) => {
  const check = inReview(id);
  const request = (body ?? {}) as { policies?: CoverPolicy[]; documents?: { name: string; size_bytes: number }[] };
  const documents = coverDocuments(request.documents, check.documents.length);
  if (!documents.length) fail(422, "Choose at least one document.");
  check.policies = coverPolicies(check, request.policies);
  check.documents.push(...documents);
  check.status = "reading";
  check.reading_started_at = nowIso();
  return touchCoverCheck(check);
});
route("POST", `/cover-checks/${ID}/confirm`, ([id], { body }) => {
  const check = inReview(id);
  const policies = coverPolicies(check, (body as { policies?: CoverPolicy[] } | null)?.policies);
  if (!policies.length) fail(422, "Add at least one policy.");
  if (policies.some((p) => policyProblems(p).length)) fail(422, "Finish the policies marked below.");
  check.policies = policies.map((p) => ({ ...p, example: false }));
  check.result = scoreCover(check.policies, check.industry, nowIso().slice(0, 10));
  check.status = "scored";
  return touchCoverCheck(check);
});
route("POST", `/cover-checks/${ID}/reopen`, ([id]) => {
  const check = findCoverCheck(id);
  if (check.status !== "scored") fail(409, "This check is already open.");
  check.status = "review";
  check.result = null;
  return touchCoverCheck(check);
});
route("DELETE", `/cover-checks/${ID}`, ([id]) => {
  requireBrokerage();
  const db = loadDb();
  if (!db.coverChecks.some((c) => c.id === id)) fail(404, "Cover check not found.");
  db.coverChecks = db.coverChecks.filter((c) => c.id !== id);
  saveDb();
  return undefined;
});

// Presentation Builder (2026-11-25)
function findPresentation(id: string, changing = false): Presentation {
  const db = loadDb();
  const index = db.presentations.findIndex((p) => p.id === id);
  if (index < 0) fail(404, "Presentation not found.");
  const p = db.presentations[index];
  if (p.status === "building" && Date.now() - new Date(p.build_started_at).getTime() >= PRESENTATION_BUILD_MS) {
    db.presentations[index] = buildPresentation(p, db.clients.find((c) => c.id === p.client_id) ?? null, nowIso());
    saveDb();
  }
  const current = db.presentations[index];
  if (changing && current.status === "building") fail(409, "Wait for the presentation to be put together.");
  return current;
}

function presentationDocuments(input: PresentationDocumentInput[] | undefined, already: number, by: string): Presentation["documents"] {
  const documents = input ?? [];
  if (already + documents.length > MAX_PRESENTATION_DOCUMENTS) fail(422, `A presentation can hold up to ${MAX_PRESENTATION_DOCUMENTS} documents.`);
  return documents.map((d) => {
    const name = d.name?.trim();
    if (!name || !isAcceptedFile(name) || !PRESENTATION_CATEGORIES.includes(d.category)) fail(422, `${name || "A document"} couldn't be added.`);
    return { id: uuid(), name, size_bytes: Number(d.size_bytes) || 0, category: d.category, added_at: nowIso(), added_by: by };
  });
}

function presentationInformation(r: Partial<PresentationInformation>): PresentationInformation {
  const text = (v: string | null | undefined) => v?.trim() || null;
  const companyNumber = text(r.company_number);
  return {
    website: text(r.website),
    company_number: companyNumber,
    risk_notes: text(r.risk_notes),
    sources: {
      website: Boolean(r.sources?.website),
      companies_house: Boolean(r.sources?.companies_house),
      news: Boolean(r.sources?.news),
      reviews: Boolean(r.sources?.reviews),
    },
  };
}

function touchPresentation(p: Presentation): Presentation {
  p.changed = true;
  p.updated_at = nowIso();
  saveDb();
  return p;
}

const requireInformation = (documents: unknown[], notes: string | null) => {
  if (!documents.length && !notes) fail(422, "Add at least one document, or explain the risk.");
};

route("GET", "/presentations", () => {
  const items = loadDb()
    .presentations.map((p) => findPresentation(p.id))
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  return { items, total: items.length };
});
route("GET", `/presentations/${ID}`, ([id]) => findPresentation(id));
route("POST", "/presentations", (_m, { body }, user) => {
  const request = (body ?? {}) as Partial<PresentationCreateRequest>;
  const client = request.client_id ? findClient(request.client_id) : null;
  const clientName = client?.client_name ?? request.client_name?.trim();
  if (!clientName) fail(422, "Choose or enter the client.");
  const documents = presentationDocuments(request.documents, 0, user.full_name);
  const information = presentationInformation(request);
  requireInformation(documents, information.risk_notes);
  const at = nowIso();
  const p: Presentation = {
    id: uuid(),
    client_id: client?.id ?? null,
    client_name: clientName,
    ...information,
    status: "building",
    documents,
    sections: [],
    gaps: [],
    build_started_at: at,
    built_at: null,
    changed: false,
    created_by: user.full_name,
    created_at: at,
    updated_at: at,
  };
  loadDb().presentations.push(p);
  saveDb();
  return p;
});
route("PATCH", `/presentations/${ID}`, ([id], { body }) => {
  const p = findPresentation(id, true);
  Object.assign(p, presentationInformation((body ?? {}) as Partial<PresentationInformation>));
  return touchPresentation(p);
});
route("POST", `/presentations/${ID}/documents`, ([id], { body }, user) => {
  const p = findPresentation(id, true);
  const input = (body as { documents?: PresentationDocumentInput[] } | null)?.documents;
  p.documents.push(...presentationDocuments(input, p.documents.length, user.full_name));
  return touchPresentation(p);
});
route("PATCH", `/presentations/${ID}/documents/${ID}`, ([id, documentId], { body }) => {
  const p = findPresentation(id, true);
  const document = p.documents.find((d) => d.id === documentId);
  const category = (body as { category?: PresentationDocumentInput["category"] } | null)?.category;
  if (!document) fail(404, "Document not found.");
  if (!category || !PRESENTATION_CATEGORIES.includes(category)) fail(422, "Choose what kind of document this is.");
  document.category = category;
  return touchPresentation(p);
});
route("DELETE", `/presentations/${ID}/documents/${ID}`, ([id, documentId]) => {
  const p = findPresentation(id, true);
  if (!p.documents.some((d) => d.id === documentId)) fail(404, "Document not found.");
  p.documents = p.documents.filter((d) => d.id !== documentId);
  return touchPresentation(p);
});
route("POST", `/presentations/${ID}/build`, ([id]) => {
  const p = findPresentation(id, true);
  requireInformation(p.documents, p.risk_notes);
  p.status = "building";
  p.build_started_at = nowIso();
  saveDb();
  return p;
});
route("PATCH", `/presentations/${ID}/items/${ID}`, ([id, itemId], { body }) => {
  const p = findPresentation(id, true);
  const item = p.sections.flatMap((s) => s.items).find((i) => i.id === itemId);
  if (!item) fail(404, "That line is no longer in the presentation.");
  const request = (body ?? {}) as PresentationItemUpdateRequest;
  if (request.value !== undefined) {
    const value = request.value.trim();
    if (!value) fail(422, "Enter some text, or untick the line to leave it out.");
    if (value !== item.value) {
      Object.assign(item, { value, edited: true, example: false });
      // Kept in step, so putting it together again doesn't bring the old words back.
      if (item.id === "notes") p.risk_notes = value;
    }
  }
  if (request.included !== undefined) item.included = Boolean(request.included);
  p.updated_at = nowIso();
  saveDb();
  return p;
});
route("DELETE", `/presentations/${ID}`, ([id]) => {
  const db = loadDb();
  if (!db.presentations.some((p) => p.id === id)) fail(404, "Presentation not found.");
  db.presentations = db.presentations.filter((p) => p.id !== id);
  saveDb();
  return undefined;
});

// Attack Intelligence (2026-11-13)
function settleAttack(index: number) {
  const db = loadDb();
  const analysis = db.attacks[index];
  if (analysis.status !== "reading") return;
  if (Date.now() - new Date(analysis.created_at).getTime() < ATTACK_READ_MS) return;
  const client = analysis.client_id ? (db.clients.find((c) => c.id === analysis.client_id) ?? null) : null;
  db.attacks[index] = completeAnalysis(analysis, client, db.guides.filter((g) => g.status === "processed"));
  saveDb();
}

function attackIndex(id: string): number {
  const index = loadDb().attacks.findIndex((a) => a.id === id);
  if (index < 0) fail(404, "Analysis not found.");
  settleAttack(index);
  return index;
}

route("GET", "/attack-analyses", () => {
  const db = loadDb();
  db.attacks.forEach((_a, i) => settleAttack(i));
  const items = [...db.attacks].sort((a, b) => b.created_at.localeCompare(a.created_at));
  return { items, total: items.length };
});
route("GET", `/attack-analyses/${ID}`, ([id]) => loadDb().attacks[attackIndex(id)]);
route("POST", "/attack-analyses", (_m, { body }, user) => {
  const request = (body ?? {}) as Partial<AttackAnalysisCreateRequest>;
  const db = loadDb();
  const client = request.client_id ? findClient(request.client_id) : null;
  const clientName = client?.client_name ?? request.client_name?.trim();
  if (!clientName) fail(422, "Choose or enter the client.");
  const documentName = request.document_name?.trim();
  if (!documentName) fail(422, "Upload the incumbent's quote or policy.");
  if (!/\.(pdf|docx?)$/i.test(documentName)) fail(422, "Upload the document as a PDF or Word file.");
  const at = nowIso();
  const analysis: AttackAnalysis = {
    id: uuid(),
    client_id: client?.id ?? null,
    client_name: clientName,
    incumbent_insurer: incumbentFrom(documentName, client),
    document_name: documentName,
    status: "reading",
    opportunity_score: null,
    attack_points: [],
    key_weaknesses: [],
    competitive_advantages: [],
    market_benchmarks: [],
    recommended_carriers: [],
    client_summary: null,
    attack_strategy: null,
    created_by: user.full_name,
    created_at: at,
    updated_at: at,
  };
  db.attacks.push(analysis);
  saveDb();
  return analysis;
});
route("PATCH", `/attack-analyses/${ID}/points/${ID}`, ([id, pointId], { body }) => {
  const analysis = loadDb().attacks[attackIndex(id)];
  const point = analysis.attack_points.find((p) => p.id === pointId);
  if (!point) fail(404, "Attack point not found.");
  const text = (body as { broker_talking_point?: string } | null)?.broker_talking_point?.trim();
  if (!text) fail(422, "Enter the talking point.");
  point.broker_talking_point = text;
  analysis.updated_at = nowIso();
  saveDb();
  return analysis;
});
route("DELETE", `/attack-analyses/${ID}`, ([id]) => {
  const db = loadDb();
  attackIndex(id);
  db.attacks = db.attacks.filter((a) => a.id !== id);
  saveDb();
  return undefined;
});

// Market Intelligence (2026-11-13)
route("GET", "/market-intelligence", () => marketIntelligence());
// Market insight (2026-11-25): brokers only, since it's drawn from every brokerage's quotes. Only
// totals are returned; a placement is named only to its own brokerage, if the person can see it.
function insightRequest(path: string) {
  if (currentFirm().type !== "broker") fail(403, "Market insight is for brokers.");
  const months = Number(new URLSearchParams(path.split("?")[1] ?? "").get("months"));
  const root = loadRoot();
  const placements = root.firms
    .filter((f) => f.type === "broker")
    .flatMap((f) => root.workspaces[f.id]?.placements ?? [])
    .filter((p) => p.stage !== "reading");
  return { months: [3, 6, 12].includes(months) ? months : 12, placements };
}
route("GET", "/market-insights", (_m, request) => {
  const { months, placements } = insightRequest(request.path);
  return { items: marketInsights(months, placements, Date.now()) };
});
route("GET", `/market-insights/${ID}`, ([key], request, user) => {
  const { months, placements } = insightRequest(request.path);
  const own = canView(user.access, "quote_comparison") ? loadDb().placements.filter((p) => p.stage !== "reading") : [];
  return marketInsight(key, months, placements, own, Date.now()) ?? fail(404, "Market not found.");
});

// Team management (2026-11-13; per brokerage, with access per area, since 2026-11-17)
function publicInvite({ accepted_at, ...invite }: DbTeamInvite): TeamInvite {
  return { ...invite, status: inviteStatus({ ...invite, accepted_at }) };
}

function teamOverview(viewer?: Actor): TeamOverview {
  const { team } = loadDb();
  // Invite links let someone join the brokerage, so only the account owner sees them.
  const isOwner = !viewer || viewer.kind === "account_owner";
  return {
    organisation_name: currentFirm().name,
    organisation_type: currentFirm().type,
    // Access saved before an area existed is completed here (missing areas are No access).
    members: team.members.map((m) => ({
      ...m,
      access: m.role === "company_admin" ? fullAccessFor(currentFirm().type) : normaliseAccess(m.access, currentFirm().type),
    })),
    invites: isOwner
      ? team.invites
          .filter((i) => !i.accepted_at)
          .map((i) => ({ ...i, access: normaliseAccess(i.access, currentFirm().type) }))
          .map(publicInvite)
          .sort((a, b) => b.created_at.localeCompare(a.created_at))
      : [],
  };
}

/** The brokerage the current request is for (`loadDb()` has already checked there is one). */
let requestFirmId: string | null = null;
function currentFirm(): Firm {
  const firm = loadRoot().firms.find((f) => f.id === requestFirmId);
  if (!firm) fail(403, "No brokerage for this request.");
  return firm;
}

function findInvite(id: string) {
  const invite = loadDb().team.invites.find((i) => i.id === id && !i.accepted_at);
  if (!invite) fail(404, "Invitation not found.");
  return invite;
}

function newInvite(request: { email: string; role: TeamRole; access: AccessMap }, invitedBy: string): DbTeamInvite {
  const now = Date.now();
  return {
    id: uuid(),
    ...request,
    invite_token: inviteToken(),
    invited_by: invitedBy,
    created_at: new Date(now).toISOString(),
    expires_at: new Date(now + settings().invite_days * DAY_MS).toISOString(),
    accepted_at: null,
  };
}

function refreshInvite(invite: DbTeamInvite): void {
  const now = Date.now();
  invite.invite_token = inviteToken();
  invite.created_at = new Date(now).toISOString();
  invite.expires_at = new Date(now + settings().invite_days * DAY_MS).toISOString();
}

route("GET", "/team", (_m, _r, user) => teamOverview(user));
route("POST", "/team/invites", (_m, { body }, user) => {
  const request = (body ?? {}) as Partial<TeamInviteRequest>;
  const email = request.email?.trim().toLowerCase() ?? "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(422, "Enter a valid email address.");
  const firmType = currentFirm().type;
  const role: TeamRole = request.role === "company_admin" ? "company_admin" : memberRole(firmType);
  const { team } = loadDb();
  if (team.members.some((m) => m.email.toLowerCase() === email)) fail(409, "This person is already in your team.");
  const existing = team.invites.find((i) => !i.accepted_at && i.email === email);
  if (existing && inviteStatus(existing) === "pending") fail(409, "An invitation has already been sent to this email. Resend it from Invitations.");
  if (existing) team.invites = team.invites.filter((i) => i !== existing);
  const taken = emailInUse(email);
  if (taken) fail(409, taken);
  checkUserLimit(currentFirm(), loadDb(), "Your organisation's plan");
  const access = role === "company_admin" ? fullAccessFor(firmType) : normaliseAccess(request.access ?? fullAccessFor(firmType), firmType);
  team.invites.push(newInvite({ email, role, access }, user.full_name));
  saveDb();
  return teamOverview();
});
route("POST", `/team/invites/${ID}/resend`, ([id]) => {
  refreshInvite(findInvite(id));
  saveDb();
  return teamOverview();
});
route("DELETE", `/team/invites/${ID}`, ([id]) => {
  findInvite(id);
  const { team } = loadDb();
  team.invites = team.invites.filter((i) => i.id !== id);
  saveDb();
  return teamOverview();
});
route("PATCH", `/team/members/${ID}`, ([id], { body }, user) => {
  const request = (body ?? {}) as TeamMemberUpdateRequest;
  const { team } = loadDb();
  const member = team.members.find((m) => m.id === id);
  if (!member) fail(404, "Team member not found.");
  const isSelf = member.id === user.id;
  if (isSelf && request.status === "inactive") fail(409, "You can't deactivate your own account.");
  if (isSelf && request.role && request.role !== member.role) fail(409, "You can't change your own role. Ask another account owner.");
  const firmType = currentFirm().type;
  if (request.role && request.role !== "company_admin" && request.role !== memberRole(firmType))
    fail(422, firmType === "underwriter" ? "Choose Account owner or Underwriter." : "Choose Account owner or Broker.");
  const losingOwner =
    member.role === "company_admin" &&
    ((request.role && request.role !== "company_admin") || request.status === "inactive");
  if (losingOwner && !team.members.some((m) => m.id !== id && m.role === "company_admin" && m.status === "active"))
    fail(409, "Your organisation needs at least one active account owner.");
  if (request.first_name !== undefined) {
    if (!request.first_name.trim()) fail(422, "Enter their first name.");
    member.first_name = request.first_name.trim();
  }
  if (request.last_name !== undefined) member.last_name = request.last_name.trim();
  if (request.job_title !== undefined) member.job_title = request.job_title?.trim() || null;
  if (request.role) member.role = request.role;
  if (request.status) member.status = request.status;
  // An account owner always has full access; a broker keeps theirs unless new access is sent.
  if (member.role === "company_admin") member.access = fullAccessFor(firmType);
  else if (request.access) member.access = normaliseAccess(request.access, firmType);
  saveDb();
  return teamOverview();
});
// My Network (2026-11-18): a brokerage's panel of insurers. The broker's account owner connects
// insurers; an insurer on Cover Compass accepts or declines, one that isn't is invited to sign up.
function requireOwner(user: Actor): void {
  if (user.kind !== "account_owner") fail(403, "Only your account owner can manage your network.");
}

function firmById(id: string): Firm | null {
  return loadRoot().firms.find((f) => f.id === id) ?? null;
}

/** The pending account-owner invitation of an insurer that hasn't joined yet. */
function ownerInviteOf(firmId: string): DbTeamInvite | null {
  return loadRoot().workspaces[firmId]?.team.invites.find((i) => !i.accepted_at && i.role === "company_admin") ?? null;
}

function connectionView(c: DbConnection, side: FirmType): NetworkConnection {
  const otherId = side === "broker" ? c.insurer_firm_id : c.broker_firm_id;
  const other = firmById(otherId);
  const invite = side === "broker" && c.status === "invited" ? ownerInviteOf(c.insurer_firm_id) : null;
  return {
    id: c.id,
    status: c.status,
    organisation_id: otherId,
    organisation_name: other?.name || c.insurer_label || c.contact_email,
    logo: other?.details?.logo ?? null,
    details: other?.name ? companyDetailsOf(other.details) : null,
    contact_email: c.contact_email,
    requested_by: c.requested_by,
    requested_at: c.requested_at,
    responded_at: c.responded_at,
    invite_token: invite?.invite_token ?? null,
    invite_expires_at: invite?.expires_at ?? null,
  };
}

function networkOverview(user: Actor): NetworkOverview {
  const firm = currentFirm();
  const side: FirmType = firm.type;
  const mine = networkOf(loadRoot()).filter((c) =>
    side === "broker" ? c.broker_firm_id === firm.id : c.insurer_firm_id === firm.id && c.status !== "invited",
  );
  void user;
  return {
    side,
    organisation_name: firm.name,
    connections: mine.map((c) => connectionView(c, side)).sort((a, b) => b.requested_at.localeCompare(a.requested_at)),
  };
}

function findConnection(id: string): DbConnection {
  const c = networkOf(loadRoot()).find((x) => x.id === id);
  if (!c) fail(404, "Connection not found.");
  return c;
}

route("GET", "/network", (_m, _r, user) => {
  requireOwner(user);
  return networkOverview(user);
});
route("GET", "/network/recipients", (): NetworkRecipients => {
  const root = loadRoot();
  const connected = connectedInsurers(root, currentFirm().id);
  return {
    connected: connected.map((id) => ({ id, name: firmById(id)?.name || "An insurer" })),
    everyone: everyInsurer(root).length,
    insurers: everyInsurer(root)
      .map((id) => {
        const firm = firmById(id);
        const details = firm?.details;
        return {
          id,
          name: firm?.name || "An insurer",
          connected: connected.includes(id),
          location: [details?.town, details?.county].filter(Boolean).join(", ") || null,
          logo: details?.logo ?? null,
        };
      })
      // Your network first, then A to Z.
      .sort((a, b) => Number(b.connected) - Number(a.connected) || a.name.localeCompare(b.name)),
  };
});
route("POST", "/network", (_m, { body }, user) => {
  requireOwner(user);
  const broker = currentFirm();
  if (broker.type !== "broker") fail(403, "Only a brokerage connects insurers. Accept brokers' requests here instead.");
  const request = (body ?? {}) as Partial<NetworkConnectRequest>;
  const email = request.email?.trim().toLowerCase() ?? "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(422, "Enter the insurer's email address.");
  if (email === PLATFORM_ADMIN.email) fail(422, "That's Cover Compass's own email, not an insurer's.");
  const root = loadRoot();
  const network = networkOf(root);
  // Someone already on Cover Compass: they must be at an insurer.
  const member = everyMember(root).find(({ member: m }) => m.email.toLowerCase() === email);
  // Or an insurer invited to sign up (by Cover Compass or another broker) who hasn't yet.
  const invitedFirm = root.firms.find(
    (f) => f.type === "underwriter" && root.workspaces[f.id]?.team.invites.some((i) => !i.accepted_at && i.role === "company_admin" && i.email === email),
  );
  if (member && member.firm.type !== "underwriter")
    fail(409, "That email belongs to a brokerage on Cover Compass, not an insurer.");
  if (!member && !invitedFirm) {
    const taken = emailInUse(email);
    if (taken) fail(409, taken);
  }
  const now = nowIso();
  let insurerId: string;
  let status: NetworkStatus;
  if (member) {
    insurerId = member.firm.id;
    status = "pending";
  } else if (invitedFirm) {
    insurerId = invitedFirm.id;
    status = "invited";
  } else {
    // Not on Cover Compass: a new insurer organisation, named by its owner when they sign up.
    const firm: Firm = {
      id: uuid(),
      type: "underwriter",
      name: "",
      status: "active",
      created_at: now,
      plan: planFrom(undefined, settings().default_plan),
      features: {},
    };
    const workspace = newWorkspace(Date.now());
    workspace.team.invites.push(newInvite({ email, role: "company_admin", access: fullAccessFor("underwriter") }, user.full_name));
    root.firms.push(firm);
    root.workspaces[firm.id] = workspace;
    insurerId = firm.id;
    status = "invited";
  }
  const existing = network.find((c) => c.broker_firm_id === broker.id && c.insurer_firm_id === insurerId);
  if (existing && existing.status !== "declined") {
    fail(409, existing.status === "connected" ? "You're already connected to this insurer." : "You've already asked this insurer to connect.");
  }
  const label = request.insurer_name?.trim() || null;
  const connection: DbConnection = existing ?? {
    id: uuid(),
    broker_firm_id: broker.id,
    insurer_firm_id: insurerId,
    contact_email: email,
    insurer_label: label,
    status,
    requested_by: user.full_name,
    requested_at: now,
    responded_at: null,
  };
  if (existing) Object.assign(existing, { status, contact_email: email, insurer_label: label ?? existing.insurer_label, requested_by: user.full_name, requested_at: now, responded_at: null });
  else network.push(connection);
  saveDb();
  return connectionView(connection, "broker");
});
route("POST", `/network/${ID}/resend`, ([id], _r, user) => {
  requireOwner(user);
  const c = findConnection(id);
  if (c.broker_firm_id !== currentFirm().id) fail(404, "Connection not found.");
  const invite = c.status === "invited" ? ownerInviteOf(c.insurer_firm_id) : null;
  if (!invite) fail(409, "This insurer has already joined Cover Compass.");
  refreshInvite(invite);
  saveDb();
  return connectionView(c, "broker");
});
function answer(id: string, user: Actor, accept: boolean) {
  requireOwner(user);
  const c = findConnection(id);
  if (c.insurer_firm_id !== currentFirm().id || c.status === "invited") fail(404, "Connection not found.");
  if (c.status !== "pending") fail(409, "This request has already been answered.");
  c.status = accept ? "connected" : "declined";
  c.responded_at = nowIso();
  saveDb();
  return connectionView(c, "underwriter");
}
route("POST", `/network/${ID}/accept`, ([id], _r, user) => answer(id, user, true));
route("POST", `/network/${ID}/decline`, ([id], _r, user) => answer(id, user, false));
route("DELETE", `/network/${ID}`, ([id], _r, user) => {
  requireOwner(user);
  const c = findConnection(id);
  const firmId = currentFirm().id;
  if (c.broker_firm_id !== firmId && c.insurer_firm_id !== firmId) fail(404, "Connection not found.");
  const root = loadRoot();
  root.network = networkOf(root).filter((x) => x.id !== id);
  // A sign-up invitation nobody has used is withdrawn with it, unless another broker is waiting too.
  if (c.status === "invited" && !root.network.some((x) => x.insurer_firm_id === c.insurer_firm_id)) {
    const ws = root.workspaces[c.insurer_firm_id];
    if (ws && !ws.team.members.length) {
      root.firms = root.firms.filter((f) => f.id !== c.insurer_firm_id);
      delete root.workspaces[c.insurer_firm_id];
    }
  }
  saveDb();
  return undefined;
});

// Template scoring (Settings → a template → Scoring, 2026-11-12)
function validScoring(scoring: QuestionScoring): QuestionScoring {
  const points = (n: unknown) => {
    const v = Number(n);
    if (!Number.isFinite(v) || v < 0) fail(422, "Points must be 0 or more.");
    return Math.round(v);
  };
  const bound = (n: unknown) => (n === null || n === undefined || n === "" ? null : Number(n));
  return {
    expected: String(scoring.expected ?? "").trim(),
    options: (scoring.options ?? [])
      .filter((o) => String(o.answer ?? "").trim())
      .map((o) => ({ answer: String(o.answer).trim(), points: points(o.points) })),
    ranges: (scoring.ranges ?? []).map((r) => {
      const range = { min: bound(r.min), max: bound(r.max), points: points(r.points) };
      if ((range.min !== null && !Number.isFinite(range.min)) || (range.max !== null && !Number.isFinite(range.max)))
        fail(422, "Enter the ranges as numbers.");
      if (range.min !== null && range.max !== null && range.min >= range.max)
        fail(422, "Each range must start below where it ends.");
      return range;
    }),
    other_points: points(scoring.other_points),
    unanswered_points: points(scoring.unanswered_points),
  };
}

route("PUT", `/fact-finder-templates/${ID}/scoring`, ([id], { body }) => {
  const db = loadDb();
  const template = db.templates.find((t) => t.id === id);
  if (!template) fail(404, "Template not found.");
  const request = body as TemplateScoringUpdateRequest;
  const bands: ScoreBand[] = (request.score_bands ?? []).map((b, i, all) => {
    const label = String(b.label ?? "").trim();
    if (!label) fail(422, "Give each band a name.");
    const max = i === all.length - 1 ? null : Number(b.max);
    if (max !== null && (!Number.isFinite(max) || max < 0)) fail(422, "Enter each band's highest score.");
    return { key: b.key || `band-${i + 1}`, label, max, tone: b.tone, action: String(b.action ?? "").trim() };
  });
  if (!bands.length) fail(422, "Add at least one band.");
  for (let i = 1; i < bands.length - 1; i += 1)
    if ((bands[i].max as number) <= (bands[i - 1].max as number)) fail(422, "Each band must go higher than the one before.");
  template.score_bands = bands;
  template.sections = template.sections.map((section) => ({
    ...section,
    questions: section.questions.map((q) => {
      if (!(q.id in (request.scoring ?? {}))) return q;
      const scoring = request.scoring[q.id];
      return { ...q, scoring: scoring ? validScoring(scoring) : null };
    }),
  }));
  saveDb();
  return template;
});

// Risk scores (2026-11-12): a client's completed fact finder scored against a template
function settleRiskScore(record: RiskScoreRecord) {
  if (record.status !== "reading") return;
  if (Date.now() - new Date(record.created_at).getTime() < RISK_READ_MS) return;
  const client = loadDb().clients.find((c) => c.id === record.client_id) ?? null;
  finishReading(record, client, nowIso());
  saveDb();
}

function findRiskScore(id: string): RiskScoreRecord {
  const record = loadDb().riskScores.find((r) => r.id === id);
  if (!record) fail(404, "Risk score not found.");
  settleRiskScore(record);
  return record;
}

/**
 * A placement desk submission's Risk Scoring step (2026-11-17): the submission's own uploaded
 * documents are read as the completed fact finder and scored against one of the broker's templates.
 */
function riskScoreForSubmission(request: RiskScoreCreateRequest, user: Actor): RiskScoreRecord {
  const db = loadDb();
  const desk = loadDesk();
  if (!isDeskActor(user)) fail(403, "Only the placement desk scores submissions.");
  const submission = desk.submissions.find((s) => s.id === request.submission_id && !s.archived_at);
  // A broker in the desk view scores only their own brokerage's submissions.
  if (submission && user.firm_type !== "underwriter" && submission.company_id !== user.firm_id) fail(404, "Submission not found.");
  if (!submission) fail(404, "Submission not found.");
  const template = db.templates.find((t) => t.id === request.template_id);
  if (!template) fail(422, "Choose the fact finder template to score against. Add one in Settings first.");
  const existing = db.riskScores.find((r) => r.submission_id === submission.id);
  if (existing) fail(409, "This submission already has a risk score. Rescore or reopen it instead.");
  const documents = desk.documents
    .filter((d) => d.submission_id === submission.id)
    .map((d) => ({ name: d.filename, size_bytes: d.size_bytes, pages: pagesFor(d.filename, d.size_bytes) }));
  if (!documents.length) fail(422, "Upload the submission's documents first.");
  const name = submission.insured_company_name ?? "Unnamed client";
  const client = db.clients.find((c) => c.client_name.toLowerCase() === name.toLowerCase()) ?? null;
  const record = newRiskScore({
    id: uuid(),
    client,
    clientName: name,
    submissionId: submission.id,
    template,
    factFinder: null,
    documents,
    createdBy: user.id,
    now: nowIso(),
    reading: true,
  });
  db.riskScores.push(record);
  desk.events.push({ id: uuid(), submission_id: submission.id, at: nowIso(), label: `Risk scoring started against ${template.name}`, actor_id: user.id, action: "risk_score", resource_type: "risk_assessment" });
  saveDb();
  return record;
}

route("GET", "/risk-scores", (_m, _r, user) => {
  const db = loadDb();
  db.riskScores.forEach(settleRiskScore);
  // A placement desk submission's risk score is the desk's own: brokers don't see it.
  const items = [...db.riskScores]
    .filter((r) => isDeskActor(user) || !r.submission_id)
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  return { items, total: items.length };
});
route("POST", "/risk-scores", (_m, { body }, user) => {
  const request = body as RiskScoreCreateRequest;
  const db = loadDb();
  if (request.submission_id) return riskScoreForSubmission(request, user);
  const client = db.clients.find((c) => c.id === request.client_id);
  if (!client) fail(422, "Choose the client to score.");
  const template = db.templates.find((t) => t.id === request.template_id);
  if (!template) fail(422, "Choose the fact finder template to score against. Add one in Settings first.");
  const factFinder = request.fact_finder_id ? db.factFinders.find((f) => f.id === request.fact_finder_id) : null;
  if (request.fact_finder_id && !factFinder) fail(422, "That fact finder no longer exists.");
  if (factFinder?.status === "reading") fail(409, "Wait for that fact finder to finish being read.");
  if (!factFinder && !request.documents?.length) fail(422, "Upload the client's completed fact finder.");
  const record = newRiskScore({
    id: uuid(),
    client,
    template,
    factFinder: factFinder ?? null,
    documents: (request.documents ?? []).map((d) => ({ ...d, pages: d.pages || pagesFor(d.name, d.size_bytes) })),
    createdBy: user.id,
    now: nowIso(),
    reading: !factFinder,
  });
  db.riskScores.push(record);
  saveDb();
  return record;
});
route("GET", `/risk-scores/${ID}`, ([id]) => findRiskScore(id));
route("PATCH", `/risk-scores/${ID}/answers/${ID}`, ([id, questionId], { body }) => {
  const record = findRiskScore(id);
  if (record.status === "reading") fail(409, "Wait for the fact finder to be read.");
  if (record.status === "approved") fail(409, "Reopen the risk score to change it.");
  if (!record.sections.some((s) => s.questions.some((q) => q.id === questionId))) fail(404, "Question not found.");
  const value = (body as { value?: string | null })?.value?.trim() || null;
  const current = record.answers[questionId];
  record.answers[questionId] = {
    value,
    source: value === null ? null : "broker",
    evidence: value === null ? null : (current?.evidence ?? null),
    updated_at: nowIso(),
  };
  record.updated_at = nowIso();
  rescore(record);
  saveDb();
  return record;
});
route("POST", `/risk-scores/${ID}/rescore`, ([id]) => {
  const record = findRiskScore(id);
  if (record.status === "approved") fail(409, "Reopen the risk score to rescore it.");
  if (record.status === "reading") fail(409, "Wait for the fact finder to be read.");
  const template = loadDb().templates.find((t) => t.id === record.template_id);
  if (!template) fail(409, "The template this was scored against has been deleted.");
  record.sections = template.sections;
  record.score_bands = template.score_bands ?? record.score_bands;
  record.template_name = template.name;
  record.updated_at = nowIso();
  rescore(record);
  saveDb();
  return record;
});
route("POST", `/risk-scores/${ID}/approve`, ([id], _r, user) => {
  const record = findRiskScore(id);
  if (record.status !== "scored") fail(409, "Only a scored risk can be approved.");
  record.status = "approved";
  record.approved_at = nowIso();
  record.approved_by = user.full_name;
  record.updated_at = nowIso();
  saveDb();
  return record;
});
route("POST", `/risk-scores/${ID}/reopen`, ([id]) => {
  const record = findRiskScore(id);
  if (record.status !== "approved") fail(409, "This risk score is not approved.");
  record.status = "scored";
  record.approved_at = null;
  record.approved_by = null;
  record.updated_at = nowIso();
  saveDb();
  return record;
});
route("DELETE", `/risk-scores/${ID}`, ([id]) => {
  const db = loadDb();
  if (!db.riskScores.some((r) => r.id === id)) fail(404, "Risk score not found.");
  db.riskScores = db.riskScores.filter((r) => r.id !== id);
  saveDb();
  return undefined;
});

// Platform admin: broker accounts (2026-11-17) and underwriter accounts (2026-11-18). Each is an
// organisation with its own data; the admin creates it with its account owner's invitation, and can
// switch it off or back on.
function brokerAccount(firm: Firm): BrokerAccount {
  const workspace = loadRoot().workspaces[firm.id] ?? newWorkspace(Date.now());
  const owners = workspace.team.members
    .filter((m) => m.role === "company_admin")
    .map((m) => ({ id: m.id, name: [m.first_name, m.last_name].filter(Boolean).join(" "), email: m.email, last_login_at: m.last_login_at }));
  const ownerInvite = workspace.team.invites.find((i) => !i.accepted_at && i.role === "company_admin") ?? null;
  const underwriter = firm.type === "underwriter";
  return {
    id: firm.id,
    type: firm.type,
    name: firm.name,
    logo: firm.details?.logo ?? null,
    status: firm.status,
    created_at: firm.created_at,
    owners,
    owner_invite: ownerInvite ? publicInvite(ownerInvite) : null,
    members: workspace.team.members.length,
    clients: underwriter ? 0 : workspace.clients.length,
    comparisons: underwriter ? 0 : workspace.placements.length,
    risk_scores: underwriter ? workspace.riskScores.filter((r) => r.submission_id).length : 0,
    plan: firm.plan ?? defaultSettings().default_plan,
    pending_invites: pendingInvites(workspace).length,
  };
}

function pendingInvites(workspace: Db) {
  return workspace.team.invites.filter((i) => inviteStatus(i) === "pending");
}

/** Refuses another invitation once the organisation's user limit (members plus waiting invitations) is reached. */
function checkUserLimit(firm: Firm, workspace: Db, whose: string): void {
  const limit = firm.plan?.max_users ?? null;
  if (limit === null) return;
  const used = workspace.team.members.length + pendingInvites(workspace).length;
  if (used >= limit)
    fail(409, `${whose} allows ${limit} ${limit === 1 ? "person" : "people"}, and ${used} ${used === 1 ? "is" : "are"} already in or invited. Withdraw an invitation, or raise the user limit.`);
}

function organisationNameTaken(name: string, exceptFirmId: string): boolean {
  return loadRoot().firms.some((f) => f.id !== exceptFirmId && f.name.toLowerCase() === name.toLowerCase());
}

const TIERS: PlanTier[] = ["basic", "professional", "enterprise"];

/** A checked plan from what was sent, falling back to `base` for anything missing. */
function planFrom(input: Partial<OrganisationPlan> | null | undefined, base: OrganisationPlan): OrganisationPlan {
  const tier = input?.tier ?? base.tier;
  if (!TIERS.includes(tier)) fail(422, "Choose Basic, Professional or Enterprise.");
  const raw = input && "max_users" in input ? input.max_users : base.max_users;
  if (raw === null || raw === undefined) return { tier, max_users: null };
  const max = Number(raw);
  if (!Number.isInteger(max) || max < 1 || max > 500) fail(422, "The user limit must be a whole number from 1 to 500, or no limit.");
  return { tier, max_users: max };
}

function workspaceOf(firm: Firm): Db {
  const workspace = loadRoot().workspaces[firm.id];
  if (!workspace) fail(404, "Account not found.");
  return workspace;
}

/** One organisation in full, for the platform admin's details page. */
function accountDetail(firm: Firm): AdminAccountDetail {
  const workspace = workspaceOf(firm);
  const features = Object.fromEntries(
    areasFor(firm.type).map((a) => [a.key, !moduleOff(firm, a.key)]),
  ) as AdminAccountDetail["features"];
  return {
    ...brokerAccount(firm),
    details: companyDetailsOf(firm.details),
    features,
    people: workspace.team.members.map((m) => {
      const owner = m.role === "company_admin";
      return {
        id: m.id,
        name: personName(workspace, m.id) ?? joinName(m.first_name, m.last_name),
        email: m.email,
        job_title: m.job_title,
        role: m.role,
        status: m.status,
        access_summary: owner ? "Full access" : accessSummary(normaliseAccess(m.access, firm.type), firm.type),
        last_login_at: m.last_login_at,
        login_count: m.login_count,
        joined_at: m.joined_at,
      };
    }),
    invites: workspace.team.invites
      .filter((i) => !i.accepted_at)
      .map(publicInvite)
      .sort((a, b) => b.created_at.localeCompare(a.created_at)),
  };
}

/** A premium written as text ("£12,450.00", "12450") as a number, or null. */
function premiumValue(text: string | null): number | null {
  if (!text) return null;
  const value = Number(text.replace(/[^0-9.]/g, ""));
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** Everything the Overview counts, across every organisation and the shared placement desk. */
function platformAnalytics(): AdminAnalytics {
  const root = loadRoot();
  const now = Date.now();
  const today = new Date(now).toISOString().slice(0, 10);
  const byTier: Record<PlanTier, number> = { basic: 0, professional: 0, enterprise: 0 };
  const insurers = new Map<string, number>();
  const classes = new Map<string, { comparisons: number; premiums: number[] }>();
  const daily = new Map<string, number>();
  for (let i = 13; i >= 0; i--) daily.set(new Date(now - i * DAY_MS).toISOString().slice(0, 10), 0);
  const work = { documents: 0, documents_today: 0, clients: 0, comparisons: 0, risk_scores: 0, fact_finders: 0, submissions: 0, vri_published: 0 };
  const people = { total: 0, active_7_days: 0, pending_invites: 0 };
  const top: AdminAnalytics["top_organisations"] = [];
  const premiums: number[] = [];
  let quotes = 0;
  let completed = 0;
  const countDocument = (at: string) => {
    const day = at.slice(0, 10);
    work.documents += 1;
    if (day === today) work.documents_today += 1;
    if (daily.has(day)) daily.set(day, (daily.get(day) ?? 0) + 1);
  };

  for (const firm of root.firms) {
    const ws = root.workspaces[firm.id];
    if (!ws) continue;
    byTier[firm.plan?.tier ?? "professional"] += 1;
    people.total += ws.team.members.length;
    people.active_7_days += ws.team.members.filter((m) => m.last_login_at && now - new Date(m.last_login_at).getTime() < 7 * DAY_MS).length;
    people.pending_invites += pendingInvites(ws).length;
    const docs = listDocuments(ws);
    // Starting appetite guides and checklists come with every new organisation, so they aren't its work.
    const own = docs.filter((d) => d.feature !== "appetite_guide" || ws.guides.find((g) => `guide:${g.id}` === d.id)?.uploaded_by !== "Cover Compass");
    own.forEach((d) => countDocument(d.uploaded_at));
    const deskDocs = root.desk.documents.filter((d) => root.desk.submissions.some((s) => s.id === d.submission_id && s.company_id === firm.id));
    deskDocs.forEach((d) => countDocument(d.uploaded_at));
    top.push({ id: firm.id, name: firm.name || "Unnamed organisation", type: firm.type, documents: own.length + deskDocs.length });
    work.clients += firm.type === "broker" ? ws.clients.length : 0;
    work.comparisons += ws.placements.length;
    work.risk_scores += ws.riskScores.length;
    work.fact_finders += ws.factFinders.length;
    for (const p of ws.placements) {
      if (p.stage === "complete" || p.signed_off_at) completed += 1;
      const entry = classes.get(p.class_of_business) ?? { comparisons: 0, premiums: [] };
      entry.comparisons += 1;
      for (const insurer of p.insurers) {
        quotes += 1;
        insurers.set(insurer.name, (insurers.get(insurer.name) ?? 0) + 1);
        const value = premiumValue(insurer.premium);
        if (value !== null) {
          entry.premiums.push(value);
          premiums.push(value);
        }
      }
      classes.set(p.class_of_business, entry);
    }
  }
  work.submissions = root.desk.submissions.length;
  work.vri_published = root.desk.reports.filter((r) => r.status === "published" || r.status === "locked").length;
  const average = (values: number[]) => (values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null);

  return {
    organisations: {
      brokers: root.firms.filter((f) => f.type === "broker").length,
      underwriters: root.firms.filter((f) => f.type === "underwriter").length,
      switched_off: root.firms.filter((f) => f.status !== "active").length,
      by_tier: byTier,
    },
    people,
    work,
    daily_documents: [...daily].map(([date, count]) => ({ date, count })),
    top_organisations: top.sort((a, b) => b.documents - a.documents).slice(0, 10),
    marketplace: {
      insurers: [...insurers].map(([name, count]) => ({ name, quotes: count })).sort((a, b) => b.quotes - a.quotes).slice(0, 10),
      classes: [...classes]
        .map(([name, c]) => ({ name, comparisons: c.comparisons, average_premium: average(c.premiums) }))
        .sort((a, b) => b.comparisons - a.comparisons),
      average_premium: average(premiums),
      quotes,
      comparisons_completed: completed,
    },
  };
}

/** Every report on the platform: comparison reports, risk reports and published VRIs. */
function platformReports(): AdminReportRow[] {
  const root = loadRoot();
  const rows: AdminReportRow[] = [];
  const firmName = (id: string) => root.firms.find((f) => f.id === id)?.name || "Unnamed organisation";
  for (const firm of root.firms) {
    const ws = root.workspaces[firm.id];
    if (!ws) continue;
    for (const p of ws.placements) {
      if (p.stage === "reading") continue;
      const quoted = p.insurers.filter((i) => premiumValue(i.premium) !== null).sort((a, b) => premiumValue(a.premium)! - premiumValue(b.premium)!);
      rows.push({
        id: p.id,
        type: "comparison",
        title: `Quote comparison ${p.reference}`,
        organisation_id: firm.id,
        organisation_name: firmName(firm.id),
        client_name: p.client_name,
        prepared_by: p.audit[0]?.by ?? null,
        status: p.signed_off_at ? "Signed off" : p.status_label,
        result: quoted.length ? `${p.insurers.length} insurers · lowest ${quoted[0].name} ${quoted[0].premium}` : `${p.insurers.length} insurers`,
        created_at: p.created_at,
      });
    }
    for (const r of ws.riskScores) {
      if (!r.result) continue;
      rows.push({
        id: r.id,
        type: "risk",
        title: `Risk report (${r.template_name})`,
        organisation_id: firm.id,
        organisation_name: firmName(firm.id),
        client_name: r.client_name,
        prepared_by: personName(ws, r.created_by),
        status: r.approved_at ? "Approved" : "Draft",
        result: `${r.result.total} points${r.result.band ? ` · ${r.result.band.label}` : ""}`,
        created_at: r.created_at,
      });
    }
  }
  const workspaces = Object.values(root.workspaces);
  for (const report of root.desk.reports) {
    if (report.status !== "published" && report.status !== "locked") continue;
    const submission = root.desk.submissions.find((s) => s.id === report.submission_id);
    if (!submission) continue;
    rows.push({
      id: report.id,
      type: "vri",
      title: "VRI report",
      organisation_id: submission.company_id,
      organisation_name: firmName(submission.company_id),
      client_name: submission.insured_company_name || "Unnamed client",
      prepared_by: personNameAnywhere(workspaces, submission.broker_id),
      status: "Published",
      // A fleet VRI's figure is the invoice's total payable (live fleet reports have no `decision`).
      result:
        report.structured_summary?.invoice?.total_payable != null
          ? `£${Math.round(report.structured_summary.invoice.total_payable).toLocaleString("en-GB")}`
          : null,
      created_at: report.updated_at,
    });
  }
  return rows.sort((a, b) => b.created_at.localeCompare(a.created_at));
}

function findFirm(id: string): Firm {
  const firm = loadRoot().firms.find((f) => f.id === id);
  if (!firm) fail(404, "Account not found.");
  return firm;
}

function brokerAccountList(type: FirmType | null) {
  const items = [...loadRoot().firms]
    .filter((f) => !type || f.type === type)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map(brokerAccount);
  return { items, total: items.length };
}

/** `?type=broker` or `?type=underwriter`, else every account. */
function typeFromQuery(path: string): FirmType | null {
  const type = new URLSearchParams(path.split("?")[1] ?? "").get("type");
  return type === "broker" || type === "underwriter" ? type : null;
}

route("GET", "/admin/accounts", (_m, request) => brokerAccountList(typeFromQuery(request.path)));
route("POST", "/admin/accounts", (_m, { body }, user) => {
  const request = (body ?? {}) as Partial<BrokerAccountCreateRequest>;
  const email = request.owner_email?.trim().toLowerCase() ?? "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(422, "Enter a valid email address for the account owner.");
  const root = loadRoot();
  const taken = emailInUse(email);
  if (taken) fail(409, taken);
  const now = Date.now();
  // The account owner names the organisation when they accept.
  const type: FirmType = request.type === "underwriter" ? "underwriter" : "broker";
  const firm: Firm = {
    id: uuid(),
    type,
    name: "",
    status: "active",
    created_at: new Date(now).toISOString(),
    plan: planFrom(request.plan, settings().default_plan),
    features: {},
  };
  const workspace = newWorkspace(now);
  workspace.team.invites.push(
    newInvite({ email, role: "company_admin", access: fullAccessFor(type) }, user.full_name),
  );
  root.firms.push(firm);
  root.workspaces[firm.id] = workspace;
  saveDb();
  return brokerAccount(firm);
});
route("GET", `/admin/accounts/${ID}`, ([id]) => accountDetail(findFirm(id)));
route("PATCH", `/admin/accounts/${ID}`, ([id], { body }) => {
  const firm = findFirm(id);
  const request = (body ?? {}) as AdminAccountUpdateRequest;
  if (request.status !== undefined) {
    if (request.status !== "active" && request.status !== "inactive") fail(422, "Choose active or inactive.");
    firm.status = request.status;
  }
  if (request.name !== undefined) {
    const name = request.name.trim();
    if (!name) fail(422, "Enter the organisation's name.");
    if (organisationNameTaken(name, firm.id)) fail(409, "There's already an organisation with that name on Cover Compass Go.");
    firm.name = name;
  }
  if (request.details) updateOrganisationDetails(firm, request.details);
  if (request.plan) {
    const plan = planFrom(request.plan, firm.plan ?? settings().default_plan);
    const workspace = workspaceOf(firm);
    if (plan.max_users !== null && plan.max_users < workspace.team.members.length)
      fail(409, `${firm.name || "This organisation"} already has ${workspace.team.members.length} people. Switch some off or remove them before lowering the limit below that.`);
    firm.plan = plan;
  }
  if (request.features) {
    const next = { ...(firm.features ?? {}) };
    for (const area of areasFor(firm.type)) {
      const on = request.features[area.key];
      if (on === undefined || area.key === "settings") continue;
      if (on) delete next[area.key];
      else next[area.key] = false;
    }
    firm.features = next;
  }
  saveDb();
  return accountDetail(firm);
});
route("POST", `/admin/accounts/${ID}/invites`, ([id], { body }, user) => {
  const firm = findFirm(id);
  const workspace = workspaceOf(firm);
  const request = (body ?? {}) as Partial<AdminInviteRequest>;
  const email = request.email?.trim().toLowerCase() ?? "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(422, "Enter a valid email address.");
  // An expired invitation to the same email is replaced.
  workspace.team.invites = workspace.team.invites.filter((i) => !(i.email === email && !i.accepted_at && inviteStatus(i) === "expired"));
  const taken = emailInUse(email);
  if (taken) fail(409, taken);
  checkUserLimit(firm, workspace, firm.name ? `The plan for ${firm.name}` : "This organisation's plan");
  const role: TeamRole = request.role === "company_admin" ? "company_admin" : memberRole(firm.type);
  const access = role === "company_admin" ? fullAccessFor(firm.type) : normaliseAccess(request.access ?? fullAccessFor(firm.type), firm.type);
  const invite = newInvite({ email, role, access }, user.full_name);
  workspace.team.invites.push(invite);
  saveDb();
  return publicInvite(invite);
});
route("POST", `/admin/accounts/${ID}/invites/${ID}/resend`, ([id, inviteId]) => {
  const firm = findFirm(id);
  const invite = workspaceOf(firm).team.invites.find((i) => i.id === inviteId && !i.accepted_at);
  if (!invite) fail(404, "Invitation not found.");
  refreshInvite(invite);
  saveDb();
  return publicInvite(invite);
});
route("DELETE", `/admin/accounts/${ID}/invites/${ID}`, ([id, inviteId]) => {
  const firm = findFirm(id);
  const workspace = workspaceOf(firm);
  if (!workspace.team.invites.some((i) => i.id === inviteId && !i.accepted_at)) fail(404, "Invitation not found.");
  workspace.team.invites = workspace.team.invites.filter((i) => i.id !== inviteId);
  saveDb();
  return accountDetail(firm);
});
route("PATCH", `/admin/accounts/${ID}/members/${ID}`, ([id, memberId], { body }) => {
  const firm = findFirm(id);
  const { team } = workspaceOf(firm);
  const member = team.members.find((m) => m.id === memberId);
  if (!member) fail(404, "Person not found.");
  const status = (body as { status?: string } | null)?.status;
  if (status !== "active" && status !== "inactive") fail(422, "Choose active or inactive.");
  if (status === "inactive" && member.role === "company_admin" && !team.members.some((m) => m.id !== memberId && m.role === "company_admin" && m.status === "active"))
    fail(409, "This is the organisation's only active account owner. Switch the whole organisation off instead.");
  member.status = status;
  saveDb();
  return accountDetail(firm);
});
route("GET", `/admin/accounts/${ID}/documents`, ([id]) => {
  const items = listDocuments(workspaceOf(findFirm(id)));
  return { items, total: items.length };
});
route("GET", "/admin/analytics", () => platformAnalytics());
route("GET", "/admin/reports", (_m, request) => {
  const type = new URLSearchParams(request.path.split("?")[1] ?? "").get("type");
  const items = platformReports().filter((r) => !type || r.type === (type as AdminReportType));
  return { items, total: items.length };
});
route("GET", "/admin/settings", () => settings());
route("PUT", "/admin/settings", (_m, { body }) => {
  const request = (body ?? {}) as Partial<PlatformSettings>;
  const root = loadRoot();
  const next: PlatformSettings = { ...root.settings, maintenance: { ...root.settings.maintenance } };
  if (request.invite_days !== undefined) {
    const days = Number(request.invite_days);
    if (!Number.isInteger(days) || days < 1 || days > 30) fail(422, "Invitation links can last from 1 to 30 days.");
    next.invite_days = days;
  }
  if (request.min_password_length !== undefined) {
    const length = Number(request.min_password_length);
    if (!Number.isInteger(length) || length < 10 || length > 64) fail(422, "Choose a minimum password length from 10 to 64 characters.");
    next.min_password_length = length;
  }
  if (request.maintenance) {
    const message = request.maintenance.message?.trim() ?? next.maintenance.message;
    if (request.maintenance.on && !message) fail(422, "Write the message people see while maintenance is on.");
    next.maintenance = { on: Boolean(request.maintenance.on), message: message || defaultSettings().maintenance.message };
  }
  if (request.default_plan) next.default_plan = planFrom(request.default_plan, next.default_plan);
  root.settings = next;
  saveDb();
  return next;
});
route("POST", `/admin/accounts/${ID}/resend-invite`, ([id]) => {
  const firm = findFirm(id);
  const invite = loadRoot().workspaces[firm.id]?.team.invites.find((i) => !i.accepted_at && i.role === "company_admin");
  if (!invite) fail(404, "This account has no invitation waiting.");
  refreshInvite(invite);
  saveDb();
  return brokerAccount(firm);
});

// Demo tools
route("POST", "/demo/reset", () => {
  resetDemoData();
  return undefined;
});

/** Sign in: the platform admin, or anyone in a brokerage who can sign in. */
async function signIn(email: string, password: string) {
  const lower = email.trim().toLowerCase();
  const found = lower === PLATFORM_ADMIN.email ? null : everyMember().find(({ member }) => member.email.toLowerCase() === lower && member.can_sign_in);
  const id = lower === PLATFORM_ADMIN.email ? PLATFORM_ADMIN.id : found?.member.id;
  if (!id) {
    await wastePasswordCheck(password);
    fail(401, "Invalid email or password.");
  }
  if (!(await passwordMatches(id, password))) fail(401, "Invalid email or password.");
  if (found && settings().maintenance.on) fail(503, settings().maintenance.message);
  if (found) {
    if (found.firm.status !== "active") fail(403, `${found.firm.name}'s account has been switched off. Contact Cover Compass.`);
    if (found.member.status !== "active") fail(403, "Your account has been switched off. Ask your account owner.");
  }
  const actor = actorById(id);
  if (!actor) fail(401, "Invalid email or password.");
  recordSignIn(actor);
  return issueTokens(actor);
}

/** The invitation behind a link, with its brokerage, or null. */
function inviteByToken(token: string) {
  const root = loadRoot();
  for (const firm of root.firms) {
    const workspace = root.workspaces[firm.id];
    const invite = token ? workspace?.team.invites.find((i) => !i.accepted_at && i.invite_token === token) : undefined;
    if (workspace && invite) return { firm, workspace, invite };
  }
  return null;
}

const BAD_LINK = "This invitation link isn't valid or has already been used. Ask whoever invited you for a new link.";

/**
 * First sign-in from an invite link (2026-11-17): the link's token picks the invitation, which must
 * still be valid. Joins the brokerage with the role and access the invitation set, and keeps the
 * chosen password (as a hash) in this browser.
 */
async function acceptInvite(request: Partial<AcceptInviteRequest>) {
  const firstName = request.first_name?.trim() ?? "";
  const lastName = request.last_name?.trim() ?? "";
  if (!firstName) fail(422, "Enter your first name.");
  if (!lastName) fail(422, "Enter your last name.");
  const jobTitle = request.job_title?.trim() ?? "";
  if (!jobTitle) fail(422, "Enter your job title.");
  const password = request.password ?? "";
  const minLength = settings().min_password_length;
  if (password.length < minLength) fail(422, `Choose a password of at least ${minLength} characters.`);
  const root = loadRoot();
  const match = inviteByToken(request.token?.trim() ?? "");
  if (!match) fail(404, BAD_LINK);
  const { firm, workspace, invite } = match;
  if (inviteStatus(invite) === "expired") fail(409, "This invitation has expired. Ask whoever invited you for a new link.");
  if (firm.status !== "active") fail(403, `${firm.name || "This organisation"}'s account has been switched off. Contact Cover Compass.`);
  if (settings().maintenance.on) fail(503, settings().maintenance.message);
  // A new organisation's account owner names it.
  const organisationName = request.organisation_name?.trim() ?? "";
  if (invite.role === "company_admin" && !firm.name) {
    if (!organisationName) fail(422, "Enter your organisation's name.");
    if (organisationNameTaken(organisationName, firm.id)) fail(409, "There's already an organisation with that name on Cover Compass Go.");
  }
  const email = invite.email.toLowerCase();
  if (everyMember(root).some(({ member }) => member.email.toLowerCase() === email)) fail(409, "Someone with this email already has an account. Sign in instead.");
  const id = uuid();
  try {
    await setAccountPassword(id, password);
  } catch {
    fail(500, "This browser wouldn't save your password. Check it allows site storage.");
  }
  const at = nowIso();
  invite.accepted_at = at;
  if (invite.role === "company_admin" && !firm.name) firm.name = organisationName;
  workspace.team.members.push({
    id,
    first_name: firstName,
    last_name: lastName,
    email: invite.email,
    job_title: jobTitle,
    role: invite.role,
    status: "active",
    access: invite.role === "company_admin" ? fullAccessFor(firm.type) : normaliseAccess(invite.access, firm.type),
    can_sign_in: true,
    last_login_at: at,
    login_count: 1,
    joined_at: at,
  });
  // An insurer joining from a broker's invitation (My Network) is connected to that broker.
  if (firm.type === "underwriter" && invite.role === "company_admin")
    for (const c of networkOf(root)) if (c.insurer_firm_id === firm.id && c.status === "invited") Object.assign(c, { status: "connected", responded_at: at });
  saveDb();
  recordJoined(id, joinName(firstName, lastName), firm.id);
  return issueTokens({ id });
}

/**
 * Answers one request. Resolves with the response body (undefined for "no content"), or rejects
 * with an `ApiError` exactly as `api/client.ts` would for a real HTTP error.
 */
export async function handleMockRequest(request: MockRequest): Promise<unknown> {
  // A short, uneven pause, so loading states look as they will against a real server.
  await delay(120 + Math.random() * 180);
  const [pathOnly] = request.path.split("?");
  const method = request.method.toUpperCase();

  if (method === "POST" && pathOnly === "/auth/login") {
    const { email, password } = (request.body ?? {}) as { email?: string; password?: string };
    return signIn(email ?? "", password ?? "");
  }

  if (method === "POST" && pathOnly === "/auth/accept-invite") {
    return acceptInvite((request.body ?? {}) as Partial<AcceptInviteRequest>);
  }

  // Async like sign-in (the hash is Web Crypto), so it's answered here rather than in the table.
  if (method === "POST" && pathOnly === "/me/change-password") {
    const user = actorFromToken(request.token);
    const { current_password, new_password } = (request.body ?? {}) as { current_password?: string; new_password?: string };
    const minLength = settings().min_password_length;
    if (!new_password || new_password.length < minLength) fail(422, `Choose a new password of at least ${minLength} characters.`);
    let changed: boolean;
    try {
      changed = await changeAccountPassword(user.id, current_password ?? "", new_password);
    } catch {
      fail(500, "This browser wouldn't save the new password. Check it allows site storage.");
    }
    if (!changed) fail(400, "Your current password isn't right.");
    return undefined;
  }

  for (const r of routes) {
    if (r.method !== method) continue;
    const match = r.pattern.exec(pathOnly);
    if (!match) continue;
    if (r.public) return clone(r.handler(match.slice(1), request, ADMIN_ACTOR));
    const user = actorFromToken(request.token);
    authorise(user, method, pathOnly);
    // Handlers are synchronous, so the brokerage set here is the one they see.
    setCurrentFirm(user.firm_id);
    requestFirmId = user.firm_id;
    try {
      const workspace = user.firm_id ? (loadRoot().workspaces[user.firm_id] ?? null) : null;
      const prepared = method !== "GET" && pathOnly !== "/activity/read" ? activityBefore(method, pathOnly, workspace) : null;
      const result = r.handler(match.slice(1), request, user);
      if (prepared) recordActivity(user, prepared, { body: request.body, result, db: workspace });
      return clone(result);
    } catch (error) {
      if (error instanceof NoWorkspaceError) fail(403, "The platform admin has no brokerage of its own.");
      throw error;
    } finally {
      setCurrentFirm(null);
      requestFirmId = null;
    }
  }
  fail(404, `The demo doesn't cover ${method} ${pathOnly}.`);
}
