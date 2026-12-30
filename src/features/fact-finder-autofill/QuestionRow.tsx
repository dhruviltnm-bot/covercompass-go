import { useEffect, useState } from "react";
import { Check, FileText, UserRound } from "lucide-react";
import type { FactFinderAnswer, FactFinderQuestion } from "@/api/types";
import { cn } from "@/lib/cn";
import { answerState, displayValue } from "@/features/fact-finder-autofill/factFinderModel";

const STATE_PILL = {
  filled: "border-emerald-200 bg-emerald-50 text-emerald-700",
  check: "border-amber-200 bg-amber-50 text-amber-800",
  missing: "border-rose-200 bg-rose-50 text-rose-700",
} as const;

const INPUT =
  "w-full rounded-lg border bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 disabled:bg-slate-50 disabled:text-slate-500";

/**
 * One fact finder question (2026-11-11): the template's wording, the answer (editable in place), and
 * where it came from, so the broker can check each value against the schedule before finalising.
 */
export function QuestionRow({
  question,
  answer,
  disabled,
  saving,
  onSave,
  onConfirm,
}: {
  question: FactFinderQuestion;
  answer: FactFinderAnswer | undefined;
  disabled: boolean;
  saving: boolean;
  onSave: (value: string | null) => void;
  onConfirm: () => void;
}) {
  const stored = answer?.value ?? "";
  const [draft, setDraft] = useState(stored);
  useEffect(() => setDraft(stored), [stored]);
  const state = answerState(answer);
  const dirty = draft.trim() !== stored;
  const label = state === "filled" ? (answer?.confirmed || answer?.source === "broker" ? "Checked" : "Filled") : state === "check" ? "To check" : "Missing";

  const save = () => {
    if (dirty) onSave(draft.trim() || null);
  };

  return (
    <li
      id={`ff-question-${question.id}`}
      className={cn("grid gap-3 px-5 py-4 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,24rem)] lg:gap-6", state === "missing" && "bg-rose-50/30")}
    >
      <div className="min-w-0">
        <div className="flex items-start gap-2">
          <p className="text-sm font-medium text-slate-900">
            {question.label}
            {question.required && <span className="ml-0.5 text-rose-600" aria-label="required">*</span>}
          </p>
          <span className={cn("ml-auto shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium lg:hidden", STATE_PILL[state])}>{label}</span>
        </div>
        <div className="mt-1.5 text-xs text-slate-500">
          {answer?.source === "ai" && answer.evidence ? (
            <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
              <FileText className="size-3.5 text-slate-400" aria-hidden />
              <span className="font-medium text-slate-600">{answer.evidence.document_name}</span>
              <span>· {answer.evidence.location}</span>
              {answer.confidence !== null && (
                <span className={cn((answer.confidence ?? 0) < 0.75 && !answer.confirmed && "font-medium text-amber-700")}>
                  · {Math.round((answer.confidence ?? 0) * 100)}% sure
                </span>
              )}
              <span className="block w-full truncate pl-5 font-mono text-[11px] text-slate-400" title={answer.evidence.quote}>
                “{answer.evidence.quote}”
              </span>
            </span>
          ) : answer?.source === "broker" ? (
            <span className="flex items-center gap-1.5">
              <UserRound className="size-3.5 text-slate-400" aria-hidden /> Entered by you
            </span>
          ) : (
            <span className="text-rose-700">Not in the documents. Ask the client, or fill it in.</span>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div className="hidden justify-end lg:flex">
          <span className={cn("rounded-full border px-2 py-0.5 text-[11px] font-medium", STATE_PILL[state])}>{label}</span>
        </div>
        {question.type === "yes_no" ? (
          <div role="group" aria-label={question.label} className="flex gap-2">
            {(["yes", "no"] as const).map((option) => (
              <button
                key={option}
                type="button"
                disabled={disabled || saving}
                aria-pressed={stored === option}
                onClick={() => onSave(stored === option ? null : option)}
                className={cn(
                  "h-9 flex-1 rounded-lg border text-sm font-medium transition-colors disabled:opacity-60",
                  stored === option ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
                )}
              >
                {option === "yes" ? "Yes" : "No"}
              </button>
            ))}
          </div>
        ) : question.type === "long_text" ? (
          <textarea
            aria-label={question.label}
            rows={2}
            value={draft}
            disabled={disabled}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Add an answer…"
            className={cn(INPUT, "py-2", state === "missing" ? "border-rose-300 focus:ring-rose-100" : "border-slate-300 focus:border-sky-500 focus:ring-sky-100")}
          />
        ) : (
          <div className="relative">
            {question.type === "currency" && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm text-slate-400">£</span>}
            <input
              aria-label={question.label}
              type={question.type === "date" ? "date" : "text"}
              inputMode={question.type === "number" || question.type === "currency" ? "numeric" : undefined}
              value={draft}
              disabled={disabled}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  save();
                }
              }}
              placeholder="Add an answer…"
              className={cn(
                INPUT,
                "h-9",
                (question.type === "currency" || question.type === "number") && "font-mono",
                question.type === "currency" && "pl-7",
                state === "missing" ? "border-rose-300 focus:ring-rose-100" : "border-slate-300 focus:border-sky-500 focus:ring-sky-100",
              )}
            />
          </div>
        )}
        {!disabled && (dirty || state === "check") && (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {dirty ? (
              <>
                <button type="button" onClick={() => setDraft(stored)} className="rounded-lg px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100">
                  Undo
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={save}
                  className="rounded-lg bg-accent-fill px-3 py-1 text-xs font-semibold text-white hover:bg-accent-fill-hover disabled:opacity-60"
                >
                  {saving ? "Saving…" : "Save"}
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={onConfirm}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-3 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-50 disabled:opacity-60"
              >
                <Check className="size-3.5" aria-hidden /> {stored && displayValue(question, stored).length <= 24 ? `Confirm ${displayValue(question, stored)}` : "Confirm"}
              </button>
            )}
          </div>
        )}
      </div>
    </li>
  );
}
