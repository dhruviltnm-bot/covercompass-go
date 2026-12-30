import { Tabs as RTabs } from "radix-ui";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Underlined page-level tabs on Radix Tabs (added 2026-11-03 for the Risk Scoring page, demo
 * guide §6d). For a small set of sub-views inside one panel, use `SegmentedControl` instead.
 */
export function Tabs<V extends string = string>({
  label,
  tabs,
  value,
  onValueChange,
  className,
}: {
  /** Accessible name for the tab list. */
  label: string;
  tabs: { value: V; label: ReactNode; content: ReactNode }[];
  value: V;
  onValueChange: (value: V) => void;
  className?: string;
}) {
  return (
    <RTabs.Root value={value} onValueChange={(v) => onValueChange(v as V)} className={className}>
      <RTabs.List
        aria-label={label}
        className="-mx-1 flex gap-1 overflow-x-auto border-b border-separator px-1"
      >
        {tabs.map((tab) => (
          <RTabs.Trigger
            key={tab.value}
            value={tab.value}
            className={cn(
              "-mb-px inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap border-b-2 border-transparent px-3 text-callout font-medium text-label-secondary",
              "hover:border-separator hover:text-label data-[state=active]:border-accent data-[state=active]:font-semibold data-[state=active]:text-accent-text",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40",
            )}
          >
            {tab.label}
          </RTabs.Trigger>
        ))}
      </RTabs.List>
      {tabs.map((tab) => (
        <RTabs.Content key={tab.value} value={tab.value} className="pt-4 focus-visible:outline-none">
          {tab.content}
        </RTabs.Content>
      ))}
    </RTabs.Root>
  );
}

/** A small count beside a tab label; `red` for counts that need attention (e.g. flags). */
export function TabCount({ n, tone = "neutral" }: { n: number; tone?: "neutral" | "red" }) {
  return (
    <span
      className={cn(
        "rounded-full px-1.5 py-px text-caption font-semibold tabular-nums",
        tone === "red" && n > 0 ? "bg-tint-red text-red-text" : "bg-fill text-label-secondary",
      )}
    >
      {n}
    </span>
  );
}
