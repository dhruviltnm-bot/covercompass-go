import { useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, FolderInput, Globe, PenLine, UserRound } from "lucide-react";
import type { PresentationDocumentInput } from "@/api/types";
import { AppShell } from "@/components/layout/AppShell";
import { PageTitle } from "@/components/layout/PageTitle";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { SectionTitle } from "@/components/Heading";
import { Select } from "@/components/Select";
import { TextArea } from "@/components/TextArea";
import { TextField } from "@/components/TextField";
import { getErrorMessage } from "@/lib/errors";
import { useClients } from "@/features/clients/useClients";
import {
  DocumentDrop,
  DocumentList,
  PublicSourceFields,
} from "@/features/presentation-builder/InformationFields";
import {
  PRESENTATION_PATH,
  STARTING_SOURCES,
} from "@/features/presentation-builder/presentationModel";
import { useCreatePresentation } from "@/features/presentation-builder/usePresentations";

const NEW_CLIENT = "__new__";
const keyOf = (d: PresentationDocumentInput) => `${d.name}:${d.size_bytes}`;

/** `/presentation-builder/new` (2026-11-25): drop in everything on a client. Nothing is saved until Build. */
export default function NewPresentationPage() {
  const navigate = useNavigate();
  const clients = useClients();
  const create = useCreatePresentation();
  const [clientId, setClientId] = useState("");
  const [newName, setNewName] = useState("");
  const [documents, setDocuments] = useState<PresentationDocumentInput[]>([]);
  const [notes, setNotes] = useState("");
  const [website, setWebsite] = useState("");
  const [companyNumber, setCompanyNumber] = useState("");
  const [sources, setSources] = useState(STARTING_SOURCES);
  const [tried, setTried] = useState(false);

  const options = useMemo(
    () => [
      ...[...(clients.data?.items ?? [])]
        .sort((a, b) => a.client_name.localeCompare(b.client_name))
        .map((c) => ({ value: c.id, label: c.client_name })),
      { value: NEW_CLIENT, label: "+ A client not in Client Management" },
    ],
    [clients.data],
  );
  const isNew = clientId === NEW_CLIENT;
  const client = clients.data?.items.find((c) => c.id === clientId);
  const clientName = isNew ? newName.trim() : (client?.client_name ?? "");
  const nothing = !documents.length && !notes.trim();

  const chooseClient = (id: string) => {
    setClientId(id);
    // Details for one client must not carry over to another.
    setWebsite(clients.data?.items.find((c) => c.id === id)?.website ?? "");
    setCompanyNumber("");
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (!clientName || nothing) return;
    create.mutate(
      {
        client_id: isNew ? null : clientId,
        client_name: clientName,
        documents,
        risk_notes: notes,
        website,
        company_number: companyNumber,
        sources,
      },
      { onSuccess: (p) => navigate(`${PRESENTATION_PATH}/${p.id}`) },
    );
  };

  return (
    <AppShell title="New presentation">
      <form onSubmit={submit} className="flex flex-col gap-6" noValidate>
        <Link
          to={PRESENTATION_PATH}
          className="inline-flex w-fit items-center gap-1.5 text-footnote font-medium text-label-secondary hover:text-label"
        >
          <ArrowLeft className="size-4" aria-hidden /> Presentation Builder
        </Link>
        <PageTitle
          title="New presentation"
          description="Add whatever you have, in any order. You can add more later."
        />

        <Card className="flex flex-col gap-4 md:p-7">
          <SectionTitle icon={UserRound} hue="accent" size="card">
            Client
          </SectionTitle>
          <div className="grid gap-4 md:grid-cols-2">
            <Select
              label="Client"
              required
              placeholder={clients.isLoading ? "Loading clients…" : "Choose a client"}
              options={options}
              value={clientId}
              onChange={(e) => chooseClient(e.target.value)}
              error={tried && !clientId ? "Choose the client." : undefined}
            />
            {isNew && (
              <TextField
                label="Client name"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                error={tried && !newName.trim() ? "Enter the client's name." : undefined}
              />
            )}
          </div>
          {clients.isError && (
            <Alert tone="danger">
              {getErrorMessage(clients.error, "Could not load your clients.")}
            </Alert>
          )}
        </Card>

        <Card className="flex flex-col gap-4 md:p-7">
          <SectionTitle icon={FolderInput} hue="teal" size="card">
            What you have
          </SectionTitle>
          <DocumentDrop
            existing={documents}
            disabled={create.isPending}
            onAdd={(added) => setDocuments((all) => [...all, ...added])}
          />
          <DocumentList
            documents={documents.map((d) => ({ ...d, key: keyOf(d) }))}
            disabled={create.isPending}
            onCategory={(key, category) =>
              setDocuments((all) => all.map((d) => (keyOf(d) === key ? { ...d, category } : d)))
            }
            onRemove={(key) => setDocuments((all) => all.filter((d) => keyOf(d) !== key))}
          />
        </Card>

        <Card className="flex flex-col gap-4 md:p-7">
          <SectionTitle icon={PenLine} hue="plum" size="card">
            Explain the risk
          </SectionTitle>
          <TextArea
            label="In your own words"
            rows={6}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="What the client does, what makes them a good risk, anything unusual, and what they want from an insurer."
          />
        </Card>

        <Card className="flex flex-col gap-4 md:p-7">
          <SectionTitle icon={Globe} hue="coral" size="card">
            Publicly available information
          </SectionTitle>
          <PublicSourceFields
            website={website}
            companyNumber={companyNumber}
            sources={sources}
            onWebsite={setWebsite}
            onCompanyNumber={setCompanyNumber}
            onSources={setSources}
          />
        </Card>

        {tried && !clientName && <Alert tone="warning">Choose the client, or enter their name.</Alert>}
        {tried && nothing && (
          <Alert tone="warning">Add at least one document, or explain the risk.</Alert>
        )}
        {create.isError && (
          <Alert tone="danger">
            {getErrorMessage(create.error, "Could not build the presentation.")}
          </Alert>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => navigate(PRESENTATION_PATH)}>
            Cancel
          </Button>
          <Button type="submit" loading={create.isPending}>
            Build presentation
          </Button>
        </div>
      </form>
    </AppShell>
  );
}
