import { Card } from "@/components/Card";
import { SectionTitle } from "@/components/Heading";
import { FileUp, Keyboard, Route } from "lucide-react";
import { IS_RISK_SCORING_PORTAL } from "@/config/env";

/**
 * Demo guide §6a: "two ways to get vehicle/claims data onto a fleet submission" — enter it
 * directly, or upload documents and let AI Orchestration extract it (same `retry`/poll flow the
 * personal-lines flow already uses, routed to the fleet extraction+rating pipeline server-side).
 * The API has no field recording which path a submission is on — this choice only exists here,
 * once, before any real data exists yet (`fleetWorkspaceSteps.ts`'s `deriveFleetEntryMode` infers
 * it from data from this point on, so this screen won't reappear once either path has produced
 * anything).
 */
export function ChooseEntryMethodStep({
  onChoose,
}: {
  onChoose: (mode: "manual" | "automation") => void;
}) {
  return (
    <Card className="flex flex-col gap-5 md:p-6">
      <div className="flex flex-col gap-1">
        <SectionTitle icon={Route} hue="teal">How would you like to build this submission?</SectionTitle>
        <p className="text-body text-label-secondary md:pl-12">
          Enter the Vehicle Schedule and Claims Experience yourself, or upload documents and let us
          extract them automatically.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => onChoose("manual")}
          className="group flex flex-col gap-3 rounded-card border border-card-edge bg-bg-elevated p-5 text-left shadow-card transition-[transform,box-shadow] duration-200 ease-spring hover:-translate-y-0.5 hover:shadow-card-lift"
        >
          <span aria-hidden className="flex size-9 items-center justify-center rounded-full bg-tint-spot-teal text-spot-teal-text">
            <Keyboard className="size-5" strokeWidth={2} />
          </span>
          <p className="text-headline text-label">Enter details manually</p>
          <p className="text-body text-label-secondary">
            Add each vehicle and claims experience period yourself, then run the rating engine.
            No documents needed.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onChoose("automation")}
          className="group flex flex-col gap-3 rounded-card border border-card-edge bg-bg-elevated p-5 text-left shadow-card transition-[transform,box-shadow] duration-200 ease-spring hover:-translate-y-0.5 hover:shadow-card-lift"
        >
          <span aria-hidden className="flex size-9 items-center justify-center rounded-full bg-tint-accent text-accent-text">
            <FileUp className="size-5" strokeWidth={2} />
          </span>
          <p className="text-headline text-label">Upload documents</p>
          <p className="text-body text-label-secondary">
            {/* Risk Scoring portal wording is demo guide §6d item 11's proposal — still to be
                confirmed with Roger. */}
            {IS_RISK_SCORING_PORTAL
              ? "Upload the broker's presentation: the Vehicle Schedule, Confirmed Claims Experience (CCE), claims listing, and the broker's general and motor factfinders — and the client's completed fact finder."
              : "Upload the Vehicle Schedule and Claims Experience as documents (spreadsheet or PDF) and we'll extract and price them automatically."}
          </p>
        </button>
      </div>
    </Card>
  );
}
