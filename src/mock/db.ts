/**
 * The demo's in-browser database (2026-11-10). Kept in `localStorage`, so what someone does in a
 * demo (a new risk score, an edited answer, a sign-off) is still there next visit in that browser.
 * `resetDemoData()` puts the starting examples back. Nothing here ever leaves the browser.
 *
 * Since 2026-11-17 (schema 11) it holds several organisations (`firms`), each with its own
 * workspace (`Db`: its clients, comparisons, team and so on). `loadDb()` returns the workspace of
 * the organisation the current request is for (`setCurrentFirm`, set by `mockApi.ts` from the
 * signed-in person), so an organisation only ever sees its own data. `loadRoot()` is everything, for
 * the platform admin and for sign-in.
 *
 * Since 2026-11-18 (schema 13) a firm is a brokerage or an underwriter organisation (`Firm.type`),
 * and the placement desk (`Root.desk`) is shared across the platform: each submission records its
 * brokerage (`company_id`), and every underwriter organisation works every brokerage's submissions.
 */
import type {
  ActivityEntry,
  OrganisationFeatures,
  OrganisationPlan,
  PlatformSettings,
  AppetiteGuide,
  CompanyDetails,
  AttackAnalysis,
  CoverCheck,
  Presentation,
  Client,
  SentEmail,
  ComparisonChecklist,
  FactFinder,
  FactFinderTemplate,
  InsurerMatchResult,
  Placement,
  RiskScoreRecord,
} from "@/api/types";
import { seedChecklists, seedPlacements } from "@/mock/placements";
import { seedClients } from "@/mock/clients";
import { seedFactFinders, seedTemplates } from "@/mock/factFinders";
import { seedRiskScores } from "@/mock/riskScores";
import { DEMO_ACCOUNTS, UNDERWRITER_DEMO_ACCOUNTS } from "@/mock/accounts";
import { seedGuides } from "@/mock/insurerMatching";
import {
  ORGANISATION_NAME,
  UNDERWRITER_ORGANISATION_NAME,
  emptyTeam,
  inviteToken,
  seedTeam,
  seedUnderwriterTeam,
  upgradeTeam,
  promoteDemoOwners,
  addMissingDemoOwners,
  INVITE_DAYS,
  type DbTeam,
} from "@/mock/team";
import { FULL_ACCESS, type FirmType } from "@/lib/access";
import { completeAnalysis } from "@/mock/attackIntelligence";
import { companyDetailsOf, seedProfiles, type StoredProfile } from "@/mock/profiles";
import { draftEmail } from "@/mock/emails";
import { emptyPlacementDesk, seedPlacementDesk, type PlacementDeskDb } from "@/mock/submissions";
import { buildActivityHistory } from "@/mock/activityHistory";
import { seedCoverChecks } from "@/mock/coverAdequacy";
import { seedPresentations } from "@/mock/presentations";
import { seedNetwork, type DbConnection } from "@/mock/network";

const STORAGE_KEY = "covercompass-go.demo-db";
/** Bump when the shape or the starting data changes, so old browsers reseed (or upgrade, below). */
const SCHEMA_VERSION = 14;

/** The example brokerage that holds the starting demo data (its id was the demo's company id). */
export const DEMO_FIRM_ID = "c0c0c0c0-0000-4000-8000-0000000000aa";
/** The example underwriter organisation (2026-11-18). */
export const UNDERWRITER_FIRM_ID = "c0c0c0c0-0000-4000-8000-0000000000bb";

/** An organisation on the platform: a brokerage, or (2026-11-18) an underwriter organisation. */
export interface Firm {
  id: string;
  type: FirmType;
  name: string;
  status: "active" | "inactive";
  created_at: string;
  /**
   * Registered and contact details and the logo, set on "My profile" by the account owner or by the
   * platform admin (2026-11-17/18; absent on older data).
   */
  details?: CompanyDetails;
  /** Subscription tier and user limit (schema 14, set by the platform admin). */
  plan: OrganisationPlan;
  /** Modules switched off by the platform admin (schema 14); a missing area is on. */
  features: OrganisationFeatures;
}

