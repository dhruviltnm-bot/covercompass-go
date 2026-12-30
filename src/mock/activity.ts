/**
 * Activity (2026-11-18, project owner): every change made through the mock API is recorded once,
 * with who did it, in which organisation and in which area. Each person sees it by role:
 *
 * - the platform admin: everything, by organisation;
 * - an account owner: everything in their organisation;
 * - a broker or underwriter: what they did or what was done to them ("Mine"), and their
 *   organisation's activity in the areas they can view.
 *
 * Desk changes come from the placement desk's own event log (`fromDeskEvent`); everything else
 * from the table below. Changes that would only be noise (each typed answer, each ticked prompt)
 * aren't recorded.
 */
import type {
  ActivityArea,
  ActivityEntry,
  ActivityListItem,
  ActivityListResponse,
  ActivityScope,
} from "@/api/types";
import { canView, type AccessMap, type FirmType, type UserKind } from "@/lib/access";
import { EMAIL_TEMPLATE_LABEL } from "@/mock/emails";
import { loadRoot, saveDb, type Db, type Root } from "@/mock/db";
import { ACTIVITY_LIMIT, STAGE_ACTIVITY, entry, fromDeskEvent } from "@/mock/activityHistory";
import { personName } from "@/mock/profiles";
import type { ComparisonStage, EmailTemplateKey } from "@/api/types";

export interface ActivityViewer {
  id: string;
  full_name: string;
  kind: UserKind;
  firm_id: string | null;
  firm_type: FirmType | null;
  access: AccessMap;
}

/** What a rule says about one change; null to record nothing. */
interface Described {
  area: ActivityArea;
  action: string;
  target: string | null;
  link?: string | null;
  /** The organisation, when it isn't the person's own (the platform admin's changes). */
  organisation_id?: string | null;
  subject_user_id?: string | null;
  /** Other organisations that see it too (My Network: the insurer or brokerage on the other side). */
  shared_with?: string[];
}

interface Context {
  ids: string[];
  body: Record<string, unknown>;
  result: unknown;
  /** What `before` found before the change (for deletions, the name of what's gone). */
  before: unknown;
  db: Db | null;
  root: Root;
}

interface Rule {
  method: string;
  pattern: RegExp;
  before?: (ctx: Omit<Context, "result" | "before">) => unknown;
  describe: (ctx: Context) => Described | null;
}

const ID = "([^/]+)";
const rules: Rule[] = [];
function on(method: string, path: string, describe: Rule["describe"], before?: Rule["before"]) {
  rules.push({ method, pattern: new RegExp(`^${path}$`), describe, before });
}

type Named = Record<string, unknown> & { id?: string };
const res = (ctx: Context) => (ctx.result ?? {}) as Named;
const num = (v: unknown) => (typeof v === "number" ? v : 0);
const str = (v: unknown) => (typeof v === "string" && v ? v : null);
const find = <T extends { id: string }>(list: T[] | undefined, id: string) => list?.find((x) => x.id === id) ?? null;
const memberName = (ctx: { db: Db | null; root: Root }, firmId: string | null, id: string) => {
  const db = firmId ? ctx.root.workspaces[firmId] : ctx.db;
  return (db && personName(db, id)) ?? "someone";
};

// Quote Comparison
on("POST", "/placements", (c) => ({ area: "quote_comparison", action: "started a quote comparison for", target: str(res(c).client_name) ?? "a client", link: `/quote-comparison/${res(c).id}` }));
on("POST", `/placements/${ID}/stages/${ID}`, (c) => ({
  area: "quote_comparison",
  action: STAGE_ACTIVITY[c.ids[1] as ComparisonStage] ?? "checked a stage of the quote comparison for",
  target: str(res(c).client_name),
  link: `/quote-comparison/${c.ids[0]}`,
}));
on("POST", `/placements/${ID}/sign-off`, (c) => ({ area: "quote_comparison", action: "signed off the quote comparison for", target: str(res(c).client_name), link: `/quote-comparison/${c.ids[0]}` }));

