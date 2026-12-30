import type { ReactNode } from "react";
import { Inbox, type LucideIcon } from "lucide-react";
import { cx } from "@/lib/utils";

/** Reference empty state: a tertiary glyph, a title-3 heading, a short body and one action. */
export function EmptyState({
  title,
  description,
  action,
  icon: Icon = Inbox,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  icon?: LucideIcon;
  className?: string;
}) {
  return (
    <div
      className={cx(
        "mx-auto flex max-w-md flex-col items-center gap-2 px-4 py-10 text-center",
        className,
      )}
    >
      <Icon className="mb-1 size-9 text-label-tertiary" strokeWidth={1.5} aria-hidden />
      <p className="text-title-3 text-label">{title}</p>
      {description ? <p className="text-callout text-label-secondary">{description}</p> : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}
