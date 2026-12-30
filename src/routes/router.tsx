import { createBrowserRouter, Navigate } from "react-router-dom";
import { RequireRole } from "@/auth/RequireRole";
import { RequireAccess } from "@/auth/RequireAccess";
import RootRedirect from "@/routes/RootRedirect";
import LoginPage from "@/features/login/LoginPage";
import BrokerDashboardPage from "@/features/broker-dashboard/BrokerDashboardPage";
import QuoteComparisonPage from "@/features/quote-comparison/QuoteComparisonPage";
import PlacementDetailPage from "@/features/quote-comparison/PlacementDetailPage";
import NewComparisonPage from "@/features/quote-comparison/NewComparisonPage";
import SubmissionsQuotesPage from "@/features/quote-comparison/SubmissionsQuotesPage";
import ClientsPage from "@/features/clients/ClientsPage";
import NewClientPage from "@/features/clients/NewClientPage";
import ClientDetailPage from "@/features/clients/ClientDetailPage";
import SettingsPage from "@/features/settings/SettingsPage";
import FactFindersListPage from "@/features/fact-finder-autofill/FactFindersListPage";
import NewFactFinderPage from "@/features/fact-finder-autofill/NewFactFinderPage";
import FactFinderPage from "@/features/fact-finder-autofill/FactFinderPage";
import { FACT_FINDER_PATH } from "@/features/fact-finder-autofill/factFinderModel";
import TemplateScoringPage from "@/features/settings/TemplateScoringPage";
import RiskScorePage from "@/features/risk-score/RiskScorePage";
import { RISK_SCORING_PATH } from "@/features/risk-score/riskScoreModel";
import { QUOTE_COMPARISON_PATH } from "@/features/quote-comparison/placementModel";
import InsurerMatchingPage from "@/features/insurer-matching/InsurerMatchingPage";
import { INSURER_MATCHING_PATH } from "@/features/insurer-matching/insurerMatchingModel";
import CoverChecksListPage from "@/features/cover-adequacy/CoverChecksListPage";
import CoverCheckPage from "@/features/cover-adequacy/CoverCheckPage";
import { COVER_PATH } from "@/features/cover-adequacy/coverModel";
import PresentationsListPage from "@/features/presentation-builder/PresentationsListPage";
import NewPresentationPage from "@/features/presentation-builder/NewPresentationPage";
import PresentationPage from "@/features/presentation-builder/PresentationPage";
import { PRESENTATION_PATH } from "@/features/presentation-builder/presentationModel";
import AttackListPage from "@/features/attack-intelligence/AttackListPage";
import NewAttackPage from "@/features/attack-intelligence/NewAttackPage";
import AttackAnalysisPage from "@/features/attack-intelligence/AttackAnalysisPage";
import { ATTACK_PATH } from "@/features/attack-intelligence/attackModel";
import MarketInsightsPage from "@/features/market-intelligence/MarketInsightsPage";
import MarketInsightPage from "@/features/market-intelligence/MarketInsightPage";
import MarketIntelligencePage from "@/features/market-intelligence/MarketIntelligencePage";
import TeamManagementPage from "@/features/team/TeamManagementPage";
import ProfilePage from "@/features/profile/ProfilePage";
import DocumentsPage from "@/features/documents/DocumentsPage";
import EmailsPage from "@/features/emails/EmailsPage";
import NewEmailPage from "@/features/emails/NewEmailPage";
import ComparisonReportPage from "@/features/quote-comparison/ComparisonReportPage";
import AcceptInvitePage from "@/features/accept-invite/AcceptInvitePage";
import BrokerAccountsPage from "@/features/admin/BrokerAccountsPage";
import AccountDetailPage from "@/features/admin/AccountDetailPage";
import ActivityPage from "@/features/activity/ActivityPage";
import { ACTIVITY_PATH } from "@/features/activity/activityModel";
import AdminOverviewPage from "@/features/admin/AdminOverviewPage";
import AdminReportsPage from "@/features/admin/AdminReportsPage";
import SystemSettingsPage from "@/features/admin/SystemSettingsPage";
import {
  ADMIN_ACCOUNTS_PATH,
  ADMIN_ACCOUNT_PATH,
  ADMIN_OVERVIEW_PATH,
  ADMIN_REPORTS_PATH,
  ADMIN_SETTINGS_PATH,
  ADMIN_UNDERWRITER_ACCOUNTS_PATH,
} from "@/features/admin/adminModel";
import { ACCEPT_INVITE_PATH } from "@/features/team/teamModel";
import DashboardPage from "@/features/dashboard/DashboardPage";
import SubmissionsPage from "@/features/dashboard/SubmissionsPage";
import NewFleetSubmissionPage from "@/features/fleet-submission/NewFleetSubmissionPage";
import SubmissionWorkspacePage from "@/features/submission-workspace/SubmissionWorkspacePage";
import ReportViewPage from "@/features/report-view/ReportViewPage";
import ShortReportViewPage from "@/features/report-view/ShortReportViewPage";
import ClientQuoteViewPage from "@/features/report-view/ClientQuoteViewPage";
import RiskReportPage from "@/features/risk-score/RiskReportPage";
import { DeskOrBroker, HomeDashboard } from "@/routes/HomeDashboard";
import RiskScoringWorkspacePage from "@/features/dashboard/RiskScoringWorkspacePage";
import FactFinderCheckListPage from "@/features/fact-finder-checker/ComparisonListPage";
import NewFactFinderCheckPage from "@/features/fact-finder-checker/NewComparisonPage";
import FactFinderCheckPage from "@/features/fact-finder-checker/ComparisonWorkspacePage";
import FactFinderCheckReportPage from "@/features/fact-finder-checker/FactFinderCheckReportPage";
import { FACT_FINDER_CHECKER_PATH } from "@/features/fact-finder-checker/comparisonModel";
import MyNetworkPage from "@/features/network/MyNetworkPage";

