import { Link, useNavigate } from "react-router-dom";
import { FileUp, Plus, Settings, Sparkles, ClipboardCheck } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PageTitle } from "@/components/layout/PageTitle";
import { Spinner } from "@/components/Spinner";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/utils";
import {
  FACT_FINDER_PATH,
  FEATURE_NAME,
  STATUS_LABEL,
  progressOf,
} from "@/features/fact-finder-autofill/factFinderModel";
import { useAreaAccess } from "@/auth/useAccess";
import { useFactFinders, useTemplates } from "@/features/fact-finder-autofill/useFactFinders";

const TH = "px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500";

const STEPS = [
  {
    icon: FileUp,
    title: "Upload last year's schedules",
    body: "Policy schedules, claims experience, the previous proposal.",
  },
  {
    icon: Sparkles,
    title: "Your fact finder is filled in",
    body: "Each answer is read from the documents, with where it came from.",
  },
  {
    icon: ClipboardCheck,
    title: "Check the gaps and finalise",
    body: "Fill in what's missing, then download it for the insurers.",
  },
];

/** `/fact-finder-autofill` (2026-11-11): every fact finder in progress or finalised. */
export default function FactFindersListPage() {
  const { canEdit } = useAreaAccess("fact_finder");
  const navigate = useNavigate();
  const query = useFactFinders();
  const templates = useTemplates();
  const noTemplates = templates.data && templates.data.total === 0;
  const items = query.data?.items ?? [];

  return (
    <AppShell title={FEATURE_NAME}>
      <div className="flex flex-col gap-6">
        <PageTitle
          title={FEATURE_NAME}
          description="Fill in your fact finder from a client's previous schedules, then check what's missing before it goes to insurers."
          actions={
            canEdit && (
              <Button
                leadingIcon={<Plus aria-hidden />}
                disabled={noTemplates}
                onClick={() => navigate(`${FACT_FINDER_PATH}/new`)}
              >
                New fact finder
              </Button>
            )
          }
        />

        <ol className="grid gap-3 md:grid-cols-3">
          {STEPS.map(({ icon: Icon, title, body }, index) => (
            <li key={title} className="flex gap-3 rounded-xl border border-slate-200 bg-white p-4">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-accent-text">
                <Icon className="size-[18px]" aria-hidden />
              </span>
              <span>
                <span className="block text-xs font-semibold text-slate-900">
                  <span className="font-mono text-slate-400">{index + 1}.</span> {title}
                </span>
                <span className="mt-0.5 block text-xs text-slate-500">{body}</span>
              </span>
            </li>
          ))}
        </ol>

        {noTemplates && (
          <Alert tone="info">
            <span className="flex flex-wrap items-center justify-between gap-3">
              <span>
                Upload your fact finder template first, so we know which questions to fill in.
              </span>
              <Link
                to="/settings"
                className="inline-flex items-center gap-1.5 font-semibold text-accent-text hover:underline"
              >
                <Settings className="size-4" aria-hidden /> Go to Settings
              </Link>
            </span>
          </Alert>
        )}

        {query.isLoading && <Spinner label="Loading fact finders…" />}
        {query.isError && (
          <Alert tone="danger">
            {getErrorMessage(query.error, "Could not load your fact finders.")}
          </Alert>
        )}
        {query.data && (
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_0_rgba(15,23,42,0.04)]">
            <div className="border-b border-slate-200 px-6 py-4">
              <h2 className="text-sm font-bold text-slate-900">Fact finders</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {items.length} fact finder{items.length === 1 ? "" : "s"}
              </p>
            </div>
            {items.length === 0 ? (
              <p className="px-6 py-12 text-center text-sm text-slate-500">
                No fact finders yet. Choose New fact finder and upload a client's schedules.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full whitespace-nowrap text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80">
                      <th className={cn(TH, "px-6")}>Client</th>
                      <th className={TH}>Template</th>
                      <th className={TH}>Completed</th>
                      <th className={TH}>Missing</th>
                      <th className={TH}>Status</th>
                      <th className={TH}>Last updated</th>
                      <th className={cn(TH, "px-6 text-right")}>
                        <span className="sr-only">Open</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {items.map((item) => {
                      const progress = progressOf(item);
                      const reading = item.status === "reading";
                      return (
                        <tr key={item.id} className="transition-colors hover:bg-slate-50/60">
                          <td className="px-6 py-3.5">
                            <Link
                              to={`${FACT_FINDER_PATH}/${item.id}`}
                              className="font-semibold text-slate-900 hover:underline"
                            >
                              {item.client_name}
                            </Link>
                            <div className="text-[11px] text-slate-400">
                              {item.documents.length} document
                              {item.documents.length === 1 ? "" : "s"}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-slate-600">{item.template_name}</td>
                          <td className="px-4 py-3.5">
                            {reading ? (
                              <span className="text-slate-400">—</span>
                            ) : (
                              <span className="flex items-center gap-2">
                                <span className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-100">
                                  <span
                                    className="block h-full rounded-full bg-accent-fill"
                                    style={{ width: `${Math.round(progress.done * 100)}%` }}
                                  />
                                </span>
                                <span className="font-mono text-slate-600">
                                  {progress.filled}/{progress.total}
                                </span>
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            {reading ? (
                              <span className="text-slate-400">—</span>
                            ) : progress.missing > 0 ? (
                              <span className="font-mono font-semibold text-rose-600">
                                {progress.missing}
                              </span>
                            ) : (
                              <span className="font-mono text-emerald-600">0</span>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={cn(
                                "inline-flex items-center gap-1.5 font-medium",
                                item.status === "finalised"
                                  ? "text-emerald-700"
                                  : reading
                                    ? "text-sky-700"
                                    : "text-amber-700",
                              )}
                            >
                              <span
                                className={cn(
                                  "size-1.5 rounded-full",
                                  item.status === "finalised"
                                    ? "bg-emerald-500"
                                    : reading
                                      ? "animate-pulse bg-sky-500"
                                      : "bg-amber-500",
                                )}
                                aria-hidden
                              />
                              {STATUS_LABEL[item.status]}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-slate-500">
                            {formatDateTime(item.updated_at)}
                          </td>
                          <td className="px-6 py-3.5 text-right">
                            <Link
                              to={`${FACT_FINDER_PATH}/${item.id}`}
                              className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100"
                            >
                              {item.status === "finalised" ? "View" : "Continue"}
                            </Link>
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
