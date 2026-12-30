import { useState } from "react";
import { ChevronRight, FileText } from "lucide-react";
import type { CoverCheck, CoverGap, CoverResult, CoverRow } from "@/api/types";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { DataTable, type DataTableColumn } from "@/components/Content";
import { EmptyState } from "@/components/EmptyState";
import { Inspector } from "@/components/Overlay";
import { TabCount, Tabs } from "@/components/Tabs";
import { cn } from "@/lib/cn";
import { money } from "@/lib/coverAdequacy";
import { formatBytes, formatDate } from "@/lib/utils";
import {
  ROW_STATUS,
  TOP_GAPS,
  bandColours,
  gapDot,
  gapFigures,
  pointsLabel,
  summarySentence,
} from "@/features/cover-adequacy/coverModel";

/** The headline: the Cover Adequacy Score, its band and one sentence. Laid out like the risk page's score panel. */
export function CoverScorePanel({ result }: { result: CoverResult }) {
  const c = bandColours(result.band?.tone);
  const circumference = 2 * Math.PI * 42;
  return (
    <div className="flex flex-col gap-6 px-5 py-8 sm:flex-row sm:items-center md:px-6">
      <svg aria-hidden viewBox="0 0 100 100" className="size-32 shrink-0 -rotate-90">
        <circle cx="50" cy="50" r="42" fill="none" strokeWidth="9" className={c.track} />
        <circle
          cx="50"
          cy="50"
          r="42"
          fill="none"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - result.total / 100)}
          className={c.stroke}
        />
      </svg>
      <div className="min-w-0 space-y-2">
        <p className="text-caption font-semibold uppercase tracking-[0.08em] text-label-secondary">
          Cover Adequacy Score
        </p>
        <p className="flex items-baseline gap-2">
          <span className="text-[3rem] font-bold leading-none tracking-[-0.03em] tabular-nums text-label">
            {result.total}
          </span>
          <span className="text-title-3 font-semibold text-label-tertiary">/ 100</span>
        </p>
        {result.band && (
          <span className={cn("inline-flex items-center gap-2 rounded-control border px-3 py-1 text-callout font-semibold", c.pill)}>
            {result.band.label}
          </span>
        )}
        <p className="text-body text-label-secondary">{summarySentence(result)}</p>
      </div>
    </div>
  );
}

type Tab = "gaps" | "held" | "how" | "documents";

/** Below the score: the gaps first, with the rest a tab away. */
export function CoverDetail({ check, result }: { check: CoverCheck; result: CoverResult }) {
  const [tab, setTab] = useState<Tab>("gaps");
  return (
    <Card>
      <Tabs<Tab>
        label="Cover check"
        className="[&>[role=tablist]]:overflow-y-hidden"
        value={tab}
        onValueChange={setTab}
        tabs={[
          {
            value: "gaps",
            label: (
              <>
                Cover Gaps <TabCount n={result.gaps.length} />
              </>
            ),
            content: <Gaps gaps={result.gaps} />,
          },
          { value: "held", label: "Cover held", content: <CoverHeld rows={result.rows} check={check} /> },
          { value: "how", label: "How it's scored", content: <HowScored result={result} /> },
          { value: "documents", label: "Documents", content: <Documents check={check} /> },
        ]}
      />
    </Card>
  );
}