// Cover Adequacy Checker (saving the policies part way is left out: noise)
const coverCheck = (action: string) => (c: Context): Described => ({ area: "cover_adequacy", action, target: str(res(c).client_name), link: `/cover-adequacy/${res(c).id}` });
on("POST", "/cover-checks", coverCheck("started a cover check for"));
on("POST", `/cover-checks/${ID}/confirm`, coverCheck("checked the cover for"));
on("POST", `/cover-checks/${ID}/reopen`, coverCheck("reopened the cover check for"));
on("DELETE", `/cover-checks/${ID}`, (c) => ({ area: "cover_adequacy", action: "removed the cover check for", target: c.before as string | null, link: "/cover-adequacy" }), (c) => find(c.db?.coverChecks, c.ids[0])?.client_name ?? null);

// Presentation Builder (lines ticked or reworded are left out: noise)
const presentation = (action: string) => (c: Context): Described => ({ area: "presentation_builder", action, target: str(res(c).client_name), link: `/presentation-builder/${res(c).id}` });
on("POST", "/presentations", presentation("started a presentation for"));
on("POST", `/presentations/${ID}/documents`, presentation("added documents to the presentation for"));
on("DELETE", `/presentations/${ID}/documents/${ID}`, presentation("removed a document from the presentation for"));
on("POST", `/presentations/${ID}/build`, presentation("updated the presentation for"));
on("DELETE", `/presentations/${ID}`, (c) => ({ area: "presentation_builder", action: "removed the presentation for", target: c.before as string | null, link: "/presentation-builder" }), (c) => find(c.db?.presentations, c.ids[0])?.client_name ?? null);

// Settings: checklists, templates, scoring
on("POST", "/comparison-checklists", (c) => ({ area: "settings", action: "added the comparison checklist for", target: str(res(c).class_of_business), link: "/settings" }));
on("PUT", `/comparison-checklists/${ID}`, (c) => ({ area: "settings", action: "updated the comparison checklist for", target: str(res(c).class_of_business), link: "/settings" }));
on("DELETE", `/comparison-checklists/${ID}`, (c) => ({ area: "settings", action: "removed the comparison checklist for", target: c.before as string | null, link: "/settings" }), (c) => find(c.db?.checklists, c.ids[0])?.class_of_business ?? null);
on("POST", "/fact-finder-templates", (c) => ({ area: "settings", action: "added the fact finder template", target: str(res(c).name), link: "/settings" }));
on("PATCH", `/fact-finder-templates/${ID}`, (c) => ({ area: "settings", action: "updated the fact finder template", target: str(res(c).name), link: "/settings" }));
on("PUT", `/fact-finder-templates/${ID}/scoring`, (c) => ({ area: "settings", action: "changed the scoring points of", target: str(res(c).name), link: `/settings/templates/${c.ids[0]}/scoring` }));
on("DELETE", `/fact-finder-templates/${ID}`, (c) => ({ area: "settings", action: "removed the fact finder template", target: c.before as string | null, link: "/settings" }), (c) => find(c.db?.templates, c.ids[0])?.name ?? null);

// Clients
on("POST", "/clients", (c) => ({ area: "clients", action: "added the client", target: str(res(c).client_name), link: `/clients/${res(c).id}` }));
on("PATCH", `/clients/${ID}`, (c) => ({ area: "clients", action: "updated the client", target: str(res(c).client_name), link: `/clients/${c.ids[0]}` }));
on("DELETE", `/clients/${ID}`, (c) => ({ area: "clients", action: "removed the client", target: c.before as string | null, link: "/clients" }), (c) => find(c.db?.clients, c.ids[0])?.client_name ?? null);

// Fact Finder Autofill
on("POST", "/fact-finders", (c) => ({ area: "fact_finder", action: "started a fact finder for", target: str(res(c).client_name), link: `/fact-finder-autofill/${res(c).id}` }));
on("POST", `/fact-finders/${ID}/documents`, (c) => ({ area: "fact_finder", action: "added documents to the fact finder for", target: str(res(c).client_name), link: `/fact-finder-autofill/${c.ids[0]}` }));
on("POST", `/fact-finders/${ID}/finalise`, (c) => ({ area: "fact_finder", action: "finalised the fact finder for", target: str(res(c).client_name), link: `/fact-finder-autofill/${c.ids[0]}` }));
on("POST", `/fact-finders/${ID}/reopen`, (c) => ({ area: "fact_finder", action: "reopened the fact finder for", target: str(res(c).client_name), link: `/fact-finder-autofill/${c.ids[0]}` }));
on("DELETE", `/fact-finders/${ID}`, (c) => ({ area: "fact_finder", action: "removed the fact finder for", target: c.before as string | null, link: "/fact-finder-autofill" }), (c) => find(c.db?.factFinders, c.ids[0])?.client_name ?? null);

