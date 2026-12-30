import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertTriangle, BookOpen, Check, Radar, RefreshCw, Star } from "lucide-react";
import type { InsurerMatch } from "@/api/types";
import { AppShell } from "@/components/layout/AppShell";
import { PageTitle } from "@/components/layout/PageTitle";
import { Tabs, TabCount } from "@/components/Tabs";
import { Select } from "@/components/Select";
import { Button } from "@/components/Button";
import { Spinner } from "@/components/Spinner";
import { Alert } from "@/components/Alert";
import { EmptyState } from "@/components/EmptyState";
import { SegmentedControl } from "@/components/Choice";
import { useToast } from "@/components/toastContext";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/utils";
import { useClients } from "@/features/clients/useClients";
import { CLIENTS_PATH, industryLabel, revenueBandLabel } from "@/features/clients/clientModel";
import { AppetiteGuidesPanel } from "@/features/insurer-matching/AppetiteGuidesPanel";
import { useAppetiteGuides, useInsurerMatches, useRunInsurerMatching, useSetShortlisted } from "@/features/insurer-matching/useInsurerMatching";
import { CONFIDENCE_META, PANEL, PILL, initialsOf, scoreTone } from "@/features/insurer-matching/insurerMatchingModel";

type View = "matches" | "guides";

/**
 * `/insurer-matching` (2026-11-13), from the existing Cover Compass's Insurer Matching and Appetite
 * Guides: choose a client and score them against every insurer's appetite guide. Scores come from
 * rules the broker can read (sector, cover, premium, claims record, regions, exclusions), not a guess.
 */
export default function InsurerMatchingPage() {
  const [params, setParams] = useSearchParams();
  const view: View = params.get("view") === "guides" ? "guides" : "matches";
  const guides = useAppetiteGuides();
  const guideCount = guides.data?.items.filter((g) => g.status === "processed").length ?? 0;

  return (
    <AppShell title="Insurer Matching">
      <div className="flex flex-col gap-6">
        <PageTitle
          title="Insurer Matching"
          description="Find the insurers whose appetite best fits each client, scored against their appetite guides. Every score shows its reasons."
        />
        <Tabs<View>
          label="Insurer Matching"
          value={view}
          onValueChange={(next) => {
            const nextParams = new URLSearchParams(params);
            if (next === "guides") nextParams.set("view", "guides");
            else nextParams.delete("view");
            setParams(nextParams, { replace: true });
          }}
          tabs={[
            { value: "matches", label: "Find matches", content: <FindMatches guideCount={guideCount} /> },
            {
              value: "guides",
              label: (
                <>
                  Appetite guides <TabCount n={guideCount} />
                </>
              ),
              content: <AppetiteGuidesPanel />,
            },
          ]}
        />
      </div>
    </AppShell>
  );
}

