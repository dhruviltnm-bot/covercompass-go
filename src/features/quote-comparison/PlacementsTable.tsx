import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import type { Placement } from "@/api/types";
import { cn } from "@/lib/cn";
import { useToast } from "@/components/toastContext";
import { useSignOffPlacement } from "@/features/quote-comparison/usePlacements";
import {
  QUOTE_COMPARISON_PATH,
  stageLabel,
  toneDot,
  toneStatusText,
} from "@/features/quote-comparison/placementModel";

const TH = "px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500";

/**
 * "Active Placements & Submissions" (2026-11-10, the project owner's design). Review opens the
 * comparison; a complete placement not yet signed off gets Sign-off instead.
 */
export function PlacementsTable({
  placements,
  title = "Active Placements & Submissions",
  description = "Live market comparisons across Lloyd's syndicates and company markets",
  trailing,
  emptyMessage = "No comparisons yet. Start one with + Quote Comparison.",
}: {
  placements: Placement[];
  title?: string;
  description?: string;
  trailing?: ReactNode;
  emptyMessage?: string;
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_0_rgba(15,23,42,0.04)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900">{title}</h2>
          <p className="mt-0.5 text-xs text-slate-500">{description}</p>
        </div>
        {trailing}
      </div>
      {placements.length === 0 ? (
        <p className="px-6 py-10 text-center text-sm text-slate-500">{emptyMessage}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80">
                <th className={cn(TH, "px-6")}>Client / insured</th>
                <th className={TH}>Class of business</th>
                <th className={TH}>Competing insurers</th>
                <th className={TH}>Stage</th>
                <th className={TH}>Status</th>
                <th className={cn(TH, "px-6 text-right")}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {placements.map((placement) => (
                <PlacementRow key={placement.id} placement={placement} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function PlacementRow({ placement }: { placement: Placement }) {
  const navigate = useNavigate();
  const showToast = useToast();
  const signOff = useSignOffPlacement(placement.id);
  const open = () => navigate(`${QUOTE_COMPARISON_PATH}/${placement.id}`);
  const canSignOff = placement.stage === "complete" && !placement.signed_off_at;
  const isFlagged = placement.status_tone === "amber" && placement.stage !== "complete";

  return (
    <tr className="transition-colors hover:bg-slate-50/60">
      <td className="px-6 py-3.5">
        <button type="button" onClick={open} className="text-left">
          <span className="block font-semibold text-slate-900 hover:underline">{placement.client_name}</span>
          <span className="block font-mono text-[11px] text-slate-400">{placement.reference}</span>
        </button>
      </td>
      <td className="px-4 py-3.5 text-slate-600">{placement.class_of_business}</td>
      <td className="px-4 py-3.5">
        <span className="flex items-center gap-1.5 font-medium text-slate-700">
          {placement.insurers.map((insurer, index) => (
            <span key={insurer.id} className="flex items-center gap-1.5">
              {index > 0 && <span className="text-[10px] text-slate-400">vs</span>}
              <span>{insurer.name}</span>
            </span>
          ))}
        </span>
      </td>
      <td className="px-4 py-3.5">
        <span
          className={cn(
            "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium",
            placement.stage === "complete"
              ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
              : "bg-slate-100 text-slate-700",
          )}
        >
          {stageLabel(placement.stage)}
        </span>
      </td>
      <td className="px-4 py-3.5">
        <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium", toneStatusText(placement.status_tone))}>
          <span className={cn("size-1.5 rounded-full", toneDot(placement.status_tone))} aria-hidden />
          {placement.status_label}
        </span>
      </td>
      <td className="px-6 py-3.5 text-right">
        {canSignOff ? (
          <button
            type="button"
            disabled={signOff.isPending}
            onClick={() =>
              signOff.mutate(undefined, { onSuccess: () => showToast(`${placement.client_name} signed off`) })
            }
            className="rounded-md bg-accent-fill px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-accent-fill-hover disabled:opacity-60"
          >
            {signOff.isPending ? "Signing off…" : "Sign-off"}
          </button>
        ) : (
          <button
            type="button"
            onClick={open}
            className={cn(
              "rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors",
              isFlagged
                ? "border-sky-200 bg-sky-50 text-accent-text hover:bg-sky-100"
                : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100",
            )}
          >
            {placement.signed_off_at ? "View" : "Review"}
          </button>
        )}
      </td>
    </tr>
  );
}
