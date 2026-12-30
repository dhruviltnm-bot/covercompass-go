import { useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, FileText, Target, X } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PageTitle } from "@/components/layout/PageTitle";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Alert } from "@/components/Alert";
import { Select } from "@/components/Select";
import { TextField } from "@/components/TextField";
import { FileDropzone } from "@/components/FileDropzone";
import { getErrorMessage } from "@/lib/errors";
import { formatBytes } from "@/lib/utils";
import { useClients } from "@/features/clients/useClients";
import { industryLabel } from "@/features/clients/clientModel";
import { useCreateAttackAnalysis } from "@/features/attack-intelligence/useAttackAnalyses";
import { ATTACK_PATH } from "@/features/attack-intelligence/attackModel";

const NEW_CLIENT = "__new__";

/**
 * `/attack-intelligence/new` (2026-11-13): choose the prospect (an existing client or a new name)
 * and upload their current insurer's quote or policy. Nothing is saved until Find weak points.
 */
export default function NewAttackPage() {
  const navigate = useNavigate();
  const clients = useClients();
  const create = useCreateAttackAnalysis();
  const [clientId, setClientId] = useState("");
  const [newName, setNewName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [tried, setTried] = useState(false);

  const options = useMemo(
    () => [
      ...[...(clients.data?.items ?? [])]
        .sort((a, b) => a.client_name.localeCompare(b.client_name))
        .map((c) => ({ value: c.id, label: [c.client_name, industryLabel(c.industry)].filter(Boolean).join(" · ") })),
      { value: NEW_CLIENT, label: "+ A prospect not in Client Management" },
    ],
    [clients.data],
  );

  const isNew = clientId === NEW_CLIENT;
  const clientName = isNew ? newName.trim() : (clients.data?.items.find((c) => c.id === clientId)?.client_name ?? "");
  const missingClient = !clientName;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (missingClient || !file) return;
    create.mutate(
      { client_id: isNew ? null : clientId, client_name: clientName, document_name: file.name },
      { onSuccess: (analysis) => navigate(`${ATTACK_PATH}/${analysis.id}`) },
    );
  };

  return (
    <AppShell title="New attack analysis">
      <form onSubmit={submit} className="flex flex-col gap-6" noValidate>
        <Link to={ATTACK_PATH} className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900">
          <ArrowLeft className="size-4" aria-hidden /> Attack Intelligence
        </Link>
        <PageTitle
          title="New attack analysis"
          description="Upload the prospect's current quote, schedule or policy wording. It's read for gaps, low limits, high excesses and harsh conditions."
        />
        <Card className="flex flex-col gap-5 md:p-7">
          <div className="grid gap-4 md:grid-cols-2">
            <Select
              label="Prospect"
              required
              placeholder={clients.isLoading ? "Loading clients…" : "Choose a client"}
              options={options}
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              error={tried && !clientId ? "Choose the prospect." : undefined}
            />
            {isNew && (
              <TextField
                label="Prospect name"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Hillside Farm Partnership"
                error={tried && !newName.trim() ? "Enter the prospect's name." : undefined}
              />
            )}
          </div>

          {file ? (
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
              multiple={false}
              disabled={create.isPending}
              accept=".pdf,.doc,.docx"
              title="Drop the incumbent's quote or policy here"
              hint="PDF or Word · one document. Include the insurer's name in the file name, e.g. Victor Farm Schedule.pdf"
              onFilesSelected={(files) => setFile(files[0] ?? null)}
            />
          )}
          {tried && !file && <Alert tone="warning">Upload the prospect's current quote or policy.</Alert>}
          {create.isError && <Alert tone="danger">{getErrorMessage(create.error, "Could not start the analysis.")}</Alert>}

          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => navigate(ATTACK_PATH)}>
              Cancel
            </Button>
            <Button type="submit" loading={create.isPending}>
              {!create.isPending && <Target aria-hidden />} Find weak points
            </Button>
          </div>
        </Card>
      </form>
    </AppShell>
  );
}
