import { useMemo, useState } from "react";
import { Award, Info, Trophy } from "lucide-react";
import type { AppetiteGuide, MarketIntelligenceRow } from "@/api/types";
import { AppShell } from "@/components/layout/AppShell";
import { PageTitle } from "@/components/layout/PageTitle";
import { Tabs } from "@/components/Tabs";
import { Select } from "@/components/Select";
import { TextField } from "@/components/TextField";
import { Button } from "@/components/Button";
import { Spinner } from "@/components/Spinner";
import { Alert } from "@/components/Alert";
import { EmptyState } from "@/components/EmptyState";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";
import { PANEL, PILL, RISK_APPETITE_META } from "@/features/insurer-matching/insurerMatchingModel";
import { useAppetiteGuides } from "@/features/insurer-matching/useInsurerMatching";
import { useMarketIntelligence } from "@/features/market-intelligence/useMarketIntelligence";

type View = "overview" | "by-type" | "leaders" | "appetite";

const money = (n: number) => `£${Math.round(n).toLocaleString("en-GB")}`;

/**
 * Win rate colour. The original painted every rate green, amber or red, so most of the table read as
 * an alarm (2026-11-23). A win rate isn't a fault: the bar is one calm blue, and only a strong rate
 * (70%+) is picked out in green.
 */
function winTone(rate: number): { text: string; bar: string } {
  if (rate >= 70) return { text: "font-semibold text-emerald-700", bar: "bg-emerald-500" };
  return { text: "text-slate-800", bar: "bg-sky-500" };
}

/** Only the top of the class is picked out (gold for first); the rest are plain. */
function rankClass(rank: number): string {
  if (rank === 1) return "border-amber-300 bg-amber-50 text-amber-800";
  if (rank <= 3) return "border-slate-300 bg-white text-slate-900";
  return "border-transparent bg-transparent text-slate-500";
}

/**
 * `/market-intelligence` (2026-11-13), from the existing Cover Compass's Market Intelligence: how
 * each insurer performs by class and industry (placements, win and quote rates, premiums, response
 * times), filtered by class, industry and premium. The demo's figures are made up and say so.
 */
export default function MarketIntelligencePage() {
  const query = useMarketIntelligence();
  return (
    <AppShell title="Market Intelligence">
      <div className="flex flex-col gap-6">
        <PageTitle
          title="Market Intelligence"
          description={
            query.data
              ? `How insurers perform across ${query.data.data_points.toLocaleString("en-GB")} placements over the last ${query.data.period_months} months.`
              : "How insurers perform across the market."
          }
          actions={
            <span className={cn(PILL, "border-amber-200 bg-amber-50 text-amber-800")}>
              <Info className="mr-1 size-3.5" aria-hidden /> Demo market data
            </span>
          }
        />
        <InsurerPerformance />
      </div>
    </AppShell>
  );
}

