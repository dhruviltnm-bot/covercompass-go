import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeftRight, ArrowLeft, FileText, X } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PageTitle } from "@/components/layout/PageTitle";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Alert } from "@/components/Alert";
import { FileDropzone } from "@/components/FileDropzone";
import { getErrorMessage } from "@/lib/errors";
import { formatBytes } from "@/lib/utils";
import { useCreatePlacement } from "@/features/quote-comparison/usePlacements";
import { QUOTE_COMPARISON_PATH, STAGES } from "@/features/quote-comparison/placementModel";

/**
 * `/quote-comparison/new` (2026-11-11), laid out like New risk score: the three stages, then the
 * insurers' quote documents. The client, the insurers and the figures are read from the documents,
 * so there's nothing to type in.
 */
export default function NewComparisonPage() {
  const navigate = useNavigate();
  const create = useCreatePlacement();
  const [files, setFiles] = useState<File[]>([]);
  const [tried, setTried] = useState(false);

  const addFiles = (picked: File[]) =>
    setFiles((current) => {
      const seen = new Set(current.map((f) => `${f.name}:${f.size}`));
      return [...current, ...picked.filter((f) => !seen.has(`${f.name}:${f.size}`))];
    });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (files.length < 2) return;
    create.mutate(
      files.map((f) => ({ name: f.name, size_bytes: f.size })),
      { onSuccess: (placement) => navigate(`${QUOTE_COMPARISON_PATH}/${placement.id}`) },
    );
  };

  return (
    <AppShell title="New quote comparison">
      <form onSubmit={submit} className="flex flex-col gap-6" noValidate>
        <Link to={QUOTE_COMPARISON_PATH} className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900">
          <ArrowLeft className="size-4" aria-hidden /> Quote Comparison
        </Link>
        <PageTitle
          title="New quote comparison"
          description="Compare competing quotes before you present terms to the client. Nothing is saved until you choose Compare quotes."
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

        <Card className="flex flex-col gap-5 md:p-7">
          <FileDropzone
            disabled={create.isPending}
            title="Drop the insurers' quotes here"
            hint="Each insurer's quote, schedule and policy wording: PDF or Word, at least two insurers, up to 20 files."
            onFilesSelected={addFiles}
          />
          {tried && files.length < 2 && (
            <Alert tone="warning">Add the quotes from at least two insurers to compare.</Alert>
          )}
          {files.length > 0 && (
            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {files.map((file, index) => (
                <li key={`${file.name}-${file.size}-${index}`} className="flex items-center gap-3 px-3 py-2.5 text-xs">
                  <FileText className="size-4 text-slate-400" aria-hidden />
                  <span className="min-w-0 flex-1 truncate font-medium text-slate-800">{file.name}</span>
                  <span className="font-mono text-slate-400">{formatBytes(file.size)}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${file.name}`}
                    disabled={create.isPending}
                    onClick={() => setFiles((current) => current.filter((_, i) => i !== index))}
                    className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {create.isError && <Alert tone="danger">{getErrorMessage(create.error, "Could not start the comparison.")}</Alert>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => navigate(QUOTE_COMPARISON_PATH)}>
              Cancel
            </Button>
            <Button type="submit" loading={create.isPending}>
              {!create.isPending && <ArrowLeftRight aria-hidden />} Compare quotes
            </Button>
          </div>
        </Card>
      </form>
    </AppShell>
  );
}
