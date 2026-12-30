import type { ReactNode } from "react";
import {
  BadgeCheck,
  CircleArrowRight,
  CircleCheck,
  CircleDashed,
  CircleX,
  Clock,
  Eye,
  Gauge,
  LoaderCircle,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { cx, humanizeStatus } from "@/lib/utils";

/**
 * One colour per stage of a submission's life, so a list of them reads at a glance (2026-10-30,
 * extending the reference project's D-99 rule in cc-poc-frontend `lib/tone.ts`):
 *
 * | tone       | colour         | means                                              |
 * |------------|----------------|----------------------------------------------------|
 * | neutral    | slate          | draft / not started                                |
 * | review     | sky            | with underwriting — submitted, under review        |
 * | scoring    | indigo         | risk scoring under way                             |
 * | progress   | violet, pulse  | the system is working (scan, analysis)             |
 * | warning    | amber          | needs attention — e.g. documents requested         |
 * | approved   | teal           | approved, one step from done                       |
 * | success    | emerald        | done — published, clean, active                    |
 * | danger     | red            | declined, failed, infected                         |
 * | waiting    | slate on white | waiting on someone else                            |
 * | info       | brand blue     | your turn / informational                          |
 *
 * Every pill has a hairline ring and a glyph in its own colour (2026-11-02: the reference
 * project's pill, replacing the earlier dot), so neighbouring pills stay distinguishable.
 */
export type StatusTone =
  | "neutral"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "progress"
  | "waiting"
  | "review"
  | "scoring"
  | "approved";

// Reference pill (cc-poc-frontend `Status/StatusPill`): an opaque tint, the tone's -text colour, a
// hairline ring in its hue and a glyph, so colour is never the only signal. review/scoring/approved
// keep their own sky/indigo/teal hues (this app's finer stage vocabulary, above).
const toneStyles: Record<StatusTone, { classes: string; icon: LucideIcon }> = {
  neutral: { classes: "bg-bg-elevated text-gray-text ring-gray/70", icon: CircleDashed },
  success: { classes: "bg-tint-green text-green-text ring-green/40", icon: CircleCheck },
  warning: { classes: "bg-tint-orange text-orange-text ring-orange/55", icon: TriangleAlert },
  danger: { classes: "bg-tint-red text-red-text ring-red/35", icon: CircleX },
  info: { classes: "bg-tint-accent text-accent-text ring-accent/35", icon: CircleArrowRight },
  progress: { classes: "bg-tint-indigo text-indigo-text ring-indigo/35", icon: LoaderCircle },
  waiting: { classes: "bg-bg-elevated text-waiting-text ring-waiting/70", icon: Clock },
  review: { classes: "bg-sky-50 text-sky-800 ring-sky-300", icon: Eye },
  scoring: { classes: "bg-indigo-50 text-indigo-800 ring-indigo-300", icon: Gauge },
  approved: { classes: "bg-teal-50 text-teal-800 ring-teal-300", icon: BadgeCheck },
};

/** Best-effort tone mapping shared across the few status vocabularies this app renders. */
// eslint-disable-next-line react-refresh/only-export-components
export function statusTone(status: string | null | undefined): StatusTone {
  switch (status) {
    case "approved":
    case "documents_approved":
      return "approved";
    case "clean":
    case "generated":
    case "completed":
    case "active":
    case "published":
    case "accepted":
      return "success";
    case "documents_pending":
      return "warning";
    case "changes_requested":
      return "warning";
    case "draft":
      return "neutral";
    case "invited":
      return "waiting";
    case "submitted":
    case "ai_completed":
    case "underwriter_review":
      return "review";
    case "infected":
    case "rejected":
    case "failed":
    case "expired":
    case "discarded":
    case "cancelled":
    case "suspended":
      return "danger";
    case "pending":
    case "processing":
    case "ai_processing":
    case "in_review":
      return "progress";
    default:
      return "neutral";
  }
}

export function StatusPill({
  status,
  tone,
  label,
  className,
}: {
  status: string | null | undefined;
  tone?: StatusTone;
  /** Overrides the humanised status text. */
  label?: ReactNode;
  className?: string;
}) {
  const resolvedTone = tone ?? statusTone(status);
  const { classes, icon: Icon } = toneStyles[resolvedTone];
  return (
    <span
      className={cx(
        "inline-flex max-w-full items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-footnote font-medium ring-1 ring-inset",
        classes,
        className,
      )}
    >
      <Icon
        className={cx("size-3 shrink-0", resolvedTone === "progress" && "animate-spin")}
        strokeWidth={2.25}
        aria-hidden
      />
      <span className="min-w-0">{label ?? humanizeStatus(status)}</span>
    </span>
  );
}
