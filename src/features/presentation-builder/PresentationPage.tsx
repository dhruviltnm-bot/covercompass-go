import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, FileText, Pencil, RefreshCw, Trash2 } from "lucide-react";
import type { Presentation, PresentationItem } from "@/api/types";
import { AppShell } from "@/components/layout/AppShell";
import { PageTitle } from "@/components/layout/PageTitle";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Checkbox } from "@/components/Choice";
import { Modal, ModalActions } from "@/components/Modal";
import { PollingBanner } from "@/components/PollingBanner";
import { Spinner } from "@/components/Spinner";
import { Tabs } from "@/components/Tabs";
import { TextArea } from "@/components/TextArea";
import { useToast } from "@/components/toastContext";
import { useAreaAccess } from "@/auth/useAccess";
import { cn } from "@/lib/cn";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime } from "@/lib/utils";
import {
  DocumentDrop,
  DocumentList,
  PublicSourceFields,
} from "@/features/presentation-builder/InformationFields";
import { PRESENTATION_PATH } from "@/features/presentation-builder/presentationModel";
import {
  useAddDocuments,
  useBuildPresentation,
  useCategoriseDocument,
  useDeletePresentation,
  usePresentation,
  useRemoveDocument,
  useUpdateItem,
  useUpdatePresentation,
} from "@/features/presentation-builder/usePresentations";

type View = "presentation" | "information";

/**
 * `/presentation-builder/:id` (2026-11-25, project owner): the presentation, section by section with
 * each line's source, and the information it's made from. The report insurers receive is still to come.
 */
export default function PresentationPage() {
  const { presentationId } = useParams();
  const query = usePresentation(presentationId);
  const p = query.data;
  return (
    <AppShell title="Presentation">
      <div className="flex flex-col gap-6">
        <Link
          to={PRESENTATION_PATH}
          className="inline-flex w-fit items-center gap-1.5 text-footnote font-medium text-label-secondary hover:text-label"
        >
          <ArrowLeft className="size-4" aria-hidden /> Presentation Builder
        </Link>
        {query.isLoading && <Spinner label="Loading the presentation…" />}
        {query.isError && (
          <Alert tone="danger">{getErrorMessage(query.error, "Could not load the presentation.")}</Alert>
        )}
        {p && <Workspace key={p.id} presentation={p} />}
      </div>
    </AppShell>
  );
}