function Gaps({ gaps }: { gaps: CoverGap[] }) {
  const [showAll, setShowAll] = useState(false);
  const [viewing, setViewing] = useState<CoverGap | null>(null);
  if (!gaps.length)
    return <EmptyState title="No cover gaps found" description="Everything we looked for is in place." />;
  const shown = showAll ? gaps : gaps.slice(0, TOP_GAPS);
  return (
    <div className="flex flex-col gap-4 pt-5">
      <p className="text-footnote text-label-secondary">
        A prompt for your conversation with the client, not advice.
      </p>
      <ul className="divide-y divide-separator rounded-card border border-separator">
        {shown.map((g) => (
          <li key={g.key}>
            <button
              type="button"
              onClick={() => setViewing(g)}
              className="flex w-full items-center gap-4 px-5 py-4 text-left hover:bg-fill/50"
            >
              <span aria-hidden className={cn("size-2 shrink-0 rounded-full", gapDot(g.kind))} />
              <span className="min-w-0 flex-1">
                <span className="block text-headline text-label">{g.title}</span>
                <span className="block text-footnote text-label-secondary">
                  {gapFigures(g) ?? g.description}
                </span>
              </span>
              <span className="shrink-0 text-right text-footnote text-label-secondary">
                Closing it could add
                <span className="block text-headline text-label">{pointsLabel(g.points)}</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-label-tertiary" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      {gaps.length > TOP_GAPS && (
        <div>
          <Button variant="plain" onClick={() => setShowAll((v) => !v)}>
            {showAll ? "Show fewer" : `Show all ${gaps.length} gaps`}
          </Button>
        </div>
      )}
      <Inspector open={viewing !== null} onOpenChange={(o) => !o && setViewing(null)} title={viewing?.title ?? ""}>
        {viewing && (
          <dl className="flex flex-col gap-5">
            <Fact label="What this covers">{viewing.description}</Fact>
            <Fact label="Held now">
              {viewing.kind === "missing"
                ? "Not found in the policies uploaded"
                : [ROW_STATUS[viewing.kind], viewing.limit !== null && money(viewing.limit)].filter(Boolean).join(" · ")}
            </Fact>
            {viewing.minimum !== null && <Fact label="Recommended minimum">{money(viewing.minimum)}</Fact>}
            <Fact label="Effect on the score">
              Takes off {pointsLabel(viewing.points)}. Closing it could add the same back.
            </Fact>
            <Fact label="You could ask">{viewing.ask}</Fact>
          </dl>
        )}
      </Inspector>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-footnote font-medium text-label-secondary">{label}</dt>
      <dd className="mt-1 text-body text-label">{children}</dd>
    </div>
  );
}

const HELD_COLUMNS: DataTableColumn<CoverRow>[] = [
  { key: "cover", header: "Cover", cell: (r) => <span className="font-medium">{r.label}</span> },
  {
    key: "status",
    header: "Status",
    cell: (r) => (
      <span className="inline-flex items-center gap-2 whitespace-nowrap">
        <span aria-hidden className={cn("size-2 rounded-full", r.status === "held" ? "bg-green" : gapDot(r.status))} />
        {ROW_STATUS[r.status]}
      </span>
    ),
  },
  { key: "insurer", header: "Insurer", hideBelow: "md", cell: (r) => r.insurer || "—" },
  { key: "limit", header: "Limit held", align: "end", numeric: true, cell: (r) => (r.limit === null ? "—" : money(r.limit)) },
  { key: "minimum", header: "Recommended minimum", align: "end", numeric: true, hideBelow: "md", cell: (r) => (r.minimum === null ? "Not checked" : money(r.minimum)) },
  { key: "expiry", header: "Expires", hideBelow: "lg", cell: (r) => (r.expiry_date ? formatDate(r.expiry_date) : "—") },
];

function CoverHeld({ rows, check }: { rows: CoverRow[]; check: CoverCheck }) {
  const expected = new Set(rows.map((r) => r.key));
  const extra = check.policies.filter((p) => !p.cover || !expected.has(p.cover));
  return (
    <div className="flex flex-col gap-3 pt-5">
      <DataTable caption="Cover held against cover expected" columns={HELD_COLUMNS} rows={rows} rowKey={(r) => r.key} />
      {extra.length > 0 && (
        <p className="text-footnote text-label-secondary">
          {extra.length} other cover{extra.length === 1 ? "" : "s"} held that {extra.length === 1 ? "doesn't" : "don't"} affect the score.
        </p>
      )}
    </div>
  );
}

function HowScored({ result }: { result: CoverResult }) {
  return (
    <div className="flex flex-col gap-4 pt-5">
      <p className="text-body text-label-secondary">
        The score starts at 100. A cover that&apos;s missing, expired or not started loses all of its
        points. A limit that&apos;s too low loses some, depending on how far short it is.
      </p>
      <dl className="divide-y divide-separator rounded-card border border-separator">
        <Line label="Starting score" value="100" />
        {result.gaps.map((g) => (
          <Line key={g.key} label={g.title} value={g.points ? `−${g.points}` : "under −1"} />
        ))}
        <Line label="Cover Adequacy Score" value={String(result.total)} strong />
      </dl>
      <p className="text-footnote text-label-secondary">
        Placeholder scoring, still to be agreed. Rules version {result.rules_version}, scored{" "}
        {formatDate(result.scored_on)}.
      </p>
    </div>
  );
}

function Line({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={cn("flex items-center justify-between gap-4 px-5 py-3 text-body text-label", strong && "font-semibold")}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}

function Documents({ check }: { check: CoverCheck }) {
  return (
    <ul className="mt-5 divide-y divide-separator rounded-card border border-separator">
      {check.documents.map((d) => (
        <li key={d.id} className="flex items-center gap-3 px-5 py-3 text-body text-label">
          <FileText className="size-4 shrink-0 text-label-secondary" aria-hidden />
          <span className="min-w-0 flex-1 truncate">{d.name}</span>
          <span className="text-footnote text-label-secondary">{formatBytes(d.size_bytes)}</span>
        </li>
      ))}
    </ul>
  );
}
