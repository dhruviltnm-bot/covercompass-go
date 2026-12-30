import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import type { FactFinderQuestion, FactFinderTemplate, QuestionScoring, ScoreBand } from "@/api/types";
import { AppShell } from "@/components/layout/AppShell";
import { PageTitle } from "@/components/layout/PageTitle";
import { Spinner } from "@/components/Spinner";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { Switch } from "@/components/Choice";
import { useToast } from "@/components/toastContext";
import { controlClasses } from "@/components/fieldStyles";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";
import { bandMin, maxPoints } from "@/lib/templateScoring";
import { useTemplates, useUpdateTemplateScoring } from "@/features/fact-finder-autofill/useFactFinders";

const INPUT = cn(controlClasses(false), "h-9 text-sm");
const NUMBER = cn(INPUT, "font-mono");
const SMALL_LABEL = "mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500";
const RANGE_TYPES = new Set(["number", "currency", "date"]);

const TONES: { value: ScoreBand["tone"]; label: string }[] = [
  { value: "low", label: "Green" },
  { value: "medium", label: "Amber" },
  { value: "high", label: "Red" },
];

function blankScoring(question: FactFinderQuestion): QuestionScoring {
  if (question.type === "yes_no")
    return { expected: "No", options: [{ answer: "yes", points: 10 }, { answer: "no", points: 0 }], ranges: [], other_points: 10, unanswered_points: 10 };
  if (RANGE_TYPES.has(question.type))
    return { expected: "", options: [], ranges: [{ min: null, max: null, points: 0 }], other_points: 10, unanswered_points: 10 };
  return { expected: "", options: [{ answer: "", points: 0 }], ranges: [], other_points: 10, unanswered_points: 10 };
}

