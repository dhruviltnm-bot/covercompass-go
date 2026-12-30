import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Copy } from "lucide-react";
import type { MarketInsightDetail, MarketSource } from "@/api/types";
import { AppShell } from "@/components/layout/AppShell";
import { PageTitle } from "@/components/layout/PageTitle";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { SegmentedControl } from "@/components/Choice";
import { DataTable } from "@/components/Content";
import { Spinner } from "@/components/Spinner";
import { TabCount, Tabs } from "@/components/Tabs";
import { useToast } from "@/components/toastContext";
import { getErrorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/utils";
import { DemoDataPill } from "@/features/market-intelligence/MarketInsightsPage";
import { RateTrendChart } from "@/features/market-intelligence/RateTrendChart";
import {
  DIRECTION,
  MARKET_PATH,
  OUTSIDE,
  PERIODS,
  SOURCE_KIND,
  gbp,
  monthsFrom,
  signed,
} from "@/features/market-intelligence/marketInsightModel";
import { useMarketInsight } from "@/features/market-intelligence/useMarketInsights";
import { QUOTE_COMPARISON_PATH } from "@/features/quote-comparison/placementModel";

/** `/market-intelligence/:marketKey` (2026-11-25): one market's synopsis first, then the detail in tabs. */
export default function MarketInsightPage() {
  const { marketKey = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const months = monthsFrom(params);
  const query = useMarketInsight(marketKey, months);
  const m = query.data;
  return (
    <AppShell title={m?.label ?? "Market Intelligence"}>
      <div className="flex flex-col gap-5">
        <Link
          to={`${MARKET_PATH}?months=${months}`}
          className="inline-flex w-fit items-center gap-1.5 text-footnote font-medium text-label-secondary hover:text-label"
        >
          <ArrowLeft className="size-4" aria-hidden /> All markets
        </Link>
        <PageTitle title={m?.label ?? "Market"} actions={<DemoDataPill />} />
        <SegmentedControl
          label="Quotes from the last"
          options={PERIODS}
          value={`${months}`}
          onValueChange={(value) => setParams({ months: value }, { replace: true })}
          className="self-start"
        />
        {query.isLoading && <Spinner label="Loading the market…" />}
        {query.isError && (
          <Alert tone="danger">{getErrorMessage(query.error, "Could not load this market.")}</Alert>
        )}
        {m && <Insight key={m.key} m={m} />}
      </div>
    </AppShell>
  );
}

type Tab = "quotes" | "sources" | "clients";

function Insight({ m }: { m: MarketInsightDetail }) {
  const [tab, setTab] = useState<Tab>("quotes");
  const showToast = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(m.synopsis.join(" "));
      showToast("Synopsis copied");
    } catch {
      showToast("Could not copy: select the text instead");
    }
  };
  return (
    <>
      <Card className="flex flex-col gap-6 md:p-7">
        <div className="flex flex-col gap-3">
          <p className="text-title-3 leading-snug text-label">{m.synopsis.slice(0, 2).join(" ")}</p>
          {m.synopsis[2] && <p className="text-body text-label-secondary">{m.synopsis[2]}</p>}
          <div>
            <Button size="sm" variant="tinted" leadingIcon={<Copy aria-hidden />} onClick={() => void copy()}>
              Copy synopsis
            </Button>
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-5 border-t border-separator pt-5 lg:grid-cols-4">
          <Figure
            label="Rate change"
            value={m.rate_change === null ? "—" : signed(m.rate_change)}
            caption={
              m.rate_change === null
                ? "Too few quotes"
                : m.previous_rate_change === null
                  ? DIRECTION[m.direction ?? "neutral"].label
                  : `${signed(m.previous_rate_change)} in the ${m.months} months before`
            }
          />
          <Figure
            label="Average premium"
            value={m.average_premium === null ? "—" : gbp(m.average_premium)}
            caption={`${m.quotes} quote${m.quotes === 1 ? "" : "s"}`}
          />
          <Figure
            label="Insurers per quote"
            value={m.insurers_per_risk === null ? "—" : String(m.insurers_per_risk)}
            caption="Average competing"
          />
          <Figure label="Capacity" value={m.capacity} caption={`Market says: ${OUTSIDE[m.outside_signal].toLowerCase()}`} />
        </dl>
      </Card>
      <Card>
        <Tabs<Tab>
          label={m.label}
          className="[&>[role=tablist]]:overflow-y-hidden"
          value={tab}
          onValueChange={setTab}
          tabs={[
            { value: "quotes", label: "What our quotes show", content: <Quotes m={m} /> },
            {
              value: "sources",
              label: (
                <>
                  What the market is saying <TabCount n={m.articles.length} />
                </>
              ),
              content: <Sources m={m} />,
            },
            { value: "clients", label: "For your clients", content: <Points items={m.for_clients} /> },
          ]}
        />
      </Card>
    </>
  );
}

