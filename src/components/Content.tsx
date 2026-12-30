import { ChevronDown, ChevronRight, type LucideIcon } from "lucide-react";
import { Collapsible, Progress } from "radix-ui";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/cn";
import { toneClasses, toneIcon, type Tone } from "@/lib/tone";
import { hueClasses, type Hue } from "@/components/Heading";

/*
 * Content primitives ported from the reference project
 * (cc-poc-frontend/packages/ui/src/components/Content/Content.tsx, 2026-11-02).
 */

export interface CalloutProps {
  tone?: Tone;
  title?: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
  role?: "alert" | "status";
}

/** Inline banner with a leading status glyph; the tone is always paired with an icon and text. */
export function Callout({
  tone = "indigo",
  title,
  children,
  action,
  className,
  role,
}: CalloutProps) {
  const Icon = toneIcon[tone];
  return (
    <div
      role={role}
      className={cn(
        "flex flex-col gap-3 rounded-card p-4 ring-1 ring-inset md:flex-row md:items-start",
        toneClasses[tone].callout,
        className,
      )}
    >
      <Icon
        className={cn("size-5 shrink-0", toneClasses[tone].text)}
        strokeWidth={1.75}
        aria-hidden
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1 text-callout text-label">
        {title ? <p className="text-headline">{title}</p> : null}
        {children ? <div>{children}</div> : null}
      </div>
      {action ? (
        <div className="min-w-0 max-w-full *:max-w-full *:whitespace-normal md:shrink-0 md:*:whitespace-nowrap">
          {action}
        </div>
      ) : null}
    </div>
  );
}

export interface DisclosureProps {
  summary: ReactNode;
  /** A glyph in a tinted circle before the summary, in the section's hue. */
  icon?: LucideIcon;
  hue?: Hue;
  /** Trailing content in the header, e.g. a status pill with a count. */
  trailing?: ReactNode;
  children: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  variant?: "card" | "inline";
}

/** Collapsible section; `card` for grouped content, `inline` for "How was this calculated?". */
export function Disclosure({
  summary,
  icon: Icon,
  hue = "accent",
  trailing,
  children,
  open,
  defaultOpen,
  onOpenChange,
  className,
  variant = "card",
}: DisclosureProps) {
  return (
    <Collapsible.Root
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      className={cn(
        variant === "card" && "rounded-card border border-card-edge bg-bg-elevated shadow-card",
        className,
      )}
    >
      <Collapsible.Trigger
        className={cn(
          "group flex w-full items-center gap-3 text-left",
          variant === "card" ? "min-h-12 rounded-card px-4 py-3" : "min-h-8 text-accent-text",
        )}
      >
        {Icon ? (
          <span
            aria-hidden
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-full",
              hueClasses[hue].tint,
              hueClasses[hue].text,
            )}
          >
            <Icon className="size-4" strokeWidth={2} />
          </span>
        ) : null}
        <span className={cn("flex-1", variant === "card" ? "text-headline" : "text-subheadline")}>
          {summary}
        </span>
        {trailing}
        <ChevronDown
          className="size-4 shrink-0 text-label-secondary transition-transform duration-200 group-data-[state=open]:rotate-180"
          aria-hidden
        />
      </Collapsible.Trigger>
      <Collapsible.Content className={cn(variant === "card" ? "px-4 pb-4" : "pt-2")}>
        {children}
      </Collapsible.Content>
    </Collapsible.Root>
  );
}

/** Inset-grouped list: a rounded card list with hairline separators inset from the left. */
export function InsetGroupedList({
  header,
  footer,
  children,
  className,
}: {
  header?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("flex flex-col gap-1.5", className)}>
      {header ? (
        <h3 className="px-4 text-footnote font-semibold uppercase text-label">{header}</h3>
      ) : null}
      <ul className="overflow-hidden rounded-card border border-card-edge bg-bg-elevated shadow-card">
        {children}
      </ul>
      {footer ? <p className="px-4 text-footnote text-label-secondary">{footer}</p> : null}
    </section>
  );
}

export interface RowProps {
  title: ReactNode;
  subtitle?: ReactNode;
  leading?: ReactNode;
  trailing?: ReactNode;
  /** When set, the row is a link-like button with a disclosure chevron. */
  onClick?: () => void;
  /** An in-app route; the row becomes a router link with a chevron. */
  to?: string;
  className?: string;
}