// Insurer Matching
on("POST", "/appetite-guides", (c) => ({ area: "insurer_matching", action: "added the appetite guide for", target: str(res(c).underwriter_name), link: "/insurer-matching" }));
on("DELETE", `/appetite-guides/${ID}`, (c) => ({ area: "insurer_matching", action: "removed the appetite guide for", target: c.before as string | null, link: "/insurer-matching" }), (c) => find(c.db?.guides, c.ids[0])?.underwriter_name ?? null);
on("POST", `/insurer-matches/${ID}/run`, (c) => ({ area: "insurer_matching", action: "matched insurers for", target: c.before as string | null, link: "/insurer-matching" }), (c) => find(c.db?.clients, c.ids[0])?.client_name ?? null);

// Attack Intelligence
on("POST", "/attack-analyses", (c) => ({ area: "attack_intelligence", action: "ran an attack analysis for", target: str(res(c).client_name), link: `/attack-intelligence/${res(c).id}` }));
on("DELETE", `/attack-analyses/${ID}`, (c) => ({ area: "attack_intelligence", action: "removed the attack analysis for", target: c.before as string | null, link: "/attack-intelligence" }), (c) => find(c.db?.attacks, c.ids[0])?.client_name ?? null);

// Emails
on("POST", "/emails", (c) => ({
  area: "emails",
  action: `wrote ${(EMAIL_TEMPLATE_LABEL[res(c).template as EmailTemplateKey] ?? "an email").replace(/^./, (x) => x.toLowerCase())} to`,
  target: str(res(c).client_name) ?? str(res(c).to),
  link: "/emails",
}));

// Risk Scoring
on("POST", "/risk-scores", (c) => ({ area: "risk_scoring", action: `scored the ${str(res(c).template_name) ?? "fact finder"} for`, target: str(res(c).client_name), link: `/risk-scoring/${res(c).id}` }));
on("POST", `/risk-scores/${ID}/rescore`, (c) => ({ area: "risk_scoring", action: "rescored", target: str(res(c).client_name), link: `/risk-scoring/${c.ids[0]}` }));
on("POST", `/risk-scores/${ID}/approve`, (c) => ({ area: "risk_scoring", action: "approved the risk score for", target: str(res(c).client_name), link: `/risk-scoring/${c.ids[0]}` }));
on("POST", `/risk-scores/${ID}/reopen`, (c) => ({ area: "risk_scoring", action: "reopened the risk score for", target: str(res(c).client_name), link: `/risk-scoring/${c.ids[0]}` }));
on("DELETE", `/risk-scores/${ID}`, (c) => ({ area: "risk_scoring", action: "removed the risk score for", target: c.before as string | null, link: "/risk-scoring" }), (c) => find(c.db?.riskScores, c.ids[0])?.client_name ?? null);
// Fact Finder Checker (2026-11-20). Uploading the file and each run's progress would only be noise.
const comparisonsIn = (db: Db | null) => (db as (Db & { factFinderComparisons?: { id: string; insured_company_name: string }[] }) | null)?.factFinderComparisons;
on("POST", "/fact-finder-comparisons", (c) => ({ area: "risk_scoring", action: "started a fact finder check for", target: str(res(c).insured_company_name), link: `/fact-finder-checker/${res(c).id}` }));
on("POST", `/fact-finder-comparisons/${ID}/run`, (c) => (num(res(c).run_number) > 0 ? { area: "risk_scoring", action: "re-ran the fact finder check for", target: str(res(c).insured_company_name), link: `/fact-finder-checker/${c.ids[0]}` } : null));
on("DELETE", `/fact-finder-comparisons/${ID}`, (c) => ({ area: "risk_scoring", action: "removed the fact finder check for", target: c.before as string | null, link: "/fact-finder-checker" }), (c) => find(comparisonsIn(c.db), c.ids[0])?.insured_company_name ?? null);

