import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { X } from "lucide-react";
import type { PlacementStage } from "@/api/types";
import { AppShell } from "@/components/layout/AppShell";
import { PageTitle } from "@/components/layout/PageTitle";
import { Spinner } from "@/components/Spinner";
import { Alert } from "@/components/Alert";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";
import { useCoverChecks } from "@/features/cover-adequacy/useCoverChecks";
import { useAreaAccess } from "@/auth/useAccess";
import { COVER_PATH } from "@/features/cover-adequacy/coverModel";
import { PlacementsTable } from "@/features/quote-comparison/PlacementsTable";
import { usePlacements } from "@/features/quote-comparison/usePlacements";
import { STAGES } from "@/features/quote-comparison/placementModel";

type StageFilter = "all" | PlacementStage;

/**
 * `/submissions-quotes` (2026-11-10): every placement, filterable by stage, and where the header's
 * client search lands (`?q=`). Cover checks matching the search are listed under it.
 */
export default function SubmissionsQuotesPage() {
  const [params, setParams] = useSearchParams();
  const search = (params.get("q") ?? "").trim();
  const [stage, setStage] = useState<StageFilter>("all");
  const placementsQuery = usePlacements();
  const coverChecksQuery = useCoverChecks(useAreaAccess("cover_adequacy").canView);

  const placements = useMemo(() => {
    const term = search.toLowerCase();
    return (placementsQuery.data?.items ?? []).filter(
      (p) =>
        (stage === "all" || p.stage === stage) &&
        (!term ||
          [p.client_name, p.reference, p.class_of_business, ...p.insurers.map((i) => i.name)]
            .join(" ")
            .toLowerCase()
            .includes(term)),
    );
  }, [placementsQuery.data, search, stage]);

  const coverMatches = useMemo(() => {
    if (!search) return [];
    const term = search.toLowerCase();
    return (coverChecksQuery.data?.items ?? []).filter((c) => c.client_name.toLowerCase().includes(term));
  }, [coverChecksQuery.data, search]);

  const counts: Record<StageFilter, number> = {
    all: placementsQuery.data?.items.length ?? 0,
    quotes: 0,
    excesses: 0,
    wordings: 0,
    complete: 0,
    reading: 0,
  };
  for (const p of placementsQuery.data?.items ?? []) counts[p.stage] += 1;
  const filters: { key: StageFilter; label: string }[] = [
    { key: "all", label: "All" },
    ...STAGES.map((s) => ({ key: s.key as StageFilter, label: `${s.number}. ${s.short}` })),
    { key: "complete", label: "Complete" },
  ];

  return (
    <AppShell title="Submissions & Quotes">
      <div className="flex flex-col gap-6">
        <PageTitle
          title="Submissions & Quotes"
          description="Every placement, from the first quote check to sign-off."
        />

        <div className="flex flex-wrap items-center gap-2">
          {filters.map((f) => (
            <button
              key={f.key}
              type="button"
              aria-pressed={stage === f.key}
              onClick={() => setStage(f.key)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                stage === f.key
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
              )}
            >
              {f.label}
              <span className={cn("font-mono", stage === f.key ? "text-white/70" : "text-slate-400")}>{counts[f.key]}</span>
            </button>
          ))}
          {search && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 py-1 pl-3 pr-1.5 text-xs font-medium text-accent-text">
              Search: “{search}”
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setParams({})}
                className="rounded-full p-0.5 hover:bg-sky-100"
              >
                <X className="size-3.5" aria-hidden />
              </button>
            </span>
          )}
        </div>

        {placementsQuery.isLoading && <Spinner label="Loading placements…" />}
        {placementsQuery.isError && (
          <Alert tone="danger">{getErrorMessage(placementsQuery.error, "Could not load the placements.")}</Alert>
        )}
        {placementsQuery.data && (
          <PlacementsTable
            placements={placements}
            title="Placements"
            description={`${placements.length} of ${counts.all} shown`}
            emptyMessage={search ? "No placements match your search." : "No placements at this stage."}
          />
        )}

        {coverMatches.length > 0 && (
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-sm font-bold text-slate-900">Cover checks matching “{search}”</h2>
            <ul className="mt-3 divide-y divide-slate-100">
              {coverMatches.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                  <Link to={`${COVER_PATH}/${r.id}`} className="font-semibold text-slate-900 hover:underline">
                    {r.client_name}
                  </Link>
                  <span className="font-mono text-slate-500">{r.result ? `${r.result.total} / 100` : "Not scored yet"}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </AppShell>
  );
}