/** What platform settings start as (schema 14). */
export function defaultSettings(): PlatformSettings {
  return {
    invite_days: 7,
    min_password_length: 10,
    maintenance: {
      on: false,
      message: "Cover Compass Go is closed for maintenance. Please try again later.",
    },
    default_plan: { tier: "professional", max_users: 10 },
  };
}

export interface Root {
  schema: number;
  firms: Firm[];
  /** Each organisation's own data, by firm id. */
  workspaces: Record<string, Db>;
  /** The placement desk, shared across the platform (2026-11-18). */
  desk: PlacementDeskDb;
  /** Platform settings, kept by the platform admin (schema 14). */
  settings: PlatformSettings;
  /** Who did what, newest first (2026-11-18; built from the data when missing). */
  activity: ActivityEntry[];
  /** When each person last looked at their activity, by person id. */
  activityRead: Record<string, string>;
  /**
   * My Network (2026-11-18): brokerages' connections to insurers. Filled in on load when missing
   * (`networkOf`), so no schema change was needed.
   */
  network?: DbConnection[];
  /** Set once Roger, James and Daniel have been made owners (2026-11-20, `promoteDemoOwners`). */
  demoOwnersPromoted?: boolean;
}

/** One brokerage's data. */
export interface Db {
  placements: Placement[];
  clients: Client[];
  templates: FactFinderTemplate[];
  factFinders: FactFinder[];
  checklists: ComparisonChecklist[];
  riskScores: RiskScoreRecord[];
  /** Insurer Matching (2026-11-13): appetite guides, and the last match run per client id. */
  guides: AppetiteGuide[];
  matches: Record<string, InsurerMatchResult>;
  /** Attack Intelligence (2026-11-13). */
  attacks: AttackAnalysis[];
  /** Presentation Builder (2026-11-25). */
  presentations: Presentation[];
  /** Cover Adequacy Checker (2026-11-25). */
  coverChecks: CoverCheck[];
  /** Team management (2026-11-13). */
  team: DbTeam;
  /** "My profile" per account id (2026-11-17). */
  profiles: Record<string, StoredProfile>;
  /** Email Integration (2026-11-17): emails written in the demo, recorded but never sent. */
  emails: SentEmail[];
}

/** A workspace saved before schema 13, with its own placement desk. */
type LegacyDb = Db & { desk?: Omit<PlacementDeskDb, "submissions"> & { submissions: Omit<PlacementDeskDb["submissions"][number], "company_id">[] } };

export function uuid(): string {
  return crypto.randomUUID();
}

/**
 * A new brokerage's workspace: no clients or work yet, but the starting comparison checklists and
 * the demo appetite guides, so Quote Comparison and Insurer Matching work from day one.
 */
export function newWorkspace(now: number): Db {
  return {
    placements: [],
    clients: [],
    templates: [],
    factFinders: [],
    checklists: seedChecklists(now),
    riskScores: [],
    guides: seedGuides(now, "Cover Compass"),
    matches: {},
    attacks: [],
    presentations: [],
    coverChecks: [],
    team: emptyTeam(),
    profiles: {},
    emails: [],
  };
}

