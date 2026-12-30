import { useMemo, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CircleCheck,
  CircleX,
  Clock,
  FileText,
  FolderOpen,
  type LucideIcon,
} from "lucide-react";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { hueClasses, type Hue } from "@/components/Heading";
import { DataTable, Disclosure, Skeleton } from "@/components/Content";
import { PlainError } from "@/components/Feedback";
import { Alert } from "@/components/Alert";
import { toneClasses, type Tone } from "@/lib/tone";
import { cx, formatDate, formatTime } from "@/lib/utils";
import type { RiskBand, SubmissionListItem } from "@/api/types";
import {
  activityCaptionFor,
  displayNameOf,
  isPublished,
  reportPathFor,
  stageFor,
} from "@/features/dashboard/submissionRowModel";
import { useAllSubmissions } from "@/features/dashboard/analytics/useAllSubmissions";
import {
  PERIODS,
  bandRange,
  computeDashboardMetrics,
  recentlyActive,
  type DashboardMetrics,
  type PeriodKey,
} from "@/features/dashboard/analytics/dashboardMetrics";
import {
  BarList,
  DonutChart,
  ScoreHistogram,
  VolumeChart,
  type DonutPart,
} from "@/features/dashboard/analytics/charts";
import {
  CHART_COLOURS,
  WORKFLOW_COLOURS,
  bandColour,
} from "@/features/dashboard/analytics/bandColours";

/**
 * The dashboard's figures and charts (2026-11-04, from the project owner's mock-ups), which
 * replaced the submissions table here (that stays on `/submissions`). Everything comes from
 * `GET /submissions` via `useAllSubmissions`. Risk widgets only render for internal roles in the
 * Risk Scoring portal (`showRisk`): a Broker never sees risk data (CLAUDE.md §12) and
 * `risk_scoring` is null for them anyway.
 *
 * Risk profile and Underwriting decisions are donuts at the project owner's request (2026-11-04):
 * the total in the middle, each part's count and share in the legend beside it. Workflow
 * distribution stays as bars: it has seven parts, too many to tell apart as slices.
 */
export function DashboardAnalytics({
  period,
  isBroker,
  showRisk,
  bands,
  maxScore,
}: {
  period: PeriodKey;
  isBroker: boolean;
  showRisk: boolean;
  bands: RiskBand[];
  maxScore?: number;
}) {
  const query = useAllSubmissions();
  const items = query.data?.items;
  const metrics = useMemo(
    () => (items ? computeDashboardMetrics({ items, period, isBroker, bands, maxScore }) : null),
    [items, period, isBroker, bands, maxScore],
  );
  const recent = useMemo(() => recentlyActive(items ?? []), [items]);

  if (query.isError) {
    return (
      <PlainError
        whatHappened="We couldn't load the dashboard figures."
        whatToDoNext="Check your connection and try again."
        action={{ label: "Try again", onClick: () => void query.refetch() }}
      />
    );
  }
  if (!metrics) return <DashboardSkeleton />;

  return (
    <div className="flex flex-col gap-5">
      {query.data?.truncated && (
        <Alert tone="warning">
          These figures cover the first {query.data.items.length.toLocaleString("en-GB")} of{" "}
          {query.data.total.toLocaleString("en-GB")} submissions.
        </Alert>
      )}

      <KpiRow metrics={metrics} isBroker={isBroker} periodLabel={PERIODS[period].label} />

      {isBroker ? (
        <>
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
            <VolumeCard metrics={metrics} period={period} className="xl:col-span-2" />
            <WorkflowCard metrics={metrics} />
          </div>
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
            <DecisionsCard metrics={metrics} />
            <RecentActivityCard items={recent} isBroker className="xl:col-span-2" />
          </div>
        </>
      ) : (
        // The desk (revised 2026-11-24): what's happening and where work sits first, then the
        // trend charts, then the risk breakdowns and brokers.
        <>
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
            <RecentActivityCard items={recent} isBroker={false} className="xl:col-span-2" />
            <WorkflowCard metrics={metrics} />
          </div>
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
            <VolumeCard metrics={metrics} period={period} className="xl:col-span-2" />
            <DecisionsCard metrics={metrics} />
          </div>
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
            {showRisk && <RiskProfileCard metrics={metrics} bands={bands} maxScore={maxScore} />}
            {showRisk && <ScoreDistributionCard metrics={metrics} bands={bands} />}
            <BrokersCard metrics={metrics} />
          </div>
        </>
      )}
    </div>
  );
}

/** Shares on the dashboard are whole percentages (formatPercent keeps two decimals). */
function wholePercent(fraction: number): string {
  return `${Math.round(fraction * 100)}%`;
}

/* ---------- KPI tiles ---------- */

