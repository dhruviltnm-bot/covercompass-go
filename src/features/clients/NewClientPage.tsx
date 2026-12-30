import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Check, FileText, FileUp, PencilLine, Sparkles } from "lucide-react";
import type { ClientDetails } from "@/api/types";
import { AppShell } from "@/components/layout/AppShell";
import { PageTitle } from "@/components/layout/PageTitle";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Alert } from "@/components/Alert";
import { TextField } from "@/components/TextField";
import { Select } from "@/components/Select";
import { FileDropzone } from "@/components/FileDropzone";
import { PollingBanner } from "@/components/PollingBanner";
import { useToast } from "@/components/toastContext";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";
import { formatBytes } from "@/lib/utils";
import { CLIENTS_PATH, COVERAGE_TYPE_OPTIONS, industryLabel, formatMoney } from "@/features/clients/clientModel";
import { useCreateClient, useExtractClient } from "@/features/clients/useClients";

type Method = "upload" | "manual";

const METHODS: { key: Method; title: string; body: string; icon: typeof FileUp; badge?: string }[] = [
  {
    key: "upload",
    title: "Upload a document",
    body: "A proposal form, fact finder or last year's schedule. We read the client's details and fill them in for you.",
    icon: FileUp,
    badge: "Quickest",
  },
  {
    key: "manual",
    title: "Enter details manually",
    body: "Just the client reference, name and product type. Add the rest later from the client's details.",
    icon: PencilLine,
  },
];

/**
 * `/clients/new` (2026-11-12, project owner: "adding a new client feels too onerous"). Laid out like
 * the haulage platform's New submission page: choose how to add the client, upload first. Either way
 * only three fields are asked for (client reference, client name, product type); everything else is
 * added later by editing the client's details.
 */