/** The example brokerage's workspace, with all the starting demo data. */
function seedWorkspace(now: number): Db {
  const at = (daysAgo: number) => new Date(now - daysAgo * 24 * 60 * 60 * 1000).toISOString();
  const [james, roger, daniel] = DEMO_ACCOUNTS;
  const db: Db = {
    placements: [],
    clients: seedClients(now),
    templates: [],
    factFinders: [],
    checklists: seedChecklists(now),
    riskScores: [],
    guides: seedGuides(now, roger.full_name),
    matches: {},
    attacks: [],
    presentations: [],
    coverChecks: [],
    team: seedTeam(now),
    profiles: seedProfiles(DEMO_ACCOUNTS),
    emails: [],
  };
  db.placements = seedPlacements(now, db.checklists, {
    roger: roger.full_name,
    james: james.full_name,
    daniel: daniel.full_name,
  });
  const farm = db.clients.find((c) => c.industry === "agriculture") ?? null;
  if (farm) {
    const created = at(3);
    db.attacks.push(
      completeAnalysis(
        {
          id: uuid(),
          client_id: farm.id,
          client_name: farm.client_name,
          incumbent_insurer: "Victor",
          document_name: "Victor Farm Combined Policy Schedule 2025.pdf",
          status: "reading",
          opportunity_score: null,
          attack_points: [],
          key_weaknesses: [],
          competitive_advantages: [],
          market_benchmarks: [],
          recommended_carriers: [],
          client_summary: null,
          attack_strategy: null,
          created_by: roger.full_name,
          created_at: created,
          updated_at: created,
        },
        farm,
        db.guides,
      ),
    );
    db.attacks[0].updated_at = created;
  }
  db.presentations = seedPresentations(db.clients, roger.full_name, now);
  db.coverChecks = seedCoverChecks(db.clients, roger.full_name, now);
  db.templates = seedTemplates(now, DEMO_ACCOUNTS[1].id);
  db.factFinders = seedFactFinders(now, db.templates, db.clients, DEMO_ACCOUNTS[1].id);
  db.riskScores = seedRiskScores(now, db.clients, db.templates, db.factFinders, {
    roger: { id: roger.id, name: roger.full_name },
    james: { id: james.id, name: james.full_name },
    daniel: { id: daniel.id, name: daniel.full_name },
  });
  if (farm) {
    const placement = db.placements.find((p) => p.client_name === farm.client_name) ?? null;
    const draft = draftEmail("quote_follow_up", {
      client: farm,
      placement,
      match: null,
      brokerName: roger.full_name,
      brokerTitle: roger.job_title,
    });
    db.emails.push({
      id: uuid(),
      template: "quote_follow_up",
      client_id: farm.id,
      client_name: farm.client_name,
      placement_id: placement?.id ?? null,
      ...draft,
      to: draft.to || "office@example.co.uk",
      sent_by: roger.full_name,
      sent_at: at(1),
    });
  }
  return db;
}

/** A second brokerage whose owner hasn't accepted yet, so the platform admin has more than one. */
function seedSecondFirm(now: number): { firm: Firm; workspace: Db } {
  const created = new Date(now - 2 * 24 * 60 * 60 * 1000).toISOString();
  const firm: Firm = {
    id: uuid(),
    type: "broker",
    name: "",
    status: "active",
    created_at: created,
    plan: { tier: "basic", max_users: 5 },
    // Shows the platform admin's module switches: this brokerage hasn't bought Attack Intelligence.
    features: { attack_intelligence: false },
  };
  const workspace = newWorkspace(now);
  workspace.team.invites.push({
    id: uuid(),
    email: "emma@hartleyrural.co.uk",
    role: "company_admin",
    access: FULL_ACCESS,
    invite_token: inviteToken(),
    invited_by: "Platform Admin",
    created_at: created,
    expires_at: new Date(
      now - 2 * 24 * 60 * 60 * 1000 + INVITE_DAYS * 24 * 60 * 60 * 1000,
    ).toISOString(),
    accepted_at: null,
  });
  return { firm, workspace };
}

