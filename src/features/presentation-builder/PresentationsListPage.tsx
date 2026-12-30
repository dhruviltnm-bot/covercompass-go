import { Link, useNavigate } from "react-router-dom";
import { FolderInput, Globe, Plus, Presentation as PresentationIcon } from "lucide-react";
import type { Presentation } from "@/api/types";
import { AppShell } from "@/components/layout/AppShell";
import { PageTitle } from "@/components/layout/PageTitle";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { DataTable, type DataTableColumn } from "@/components/Content";
import { EmptyState } from "@/components/EmptyState";
import { Spinner } from "@/components/Spinner";
import { getErrorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/utils";
import { useAreaAccess } from "@/auth/useAccess";
import { PRESENTATION_PATH } from "@/features/presentation-builder/presentationModel";
import { usePresentations } from "@/features/presentation-builder/usePresentations";

const STEPS = [
  {
    icon: FolderInput,
    label: "Drop in what you have",
    description: "Schedules, proposal forms, emails, contracts, and the risk in your own words.",
  },
  {
    icon: Globe,
    label: "Add what's public",
    description: "The client's website, Companies House and other public sources, for you to check.",
  },
  {
    icon: PresentationIcon,
    label: "Get one clear presentation",
    description: "Organised by section, with every line's source and what's still missing.",
  },
];

function whereItStands(p: Presentation) {
  if (p.status === "building")
    return (
      <span className="inline-flex items-center gap-2 text-indigo-text">
        <Spinner size="sm" /> Putting it together
      </span>
    );
  if (p.changed) return "New information to bring in";
  if (p.gaps.length) return `${p.gaps.length} thing${p.gaps.length === 1 ? "" : "s"} missing`;
  return "Nothing missing";
}

const columns: DataTableColumn<Presentation>[] = [
  {
    key: "client",
    header: "Client",
    cell: (p) => (
      <Link to={`${PRESENTATION_PATH}/${p.id}`} className="font-medium text-label hover:underline">
        {p.client_name}
      </Link>
    ),
  },
  { key: "documents", header: "Documents", numeric: true, cell: (p) => p.documents.length },
  { key: "status", header: "Where it stands", cell: whereItStands },
  {
    key: "updated",
    header: "Last updated",
    hideBelow: "md",
    cell: (p) => formatDate(p.updated_at),
  },
  { key: "by", header: "Started by", hideBelow: "lg", cell: (p) => p.created_by },
];

/** `/presentation-builder` (2026-11-25, project owner): every client presentation. */
export default function PresentationsListPage() {
  const { canEdit } = useAreaAccess("presentation_builder");
  const navigate = useNavigate();
  const query = usePresentations();

  return (
    <AppShell title="Presentation Builder">
      <div className="flex flex-col gap-6">
        <PageTitle
          title="Presentation Builder"
          description="Put everything you have on a client, and what's publicly known about them, into one presentation for insurers."
          actions={
            canEdit && (
              <Button
                leadingIcon={<Plus aria-hidden />}
                onClick={() => navigate(`${PRESENTATION_PATH}/new`)}
              >
                New presentation
              </Button>
            )
          }
        />
        <ol className="grid gap-3 md:grid-cols-3">
          {STEPS.map(({ icon: Icon, label, description }, i) => (
            <li
              key={label}
              className="flex gap-3 rounded-card border border-separator bg-bg-elevated p-4"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-control bg-tint-accent text-accent-text">
                <Icon className="size-[18px]" aria-hidden />
              </span>
              <span>
                <span className="block text-subheadline font-semibold text-label">
                  {i + 1}. {label}
                </span>
                <span className="mt-0.5 block text-footnote text-label-secondary">
                  {description}
                </span>
              </span>
            </li>
          ))}
        </ol>
        {query.isLoading && <Spinner label="Loading presentations…" />}
        {query.isError && (
          <Alert tone="danger">
            {getErrorMessage(query.error, "Could not load the presentations.")}
          </Alert>
        )}
        {query.data && (
          <DataTable
            caption="Presentations"
            columns={columns}
            rows={query.data.items}
            rowKey={(p) => p.id}
            empty={
              <EmptyState
                icon={PresentationIcon}
                title="No presentations yet"
                description="Choose New presentation and drop in what you have on a client."
              />
            }
          />
        )}
      </div>
    </AppShell>
  );
}