/**
 * Cover Compass Go's screens (2026-11-10). Since 2026-11-17 there are three kinds of sign-in
 * (`lib/access.ts`): the platform admin (`super_admin`) sees Broker accounts only; a Broker Account
 * Owner sees everything in their brokerage; a broker sees the areas their owner gave them
 * (`RequireAccess`), and Team and Permissions read-only. Every brokerage member can also "View as" the
 * placement desk (the underwriting side, `/desk` and the submission workspace brought over from
 * the haulage portal); the mock API's `/me` then returns the `underwriter` role instead of `broker`.
 * Since 2026-11-18 the platform admin also creates underwriter organisations, whose owner and
 * underwriters are always on the desk (`underwriter` role), with access per desk area.
 */
export const router = createBrowserRouter([
  { path: "/", element: <RootRedirect /> },
  { path: "/login", element: <LoginPage /> },
  { path: ACCEPT_INVITE_PATH, element: <AcceptInvitePage /> },
  { path: `${ACCEPT_INVITE_PATH}/:token`, element: <AcceptInvitePage /> },
  {
    element: <RequireRole roles={["super_admin"]} />,
    children: [
      { path: ADMIN_OVERVIEW_PATH, element: <AdminOverviewPage /> },
      { path: ADMIN_ACCOUNTS_PATH, element: <BrokerAccountsPage type="broker" /> },
      { path: `${ADMIN_ACCOUNT_PATH}/:id`, element: <AccountDetailPage /> },
      { path: ADMIN_REPORTS_PATH, element: <AdminReportsPage /> },
      { path: ADMIN_SETTINGS_PATH, element: <SystemSettingsPage /> },
      {
        path: ADMIN_UNDERWRITER_ACCOUNTS_PATH,
        element: <BrokerAccountsPage key="underwriter" type="underwriter" />,
      },
    ],
  },
  {
    // Activity (2026-11-18): everyone, the platform admin included.
    element: <RequireRole roles={["super_admin", "company_admin", "underwriter", "broker"]} />,
    children: [{ path: ACTIVITY_PATH, element: <ActivityPage /> }],
  },
  {
    element: <RequireRole roles={["company_admin", "underwriter", "broker"]} />,
    children: [
      // The broker's dashboard; the placement desk goes to its own (`/desk`).
      { path: "/dashboard", element: <HomeDashboard broker={<BrokerDashboardPage />} /> },
      { path: "/profile", element: <ProfilePage /> },
      {
        element: <RequireAccess area="quote_comparison" />,
        children: [
          { path: QUOTE_COMPARISON_PATH, element: <QuoteComparisonPage /> },
          {
            element: (
              <RequireAccess area="quote_comparison" edit redirectTo={QUOTE_COMPARISON_PATH} />
            ),
            children: [{ path: `${QUOTE_COMPARISON_PATH}/new`, element: <NewComparisonPage /> }],
          },
          { path: `${QUOTE_COMPARISON_PATH}/:placementId`, element: <PlacementDetailPage /> },
          {
            path: `${QUOTE_COMPARISON_PATH}/:placementId/report`,
            element: <ComparisonReportPage />,
          },
          { path: "/submissions-quotes", element: <SubmissionsQuotesPage /> },
        ],
      },
      {
        element: <RequireAccess area="clients" />,
        children: [
          { path: "/clients", element: <ClientsPage /> },
          {
            element: <RequireAccess area="clients" edit redirectTo="/clients" />,
            children: [{ path: "/clients/new", element: <NewClientPage /> }],
          },
          { path: "/clients/:clientId", element: <ClientDetailPage /> },
        ],
      },
      {
        element: <RequireAccess area="fact_finder" />,
        children: [
          { path: FACT_FINDER_PATH, element: <FactFindersListPage /> },
          {
            element: <RequireAccess area="fact_finder" edit redirectTo={FACT_FINDER_PATH} />,
            children: [{ path: `${FACT_FINDER_PATH}/new`, element: <NewFactFinderPage /> }],
          },
          { path: `${FACT_FINDER_PATH}/:factFinderId`, element: <FactFinderPage /> },
        ],
      },
      {
        element: <RequireAccess area="settings" />,
        children: [
          { path: "/settings", element: <SettingsPage /> },
          { path: "/settings/templates/:templateId/scoring", element: <TemplateScoringPage /> },
        ],
      },
      // My Network (2026-11-18): the account owner's panel of insurers (or, for an insurer, brokers).
      {
        element: <RequireAccess ownerOnly />,
        children: [{ path: "/settings/my-network", element: <MyNetworkPage /> }],
      },
      // Cover Adequacy Checker (2026-11-25): brokers only, in place of Risk Scoring.
      {
        element: (
          <DeskOrBroker
            desk={<Navigate to={RISK_SCORING_PATH} replace />}
            broker={<RequireAccess area="cover_adequacy" />}
          />
        ),
        children: [
          { path: COVER_PATH, element: <CoverChecksListPage /> },
          { path: `${COVER_PATH}/:checkId`, element: <CoverCheckPage /> },
        ],
      },
      {
        element: <RequireAccess area="risk_scoring" />,
        children: [
          // The placement desk's Risk Scoring Workspace (2026-11-20, as on the live platform):
          // the submissions at the Risk scoring stage. A broker's: their own client risk scores.
          {
            path: RISK_SCORING_PATH,
            element: <DeskOrBroker desk={<RiskScoringWorkspacePage />} broker={<Navigate to={COVER_PATH} replace />} />,
          },
          // The desk's "New Risk Score" (a new submission in the Risk Scoring workflow). For a
          // broker, choosing a client on Risk Scoring replaced the old page.
          {
            path: `${RISK_SCORING_PATH}/new`,
            element: (
              <DeskOrBroker
                desk={<NewFleetSubmissionPage riskScoring />}
                broker={<Navigate to={RISK_SCORING_PATH} replace />}
              />
            ),
          },
          { path: `${RISK_SCORING_PATH}/:riskScoreId`, element: <RiskScorePage /> },
          { path: `${RISK_SCORING_PATH}/:riskScoreId/report`, element: <RiskReportPage /> },
        ],
      },
      // Submissions to the placement desk (2026-11-17): a broker sends a risk in; the desk risk
      // scores it, produces the VRI and publishes it back. Both views share these pages.
      {
        // An underwriter organisation's people need View for Submissions (2026-11-18); brokers'
        // own submissions are open to every broker.
        element: <RequireAccess area="submissions" />,
        children: [
          { path: "/submissions", element: <SubmissionsPage /> },
          {
            element: <RequireAccess area="submissions" edit redirectTo="/submissions" />,
            children: [
              { path: "/submissions/new-submission", element: <NewFleetSubmissionPage /> },
            ],
          },
          {
            path: "/submissions/new",
            element: <Navigate to="/submissions/new-submission" replace />,
          },
          { path: "/submissions/:submissionId", element: <SubmissionWorkspacePage /> },
          { path: "/submissions/:submissionId/report", element: <ReportViewPage /> },
          { path: "/submissions/:submissionId/report/short", element: <ShortReportViewPage /> },
          {
            path: "/submissions/:submissionId/report/client-quote",
            element: <ClientQuoteViewPage />,
          },
        ],
      },
      // From the original Cover Compass (2026-11-13).
      {
        element: <RequireAccess area="insurer_matching" />,
        children: [{ path: INSURER_MATCHING_PATH, element: <InsurerMatchingPage /> }],
      },
      {
        element: <RequireAccess area="presentation_builder" />,
        children: [
          { path: PRESENTATION_PATH, element: <PresentationsListPage /> },
          {
            element: (
              <RequireAccess area="presentation_builder" edit redirectTo={PRESENTATION_PATH} />
            ),
            children: [{ path: `${PRESENTATION_PATH}/new`, element: <NewPresentationPage /> }],
          },
          { path: `${PRESENTATION_PATH}/:presentationId`, element: <PresentationPage /> },
        ],
      },
      {
        element: <RequireAccess area="attack_intelligence" />,
        children: [
          { path: ATTACK_PATH, element: <AttackListPage /> },
          {
            element: <RequireAccess area="attack_intelligence" edit redirectTo={ATTACK_PATH} />,
            children: [{ path: `${ATTACK_PATH}/new`, element: <NewAttackPage /> }],
          },
          { path: `${ATTACK_PATH}/:analysisId`, element: <AttackAnalysisPage /> },
        ],
      },
      {
        element: <RequireAccess area="market_intelligence" />,
        children: [
          // A broker's has market insight too (2026-11-25); the desk's is unchanged.
          {
            path: "/market-intelligence",
            element: (
              <DeskOrBroker desk={<MarketIntelligencePage />} broker={<MarketInsightsPage />} />
            ),
          },
          {
            path: "/market-intelligence/:marketKey",
            element: (
              <DeskOrBroker
                desk={<Navigate to="/market-intelligence" replace />}
                broker={<MarketInsightPage />}
              />
            ),
          },
        ],
      },
      {
        element: <RequireAccess area="documents" />,
        children: [{ path: "/documents", element: <DocumentsPage /> }],
      },
      {
        element: <RequireAccess area="emails" />,
        children: [
          { path: "/emails", element: <EmailsPage /> },
          {
            element: <RequireAccess area="emails" edit redirectTo="/emails" />,
            children: [{ path: "/emails/new", element: <NewEmailPage /> }],
          },
        ],
      },
      // Team and Permissions (2026-11-18): everyone in the organisation sees it; only the account
      // owner can change anything. It replaced Manage Brokers, Manage Underwriters and Teams & Permissions.
      { path: "/team-management", element: <TeamManagementPage /> },
      { path: "/brokers", element: <Navigate to="/team-management" replace /> },
      { path: "/underwriters", element: <Navigate to="/team-management" replace /> },
      { path: "/teams", element: <Navigate to="/team-management" replace /> },
    ],
  },
  // Placement desk only.
  {
    element: <RequireRole roles={["underwriter", "company_admin"]} />,
    children: [
      { path: "/desk", element: <DashboardPage /> },
      // Fact Finder Checker (2026-11-20, as on the live platform): checks a broker's fact finder
      // against one of the organisation's templates. Part of the Risk Scoring area.
      {
        element: <RequireAccess area="risk_scoring" />,
        children: [
          { path: FACT_FINDER_CHECKER_PATH, element: <FactFinderCheckListPage /> },
          {
            element: <RequireAccess area="risk_scoring" edit redirectTo={FACT_FINDER_CHECKER_PATH} />,
            children: [{ path: `${FACT_FINDER_CHECKER_PATH}/new`, element: <NewFactFinderCheckPage /> }],
          },
          { path: `${FACT_FINDER_CHECKER_PATH}/:comparisonId`, element: <FactFinderCheckPage /> },
          { path: `${FACT_FINDER_CHECKER_PATH}/:comparisonId/report`, element: <FactFinderCheckReportPage /> },
        ],
      },
    ],
  },
  { path: "*", element: <Navigate to="/" replace /> },
]);
