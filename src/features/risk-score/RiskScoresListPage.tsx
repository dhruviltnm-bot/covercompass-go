import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Check, FileCheck2, FileText, Gauge, Upload, X } from "lucide-react";
import type { FactFinder, FactFinderTemplate, RiskScoreRecord } from "@/api/types";
import { AppShell } from "@/components/layout/AppShell";
import { PageTitle } from "@/components/layout/PageTitle";
import { Spinner } from "@/components/Spinner";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { Select } from "@/components/Select";
import { FileDropzone } from "@/components/FileDropzone";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";
import { formatBytes, formatDate, formatDateTime } from "@/lib/utils";
import { useClients } from "@/features/clients/useClients";
import { useFactFinders, useTemplates } from "@/features/fact-finder-autofill/useFactFinders";
import { FACT_FINDER_PATH, FEATURE_NAME, STATUS_LABEL } from "@/features/fact-finder-autofill/factFinderModel";
import { useCreateRiskScore, useRiskScores } from "@/features/risk-score/useRiskScores";
import { BAND_PILL, RISK_SCORING_PATH, sourceLabel, statusOf } from "@/features/risk-score/riskScoreModel";

const TH = "px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500";
type Source = "upload" | "fact_finder";

const questionCount = (t: FactFinderTemplate) => t.sections.reduce((n, s) => n + s.questions.length, 0);
const scoredCount = (t: FactFinderTemplate) => t.sections.reduce((n, s) => n + s.questions.filter((q) => q.scoring).length, 0);

function Step({ number, title, description, children }: { number: number; title: string; description: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 border-t border-slate-100 pt-5 first:border-t-0 first:pt-0">
      <div className="flex gap-3">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-slate-900 font-mono text-xs font-semibold text-white">
          {number}
        </span>
        <div>
          <h3 className="text-sm font-bold text-slate-900">{title}</h3>
          <p className="mt-0.5 text-xs text-slate-500">{description}</p>
        </div>
      </div>
      <div className="sm:pl-9">{children}</div>
    </div>
  );
}

function ChoiceTile({
  selected,
  disabled,
  onClick,
  icon,
  title,
  body,
}: {
  selected: boolean;
  disabled?: boolean;
  onClick: () => void;
  icon: ReactNode;
  title: string;
  body: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex items-start gap-3 rounded-lg border p-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60",
        selected ? "border-sky-500 bg-sky-50 ring-1 ring-sky-500" : "border-slate-200 bg-white hover:bg-slate-50",
      )}
    >
      <span
        className={cn(
          "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border",
          selected ? "border-sky-600 bg-sky-600 text-white" : "border-slate-300 bg-white text-transparent",
        )}
      >
        <Check className="size-3" aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
          {icon}
          {title}
        </span>
        <span className="mt-0.5 block text-xs text-slate-500">{body}</span>
      </span>
    </button>
  );
}

/**
 * `/risk-scoring` (reworked 2026-11-12). Choose a client, then score the fact finder they filled in
 * and sent back (uploaded, or one from Fact Finder Autofill) against one of the brokerage's own
 * templates: each answer scores the points the template gives it. Past risk scores are listed below.
 */