/**
 * The figure cards (revised 2026-11-16, project owner): every current submission, counted exactly
 * as the Submissions page's tiles (`submissionGroupFor`), so the numbers match and the four groups
 * add up to the total. Each card opens Submissions with that filter selected. The period only
 * drives the charts below, and the Total card's "received in this period" line.
 */
function KpiRow({
  metrics,
  isBroker,
  periodLabel,
}: {
  metrics: DashboardMetrics;
  isBroker: boolean;
  periodLabel: string;
}) {
  const { groups } = metrics;
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
      <StatTile label="Total submissions" value={metrics.total} icon={FileText} hue="accent" to="/submissions?filter=all">
        {metrics.received} received in the {periodLabel.toLowerCase()}
      </StatTile>
      <StatTile label="In progress" value={groups.in_progress} icon={Clock} hue="accent" to="/submissions?filter=in_progress">
        {metrics.yourTurn
          ? `${metrics.yourTurn} need${metrics.yourTurn === 1 ? "s" : ""} you`
          : "Nothing needs you"}
      </StatTile>
      <StatTile
        label="Awaiting documents"
        value={groups.documents}
        icon={FolderOpen}
        tone="orange"
        to="/submissions?filter=documents"
      >
        {isBroker ? "Waiting on your documents" : "With the broker"}
      </StatTile>
      <StatTile label="Published" value={groups.published} icon={CircleCheck} tone="green" to="/submissions?filter=published">
        Reports published
      </StatTile>
      <StatTile label="Declined" value={groups.declined} icon={CircleX} tone="red" to="/submissions?filter=declined">
        Declined, or ended at risk scoring
      </StatTile>
    </div>
  );
}

function StatTile({
  label,
  value,
  icon: Icon,
  hue,
  tone,
  to,
  children,
}: {
  label: string;
  value: ReactNode;
  icon: LucideIcon;
  /** A section hue for neutral counts… */
  hue?: Hue;
  /** …or a status tone when the count is a status (published, declined, needs attention). */
  tone?: Tone;
  /** Where the card goes when clicked: Submissions, filtered to these (2026-11-16). */
  to: string;
  children?: ReactNode;
}) {
  // A small glyph beside the label (2026-11-24): the figure is what the eye should land on, so the
  // icon no longer sits in a large coloured circle. Status tiles keep their status colour on it.
  const glyph = tone ? toneClasses[tone].text : hueClasses[hue ?? "accent"].text;
  return (
    <Link
      to={to}
      aria-label={`${label}: ${String(value)}. Show these submissions`}
      className="group block rounded-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
    >
      <Card className="flex h-full flex-col gap-2 transition-shadow group-hover:shadow-float">
        <p className="flex items-center gap-2 text-subheadline font-medium text-label-secondary">
          <Icon aria-hidden className={cx("size-4 shrink-0", glyph)} strokeWidth={2} />
          {label}
        </p>
        <p className="text-[2rem] font-bold leading-none tracking-[-0.02em] text-label tabular-nums">{value}</p>
        {children ? <p className="text-footnote text-label-secondary">{children}</p> : null}
      </Card>
    </Link>
  );
}


/* ---------- Cards ---------- */

/**
 * A chart card: a plain title and one line of description, no glyph (project owner, 2026-11-04:
 * an icon on every card and every row read as generated). The figure tiles keep their icons.
 */
