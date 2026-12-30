import { CircleAlert, CircleCheck } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/Button";

/*
 * Feedback primitives ported from the reference project
 * (cc-poc-frontend/packages/ui/src/components/Feedback/Feedback.tsx, 2026-11-02).
 */

export interface PlainErrorProps {
  whatHappened: ReactNode;
  whatToDoNext?: ReactNode;
  action?: { label: string; onClick: () => void };
  variant?: "banner" | "page";
  className?: string;
}

/** Plain-English problem: what happened, what to do next, one action. */
export function PlainError({
  whatHappened,
  whatToDoNext,
  action,
  variant = "banner",
  className,
}: PlainErrorProps) {
  const body = (
    <>
      <div className="flex flex-col gap-1">
        <p className="text-headline text-label">{whatHappened}</p>
        {whatToDoNext ? (
          <p
            className={cn(
              "text-callout",
              variant === "page" ? "text-label-secondary" : "text-label",
            )}
          >
            {whatToDoNext}
          </p>
        ) : null}
      </div>
      {action ? (
        <Button
          variant={variant === "page" ? "primary" : "secondary"}
          size="sm"
          onClick={action.onClick}
        >
          {action.label}
        </Button>
      ) : null}
    </>
  );
  if (variant === "page") {
    return (
      <div
        role="alert"
        className={cn(
          "mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-12 text-center",
          className,
        )}
      >
        <CircleAlert className="size-10 text-red-text" strokeWidth={1.5} aria-hidden />
        {body}
      </div>
    );
  }
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col gap-3 rounded-card bg-tint-red p-4 sm:flex-row sm:items-start",
        className,
      )}
    >
      <CircleAlert className="size-5 shrink-0 text-red-text" strokeWidth={1.75} aria-hidden />
      <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        {body}
      </div>
    </div>
  );
}

export function ConfirmationPage({
  title,
  body,
  action,
  className,
}: {
  title: ReactNode;
  body: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-16 text-center",
        className,
      )}
    >
      <CircleCheck className="size-16 text-green" strokeWidth={1.25} aria-hidden />
      <h2 className="text-title-1 text-label">{title}</h2>
      <div className="text-body text-label-secondary">{body}</div>
      {action ? <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div> : null}
    </div>
  );
}

export type AutosaveState = "saving" | "saved" | "error";

const autosaveText: Record<AutosaveState, string> = {
  saving: "Saving…",
  saved: "All changes saved",
  error: "Couldn't save",
};

export function AutosaveIndicator({
  state,
  className,
}: {
  state: AutosaveState;
  className?: string;
}) {
  return (
    <span
      role="status"
      aria-live="polite"
      className={cn(
        "inline-flex items-center gap-1.5 text-footnote text-label-secondary",
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "size-2 rounded-full",
          state === "saved" && "bg-green",
          state === "saving" && "animate-pulse bg-gray",
          state === "error" && "bg-red",
        )}
      />
      <span className={cn(state === "error" && "text-red-text")}>{autosaveText[state]}</span>
    </span>
  );
}
