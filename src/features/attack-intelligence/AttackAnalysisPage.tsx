import { useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Check, Copy, MessageSquareQuote, Pencil, Printer, Radar, Trash2, X } from "lucide-react";
import type { AttackAnalysis, AttackPoint } from "@/api/types";
import { AppShell } from "@/components/layout/AppShell";
import { PageTitle } from "@/components/layout/PageTitle";
import { Button } from "@/components/Button";
import { Spinner } from "@/components/Spinner";
import { Alert } from "@/components/Alert";
import { Modal, ModalActions } from "@/components/Modal";
import { TextArea } from "@/components/TextArea";
import { useToast } from "@/components/toastContext";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/utils";
import { PANEL, PILL, scoreTone } from "@/features/insurer-matching/insurerMatchingModel";
import { useAttackAnalysis, useDeleteAttackAnalysis, useUpdateTalkingPoint } from "@/features/attack-intelligence/useAttackAnalyses";
import { ATTACK_PATH, SEVERITY_META, SEVERITY_ORDER, opportunityLabel, opportunityTone } from "@/features/attack-intelligence/attackModel";

/** `/attack-intelligence/:analysisId` (2026-11-13): the attack analysis report. */
export default function AttackAnalysisPage() {
  const { analysisId } = useParams();
  const query = useAttackAnalysis(analysisId);
  const remove = useDeleteAttackAnalysis();
  const navigate = useNavigate();
  const showToast = useToast();
  const [deleting, setDeleting] = useState(false);
  const analysis = query.data;

  return (
    <AppShell title="Attack analysis">
      <div className="flex flex-col gap-6">
        <Link
          to={ATTACK_PATH}
          className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 print:hidden"
        >
          <ArrowLeft className="size-4" aria-hidden /> Attack Intelligence
        </Link>
        {query.isLoading && <Spinner label="Loading the analysis…" />}
        {query.isError && <Alert tone="danger">{getErrorMessage(query.error, "Could not load the analysis.")}</Alert>}
        {analysis && (
          <>
            <PageTitle
              title={`${analysis.client_name}: attack analysis`}
              description={
                <>
                  {analysis.document_name}
                  {analysis.incumbent_insurer && <> · incumbent {analysis.incumbent_insurer}</>} · {formatDateTime(analysis.created_at)} by{" "}
                  {analysis.created_by}
                </>
              }
              actions={
                <span className="flex gap-2 print:hidden">
                  {analysis.status === "complete" && (
                    <Button variant="secondary" leadingIcon={<Printer aria-hidden />} onClick={() => window.print()}>
                      Print
                    </Button>
                  )}
                  <Button variant="destructive-plain" leadingIcon={<Trash2 aria-hidden />} onClick={() => setDeleting(true)}>
                    Delete
                  </Button>
                </span>
              }
            />
            {analysis.status === "reading" ? <Reading /> : <Report analysis={analysis} />}
          </>
        )}
      </div>

      <Modal open={deleting} onClose={() => setDeleting(false)} title="Delete this analysis?">
        <div className="flex flex-col gap-4">
          <p className="text-sm text-slate-600">The analysis for {analysis?.client_name} and any talking points you edited will be removed.</p>
          {remove.isError && <Alert tone="danger">{getErrorMessage(remove.error, "Could not delete the analysis.")}</Alert>}
          <ModalActions>
            <Button variant="secondary" onClick={() => setDeleting(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              loading={remove.isPending}
              onClick={() =>
                analysis &&
                remove.mutate(analysis.id, {
                  onSuccess: () => {
                    showToast("Analysis deleted");
                    navigate(ATTACK_PATH);
                  },
                })
              }
            >
              Delete analysis
            </Button>
          </ModalActions>
        </div>
      </Modal>
    </AppShell>
  );
}

function Reading() {
  return (
    <section className={cn(PANEL, "flex items-start gap-4 border-violet-200 bg-violet-50/40 p-6")}>
      <Spinner className="border-violet-200 border-t-violet-600" />
      <div>
        <h2 className="text-sm font-bold text-slate-900">Reading the policy…</h2>
        <p className="mt-1 text-xs leading-5 text-slate-600">
          Looking for gaps, low limits, high excesses and harsh conditions, comparing them with the market, and choosing the
          insurers whose appetite fits better. This takes a few seconds.
        </p>
      </div>
    </section>
  );
}

function Section({ title, description, children, className }: { title: string; description?: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn(PANEL, "overflow-hidden break-inside-avoid", className)}>
      <div className="border-b border-slate-200 px-6 py-4">
        <h2 className="text-sm font-bold text-slate-900">{title}</h2>
        {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
      </div>
      {children}
    </section>
  );
}

function Report({ analysis }: { analysis: AttackAnalysis }) {
  const showToast = useToast();
  const points = [...analysis.attack_points].sort((a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity));
  const serious = points.filter((p) => p.severity === "critical" || p.severity === "high").length;
  const score = analysis.opportunity_score ?? 0;

  const copySummary = async () => {
    try {
      await navigator.clipboard.writeText(analysis.client_summary ?? "");
      showToast("Client summary copied");
    } catch {
      showToast("Could not copy: select the text instead");
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="flex flex-col justify-between rounded-xl bg-slate-900 p-5 text-white shadow-[0_1px_2px_0_rgba(15,23,42,0.04)]">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">Opportunity score</span>
          <div className="mt-3">
            <span className={cn("text-3xl font-bold tabular-nums", opportunityTone(score))}>{score}%</span>
            <div className="mt-0.5 text-xs text-slate-300">{opportunityLabel(score)}</div>
          </div>
        </div>
        <Figure label="Weak points found" value={points.length} caption="Each with the wording as evidence" />
        <Figure label="Serious gaps" value={serious} caption="Critical or high severity" />
        <Figure label="Insurers to approach" value={analysis.recommended_carriers.length} caption="From the appetite guides" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Key weaknesses" description="What the current cover gets wrong">
          <ul className="flex flex-col gap-2 p-6">
            {analysis.key_weaknesses.map((w) => (
              <li key={w} className="flex gap-2 text-sm text-slate-700">
                <X className="mt-0.5 size-4 shrink-0 text-rose-600" aria-hidden />
                {w}
              </li>
            ))}
          </ul>
        </Section>
        <Section title="Your advantages" description="What you bring to the conversation">
          <ul className="flex flex-col gap-2 p-6">
            {analysis.competitive_advantages.map((a) => (
              <li key={a} className="flex gap-2 text-sm text-slate-700">
                <Check className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden />
                {a}
              </li>
            ))}
          </ul>
        </Section>
      </div>

      <Section title={`Weak points (${points.length})`} description="Most serious first. Edit any talking point to put it in your own words.">
        <ol className="divide-y divide-slate-100">
          {points.map((point, i) => (
            <AttackPointRow key={point.id} analysisId={analysis.id} point={point} number={i + 1} />
          ))}
        </ol>
      </Section>

      <Section title="Against the market" description="How the current terms compare with the market average (demo figures)">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500">
                <th className="px-6 py-3">Measure</th>
                <th className="px-4 py-3">Current policy</th>
                <th className="px-4 py-3">Market average</th>
                <th className="px-4 py-3">Gap</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {analysis.market_benchmarks.map((b) => (
                <tr key={b.metric}>
                  <td className="px-6 py-3 font-medium text-slate-900">{b.metric}</td>
                  <td className="px-4 py-3 text-slate-700">{b.current_value}</td>
                  <td className="px-4 py-3 text-slate-700">{b.market_average}</td>
                  <td className="px-4 py-3 text-rose-700">{b.gap}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="For the client" description="Plain English, ready to send">
          <div className="flex flex-col gap-4 p-6">
            <p className="text-sm leading-6 text-slate-700">{analysis.client_summary}</p>
            <Button size="sm" variant="secondary" className="w-fit print:hidden" leadingIcon={<Copy aria-hidden />} onClick={() => void copySummary()}>
              Copy summary
            </Button>
          </div>
        </Section>
        <Section title="Recommended approach" description="How to run the conversation">
          <p className="p-6 text-sm leading-6 text-slate-700">{analysis.attack_strategy}</p>
        </Section>
      </div>

      <Section title="Insurers to approach" description="The best appetite fits for this client, from the appetite guides (the incumbent is left out)">
        {analysis.recommended_carriers.length === 0 ? (
          <p className="px-6 py-8 text-center text-xs text-slate-500">No appetite guide fits this client. Add guides under Insurer Matching.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {analysis.recommended_carriers.map((c) => (
              <li key={c.name} className="flex flex-wrap items-center gap-4 px-6 py-4">
                <span className={cn("w-14 font-mono text-lg font-bold", scoreTone(c.match_score).text)}>{c.match_score}%</span>
                <span className="min-w-[10rem] flex-1">
                  <span className="block text-sm font-semibold text-slate-900">{c.name}</span>
                  <span className="text-xs text-slate-500">{c.reasons.join(" · ") || "Appetite fit"}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
        {analysis.client_id && (
          <Link
            to={`/insurer-matching?client=${analysis.client_id}`}
            className="flex items-center gap-1.5 border-t border-slate-100 px-6 py-3 text-xs font-medium text-accent-text hover:bg-slate-50 print:hidden"
          >
            <Radar className="size-3.5" aria-hidden /> Full match in Insurer Matching
          </Link>
        )}
      </Section>
    </div>
  );
}

function Figure({ label, value, caption }: { label: string; value: number; caption: string }) {
  return (
    <div className={cn(PANEL, "flex flex-col justify-between p-5")}>
      <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</span>
      <div className="mt-3">
        <span className="text-2xl font-bold text-slate-900">{value}</span>
        <div className="mt-0.5 text-xs text-slate-400">{caption}</div>
      </div>
    </div>
  );
}

function AttackPointRow({ analysisId, point, number }: { analysisId: string; point: AttackPoint; number: number }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(point.broker_talking_point);
  const update = useUpdateTalkingPoint();
  const showToast = useToast();
  const severity = SEVERITY_META[point.severity];

  const save = () =>
    update.mutate(
      { id: analysisId, pointId: point.id, text: draft },
      {
        onSuccess: () => {
          setEditing(false);
          showToast("Talking point saved");
        },
      },
    );

  return (
    <li className={cn("flex gap-4 border-l-4 px-6 py-5 break-inside-avoid", severity.edge)}>
      <span className="w-5 shrink-0 font-mono text-xs text-slate-400">{number}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-semibold text-slate-900">{point.issue}</h3>
          <span className={cn(PILL, severity.className)}>{severity.label}</span>
          <span className={cn(PILL, "border-slate-200 text-slate-600")}>{point.section}</span>
        </div>
        <p className="text-sm leading-6 text-slate-600">{point.impact}</p>
        <p className="rounded-lg border border-amber-200 bg-amber-50/60 px-3 py-2 text-xs italic leading-5 text-amber-900">
          <span className="font-semibold not-italic">Evidence: </span>
          {point.evidence}
        </p>
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-900">
              <MessageSquareQuote className="size-3.5" aria-hidden /> Talking point
            </span>
            {!editing && (
              <button
                type="button"
                onClick={() => {
                  setDraft(point.broker_talking_point);
                  setEditing(true);
                }}
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100 print:hidden"
              >
                <Pencil className="size-3" aria-hidden /> Edit
              </button>
            )}
          </div>
          {editing ? (
            <div className="mt-2 flex flex-col gap-2">
              <TextArea label="Talking point" hideLabel rows={3} value={draft} onChange={(e) => setDraft(e.target.value)} />
              {update.isError && <Alert tone="danger">{getErrorMessage(update.error, "Could not save the talking point.")}</Alert>}
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="secondary" onClick={() => setEditing(false)}>
                  Cancel
                </Button>
                <Button size="sm" loading={update.isPending} disabled={!draft.trim()} onClick={save}>
                  Save
                </Button>
              </div>
            </div>
          ) : (
            <p className="mt-1 text-sm leading-6 text-emerald-950">{point.broker_talking_point}</p>
          )}
        </div>
      </div>
    </li>
  );
}