export default function NewClientPage() {
  const navigate = useNavigate();
  const showToast = useToast();
  const create = useCreateClient();
  const extract = useExtractClient();
  const [method, setMethod] = useState<Method>("upload");
  const [reference, setReference] = useState("");
  const [name, setName] = useState("");
  const [productType, setProductType] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [reading, setReading] = useState(false);
  const [found, setFound] = useState<{ details: Partial<ClientDetails>; source: string } | null>(null);
  const [tried, setTried] = useState(false);

  const read = () => {
    if (!file) return;
    setReading(true);
    // A short pause so the "reading" step is seen, as it would be against a real service.
    window.setTimeout(() => {
      extract.mutate(file.name, {
        onSuccess: (result) => {
          setReading(false);
          setFound({ details: result.details, source: result.source_document });
          setReference(result.details.client_reference ?? "");
          setName(result.details.client_name ?? "");
          setProductType(result.coverage_type ?? "");
        },
        onError: () => setReading(false),
      });
    }, 1800);
  };

  const showFields = method === "manual" || found !== null;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (!name.trim()) return;
    create.mutate(
      {
        // From a document, keep everything it found; the three fields below override it.
        ...(method === "upload" && found ? found.details : {}),
        client_reference: reference.trim() || null,
        client_name: name.trim(),
        coverage_type: productType || null,
      },
      {
        onSuccess: (client) => {
          showToast(`${client.client_name} added. Open it with View to add more details.`);
          navigate(CLIENTS_PATH);
        },
      },
    );
  };

  const switchMethod = (next: Method) => {
    setMethod(next);
    setTried(false);
    create.reset();
  };

  return (
    <AppShell title="Add client">
      <form onSubmit={submit} noValidate className="flex flex-col gap-6">
        <Link to={CLIENTS_PATH} className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900">
          <ArrowLeft className="size-4" aria-hidden /> Client Management
        </Link>
        <PageTitle
          title="Add client"
          description="Only three details are needed now: the client reference, name and product type. Add anything else later by editing the client's details."
        />

        <div role="radiogroup" aria-label="How to add the client" className="grid gap-3 md:grid-cols-2">
          {METHODS.map(({ key, title, body, icon: Icon, badge }) => {
            const selected = method === key;
            return (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => switchMethod(key)}
                className={cn(
                  "flex items-start gap-4 rounded-xl border bg-white p-5 text-left transition-colors",
                  selected ? "border-sky-500 ring-1 ring-sky-500" : "border-slate-200 hover:bg-slate-50",
                )}
              >
                <span
                  className={cn(
                    "flex size-10 shrink-0 items-center justify-center rounded-lg",
                    selected ? "bg-accent-fill text-white" : "bg-sky-50 text-accent-text",
                  )}
                >
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    {title}
                    {badge && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">{badge}</span>}
                  </span>
                  <span className="mt-1 block text-xs text-slate-500">{body}</span>
                </span>
                <span
                  className={cn(
                    "flex size-5 shrink-0 items-center justify-center rounded-full border",
                    selected ? "border-sky-600 bg-sky-600 text-white" : "border-slate-300 bg-white",
                  )}
                >
                  {selected && <Check className="size-3" aria-hidden />}
                </span>
              </button>
            );
          })}
        </div>

        <Card className="flex flex-col gap-5 md:p-7">
          {method === "upload" && !found && (
            <>
              {!file ? (
                <FileDropzone
                  multiple={false}
                  title="Drop the client's document here"
                  hint="A proposal form, fact finder or policy schedule: PDF, Word or Excel."
                  onFilesSelected={(files) => setFile(files[0] ?? null)}
                />
              ) : (
                <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs">
                  <FileText className="size-4 text-slate-400" aria-hidden />
                  <span className="min-w-0 flex-1 truncate font-medium text-slate-800">{file.name}</span>
                  <span className="font-mono text-slate-400">{formatBytes(file.size)}</span>
                  {!reading && (
                    <button type="button" onClick={() => setFile(null)} className="font-medium text-accent-text hover:underline">
                      Change
                    </button>
                  )}
                </div>
              )}
              {reading && <PollingBanner label="Reading the document and picking out the client's details…" />}
              {extract.isError && <Alert tone="danger">{getErrorMessage(extract.error, "Could not read the document.")}</Alert>}
              <div className="flex flex-wrap justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => navigate(CLIENTS_PATH)}>
                  Cancel
                </Button>
                <Button type="button" disabled={!file} loading={reading} onClick={read}>
                  {!reading && <Sparkles aria-hidden />} Read document
                </Button>
              </div>
            </>
          )}

          {showFields && (
            <>
              {method === "upload" && found && (
                <div className="flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2.5 text-xs text-sky-900">
                  <Sparkles className="mt-0.5 size-4 shrink-0 text-accent-text" aria-hidden />
                  <span>
                    Read from <strong>{found.source}</strong>. Check the three details below, then add the client.{" "}
                    <button
                      type="button"
                      onClick={() => {
                        setFound(null);
                        setFile(null);
                      }}
                      className="font-semibold text-accent-text hover:underline"
                    >
                      Use a different document
                    </button>
                  </span>
                </div>
              )}
              <div className="grid gap-4 md:grid-cols-[1fr_2fr_1.5fr]">
                <TextField label="Client reference" placeholder="CR-10234" value={reference} onChange={(e) => setReference(e.target.value)} />
                <TextField
                  label="Client name"
                  required
                  placeholder="ABC Corporation Ltd"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  error={tried && !name.trim() ? "Enter the client's name." : undefined}
                />
                <Select
                  label="Product type"
                  placeholder="Select product type"
                  options={COVERAGE_TYPE_OPTIONS.map((o) => ({ value: o, label: o }))}
                  value={productType}
                  onChange={(e) => setProductType(e.target.value)}
                />
              </div>
              {method === "upload" && found && <AlsoFound details={found.details} />}
              {create.isError && <Alert tone="danger">{getErrorMessage(create.error, "Could not add the client.")}</Alert>}
              <div className="flex flex-wrap justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => navigate(CLIENTS_PATH)}>
                  Cancel
                </Button>
                <Button type="submit" loading={create.isPending}>
                  Add client
                </Button>
              </div>
            </>
          )}
        </Card>
      </form>
    </AppShell>
  );
}

/** What else the document gave, saved with the client and editable later. */
function AlsoFound({ details }: { details: Partial<ClientDetails> }) {
  const items: [string, ReactNode][] = (
    [
      ["Industry", industryLabel(details.industry ?? null)],
      ["Address", [details.main_address, details.postcode].filter(Boolean).join(", ") || null],
      ["Contact", details.contact_email ?? null],
      ["Employees", details.employee_count ?? null],
      ["Turnover", formatMoney(details.total_revenue ?? null)],
      ["Renewal date", details.renewal_date ?? null],
      ["Cover needed", details.coverage_requirements?.length ? details.coverage_requirements.join(", ") : null],
    ] as [string, ReactNode][]
  ).filter(([, v]) => v !== null && v !== "");
  if (!items.length) return null;
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4">
      <p className="text-xs font-semibold text-slate-700">Also found, and saved with the client (you can edit these later):</p>
      <dl className="mt-2 grid gap-x-6 gap-y-1.5 text-xs sm:grid-cols-2">
        {items.map(([label, value]) => (
          <div key={label} className="flex gap-2">
            <dt className="w-24 shrink-0 text-slate-500">{label}</dt>
            <dd className="min-w-0 text-slate-800">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
