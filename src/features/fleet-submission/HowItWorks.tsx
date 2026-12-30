import {
  BellRing,
  ChartColumn,
  CircleCheck,
  FileText,
  Gauge,
  Hourglass,
  Paperclip,
  Send,
  type LucideIcon,
} from "lucide-react";
import { Card } from "@/components/Card";
import { hueClasses, type Hue } from "@/components/Heading";
import { cx } from "@/lib/utils";

/**
 * Company Admin/Underwriter — they walk the whole workflow, so all five stages apply to them. Risk
 * Scoring is part of the workflow (ADR-0009, single portal going forward — project owner
 * 2026-11-02), so it's listed unconditionally. It stays out of the Broker's list below: risk
 * scoring is internal-only and never shown to a Broker.
 */
type HowItWorksStep = { title: string; description: string; icon: LucideIcon; hue: Hue };

// Icons and hues match the submissions table's Stage column (`stageFor` in submissionRowModel.ts).
const HOW_IT_WORKS: HowItWorksStep[] = [
  { title: "Upload", description: "Add the documents.", icon: Paperclip, hue: "accent" },
  { title: "Risk scoring", description: "Score the risk from the documents and approve the score.", icon: Gauge, hue: "teal" },
  { title: "Generate VRI", description: "Run an automated first-pass analysis of what was uploaded and produce the VRI.", icon: ChartColumn, hue: "teal" },
  { title: "Review & approve", description: "Check the draft report and approve it for release.", icon: FileText, hue: "plum" },
  { title: "Publish", description: "Lock the final VRI report and share it.", icon: Send, hue: "coral" },
];

/**
 * The Risk Scoring Workspace's own New risk score page (2026-11-09, project owner): only the three
 * stages of the Risk Scoring workflow, the same as the stepper a risk opens with
 * (`RISK_SCORING_WORKFLOW_STEPS`). Nothing about the VRI.
 */
const RISK_SCORING_HOW_IT_WORKS: HowItWorksStep[] = [
  { title: "Upload documents", description: "Add the documents for this risk.", icon: Paperclip, hue: "accent" },
  { title: "Risk scoring", description: "Score the fact finder against the broker's own template.", icon: Gauge, hue: "teal" },
  { title: "Risk score approved", description: "Check the answers and approve the score.", icon: CircleCheck, hue: "plum" },
];

/**
 * A Broker only ever uploads documents (CLAUDE.md's "Analyze/Review/Publish aren't a Broker's to
 * walk" rule) — showing them the same 4-step admin workflow implied they were expected to run
 * analysis/review/publish themselves, which they can't.
 *
 * The last two steps describe notifications this app doesn't send yet — added 2026-08-13 for the
 * client demo's benefit (per the project owner: illustrate the intended experience now, wire up
 * real notifications later), not because it's live. Worded as "you'll be notified" rather than
 * "email" for that reason: the API's `NotificationPreferences` schema only confirms `email` as
 * the channel for `report_published` specifically, not for "additional documents requested" or a
 * rejected report — neither of those two events has any confirmed notification path in the spec.
 * Don't firm this up into an "email" claim, or wire an actual send, without a real notification
 * feature behind it.
 */
const BROKER_HOW_IT_WORKS: HowItWorksStep[] = [
  { title: "Upload", description: "Add the policy documents for this submission.", icon: Paperclip, hue: "accent" },
  { title: "We take it from there", description: "The placement desk risk scores it, then prepares and publishes the VRI.", icon: Hourglass, hue: "teal" },
  { title: "Stay updated", description: "You'll be told if the placement desk needs any more documents from you.", icon: BellRing, hue: "plum" },
  { title: "Get your VRI quote", description: "You'll be notified once your quote is ready", icon: Send, hue: "coral" },
];

const LG_COLUMNS: Record<number, string> = { 3: "lg:grid-cols-3", 4: "lg:grid-cols-4", 5: "lg:grid-cols-5" };

/**
 * "How it works" as one connected stepper (2026-11-02): a hue icon per stage joined by a line,
 * across from `lg` (each step centred in its column, so the row has no empty space at its right
 * end) and stacked below it. Help text only: it shows no counts and gates nothing. Moved from the
 * dashboard to the New Submission page on 2026-11-04 (project owner), when the dashboard became
 * figures and charts, so the workflow is explained where a submission starts.
 */
export function HowItWorks({ isBroker, riskScoring = false }: { isBroker: boolean; riskScoring?: boolean }) {
  const steps = riskScoring ? RISK_SCORING_HOW_IT_WORKS : isBroker ? BROKER_HOW_IT_WORKS : HOW_IT_WORKS;
  return (
    <Card>
      <ol
        aria-label="How it works"
        className={cx("grid grid-cols-1 gap-5 lg:gap-0", LG_COLUMNS[steps.length] ?? "lg:grid-cols-4")}
      >
        {steps.map((step, index) => {
          const isLast = index === steps.length - 1;
          return (
            <li key={step.title} className="relative flex gap-3 lg:flex-col lg:items-center lg:px-3 lg:text-center">
              {!isLast && (
                <span
                  aria-hidden
                  className="absolute bottom-[-1.25rem] left-5 top-11 w-0.5 -translate-x-1/2 rounded-full bg-separator lg:bottom-auto lg:left-[calc(50%+1.75rem)] lg:right-[calc(-50%+1.75rem)] lg:top-5 lg:h-0.5 lg:w-auto lg:translate-x-0 lg:-translate-y-1/2"
                />
              )}
              <span
                aria-hidden
                className={cx(
                  "relative flex size-10 shrink-0 items-center justify-center rounded-full",
                  hueClasses[step.hue].tint,
                  hueClasses[step.hue].text,
                )}
              >
                <step.icon className="size-5" strokeWidth={2} />
              </span>
              <div className="min-w-0">
                <p className="text-caption font-semibold uppercase tracking-wide text-label-secondary">Step {index + 1}</p>
                <p className="text-headline text-label">{step.title}</p>
                <p className="mt-0.5 text-footnote text-label-secondary">{step.description}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
