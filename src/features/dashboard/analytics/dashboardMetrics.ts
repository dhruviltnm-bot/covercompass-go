import type { RiskBand, SubmissionListItem } from "@/api/types";
import {
  isDeclined,
  isPublished,
  stageFor,
  submissionGroupFor,
  turnFor,
  type SubmissionGroup,
} from "@/features/dashboard/submissionRowModel";

/*
 * Pure counting for the dashboard's figures (2026-11-04). Everything is derived from the enriched
 * `GET /submissions` rows; nothing is estimated or made up. What the API can't tell us yet (when a
 * report was published or declined) is deliberately left out rather than guessed: see PROGRESS.md
 * for the backend asks behind "VRIs published over time" and "Average time to VRI".
 *
 * "In this period" always means submissions *received* (created) in the period, and where each of
 * those has got to now. Published and Declined are therefore "of those received", not "published
 * in the period": the list has no publish or decline date yet.
 */

export type PeriodKey = "30d" | "90d" | "12m";

export const PERIODS: Record<
  PeriodKey,
  { label: string; days: number; bucket: "week" | "month"; previousLabel: string }
> = {
  "30d": { label: "Last 30 days", days: 30, bucket: "week", previousLabel: "previous 30 days" },
  "90d": { label: "Last 90 days", days: 90, bucket: "week", previousLabel: "previous 90 days" },
  "12m": {
    label: "Last 12 months",
    days: 365,
    bucket: "month",
    previousLabel: "previous 12 months",
  },
};

const DAY_MS = 24 * 60 * 60 * 1000;

export interface Bucket {
  /** Start of the week or month, local time. */
  start: Date;
  label: string;
  count: number;
}

export interface StageCount {
  key: WorkflowKey;
  label: string;
  count: number;
}

export interface BandCount {
  key: string;
  label: string;
  range: string;
  count: number;
}

export interface HistogramBin {
  from: number;
  to: number;
  count: number;
  bandKey: string | null;
}

export interface BrokerStat {
  id: string;
  name: string;
  submissions: number;
  published: number;
}

/** A change against the previous period, as a fraction; null when there was nothing before. */
export type Change = number | null;

export interface DashboardMetrics {
  /** Every current submission, whatever the period: the figure cards (2026-11-16), counted
   * exactly as the Submissions page's tiles (`submissionGroupFor`), so the two always match. */
  total: number;
  groups: Record<SubmissionGroup, number>;
  received: number;
  receivedChange: Change;
  series: Bucket[];
  /** Snapshot of now, whatever the period. */
  open: number;
  yourTurn: number;
  awaitingDocuments: number;
  /** Where each submission received in the period is now, in workflow order. */
  workflow: StageCount[];
  decisions: { published: number; approved: number; declined: number; pending: number };
  publishedChange: Change;
  declinedChange: Change;
  risk: {
    scored: number;
    notScored: number;
    averageScore: number | null;
    previousAverageScore: number | null;
    referred: number;
    bands: BandCount[];
    histogram: HistogramBin[];
  };
  brokers: BrokerStat[];
}

/**
 * Workflow stages, named as the "How it works" steps on the same page so the two read together,
 * plus the two end states.
 */
export type WorkflowKey =
  | "upload"
  | "risk_scoring"
  | "generate_vri"
  | "review"
  | "ready_to_publish"
  | "with_underwriting"
  | "published"
  | "declined";

const WORKFLOW_LABELS: Record<WorkflowKey, string> = {
  upload: "Upload",
  risk_scoring: "Risk scoring",
  generate_vri: "Generate VRI",
  review: "Review & approve",
  ready_to_publish: "Ready to publish",
  with_underwriting: "With the placement desk",
  published: "Published",
  declined: "Declined",
};

const INTERNAL_WORKFLOW: WorkflowKey[] = [
  "upload",
  "risk_scoring",
  "generate_vri",
  "review",
  "ready_to_publish",
  "published",
  "declined",
];
/** A Broker only uploads, so everything between their documents and the result is one stage to them. */
const BROKER_WORKFLOW: WorkflowKey[] = ["upload", "with_underwriting", "published", "declined"];

