import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AlertTriangle, FileText, Plus, Search, Trash2 } from "lucide-react";
import type { AppetiteDocumentType, AppetiteGuide } from "@/api/types";
import { Button } from "@/components/Button";
import { Spinner } from "@/components/Spinner";
import { Alert } from "@/components/Alert";
import { EmptyState } from "@/components/EmptyState";
import { Modal, ModalActions } from "@/components/Modal";
import { TextField } from "@/components/TextField";
import { Select } from "@/components/Select";
import { FileDropzone } from "@/components/FileDropzone";
import { useToast } from "@/components/toastContext";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/utils";
import {
  useAppetiteGuides,
  useCreateAppetiteGuide,
  useDeleteAppetiteGuide,
} from "@/features/insurer-matching/useInsurerMatching";
import { useAreaAccess } from "@/auth/useAccess";
import {
  COVERAGE_CATEGORIES,
  DOCUMENT_TYPE_OPTIONS,
  PANEL,
  PILL,
  RISK_APPETITE_META,
  documentTypeLabel,
  initialsOf,
  premiumRange,
} from "@/features/insurer-matching/insurerMatchingModel";

/** The appetite guides behind Insurer Matching: browse, filter, add and remove. */
export function AppetiteGuidesPanel() {
  const { canEdit } = useAreaAccess("insurer_matching");
  const query = useAppetiteGuides();
  const [params, setParams] = useSearchParams();
  const search = params.get("q") ?? "";
  const [category, setCategory] = useState("All");
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<AppetiteGuide | null>(null);
  const remove = useDeleteAppetiteGuide();
  const showToast = useToast();

  const guides = query.data?.items ?? [];
  const categories = [
    "All",
    ...COVERAGE_CATEGORIES.filter((c) => guides.some((g) => g.coverage_category === c)),
  ];
  const term = search.trim().toLowerCase();
  const shown = guides.filter(
    (g) =>
      (category === "All" || g.coverage_category === category) &&
      (!term ||
        [
          g.underwriter_name,
          g.coverage_category,
          ...(g.data?.target_sectors ?? []),
          ...(g.data?.specialty_focus ?? []),
        ]
          .join(" ")
          .toLowerCase()
          .includes(term)),
  );

  const setSearch = (value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set("q", value);
    else next.delete("q");
    setParams(next, { replace: true });
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <div role="group" aria-label="Coverage category" className="flex flex-wrap gap-1.5">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={category === c}
              onClick={() => setCategory(c)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                category === c
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900",
              )}
            >
              {c}
            </button>
          ))}
        </div>
        <label className="relative ml-auto min-w-[14rem] flex-1 sm:max-w-xs">
          <span className="sr-only">Search appetite guides</span>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
            aria-hidden
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search insurer, sector or specialty…"
            className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-100"
          />
        </label>
        {canEdit && (
          <Button leadingIcon={<Plus aria-hidden />} onClick={() => setAdding(true)}>
            Add appetite guide
          </Button>
        )}
      </div>

      {query.isLoading && <Spinner label="Loading appetite guides…" />}
      {query.isError && (
        <Alert tone="danger">
          {getErrorMessage(query.error, "Could not load the appetite guides.")}
        </Alert>
      )}
      {query.data &&
        (shown.length === 0 ? (
          <EmptyState
            icon={FileText}
            title={guides.length ? "No guides match" : "No appetite guides yet"}
            description={
              guides.length
                ? "Try another category or search."
                : "Add insurers' appetite guides to start matching clients."
            }
          />
        ) : (
          <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
            {shown.map((guide) => (
              <GuideCard
                key={guide.id}
                guide={guide}
                onDelete={canEdit ? () => setDeleting(guide) : undefined}
              />
            ))}
          </div>
        ))}

      <p className="text-xs text-slate-400">
        Demo data: these guides illustrate the feature and aren't the insurers' real appetite.
      </p>

      <AddGuideModal open={adding} onClose={() => setAdding(false)} />
      <Modal
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Remove this appetite guide?"
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-slate-600">
            <strong className="text-slate-900">{deleting?.underwriter_name}</strong>'s{" "}
            {deleting && documentTypeLabel(deleting.document_type).toLowerCase()} will no longer be
            used for matching.
          </p>
          {remove.isError && (
            <Alert tone="danger">
              {getErrorMessage(remove.error, "Could not remove the guide.")}
            </Alert>
          )}
          <ModalActions>
            <Button variant="secondary" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              loading={remove.isPending}
              onClick={() =>
                deleting &&
                remove.mutate(deleting.id, {
                  onSuccess: () => {
                    showToast(`${deleting.underwriter_name}'s guide removed`);
                    setDeleting(null);
                  },
                })
              }
            >
              Remove guide
            </Button>
          </ModalActions>
        </div>
      </Modal>
    </div>
  );
}

function Chips({
  items,
  max,
  tone = "neutral",
}: {
  items: string[];
  max: number;
  tone?: "neutral" | "red";
}) {
  if (!items.length) return <span className="text-xs text-slate-400">Not stated</span>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.slice(0, max).map((item) => (
        <span
          key={item}
          className={cn(
            PILL,
            tone === "red"
              ? "border-rose-200 bg-rose-50 text-rose-700"
              : "border-slate-200 bg-white text-slate-700",
          )}
        >
          {item}
        </span>
      ))}
      {items.length > max && (
        <span className="self-center text-xs text-slate-400">+{items.length - max} more</span>
      )}
    </div>
  );
}

