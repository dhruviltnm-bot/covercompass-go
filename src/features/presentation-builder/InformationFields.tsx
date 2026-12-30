import { useState } from "react";
import { FileText, X } from "lucide-react";
import type {
  PresentationDocumentCategory,
  PresentationDocumentInput,
  PresentationSources,
} from "@/api/types";
import { Alert } from "@/components/Alert";
import { Checkbox } from "@/components/Choice";
import { FileDropzone } from "@/components/FileDropzone";
import { Select } from "@/components/Select";
import { TextField } from "@/components/TextField";
import { formatBytes } from "@/lib/utils";
import {
  ACCEPTED_FILES,
  CATEGORY_LABEL,
  MAX_PRESENTATION_DOCUMENTS,
  PRESENTATION_CATEGORIES,
  categoryFor,
  isAcceptedFile,
} from "@/lib/presentationDocuments";
import { SOURCE_OPTIONS } from "@/features/presentation-builder/presentationModel";

const CATEGORY_OPTIONS = PRESENTATION_CATEGORIES.map((value) => ({
  value,
  label: CATEGORY_LABEL[value],
}));

/** The "drop everything here" zone: sorts each file by its name and says which it couldn't take. */
export function DocumentDrop({
  existing,
  disabled,
  onAdd,
}: {
  existing: { name: string; size_bytes: number }[];
  disabled?: boolean;
  onAdd: (documents: PresentationDocumentInput[]) => void;
}) {
  const [problem, setProblem] = useState<string | null>(null);

  const add = (files: File[]) => {
    const seen = new Set(existing.map((d) => `${d.name}:${d.size_bytes}`));
    const refused: string[] = [];
    const fresh: PresentationDocumentInput[] = [];
    let repeats = 0;
    for (const f of files) {
      const key = `${f.name}:${f.size}`;
      if (!isAcceptedFile(f.name)) refused.push(f.name);
      else if (seen.has(key)) repeats += 1;
      else {
        seen.add(key);
        fresh.push({ name: f.name, size_bytes: f.size, category: categoryFor(f.name) });
      }
    }
    const accepted = fresh.slice(0, Math.max(0, MAX_PRESENTATION_DOCUMENTS - existing.length));
    const over = fresh.length - accepted.length;
    const problems = [
      refused.length && `We can't take this type of file: ${refused.join(", ")}.`,
      repeats && `Already added: ${repeats} file${repeats === 1 ? "" : "s"}.`,
      over && `Up to ${MAX_PRESENTATION_DOCUMENTS} documents are allowed, so ${over} left out.`,
    ].filter(Boolean);
    setProblem(problems.length ? problems.join(" ") : null);
    if (accepted.length) onAdd(accepted);
  };

  return (
    <div className="flex flex-col gap-3">
      <FileDropzone
        disabled={disabled}
        accept={ACCEPTED_FILES}
        title="Drop everything you have on the client here"
        hint="Previous schedules, proposal forms, client emails, contracts, claims, risk management. PDF, Word, Excel, PowerPoint, emails, text or pictures."
        onFilesSelected={add}
      />
      {problem && <Alert tone="warning">{problem}</Alert>}
    </div>
  );
}

/** The files so far, each with what kind it is (sorted by name; the broker can change it). */
export function DocumentList({
  documents,
  disabled,
  onCategory,
  onRemove,
}: {
  documents: {
    key: string;
    name: string;
    size_bytes: number;
    category: PresentationDocumentCategory;
  }[];
  disabled?: boolean;
  onCategory: (key: string, category: PresentationDocumentCategory) => void;
  onRemove: (key: string) => void;
}) {
  if (!documents.length) return null;
  return (
    <ul
      aria-label="Documents"
      className="divide-y divide-separator rounded-card border border-separator"
    >
      {documents.map((d) => (
        <li key={d.key} className="flex flex-col gap-2 px-4 py-2.5 md:flex-row md:items-center">
          <span className="flex min-w-0 flex-1 items-center gap-3">
            <FileText className="size-4 shrink-0 text-label-secondary" aria-hidden />
            <span className="min-w-0">
              <span className="block truncate text-subheadline font-medium text-label">
                {d.name}
              </span>
              <span className="block text-footnote text-label-secondary">
                {formatBytes(d.size_bytes)}
              </span>
            </span>
          </span>
          <span className="flex items-center gap-2">
            <Select
              id={`kind-${d.key}`}
              label={`Kind of document: ${d.name}`}
              hideLabel
              containerClassName="w-full md:w-64"
              disabled={disabled}
              options={CATEGORY_OPTIONS}
              value={d.category}
              onChange={(e) => onCategory(d.key, e.target.value as PresentationDocumentCategory)}
            />
            <button
              type="button"
              aria-label={`Remove ${d.name}`}
              disabled={disabled}
              onClick={() => onRemove(d.key)}
              className="rounded p-1.5 text-label-secondary hover:bg-fill hover:text-label disabled:opacity-50"
            >
              <X className="size-4" aria-hidden />
            </button>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Where to look for public information, and the details to look with. */
export function PublicSourceFields({
  website,
  companyNumber,
  sources,
  disabled,
  onWebsite,
  onCompanyNumber,
  onSources,
}: {
  website: string;
  companyNumber: string;
  sources: PresentationSources;
  disabled?: boolean;
  onWebsite: (value: string) => void;
  onCompanyNumber: (value: string) => void;
  onSources: (value: PresentationSources) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-2">
        <TextField
          label="Client's website"
          type="url"
          value={website}
          disabled={disabled}
          onChange={(e) => onWebsite(e.target.value)}
          placeholder="www.example.co.uk"
        />
        <TextField
          label="Company registration number"
          value={companyNumber}
          disabled={disabled}
          onChange={(e) => onCompanyNumber(e.target.value)}
          placeholder="e.g. 01234567"
          helperText="So the right company is found."
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {SOURCE_OPTIONS.map((o) => (
          <Checkbox
            key={o.key}
            label={o.label}
            description={o.description}
            checked={sources[o.key]}
            disabled={disabled}
            onCheckedChange={(checked) => onSources({ ...sources, [o.key]: checked })}
          />
        ))}
      </div>
      {sources.website && !website.trim() && (
        <p className="text-footnote text-label-secondary">
          Enter the website address to include the client&apos;s website.
        </p>
      )}
      <Alert tone="info">
        In this demo nothing is looked up online. Public findings are examples, and stay out of the
        presentation until you&apos;ve checked and ticked them.
      </Alert>
    </div>
  );
}