function FindMatches({ guideCount }: { guideCount: number }) {
  const [params, setParams] = useSearchParams();
  const clients = useClients();
  const clientId = params.get("client");
  const client = clients.data?.items.find((c) => c.id === clientId) ?? null;
  const matches = useInsurerMatches(client?.id ?? null);
  const run = useRunInsurerMatching();
  const showToast = useToast();

  const options = useMemo(
    () =>
      [...(clients.data?.items ?? [])]
        .sort((a, b) => a.client_name.localeCompare(b.client_name))
        .map((c) => ({ value: c.id, label: [c.client_name, industryLabel(c.industry)].filter(Boolean).join(" · ") })),
    [clients.data],
  );

  const choose = (id: string) => {
    const next = new URLSearchParams(params);
    if (id) next.set("client", id);
    else next.delete("client");
    setParams(next, { replace: true });
  };

  const result = matches.data ?? null;
  const shortlisted = result?.matches.filter((m) => m.shortlisted) ?? [];

  const runMatching = () =>
    client &&
    run.mutate(client.id, {
      onSuccess: (r) => showToast(`Found ${r.matches.length} matches from ${r.guides_analysed} appetite guides`),
    });

  return (
    <div className="flex flex-col gap-6">
      <section className={cn(PANEL, "p-6")}>
        <div className="flex flex-wrap items-end gap-4">
          <Select
            label="Client"
            containerClassName="min-w-[16rem] flex-1"
            placeholder={clients.isLoading ? "Loading clients…" : "Choose a client"}
            options={options}
            value={client?.id ?? ""}
            onChange={(e) => choose(e.target.value)}
          />
          <Button
            leadingIcon={result ? <RefreshCw aria-hidden /> : <Radar aria-hidden />}
            disabled={!client || guideCount === 0}
            loading={run.isPending}
            onClick={runMatching}
          >
            {result ? "Run again" : "Find matches"}
          </Button>
        </div>
        {guideCount === 0 && !clients.isLoading && (
          <p className="mt-3 text-xs text-slate-500">Add an appetite guide first: matching scores clients against them.</p>
        )}
        {client && (
          <dl className="mt-5 grid gap-x-6 gap-y-3 border-t border-slate-100 pt-5 text-xs sm:grid-cols-3 xl:grid-cols-6">
            <Fact label="Industry" value={industryLabel(client.industry)} />
            <Fact label="Cover needed" value={client.coverage_type} />
            <Fact label="Revenue" value={revenueBandLabel(client.revenue_band)} />
            <Fact
              label="Current premium"
              value={client.current_premium_total ? `£${client.current_premium_total.toLocaleString("en-GB")}` : null}
            />
            <Fact
              label="Claims record"
              value={client.claims_free === true ? "Claims free" : client.claims_free === false ? "Recent claims" : null}
            />
            <Fact label="Trades in" value={client.geographies.length ? client.geographies.join(", ") : "UK"} />
          </dl>
        )}
        {client && (
          <p className="mt-4 text-xs text-slate-500">
            Missing details score as neutral.{" "}
            <Link to={CLIENTS_PATH} className="font-medium text-accent-text hover:underline">
              Fill them in under Client Management
            </Link>{" "}
            for sharper matches.
          </p>
        )}
      </section>

      {run.isError && <Alert tone="danger">{getErrorMessage(run.error, "Could not run the match.")}</Alert>}
      {matches.isError && <Alert tone="danger">{getErrorMessage(matches.error, "Could not load the matches.")}</Alert>}
      {client && matches.isLoading && <Spinner label="Loading matches…" />}

      {!client && (
        <EmptyState
          icon={Radar}
          title="Choose a client to match"
          description="Their industry, cover, premium, claims record and regions are scored against every appetite guide."
        />
      )}

      {client && result === null && !matches.isLoading && (
        <EmptyState
          icon={Radar}
          title="Not matched yet"
          description={`Choose Find matches to score ${client.client_name} against ${guideCount} appetite guides.`}
        />
      )}

      {result && (
        <>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900">
              {result.matches.length} {result.matches.length === 1 ? "match" : "matches"} for {result.client_name}
            </h2>
            <span className="text-xs text-slate-500">
              {result.guides_analysed} appetite guides · {formatDateTime(result.analysed_at)}
            </span>
          </div>
          {shortlisted.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/60 px-4 py-3 text-xs text-amber-900">
              <Star className="size-4 fill-amber-400 text-amber-500" aria-hidden />
              <span className="font-semibold">Shortlist:</span>
              {shortlisted.map((m) => m.underwriter_name).join(", ")}
            </div>
          )}
          {result.matches.length === 0 ? (
            <EmptyState
              title="No suitable insurers"
              description="None of the appetite guides fits this client. Add more guides or check the client's details."
            />
          ) : (
            <div className="grid gap-4 xl:grid-cols-2">
              {result.matches.map((match, index) => (
                <MatchCard key={match.guide_id} match={match} rank={index + 1} clientId={result.client_id} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{label}</dt>
      <dd className={cn("mt-0.5", value ? "font-medium text-slate-800" : "text-slate-400")}>{value || "Not set"}</dd>
    </div>
  );
}

type CardView = "overview" | "fit" | "approach";

function MatchCard({ match, rank, clientId }: { match: InsurerMatch; rank: number; clientId: string }) {
  const [view, setView] = useState<CardView>("overview");
  const shortlist = useSetShortlisted();
  const tone = scoreTone(match.match_score);
  const confidence = CONFIDENCE_META[match.confidence];
  const fit: [string, number][] = [
    ["Industry fit", match.alignment.industry_fit],
    ["Cover fit", match.alignment.coverage_fit],
    ["Premium fit", match.alignment.revenue_alignment],
    ["Risk appetite", match.alignment.risk_appetite_match],
    ["Regions", match.alignment.geographic_match],
  ];

  return (
    <article className={cn(PANEL, "flex flex-col")}>
      <div className="flex items-start gap-4 border-b border-slate-100 p-5">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-sm font-semibold text-white">
          {initialsOf(match.underwriter_name)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-slate-400">#{rank}</span>
            <h3 className="truncate text-sm font-bold text-slate-900">{match.underwriter_name}</h3>
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <span className={cn(PILL, confidence.className)}>{confidence.label}</span>
            <span className={cn(PILL, "border-slate-200 text-slate-600")}>{match.coverage_category}</span>
          </div>
        </div>
        <div className="text-right">
          <div className={cn("text-2xl font-bold tabular-nums", tone.text)}>{match.match_score}%</div>
          <div className="text-[11px] text-slate-400">Match</div>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-4 p-5">
        <SegmentedControl<CardView>
          label={`${match.underwriter_name} details`}
          value={view}
          onValueChange={setView}
          options={[
            { value: "overview", label: "Overview" },
            { value: "fit", label: "Appetite fit" },
            { value: "approach", label: "Approach" },
          ]}
        />
        {view === "overview" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <ReasonList title="Strengths" items={match.reasons} empty="No particular strengths." good />
            <ReasonList title="Considerations" items={match.concerns} empty="Nothing to watch." />
          </div>
        )}
        {view === "fit" && (
          <ul className="flex flex-col gap-3">
            {fit.map(([label, value]) => (
              <li key={label}>
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-700">{label}</span>
                  <span className="font-mono text-slate-500">{value}%</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div className={cn("h-full rounded-full", scoreTone(value).bar)} style={{ width: `${value}%` }} />
                </div>
              </li>
            ))}
          </ul>
        )}
        {view === "approach" && <p className="text-sm leading-6 text-slate-700">{match.recommended_approach}</p>}
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-5 py-3">
        <Link
          to={`/insurer-matching?view=guides&q=${encodeURIComponent(match.underwriter_name)}`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-accent-text hover:underline"
        >
          <BookOpen className="size-3.5" aria-hidden /> View appetite guide
        </Link>
        <Button
          size="sm"
          variant={match.shortlisted ? "tinted" : "secondary"}
          leadingIcon={<Star className={cn(match.shortlisted && "fill-current")} aria-hidden />}
          loading={shortlist.isPending && shortlist.variables?.guideId === match.guide_id}
          onClick={() => shortlist.mutate({ clientId, guideId: match.guide_id, shortlisted: !match.shortlisted })}
        >
          {match.shortlisted ? "Shortlisted" : "Add to shortlist"}
        </Button>
      </div>
    </article>
  );
}

function ReasonList({ title, items, empty, good = false }: { title: string; items: string[]; empty: string; good?: boolean }) {
  const Icon = good ? Check : AlertTriangle;
  return (
    <div>
      <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{title}</h4>
      {items.length === 0 ? (
        <p className="mt-2 text-xs text-slate-400">{empty}</p>
      ) : (
        <ul className="mt-2 flex flex-col gap-1.5">
          {items.map((item) => (
            <li key={item} className="flex gap-2 text-xs leading-5 text-slate-700">
              <Icon className={cn("mt-0.5 size-3.5 shrink-0", good ? "text-emerald-600" : "text-amber-600")} aria-hidden />
              {item}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