const HISTOGRAM_STEP = 25;

function isOpen(item: SubmissionListItem): boolean {
  return !isPublished(item) && !isDeclined(item);
}

export function workflowKeyFor(item: SubmissionListItem, isBroker: boolean): WorkflowKey {
  if (isPublished(item)) return "published";
  if (isDeclined(item)) return "declined";
  const stage = stageFor(item).label;
  if (stage === "Documents") return "upload";
  if (isBroker) return "with_underwriting";
  switch (stage) {
    case "Risk scoring":
      return "risk_scoring";
    case "Review & approve":
      return "review";
    case "Publish":
      return "ready_to_publish";
    default:
      return "generate_vri";
  }
}

function change(now: number, before: number): Change {
  return before ? (now - before) / before : null;
}

function startOfWeek(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const offset = (d.getDay() + 6) % 7; // Monday first
  d.setDate(d.getDate() - offset);
  return d;
}

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function buildBuckets(start: Date, now: Date, unit: "week" | "month"): Bucket[] {
  const buckets: Bucket[] = [];
  let cursor = unit === "week" ? startOfWeek(start) : startOfMonth(start);
  while (cursor <= now) {
    buckets.push({
      start: cursor,
      label:
        unit === "week"
          ? cursor.toLocaleDateString("en-GB", { day: "numeric", month: "short" })
          : cursor.toLocaleDateString("en-GB", { month: "short", year: "2-digit" }),
      count: 0,
    });
    cursor =
      unit === "week"
        ? new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + 7)
        : new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
  }
  return buckets;
}

function average(values: number[]): number | null {
  return values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : null;
}

function scoreOf(item: SubmissionListItem): number | null {
  return item.risk_scoring?.current_score ?? null;
}

export function bandRange(band: RiskBand): string {
  return band.max == null ? `${band.min}+` : `${band.min}–${band.max}`;
}

function bandFor(score: number, bands: RiskBand[]): RiskBand | undefined {
  return bands.find((b) => score >= b.min && (b.max == null || score <= b.max));
}