export function Row({ title, subtitle, leading, trailing, onClick, to, className }: RowProps) {
  const interactive = Boolean(onClick || to);
  const body = (
    <>
      {leading ? <span className="shrink-0 py-2.5">{leading}</span> : null}
      <span className="flex min-h-11 min-w-0 flex-1 items-center gap-3 border-separator py-2.5 pr-4 group-[:not(:first-child)]/row:border-t">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-body text-label">{title}</span>
          {subtitle ? <span className="text-footnote text-label-secondary">{subtitle}</span> : null}
        </span>
        {trailing ? (
          <span className="max-w-[60%] break-words text-right text-body text-label-secondary">
            {trailing}
          </span>
        ) : null}
        {interactive ? (
          <ChevronRight className="size-4 shrink-0 text-label-tertiary" aria-hidden />
        ) : null}
      </span>
    </>
  );
  const classes = cn("flex w-full items-center gap-3 pl-4 text-left", className);
  return (
    <li className="group/row">
      {to ? (
        <Link to={to} className={cn(classes, "hover:bg-fill")}>
          {body}
        </Link>
      ) : onClick ? (
        <button type="button" onClick={onClick} className={cn(classes, "hover:bg-fill")}>
          {body}
        </button>
      ) : (
        <div className={classes}>{body}</div>
      )}
    </li>
  );
}

export interface ProgressBarProps {
  label: string;
  value: number;
  max?: number;
  /** Visible text below the bar, e.g. "4 of 21 answers confirmed". */
  valueText?: string;
  tone?: Tone;
  className?: string;
}

export function ProgressBar({
  label,
  value,
  max = 100,
  valueText,
  tone = "accent",
  className,
}: ProgressBarProps) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <Progress.Root
        value={value}
        max={max}
        aria-label={label}
        aria-valuetext={valueText}
        className="h-1.5 w-full overflow-hidden rounded-full bg-fill"
      >
        <Progress.Indicator
          className={cn(
            "h-full rounded-full transition-[width] duration-300 ease-spring",
            toneClasses[tone].fill,
          )}
          style={{ width: `${pct}%` }}
        />
      </Progress.Root>
      {valueText ? <span className="text-footnote text-label-secondary">{valueText}</span> : null}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className={cn("animate-pulse rounded-control bg-fill", className ?? "h-4 w-full")}
    />
  );
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-tint-accent text-footnote font-semibold text-accent-text",
        className,
      )}
    >
      {initials}
    </span>
  );
}

export interface DataTableColumn<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  align?: "start" | "end";
  numeric?: boolean;
  /** Hide below this breakpoint to keep phones free of horizontal page scroll. */
  hideBelow?: "md" | "lg" | "xl";
  className?: string;
}

export interface DataTableProps<T> {
  caption: string;
  columns: DataTableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  empty?: ReactNode;
  className?: string;
  /** Extra classes per row, e.g. a muted archived row. */
  rowClassName?: (row: T) => string | undefined;
}

const hideClass = {
  md: "hidden md:table-cell",
  lg: "hidden lg:table-cell",
  xl: "hidden xl:table-cell",
};

/** Card-wrapped table: a white header with a hairline under it, hairline row separators. */
export function DataTable<T>({
  caption,
  columns,
  rows,
  rowKey,
  empty,
  className,
  rowClassName,
}: DataTableProps<T>) {
  return (
    <div
      role="region"
      aria-label={caption}
      tabIndex={0}
      className={cn(
        "relative overflow-x-auto rounded-card border border-card-edge bg-bg-elevated shadow-card",
        className,
      )}
    >
      <table className="w-full border-collapse text-left text-body">
        <caption className="sr-only">{caption}</caption>
        <thead className="border-b border-separator text-footnote text-label">
          <tr>
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={cn(
                  "px-4 py-2.5 font-semibold",
                  c.align === "end" && "text-right",
                  c.hideBelow && hideClass[c.hideBelow],
                )}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && empty ? (
            <tr>
              <td colSpan={columns.length} className="px-4 py-8">
                {empty}
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr
                key={rowKey(row)}
                className={cn("border-t border-separator", rowClassName?.(row))}
              >
                {columns.map((c) => (
                  <td
                    key={c.key}
                    className={cn(
                      "px-4 py-3 align-top",
                      c.align === "end" && "text-right",
                      c.numeric && "tabular",
                      c.hideBelow && hideClass[c.hideBelow],
                      c.className,
                    )}
                  >
                    {c.cell(row)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