function GuideCard({ guide, onDelete }: { guide: AppetiteGuide; onDelete?: () => void }) {
  const data = guide.data;
  const appetite = data?.risk_appetite ? RISK_APPETITE_META[data.risk_appetite] : null;
  return (
    <article className={cn(PANEL, "flex flex-col")}>
      <div className="flex items-start gap-3 border-b border-slate-100 p-5">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700">
          {initialsOf(guide.underwriter_name)}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-bold text-slate-900">{guide.underwriter_name}</h3>
          <p className="truncate text-xs text-slate-500">{guide.filename}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <span className={cn(PILL, "border-sky-200 bg-sky-50 text-sky-800")}>
              {guide.coverage_category}
            </span>
            <span className={cn(PILL, "border-slate-200 text-slate-600")}>
              {documentTypeLabel(guide.document_type)}
            </span>
            {appetite && <span className={cn(PILL, appetite.className)}>{appetite.label}</span>}
          </div>
        </div>
        {onDelete && (
          <button
            type="button"
            aria-label={`Remove ${guide.underwriter_name}'s guide`}
            title="Remove guide"
            onClick={onDelete}
            className="flex size-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
          >
            <Trash2 className="size-4" aria-hidden />
          </button>
        )}
      </div>

      {guide.status === "processing" || !data ? (
        <div className="flex flex-1 items-center gap-3 p-5">
          <Spinner size="sm" className="border-violet-200 border-t-violet-600" />
          <span className="text-xs text-slate-600">
            Reading the guide: sectors, limits, premiums and exclusions…
          </span>
        </div>
      ) : (
        <dl className="flex flex-1 flex-col gap-3.5 p-5 text-xs">
          <GuideFact label="Target sectors">
            <Chips items={data.target_sectors} max={3} />
          </GuideFact>
          <GuideFact label="Specialty">
            <Chips items={data.specialty_focus} max={2} />
          </GuideFact>
          <div className="grid grid-cols-2 gap-3">
            <GuideFact label="Premium range">
              <span className="font-medium text-slate-800">
                {premiumRange(data.minimum_premium, data.maximum_premium)}
              </span>
            </GuideFact>
            <GuideFact label="Regions">
              <span className="font-medium text-slate-800">
                {data.geographic_coverage.join(", ") || "Not stated"}
              </span>
            </GuideFact>
          </div>
          {data.exclusions.length > 0 && (
            <GuideFact label="Exclusions">
              <Chips items={data.exclusions} max={2} tone="red" />
            </GuideFact>
          )}
          {data.placement_notes && (
            <p className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50/60 px-3 py-2 leading-5 text-amber-900">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              {data.placement_notes}
            </p>
          )}
        </dl>
      )}
      <p className="border-t border-slate-100 px-5 py-2.5 text-[11px] text-slate-400">
        Added {formatDate(guide.created_at)} by {guide.uploaded_by}
      </p>
    </article>
  );
}

function GuideFact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        {label}
      </dt>
      <dd>{children}</dd>
    </div>
  );
}

function AddGuideModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const create = useCreateAppetiteGuide();
  const showToast = useToast();
  const [name, setName] = useState("");
  const [type, setType] = useState<AppetiteDocumentType>("appetite_guide");
  const [category, setCategory] = useState("Farm Combined");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setName("");
    setType("appetite_guide");
    setCategory("Farm Combined");
    setFile(null);
    setError(null);
    create.reset();
    onClose();
  };

  const submit = () => {
    if (!name.trim()) return setError("Enter the insurer's name.");
    if (!file) return setError("Choose the guide to upload.");
    setError(null);
    create.mutate(
      {
        underwriter_name: name.trim(),
        document_type: type,
        coverage_category: category,
        filename: file.name,
      },
      {
        onSuccess: (guide) => {
          showToast(`Reading ${guide.underwriter_name}'s guide`);
          close();
        },
      },
    );
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Add appetite guide"
      description="Upload an insurer's appetite guide, product brochure or terms. It's read for sectors, premiums, regions and exclusions."
      footer={
        <ModalActions>
          <Button variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button loading={create.isPending} onClick={submit}>
            Upload and read
          </Button>
        </ModalActions>
      }
    >
      <div className="flex flex-col gap-4">
        <TextField
          label="Insurer"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. NFU Mutual"
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Document type"
            value={type}
            onChange={(e) => setType(e.target.value as AppetiteDocumentType)}
            options={DOCUMENT_TYPE_OPTIONS}
          />
          <Select
            label="Coverage category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            options={COVERAGE_CATEGORIES.map((c) => ({ value: c, label: c }))}
          />
        </div>
        {file ? (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2.5 text-sm">
            <span className="flex min-w-0 items-center gap-2 text-slate-800">
              <FileText className="size-4 shrink-0 text-slate-400" aria-hidden />
              <span className="truncate">{file.name}</span>
            </span>
            <Button size="sm" variant="destructive-plain" onClick={() => setFile(null)}>
              Remove
            </Button>
          </div>
        ) : (
          <FileDropzone
            compact
            multiple={false}
            accept=".pdf,.doc,.docx,.txt"
            title="Drop the guide here"
            hint="PDF, Word or text · one file"
            onFilesSelected={(files) => setFile(files[0] ?? null)}
          />
        )}
        {(error || create.isError) && (
          <Alert tone="danger">
            {error ?? getErrorMessage(create.error, "Could not add the guide.")}
          </Alert>
        )}
      </div>
    </Modal>
  );
}
