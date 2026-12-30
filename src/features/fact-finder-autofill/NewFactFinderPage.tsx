import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Check, FileText, Sparkles, X } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PageTitle } from "@/components/layout/PageTitle";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { FileDropzone } from "@/components/FileDropzone";
import { Spinner } from "@/components/Spinner";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";
import { formatBytes } from "@/lib/utils";
import { useClients } from "@/features/clients/useClients";
import { FACT_FINDER_PATH, FEATURE_NAME } from "@/features/fact-finder-autofill/factFinderModel";
import { useCreateFactFinder, useTemplates } from "@/features/fact-finder-autofill/useFactFinders";

const NEW_CLIENT = "__new__";

function Step({ number, title, description, children }: { number: number; title: string; description: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-[0_1px_2px_0_rgba(15,23,42,0.04)]">
      <div className="mb-4 flex gap-3">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-slate-900 font-mono text-xs font-semibold text-white">
          {number}
        </span>
        <div>
          <h2 className="text-sm font-bold text-slate-900">{title}</h2>
          <p className="mt-0.5 text-xs text-slate-500">{description}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

/**
 * `/fact-finder-autofill/new` (2026-11-11): who it's for, which of the brokerage's templates, and last
 * year's schedule documents. Starting it reads the documents and opens the fact finder.
 */
export default function NewFactFinderPage() {
  const navigate = useNavigate();
  const clients = useClients();
  const templates = useTemplates();
  const create = useCreateFactFinder();
  const [clientId, setClientId] = useState("");
  const [newClientName, setNewClientName] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [tried, setTried] = useState(false);

  useEffect(() => {
    const preferred = templates.data?.items.find((t) => t.is_default) ?? templates.data?.items[0];
    if (!templateId && preferred) setTemplateId(preferred.id);
  }, [templates.data, templateId]);

  const clientOptions = (clients.data?.items ?? []).filter((c) => c.status !== "lost_client");
  const chosenClient = clientOptions.find((c) => c.id === clientId);
  const clientName = clientId === NEW_CLIENT ? newClientName.trim() : (chosenClient?.client_name ?? "");

  const problems = {
    client: !clientName ? "Choose the client, or add a new one." : null,
    template: !templateId ? "Choose a template." : null,
    files: files.length === 0 ? "Upload at least one schedule document." : null,
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (problems.client || problems.template || problems.files) return;
    create.mutate(
      {
        client_id: chosenClient?.id ?? null,
        client_name: clientName,
        template_id: templateId,
        documents: files.map((f) => ({ name: f.name, size_bytes: f.size, pages: 0 })),
      },
      { onSuccess: (factFinder) => navigate(`${FACT_FINDER_PATH}/${factFinder.id}`) },
    );
  };

  return (
    <AppShell title="New fact finder">
      <form onSubmit={submit} noValidate className="flex flex-col gap-6">
        <Link to={FACT_FINDER_PATH} className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900">
          <ArrowLeft className="size-4" aria-hidden /> {FEATURE_NAME}
        </Link>
        <PageTitle title="New fact finder" description="Nothing is saved until you choose Read and fill in." />

        <Step number={1} title="Client" description="Pick a client from Client Management, or add a new name.">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-xs font-medium text-slate-700">
              Client
              <select
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-100"
              >
                <option value="">Select a client…</option>
                {clientOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.client_name}
                  </option>
                ))}
                <option value={NEW_CLIENT}>+ A client not in the list</option>
              </select>
            </label>
            {clientId === NEW_CLIENT && (
              <label className="flex flex-col gap-1.5 text-xs font-medium text-slate-700">
                Client name
                <input
                  value={newClientName}
                  onChange={(e) => setNewClientName(e.target.value)}
                  placeholder="ABC Corporation Ltd"
                  className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-100"
                />
              </label>
            )}
          </div>
          {chosenClient && (
            <p className="mt-2 text-xs text-slate-500">Details already held for this client are used to fill in the fact finder too.</p>
          )}
          {tried && problems.client && <p className="mt-2 text-xs font-medium text-rose-600">{problems.client}</p>}
        </Step>

        <Step number={2} title="Fact finder template" description="Your own templates, from Settings.">
          {templates.isLoading && <Spinner label="Loading templates…" />}
          {templates.data && templates.data.total === 0 && (
            <Alert tone="info">
              No templates yet. <Link to="/settings" className="font-semibold text-accent-text hover:underline">Upload one in Settings</Link>.
            </Alert>
          )}
          <div className="grid gap-3 md:grid-cols-2">
            {templates.data?.items.map((t) => {
              const selected = t.id === templateId;
              const count = t.sections.reduce((n, s) => n + s.questions.length, 0);
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setTemplateId(t.id)}
                  className={cn(
                    "flex items-start gap-3 rounded-lg border p-4 text-left transition-colors",
                    selected ? "border-sky-500 bg-sky-50 ring-1 ring-sky-500" : "border-slate-200 bg-white hover:bg-slate-50",
                  )}
                >
                  <span
                    className={cn(
                      "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border",
                      selected ? "border-sky-600 bg-sky-600 text-white" : "border-slate-300 bg-white",
                    )}
                  >
                    {selected && <Check className="size-3" aria-hidden />}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-slate-900">
                      {t.name}
                      {t.is_default && <span className="ml-2 text-[11px] font-medium text-emerald-700">Default</span>}
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-500">
                      {count} questions · <span className="font-mono">{t.file_name}</span>
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          {tried && problems.template && <p className="mt-2 text-xs font-medium text-rose-600">{problems.template}</p>}
        </Step>

        <Step
          number={3}
          title="Last year's schedules"
          description="Policy schedules, the previous proposal or fact finder, claims experience. The more you add, the more we can fill in."
        >
          <FileDropzone
            disabled={create.isPending}
            title="Drop the client's documents here"
            hint="PDF, Word or Excel, up to 20 files."
            onFilesSelected={(picked) =>
              setFiles((current) => {
                const seen = new Set(current.map((f) => `${f.name}:${f.size}`));
                return [...current, ...picked.filter((f) => !seen.has(`${f.name}:${f.size}`))];
              })
            }
          />
          {files.length > 0 && (
            <ul className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200">
              {files.map((file, index) => (
                <li key={`${file.name}-${index}`} className="flex items-center gap-3 px-3 py-2.5 text-xs">
                  <FileText className="size-4 text-slate-400" aria-hidden />
                  <span className="min-w-0 flex-1 truncate font-medium text-slate-800">{file.name}</span>
                  <span className="font-mono text-slate-400">{formatBytes(file.size)}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${file.name}`}
                    onClick={() => setFiles((current) => current.filter((_, i) => i !== index))}
                    className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {tried && problems.files && <p className="mt-2 text-xs font-medium text-rose-600">{problems.files}</p>}
        </Step>

        {create.isError && <Alert tone="danger">{getErrorMessage(create.error, "Could not start the fact finder.")}</Alert>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => navigate(FACT_FINDER_PATH)}>
            Cancel
          </Button>
          <Button type="submit" loading={create.isPending}>
            {!create.isPending && <Sparkles aria-hidden />} Read and fill in
          </Button>
        </div>
      </form>
    </AppShell>
  );
}
