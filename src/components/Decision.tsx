import type { ReactNode } from "react";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/cn";
import { toneCircle, toneClasses, toneIcon, type Tone } from "@/lib/tone";

/*
 * Dashboard widgets ported from the reference project
 * (cc-poc-frontend/packages/ui/src/components/Decision/Decision.tsx, 2026-11-02).
 */

/** A card row that flags something needing attention: a tone glyph, a title, a count, a chevron. */
export function AttentionFlag({
  tone,
  title,
  count,
  to,
  onClick,
}: {
  tone: Tone;
  title: ReactNode;
  count?: number;
  to?: string;
  onClick?: () => void;
}) {
  const Icon = toneIcon[tone];
  const inner = (
    <>
      <span
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-full",
          toneCircle(tone),
        )}
      >
        <Icon className={cn("size-4", toneClasses[tone].text)} strokeWidth={2} aria-hidden />
      </span>
      <span className="flex-1 text-body text-label">{title}</span>
      {count !== undefined ? (
        <span className="text-headline text-label tabular">{count}</span>
      ) : null}
      <ChevronRight className="size-4 text-label-tertiary" aria-hidden />
    </>
  );
  const cls =
    "flex min-h-12 w-full items-center gap-3 rounded-card border border-card-edge bg-bg-elevated px-3 py-2 text-left shadow-card hover:bg-fill";
  return to ? (
    <Link to={to} className={cls}>
      {inner}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls}>
      {inner}
    </button>
  );
}

/**
 * Widget-style tile that doubles as a filter toggle: label and a tinted icon square on top, the
 * number below. The pressed tile takes its tone's tint as its background (2026-11-02 restyle).
 */
export function HeadlineTile({
  value,
  label,
  pressed,
  onPressedChange,
  tone,
  icon: Icon,
  quiet = false,
}: {
  value: ReactNode;
  label: string;
  pressed?: boolean;
  onPressedChange?: (pressed: boolean) => void;
  tone?: Tone;
  icon?: LucideIcon;
  /** Nothing to act on (e.g. a zero): the number stays in the label colour. */
  quiet?: boolean;
}) {
  const interactive = Boolean(onPressedChange);
  const valueColour = quiet ? "text-label-secondary" : "text-label";
  // Calmer tiles (2026-11-24): a small status-coloured glyph beside the label instead of a tinted
  // icon square, and one selected look for every tile (accent edge and wash) instead of each
  // tile's own tint, so the number is what stands out.
  const content = (
    <>
      <span className="flex items-center gap-2 text-footnote font-medium text-label-secondary">
        {Icon ? (
          <Icon
            aria-hidden
            className={cn("size-4 shrink-0", tone ? toneClasses[tone].text : "text-accent-text")}
            strokeWidth={2}
          />
        ) : null}
        {label}
      </span>
      <span className={cn("text-[1.75rem] font-bold leading-none tracking-[-0.02em] tabular", valueColour)}>
        {value}
      </span>
    </>
  );
  const cls = cn(
    "relative flex flex-col items-start gap-3 overflow-hidden rounded-card border p-4 text-left text-label shadow-card",
    pressed ? "border-accent-fill bg-tint-accent ring-1 ring-accent-fill" : "border-card-edge bg-bg-elevated",
    interactive && "transition-[box-shadow,background-color,border-color] duration-200 hover:shadow-card-lift",
  );
  return interactive ? (
    <button
      type="button"
      aria-pressed={pressed ?? false}
      onClick={() => onPressedChange?.(!pressed)}
      className={cls}
    >
      {content}
    </button>
  ) : (
    <div className={cls}>{content}</div>
  );
}
