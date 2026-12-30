import { Link, useNavigate } from "react-router-dom";
import { FileSearch, Plus, Swords, Target } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PageTitle } from "@/components/layout/PageTitle";
import { Button } from "@/components/Button";
import { Spinner } from "@/components/Spinner";
import { Alert } from "@/components/Alert";
import { EmptyState } from "@/components/EmptyState";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/utils";
import { PANEL } from "@/features/insurer-matching/insurerMatchingModel";
import { useAttackAnalyses } from "@/features/attack-intelligence/useAttackAnalyses";
import { useAreaAccess } from "@/auth/useAccess";
import { ATTACK_PATH } from "@/features/attack-intelligence/attackModel";

const TH = "px-4 py-3 text-left text-xs font-medium text-slate-500";

const STEPS = [
  {
    icon: FileSearch,
    label: "Upload the incumbent's policy",
    description: "The current insurer's quote, schedule or policy wording.",
  },
  {
    icon: Target,
    label: "Find the weak points",
    description:
      "Gaps, low limits, high excesses and harsh conditions, each with the wording as evidence.",
  },
  {
    icon: Swords,
    label: "Win the client",
    description:
      "Talking points, a plain-English summary for the client and the insurers to approach.",
  },
];

/**
 * `/attack-intelligence` (2026-11-13), from the existing Cover Compass's Attack Intelligence: read a
 * prospect's current policy for the weaknesses a broker can use to win the account.
 */
export default function AttackListPage() {
  const { canEdit } = useAreaAccess("attack_intelligence");
  const navigate = useNavigate();
  const query = useAttackAnalyses();
  const items = query.data?.items ?? [];

  return (
    <AppShell title="Attack Intelligence">
      <div className="flex flex-col gap-6">
        <PageTitle
          title="Attack Intelligence"
          description="Upload a prospect's current quote or policy to find the weaknesses and gaps that help you win the account."
          actions={
            canEdit && (
              <Button
                leadingIcon={<Plus aria-hidden />}
                onClick={() => navigate(`${ATTACK_PATH}/new`)}
              >
                New analysis
              </Button>
            )
          }
        />

        <ol className="grid gap-3 md:grid-cols-3">
          {STEPS.map(({ icon: Icon, label, description }, i) => (
            <li key={label} className="flex gap-3 rounded-xl border border-slate-200 bg-white p-4">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-accent-text">
                <Icon className="size-[18px]" aria-hidden />
              </span>
              <span>
                <span className="block text-xs font-semibold text-slate-900">
                  <span className="font-mono text-slate-400">{i + 1}.</span> {label}
                </span>
                <span className="mt-0.5 block text-xs text-slate-500">{description}</span>
              </span>
            </li>
          ))}
        </ol>

        {query.isLoading && <Spinner label="Loading analyses…" />}
        {query.isError && (
          <Alert tone="danger">
            {getErrorMessage(query.error, "Could not load the analyses.")}
          </Alert>
        )}
        {query.data && (
          <section className={cn(PANEL, "overflow-hidden")}>
            <div className="border-b border-slate-200 px-6 py-4">
              <h2 className="text-sm font-bold text-slate-900">Analyses</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Every prospect policy you've analysed, newest first
              </p>
            </div>
            {items.length === 0 ? (
              <EmptyState
                icon={Swords}
                title="No analyses yet"
                description="Choose New analysis and upload a prospect's current policy."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-sm">
                  <thead>
                    <tr className="border-b border-slate-200">
                      <th className={TH}>Client</th>
                      <th className={TH}>Incumbent</th>
                      <th className={TH}>Weak points</th>
                      <th className={TH}>Opportunity</th>
                      <th className={TH}>Created</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.map((a) => {
                      const serious = a.attack_points.filter(
                        (p) => p.severity === "critical" || p.severity === "high",
                      ).length;
                      return (
                        <tr key={a.id} className="transition-colors hover:bg-slate-50/60">
                          <td className="px-4 py-3.5">
                            <Link
                              to={`${ATTACK_PATH}/${a.id}`}
                              className="font-medium text-slate-900 hover:underline"
                            >
                              {a.client_name}
                            </Link>
                            <div className="max-w-[22rem] truncate text-xs text-slate-500">
                              {a.document_name}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-slate-700">
                            {a.incumbent_insurer ?? <span className="text-slate-400">Unknown</span>}
                          </td>
                          <td className="px-4 py-3.5">
                            {a.status === "reading" ? (
                              <span className="inline-flex items-center gap-2 text-xs text-violet-700">
                                <Spinner
                                  size="sm"
                                  className="border-violet-200 border-t-violet-600"
                                />{" "}
                                Reading…
                              </span>
                            ) : (
                              <span className="text-slate-700">
                                {a.attack_points.length}
                                {serious > 0 && (
                                  <span className="ml-1.5 text-xs font-medium text-rose-700">
                                    ({serious} serious)
                                  </span>
                                )}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 font-mono text-sm font-semibold text-slate-900">
                            {a.opportunity_score !== null ? `${a.opportunity_score}%` : "—"}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-slate-500">
                            {formatDate(a.created_at)} · {a.created_by}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </div>
    </AppShell>
  );
}
