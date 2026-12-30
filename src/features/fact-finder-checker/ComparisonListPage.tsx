import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { GitCompareArrows, Plus } from "lucide-react";
import type { FactFinderComparison } from "@/api/types";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/Button";
import { DataTable } from "@/components/Content";
import { EmptyState } from "@/components/EmptyState";
import { PlainError } from "@/components/Feedback";
import { Modal, ModalActions } from "@/components/Modal";
import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import { StatusPill } from "@/components/StatusPill";
import { useToast } from "@/components/toastContext";
import { formatDateTime } from "@/lib/utils";
import { useAreaAccess } from "@/auth/useAccess";
import { ApiError, getErrorMessage } from "@/lib/errors";
import {
  CATEGORY_LABEL,
  CATEGORY_TONE,
  STATUS_LABEL,
  STATUS_TONE,
  brokerLabel,
  oursSummary,
  FACT_FINDER_CHECKER_PATH,
} from "@/features/fact-finder-checker/comparisonModel";
import {
  useComparisonList,
  useDeleteComparison,
} from "@/features/fact-finder-checker/useComparisons";

/** The four results a question can get, shown under the title as the same pills the report uses. */
const RESULT_CATEGORIES = ["matched", "different", "new", "missing"] as const;

/**
 * `/fact-finder-checker` — the placement desk's "Fact Finder Checker" (2026-11-20, as on the live
 * platform, demo guide §6e): every Fact Finder comparison, newest first. A comparison is its own
 * record, so none of these appear in Submissions or the dashboard. Each one is checked against one
 * of the organisation's own fact finder templates (Settings), not a fixed question set.
 */
export default function ComparisonListPage() {
  const navigate = useNavigate();
  const showToast = useToast();
  const listQuery = useComparisonList();
  const remove = useDeleteComparison();
  const [toDelete, setToDelete] = useState<FactFinderComparison | null>(null);
  // Starting or deleting a check needs Full for Risk Scoring, the area it belongs to.
  const { canEdit } = useAreaAccess("risk_scoring");

  const newButton = canEdit ? (
    <Button
      leadingIcon={<Plus aria-hidden />}
      onClick={() => navigate(`${FACT_FINDER_CHECKER_PATH}/new`)}
    >
      New comparison
    </Button>
  ) : undefined;

  const closeDelete = () => {
    setToDelete(null);
    remove.reset();
  };

  return (
    <AppShell title="Fact Finder Checker">
      <div className="flex flex-col gap-6">
        <PageHeader
          className="mb-0"
          title="Fact Finder Checker"
          description={
            <>
              <span className="block">
                Check a broker&rsquo;s fact finder against one of your fact finder templates.
              </span>
              <span className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-footnote">Each question is marked</span>
                {RESULT_CATEGORIES.map((category) => (
                  <StatusPill
                    key={category}
                    status={category}
                    tone={CATEGORY_TONE[category]}
                    label={CATEGORY_LABEL[category]}
                  />
                ))}
              </span>
            </>
          }
          actions={newButton}
        />
        {listQuery.isPending ? (
          <div className="flex justify-center py-16">
            <Spinner />
          </div>
        ) : listQuery.isError ? (
          listQuery.error instanceof ApiError && listQuery.error.isNotFound ? (
            // The list endpoint itself 404s only when the backend doesn't have this feature yet
            // (seen 2026-11-06: ADR-0010 not yet deployed to dev).
            <PlainError
              whatHappened="Fact Finder comparisons aren't available on this server yet."
              whatToDoNext="The comparison service hasn't been switched on here. Try again once it has."
              action={{ label: "Try again", onClick: () => void listQuery.refetch() }}
            />
          ) : (
            <PlainError
              whatHappened="The comparisons couldn't be loaded."
              whatToDoNext={getErrorMessage(listQuery.error)}
              action={{ label: "Try again", onClick: () => void listQuery.refetch() }}
            />
          )
        ) : (
          <DataTable
            caption="Fact Finder comparisons"
            rows={listQuery.data.items}
            rowKey={(row) => row.id}
            empty={
              <EmptyState
                icon={GitCompareArrows}
                title="No fact finders checked yet"
                description="Upload a broker's fact finder to see how it compares with your fact finder template."
                action={newButton}
              />
            }
            columns={[
              {
                key: "business",
                header: "Business",
                cell: (row) => (
                  <div className="flex flex-col">
                    <Link
                      to={`${FACT_FINDER_CHECKER_PATH}/${row.id}`}
                      className="font-semibold text-accent-text hover:underline"
                    >
                      {row.insured_company_name}
                    </Link>
                    {row.insured_company_number ? (
                      <span className="text-footnote text-label-secondary">
                        {row.insured_company_number}
                      </span>
                    ) : null}
                  </div>
                ),
              },
              {
                key: "broker",
                header: "Broker",
                hideBelow: "md",
                cell: (row) => brokerLabel(row) ?? "—",
              },
              {
                key: "template",
                header: "Template",
                hideBelow: "lg",
                cell: (row) => row.template_name ?? "—",
              },
              {
                key: "status",
                header: "Status",
                cell: (row) => (
                  <StatusPill
                    status={row.status}
                    tone={STATUS_TONE[row.status]}
                    label={STATUS_LABEL[row.status]}
                  />
                ),
              },
              {
                key: "result",
                header: "Ours",
                hideBelow: "lg",
                cell: (row) => (
                  <span className="text-footnote text-label-secondary">
                    {oursSummary(row.summary) ?? "—"}
                  </span>
                ),
              },
              {
                key: "updated",
                header: "Last updated",
                hideBelow: "xl",
                cell: (row) => (
                  <span className="whitespace-nowrap">
                    {formatDateTime(row.completed_at ?? row.updated_at)}
                  </span>
                ),
              },
              {
                key: "actions",
                header: <span className="sr-only">Actions</span>,
                align: "end",
                cell: (row) => (
                  <div className="flex justify-end gap-1">
                    <Button
                      size="sm"
                      variant="plain"
                      onClick={() => navigate(`${FACT_FINDER_CHECKER_PATH}/${row.id}`)}
                    >
                      Open
                    </Button>
                    {canEdit ? (
                    <Button
                      size="sm"
                      variant="destructive-plain"
                      disabled={row.status === "processing"}
                      title={
                        row.status === "processing"
                          ? "Can't delete while it's comparing"
                          : undefined
                      }
                      onClick={() => setToDelete(row)}
                    >
                      Delete
                    </Button>
                    ) : null}
                  </div>
                ),
              },
            ]}
          />
        )}
      </div>

      <Modal
        open={toDelete !== null}
        onClose={closeDelete}
        title="Delete this comparison?"
        description={
          toDelete ? `${toDelete.insured_company_name} will be removed from the list.` : undefined
        }
      >
        <div className="flex flex-col gap-4">
          {remove.isError ? (
            <Alert tone="danger" title="It wasn't deleted">
              {getErrorMessage(remove.error)}
            </Alert>
          ) : null}
          <ModalActions>
            <Button variant="secondary" onClick={closeDelete}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              loading={remove.isPending}
              onClick={() =>
                toDelete &&
                remove.mutate(toDelete.id, {
                  onSuccess: () => {
                    showToast(`Deleted the comparison for ${toDelete.insured_company_name}.`);
                    closeDelete();
                  },
                })
              }
            >
              Delete
            </Button>
          </ModalActions>
        </div>
      </Modal>
    </AppShell>
  );
}