export default function RiskScoresListPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const clientId = params.get("client") ?? "";
  const clientsQuery = useClients();
  const templatesQuery = useTemplates();
  const factFindersQuery = useFactFinders();
  const riskScoresQuery = useRiskScores();
  const create = useCreateRiskScore();

  const [source, setSource] = useState<Source>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [factFinderId, setFactFinderId] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [tried, setTried] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const clients = useMemo(
    () => (clientsQuery.data?.items ?? []).filter((c) => c.status !== "lost_client").sort((a, b) => a.client_name.localeCompare(b.client_name)),
    [clientsQuery.data],
  );
  const client = clients.find((c) => c.id === clientId);
  const templates = useMemo(() => templatesQuery.data?.items ?? [], [templatesQuery.data]);
  const clientFactFinders = useMemo(
    () => (factFindersQuery.data?.items ?? []).filter((f) => f.client_id === clientId || (client && !f.client_id && f.client_name === client.client_name)),
    [factFindersQuery.data, clientId, client],
  );
  const chosenFactFinder = clientFactFinders.find((f) => f.id === factFinderId);

  // A new client starts afresh: their own fact finder if they have one, else an upload.
  useEffect(() => {
    setFile(null);
    setTried(false);
    create.reset();
    setFactFinderId("");
    setSource("upload");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId]);

  // Score against the fact finder's own template, else the default.
  useEffect(() => {
    const preferred =
      (source === "fact_finder" && chosenFactFinder && templates.find((t) => t.id === chosenFactFinder.template_id)) ||
      templates.find((t) => t.is_default) ||
      templates[0];
    if (preferred) setTemplateId(preferred.id);
  }, [source, chosenFactFinder, templates]);

  const chooseClient = (id: string) => {
    const next = new URLSearchParams(params);
    if (id) next.set("client", id);
    else next.delete("client");
    setParams(next, { replace: true });
  };

  const problem =
    source === "upload" && !file
      ? "Upload the fact finder the client filled in."
      : source === "fact_finder" && !chosenFactFinder
        ? "Choose one of the client's fact finders."
        : !templateId
          ? "Choose the template to score against."
          : null;

  const submit = () => {
    setTried(true);
    if (!client || problem) return;
    create.mutate(
      {
        client_id: client.id,
        template_id: templateId,
        fact_finder_id: source === "fact_finder" ? factFinderId : null,
        documents: source === "upload" && file ? [{ name: file.name, size_bytes: file.size, pages: 0 }] : [],
      },
      { onSuccess: (record) => navigate(`${RISK_SCORING_PATH}/${record.id}`) },
    );
  };

  const allScores = riskScoresQuery.data?.items ?? [];
  const listed = client && !showAll ? allScores.filter((r) => r.client_id === client.id) : allScores;

  return (
    <AppShell title="Risk Scoring">
      <div className="flex flex-col gap-6">
        <PageTitle
          title="Risk Scoring"
          description="Choose a client, then score the fact finder they filled in against your own template. Each answer scores the points your template gives it: 0 is best."
        />

        <section className="flex flex-col gap-5 rounded-xl border border-slate-200 bg-white p-6 shadow-[0_1px_2px_0_rgba(15,23,42,0.04)]">
          <div className="grid gap-4 md:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] md:items-end">
            <Select
              label="Client to risk score"
              value={clientId}
              onChange={(e) => chooseClient(e.target.value)}
              placeholder={clientsQuery.isLoading ? "Loading clients…" : "Select a client…"}
              options={clients.map((c) => ({ value: c.id, label: c.client_reference ? `${c.client_name} (${c.client_reference})` : c.client_name }))}
            />
            {client ? (
              <p className="text-xs text-slate-500 md:pb-3">
                {[client.coverage_type, client.current_insurer && `with ${client.current_insurer}`, client.renewal_date && `renews ${formatDate(client.renewal_date)}`]
                  .filter(Boolean)
                  .join(" · ") || "No details held yet"}
              </p>
            ) : (
              <p className="text-xs text-slate-500 md:pb-3">
                Clients come from <Link to="/clients" className="font-medium text-accent-text hover:underline">Client Management</Link>.
              </p>
            )}
          </div>
          {clientsQuery.isError && <Alert tone="danger">{getErrorMessage(clientsQuery.error, "Could not load your clients.")}</Alert>}

          {client && (
            <>
              <Step number={1} title="The client's completed fact finder" description="The fact finder the client filled in and sent back to you.">
                <div className="grid gap-3 md:grid-cols-2">
                  <ChoiceTile
                    selected={source === "upload"}
                    onClick={() => setSource("upload")}
                    icon={<Upload className="size-4 text-slate-500" aria-hidden />}
                    title="Upload it"
                    body="PDF or Word, as the client returned it. We read each answer."
                  />
                  <ChoiceTile
                    selected={source === "fact_finder"}
                    disabled={clientFactFinders.length === 0}
                    onClick={() => setSource("fact_finder")}
                    icon={<FileCheck2 className="size-4 text-slate-500" aria-hidden />}
                    title={`Use one from ${FEATURE_NAME}`}
                    body={
                      clientFactFinders.length
                        ? `${clientFactFinders.length} for this client`
                        : "None for this client yet"
                    }
                  />
                </div>
                <div className="mt-3">
                  {source === "upload" &&
                    (file ? (
                      <div className="flex items-center gap-3 rounded-lg border border-slate-200 px-3 py-2.5 text-xs">
                        <FileText className="size-4 text-slate-400" aria-hidden />
                        <span className="min-w-0 flex-1 truncate font-medium text-slate-800">{file.name}</span>
                        <span className="font-mono text-slate-400">{formatBytes(file.size)}</span>
                        <button
                          type="button"
                          aria-label={`Remove ${file.name}`}
                          onClick={() => setFile(null)}
                          className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        >
                          <X className="size-4" aria-hidden />
                        </button>
                      </div>
                    ) : (
                      <FileDropzone
                        compact
                        multiple={false}
                        accept=".pdf,.doc,.docx"
                        title={`Drop ${client.client_name}'s completed fact finder here`}
                        hint="PDF or Word document."
                        onFilesSelected={(files) => files[0] && setFile(files[0])}
                      />
                    ))}
                  {source === "fact_finder" && (
                    <FactFinderPicker factFinders={clientFactFinders} value={factFinderId} onChange={setFactFinderId} />
                  )}
                </div>
              </Step>

              <Step number={2} title="Score against" description="Your fact finder templates, with the expected answers and points you set in Settings.">
                {templatesQuery.isLoading && <Spinner label="Loading templates…" />}
                {templatesQuery.data && templates.length === 0 && (
                  <Alert tone="info">
                    No templates yet. <Link to="/settings" className="font-semibold text-accent-text hover:underline">Upload one in Settings</Link>.
                  </Alert>
                )}
                <div className="grid gap-3 md:grid-cols-2">
                  {templates.map((t) => (
                    <ChoiceTile
                      key={t.id}
                      selected={t.id === templateId}
                      onClick={() => setTemplateId(t.id)}
                      icon={null}
                      title={t.name + (t.is_default ? " (default)" : "")}
                      body={`${scoredCount(t)} of ${questionCount(t)} questions scored`}
                    />
                  ))}
                </div>
                {templateId && (
                  <Link to={`/settings/templates/${templateId}/scoring`} className="mt-2 inline-block text-xs font-medium text-accent-text hover:underline">
                    See or change the expected answers and points
                  </Link>
                )}
              </Step>

              {tried && problem && <Alert tone="warning">{problem}</Alert>}
              {create.isError && <Alert tone="danger">{getErrorMessage(create.error, "Could not score the fact finder.")}</Alert>}
              <div className="flex justify-end">
                <Button onClick={submit} loading={create.isPending}>
                  {!create.isPending && <Gauge aria-hidden />} Score this fact finder
                </Button>
              </div>
            </>
          )}
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_0_rgba(15,23,42,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">{client && !showAll ? `Risk scores for ${client.client_name}` : "Risk scores"}</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {listed.length} risk score{listed.length === 1 ? "" : "s"}
              </p>
            </div>
            {client && (
              <button type="button" onClick={() => setShowAll((v) => !v)} className="text-xs font-medium text-accent-text hover:underline">
                {showAll ? `Only ${client.client_name}` : "Show every client"}
              </button>
            )}
          </div>
          {riskScoresQuery.isLoading && (
            <div className="p-6">
              <Spinner label="Loading risk scores…" />
            </div>
          )}
          {riskScoresQuery.isError && (
            <div className="p-6">
              <Alert tone="danger">{getErrorMessage(riskScoresQuery.error, "Could not load the risk scores.")}</Alert>
            </div>
          )}
          {riskScoresQuery.data &&
            (listed.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-slate-500">
                {client ? `No risk scores for ${client.client_name} yet.` : "No risk scores yet. Choose a client above to score one."}
              </p>
            ) : (
              <RiskScoresTable records={listed} />
            ))}
        </section>
      </div>
    </AppShell>
  );
}

