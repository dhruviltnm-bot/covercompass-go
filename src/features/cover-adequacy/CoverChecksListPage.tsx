import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { FileText, X } from "lucide-react";
import type { CoverCheck } from "@/api/types";
import { AppShell } from "@/components/layout/AppShell";
import { PageTitle } from "@/components/layout/PageTitle";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { Select } from "@/components/Select";
import { Spinner } from "@/components/Spinner";
import { useAreaAccess } from "@/auth/useAccess";
import { cn } from "@/lib/cn";
import { getErrorMessage } from "@/lib/errors";
import { formatBytes, formatDate, formatDateTime } from "@/lib/utils";
import { useClients } from "@/features/clients/useClients";
import { COVER_PATH, bandColours, coverStatus } from "@/features/cover-adequacy/coverModel";
import { PolicyDrop, type PolicyFile } from "@/features/cover-adequacy/PolicyFiles";
import { useCoverChecks, useCreateCoverCheck } from "@/features/cover-adequacy/useCoverChecks";

const TH = "px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500";
const PANEL = "rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_0_rgba(15,23,42,0.04)]";

/**
 * `/cover-adequacy` (2026-11-25), in place of the broker's Risk Scoring and laid out like it: choose
 * a client, upload their policies, and see past checks below.
 */
