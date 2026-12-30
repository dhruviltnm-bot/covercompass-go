import type { ReactNode } from "react";
import { CircleArrowRight, CircleCheck, Clock } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * The whose-turn rule, ported from the reference project (cc-poc-frontend/packages/screens Turn.tsx):
 * colour tells you whose turn it is, words tell you what to do. Accent and filled when it is yours,
 * calm slate when someone else acts, green when nobody needs to. Always icon + text.
 *
 * Unlike the reference (whose mock API returns a ready-made `Turn`), each screen here derives the
 * turn from real API fields (submission status, report status, the signed-in role) — see
 * `features/submission-workspace/whereItStands.ts`.
 */
export interface Turn {
  kind: "you" | "other" | "done";
  /** Who acts, e.g. "Underwriting" or a person's name. */
  actor?: string;
  /** A second line under the actor, e.g. the role. */
  actorDetail?: string;
  /** The single next action, in words. */
  next: ReactNode;
  /** What happens after it. */
  then?: ReactNode;
}

const pillBase =
  "inline-flex max-w-full items-center gap-1 rounded-full px-2 py-0.5 text-footnote ring-1 ring-inset";

export function TurnPill({
  turn,
  className,
}: {
  turn: Pick<Turn, "kind" | "actor">;
  className?: string;
}) {
  if (turn.kind === "you") {
    return (
      <span
        className={cn(
          "inline-flex max-w-full items-center gap-1 rounded-full bg-accent-fill px-2 py-0.5 text-footnote font-semibold text-on-accent",
          className,
        )}
      >
        <CircleArrowRight className="size-3 shrink-0" strokeWidth={2.25} aria-hidden />
        <span className="min-w-0">Your turn</span>
      </span>
    );
  }
  if (turn.kind === "done" || !turn.actor) {
    return (
      <span
        className={cn(
          pillBase,
          "bg-tint-green font-medium text-green-text ring-green/40",
          className,
        )}
      >
        <CircleCheck className="size-3 shrink-0" strokeWidth={2.25} aria-hidden />
        <span className="min-w-0">Nothing to do</span>
      </span>
    );
  }
  return (
    <span
      className={cn(
        pillBase,
        "bg-bg-elevated font-medium text-waiting-text ring-waiting/70",
        className,
      )}
    >
      <Clock className="size-3 shrink-0" strokeWidth={2.25} aria-hidden />
      <span className="min-w-0">With {turn.actor.replace(/^The /, "the ")}</span>
    </span>
  );
}

const KIND_TINT: Record<Turn["kind"], string> = {
  // A wash fading to white with an accent edge (2026-11-04 mock-up).
  you: "border border-accent/30 bg-gradient-to-r from-tint-accent via-tint-accent/50 to-bg-elevated",
  other: "border border-card-edge bg-bg-elevated",
  done: "bg-tint-green",
};

/**
 * "Where it stands" as one line (2026-11-02 simplification, project owner sign-off): the whose-turn
 * pill, then the single next action in words, with an optional button on the right. It replaced a
 * four-column bar (status / who acts / next action / then) that repeated what the pill and the
 * stepper below it already say.
 */
export function WhereItStands({
  turn,
  action,
  className,
}: {
  turn: Turn;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-label="Where it stands"
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 rounded-card px-4 py-3.5 md:px-5 md:py-4",
        KIND_TINT[turn.kind],
        className,
      )}
    >
      <p className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
        <TurnPill turn={turn} />
        <span
          className={cn(
            "min-w-0 text-callout",
            turn.kind === "you" ? "font-semibold text-label" : "text-label",
          )}
        >
          {turn.next}
        </span>
      </p>
      {action ? <div className="shrink-0">{action}</div> : null}
    </section>
  );
}