/** The filters and figures, without the page around them: also a tab of the broker's page (2026-11-25). */
export function InsurerPerformance() {
  const query = useMarketIntelligence();
  const guides = useAppetiteGuides();
  const [view, setView] = useState<View>("overview");
  const [policyType, setPolicyType] = useState("");
  const [industry, setIndustry] = useState("");
  const [minPremium, setMinPremium] = useState("");
  const [maxPremium, setMaxPremium] = useState("");

  const rows = useMemo(() => query.data?.rows ?? [], [query.data]);
  const policyTypes = useMemo(() => [...new Set(rows.map((r) => r.policy_type))], [rows]);
  const industries = useMemo(() => [...new Set(rows.map((r) => r.industry))].sort(), [rows]);

  const filtered = useMemo(() => {
    const min = Number(minPremium) || 0;
    const max = Number(maxPremium) || Infinity;
    return rows.filter(
      (r) =>
        (!policyType || r.policy_type === policyType) &&
        (!industry || r.industry === industry) &&
        r.avg_premium >= min &&
        r.avg_premium <= max,
    );
  }, [rows, policyType, industry, minPremium, maxPremium]);

  const filtersOn = Boolean(policyType || industry || minPremium || maxPremium);
  const clear = () => {
    setPolicyType("");
    setIndustry("");
    setMinPremium("");
    setMaxPremium("");
  };

  return (
    <>
        <section className={cn(PANEL, "p-5")}>
          <div className="grid items-end gap-4 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_10rem_10rem_auto]">
            <Select
              label="Class of business"
              value={policyType}
              onChange={(e) => setPolicyType(e.target.value)}
              options={[{ value: "", label: "All classes" }, ...policyTypes.map((t) => ({ value: t, label: t }))]}
            />
            <Select
              label="Industry"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              options={[{ value: "", label: "All industries" }, ...industries.map((i) => ({ value: i, label: i }))]}
            />
            <TextField label="Min premium (£)" type="number" min={0} inputMode="numeric" value={minPremium} onChange={(e) => setMinPremium(e.target.value)} placeholder="0" />
            <TextField label="Max premium (£)" type="number" min={0} inputMode="numeric" value={maxPremium} onChange={(e) => setMaxPremium(e.target.value)} placeholder="No limit" />
            <Button variant="secondary" disabled={!filtersOn} onClick={clear}>
              Clear filters
            </Button>
          </div>
        </section>

        {query.isLoading && <Spinner label="Loading market data…" />}
        {query.isError && <Alert tone="danger">{getErrorMessage(query.error, "Could not load the market data.")}</Alert>}
        {query.data && (
          <Tabs<View>
            label="Market Intelligence"
            value={view}
            onValueChange={setView}
            tabs={[
              { value: "overview", label: "Overview", content: <Overview rows={filtered} /> },
              { value: "by-type", label: "By class", content: <ByType rows={filtered} /> },
              { value: "leaders", label: "Top performers", content: <Leaders rows={filtered} /> },
              {
                value: "appetite",
                label: "Appetite insights",
                content: <AppetiteInsights guides={guides.data?.items ?? []} industry={industry} loading={guides.isLoading} />,
              },
            ]}
          />
        )}
    </>
  );
}

function NoData() {
  return <EmptyState title="No market data matches" description="Try a different class, industry or premium range." />;
}

function Kpi({ label, value, caption }: { label: string; value: string; caption: string }) {
  return (
    <div className={cn(PANEL, "p-5")}>
      <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</span>
      <div className="mt-3 text-2xl font-bold text-slate-900">{value}</div>
      <div className="mt-0.5 text-xs text-slate-400">{caption}</div>
    </div>
  );
}

function WinRate({ rate }: { rate: number }) {
  const tone = winTone(rate);
  return (
    <div className="flex min-w-[7rem] items-center gap-2">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
        <div className={cn("h-full rounded-full", tone.bar)} style={{ width: `${Math.min(100, rate)}%` }} />
      </div>
      <span className={cn("w-12 text-right font-mono text-xs font-semibold", tone.text)}>{rate.toFixed(1)}%</span>
    </div>
  );
}