function Workspace({ presentation: p }: { presentation: Presentation }) {
  const { canEdit } = useAreaAccess("presentation_builder");
  const build = useBuildPresentation(p.id);
  const remove = useDeletePresentation();
  const navigate = useNavigate();
  const showToast = useToast();
  const [view, setView] = useState<View>("presentation");
  const [deleting, setDeleting] = useState(false);
  const building = p.status === "building";

  return (
    <>
      <PageTitle
        title={p.client_name}
        description={
          p.built_at
            ? `Put together ${formatDateTime(p.built_at)} from ${p.documents.length} document${p.documents.length === 1 ? "" : "s"}`
            : "New presentation"
        }
        actions={
          <>
            {canEdit && (
              <Button
                variant="destructive-plain"
                leadingIcon={<Trash2 aria-hidden />}
                onClick={() => setDeleting(true)}
              >
                Delete
              </Button>
            )}
            <Button variant="secondary" leadingIcon={<FileText aria-hidden />} disabled>
              Create report (coming soon)
            </Button>
            {canEdit && p.changed && !building && (
              <Button
                leadingIcon={<RefreshCw aria-hidden />}
                loading={build.isPending}
                onClick={() => build.mutate(undefined, { onSuccess: () => setView("presentation") })}
              >
                Update presentation
              </Button>
            )}
          </>
        }
      />
      {build.isError && (
        <Alert tone="danger">{getErrorMessage(build.error, "Could not update the presentation.")}</Alert>
      )}
      {building ? (
        <PollingBanner
          label="Putting the presentation together"
          hint="Sorting what you've added by section and bringing in public information. This takes a few seconds."
        />
      ) : (
        <>
          {p.changed && (
            <Alert tone="warning">
              The information has changed. Choose Update presentation to bring it in; your edits are kept.
            </Alert>
          )}
          <Tabs<View>
            className="[&>[role=tablist]]:overflow-y-hidden"
            label="Presentation"
            value={view}
            onValueChange={setView}
            tabs={[
              {
                value: "presentation",
                label: "Presentation",
                content: <Sections presentation={p} canEdit={canEdit} />,
              },
              {
                value: "information",
                label: `Company Information & Uploads (${p.documents.length})`,
                content: <Information presentation={p} canEdit={canEdit} />,
              },
            ]}
          />
        </>
      )}
      <Modal
        open={deleting}
        onClose={() => setDeleting(false)}
        title="Delete this presentation?"
        footer={
          <ModalActions>
            <Button variant="secondary" onClick={() => setDeleting(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              loading={remove.isPending}
              onClick={() =>
                remove.mutate(p.id, {
                  onSuccess: () => {
                    showToast("Presentation deleted");
                    navigate(PRESENTATION_PATH);
                  },
                })
              }
            >
              Delete presentation
            </Button>
          </ModalActions>
        }
      >
        <p className="text-body text-label-secondary">
          The presentation for {p.client_name}, its documents and your edits will be removed.
        </p>
        {remove.isError && (
          <Alert tone="danger">{getErrorMessage(remove.error, "Could not delete the presentation.")}</Alert>
        )}
      </Modal>
    </>
  );
}

function Sections({ presentation: p, canEdit }: { presentation: Presentation; canEdit: boolean }) {
  const update = useUpdateItem(p.id);
  const [editing, setEditing] = useState<PresentationItem | null>(null);
  return (
    <div className="flex flex-col gap-5 pt-5">
      {update.isError && !editing && (
        <Alert tone="danger">{getErrorMessage(update.error, "Could not save that change.")}</Alert>
      )}
      {p.gaps.length > 0 && (
        <Card className="md:p-6">
          <h2 className="text-headline text-label">Still missing</h2>
          <p className="text-footnote text-label-secondary">What insurers usually ask for.</p>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {p.gaps.map((g) => (
              <li key={g.id}>
                <span className="block text-subheadline font-medium text-label">{g.label}</span>
                <span className="block text-footnote text-label-secondary">{g.hint}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {p.sections.map((section) => (
        <Card key={section.key} className="overflow-hidden p-0 md:p-0">
          <div className="border-b border-separator px-5 py-4">
            <h2 className="text-headline text-label">{section.title}</h2>
            {section.key === "public" && (
              <p className="text-footnote text-label-secondary">
                Tick each finding once you've checked it's about this client.
              </p>
            )}
          </div>
          <ul className="-mt-px grid xl:grid-cols-2">
            {section.items.map((item) => (
              <li key={item.id} className="flex items-start gap-3 border-t border-separator px-5 py-3">
                <Checkbox
                  label={<span className="sr-only">Include {item.label}</span>}
                  checked={item.included}
                  disabled={!canEdit || update.isPending}
                  onCheckedChange={(included) =>
                    update.mutate({ itemId: item.id, payload: { included } })
                  }
                />
                <div className={cn("min-w-0 flex-1", !item.included && "opacity-55")}>
                  <div className="text-footnote font-medium text-label-secondary">{item.label}</div>
                  <div className="whitespace-pre-wrap break-words text-body text-label">{item.value}</div>
                  <div className="mt-0.5 break-words text-footnote text-label-secondary">
                    {item.source.name}
                    {item.example && <strong className="font-semibold text-orange-text"> · Example</strong>}
                    {item.edited && " · Edited"}
                    {!item.included && " · Left out"}
                  </div>
                </div>
                {canEdit && (
                  <Button
                    size="sm"
                    variant="plain"
                    aria-label={`Edit ${item.label}`}
                    leadingIcon={<Pencil aria-hidden />}
                    onClick={() => {
                      update.reset();
                      setEditing(item);
                    }}
                  >
                    Edit
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </Card>
      ))}
      {editing && (
        <EditItemModal
          key={editing.id}
          item={editing}
          saving={update.isPending}
          error={update.isError ? getErrorMessage(update.error, "Could not save that change.") : null}
          onClose={() => setEditing(null)}
          onSave={(value) =>
            update.mutate(
              { itemId: editing.id, payload: { value } },
              { onSuccess: () => setEditing(null) },
            )
          }
        />
      )}
    </div>
  );
}

function EditItemModal({
  item,
  saving,
  error,
  onClose,
  onSave,
}: {
  item: PresentationItem;
  saving: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (value: string) => void;
}) {
  const [value, setValue] = useState(item.value);
  return (
    <Modal
      open
      onClose={onClose}
      title={`Edit ${item.label.toLowerCase()}`}
      description={item.source.name}
      footer={
        <ModalActions>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            loading={saving}
            disabled={!value.trim() || value.trim() === item.value}
            onClick={() => onSave(value)}
          >
            Save
          </Button>
        </ModalActions>
      }
    >
      <div className="flex flex-col gap-4">
        <TextArea label="Wording" rows={5} value={value} onChange={(e) => setValue(e.target.value)} />
        {error && <Alert tone="danger">{error}</Alert>}
      </div>
    </Modal>
  );
}

function Information({ presentation: p, canEdit }: { presentation: Presentation; canEdit: boolean }) {
  const add = useAddDocuments(p.id);
  const categorise = useCategoriseDocument(p.id);
  const removeDocument = useRemoveDocument(p.id);
  const update = useUpdatePresentation(p.id);
  const showToast = useToast();
  const saved = {
    risk_notes: p.risk_notes ?? "",
    website: p.website ?? "",
    company_number: p.company_number ?? "",
    sources: p.sources,
  };
  const [form, setForm] = useState(saved);
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  const busy = add.isPending || categorise.isPending || removeDocument.isPending;
  const documentError = add.error ?? categorise.error ?? removeDocument.error;

  return (
    <div className="flex flex-col gap-5 pt-5">
      <Card className="flex flex-col gap-4 md:p-6">
        <h2 className="text-headline text-label">Documents</h2>
        {canEdit && (
          <DocumentDrop
            existing={p.documents}
            disabled={busy}
            onAdd={(documents) =>
              add.mutate(documents, {
                onSuccess: () =>
                  showToast(`${documents.length} document${documents.length === 1 ? "" : "s"} added`),
              })
            }
          />
        )}
        <DocumentList
          documents={p.documents.map((d) => ({ ...d, key: d.id }))}
          disabled={!canEdit || busy}
          onCategory={(documentId, category) => categorise.mutate({ documentId, category })}
          onRemove={(documentId) => removeDocument.mutate(documentId)}
        />
        {!canEdit && !p.documents.length && (
          <p className="text-body text-label-secondary">No documents added.</p>
        )}
        {documentError && (
          <Alert tone="danger">{getErrorMessage(documentError, "Could not update the documents.")}</Alert>
        )}
      </Card>
      <Card className="flex flex-col gap-5 md:p-6">
        <TextArea
          label="Explain the risk, in your own words"
          rows={6}
          disabled={!canEdit}
          value={form.risk_notes}
          onChange={(e) => setForm({ ...form, risk_notes: e.target.value })}
        />
        <h2 className="text-headline text-label">Publicly available information</h2>
        <PublicSourceFields
          website={form.website}
          companyNumber={form.company_number}
          sources={form.sources}
          disabled={!canEdit}
          onWebsite={(website) => setForm((f) => ({ ...f, website }))}
          onCompanyNumber={(company_number) => setForm((f) => ({ ...f, company_number }))}
          onSources={(sources) => setForm((f) => ({ ...f, sources }))}
        />
        {update.isError && (
          <Alert tone="danger">{getErrorMessage(update.error, "Could not save the information.")}</Alert>
        )}
        {canEdit && (
          <div className="flex justify-end">
            <Button
              variant="tinted"
              disabled={!dirty}
              loading={update.isPending}
              onClick={() =>
                update.mutate(form, {
                  onSuccess: (next) => {
                    setForm({
                      risk_notes: next.risk_notes ?? "",
                      website: next.website ?? "",
                      company_number: next.company_number ?? "",
                      sources: next.sources,
                    });
                    showToast("Information saved");
                  },
                })
              }
            >
              Save information
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}