/** The example underwriter organisation: Sophie (owner), Liam, its templates and example clients. */
function seedUnderwriterFirm(now: number): { firm: Firm; workspace: Db } {
  const [sophie] = UNDERWRITER_DEMO_ACCOUNTS;
  const firm: Firm = {
    id: UNDERWRITER_FIRM_ID,
    type: "underwriter",
    name: UNDERWRITER_ORGANISATION_NAME,
    status: "active",
    created_at: new Date(now - 90 * 24 * 60 * 60 * 1000).toISOString(),
    details: STARTING_DETAILS[UNDERWRITER_FIRM_ID],
    plan: { tier: "professional", max_users: 10 },
    features: {},
  };
  const workspace = newWorkspace(now);
  workspace.team = seedUnderwriterTeam(now);
  workspace.profiles = seedProfiles(UNDERWRITER_DEMO_ACCOUNTS);
  workspace.clients = seedClients(now);
  workspace.guides = seedGuides(now, sophie.full_name);
  workspace.templates = seedTemplates(now, sophie.id);
  return { firm, workspace };
}

/** The example brokerage's demo submissions. */
function seedDesk(now: number): PlacementDeskDb {
  const [james, roger, daniel] = DEMO_ACCOUNTS;
  return seedPlacementDesk(now, { roger: roger.id, james: james.id, daniel: daniel.id }, uuid, DEMO_FIRM_ID);
}

/** Example contact details for the two seeded organisations (made up). */
const STARTING_DETAILS: Record<string, CompanyDetails> = {
  [DEMO_FIRM_ID]: {
    registration_number: null,
    vat_number: null,
    address_line_1: "12 Market Street",
    address_line_2: null,
    town: "Shrewsbury",
    county: null,
    postcode: "SY1 1LE",
    country: "United Kingdom",
    phone: "01743 000000",
    website: "www.example-brokers.co.uk",
    logo: null,
  },
  [UNDERWRITER_FIRM_ID]: {
    registration_number: null,
    vat_number: null,
    address_line_1: "4 Lime Court",
    address_line_2: null,
    town: "London",
    county: null,
    postcode: "EC3M 7AA",
    country: "United Kingdom",
    phone: "020 0000 0000",
    website: "www.example-underwriting.co.uk",
    logo: null,
  },
};

function seed(): Root {
  const now = Date.now();
  const demoFirm: Firm = {
    id: DEMO_FIRM_ID,
    type: "broker",
    name: ORGANISATION_NAME,
    status: "active",
    created_at: new Date(now - 120 * 24 * 60 * 60 * 1000).toISOString(),
    details: STARTING_DETAILS[DEMO_FIRM_ID],
    plan: { tier: "enterprise", max_users: null },
    features: {},
  };
  const second = seedSecondFirm(now);
  const underwriter = seedUnderwriterFirm(now);
  return {
    schema: SCHEMA_VERSION,
    firms: [demoFirm, second.firm, underwriter.firm],
    workspaces: {
      [demoFirm.id]: seedWorkspace(now),
      [second.firm.id]: second.workspace,
      [underwriter.firm.id]: underwriter.workspace,
    },
    desk: seedDesk(now),
    settings: defaultSettings(),
    activity: [],
    activityRead: {},
  };
}

/** Add one brokerage's old placement desk to the shared one, recording the brokerage on each submission. */
function mergeDesk(into: PlacementDeskDb, from: NonNullable<LegacyDb["desk"]>, companyId: string): void {
  into.submissions.push(...from.submissions.map((s) => ({ ...s, company_id: companyId })));
  into.documents.push(...(from.documents ?? []));
  into.analyses.push(...(from.analyses ?? []));
  into.reports.push(...(from.reports ?? []));
  into.approvals.push(...(from.approvals ?? []));
  into.comments.push(...(from.comments ?? []));
  into.vehicles.push(...(from.vehicles ?? []));
  into.claimsPeriods.push(...(from.claimsPeriods ?? []));
  into.calculations.push(...(from.calculations ?? []));
  into.events.push(...(from.events ?? []));
}

/**
 * Brokerages saved before schema 13 (schema 12, or schema 11 with firms): every firm becomes a
 * brokerage, their placement desks join the shared one (the example brokerage gets the demo
 * submissions if it had none), and the example underwriter organisation is added. People's work is kept.
 */