function Overview({ rows }: { rows: MarketIntelligenceRow[] }) {
  if (!rows.length) return <NoData />;
  const placements = rows.reduce((s, r) => s + r.total_placements, 0);
  const weighted = (pick: (r: MarketIntelligenceRow) => number) => rows.reduce((s, r) => s + pick(r) * r.total_placements, 0) / placements;
  const shown = [...rows].sort((a, b) => b.total_placements - a.total_placements).slice(0, 25);
  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Placements" value={placements.toLocaleString("en-GB")} caption={`${rows.length} insurer, class and industry groups`} />
        <Kpi label="Average win rate" value={`${weighted((r) => r.win_rate_percentage).toFixed(1)}%`} caption="Weighted by placements" />
        <Kpi label="Average premium" value={money(weighted((r) => r.avg_premium))} caption="Weighted by placements" />
        <Kpi label="Average response" value={`${weighted((r) => r.avg_response_days).toFixed(1)} days`} caption="From submission to terms" />
      </div>
      <section className={cn(PANEL, "overflow-hidden")}>
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-sm font-bold text-slate-900">Market activity</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            The {shown.length} busiest groups{rows.length > shown.length ? ` of ${rows.length}` : ""}; rank is within the class
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500">
                <th className="px-6 py-3">Insurer</th>
                <th className="px-4 py-3">Class · industry</th>
                <th className="px-4 py-3">Rank</th>
                <th className="px-4 py-3">Win rate</th>
                <th className="px-4 py-3 text-right">Quote rate</th>
                <th className="px-4 py-3 text-right">Avg premium</th>
                <th className="px-4 py-3 text-right">Placements</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {shown.map((r) => (
                <tr key={`${r.underwriter_name}-${r.policy_type}-${r.industry}`} className="hover:bg-slate-50/60">
                  <td className="px-6 py-3 font-medium text-slate-900">{r.underwriter_name}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {r.policy_type} · {r.industry}
                  </td>
                  <td className="px-4 py-3">
                    <span className={cn(PILL, "font-mono", rankClass(r.competitiveness_ranking))}>#{r.competitiveness_ranking}</span>
                  </td>
                  <td className="px-4 py-3">
                    <WinRate rate={r.win_rate_percentage} />
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-slate-700">{r.quote_rate_percentage.toFixed(1)}%</td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-slate-700">{money(r.avg_premium)}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-slate-700">{r.total_placements}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function ByType({ rows }: { rows: MarketIntelligenceRow[] }) {
  if (!rows.length) return <NoData />;
  const types = [...new Set(rows.map((r) => r.policy_type))];
  return (
    <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
      {types.map((type) => {
        const inType = rows.filter((r) => r.policy_type === type).sort((a, b) => a.competitiveness_ranking - b.competitiveness_ranking);
        const insurers = new Set(inType.map((r) => r.underwriter_name)).size;
        return (
          <section key={type} className={cn(PANEL, "overflow-hidden")}>
            <div className="flex items-baseline justify-between border-b border-slate-200 px-5 py-3.5">
              <h2 className="text-sm font-bold text-slate-900">{type}</h2>
              <span className="text-xs text-slate-500">
                {insurers} {insurers === 1 ? "insurer" : "insurers"}
              </span>
            </div>
            <ul className="divide-y divide-slate-100">
              {inType.slice(0, 5).map((r, i) => (
                <li key={`${r.underwriter_name}-${r.industry}`} className="flex items-center gap-3 px-5 py-3">
                  <span className="w-5 text-center">
                    {i === 0 ? <Trophy className="mx-auto size-4 text-amber-500" aria-label="Top in class" /> : <span className="font-mono text-xs text-slate-400">{i + 1}</span>}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-semibold text-slate-900">{r.underwriter_name}</span>
                    <span className="block truncate text-[11px] text-slate-500">
                      {r.industry} · {money(r.avg_premium)} avg
                    </span>
                  </span>
                  <span className={cn("font-mono text-xs font-semibold", winTone(r.win_rate_percentage).text)}>{r.win_rate_percentage.toFixed(1)}%</span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function Leaders({ rows }: { rows: MarketIntelligenceRow[] }) {
  if (!rows.length) return <NoData />;
  const leaders = rows
    .filter((r) => r.competitiveness_ranking <= 3)
    .sort((a, b) => b.win_rate_percentage - a.win_rate_percentage || b.total_placements - a.total_placements)
    .slice(0, 10);
  const medal = ["bg-amber-400 text-white", "bg-slate-300 text-slate-800", "bg-orange-300 text-orange-950"];
  return (
    <section className={cn(PANEL, "overflow-hidden")}>
      <div className="border-b border-slate-200 px-6 py-4">
        <h2 className="text-sm font-bold text-slate-900">Market leaders</h2>
        <p className="mt-0.5 text-xs text-slate-500">Insurers in the top three of their class, by win rate</p>
      </div>
      <ol className="divide-y divide-slate-100">
        {leaders.map((r, i) => (
          <li key={`${r.underwriter_name}-${r.policy_type}-${r.industry}`} className="flex flex-wrap items-center gap-4 px-6 py-4">
            <span
              className={cn(
                "flex size-8 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold",
                medal[i] ?? "bg-slate-100 text-slate-600",
              )}
            >
              {i + 1}
            </span>
            <span className="min-w-[12rem] flex-1">
              <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                {r.underwriter_name}
                <span className={cn(PILL, rankClass(r.competitiveness_ranking))}>
                  <Award className="mr-1 size-3" aria-hidden />#{r.competitiveness_ranking} in {r.policy_type}
                </span>
              </span>
              <span className="text-xs text-slate-500">{r.industry}</span>
            </span>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs sm:grid-cols-5">
              <Stat label="Win rate" value={`${r.win_rate_percentage.toFixed(1)}%`} className={winTone(r.win_rate_percentage).text} />
              <Stat label="Quote rate" value={`${r.quote_rate_percentage.toFixed(1)}%`} />
              <Stat label="Avg premium" value={money(r.avg_premium)} />
              <Stat label="Placements" value={String(r.total_placements)} />
              <Stat label="Response" value={`${r.avg_response_days} days`} />
            </dl>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Stat({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div>
      <dt className="text-[11px] text-slate-400">{label}</dt>
      <dd className={cn("font-mono font-semibold text-slate-800", className)}>{value}</dd>
    </div>
  );
}

/** Which insurers' appetite guides target each sector, and how broad their appetite is. */
function AppetiteInsights({ guides, industry, loading }: { guides: AppetiteGuide[]; industry: string; loading: boolean }) {
  if (loading) return <Spinner label="Loading appetite guides…" />;
  const read = guides.filter((g) => g.status === "processed" && g.data);
  if (!read.length) return <EmptyState title="No appetite guides yet" description="Add appetite guides under Insurer Matching to see who targets what." />;

  const bySector = new Map<string, Set<string>>();
  for (const g of read) {
    for (const sector of g.data?.target_sectors ?? []) {
      bySector.set(sector, (bySector.get(sector) ?? new Set()).add(g.underwriter_name));
    }
  }
  const term = industry.split(/[\s/]+/)[0]?.toLowerCase() ?? "";
  const sectors = [...bySector.entries()]
    .filter(([sector]) => !term || sector.toLowerCase().includes(term))
    .sort((a, b) => b[1].size - a[1].size || a[0].localeCompare(b[0]));
  const counts = { conservative: 0, moderate: 0, aggressive: 0 };
  for (const g of read) if (g.data?.risk_appetite) counts[g.data.risk_appetite] += 1;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <section className={cn(PANEL, "overflow-hidden")}>
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-sm font-bold text-slate-900">Who targets which sector</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            From {read.length} appetite guides{industry ? `, filtered to ${industry}` : ""}
          </p>
        </div>
        {sectors.length === 0 ? (
          <p className="px-6 py-8 text-center text-xs text-slate-500">No appetite guide targets {industry} by name.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {sectors.map(([sector, insurers]) => (
              <li key={sector} className="flex flex-wrap items-center gap-3 px-6 py-3">
                <span className="w-48 shrink-0 text-xs font-semibold text-slate-900">{sector}</span>
                <span className="flex flex-1 flex-wrap gap-1.5">
                  {[...insurers].sort().map((name) => (
                    <span key={name} className={cn(PILL, "border-slate-200 text-slate-700")}>
                      {name}
                    </span>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className={cn(PANEL, "overflow-hidden")}>
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-sm font-bold text-slate-900">Appetite across the market</h2>
          <p className="mt-0.5 text-xs text-slate-500">How willing insurers are to take on harder risks</p>
        </div>
        <ul className="flex flex-col gap-4 p-6">
          {(Object.keys(counts) as (keyof typeof counts)[]).map((key) => (
            <li key={key}>
              <div className="flex justify-between text-xs">
                <span className={cn(PILL, RISK_APPETITE_META[key].className)}>{RISK_APPETITE_META[key].label}</span>
                <span className="font-mono text-slate-500">{counts[key]}</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-sky-500" style={{ width: `${(counts[key] / read.length) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