// Team (account owners)
on("POST", "/team/invites", (c) => ({ area: "team", action: "invited", target: str(c.body.email)?.toLowerCase() ?? null }));
on("POST", `/team/invites/${ID}/resend`, (c) => ({ area: "team", action: "made a new invitation link for", target: c.before as string | null }), (c) => c.db?.team.invites.find((i) => i.id === c.ids[0])?.email ?? null);
on("DELETE", `/team/invites/${ID}`, (c) => ({ area: "team", action: "withdrew the invitation for", target: c.before as string | null }), (c) => c.db?.team.invites.find((i) => i.id === c.ids[0])?.email ?? null);
on("PATCH", `/team/members/${ID}`, (c) => {
  const name = memberName(c, null, c.ids[0]);
  const status = c.body.status;
  const action = status === "inactive" ? "switched off" : status === "active" ? "switched back on" : c.body.role ? "changed the user type of" : c.body.access ? "changed the permissions of" : "updated the details of";
  return { area: "team", action, target: name, subject_user_id: c.ids[0] };
});

// My profile: the organisation's details are everyone's business; a person's own profile isn't.
on("PATCH", "/me/profile", (c) =>
  c.body.company_details || c.body.organisation_name ? { area: "account", action: "updated the company details", target: null, link: "/profile" } : null,
);

// The platform admin
const firmLabel = (root: Root, id: string) => root.firms.find((f) => f.id === id)?.name || "a new organisation";
on("POST", "/admin/accounts", (c) => {
  const invite = res(c).owner_invite as { email?: string } | null;
  return { area: "platform", action: "invited the account owner", target: invite?.email ?? null, organisation_id: str(res(c).id) };
});
on("PATCH", `/admin/accounts/${ID}`, (c) => {
  const b = c.body;
  const parts = [
    b.status === "inactive" ? "switched off" : b.status === "active" ? "switched back on" : null,
    b.plan ? "changed the plan of" : null,
    b.features ? "changed the modules of" : null,
    b.name || b.details ? "updated the details of" : null,
  ].filter(Boolean);
  if (!parts.length) return null;
  return { area: "platform", action: parts.join(", "), target: firmLabel(c.root, c.ids[0]), organisation_id: c.ids[0] };
});
on("POST", `/admin/accounts/${ID}/invites`, (c) => ({ area: "platform", action: "invited", target: str(c.body.email)?.toLowerCase() ?? null, organisation_id: c.ids[0] }));
on("POST", `/admin/accounts/${ID}/invites/${ID}/resend`, (c) => ({ area: "platform", action: "made a new invitation link for", target: str(res(c).email), organisation_id: c.ids[0] }));
on("POST", `/admin/accounts/${ID}/resend-invite`, (c) => ({ area: "platform", action: "made a new invitation link for the account owner of", target: firmLabel(c.root, c.ids[0]), organisation_id: c.ids[0] }));
on(
  "DELETE",
  `/admin/accounts/${ID}/invites/${ID}`,
  (c) => ({ area: "platform", action: "withdrew the invitation for", target: c.before as string | null, organisation_id: c.ids[0] }),
  (c) => c.root.workspaces[c.ids[0]]?.team.invites.find((i) => i.id === c.ids[1])?.email ?? null,
);
on("PATCH", `/admin/accounts/${ID}/members/${ID}`, (c) => ({
  area: "platform",
  action: c.body.status === "inactive" ? "switched off" : "switched back on",
  target: memberName(c, c.ids[0], c.ids[1]),
  organisation_id: c.ids[0],
  subject_user_id: c.ids[1],
}));
on("PUT", "/admin/settings", () => ({ area: "platform", action: "changed the system settings", target: null, organisation_id: null }));

