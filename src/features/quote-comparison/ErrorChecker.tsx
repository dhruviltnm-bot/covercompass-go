import { useState } from "react";
import { ChevronDown, ChevronUp, History, ShieldCheck, ShieldX } from "lucide-react";
import type { Placement } from "@/api/types";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/utils";
import { ERROR_PROMPTS } from "@/lib/errorChecker";
import { errorCheck } from "@/features/quote-comparison/placementModel";

/** The Error Checker's verdict: a green light when every quote matches, red or amber where not. */
export function ErrorCheckerVerdict({ placement, compact = false }: { placement: Placement; compact?: boolean }) {
  const result = errorCheck(placement);
  const Icon = result.allMatch ? ShieldCheck : ShieldX;
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-xl border px-5 py-4",
        result.allMatch
          ? "border-emerald-200 bg-emerald-50 text-emerald-900"
          : result.failed
            ? "border-rose-200 bg-rose-50 text-rose-900"
            : "border-amber-200 bg-amber-50 text-amber-900",
      )}
    >
      <Icon className={cn("mt-0.5 size-6 shrink-0", result.allMatch ? "text-emerald-600" : result.failed ? "text-rose-600" : "text-amber-600")} aria-hidden />
      <div className="min-w-0">
        <p className="text-sm font-semibold">
          Error Checker: {result.allMatch ? "all quotes match" : "the quotes don't all match"}
        </p>
        <p className="mt-0.5 text-xs">
          {result.allMatch
            ? "Sums insured, perils, sections, vehicles, drivers, working dogs, limits and conditions are the same on every quote."
            : `${result.failed} check${result.failed === 1 ? "" : "s"} failed${result.toCheck ? `, ${result.toCheck} to check` : ""}. Resolve these before presenting terms to the client.`}
        </p>
        {!compact && !result.allMatch && (
          <p className="mt-1 text-xs font-medium">
            {result.checks
              .filter((c) => c.status === "fail" || c.status === "check")
              .map((c) => c.area)
              .join(" · ")}
          </p>
        )}
      </div>
    </div>
  );
}

/** The broker prompts to confirm before Stage 1 can be marked as checked. */
export function ErrorCheckerPrompts({
  placement,
  disabled,
  savingPrompt,
  onTogglePrompt,
}: {
  placement: Placement;
  disabled: boolean;
  savingPrompt: string | null;
  onTogglePrompt: (promptId: string, confirmed: boolean) => void;
}) {
  const confirmed = ERROR_PROMPTS.filter((p) => placement.prompts_confirmed[p.id]).length;
  return (
    <div>
      <fieldset className="rounded-lg border border-sky-200 bg-sky-50/60 p-4">
        <legend className="px-1 text-xs font-semibold text-sky-900">
          Before you mark this checked ({confirmed} of {ERROR_PROMPTS.length} confirmed)
        </legend>
        <ul className="flex flex-col gap-2">
          {ERROR_PROMPTS.map((prompt) => {
            const record = placement.prompts_confirmed[prompt.id];
            return (
              <li key={prompt.id}>
                <label className={cn("flex items-start gap-3 text-sm", disabled ? "cursor-default" : "cursor-pointer")}>
                  <input
                    type="checkbox"
                    checked={Boolean(record)}
                    disabled={disabled || savingPrompt === prompt.id}
                    onChange={(e) => onTogglePrompt(prompt.id, e.target.checked)}
                    className="mt-0.5 size-4 rounded border-slate-300 accent-[#0284c7]"
                  />
                  <span className="min-w-0">
                    <span className="text-slate-900">{prompt.text}</span>
                    {record && (
                      <span className="block text-xs text-slate-500">
                        Confirmed by {record.by}, {formatDateTime(record.at)}
                      </span>
                    )}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>
    </div>
  );
}

/** Who did what and when on this comparison (Consumer Duty audit trail). */
export function AuditRecord({ placement }: { placement: Placement }) {
  const [open, setOpen] = useState(false);
  const entries = [...placement.audit].reverse();
  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_0_rgba(15,23,42,0.04)]">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left md:px-6"
      >
        <span className="flex items-center gap-2.5">
          <History className="size-[18px] text-slate-400" aria-hidden />
          <span>
            <span className="block text-sm font-bold text-slate-900">Audit record</span>
            <span className="block text-xs text-slate-500">
              {placement.audit.length} entries · kept for the Consumer Duty audit trail and included in the report
            </span>
          </span>
        </span>
        {open ? <ChevronUp className="size-4 text-slate-500" aria-hidden /> : <ChevronDown className="size-4 text-slate-500" aria-hidden />}
      </button>
      {open && (
        <ol className="divide-y divide-slate-100 border-t border-slate-200">
          {entries.map((entry, index) => (
            <li key={`${entry.at}-${index}`} className="grid gap-1 px-5 py-3 text-xs md:grid-cols-[11rem_8rem_minmax(0,1fr)] md:px-6">
              <span className="font-mono text-slate-500">{formatDateTime(entry.at)}</span>
              <span className="font-medium text-slate-700">{entry.by}</span>
              <span className="text-slate-900">
                <span className="font-semibold">{entry.action}</span>
                {entry.detail && <span className="text-slate-600">: {entry.detail}</span>}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
