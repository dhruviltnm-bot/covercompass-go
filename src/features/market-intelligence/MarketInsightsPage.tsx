import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ChevronRight, Info } from "lucide-react";
import type { MarketInsight } from "@/api/types";
import { AppShell } from "@/components/layout/AppShell";
import { PageTitle } from "@/components/layout/PageTitle";
import { Alert } from "@/components/Alert";
import { SegmentedControl } from "@/components/Choice";
import { Spinner } from "@/components/Spinner";
import { Tabs } from "@/components/Tabs";
import { cn } from "@/lib/cn";
import { getErrorMessage } from "@/lib/errors";
import { PILL } from "@/features/insurer-matching/insurerMatchingModel";
import { InsurerPerformance } from "@/features/market-intelligence/MarketIntelligencePage";
import {
  DIRECTION,
  MARKET_PATH,
  PERIODS,
  monthsFrom,
  signed,
} from "@/features/market-intelligence/marketInsightModel";
import { useMarketInsights } from "@/features/market-intelligence/useMarketInsights";

type View = "markets" | "insurers";

export function DemoDataPill() {
  return (
    <span className={cn(PILL, "border-amber-200 bg-amber-50 text-amber-800")}>
      <Info className="mr-1 size-3.5" aria-hidden /> Demo market data
    </span>
  );
}

/**
 * `/market-intelligence` for a broker (2026-11-25, project owner): choose a market to see what's
 * being said about it and what our quotes show. The insurer figures (the desk's whole page) are the
 * second tab.
 */
export default function MarketInsightsPage() {
  const [view, setView] = useState<View>("markets");
  return (
    <AppShell title="Market Intelligence">
      <div className="flex flex-col gap-6">
        <PageTitle
          title="Market Intelligence"
          description="Choose a market to see what's being said about it, and what the quotes going through our placement show."
          actions={<DemoDataPill />}
        />
        <Tabs<View>
          label="Market Intelligence"
          className="[&>[role=tablist]]:overflow-y-hidden"
          value={view}
          onValueChange={setView}
          tabs={[
            { value: "markets", label: "Markets", content: <Markets /> },
            {
              value: "insurers",
              label: "Insurer performance",
              content: (
                <div className="flex flex-col gap-6 pt-5">
                  <InsurerPerformance />
                </div>
              ),
            },
          ]}
        />
      </div>
    </AppShell>
  );
}

function Markets() {
  const [params, setParams] = useSearchParams();
  const months = monthsFrom(params);
  const query = useMarketInsights(months);
  return (
    <div className="flex flex-col gap-5 pt-5">
      <SegmentedControl
        label="Quotes from the last"
        options={PERIODS}
        value={`${months}`}
        onValueChange={(value) => setParams({ months: value }, { replace: true })}
        className="self-start"
      />
      {query.isLoading && <Spinner label="Loading the markets…" />}
      {query.isError && (
        <Alert tone="danger">{getErrorMessage(query.error, "Could not load the markets.")}</Alert>
      )}
      {query.data && (
        <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {query.data.items.map((m) => (
            <MarketCard key={m.key} market={m} months={months} />
          ))}
        </ul>
      )}
    </div>
  );
}

function MarketCard({ market: m, months }: { market: MarketInsight; months: number }) {
  const direction = m.direction ? DIRECTION[m.direction] : null;
  const Icon = direction?.icon;
  return (
    <li>
      <Link
        to={`${MARKET_PATH}/${m.key}?months=${months}`}
        className="group flex h-full flex-col gap-3 rounded-card border border-separator bg-bg-elevated p-5 shadow-card transition-colors hover:border-accent"
      >
        <span className="flex items-center justify-between gap-3">
          <span className="text-headline text-label">{m.label}</span>
          <ChevronRight
            className="size-4 text-label-tertiary transition-transform group-hover:translate-x-0.5"
            aria-hidden
          />
        </span>
        <span className="flex items-baseline gap-3">
          <span className="text-title-1 font-bold tabular-nums text-label">
            {m.rate_change === null ? "—" : signed(m.rate_change)}
          </span>
          <span className="inline-flex items-center gap-1.5 text-footnote text-label-secondary">
            {Icon && <Icon className="size-4 self-center" aria-hidden />}
            {direction?.label ?? "Too few quotes for a rate"}
          </span>
        </span>
        <span className="text-footnote text-label-secondary">{m.synopsis[0]}</span>
        <span className="mt-auto text-footnote text-label-secondary">
          {m.quotes} quote{m.quotes === 1 ? "" : "s"} · {m.sources} sources
        </span>
      </Link>
    </li>
  );
}
