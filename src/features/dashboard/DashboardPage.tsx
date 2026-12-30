import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { HeroBand, PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/Button";
import { Alert } from "@/components/Alert";
import { isBrokerOnly, useAuth } from "@/auth/useAuth";
import { useSubmissions } from "@/features/dashboard/useSubmissions";
import { SegmentedControl } from "@/components/Choice";
import { DashboardAnalytics } from "@/features/dashboard/analytics/DashboardAnalytics";
import { PERIODS, type PeriodKey } from "@/features/dashboard/analytics/dashboardMetrics";
import { useDeskRiskBands } from "@/features/dashboard/deskRiskBands";
import { activeSubmissions, turnFor } from "@/features/dashboard/submissionRowModel";
import { IS_RISK_SCORING_PORTAL } from "@/config/env";
import type { RiskBand } from "@/api/types";

/**
 * Demo guide §5: kept deliberately to one primary action ("Compare Documents" — everything
 * else the spec offers for a dashboard, like my-tasks/pending-reviews/ai-queue/recent-reports/
 * statistics, is optional decoration this repo isn't building, CLAUDE.md §9). The submissions
 * table below is the one addition beyond that: without it there was no way back into an
 * in-progress submission, or to a published report, once you navigated away from the workspace.
 * "Compare Documents" navigates to `/submissions/new` rather than creating a submission
 * immediately — the submission is only created once the user has picked files and confirmed,
 * so an abandoned visit never leaves a permanent 0-document row behind (see `NewSubmissionPage`).
 * "New Submission" (Haulage Fleet) navigates to `/submissions/new-submission` for the same reason
 * (see `NewFleetSubmissionPage`) — it used to create a `haulage_fleet` submission on click, before
 * the user had even chosen an entry method. Archived submissions (the "Delete" action on a row,
 * `SubmissionRow`) are hidden here too, since archiving is this API's only available soft-delete
 * for a submission.
 */
/**
 * Dashboard (revised 2026-11-04, project owner's mock-ups): the greeting with a period picker and
 * the one primary action, then figures and charts (`DashboardAnalytics`) instead of the submissions
 * table, which lives on `/submissions`. Every figure is counted from `GET /submissions`; nothing
 * here is mock data. The "How it works" strip moved to the New Submission page (project owner,
 * 2026-11-04; `features/fleet-submission/HowItWorks.tsx`).
 */
export default function DashboardPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const auth = useAuth();
  const { user } = auth;
  const isBroker = isBrokerOnly(auth);
  const submissionsQuery = useSubmissions();
  const [period, setPeriod] = useState<PeriodKey>("30d");
  const showRisk = IS_RISK_SCORING_PORTAL && !isBroker;
  // Bands and the maximum come from the broker's default fact finder template (Settings → Scoring).
  const riskBands = useDeskRiskBands();

  // Read once from router state (same idiom `NewFleetSubmissionPage`/`FleetWorkspacePage` use for
  // `fleetEntryMode`) so the banner doesn't reappear on a later re-render/navigation.
  const [showBrokerSubmittedBanner] = useState(
    () => Boolean((location.state as { brokerQuoteSubmitted?: boolean } | null)?.brokerQuoteSubmitted),
  );

  const submissions = activeSubmissions(submissionsQuery.data?.items);
  const yourTurn = submissions.filter((item) => turnFor(item, isBroker).kind === "you").length;

  const firstName = user?.full_name?.split(" ")[0];

  const subtitle = !submissionsQuery.isSuccess
    ? isBroker
      ? "Submit your documents here to receive a Very Rough Indication."
      : IS_RISK_SCORING_PORTAL
        ? "Upload, analyse, get a risk score, review, generate the VRI and publish — all in one guided workspace."
        : "Upload, analyse, review, generate the VRI and publish — all in one guided workspace."
    : yourTurn === 0
      ? "Nothing needs you right now."
      : `${yourTurn} submission${yourTurn === 1 ? " needs" : "s need"} your attention.`;

  return (
    <AppShell title="Dashboard">
      <div className="flex flex-col gap-6">
        <HeroBand
          className="pb-0"
          header={
            <PageHeader
              eyebrow="Dashboard"
              title={firstName ? `${greeting()}, ${firstName}` : greeting()}
              description={subtitle}
              actions={
                <>
                  <SegmentedControl
                    label="Period"
                    value={period}
                    onValueChange={setPeriod}
                    options={(Object.keys(PERIODS) as PeriodKey[]).map((key) => ({ value: key, label: PERIODS[key].label }))}
                  />
                  <Button leadingIcon={<Plus aria-hidden />} onClick={() => navigate("/submissions/new-submission")}>
                    New Submission
                  </Button>
                </>
              }
            />
          }
        />

        {showBrokerSubmittedBanner && (
          <Alert tone="success">
            Thank you for submitting your documents. The placement desk will review them and get back
            to you once the review is complete.
          </Alert>
        )}

        <DashboardAnalytics
          period={period}
          isBroker={isBroker}
          showRisk={showRisk}
          bands={riskBands.bands.length ? riskBands.bands : EMPTY_BANDS}
          maxScore={riskBands.maxScore}
        />
      </div>
    </AppShell>
  );
}

const EMPTY_BANDS: RiskBand[] = [];

/** "Good morning/afternoon/evening", from the viewer's own clock. */
function greeting(now = new Date()): string {
  const hour = now.getHours();
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}