function ChartCard({
  title,
  description,
  trailing,
  className,
  children,
}: {
  title: string;
  description: string;
  trailing?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Card className={cx("flex min-w-0 flex-col gap-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h3 className="text-headline text-label">{title}</h3>
          <p className="text-footnote text-label-secondary">{description}</p>
        </div>
        {trailing}
      </div>
      {children}
    </Card>
  );
}

function TotalChip({ value }: { value: number }) {
  return (
    <span className="rounded-full border border-separator px-2.5 py-0.5 text-footnote text-label-secondary">
      <span className="font-semibold text-label tabular">{value}</span> total
    </span>
  );
}

function NoData({ children }: { children: ReactNode }) {
  return <p className="py-8 text-center text-callout text-label-secondary">{children}</p>;
}

function TableView({ children }: { children: ReactNode }) {
  return (
    <Disclosure variant="inline" summary="Show as table">
      {children}
    </Disclosure>
  );
}

function SimpleTable({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <table className="w-full text-left text-footnote">
      <thead>
        <tr className="border-b border-separator text-label">
          {head.map((h, i) => (
            <th key={h} scope="col" className={cx("py-1.5 font-semibold", i > 0 && "text-right")}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={String(row[0])} className="border-t border-separator text-label-secondary">
            {row.map((cell, i) => (
              <td key={i} className={cx("py-1.5", i > 0 && "text-right tabular")}>
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function VolumeCard({
  metrics,
  period,
  className,
}: {
  metrics: DashboardMetrics;
  period: PeriodKey;
  className?: string;
}) {
  const unit = PERIODS[period].bucket === "week" ? "week" : "month";
  const points = metrics.series.map((b) => ({ label: b.label, value: b.count }));
  return (
    <ChartCard
      title="Submission volume"
      description={`Submissions received per ${unit}, by the date each was started.`}
      trailing={<TotalChip value={metrics.received} />}
      className={className}
    >
      {metrics.received === 0 ? (
        <NoData>No submissions were received in this period.</NoData>
      ) : (
        <>
          <VolumeChart points={points} label={`Submissions received per ${unit}`} />
          <TableView>
            <SimpleTable
              head={[unit === "week" ? "Week starting" : "Month", "Received"]}
              rows={points.map((p) => [p.label, p.value])}
            />
          </TableView>
        </>
      )}
    </ChartCard>
  );
}

function WorkflowCard({ metrics }: { metrics: DashboardMetrics }) {
  return (
    <ChartCard
      title="Workflow distribution"
      description="Where this period's submissions are now."
      trailing={<TotalChip value={metrics.received} />}
    >
      {metrics.received === 0 ? (
        <NoData>No submissions were received in this period.</NoData>
      ) : (
        <BarList
          rows={metrics.workflow.map((s) => ({
            key: s.key,
            label: s.label,
            value: s.count,
            colour: WORKFLOW_COLOURS[s.key],
          }))}
          total={metrics.received}
          label="Submissions by workflow stage"
        />
      )}
      <div className="mt-auto">
        <Button asChild variant="plain" size="sm">
          <Link to="/submissions">
            View all submissions <ArrowRight className="size-4" aria-hidden />
          </Link>
        </Button>
      </div>
    </ChartCard>
  );
}

function RiskProfileCard({
  metrics,
  bands,
  maxScore,
}: {
  metrics: DashboardMetrics;
  bands: RiskBand[];
  maxScore?: number;
}) {
  const { risk } = metrics;
  const scoreChange =
    risk.averageScore != null && risk.previousAverageScore != null
      ? Math.round(risk.averageScore - risk.previousAverageScore)
      : null;
  const bandByKey = new Map(bands.map((b) => [b.key, b]));
  const parts: DonutPart[] = [
    ...risk.bands.map((b) => {
      const band = bandByKey.get(b.key);
      return {
        key: b.key,
        label: b.label,
        value: b.count,
        colour: bandColour(b.key),
        note: band ? bandRange(band) : undefined,
      };
    }),
    {
      key: "not_scored",
      label: "Not yet scored",
      value: risk.notScored,
      colour: CHART_COLOURS.empty,
    },
  ];
  return (
    <ChartCard
      title="Risk profile"
      description="Risk bands of this period's risk-scored submissions."
    >
      <DonutChart parts={parts} label="Risk profile" />
      {risk.scored > 0 && (
        <dl className="mt-auto grid grid-cols-2 border-t border-separator pt-4">
          <div className="flex flex-col gap-0.5">
            <dt className="text-footnote text-label-secondary">Average score</dt>
            <dd className="flex items-baseline gap-1.5 text-title-3 text-label tabular">
              {risk.averageScore == null ? "–" : Math.round(risk.averageScore)}
              {maxScore ? (
                <span className="text-footnote text-label-tertiary">/ {maxScore}</span>
              ) : null}
              {scoreChange != null && scoreChange !== 0 ? (
                <span
                  className={cx(
                    "text-footnote font-semibold",
                    scoreChange < 0 ? "text-green-text" : "text-red-text",
                  )}
                  title="Against the previous period's average. Lower is better."
                >
                  {scoreChange > 0 ? "+" : "−"}
                  {Math.abs(scoreChange)}
                </span>
              ) : null}
            </dd>
          </div>
          <div className="flex flex-col gap-0.5 border-l border-separator pl-4">
            <dt className="text-footnote text-label-secondary">Referral rate</dt>
            <dd className="flex items-baseline gap-1.5 text-title-3 text-label tabular">
              {wholePercent(risk.referred / risk.scored)}
              <span className="text-footnote text-label-tertiary">
                {risk.referred} of {risk.scored}
              </span>
            </dd>
          </div>
        </dl>
      )}
    </ChartCard>
  );
}

function ScoreDistributionCard({
  metrics,
  bands,
}: {
  metrics: DashboardMetrics;
  bands: RiskBand[];
}) {
  const { histogram } = metrics.risk;
  return (
    <ChartCard
      title="Risk score distribution"
      description="Scored submissions in 25-point bands. 0 is best."
    >
      {histogram.length === 0 ? (
        <NoData>No scored submissions in this period.</NoData>
      ) : (
        <>
          <ul className="flex flex-wrap gap-x-4 gap-y-1">
            {bands.map((band) => (
              <li
                key={band.key}
                className="flex items-center gap-1.5 text-footnote text-label-secondary"
              >
                <span
                  aria-hidden
                  className="size-2.5 rounded-full"
                  style={{ backgroundColor: bandColour(band.key) }}
                />
                {band.label}
              </li>
            ))}
          </ul>
          <ScoreHistogram bins={histogram} label="Number of submissions by risk score" />
          <TableView>
            <SimpleTable
              head={["Score", "Submissions"]}
              rows={histogram.filter((b) => b.count > 0).map((b) => [`${b.from}–${b.to}`, b.count])}
            />
          </TableView>
        </>
      )}
    </ChartCard>
  );
}

function DecisionsCard({ metrics }: { metrics: DashboardMetrics }) {
  const { decisions } = metrics;
  const parts: DonutPart[] = [
    {
      key: "published",
      label: "Published",
      value: decisions.published,
      colour: CHART_COLOURS.green,
    },
    {
      key: "approved",
      label: "Approved, not published",
      value: decisions.approved,
      colour: CHART_COLOURS.blue,
    },
    {
      key: "pending",
      label: "Awaiting decision",
      value: decisions.pending,
      colour: CHART_COLOURS.empty,
    },
    {
      key: "declined",
      label: "Declined or not proceeding",
      value: decisions.declined,
      colour: CHART_COLOURS.coral,
    },
  ];
  return (
    <ChartCard
      title="Placement desk decisions"
      description="Where the decision stands on this period's submissions."
    >
      <DonutChart parts={parts} label="Placement desk decisions" />
    </ChartCard>
  );
}

function BrokersCard({ metrics }: { metrics: DashboardMetrics }) {
  const rows = metrics.brokers.slice(0, 6);
  return (
    <ChartCard
      title="Broker performance"
      description="Submissions from each broker this period, and the share published."
    >
      <DataTable
        caption="Submissions by broker in this period"
        className="rounded-none border-0 shadow-none"
        rows={rows}
        rowKey={(row) => row.id}
        empty={
          <p className="text-center text-callout text-label-secondary">
            No submissions were received in this period.
          </p>
        }
        columns={[
          {
            key: "name",
            header: "Broker",
            cell: (row) => <span className="text-label">{row.name}</span>,
          },
          {
            key: "submissions",
            header: "Submissions",
            align: "end",
            numeric: true,
            cell: (row) => row.submissions,
          },
          {
            key: "published",
            header: "Published",
            align: "end",
            numeric: true,
            cell: (row) => wholePercent(row.submissions ? row.published / row.submissions : 0),
          },
        ]}
      />
    </ChartCard>
  );
}

function RecentActivityCard({
  items,
  isBroker,
  className,
}: {
  items: SubmissionListItem[];
  isBroker: boolean;
  className?: string;
}) {
  return (
    <ChartCard
      title="Recent activity"
      description="The latest change on each recently updated submission."
      className={className}
    >
      {items.length === 0 ? (
        <NoData>No activity yet.</NoData>
      ) : (
        <ul className="flex flex-col">
          {items.map((item) => {
            const caption = activityCaptionFor(item);
            const stage = stageFor(item);
            const when = item.last_activity?.occurred_at ?? item.updated_at;
            const to = isPublished(item)
              ? reportPathFor(item, isBroker)
              : `/submissions/${item.id}`;
            return (
              <li key={item.id} className="border-b border-separator last:border-b-0">
                <Link
                  to={to}
                  className="flex items-center gap-3 rounded-control py-2.5 hover:bg-fill/60"
                >
                  <span
                    aria-hidden
                    className={cx(
                      "flex size-8 shrink-0 items-center justify-center rounded-full",
                      hueClasses[stage.hue].tint,
                      hueClasses[stage.hue].text,
                    )}
                  >
                    <stage.icon className="size-4" strokeWidth={2} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-subheadline text-label">
                      <span className="font-medium">
                        {caption ? caption.label : item.display_status}
                      </span>
                      <span className="text-label-secondary"> · {displayNameOf(item)}</span>
                    </span>
                    {caption?.actorName ? (
                      <span className="block truncate text-footnote text-label-secondary">
                        {caption.actorName}
                      </span>
                    ) : null}
                  </span>
                  <span className="shrink-0 text-right text-footnote text-label-tertiary tabular">
                    {formatDate(when)}, {formatTime(when)}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </ChartCard>
  );
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-busy="true">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        {[0, 1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-28 w-full rounded-card" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Skeleton className="h-72 w-full rounded-card xl:col-span-2" />
        <Skeleton className="h-72 w-full rounded-card" />
      </div>
    </div>
  );
}
