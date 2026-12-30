import type {
  ClaimsExperiencePeriod,
  Document,
  FleetRatingCalculation,
  Report,
  Vehicle,
} from "@/api/types";
import type { StepDefinition } from "@/components/Stepper";
import type { StatusTone } from "@/components/StatusPill";

export type FleetWorkspaceStepKey =
  | "vehicles"
  | "claims"
  | "calculate"
  | "risk_scoring"
  | "review"
  | "publish";

export type FleetEntryMode = "manual" | "automation";

/**
 * Which of the two entry paths (demo guide §6a: direct-entry vs document-upload) a fleet
 * submission is on. The API has no field for this — it's a frontend-only UX choice, made once via
 * `ChooseEntryMethodStep` and from then on *inferred* from whichever kind of data actually exists,
 * same "derive from real backend state" principle as every other step deriver in this app.
 *
 * `documents` is checked first, deliberately: once the document-upload path's extraction worker
 * runs, it also writes real Vehicle/CCE rows (§7's routing note — the fleet worker "extracts
 * Vehicle Schedule/CCE... rows"), so a submission on that path will show both documents *and*
 * vehicles/CCE data. Checking `documents.length > 0` first keeps that case resolving to
 * `"automation"` rather than becoming ambiguous.
 */
export function deriveFleetEntryMode(args: {
  vehicles: Vehicle[];
  ccePeriods: ClaimsExperiencePeriod[];
  latestCalculation: FleetRatingCalculation | null;
  documents: Document[];
}): FleetEntryMode | null {
  if (args.documents.length > 0) return "automation";
  if (args.vehicles.length > 0 || args.ccePeriods.length > 0 || args.latestCalculation) return "manual";
  return null;
}

export const FLEET_WORKSPACE_STEPS: StepDefinition[] = [
  { key: "vehicles", label: "Vehicle schedule" },
  { key: "claims", label: "Claims experience" },
  { key: "calculate", label: "Calculate & preview" },
  { key: "review", label: "Review & approve" },
  { key: "publish", label: "Publish" },
];

/** Risk Scoring portal only (`riskScoringGate.ts`): Risk Scoring sits between Calculate & preview
 * and Review (demo guide §6b Screen 4a / §6d checklist item 2). */
export function getFleetWorkspaceSteps(args: {
  includeRiskScoring: boolean;
  riskScoringOptional?: boolean;
}): StepDefinition[] {
  if (!args.includeRiskScoring) return FLEET_WORKSPACE_STEPS;
  return [
    ...FLEET_WORKSPACE_STEPS.slice(0, 3),
    {
      key: "risk_scoring",
      label: args.riskScoringOptional ? "Risk Scoring (optional)" : "Risk Scoring",
    },
    ...FLEET_WORKSPACE_STEPS.slice(3),
  ];
}

/**
 * Screen-by-screen mapping to demo guide §6b. Unlike the personal-lines workflow
 * (`workspaceSteps.ts`), the pre-report screens (vehicles/claims/calculate) are a linear wizard
 * with explicit "Next" buttons rather than something derivable purely from data — a user adding
 * their third vehicle shouldn't be bounced to the claims screen the moment the first one exists.
 * This only derives a *resume* point for a submission that's already in progress; forward
 * movement through those three screens is owned by `FleetWorkspacePage`'s local step state.
 */
export function deriveInitialFleetStep(args: {
  vehicles: Vehicle[];
  ccePeriods: ClaimsExperiencePeriod[];
  latestCalculation: FleetRatingCalculation | null;
  report: Report | null;
  /** Risk Scoring portal + `risk_scoring_required` — a calculated submission resumes on Risk
   * Scoring rather than Calculate, since Create Report has moved there. */
  riskScoringRequired?: boolean;
  /** `riskScoringGate.ts`'s `isVriLocked` — wins over an existing report (an edit to an approved
   * score re-locks the VRI). */
  vriLocked?: boolean;
}): FleetWorkspaceStepKey {
  const { vehicles, ccePeriods, latestCalculation, report, riskScoringRequired, vriLocked } = args;

  if (report && vriLocked) return "risk_scoring";
  if (report) {
    if (report.status === "approved" || report.status === "published" || report.status === "locked") {
      return "publish";
    }
    return "review";
  }
  if (latestCalculation && riskScoringRequired) return "risk_scoring";
  if (latestCalculation || ccePeriods.length > 0) return "calculate";
  if (vehicles.length > 0) return "claims";
  return "vehicles";
}

export function deriveCompletedFleetSteps(args: {
  vehicles: Vehicle[];
  ccePeriods: ClaimsExperiencePeriod[];
  latestCalculation: FleetRatingCalculation | null;
  report: Report | null;
  /** Risk Scoring is complete only once the VRI has been released (Generate VRI). */
  vriUnlocked?: boolean;
}): Set<string> {
  const { vehicles, ccePeriods, latestCalculation, report, vriUnlocked } = args;
  const completed = new Set<string>();
  if (vehicles.length > 0) completed.add("vehicles");
  if (ccePeriods.length > 0) completed.add("claims");
  if (latestCalculation) completed.add("calculate");
  if (vriUnlocked) completed.add("risk_scoring");
  if (report) completed.add("review");
  if (report?.status === "published" || report?.status === "locked") completed.add("publish");
  return completed;
}

/**
 * A truthful dashboard status label for a fleet submission, mirroring `workspaceSteps.ts`'s
 * `deriveStatusLabel` for the personal-lines flow — fleet submissions never have documents, so
 * that function's "no documents = draft" reasoning doesn't apply here.
 */
export function deriveFleetStatusLabel(args: {
  vehicles: Vehicle[];
  ccePeriods: ClaimsExperiencePeriod[];
  latestCalculation: FleetRatingCalculation | null;
  report: Report | null;
}): { label: string; tone: StatusTone } {
  const step = deriveInitialFleetStep(args);
  const { report } = args;

  switch (step) {
    case "vehicles":
      return { label: "Draft", tone: "neutral" };
    case "claims":
      return { label: "Vehicles added", tone: "info" };
    case "calculate":
      return { label: "Ready to calculate", tone: "info" };
    case "risk_scoring":
      return { label: "Risk Scoring", tone: "warning" };
    case "review":
      if (report?.status === "rejected") {
        return { label: "Declined", tone: "danger" };
      }
      return report ? { label: "In review", tone: "warning" } : { label: "Ready for review", tone: "info" };
    case "publish":
      if (report?.status === "published" || report?.status === "locked") {
        return { label: "Published", tone: "success" };
      }
      return { label: "Approved — ready to publish", tone: "success" };
  }
}
