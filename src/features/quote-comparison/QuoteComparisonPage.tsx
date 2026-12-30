import { useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PageTitle } from "@/components/layout/PageTitle";
import { Spinner } from "@/components/Spinner";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { getErrorMessage } from "@/lib/errors";
import { PlacementsTable } from "@/features/quote-comparison/PlacementsTable";
import { usePlacements } from "@/features/quote-comparison/usePlacements";
import { useAreaAccess } from "@/auth/useAccess";
import { QUOTE_COMPARISON_PATH, STAGES } from "@/features/quote-comparison/placementModel";

/**
 * `/quote-comparison` (2026-11-10; three-stage workflow 2026-11-11, laid out like Risk Scoring): the
 * three stages, then the comparisons in progress and the finished ones.
 */
export default function QuoteComparisonPage() {
  const { canEdit } = useAreaAccess("quote_comparison");
  const navigate = useNavigate();
  const query = usePlacements();
  const items = query.data?.items ?? [];
  const active = items.filter((p) => p.stage !== "complete");
  const finished = items.filter((p) => p.stage === "complete");
  return (
    <AppShell title="Quote Comparison">
      <div className="flex flex-col gap-6">
        <PageTitle
          title="Quote Comparison"
          description="Spot errors and differences between competing quotes before presenting terms to the client. The important differences come first; the full detail is always one click away."
          actions={
            canEdit && (
              <Button
                leadingIcon={<Plus aria-hidden />}
                onClick={() => navigate(`${QUOTE_COMPARISON_PATH}/new`)}
              >
                New comparison
              </Button>
            )
          }
        />

        <ol className="grid gap-3 md:grid-cols-3">
          {STAGES.map(({ icon: Icon, number, label, description }) => (
            <li key={label} className="flex gap-3 rounded-xl border border-slate-200 bg-white p-4">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-accent-text">
                <Icon className="size-[18px]" aria-hidden />
              </span>
              <span>
                <span className="block text-xs font-semibold text-slate-900">
                  <span className="font-mono text-slate-400">{number}.</span> {label}
                </span>
                <span className="mt-0.5 block text-xs text-slate-500">{description}</span>
              </span>
            </li>
          ))}
        </ol>

        {query.isLoading && <Spinner label="Loading comparisons…" />}
        {query.isError && (
          <Alert tone="danger">
            {getErrorMessage(query.error, "Could not load the comparisons.")}
          </Alert>
        )}
        {query.data && (
          <>
            <PlacementsTable
              placements={active}
              title="In progress"
              description="Comparisons still being checked"
              emptyMessage="Nothing in progress. Choose New comparison and upload the insurers' quotes."
            />
            <PlacementsTable
              placements={finished}
              title="Complete"
              description="Ready for sign-off, or signed off"
              emptyMessage="No finished comparisons yet."
            />
          </>
        )}
      </div>
    </AppShell>
  );
}
