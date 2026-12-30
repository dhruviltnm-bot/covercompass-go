import { CircleDot, FileQuestion, FileUp, History, MessageSquare, type LucideIcon } from "lucide-react";
import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import { EmptyState } from "@/components/EmptyState";
import { cx, formatDateTime, roleLabel } from "@/lib/utils";
import type { TimelineEvent } from "@/api/types";

export type ActivityFilter = "all" | "messages" | "documents" | "events";

type EventKind = "message" | "request" | "upload" | "event";

function kindOf(event: TimelineEvent): EventKind {
  if (event.action === "document_uploaded") return "upload";
  if (event.comment_type === "additional_documents_request" || event.action === "additional_documents_requested") {
    return "request";
  }
  if (event.action === "comment_added") return "message";
  return "event";
}

const KIND_STYLE: Record<EventKind, { icon: LucideIcon; circle: string; title?: string }> = {
  message: { icon: MessageSquare, circle: "bg-tint-accent text-accent-text" },
  request: { icon: FileQuestion, circle: "bg-tint-orange text-orange-text", title: "Requested documents" },
  upload: { icon: FileUp, circle: "bg-tint-green text-green-text", title: "Uploaded a document" },
  event: { icon: CircleDot, circle: "bg-bg-elevated text-gray-text ring-1 ring-inset ring-gray/60" },
};

const FILTER_KINDS: Record<ActivityFilter, EventKind[]> = {
  all: ["message", "request", "upload", "event"],
  messages: ["message", "request"],
  documents: ["upload"],
  events: ["event"],
};

function EventItem({ event, isOwn }: { event: TimelineEvent; isOwn: boolean }) {
  const kind = kindOf(event);
  const { icon: Icon, circle, title } = KIND_STYLE[kind];
  const showsMessage = (kind === "message" || kind === "request") && (event.message ?? event.label);
  return (
    <li className="flex gap-3 py-3 first:pt-0 last:pb-0">
      <span className={cx("mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full", circle)}>
        <Icon className="size-4" strokeWidth={2} aria-hidden />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="text-body text-label">
          {kind === "event" ? event.label : (title ?? (isOwn ? "You wrote" : "Message"))}
          {kind === "upload" && event.message && (
            <span className="block break-all text-footnote text-label-secondary">{event.message}</span>
          )}
        </p>
        {showsMessage && (
          <p
            className={cx(
              "whitespace-pre-line break-words rounded-control px-3 py-2 text-callout text-label",
              kind === "request" ? "bg-callout-orange ring-1 ring-inset ring-orange/40" : "border border-separator bg-bg-elevated",
            )}
          >
            {event.message ?? event.label}
          </p>
        )}
        <p className="text-footnote text-label-secondary">
          {[isOwn ? "You" : event.actor_name, event.actor_role ? roleLabel(event.actor_role) : null, formatDateTime(event.occurred_at)]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
    </li>
  );
}

/**
 * Read-only render of a submission's `GET .../timeline`, in the reference project's activity style
 * (`placement/ActivityPage`): one row per event with a glyph for its kind, the message itself in an
 * inset panel, and "name · role · time" beneath. Shared between `CommunicationThread.tsx` (which
 * adds the filter and comment composer, for the submission workspace) and the dashboard's "View
 * activity" dialog.
 */
export function ActivityTimeline({
  events,
  currentUserId,
  isLoading,
  isError,
  errorMessage,
  emptyDescription = "Activity will appear as the submission progresses.",
  maxHeightClassName = "max-h-96",
  filter = "all",
}: {
  events: TimelineEvent[];
  currentUserId?: string;
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  emptyDescription?: string;
  maxHeightClassName?: string;
  filter?: ActivityFilter;
}) {
  if (isLoading) {
    return (
      <div className="flex justify-center py-6">
        <Spinner size="sm" />
      </div>
    );
  }

  if (isError) {
    return <Alert tone="danger">{errorMessage ?? "Could not load activity."}</Alert>;
  }

  const visible = events.filter((event) => FILTER_KINDS[filter].includes(kindOf(event)));

  if (visible.length === 0) {
    return (
      <EmptyState
        icon={History}
        title="Nothing here yet"
        description={filter === "all" ? emptyDescription : "Nothing of this kind has happened yet."}
        className="py-6"
      />
    );
  }

  return (
    <ul className={cx("divide-y divide-separator overflow-y-auto pr-1", maxHeightClassName)}>
      {visible.map((event, index) => (
        <EventItem
          key={`${event.resource_type}-${event.resource_id}-${index}`}
          event={event}
          isOwn={Boolean(currentUserId) && event.actor_user_id === currentUserId}
        />
      ))}
    </ul>
  );
}
