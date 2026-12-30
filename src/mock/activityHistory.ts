/**
 * Activity history (2026-11-18). The activity feed starts from what the demo data already records:
 * people joining and invitations, each comparison's audit record, risk scores, fact finders, attack
 * analyses, emails, appetite guides and the placement desk's submission events. After that the mock
 * API records each change as it happens (`mock/activity.ts`). Pure: no storage here.
 */
import type { ActivityArea, ActivityEntry, ComparisonStage } from "@/api/types";
import type { Db, Firm, Root } from "@/mock/db";
import type { DbEvent } from "@/mock/submissions";
import { PLATFORM_ADMIN } from "@/mock/accounts";
import { personName } from "@/mock/profiles";
import { STAGE_NAME } from "@/mock/placements";

/** What checking each comparison stage says, after the person's name. */
export const STAGE_ACTIVITY: Record<ComparisonStage, string> = {
  quotes: "ran the Error Checker for",
  excesses: "compared the excesses for",
  wordings: "compared the policy wordings for",
};

/** Most entries kept; the oldest go first. */
export const ACTIVITY_LIMIT = 600;

type NewEntry = Omit<ActivityEntry, "id" | "organisation_name"> & { id?: string };

export function entry(e: NewEntry): ActivityEntry {
  return { id: e.id ?? crypto.randomUUID(), organisation_name: null, ...e };
}

/** Someone in a workspace by their name (comparison audits and emails record names, not ids). */
function memberIdByName(db: Db, name: string): string | null {
  const member = db.team.members.find((m) => personName(db, m.id) === name || `${m.first_name} ${m.last_name}`.trim() === name);
  return member?.id ?? null;
}

/** The organisation someone belongs to. */
export function firmOfPerson(root: Root, personId: string | null): Firm | null {
  if (!personId) return null;
  return root.firms.find((f) => root.workspaces[f.id]?.team.members.some((m) => m.id === personId)) ?? null;
}

/** What each placement desk event says, after the person's name. */
const DESK_ACTION: Record<string, string> = {
  create: "created a submission for",
  upload: "uploaded documents to the submission for",
  analyse: "ran the VRI analysis for",
  select: "created the VRI report for",
  approved: "approved the VRI report for",
  rejected: "declined the submission for",
  publish: "published the VRI report for",
  calculate: "ran the fleet rating engine for",
  generate_vri: "released the VRI for",
  request_documents: "asked for more documents for",
  risk_score: "started risk scoring for",
};

/** One placement desk event as activity: in the actor's organisation, shared with the brokerage. */
export function fromDeskEvent(root: Root, event: DbEvent): ActivityEntry | null {
  const submission = root.desk.submissions.find((s) => s.id === event.submission_id);
  if (!submission) return null;
  const firm = firmOfPerson(root, event.actor_id);
  const organisationId = firm?.id ?? submission.company_id;
  const workspace = root.workspaces[organisationId];
  return entry({
    id: `desk:${event.id}`,
    at: event.at,
    actor_id: event.actor_id,
    actor_name: (workspace && event.actor_id && personName(workspace, event.actor_id)) || "Someone",
    organisation_id: organisationId,
    shared_with: submission.company_id !== organisationId ? [submission.company_id] : [],
    subject_user_id: submission.broker_id !== event.actor_id ? submission.broker_id : null,
    area: "desk",
    action: DESK_ACTION[event.action] ?? `updated the submission for`,
    target: submission.insured_company_name || "an unnamed client",
    link: `/submissions/${submission.id}`,
  });
}

/** The feed's starting history, newest first. */
export function buildActivityHistory(root: Root): ActivityEntry[] {
  const items: ActivityEntry[] = [];
  for (const firm of root.firms) {
    const db = root.workspaces[firm.id];
    if (!db) continue;
    const base = { organisation_id: firm.id, shared_with: [] as string[], subject_user_id: null };
    const add = (at: string, by: { id: string | null; name: string }, area: ActivityArea, action: string, target: string | null, link: string | null, subject: string | null = null) =>
      items.push(entry({ ...base, at, actor_id: by.id, actor_name: by.name, area, action, target, link, subject_user_id: subject }));
    const byId = (id: string) => ({ id, name: personName(db, id) ?? "Someone" });
    const byName = (name: string) => ({ id: memberIdByName(db, name), name });

    for (const m of db.team.members)
      add(m.joined_at, byId(m.id), "account", "joined", firm.name || "the organisation", null, m.id);
    for (const i of db.team.invites) {
      const admin = i.invited_by === PLATFORM_ADMIN.full_name;
      add(i.created_at, admin ? { id: PLATFORM_ADMIN.id, name: "Cover Compass" } : byName(i.invited_by), admin ? "platform" : "team", "invited", i.email, null);
    }
    for (const p of db.placements) {
      const link = `/quote-comparison/${p.id}`;
      for (const a of p.audit) {
        if (a.by === "Cover Compass") continue;
        if (a.action === "Comparison started") add(a.at, byName(a.by), "quote_comparison", "started a quote comparison for", p.client_name, link);
        else if (a.action === "Signed off") add(a.at, byName(a.by), "quote_comparison", "signed off the quote comparison for", p.client_name, link);
        else if (a.action.endsWith(" checked")) {
          const stage = (Object.keys(STAGE_NAME) as ComparisonStage[]).find((k) => `${STAGE_NAME[k]} checked` === a.action);
          if (stage) add(a.at, byName(a.by), "quote_comparison", STAGE_ACTIVITY[stage], p.client_name, link);
        }
      }
    }
    for (const r of db.riskScores) {
      const link = `/risk-scoring/${r.id}`;
      add(r.created_at, byId(r.created_by), "risk_scoring", `scored the ${r.template_name} for`, r.client_name, link);
      if (r.approved_at && r.approved_by) add(r.approved_at, byName(r.approved_by), "risk_scoring", "approved the risk score for", r.client_name, link);
    }
    for (const f of db.factFinders)
      add(f.created_at, byId(f.created_by), "fact_finder", "started a fact finder for", f.client_name, `/fact-finder-autofill/${f.id}`);
    for (const a of db.attacks)
      add(a.created_at, byName(a.created_by), "attack_intelligence", "ran an attack analysis for", a.client_name, `/attack-intelligence/${a.id}`);
    for (const e of db.emails)
      add(e.sent_at, byName(e.sent_by), "emails", "wrote an email to", e.client_name ?? e.to, "/emails");
    for (const g of db.guides)
      if (g.uploaded_by !== "Cover Compass") add(g.created_at, byName(g.uploaded_by), "insurer_matching", "added the appetite guide for", g.underwriter_name, "/insurer-matching");
  }
  for (const event of root.desk.events) {
    const item = fromDeskEvent(root, event);
    if (item) items.push(item);
  }
  return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, ACTIVITY_LIMIT);
}