// My Network (2026-11-18): each side sees what the other did.
type ConnectionResult = { organisation_id?: string; organisation_name?: string; status?: string };
const connection = (c: Context) => (c.result ?? {}) as ConnectionResult;
on("POST", "/network", (c) => {
  const r = connection(c);
  return {
    area: "network",
    action: r.status === "invited" ? "sent a sign-up invitation to" : "asked to connect with",
    target: r.organisation_name ?? null,
    link: "/settings/my-network",
    shared_with: r.status === "pending" && r.organisation_id ? [r.organisation_id] : [],
  };
});
on("POST", `/network/${ID}/accept`, (c) => ({ area: "network", action: "accepted the connection request from", target: connection(c).organisation_name ?? null, link: "/settings/my-network", shared_with: connection(c).organisation_id ? [connection(c).organisation_id as string] : [] }));
on("POST", `/network/${ID}/decline`, (c) => ({ area: "network", action: "declined the connection request from", target: connection(c).organisation_name ?? null, link: "/settings/my-network", shared_with: connection(c).organisation_id ? [connection(c).organisation_id as string] : [] }));
on(
  "DELETE",
  `/network/${ID}`,
  (c) => {
    const before = c.before as { other: string; name: string } | null;
    return before ? { area: "network", action: "removed the connection with", target: before.name, link: "/settings/my-network", shared_with: [before.other] } : null;
  },
  (c) => {
    const found = c.root.network?.find((x) => x.id === c.ids[0]);
    if (!found) return null;
    const mine = c.db ? Object.entries(c.root.workspaces).find(([, ws]) => ws === c.db)?.[0] : null;
    const other = mine === found.broker_firm_id ? found.insurer_firm_id : found.broker_firm_id;
    const name = c.root.firms.find((f) => f.id === other)?.name || found.insurer_label || found.contact_email;
    return { other, name };
  },
);

/**
 * A new request for quote, for the insurers it went to (2026-11-18): it shows in their alerts, and
 * the submission in their desk's Submissions (their inbox). The demo sends no real email.
 */
export function notifyRequestForQuote(
  submission: { id: string; insured_company_name: string | null },
  recipients: string[],
  sender: { id: string; name: string },
  brokerageName: string,
): void {
  if (!recipients.length) return;
  const root = loadRoot();
  push(
    root,
    entry({
      at: new Date().toISOString(),
      actor_id: sender.id,
      actor_name: `${sender.name} (${brokerageName || "a brokerage"})`,
      organisation_id: recipients[0],
      shared_with: recipients.slice(1),
      subject_user_id: null,
      area: "desk",
      action: "sent you a request for quote for",
      target: submission.insured_company_name || "a new client",
      link: `/submissions/${submission.id}`,
    }),
  );
  saveDb();
}

export interface PreparedActivity {
  rule: Rule | null;
  ids: string[];
  before: unknown;
  /** How many desk events there were, so the new ones can be picked out afterwards. */
  deskEvents: number;
}

/** Run before a change, so a deletion can still name what it removed. */
export function activityBefore(method: string, path: string, db: Db | null): PreparedActivity {
  const root = loadRoot();
  const deskEvents = root.desk.events.length;
  for (const rule of rules) {
    if (rule.method !== method) continue;
    const match = rule.pattern.exec(path);
    if (!match) continue;
    const ids = match.slice(1);
    let before: unknown = null;
    try {
      before = rule.before?.({ ids, body: {}, db, root }) ?? null;
    } catch {
      before = null;
    }
    return { rule, ids, before, deskEvents };
  }
  return { rule: null, ids: [], before: null, deskEvents };
}

function push(root: Root, item: ActivityEntry): void {
  root.activity.unshift(item);
  if (root.activity.length > ACTIVITY_LIMIT) root.activity.length = ACTIVITY_LIMIT;
}

/** Records a change that went through. Never throws: activity is a record, not part of the change. */
export function recordActivity(
  viewer: ActivityViewer,
  prepared: PreparedActivity,
  request: { body: unknown; result: unknown; db: Db | null },
): void {
  try {
    const root = loadRoot();
    let changed = false;
    // Placement desk changes write their own events: each new one becomes activity.
    for (const event of root.desk.events.slice(prepared.deskEvents)) {
      const item = fromDeskEvent(root, event);
      if (item) {
        push(root, item);
        changed = true;
      }
    }
    if (prepared.rule) {
      const described = prepared.rule.describe({
        ids: prepared.ids,
        body: (request.body ?? {}) as Record<string, unknown>,
        result: request.result,
        before: prepared.before,
        db: request.db,
        root,
      });
      if (described) {
        const admin = viewer.kind === "platform_admin";
        push(
          root,
          entry({
            at: new Date().toISOString(),
            actor_id: viewer.id,
            actor_name: admin ? "Cover Compass" : viewer.full_name,
            organisation_id: described.organisation_id !== undefined ? described.organisation_id : viewer.firm_id,
            shared_with: described.shared_with ?? [],
            subject_user_id: described.subject_user_id ?? null,
            area: described.area,
            action: described.action,
            target: described.target,
            link: described.link ?? null,
          }),
        );
        changed = true;
      }
    }
    if (changed) saveDb();
  } catch {
    // A change is never undone because its activity couldn't be written.
  }
}