export function computeDashboardMetrics({
  items,
  period,
  isBroker,
  bands,
  maxScore,
  now = new Date(),
}: {
  items: SubmissionListItem[];
  period: PeriodKey;
  isBroker: boolean;
  bands: RiskBand[];
  maxScore?: number;
  now?: Date;
}): DashboardMetrics {
  const { days, bucket } = PERIODS[period];
  const start = new Date(now.getTime() - days * DAY_MS);
  const previousStart = new Date(start.getTime() - days * DAY_MS);

  const active = items.filter((item) => item.status !== "archived");
  const inPeriod: SubmissionListItem[] = [];
  const previous: SubmissionListItem[] = [];
  for (const item of active) {
    const created = new Date(item.created_at);
    if (created >= start && created <= now) inPeriod.push(item);
    else if (created >= previousStart && created < start) previous.push(item);
  }

  // Received per week or month.
  const series = buildBuckets(start, now, bucket);
  for (const item of inPeriod) {
    const created = new Date(item.created_at);
    for (let i = series.length - 1; i >= 0; i -= 1) {
      if (created >= series[i].start) {
        series[i].count += 1;
        break;
      }
    }
  }

  // Open work is a snapshot of now, whatever the period.
  const open = active.filter(isOpen);
  // Of the In progress card's submissions (awaiting documents has its own card).
  const yourTurn = active.filter(
    (item) => submissionGroupFor(item) === "in_progress" && turnFor(item, isBroker).kind === "you",
  ).length;

  // Where this period's submissions are now.
  const order = isBroker ? BROKER_WORKFLOW : INTERNAL_WORKFLOW;
  const workflowCounts = new Map<WorkflowKey, number>(order.map((key) => [key, 0]));
  for (const item of inPeriod) {
    const key = workflowKeyFor(item, isBroker);
    workflowCounts.set(key, (workflowCounts.get(key) ?? 0) + 1);
  }

  const published = inPeriod.filter(isPublished).length;
  const declined = inPeriod.filter((item) => !isPublished(item) && isDeclined(item)).length;
  const approved = inPeriod.filter(
    (item) => !isPublished(item) && item.report_status === "approved",
  ).length;
  const previousPublished = previous.filter(isPublished).length;
  const previousDeclined = previous.filter((item) => !isPublished(item) && isDeclined(item)).length;

  // Risk: only submissions that are risk scored at all (fleet, internal viewers).
  const riskItems = inPeriod.filter((item) => item.risk_scoring);
  const scores = riskItems.map(scoreOf).filter((s): s is number => s != null);
  const previousScores = previous.map(scoreOf).filter((s): s is number => s != null);
  const bandCounts: BandCount[] = bands.map((band) => ({
    key: band.key,
    label: band.label,
    range: bandRange(band),
    count: riskItems.filter(
      (item) => scoreOf(item) != null && item.risk_scoring?.band_key === band.key,
    ).length,
  }));
  const referred = riskItems.filter(
    (item) => scoreOf(item) != null && item.risk_scoring?.band_key?.startsWith("refer"),
  ).length;

  const top = Math.max(maxScore ?? 0, ...scores, 0);
  const histogram: HistogramBin[] = [];
  if (scores.length) {
    for (let from = 0; from <= top; from += HISTOGRAM_STEP) {
      const to = from + HISTOGRAM_STEP - 1;
      histogram.push({
        from,
        to,
        count: scores.filter((s) => s >= from && s <= to).length,
        bandKey: bandFor(from, bands)?.key ?? null,
      });
    }
  }

  // Brokers: who the submissions came from in the period.
  const byBroker = new Map<string, BrokerStat>();
  for (const item of inPeriod) {
    const id = item.broker?.id ?? "unknown";
    const stat = byBroker.get(id) ?? {
      id,
      name: item.broker?.name || "Unknown broker",
      submissions: 0,
      published: 0,
    };
    stat.submissions += 1;
    if (isPublished(item)) stat.published += 1;
    byBroker.set(id, stat);
  }

  const groups: Record<SubmissionGroup, number> = {
    in_progress: 0,
    documents: 0,
    published: 0,
    declined: 0,
  };
  for (const item of active) groups[submissionGroupFor(item)] += 1;

  return {
    total: active.length,
    groups,
    received: inPeriod.length,
    receivedChange: change(inPeriod.length, previous.length),
    series,
    open: open.length,
    yourTurn,
    awaitingDocuments: open.filter((item) => item.status === "documents_pending").length,
    workflow: order.map((key) => ({
      key,
      label: WORKFLOW_LABELS[key],
      count: workflowCounts.get(key) ?? 0,
    })),
    decisions: {
      published,
      approved,
      declined,
      pending: inPeriod.length - published - approved - declined,
    },
    publishedChange: change(published, previousPublished),
    declinedChange: change(declined, previousDeclined),
    risk: {
      scored: scores.length,
      notScored: riskItems.length - scores.length,
      averageScore: average(scores),
      previousAverageScore: average(previousScores),
      referred,
      bands: bandCounts,
      histogram,
    },
    brokers: [...byBroker.values()].sort(
      (a, b) => b.submissions - a.submissions || a.name.localeCompare(b.name),
    ),
  };
}

/** The most recently touched submissions, for the activity list. */
export function recentlyActive(items: SubmissionListItem[], limit = 6): SubmissionListItem[] {
  const when = (item: SubmissionListItem) =>
    new Date(item.last_activity?.occurred_at ?? item.updated_at).getTime();
  return items
    .filter((item) => item.status !== "archived")
    .sort((a, b) => when(b) - when(a))
    .slice(0, limit);
}