function upgradeToShared(old: { firms: (Omit<Firm, "type" | "plan" | "features"> & { type?: FirmType })[]; workspaces: Record<string, LegacyDb> }): Root {
  const now = Date.now();
  const desk = emptyPlacementDesk();
  const workspaces: Record<string, Db> = {};
  for (const [id, ws] of Object.entries(old.workspaces)) {
    const { desk: oldDesk, ...rest } = ws;
    if (oldDesk) mergeDesk(desk, oldDesk, id);
    else if (id === DEMO_FIRM_ID) mergeDesk(desk, seedDesk(now), id);
    rest.team = upgradeTeam(rest.team);
    workspaces[id] = rest;
  }
  const firms: Firm[] = old.firms.map((f) => ({
    ...f,
    type: f.type ?? "broker",
    details: f.details ? companyDetailsOf(f.details) : STARTING_DETAILS[f.id],
    plan: STARTING_PLAN[f.id] ?? defaultSettings().default_plan,
    features: {},
  }));
  if (!firms.some((f) => f.type === "underwriter")) {
    const underwriter = seedUnderwriterFirm(now);
    firms.push(underwriter.firm);
    workspaces[underwriter.firm.id] = underwriter.workspace;
  }
  return { schema: SCHEMA_VERSION, firms, workspaces, desk, settings: defaultSettings(), activity: [], activityRead: {} };
}

/** The seeded organisations' plans, given to them when an older database is upgraded. */
const STARTING_PLAN: Record<string, OrganisationPlan> = {
  [DEMO_FIRM_ID]: { tier: "enterprise", max_users: null },
  [UNDERWRITER_FIRM_ID]: { tier: "professional", max_users: 10 },
};

/**
 * Schema 13 to 14 (2026-11-18): each organisation gets a plan and module switches, and the platform
 * gets its settings. Everything people did is kept.
 */
function upgradeFrom13(old: Omit<Root, "settings" | "firms" | "activity" | "activityRead"> & { firms: (Omit<Firm, "plan" | "features"> & Partial<Firm>)[] }): Root {
  return {
    ...old,
    schema: SCHEMA_VERSION,
    firms: old.firms.map((f) => ({
      ...f,
      plan: f.plan ?? STARTING_PLAN[f.id] ?? defaultSettings().default_plan,
      features: f.features ?? {},
      details: f.details ? companyDetailsOf(f.details) : STARTING_DETAILS[f.id],
    })),
    settings: defaultSettings(),
    activity: [],
    activityRead: {},
  };
}

/**
 * A one-brokerage database (schema 10, or Dev's schema 11 with the placement desk) moved into the
 * example brokerage, keeping its work. Collections it doesn't have yet are filled in.
 */
function upgradeFlat(old: LegacyDb & { schema?: number }): Root {
  const { schema: _schema, ...workspace } = old;
  const root = seed();
  workspace.profiles ??= seedProfiles(DEMO_ACCOUNTS);
  workspace.emails ??= [];
  workspace.team = upgradeTeam(workspace.team);
  return upgradeToShared({
    firms: root.firms,
    workspaces: { ...root.workspaces, [DEMO_FIRM_ID]: workspace },
  });
}

let cache: Root | null = null;

/**
 * Everything. A database without an activity feed (anything saved before 2026-11-18, or fresh demo
 * data) gets one built from what its data already records.
 */
