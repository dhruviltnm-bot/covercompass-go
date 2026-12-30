import {
  CircleCheck,
  CircleDashed,
  CircleHelp,
  CircleX,
  Clock,
  Info,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";

/**
 * The reference project's semantic tones (cc-poc-frontend/packages/ui/src/lib/tone.ts). Colour is
 * never the only signal: each tone has an icon. Blue (`accent`) is your turn or an action, violet
 * (`indigo`) the system working, green done or good, amber attention, red urgent or failed.
 * `waiting` means "with someone else"; `waiting` and `gray` are white with a slate edge, never a
 * grey fill.
 *
 * Status pills keep their own, finer stage vocabulary (`StatusTone` in components/StatusPill.tsx);
 * these tones drive callouts, section glyphs, tiles and turn pills.
 */
export type Tone = "green" | "orange" | "red" | "indigo" | "gray" | "waiting" | "accent";

export const toneClasses: Record<
  Tone,
  { tint: string; callout: string; text: string; fill: string; ring: string }
> = {
  green: {
    tint: "bg-tint-green",
    callout: "bg-callout-green ring-green/40",
    text: "text-green-text",
    fill: "bg-green",
    ring: "ring-green/40",
  },
  orange: {
    tint: "bg-tint-orange",
    callout: "bg-callout-orange ring-orange/40",
    text: "text-orange-text",
    fill: "bg-orange",
    ring: "ring-orange/55",
  },
  red: {
    tint: "bg-tint-red",
    callout: "bg-callout-red ring-red/40",
    text: "text-red-text",
    fill: "bg-red",
    ring: "ring-red/35",
  },
  indigo: {
    tint: "bg-tint-indigo",
    callout: "bg-callout-indigo ring-indigo/40",
    text: "text-indigo-text",
    fill: "bg-indigo",
    ring: "ring-indigo/35",
  },
  gray: {
    tint: "bg-bg-elevated",
    callout: "bg-bg-elevated ring-gray/60",
    text: "text-gray-text",
    fill: "bg-gray",
    ring: "ring-gray/70",
  },
  waiting: {
    tint: "bg-bg-elevated",
    callout: "bg-bg-elevated ring-waiting/60",
    text: "text-waiting-text",
    fill: "bg-waiting",
    ring: "ring-waiting/70",
  },
  accent: {
    tint: "bg-tint-accent",
    callout: "bg-callout-accent ring-accent/40",
    text: "text-accent-text",
    fill: "bg-accent",
    ring: "ring-accent/35",
  },
};

/** A tone's tinted circle (a section glyph, a flag's icon). Neutral tones carry a slate edge. */
export function toneCircle(tone: Tone): string {
  const c = toneClasses[tone];
  return tone === "waiting" || tone === "gray" ? `${c.tint} ring-1 ring-inset ${c.ring}` : c.tint;
}

export const toneIcon: Record<Tone, LucideIcon> = {
  green: CircleCheck,
  orange: TriangleAlert,
  red: CircleX,
  indigo: Info,
  gray: CircleHelp,
  waiting: Clock,
  accent: CircleDashed,
};
