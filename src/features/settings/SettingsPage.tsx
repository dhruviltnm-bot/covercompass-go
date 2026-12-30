import { useState } from "react";
import { Link } from "react-router-dom";
import { FileText, FileType2, Star, Upload } from "lucide-react";
import type { FactFinderTemplate } from "@/api/types";
import { AppShell } from "@/components/layout/AppShell";
import { useIsAccountOwner, useMyAccess } from "@/auth/useAccess";
import { NetworkCard } from "@/features/network/NetworkCard";
import { PageTitle } from "@/components/layout/PageTitle";
import { Spinner } from "@/components/Spinner";
import { Alert } from "@/components/Alert";
import { Modal, ModalActions } from "@/components/Modal";
import { Button } from "@/components/Button";
import { TextField } from "@/components/TextField";
import { FileDropzone } from "@/components/FileDropzone";
import { PollingBanner } from "@/components/PollingBanner";
import { Menu } from "@/components/Overlay";
import { useToast } from "@/components/toastContext";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";
import { formatBytes, formatDate } from "@/lib/utils";
import { FEATURE_NAME } from "@/features/fact-finder-autofill/factFinderModel";
import { ChecklistsSection } from "@/features/settings/ChecklistsSection";
import {
  useDeleteTemplate,
  useTemplates,
  useUpdateTemplate,
  useUploadTemplate,
} from "@/features/fact-finder-autofill/useFactFinders";

const questionCount = (t: FactFinderTemplate) => t.sections.reduce((n, s) => n + s.questions.length, 0);
const scoredCount = (t: FactFinderTemplate) => t.sections.reduce((n, s) => n + s.questions.filter((q) => q.scoring).length, 0);

/**
 * `/settings` (2026-11-11). Comparison checklists (below) and the brokerage's own fact finder templates, which
 * Fact Finder Autofill fills in. Each is uploaded as a PDF or Word document and read into its
 * questions; one is the default for new fact finders.
 */