function Figure({ label, value, caption }: { label: string; value: string; caption: string }) {
  return (
    <div>
      <dt className="text-footnote text-label-secondary">{label}</dt>
      <dd className="mt-1 text-title-2 font-bold text-label">{value}</dd>
      <dd className="text-footnote text-label-secondary">{caption}</dd>
    </div>
  );
}

function Quotes({ m }: { m: MarketInsightDetail }) {
  return (
    <div className="flex flex-col gap-8 pt-5">
      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-headline text-label">Rate change over time</h2>
          <p className="text-footnote text-label-secondary">
            Each three months, quotes against the expiring premium. Adjusted where the amount insured changed.
          </p>
        </div>
        <RateTrendChart trend={m.trend} label={`${m.label}: rate change for each three months`} />
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-headline text-label">By industry</h2>
        <DataTable
          caption="Rate change by industry"
          rows={m.by_industry}
          rowKey={(r) => r.industry}
          columns={[
            { key: "industry", header: "Industry", cell: (r) => r.industry },
            { key: "quotes", header: "Quotes", numeric: true, align: "end", cell: (r) => r.quotes },
            { key: "rate", header: "Rate change", numeric: true, align: "end", cell: (r) => (r.rate_change === null ? "Too few" : signed(r.rate_change)) },
          ]}
        />
      </section>
      {m.own_quotes.length > 0 && (
        <section className="flex flex-col gap-3">
          <div>
            <h2 className="text-headline text-label">Your quotes in this market</h2>
            <p className="text-footnote text-label-secondary">
              From your own comparisons. Cover may differ between quotes.
            </p>
          </div>
          <DataTable
            caption="Your quotes in this market"
            rows={m.own_quotes}
            rowKey={(r) => r.placement_id}
            columns={[
              {
                key: "client",
                header: "Client",
                cell: (r) => (
                  <Link to={`${QUOTE_COMPARISON_PATH}/${r.placement_id}`} className="font-medium hover:underline">
                    {r.client_name}
                  </Link>
                ),
              },
              { key: "expiring", header: "Expiring", numeric: true, align: "end", hideBelow: "md", cell: (r) => gbp(r.expiring) },
              { key: "lowest", header: "Lowest quote", numeric: true, align: "end", hideBelow: "md", cell: (r) => gbp(r.lowest) },
              { key: "change", header: "Change", numeric: true, align: "end", cell: (r) => signed(r.change) },
            ]}
          />
        </section>
      )}
    </div>
  );
}

type Kind = "all" | MarketSource["kind"];

function Sources({ m }: { m: MarketInsightDetail }) {
  const [kind, setKind] = useState<Kind>("all");
  const shown = m.articles.filter((a) => kind === "all" || a.kind === kind);
  return (
    <div className="flex flex-col gap-8 pt-5">
      <section className="flex flex-col gap-3">
        <h2 className="text-headline text-label">What&apos;s behind it</h2>
        <List items={m.drivers} />
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-headline text-label">Articles, reports and interviews</h2>
        <SegmentedControl<Kind>
          label="Kind of source"
          className="self-start"
          value={kind}
          onValueChange={setKind}
          options={[
            { value: "all", label: "All" },
            ...(Object.keys(SOURCE_KIND) as MarketSource["kind"][]).map((k) => ({
              value: k,
              label: `${SOURCE_KIND[k]}s`,
            })),
          ]}
        />
        {shown.length ? (
          <ul className="divide-y divide-separator rounded-card border border-separator">
            {shown.map((a) => (
              <li key={a.id} className="px-5 py-4">
                <p className="text-footnote text-label-secondary">
                  {SOURCE_KIND[a.kind]} · {formatDate(a.published_at)} ·{" "}
                  <span className="font-semibold text-orange-text">Example</span>
                </p>
                <p className="mt-0.5 text-headline text-label">{a.title}</p>
                <p className="mt-0.5 text-body text-label-secondary">{a.takeaway}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-body text-label-secondary">None for this market yet.</p>
        )}
      </section>
    </div>
  );
}

function Points({ items }: { items: string[] }) {
  return (
    <div className="flex flex-col gap-3 pt-5">
      <p className="text-footnote text-label-secondary">Ideas for your conversations, not advice.</p>
      <List items={items} />
    </div>
  );
}

function List({ items }: { items: string[] }) {
  return (
    <ul className="flex list-disc flex-col gap-2 pl-5 text-body text-label marker:text-label-tertiary">
      {items.map((i) => (
        <li key={i}>{i}</li>
      ))}
    </ul>
  );
}