/** Someone joining from an invitation link (accepting isn't a routed request). */
export function recordJoined(personId: string, name: string, firmId: string): void {
  const root = loadRoot();
  const firm = root.firms.find((f) => f.id === firmId);
  push(root, entry({ at: new Date().toISOString(), actor_id: personId, actor_name: name, organisation_id: firmId, shared_with: [], subject_user_id: personId, area: "account", action: "joined", target: firm?.name || "the organisation", link: null }));
  saveDb();
}

/** The scopes each kind of person can choose, first is the default. */
export function scopesFor(viewer: ActivityViewer): ActivityScope[] {
  if (viewer.kind === "platform_admin") return ["all"];
  return ["organisation", "mine"];
}

function isMine(item: ActivityEntry, viewer: ActivityViewer): boolean {
  return item.actor_id === viewer.id || item.subject_user_id === viewer.id;
}

/** Can this person see this activity in this scope? */
export function visible(item: ActivityEntry, viewer: ActivityViewer, scope: ActivityScope): boolean {
  if (viewer.kind === "platform_admin") return true;
  if (scope === "mine") return isMine(item, viewer);
  const inOrganisation = item.organisation_id === viewer.firm_id || item.shared_with.includes(viewer.firm_id ?? "");
  if (!inOrganisation) return false;
  if (isMine(item, viewer) || viewer.kind === "account_owner") return true;
  // A broker or underwriter sees their organisation's activity in the areas they can view.
  if (item.area === "team" || item.area === "platform" || item.area === "network") return false;
  if (item.area === "account" || item.area === "desk") return true;
  return canView(viewer.access, item.area);
}

const DEFAULT_LOOKBACK_MS = 2 * 24 * 60 * 60 * 1000;

function lastSeen(root: Root, viewer: ActivityViewer): string {
  return root.activityRead[viewer.id] ?? new Date(Date.now() - DEFAULT_LOOKBACK_MS).toISOString();
}

function isUnread(item: ActivityEntry, viewer: ActivityViewer, seen: string): boolean {
  return item.actor_id !== viewer.id && item.at > seen;
}

/** The feed for one person. */
export function listActivity(
  viewer: ActivityViewer,
  options: { scope?: string | null; organisation?: string | null; area?: string | null; limit?: number },
): ActivityListResponse {
  const root = loadRoot();
  const scopes = scopesFor(viewer);
  const scope = (scopes as string[]).includes(options.scope ?? "") ? (options.scope as ActivityScope) : scopes[0];
  const seen = lastSeen(root, viewer);
  const names = new Map(root.firms.map((f) => [f.id, f.name || "Unnamed organisation"]));
  const all = root.activity.filter((item) => visible(item, viewer, scope));
  const filtered = all.filter(
    (item) =>
      (!options.organisation || item.organisation_id === options.organisation || item.shared_with.includes(options.organisation)) &&
      (!options.area || item.area === options.area),
  );
  const items: ActivityListItem[] = filtered.slice(0, options.limit ?? 200).map((item) => ({
    ...item,
    organisation_name: item.organisation_id ? (names.get(item.organisation_id) ?? null) : null,
    unread: isUnread(item, viewer, seen),
  }));
  // The bell counts new activity in the default scope, whatever is being shown.
  const unread = root.activity.filter((item) => visible(item, viewer, scopes[0]) && isUnread(item, viewer, seen)).length;
  return { items, total: filtered.length, unread, scopes };
}

export function unreadActivity(viewer: ActivityViewer): number {
  return listActivity(viewer, { limit: 0 }).unread;
}

export function markActivityRead(viewer: ActivityViewer): void {
  const root = loadRoot();
  root.activityRead[viewer.id] = new Date().toISOString();
  saveDb();
}