/** A points box: whole numbers, 0 or more. */
function PointsInput({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  return (
    <input
      type="number"
      min={0}
      step={1}
      aria-label={label}
      value={Number.isFinite(value) ? value : 0}
      onChange={(e) => onChange(Math.max(0, Math.round(Number(e.target.value) || 0)))}
      className={cn(NUMBER, "w-20")}
    />
  );
}

/** A range bound: blank means open-ended. */
function BoundInput({ value, onChange, label, placeholder }: { value: number | null; onChange: (n: number | null) => void; label: string; placeholder: string }) {
  return (
    <input
      type="number"
      aria-label={label}
      placeholder={placeholder}
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
      className={cn(NUMBER, "w-full min-w-0")}
    />
  );
}

/**
 * `/settings/templates/:templateId/scoring` (2026-11-12): for each question in one of the brokerage's
 * fact finder templates, the answer the broker expects and the penalty points each answer scores,
 * plus the bands the total falls into. Risk Scoring scores a client's fact finder with these.
 * The starting values are made-up examples for the demo.
 */
export default function TemplateScoringPage() {
  const { templateId = "" } = useParams();
  const query = useTemplates();
  const template = query.data?.items.find((t) => t.id === templateId);

  return (
    <AppShell title="Scoring">
      <div className="flex flex-col gap-6">
        <Link to="/settings" className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900">
          <ArrowLeft className="size-4" aria-hidden /> Settings
        </Link>
        {query.isLoading && <Spinner label="Loading the template…" />}
        {query.isError && <Alert tone="danger">{getErrorMessage(query.error, "Could not load the template.")}</Alert>}
        {query.data && !template && <Alert tone="warning">This template no longer exists.</Alert>}
        {template && <ScoringEditor key={template.id} template={template} />}
      </div>
    </AppShell>
  );
}

function ScoringEditor({ template }: { template: FactFinderTemplate }) {
  const navigate = useNavigate();
  const showToast = useToast();
  const save = useUpdateTemplateScoring();
  const initial = useMemo(() => {
    const map: Record<string, QuestionScoring | null> = {};
    for (const q of template.sections.flatMap((s) => s.questions)) map[q.id] = q.scoring ?? null;
    return map;
  }, [template]);
  const [scoring, setScoring] = useState(initial);
  const [bands, setBands] = useState<ScoreBand[]>(template.score_bands ?? []);
  const [onlyScored, setOnlyScored] = useState(false);
  useEffect(() => setScoring(initial), [initial]);

  const questions = template.sections.flatMap((s) => s.questions);
  const scored = questions.filter((q) => scoring[q.id]).length;
  const maxTotal = questions.reduce((n, q) => n + (scoring[q.id] ? maxPoints(scoring[q.id] as QuestionScoring) : 0), 0);
  const dirty = JSON.stringify(scoring) !== JSON.stringify(initial) || JSON.stringify(bands) !== JSON.stringify(template.score_bands ?? []);

  const setQuestion = (id: string, next: QuestionScoring | null) => setScoring((current) => ({ ...current, [id]: next }));

  const submit = () =>
    save.mutate(
      { id: template.id, payload: { scoring, score_bands: bands } },
      { onSuccess: () => showToast(`Scoring saved for ${template.name}`) },
    );

  return (
    <>
      <PageTitle
        title={`Scoring: ${template.name}`}
        description="For each question, the answer you expect and the penalty points each answer scores (0 is best). A question left blank on the client's fact finder scores its “not answered” points until it's answered."
        actions={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => navigate("/settings")}>
              Back
            </Button>
            <Button disabled={!dirty} loading={save.isPending} onClick={submit}>
              Save scoring
            </Button>
          </div>
        }
      />

      <Alert tone="info">
        These points are examples for the demo. Send us your own expected answers and points, or change them here.
      </Alert>
      {save.isError && <Alert tone="danger">{getErrorMessage(save.error, "Could not save the scoring.")}</Alert>}

      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-[0_1px_2px_0_rgba(15,23,42,0.04)]">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Score bands</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Where a total score lands. {scored} of {questions.length} questions are scored; the most a client can score is{" "}
              <span className="font-mono font-semibold text-slate-700">{maxTotal}</span>.
            </p>
          </div>
          <Button
            size="sm"
            variant="secondary"
            leadingIcon={<Plus aria-hidden />}
            onClick={() =>
              setBands((current) => {
                const last = current[current.length - 1];
                const before = current[current.length - 2];
                const top = (before?.max ?? 0) + 50;
                return [
                  ...current.slice(0, -1),
                  ...(last ? [{ ...last, max: top }] : []),
                  { key: `band-${Date.now()}`, label: "New band", max: null, tone: "high", action: "" },
                ];
              })
            }
          >
            Add band
          </Button>
        </div>
        <ul className="flex flex-col gap-3">
          {bands.map((band, i) => {
            const last = i === bands.length - 1;
            const patch = (next: Partial<ScoreBand>) => setBands((current) => current.map((b, j) => (j === i ? { ...b, ...next } : b)));
            return (
              <li key={band.key} className="grid gap-3 rounded-lg border border-slate-200 p-3 md:grid-cols-[minmax(0,12rem)_10rem_8rem_minmax(0,1fr)_auto] md:items-end">
                <label>
                  <span className={SMALL_LABEL}>Band</span>
                  <input value={band.label} onChange={(e) => patch({ label: e.target.value })} className={INPUT} />
                </label>
                <div>
                  <span className={SMALL_LABEL}>Points</span>
                  {last ? (
                    <p className="flex h-9 items-center font-mono text-sm text-slate-700">{bandMin(bands, i)} or more</p>
                  ) : (
                    <span className="flex items-center gap-1.5 font-mono text-sm text-slate-700">
                      {bandMin(bands, i)} to
                      <input
                        type="number"
                        min={0}
                        aria-label={`${band.label}: highest score`}
                        value={band.max ?? ""}
                        onChange={(e) => patch({ max: e.target.value === "" ? 0 : Math.max(0, Math.round(Number(e.target.value))) })}
                        className={cn(NUMBER, "w-20")}
                      />
                    </span>
                  )}
                </div>
                <label>
                  <span className={SMALL_LABEL}>Colour</span>
                  <select value={band.tone} onChange={(e) => patch({ tone: e.target.value as ScoreBand["tone"] })} className={INPUT}>
                    {TONES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className={SMALL_LABEL}>What to do</span>
                  <input value={band.action} onChange={(e) => patch({ action: e.target.value })} className={INPUT} placeholder="e.g. Approach specialist markets" />
                </label>
                <button
                  type="button"
                  disabled={bands.length === 1}
                  aria-label={`Remove ${band.label}`}
                  onClick={() =>
                    setBands((current) => {
                      const next = current.filter((_, j) => j !== i);
                      if (next.length) next[next.length - 1] = { ...next[next.length - 1], max: null };
                      return next;
                    })
                  }
                  className="flex h-9 items-center justify-center rounded-lg px-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-bold text-slate-900">Questions</h2>
        <Switch label="Only show scored questions" checked={onlyScored} onCheckedChange={setOnlyScored} />
      </div>

      {template.sections.map((section) => {
        const list = section.questions.filter((q) => !onlyScored || scoring[q.id]);
        if (!list.length) return null;
        return (
          <section key={section.key} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_0_rgba(15,23,42,0.04)]">
            <h3 className="border-b border-slate-200 px-6 py-3.5 text-sm font-bold text-slate-900">{section.label}</h3>
            <ul className="divide-y divide-slate-100">
              {list.map((q) => (
                <QuestionScoringRow key={q.id} question={q} scoring={scoring[q.id] ?? null} onChange={(next) => setQuestion(q.id, next)} />
              ))}
            </ul>
          </section>
        );
      })}

      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={() => navigate("/settings")}>
          Back
        </Button>
        <Button disabled={!dirty} loading={save.isPending} onClick={submit}>
          Save scoring
        </Button>
      </div>
    </>
  );
}

function QuestionScoringRow({
  question,
  scoring,
  onChange,
}: {
  question: FactFinderQuestion;
  scoring: QuestionScoring | null;
  onChange: (next: QuestionScoring | null) => void;
}) {
  const patch = (next: Partial<QuestionScoring>) => scoring && onChange({ ...scoring, ...next });
  const ranges = RANGE_TYPES.has(question.type);
  const unit = question.type === "date" ? "years trading" : question.type === "currency" ? "£" : "";

  return (
    <li className={cn("px-6 py-4", !scoring && "bg-slate-50/40")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={cn("text-sm font-medium", scoring ? "text-slate-900" : "text-slate-500")}>{question.label}</p>
          <span className="mt-1 inline-block rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
            {question.type.replace("_", " ")}
          </span>
          {scoring && <span className="ml-2 font-mono text-[11px] text-slate-400">up to {maxPoints(scoring)} pts</span>}
        </div>
        <Switch label="Scored" checked={Boolean(scoring)} onCheckedChange={(on) => onChange(on ? blankScoring(question) : null)} />
      </div>

      {scoring && (
        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
          <label>
            <span className={SMALL_LABEL}>Expected answer</span>
            <input value={scoring.expected} onChange={(e) => patch({ expected: e.target.value })} className={INPUT} placeholder="What you're looking for" />
          </label>

          <div className="flex flex-col gap-2">
            <span className={SMALL_LABEL}>Points for each answer</span>
            {question.type === "yes_no" ? (
              <div className="flex flex-wrap gap-4">
                {(["yes", "no"] as const).map((answer) => {
                  const option = scoring.options.find((o) => o.answer === answer) ?? { answer, points: 0 };
                  return (
                    <label key={answer} className="flex items-center gap-2 text-sm text-slate-700">
                      {answer === "yes" ? "Yes" : "No"}
                      <PointsInput
                        label={`Points for ${answer}`}
                        value={option.points}
                        onChange={(points) => {
                          const options = (["yes", "no"] as const).map(
                            (a) => (a === answer ? { answer, points } : (scoring.options.find((o) => o.answer === a) ?? { answer: a, points: 0 })),
                          );
                          // A yes/no answer is always one or the other: "anything else" is never the worst.
                          patch({ options, other_points: Math.max(...options.map((o) => o.points)) });
                        }}
                      />
                    </label>
                  );
                })}
              </div>
            ) : ranges ? (
              <>
                {scoring.ranges.map((range, i) => {
                  const set = (next: Partial<typeof range>) => patch({ ranges: scoring.ranges.map((r, j) => (j === i ? { ...r, ...next } : r)) });
                  return (
                    <div key={i} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto] items-center gap-2 text-xs text-slate-500">
                      <BoundInput label="From" placeholder={`From ${unit}`.trim()} value={range.min} onChange={(min) => set({ min })} />
                      <BoundInput label="Under" placeholder={`Under ${unit}`.trim()} value={range.max} onChange={(max) => set({ max })} />
                      <PointsInput label="Points" value={range.points} onChange={(points) => set({ points })} />
                      <button
                        type="button"
                        aria-label="Remove range"
                        onClick={() => patch({ ranges: scoring.ranges.filter((_, j) => j !== i) })}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    </div>
                  );
                })}
                <p className="text-[11px] text-slate-400">
                  From is included, Under is not. Leave either blank for no limit{question.type === "date" ? "; dates are scored by years since" : ""}.
                </p>
                <button
                  type="button"
                  onClick={() => patch({ ranges: [...scoring.ranges, { min: null, max: null, points: 0 }] })}
                  className="inline-flex w-fit items-center gap-1 text-xs font-medium text-accent-text hover:underline"
                >
                  <Plus className="size-3.5" aria-hidden /> Add range
                </button>
              </>
            ) : (
              <>
                {scoring.options.map((option, i) => {
                  const set = (next: Partial<typeof option>) => patch({ options: scoring.options.map((o, j) => (j === i ? { ...o, ...next } : o)) });
                  return (
                    <div key={i} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2">
                      <input
                        aria-label="Answer mentions"
                        value={option.answer}
                        onChange={(e) => set({ answer: e.target.value })}
                        placeholder="Answer mentions…"
                        className={INPUT}
                      />
                      <PointsInput label="Points" value={option.points} onChange={(points) => set({ points })} />
                      <button
                        type="button"
                        aria-label="Remove"
                        onClick={() => patch({ options: scoring.options.filter((_, j) => j !== i) })}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    </div>
                  );
                })}
                <p className="text-[11px] text-slate-400">The first match from the top wins.</p>
                <button
                  type="button"
                  onClick={() => patch({ options: [...scoring.options, { answer: "", points: 0 }] })}
                  className="inline-flex w-fit items-center gap-1 text-xs font-medium text-accent-text hover:underline"
                >
                  <Plus className="size-3.5" aria-hidden /> Add answer
                </button>
              </>
            )}

            <div className="mt-1 flex flex-wrap gap-4 border-t border-slate-100 pt-3">
              {question.type !== "yes_no" && (
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  Anything else
                  <PointsInput label="Points for any other answer" value={scoring.other_points} onChange={(other_points) => patch({ other_points })} />
                </label>
              )}
              <label className="flex items-center gap-2 text-sm text-slate-700">
                Not answered
                <PointsInput
                  label="Points when not answered"
                  value={scoring.unanswered_points}
                  onChange={(unanswered_points) => patch({ unanswered_points })}
                />
              </label>
            </div>
          </div>
        </div>
      )}
    </li>
  );
}
