import { cx } from "@/lib/utils";

/** Ring colours that follow the surrounding text colour (used inside buttons of any variant). */
export const SPINNER_INHERIT = "border-[rgba(127,127,127,0.28)] border-t-current";

export function Spinner({
  size = "md",
  label,
  className,
}: {
  size?: "sm" | "md" | "lg";
  label?: string;
  /** Overrides the ring colours, e.g. PollingBanner's violet "in progress" spinner. */
  className?: string;
}) {
  const dimensions = { sm: "h-4 w-4 border-2", md: "h-6 w-6 border-2", lg: "h-10 w-10 border-[3px]" }[
    size
  ];

  return (
    <span className="inline-flex items-center gap-2" role="status" aria-live="polite">
      <span
        className={cx(
          "animate-spin rounded-full",
          className ?? "border-tint-accent border-t-accent",
          dimensions,
        )}
        aria-hidden="true"
      />
      {label && <span className="text-body text-label-secondary">{label}</span>}
    </span>
  );
}
