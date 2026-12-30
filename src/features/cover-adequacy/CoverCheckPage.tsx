import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ChevronDown, Umbrella } from "lucide-react";
import type { CoverCheck } from "@/api/types";
import { AppShell } from "@/components/layout/AppShell";
import { PageTitle } from "@/components/layout/PageTitle";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Modal, ModalActions } from "@/components/Modal";
import { Menu } from "@/components/Overlay";
import { PollingBanner } from "@/components/PollingBanner";
import { Spinner } from "@/components/Spinner";
import { useToast } from "@/components/toastContext";
import { useAreaAccess } from "@/auth/useAccess";
import { getErrorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/utils";
import { COVER_PATH } from "@/features/cover-adequacy/coverModel";
import { CoverDetail, CoverScorePanel } from "@/features/cover-adequacy/CoverResults";
import { PolicyReview } from "@/features/cover-adequacy/PolicyReview";
import {
  useCoverCheck,
  useDeleteCoverCheck,
  useReopenCoverCheck,
} from "@/features/cover-adequacy/useCoverChecks";

/**
 * `/cover-adequacy/:checkId` (2026-11-25), laid out like a risk score's page: the policies to check,
 * then the Cover Adequacy Score, the gaps, and the detail a tab away.
 */
export default function CoverCheckPage() {
  const { checkId } = useParams();
  const query = useCoverCheck(checkId);
  const check = query.data;
  return (
    <AppShell title={check?.client_name ?? "Cover check"}>
      <div className="flex flex-col gap-4">
        <Link
          to={COVER_PATH}
          className="inline-flex w-fit items-center gap-1.5 text-footnote font-medium text-label-secondary hover:text-label"
        >
          <ArrowLeft className="size-4" aria-hidden /> Cover Adequacy Checker
        </Link>
        {query.isLoading && <Spinner label="Loading the cover check…" />}
        {query.isError && (
          <Alert tone="danger">{getErrorMessage(query.error, "Could not load this cover check.")}</Alert>
        )}
        {check && <CheckView key={check.id} check={check} />}
      </div>
    </AppShell>
  );
}

function CheckView({ check }: { check: CoverCheck }) {
  const { canEdit } = useAreaAccess("cover_adequacy");
  const navigate = useNavigate();
  const showToast = useToast();
  const reopen = useReopenCoverCheck(check.id);
  const remove = useDeleteCoverCheck();
  const [deleting, setDeleting] = useState(false);
  const scored = check.status === "scored";

  return (
    <>
      <PageTitle
        title={check.client_name}
        description={`${check.documents.length} document${check.documents.length === 1 ? "" : "s"} · Started ${formatDate(check.created_at)}`}
        actions={
          canEdit && (
            <Menu
              trigger={
                <Button variant="secondary">
                  Options <ChevronDown aria-hidden />
                </Button>
              }
              items={[
                ...(scored
                  ? [{ key: "edit", label: "Edit policies", onSelect: () => reopen.mutate() }]
                  : []),
                { key: "delete", label: "Delete cover check", destructive: true, onSelect: () => setDeleting(true) },
              ]}
            />
          )
        }
      />
      {reopen.isError && (
        <Alert tone="danger">{getErrorMessage(reopen.error, "Could not open the policies.")}</Alert>
      )}
      {check.status === "reading" && (
        <PollingBanner
          label="Reading the policies"
          hint="Finding each type of cover, its limit and its dates. This takes a few seconds."
        />
      )}
      {check.status === "review" && (
        // Remounted when documents are added, so the newly read policies show.
        <PolicyReview key={check.documents.length} check={check} canEdit={canEdit} />
      )}
      {scored && check.result && (
        <>
          <Card padded={false} className="overflow-hidden">
            <div className="flex items-center gap-2.5 border-b border-separator px-5 py-3.5 md:px-6">
              <span
                aria-hidden
                className="flex size-8 items-center justify-center rounded-control bg-tint-spot-teal text-spot-teal-text ring-1 ring-inset ring-spot-teal/30"
              >
                <Umbrella className="size-[1.125rem]" strokeWidth={2} />
              </span>
              <h2 className="text-title-3 font-semibold text-label">Cover Adequacy Checker</h2>
            </div>
            <CoverScorePanel result={check.result} />
          </Card>
          <CoverDetail check={check} result={check.result} />
        </>
      )}

      <Modal open={deleting} onClose={() => setDeleting(false)} title="Delete this cover check?">
        <div className="flex flex-col gap-4">
          <p className="text-body text-label-secondary">
            The check for <strong className="text-label">{check.client_name}</strong> is removed. The client is kept.
          </p>
          {remove.isError && (
            <Alert tone="danger">{getErrorMessage(remove.error, "Could not delete the cover check.")}</Alert>
          )}
          <ModalActions>
            <Button variant="secondary" onClick={() => setDeleting(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              loading={remove.isPending}
              onClick={() =>
                remove.mutate(check.id, {
                  onSuccess: () => {
                    showToast("Cover check deleted");
                    navigate(COVER_PATH);
                  },
                })
              }
            >
              Delete cover check
            </Button>
          </ModalActions>
        </div>
      </Modal>
    </>
  );
}