export default function CoverChecksListPage() {
  const { canEdit } = useAreaAccess("cover_adequacy");
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const clientId = params.get("client") ?? "";
  const clientsQuery = useClients();
  const checksQuery = useCoverChecks();
  const create = useCreateCoverCheck();
  const [files, setFiles] = useState<PolicyFile[]>([]);
  const [tried, setTried] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const clients = useMemo(
    () =>
      (clientsQuery.data?.items ?? [])
        .filter((c) => c.status !== "lost_client")
        .sort((a, b) => a.client_name.localeCompare(b.client_name)),
    [clientsQuery.data],
  );
  const client = clients.find((c) => c.id === clientId);

  // One client's policies must not carry over to another.
  useEffect(() => {
    setFiles([]);
    setTried(false);
  }, [clientId]);

  const chooseClient = (id: string) => {
    const next = new URLSearchParams(params);
    if (id) next.set("client", id);
    else next.delete("client");
    setParams(next, { replace: true });
  };

  const submit = () => {
    setTried(true);
    if (!client || !files.length) return;
    create.mutate(
      { client_id: client.id, documents: files },
      { onSuccess: (check) => navigate(`${COVER_PATH}/${check.id}`) },
    );
  };

  const all = checksQuery.data?.items ?? [];
  const listed = client && !showAll ? all.filter((c) => c.client_id === client.id) : all;

  return (
    <AppShell title="Cover Adequacy Checker">
      <div className="flex flex-col gap-6">
        <PageTitle
          title="Cover Adequacy Checker"
          description="See how well a client is protected. Upload the policies they have, and find the gaps worth talking through with them."
        />

        {canEdit && (
          <section className={cn(PANEL, "flex flex-col gap-5 p-6")}>
            <div className="grid gap-4 md:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] md:items-end">
              <Select
                label="Client to check"
                value={clientId}
                onChange={(e) => chooseClient(e.target.value)}
                placeholder={clientsQuery.isLoading ? "Loading clients…" : "Select a client…"}
                options={clients.map((c) => ({
                  value: c.id,
                  label: c.client_reference
                    ? `${c.client_name} (${c.client_reference})`
                    : c.client_name,
                }))}
              />
              <p className="text-xs text-slate-500 md:pb-3">
                {client ? (
                  [client.coverage_type, client.renewal_date && `renews ${formatDate(client.renewal_date)}`]
                    .filter(Boolean)
                    .join(" · ") || "No details held yet"
                ) : (
                  <>
                    Clients come from{" "}
                    <Link to="/clients" className="font-medium text-accent-text hover:underline">
                      Client Management
                    </Link>
                    .
                  </>
                )}
              </p>
            </div>
            {clientsQuery.isError && (
              <Alert tone="danger">
                {getErrorMessage(clientsQuery.error, "Could not load your clients.")}
              </Alert>
            )}
            {client && (
              <>
                <PolicyDrop
                  key={client.id}
                  title={`Drop all of ${client.client_name}'s policies and schedules here`}
                  existing={files}
                  disabled={create.isPending}
                  onAdd={(added) => setFiles((f) => [...f, ...added])}
                />
                {files.length > 0 && (
                  <ul aria-label="Policies to upload" className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                    {files.map((f) => (
                      <li key={`${f.name}:${f.size_bytes}`} className="flex items-center gap-3 px-3 py-2.5 text-xs">
                        <FileText className="size-4 shrink-0 text-slate-400" aria-hidden />
                        <span className="min-w-0 flex-1 truncate font-medium text-slate-800">{f.name}</span>
                        <span className="font-mono text-slate-400">{formatBytes(f.size_bytes)}</span>
                        <button
                          type="button"
                          aria-label={`Remove ${f.name}`}
                          onClick={() => setFiles((x) => x.filter((y) => y !== f))}
                          className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        >
                          <X className="size-4" aria-hidden />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {tried && !files.length && (
                  <Alert tone="warning">Upload at least one policy or schedule.</Alert>
                )}
                {create.isError && (
                  <Alert tone="danger">
                    {getErrorMessage(create.error, "Could not start the check.")}
                  </Alert>
                )}
                <div className="flex justify-end">
                  <Button onClick={submit} loading={create.isPending}>
                    Read the policies
                  </Button>
                </div>
              </>
            )}
          </section>
        )}

        <section className={cn(PANEL, "overflow-hidden")}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {client && !showAll ? `Cover checks for ${client.client_name}` : "Cover checks"}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {listed.length} cover check{listed.length === 1 ? "" : "s"}
              </p>
            </div>
            {client && (
              <button
                type="button"
                onClick={() => setShowAll((v) => !v)}
                className="text-xs font-medium text-accent-text hover:underline"
              >
                {showAll ? `Only ${client.client_name}` : "Show every client"}
              </button>
            )}
          </div>
          {checksQuery.isLoading && (
            <div className="p-6">
              <Spinner label="Loading cover checks…" />
            </div>
          )}
          {checksQuery.isError && (
            <div className="p-6">
              <Alert tone="danger">
                {getErrorMessage(checksQuery.error, "Could not load the cover checks.")}
              </Alert>
            </div>
          )}
          {checksQuery.data &&
            (listed.length ? (
              <ChecksTable checks={listed} />
            ) : (
              <p className="px-6 py-10 text-center text-sm text-slate-500">
                {client ? `No cover checks for ${client.client_name} yet.` : "No cover checks yet. Choose a client above to start one."}
              </p>
            ))}
        </section>
      </div>
    </AppShell>
  );
}

function ChecksTable({ checks }: { checks: CoverCheck[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full whitespace-nowrap text-left text-xs">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50/80">
            <th className={cn(TH, "px-6")}>Client</th>
            <th className={cn(TH, "text-right")}>Score</th>
            <th className={TH}>Result</th>
            <th className={TH}>Status</th>
            <th className={TH}>Last updated</th>
            <th className={cn(TH, "px-6 text-right")}>
              <span className="sr-only">Open</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-slate-700">
          {checks.map((c) => {
            const status = coverStatus(c);
            const band = c.result?.band;
            return (
              <tr key={c.id} className="transition-colors hover:bg-slate-50/60">
                <td className="px-6 py-3.5">
                  <Link to={`${COVER_PATH}/${c.id}`} className="block font-semibold text-slate-900 hover:underline">
                    {c.client_name}
                  </Link>
                  <span className="block text-[11px] text-slate-500">
                    {c.documents.length} document{c.documents.length === 1 ? "" : "s"}
                  </span>
                </td>
                <td className="px-4 py-3.5 text-right font-mono text-sm font-semibold text-slate-900">
                  {c.result?.total ?? "—"}
                </td>
                <td className="px-4 py-3.5">
                  {band ? (
                    <span className={cn("inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium", bandColours(band.tone).pill)}>
                      {band.label}
                    </span>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </td>
                <td className="px-4 py-3.5">
                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                    <span className={cn("size-1.5 rounded-full", status.dot)} aria-hidden />
                    {status.label}
                  </span>
                </td>
                <td className="px-4 py-3.5 text-slate-500">{formatDateTime(c.updated_at)}</td>
                <td className="px-6 py-3.5 text-right">
                  <Link
                    to={`${COVER_PATH}/${c.id}`}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100"
                  >
                    {c.status === "scored" ? "View" : "Review"}
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
