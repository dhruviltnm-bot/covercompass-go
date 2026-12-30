import { useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/Button";
import { PageHeader } from "@/components/layout/PageHeader";
import { SubmissionsBrowser } from "@/features/dashboard/SubmissionsBrowser";
import { isAtRiskScoringStage } from "@/features/dashboard/submissionRowModel";
import { useMyAccess } from "@/auth/useAccess";
import { canEdit } from "@/lib/access";

/**
 * `/risk-scoring` on the placement desk (2026-11-20, as on the live platform's "Risk Scoring
 * Workspace"): the same table as Submissions (`SubmissionsBrowser`, same `GET /submissions`),
 * narrowed to the submissions at the Risk scoring stage (`isAtRiskScoringStage`, the rule behind the
 * Stage column). Submissions still lists every submission, these included, and a submission leaves
 * this list by itself once its stage moves on. No filter tiles: inside this subset nearly every row
 * would sit under "In progress". A broker's `/risk-scoring` is their own client risk scores instead
 * (`RiskScoresListPage`, router.tsx).
 *
 * "New Risk Score" opens `/risk-scoring/new` (`NewFleetSubmissionPage` with `riskScoring`): the new
 * risk opens in the Risk Scoring workflow (Upload documents → Risk Scoring → Risk score approved)
 * and shows up in this list. Making a submission needs Full for Submissions in an underwriter
 * organisation, so the button is hidden without it.
 */
export default function RiskScoringWorkspacePage() {
  const navigate = useNavigate();
  const me = useMyAccess().data;
  const canCreate = me?.firm_type !== "underwriter" || canEdit(me.access, "submissions");
  return (
    <AppShell title="Risk Scoring Workspace">
      <div className="flex flex-col gap-8">
        <PageHeader
          className="mb-0"
          title="Risk Scoring Workspace"
          description="Score each risk against one of your fact finder templates, then approve the score."
          actions={
            canCreate ? (
              <Button leadingIcon={<Plus aria-hidden />} onClick={() => navigate("/risk-scoring/new")}>
                New Risk Score
              </Button>
            ) : undefined
          }
        />
        <SubmissionsBrowser
          include={isAtRiskScoringStage}
          showTiles={false}
          title="Risk scores"
          emptyTitle="No risk scores yet"
          emptyDescription="Choose New Risk Score above to upload the documents for a new risk."
        />
      </div>
    </AppShell>
  );
}