export default function SettingsPage() {
  const query = useTemplates();
  const update = useUpdateTemplate();
  const remove = useDeleteTemplate();
  const showToast = useToast();
  const [uploading, setUploading] = useState(false);
  const [previewing, setPreviewing] = useState<FactFinderTemplate | null>(null);
  const [deleting, setDeleting] = useState<FactFinderTemplate | null>(null);
  const templates = query.data?.items ?? [];
  const isOwner = useIsAccountOwner();
  const firmType = useMyAccess().data?.firm_type;

  return (
    <AppShell title="Settings">
      <div className="flex flex-col gap-6">
        <PageTitle title="Settings" description="Set up Cover Compass Go for your brokerage." />
        {isOwner && <NetworkCard side={firmType === "underwriter" ? "underwriter" : "broker"} />}

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_0_rgba(15,23,42,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Fact finder templates</h2>
              <p className="mt-0.5 max-w-2xl text-xs text-slate-500">
                Upload your own fact finder as a PDF or Word document. {FEATURE_NAME} reads its questions and fills them
                in from each client's schedules, and Risk Scoring scores a client's answers with each template's expected answers
                and points (Scoring). The default template is chosen for new fact finders.
              </p>
            </div>
            <Button leadingIcon={<Upload aria-hidden />} onClick={() => setUploading(true)}>
              Upload template
            </Button>
          </div>

          {query.isLoading && (
            <div className="p-6">
              <Spinner label="Loading templates…" />
            </div>
          )}
          {query.isError && (
            <div className="p-6">
              <Alert tone="danger">{getErrorMessage(query.error, "Could not load your templates.")}</Alert>
            </div>
          )}
          {query.data &&
            (templates.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-sm font-semibold text-slate-900">No templates yet</p>
                <p className="mt-1 text-xs text-slate-500">Upload your fact finder to start using {FEATURE_NAME}.</p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {templates.map((template) => (
                  <li key={template.id} className="flex flex-wrap items-center gap-4 px-6 py-4">
                    <span
                      className={cn(
                        "flex size-10 shrink-0 items-center justify-center rounded-lg",
                        template.file_type === "word" ? "bg-sky-50 text-sky-700" : "bg-rose-50 text-rose-700",
                      )}
                    >
                      {template.file_type === "word" ? <FileType2 className="size-5" aria-hidden /> : <FileText className="size-5" aria-hidden />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
                        {template.name}
                        {template.is_default && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                            <Star className="size-3" aria-hidden /> Default
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        <span className="font-mono">{template.file_name}</span> · {template.sections.length} sections,{" "}
                        {questionCount(template)} questions ({scoredCount(template)} scored) · uploaded {formatDate(template.uploaded_at)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewing(template)}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        View questions
                      </button>
                      <Link
                        to={`/settings/templates/${template.id}/scoring`}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Scoring
                      </Link>
                      <Menu
                        trigger={
                          <button
                            type="button"
                            aria-label={`More for ${template.name}`}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            •••
                          </button>
                        }
                        items={[
                          {
                            key: "default",
                            label: "Make default",
                            disabled: template.is_default,
                            onSelect: () =>
                              update.mutate(
                                { id: template.id, payload: { is_default: true } },
                                { onSuccess: () => showToast(`${template.name} is now the default`) },
                              ),
                          },
                          { key: "delete", label: "Delete", destructive: true, onSelect: () => setDeleting(template) },
                        ]}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            ))}
        </section>

        <ChecklistsSection />
      </div>

      <UploadTemplateModal open={uploading} onClose={() => setUploading(false)} />

      <Modal
        open={previewing !== null}
        onClose={() => setPreviewing(null)}
        size="lg"
        title={previewing?.name ?? ""}
        description={previewing ? `${questionCount(previewing)} questions read from ${previewing.file_name}` : undefined}
      >
        <div className="flex max-h-[60vh] flex-col gap-5 overflow-y-auto pr-1">
          {previewing?.sections.map((section) => (
            <section key={section.key}>
              <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{section.label}</h3>
              <ol className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                {section.questions.map((question) => (
                  <li key={question.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm text-slate-800">
                    <span>
                      {question.label}
                      {question.required && <span className="ml-0.5 text-rose-600">*</span>}
                    </span>
                    <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                      {question.type.replace("_", " ")}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      </Modal>

      <Modal open={deleting !== null} onClose={() => setDeleting(null)} title="Delete this template?">
        <div className="flex flex-col gap-4">
          <p className="text-sm text-slate-600">
            <strong className="text-slate-900">{deleting?.name}</strong> won't be offered for new fact finders. Fact finders
            already started with it keep their questions.
          </p>
          {remove.isError && <Alert tone="danger">{getErrorMessage(remove.error, "Could not delete the template.")}</Alert>}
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
                    showToast("Template deleted");
                    setDeleting(null);
                  },
                })
              }
            >
              Delete template
            </Button>
          </ModalActions>
        </div>
      </Modal>
    </AppShell>
  );
}

function UploadTemplateModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const upload = useUploadTemplate();
  const showToast = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState("");
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setFile(null);
    setName("");
    setReading(false);
    setError(null);
    upload.reset();
    onClose();
  };

  const pick = (files: File[]) => {
    const chosen = files[0];
    if (!chosen) return;
    if (!/\.(pdf|docx?)$/i.test(chosen.name)) {
      setError("Upload the template as a PDF or Word document.");
      return;
    }
    setError(null);
    setFile(chosen);
    if (!name) setName(chosen.name.replace(/\.(pdf|docx?)$/i, "").replace(/[_-]+/g, " "));
  };

  const save = () => {
    if (!file || !name.trim()) return;
    setReading(true);
    window.setTimeout(() => {
      upload.mutate(
        { name: name.trim(), file_name: file.name, size_bytes: file.size },
        {
          onSuccess: (template) => {
            showToast(`${template.name}: ${questionCount(template)} questions found`);
            close();
          },
          onError: () => setReading(false),
        },
      );
    }, 2200);
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Upload fact finder template"
      description="Your blank fact finder, as you send it to clients. We read its questions so they can be filled in for you."
    >
      <div className="flex flex-col gap-4">
        {!file ? (
          <FileDropzone
            multiple={false}
            accept=".pdf,.doc,.docx"
            title="Drop your fact finder here"
            hint="PDF or Word document."
            onFilesSelected={pick}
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
        <TextField label="Template name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Commercial fact finder" />
        {reading && <PollingBanner label="Reading the template and finding its questions…" />}
        {error && <Alert tone="warning">{error}</Alert>}
        {upload.isError && <Alert tone="danger">{getErrorMessage(upload.error, "Could not add the template.")}</Alert>}
        <ModalActions>
          <Button variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button disabled={!file || !name.trim()} loading={reading} onClick={save}>
            Add template
          </Button>
        </ModalActions>
      </div>
    </Modal>
  );
}
