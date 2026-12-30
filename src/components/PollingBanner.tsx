import { useEffect, useState } from "react";
import { Spinner } from "@/components/Spinner";

function formatElapsed(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

/**
 * Visible "we're waiting on the backend" banner — the demo guide §12 treats this as a feature
 * of the demo, not just UX polish: every polling wait should be visible, never a silent stall.
 *
 * Violet is reserved for "in progress" (reference project's colour rule, `StatusPill.tsx`), so a
 * wait never reads as a blue info note or an amber warning. The elapsed counter starts when the
 * banner mounts — it measures how long this screen has been waiting, not the backend job's own
 * start time (no API field gives that), which is why it's labelled "waiting" rather than "running".
 */
export function PollingBanner({ label, hint }: { label: string; hint?: string }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const startedAt = Date.now();
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div
      role="status"
      className="relative overflow-hidden rounded-card bg-callout-indigo p-4 ring-1 ring-inset ring-indigo/40"
    >
      <div className="flex items-start gap-3">
        <Spinner size="sm" className="mt-0.5 border-tint-indigo border-t-indigo" />
        <div className="min-w-0 flex-1">
          <p className="text-caption font-semibold uppercase text-indigo-text">In progress</p>
          <p className="text-headline text-label">{label}</p>
          {hint && <p className="mt-0.5 text-callout text-label-secondary">{hint}</p>}
        </div>
        <span
          className="shrink-0 rounded-full bg-bg-elevated px-2.5 py-1 text-footnote font-semibold text-indigo-text ring-1 ring-inset ring-indigo/35 tabular"
          aria-label={`Waiting for ${formatElapsed(elapsed)}`}
        >
          {formatElapsed(elapsed)} waiting
        </span>
      </div>
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-0.5 overflow-hidden bg-tint-indigo">
        <div className="polling-bar h-full w-1/3 bg-indigo" />
      </div>
    </div>
  );
}
