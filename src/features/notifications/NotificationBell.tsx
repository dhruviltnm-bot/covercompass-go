import { NavLink } from "react-router-dom";
import { Bell } from "lucide-react";
import { cn } from "@/lib/cn";
import { useRecentActivity } from "@/features/activity/useActivity";
import { ACTIVITY_PATH } from "@/features/activity/activityModel";

/**
 * The bell (2026-11-18): the way into the Activity page, top right for every kind of user. The
 * badge counts new activity by other people since the person last looked; opening the page marks it
 * all as seen. Highlighted while the Activity page is open. (Activity left the sidebar the same day,
 * at the project owner's request.)
 */
export function NotificationBell() {
  const count = useRecentActivity().data?.unread ?? 0;
  return (
    <NavLink
      to={ACTIVITY_PATH}
      aria-label={count > 0 ? `Activity, ${count} new` : "Activity"}
      title="Activity"
      className={({ isActive }) =>
        cn(
          "relative flex size-9 items-center justify-center rounded-full transition-colors",
          isActive ? "bg-tint-accent text-accent-text" : "text-label-secondary hover:bg-fill hover:text-label",
        )
      }
    >
      <Bell className="size-5" strokeWidth={1.75} aria-hidden />
      {count > 0 && (
        <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red px-1 text-[10px] font-semibold leading-none text-white tabular">
          {count > 9 ? "9+" : count}
        </span>
      )}
    </NavLink>
  );
}