function FactFinderPicker({ factFinders, value, onChange }: { factFinders: FactFinder[]; value: string; onChange: (id: string) => void }) {
  return (
    <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
      {factFinders.map((f) => {
        const selected = f.id === value;
        const reading = f.status === "reading";
        return (
          <li key={f.id}>
            <label className={cn("flex cursor-pointer items-center gap-3 px-3 py-2.5 text-xs", selected && "bg-sky-50", reading && "cursor-not-allowed opacity-60")}>
              <input
                type="radio"
                name="fact-finder"
                checked={selected}
                disabled={reading}
                onChange={() => onChange(f.id)}
                className="size-4 accent-sky-600"
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-slate-900">{f.template_name}</span>
                <span className="text-slate-500">
                  {STATUS_LABEL[f.status]} · updated {formatDate(f.updated_at)}
                </span>
              </span>
              <Link to={`${FACT_FINDER_PATH}/${f.id}`} className="font-medium text-accent-text hover:underline">
                Open
              </Link>
            </label>
          </li>
        );
      })}
    </ul>
  );
}

export function RiskScoresTable({ records }: { records: RiskScoreRecord[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full whitespace-nowrap text-left text-xs">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50/80">
            <th className={cn(TH, "px-6")}>Client</th>
            <th className={TH}>Scored against</th>
            <th className={cn(TH, "text-right")}>Score</th>
            <th className={TH}>Band</th>
            <th className={TH}>Status</th>
            <th className={TH}>Last updated</th>
            <th className={cn(TH, "px-6 text-right")}>
              <span className="sr-only">Open</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-slate-700">
          {records.map((record) => {
            const status = statusOf(record);
            const band = record.result?.band;
            return (
              <tr key={record.id} className="transition-colors hover:bg-slate-50/60">
                <td className="px-6 py-3.5">
                  <Link to={`${RISK_SCORING_PATH}/${record.id}`} className="block font-semibold text-slate-900 hover:underline">
                    {record.client_name}
                  </Link>
                  <span className="block max-w-[16rem] truncate text-[11px] text-slate-400">{sourceLabel(record)}</span>
                </td>
                <td className="px-4 py-3.5 text-slate-600">{record.template_name}</td>
                <td className="px-4 py-3.5 text-right font-mono text-sm font-semibold text-slate-900">
                  {record.result ? record.result.total : "—"}
                </td>
                <td className="px-4 py-3.5">
                  {band ? (
                    <span className={cn("inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium", BAND_PILL[band.tone])}>{band.label}</span>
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
                <td className="px-4 py-3.5 text-slate-500">{formatDateTime(record.updated_at)}</td>
                <td className="px-6 py-3.5 text-right">
                  <Link
                    to={`${RISK_SCORING_PATH}/${record.id}`}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100"
                  >
                    {record.status === "approved" ? "View" : "Review"}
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