export function loadRoot(): Root {
  if (cache) return cache;
  const root = readRoot();
  root.activity ??= [];
  root.activityRead ??= {};
  if (!root.network) {
    root.network = seedNetwork(root);
    cache = root;
    saveDb();
  }
  // Presentation Builder (2026-11-25): in data saved before it, the demo brokerage gets the example.
  // So does the Cover Adequacy Checker.
  for (const [id, ws] of Object.entries(root.workspaces)) {
    ws.presentations ??= id === DEMO_FIRM_ID ? seedPresentations(ws.clients, DEMO_ACCOUNTS[1].full_name, Date.now()) : [];
    ws.coverChecks ??= id === DEMO_FIRM_ID ? seedCoverChecks(ws.clients, DEMO_ACCOUNTS[1].full_name, Date.now()) : [];
  }
  if (!root.activity.length) {
    root.activity = buildActivityHistory(root);
    saveDb();
  }
  // Roger, James and Daniel are all owners since 2026-11-20: once, for data saved before then.
  if (!root.demoOwnersPromoted) {
    const team = root.workspaces[DEMO_FIRM_ID]?.team;
    if (team) promoteDemoOwners(team);
    root.demoOwnersPromoted = true;
    cache = root;
    saveDb();
  }
  // Demo owners added since (Jeevan, 2026-11-23) join data saved before them.
  const demoTeam = root.workspaces[DEMO_FIRM_ID]?.team;
  if (demoTeam && addMissingDemoOwners(demoTeam)) {
    cache = root;
    saveDb();
  }
  return root;
}

function readRoot(): Root {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Root & LegacyDb;
      if (parsed.schema === 13 && parsed.firms && parsed.workspaces) {
        cache = upgradeFrom13(parsed as unknown as Parameters<typeof upgradeFrom13>[0]);
        for (const ws of Object.values(cache.workspaces)) ws.team = upgradeTeam(ws.team);
        saveDb();
        return cache;
      }
      if (parsed.schema === SCHEMA_VERSION) {
        // Invites saved with a code (before 2026-11-17) keep working; teams (gone 2026-11-18) are dropped.
        for (const ws of Object.values(parsed.workspaces)) ws.team = upgradeTeam(ws.team);
        // The seeded organisations get their example details (added 2026-11-18); details saved in
        // the earlier contact-details shape move to the registered address.
        for (const firm of parsed.firms)
          if (firm.details) firm.details = companyDetailsOf(firm.details);
          else if (STARTING_DETAILS[firm.id]) firm.details = STARTING_DETAILS[firm.id];
        cache = parsed;
        return cache;
      }
      if ((parsed.schema === 11 || parsed.schema === 12) && parsed.firms && parsed.workspaces) {
        cache = upgradeToShared(parsed as unknown as Parameters<typeof upgradeToShared>[0]);
        saveDb();
        return cache;
      }
      if (parsed.schema === 10 || parsed.schema === 11) {
        cache = upgradeFlat(parsed);
        saveDb();
        return cache;
      }
    }
  } catch {
    // Storage blocked or corrupt: fall through to fresh demo data (kept in memory only).
  }
  cache = seed();
  saveDb();
  return cache;
}

/** The placement desk, shared across the platform (2026-11-18). */
export function loadDesk(): PlacementDeskDb {
  return loadRoot().desk;
}

/** The brokerage the current request is for; set by `mockApi.ts` before each handler runs. */
let currentFirm: string | null = null;

export function setCurrentFirm(firmId: string | null): void {
  currentFirm = firmId;
}

/** The current request's organisation id. */
export function currentFirmId(): string {
  return currentFirm ?? DEMO_FIRM_ID;
}

/** Is the current request from an underwriter organisation (2026-11-18)? */
export function currentFirmIsUnderwriter(): boolean {
  return loadRoot().firms.find((f) => f.id === currentFirm)?.type === "underwriter";
}

/** Thrown when a request has no brokerage (the platform admin); `mockApi.ts` turns it into a 403. */
export class NoWorkspaceError extends Error {}

/** The current brokerage's data. */
export function loadDb(): Db {
  const root = loadRoot();
  const workspace = currentFirm ? root.workspaces[currentFirm] : undefined;
  if (!workspace) throw new NoWorkspaceError("No brokerage for this request.");
  return workspace;
}

export function saveDb(): void {
  if (!cache) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
  } catch {
    // Storage blocked or full: the demo still works for this visit.
  }
}

/** Puts the starting examples back (Settings → Reset demo data). */
export function resetDemoData(): void {
  cache = seed();
  cache.activity = buildActivityHistory(cache);
  saveDb();
}
