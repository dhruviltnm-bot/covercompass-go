import type { ReactNode } from "react";
import { Callout } from "@/components/Content";
import type { Tone } from "@/lib/tone";

type AlertTone = "danger" | "warning" | "info" | "success";

const calloutTone: Record<AlertTone, Tone> = {
  danger: "red",
  warning: "orange",
  info: "accent",
  success: "green",
};

/**
 * Inline error/warning/info banner — used for surfaced API errors (CLAUDE.md §8). Since 2026-11-02
 * this renders the reference project's `Callout` (tinted fill, hairline ring, leading glyph); the
 * old tone names are kept so every call site restyles without being touched.
 */
export function Alert({
  tone = "danger",
  title,
  action,
  className,
  children,
}: {
  tone?: AlertTone;
  title?: ReactNode;
  action?: ReactNode;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <Callout
      tone={calloutTone[tone]}
      title={title}
      action={action}
      className={className}
      role={tone === "danger" || tone === "warning" ? "alert" : "status"}
    >
      {children}
    </Callout>
  );
}
