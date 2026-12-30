import { Link } from "react-router-dom";
import { Activity, Building2, FileText, Landmark, LineChart, Store, Trophy, Users } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PageTitle } from "@/components/layout/PageTitle";
import { Spinner } from "@/components/Spinner";
import { Alert } from "@/components/Alert";
import { FigureTile, KeyFigure, SectionTitle } from "@/components/Heading";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";
import { PANEL } from "@/features/insurer-matching/insurerMatchingModel";
import { BarList, VolumeChart } from "@/features/dashboard/analytics/charts";
import { usePlatformAnalytics } from "@/features/admin/useBrokerAccounts";
import { TIER_LABEL, accountPath, formatPounds } from "@/features/admin/adminModel";

/** "18 Nov" from "2026-11-18". */
function dayLabel(date: string): string {
  return new Date(`${date}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/**
 * The platform admin's home (2026-11-18): the live Cover Compass's Analytics and Marketplace tabs,
 * counted across every organisation and the shared placement desk.
 */
export default function AdminOverviewPage() {
  const query = usePlatformAnalytics();
  const a = query.data;

  return (
    <AppShell title="Overview">
      <div className="flex flex-col gap-8">
        <PageTitle
          title="Overview"
          description="Everything on Cover Compass Go, across every organisation. Figures are counted from the demo data."
        />
        {query.isLoading && <Spinner label="Counting…" />}
        {query.isError && <Alert tone="danger">{getErrorMessage(query.error, "Could not load the figures.")}</Alert>}
        {a && (
          <>
            {/* White tiles with one hue on the icon and label (2026-11-23, one hue since 2026-11-24): four
                colours side by side read as a rainbow. */}
            <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4 [&>div]:border [&>div]:border-slate-200 [&>div]:bg-white [&>div]:p-4">
              <KeyFigure label="Brokerages" icon={Building2} hue="accent">
                {a.organisations.brokers}
              </KeyFigure>
              <KeyFigure label="Underwriter organisations" icon={Landmark} hue="accent">
                {a.organisations.underwriters}
              </KeyFigure>
              <KeyFigure label="People" icon={Users} hue="accent">
                {a.people.total}
                <span className="ml-2 text-footnote font-normal text-label-secondary">
                  {a.people.active_7_days} active in the last 7 days
                </span>
              </KeyFigure>
              <KeyFigure label="Documents" icon={FileText} hue="accent">
                {a.work.documents}
                <span className="ml-2 text-footnote font-normal text-label-secondary">
                  {a.work.documents_today} today
                </span>
              </KeyFigure>
            </dl>

            <section className="flex flex-col gap-3">
              <SectionTitle icon={Activity} hue="accent">Work done</SectionTitle>
              <dl className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
                <FigureTile label="Clients">{a.work.clients}</FigureTile>
                <FigureTile label="Quote comparisons">{a.work.comparisons}</FigureTile>
                <FigureTile label="Risk scores">{a.work.risk_scores}</FigureTile>
                <FigureTile label="Fact finders">{a.work.fact_finders}</FigureTile>
                <FigureTile label="Submissions">{a.work.submissions}</FigureTile>
                <FigureTile label="VRIs published">{a.work.vri_published}</FigureTile>
                <FigureTile label="Invitations waiting">{a.people.pending_invites}</FigureTile>
                <FigureTile label="Switched off">{a.organisations.switched_off}</FigureTile>
              </dl>
            </section>

            <div className="grid gap-6 xl:grid-cols-2">
              <section className={cn(PANEL, "flex flex-col gap-3 p-5")}>
                <SectionTitle icon={LineChart} hue="teal" level={3} size="card">Documents uploaded, last 14 days</SectionTitle>
                <VolumeChart
                  label="Documents uploaded per day, last 14 days"
                  points={a.daily_documents.map((d) => ({ label: dayLabel(d.date), value: d.count }))}
                />
              </section>
              <section className={cn(PANEL, "flex flex-col gap-3 p-5")}>
                <SectionTitle icon={Trophy} hue="teal" level={3} size="card">Most active organisations</SectionTitle>
                <p className="text-xs text-slate-500">By documents uploaded.</p>
                <BarList
                  label="Organisations by documents uploaded"
                  rows={a.top_organisations.map((o) => ({ key: o.id, label: o.name, value: o.documents }))}
                />
                <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
                  {a.top_organisations.map((o) => (
                    <Link key={o.id} to={accountPath(o.id)} className="text-sky-700 hover:underline">
                      Open {o.name}
                    </Link>
                  ))}
                </p>
                <p className="text-xs text-slate-500">
                  Plans:{" "}
                  {(Object.keys(a.organisations.by_tier) as (keyof typeof a.organisations.by_tier)[])
                    .map((t) => `${a.organisations.by_tier[t]} ${TIER_LABEL[t]}`)
                    .join(" · ")}
                </p>
              </section>
            </div>

            <section className="flex flex-col gap-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <SectionTitle icon={Store} hue="accent">Marketplace</SectionTitle>
                <span className="rounded-full border border-slate-200 px-2 py-0.5 text-xs text-slate-500">
                  Demo data, from the quotes brokers have compared
                </span>
              </div>
              <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <FigureTile label="Quotes compared">{a.marketplace.quotes}</FigureTile>
                <FigureTile label="Comparisons finished">{a.marketplace.comparisons_completed}</FigureTile>
                <FigureTile label="Insurers quoting">{a.marketplace.insurers.length}</FigureTile>
                <FigureTile label="Average premium">{formatPounds(a.marketplace.average_premium)}</FigureTile>
              </dl>
              <div className="grid gap-6 xl:grid-cols-2">
                <section className={cn(PANEL, "flex flex-col gap-3 p-5")}>
                  <h3 className="text-sm font-semibold text-slate-900">Insurers by quotes</h3>
                  {a.marketplace.insurers.length ? (
                    <BarList
                      label="Insurers by number of quotes compared"
                      total={a.marketplace.quotes}
                      rows={a.marketplace.insurers.map((i) => ({ key: i.name, label: i.name, value: i.quotes }))}
                    />
                  ) : (
                    <p className="text-sm text-slate-500">No quotes compared yet.</p>
                  )}
                </section>
                <section className={cn(PANEL, "overflow-hidden")}>
                  <h3 className="border-b border-slate-200 px-5 py-3 text-sm font-semibold text-slate-900">
                    Classes of business
                  </h3>
                  {a.marketplace.classes.length ? (
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                          <th className="px-5 py-2 font-medium">Class</th>
                          <th className="px-5 py-2 font-medium">Comparisons</th>
                          <th className="px-5 py-2 font-medium">Average premium</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {a.marketplace.classes.map((c) => (
                          <tr key={c.name}>
                            <td className="px-5 py-2.5 text-slate-900">{c.name}</td>
                            <td className="px-5 py-2.5 font-mono text-xs text-slate-700">{c.comparisons}</td>
                            <td className="px-5 py-2.5 font-mono text-xs text-slate-700">
                              {formatPounds(c.average_premium)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <p className="px-5 py-4 text-sm text-slate-500">No comparisons yet.</p>
                  )}
                </section>
              </div>
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
