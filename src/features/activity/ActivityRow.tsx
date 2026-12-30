import { Link } from "react-router-dom";
import type { ActivityListItem } from "@/api/types";
import { cx, formatDateTime } from "@/lib/utils";
import { accountPath } from "@/features/admin/adminModel";
import { ACTIVITY_AREA } from "@/features/activity/activityModel";

/** "Roger signed off the quote comparison for Pen-y-Bryn Farm". */
export function ActivitySentence({ item, you }: { item: ActivityListItem; you: boolean }) {
  return (
    <>
      <span className="font-semibold text-label">{you ? "You" : item.actor_name}</span> {item.action}
      {item.target ? (
        <>
          {" "}
          <span className="font-medium text-label">{item.target}</span>
        </>
      ) : null}
    </>
  );
}

/**
 * One activity: who did what, when, where, and a way to it. The platform admin goes to the
 * organisation's page; everyone else to the thing itself.
 */
export function ActivityRow({
  item,
  viewerId,
  forAdmin,
  compact,
  onOpen,
}: {
  item: ActivityListItem;
  viewerId: string | undefined;
  forAdmin: boolean;
  compact?: boolean;
  onOpen?: () => void;
}) {
  const meta = ACTIVITY_AREA[item.area] ?? ACTIVITY_AREA.account;
  const Icon = meta.icon;
  const to = forAdmin ? (item.organisation_id ? accountPath(item.organisation_id) : null) : item.link;
  const body = (
    <>
      <span className={cx("mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full", meta.circle)}>
        <Icon className="size-4" strokeWidth={2} aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={cx(compact ? "text-subheadline" : "text-body", "text-label-secondary")}>
          <ActivitySentence item={item} you={item.actor_id === viewerId} />
        </span>
        <span className="flex flex-wrap items-center gap-x-2 text-footnote text-label-secondary">
          <span>{formatDateTime(item.at)}</span>
          {!compact && <span aria-hidden>·</span>}
          {!compact && <span>{meta.label}</span>}
          {forAdmin && item.organisation_name && (
            <>
              <span aria-hidden>·</span>
              <span className="text-label">{item.organisation_name}</span>
            </>
          )}
        </span>
      </span>
      {item.unread && <span className="mt-2 size-2 shrink-0 rounded-full bg-accent" aria-label="New" role="img" />}
    </>
  );
  const rowClass = cx("flex w-full items-start gap-3 px-4 py-3 text-left", item.unread && "bg-tint-accent/40");
  return (
    <li>
      {to ? (
        <Link to={to} onClick={onOpen} className={cx(rowClass, "hover:bg-fill")}>
          {body}
        </Link>
      ) : (
        <div className={rowClass}>{body}</div>
      )}
    </li>
  );
}
