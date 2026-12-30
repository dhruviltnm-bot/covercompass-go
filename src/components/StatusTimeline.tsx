import type { ReactNode } from "react";
import { Check, CircleArrowRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { toneClasses, toneIcon, type Tone } from "@/lib/tone";

export interface TimelineItem {
  key: string;
  label: ReactNode;
  state: "done" | "current" | "upcoming";
  timestamp?: ReactNode;
  detail?: ReactNode;
  /** A status that needs noticing (e.g. documents requested): its dot takes the tone and icon. */
  tone?: Tone;
}

/**
 * Vertical status timeline in status colours (reference project `Progression/StatusTimeline`):
 * completed green ✓, the current step highlighted with a "Current" pill, future steps hollow.
 */
export function StatusTimeline({
  items,
  label,
  className,
}: {
  items: TimelineItem[];
  label: string;
  className?: string;
}) {
  return (
    <ol aria-label={label} className={cn("flex flex-col", className)}>
      {items.map((item, i) => {
        const current = item.state === "current";
        const ToneIcon = item.tone ? toneIcon[item.tone] : null;
        return (
          <li
            key={item.key}
            className="relative flex gap-3 pb-5 last:pb-0"
            aria-current={current ? "step" : undefined}
          >
            {i < items.length - 1 ? (
              <span
                aria-hidden
                className={cn(
                  "absolute left-[11px] top-6 h-[calc(100%-1.5rem)] w-0.5",
                  item.state === "done" ? "bg-green" : "bg-separator",
                )}
              />
            ) : null}
            <span
              aria-hidden
              className={cn(
                "relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full",
                item.tone && item.state !== "upcoming"
                  ? cn(toneClasses[item.tone].fill, "text-bg")
                  : item.state === "done"
                    ? "bg-green text-bg"
                    : current
                      ? "bg-accent-fill ring-4 ring-tint-accent"
                      : "border-2 border-control-border bg-bg-elevated",
              )}
            >
              {ToneIcon && item.state !== "upcoming" ? (
                <ToneIcon className="size-3.5" strokeWidth={2.5} />
              ) : item.state === "done" ? (
                <Check className="size-3.5" strokeWidth={3} />
              ) : null}
            </span>
            <div
              className={cn(
                "flex min-w-0 flex-1 flex-col gap-0.5",
                current ? "-mt-1.5 rounded-control bg-tint-accent px-3 py-1.5" : "pt-0.5",
              )}
            >
              <span className="flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    "text-body",
                    item.state === "upcoming" ? "text-label-secondary" : "text-label",
                    current && "font-semibold",
                  )}
                >
                  {item.label}
                </span>
                {current ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-accent-fill px-2 py-0.5 text-footnote font-semibold text-on-accent">
                    <CircleArrowRight className="size-3 shrink-0" strokeWidth={2.25} aria-hidden />
                    Current
                  </span>
                ) : (
                  <span className="sr-only">
                    ({item.state === "done" ? "done" : "not reached"})
                  </span>
                )}
              </span>
              {item.timestamp ? (
                <span
                  className={cn("text-footnote", current ? "text-label" : "text-label-secondary")}
                >
                  {item.timestamp}
                </span>
              ) : null}
              {item.detail}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
