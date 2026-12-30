import { useState } from "react";
import { Button } from "@/components/Button";
import { Inspector } from "@/components/Overlay";
import { Alert } from "@/components/Alert";
import { ActivityTimeline, type ActivityFilter } from "@/components/ActivityTimeline";
import { TextArea } from "@/components/TextArea";
import { SegmentedControl } from "@/components/Choice";
import { MessagesSquare, Send } from "lucide-react";
import { getErrorMessage } from "@/lib/errors";
import { useAuth } from "@/auth/useAuth";
import {
  useSubmissionTimeline,
  usePostSubmissionComment,
} from "@/features/submission-workspace/hooks/useCommunicationThread";

/**
 * The underwriter ↔ broker communication thread for a submission (demo guide §6c, added
 * 2026-08-19) — comments, document requests/replies, and uploads, rendered chronologically from
 * `GET .../timeline`. Other lifecycle events (submission created, report published, etc.) are
 * shown as slim activity rows rather than bubbles, since they have no message content.
 *
 * Visible to both roles unconditionally: the backend already narrows a Broker's view server-side
 * (excludes AI-review/approve/reject moments, CLAUDE.md §6c) — this component doesn't need its
 * own role filtering on top of that.
 *
 * Revised 2026-11-02: no longer a permanent side rail beside the step (it squeezed the workflow,
 * especially Risk Scoring's wide tables). `ActivityPanelButton` sits in the workspace header and
 * opens the thread in a right-hand `Inspector`, so the step content gets the full width.
 */
export function ActivityPanelButton({ submissionId }: { submissionId: string }) {
  const [open, setOpen] = useState(false);
  const events = useSubmissionTimeline(submissionId).data ?? [];
  return (
    <div className="flex flex-col items-end gap-1">
      {/* White with a blue icon and a solid blue count (2026-11-04 mock-up), not red: the
          timeline has no unread state, so the count is a total and must not read as "unread". */}
      <Button
        variant="secondary"
        onClick={() => setOpen(true)}
        leadingIcon={<MessagesSquare aria-hidden className="text-accent-text" />}
        className="shadow-card"
      >
        Activity &amp; messages
        {events.length > 0 && (
          <span className="ml-0.5 flex min-w-6 items-center justify-center rounded-full bg-accent-fill px-1.5 py-0.5 text-caption font-bold text-on-accent tabular">
            {events.length}
            <span className="sr-only"> events</span>
          </span>
        )}
      </Button>
      <Inspector open={open} onOpenChange={setOpen} title="Activity & messages">
        <CommunicationThread submissionId={submissionId} />
      </Inspector>
    </div>
  );
}

function CommunicationThread({ submissionId }: { submissionId: string }) {
  const auth = useAuth();
  const timelineQuery = useSubmissionTimeline(submissionId);
  const postComment = usePostSubmissionComment(submissionId);
  const [draft, setDraft] = useState("");
  const [filter, setFilter] = useState<ActivityFilter>("all");

  const handleSend = () => {
    const comment = draft.trim();
    if (!comment) return;
    postComment.mutate(comment, { onSuccess: () => setDraft("") });
  };

  const events = timelineQuery.data ?? [];

  return (
    // Body of the `Inspector` sheet, which scrolls: the filter, the full history, and the composer
    // pinned to the sheet's bottom edge.
    <div className="flex min-h-full flex-col gap-4">
      <SegmentedControl
        label="Show"
        value={filter}
        onValueChange={setFilter}
        options={[
          { value: "all", label: "All" },
          { value: "messages", label: "Messages" },
          { value: "documents", label: "Documents" },
          { value: "events", label: "Events" },
        ]}
      />

      <ActivityTimeline
        maxHeightClassName=""
        events={events}
        filter={filter}
        currentUserId={auth.user?.id}
        isLoading={timelineQuery.isLoading}
        isError={timelineQuery.isError}
        errorMessage={getErrorMessage(timelineQuery.error, "Could not load activity.")}
      />

      {postComment.isError && (
        <Alert tone="danger">{getErrorMessage(postComment.error, "Could not post your message.")}</Alert>
      )}

      {/* Negative margins cancel the Inspector's body padding so the composer spans the sheet. */}
      <div className="sticky bottom-0 -mx-5 -mb-4 mt-auto flex flex-col gap-2 border-t border-separator bg-bg-elevated px-5 py-4">
        <TextArea
          id={`message-${submissionId}`}
          label="Message"
          hideLabel
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) handleSend();
          }}
          rows={3}
          placeholder="Write a message…"
          disabled={postComment.isPending}
          className="resize-none"
        />
        <div className="flex items-center justify-between gap-2">
          <span className="text-caption text-label-secondary">Ctrl/⌘ + Enter to send</span>
          <Button
            size="sm"
            loading={postComment.isPending}
            disabled={draft.trim().length === 0}
            onClick={handleSend}
            leadingIcon={<Send aria-hidden />}
          >
            Send message
          </Button>
        </div>
      </div>
    </div>
  );
}
