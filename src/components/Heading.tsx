import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { toneCircle, toneClasses, type Tone } from "@/lib/tone";

/*
 * Headings and figures ported from the reference project
 * (cc-poc-frontend/packages/ui/src/components/Heading/Heading.tsx, 2026-11-02).
 */

/**
 * Section hues (the reference's spotlight hues, D-84) — never a status: one per kind of section, so
 * each is easy to find. `accent` is the blue; status keeps its own tones (`lib/tone.ts`).
 */
export type Hue = "accent" | "coral" | "teal" | "plum";

// eslint-disable-next-line react-refresh/only-export-components
export const hueClasses: Record<Hue, { tint: string; text: string; edge: string; wash: string }> = {
  accent: {
    tint: "bg-tint-accent",
    text: "text-accent-text",
    edge: "bg-accent",
    wash: "from-tint-accent",
  },
  coral: {
    tint: "bg-tint-spot-coral",
    text: "text-spot-coral-text",
    edge: "bg-spot-coral",
    wash: "from-tint-spot-coral",
  },
  teal: {
    tint: "bg-tint-spot-teal",
    text: "text-spot-teal-text",
    edge: "bg-spot-teal",
    wash: "from-tint-spot-teal",
  },
  plum: {
    tint: "bg-tint-spot-plum",
    text: "text-spot-plum-text",
    edge: "bg-spot-plum",
    wash: "from-tint-spot-plum",
  },
};

/** A section heading with its glyph in a tinted circle, so the eye finds each section first. */
export function SectionTitle({
  id,
  icon: Icon,
  tone,
  hue,
  level = 2,
  size = level === 2 ? "section" : "card",
  trailing,
  children,
  className,
}: {
  id?: string;
  icon: LucideIcon;
  tone?: Tone;
  hue?: Hue;
  /** h2 for a page section, h3 for a heading inside a card. */
  level?: 2 | 3;
  size?: "section" | "card";
  trailing?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const circle = hue ? hueClasses[hue].tint : toneCircle(tone ?? "accent");
  const text = hue ? hueClasses[hue].text : toneClasses[tone ?? "accent"].text;
  const big = size === "section";
  const HeadingTag = level === 2 ? "h2" : "h3";
  return (
    <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-2", className)}>
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span
          className={cn(
            "flex shrink-0 items-center justify-center rounded-full",
            big ? "size-9" : "size-8",
            circle,
            text,
          )}
        >
          <Icon className={big ? "size-5" : "size-4"} strokeWidth={2} aria-hidden />
        </span>
        <HeadingTag
          id={id}
          className={cn("min-w-0 text-label", big ? "text-title-3" : "text-headline")}
        >
          {children}
        </HeadingTag>
      </div>
      {trailing}
    </div>
  );
}

/** An item's place in an ordered list, in a tinted circle. Decorative. */
export function NumberBadge({ n, tone = "accent" }: { n: number; tone?: Tone }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-full text-headline tabular",
        toneCircle(tone),
        toneClasses[tone].text,
      )}
    >
      {n}
    </span>
  );
}

/**
 * One figure in a set (a premium, a date, a count): the caption above, the value in bold, on a pale
 * blue panel inside its card. Must sit directly inside a `<dl>`.
 */
export function FigureTile({
  label,
  children,
  valueClassName,
  className,
}: {
  label: ReactNode;
  children: ReactNode;
  valueClassName?: string;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-0.5 rounded-control border border-separator bg-bg-elevated p-3", className)}>
      <dt className="text-footnote font-medium text-label-secondary">{label}</dt>
      <dd className={cn("text-headline text-label tabular", valueClassName)}>{children}</dd>
    </div>
  );
}

/**
 * A headline figure in its section hue (reference `RequestFacts` key figures): a tinted panel, the
 * label and glyph in the hue, the value large. Must sit directly inside a `<dl>`.
 */
export function KeyFigure({
  label,
  icon: Icon,
  hue = "accent",
  children,
  className,
}: {
  label: ReactNode;
  icon?: LucideIcon;
  hue?: Hue;
  children: ReactNode;
  className?: string;
}) {
  const c = hueClasses[hue];
  return (
    <div className={cn("flex flex-col gap-1 rounded-control p-3", c.tint, className)}>
      <dt className={cn("flex items-center gap-1.5 text-footnote font-semibold", c.text)}>
        {Icon ? <Icon className="size-3.5 shrink-0" strokeWidth={2.25} aria-hidden /> : null}
        {label}
      </dt>
      <dd className="text-title-3 text-label tabular">{children}</dd>
    </div>
  );
}

/**
 * A key section's card (reference `SpotlightCard`): a 4px top edge in its hue and a soft wash of the
 * hue fading into the card. Edged and shadowed like every card.
 */
export function SpotlightCard({
  hue,
  children,
  className,
}: {
  hue: Hue;
  children: ReactNode;
  className?: string;
}) {
  const c = hueClasses[hue];
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-card border border-card-edge bg-bg-elevated p-4 shadow-card md:p-5",
        className,
      )}
    >
      <span aria-hidden className={cn("absolute inset-x-0 top-0 h-1", c.edge)} />
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b to-transparent opacity-70",
          c.wash,
        )}
      />
      <div className="relative">{children}</div>
    </div>
  );
}
