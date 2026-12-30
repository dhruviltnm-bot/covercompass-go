import { Check, Lock } from "lucide-react";
import { cx } from "@/lib/utils";

export interface StepDefinition {
  key: string;
  label: string;
  /** Who acts at this stage, e.g. "Underwriter" (the reference's whose-turn caption). */
  owner?: string;
}

type StepState = "done" | "current" | "upcoming" | "blocked";

const STAGE_BAR: Record<StepState, string> = {
  done: "bg-green",
  current: "bg-accent",
  upcoming: "bg-separator",
  blocked: "bg-separator",
};

/**
 * Horizontal workflow stepper in the reference project's `Progression/Stepper` style
 * (cc-poc-frontend): the steps share the width as a grid that wraps on narrow screens, each with a
 * bar in its status colour — green done, blue current, grey not reached — and a numbered circle
 * (a check once done, a lock when `lockedKeys` holds it). The API is unchanged, so every workflow
 * restyles in place.
 */
export function Stepper({
  steps,
  currentKey,
  completedKeys,
  reachableKeys,
  lockedKeys,
  onStepClick,
}: {
  steps: StepDefinition[];
  currentKey: string;
  completedKeys: Set<string>;
  /** Steps a click can jump to — defaults to `completedKeys` if omitted. Kept separate from
   *  `completedKeys` so the checkmark visual can stay accurate even when the real workflow
   *  frontier (always reachable) hasn't formally "completed" yet. */
  reachableKeys?: Set<string>;
  /** Steps shown with a lock (e.g. the VRI before Risk Scoring is approved). */
  lockedKeys?: Set<string>;
  onStepClick?: (key: string) => void;
}) {
  const clickable = reachableKeys ?? completedKeys;
  return (
    <ol
      aria-label="Workflow steps"
      className="grid grid-cols-2 gap-2 md:grid-cols-3 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none"
    >
      {steps.map((step, index) => {
        const isCurrent = step.key === currentKey;
        const isCompleted = completedKeys.has(step.key);
        const isClickable = Boolean(onStepClick) && (clickable.has(step.key) || isCurrent);
        const state: StepState = isCurrent
          ? "current"
          : isCompleted
            ? "done"
            : lockedKeys?.has(step.key)
              ? "blocked"
              : "upcoming";

        return (
          <li key={step.key} className="min-w-0">
            <button
              type="button"
              disabled={!isClickable}
              aria-current={isCurrent ? "step" : undefined}
              onClick={() => isClickable && onStepClick?.(step.key)}
              className={cx(
                "flex h-full w-full flex-col gap-2 rounded-control px-2.5 pb-2.5 pt-2 text-left",
                isCurrent ? "bg-tint-accent ring-1 ring-inset ring-accent/20" : "hover:bg-fill",
                "disabled:cursor-default disabled:hover:bg-transparent",
              )}
            >
              <span aria-hidden className={cx("h-1.5 w-full rounded-full", STAGE_BAR[state])} />
              <span className="flex min-w-0 items-start gap-2">
                <span
                  aria-hidden
                  className={cx(
                    "flex size-6 shrink-0 items-center justify-center rounded-full text-caption",
                    state === "done" && "bg-green text-bg",
                    state === "current" && "bg-accent-fill text-on-accent ring-4 ring-tint-accent",
                    state === "upcoming" && "border-[1.5px] border-control-border text-label-secondary",
                    state === "blocked" && "bg-fill text-label-tertiary",
                  )}
                >
                  {state === "done" ? (
                    <Check className="size-3.5" strokeWidth={3} />
                  ) : state === "blocked" ? (
                    <Lock className="size-3" />
                  ) : (
                    index + 1
                  )}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span
                    className={cx(
                      "text-footnote",
                      state === "upcoming" || state === "blocked" ? "text-label-secondary" : "text-label",
                      isCurrent && "font-semibold",
                    )}
                  >
                    {step.label}
                  </span>
                  <span className="sr-only">
                    ({state === "done" ? "done" : state === "current" ? "current" : state === "blocked" ? "locked" : "not reached"})
                  </span>
                  {step.owner ? (
                    <span className={cx("text-caption", isCurrent ? "text-label" : "text-label-secondary")}>
                      {step.owner}
                    </span>
                  ) : null}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
