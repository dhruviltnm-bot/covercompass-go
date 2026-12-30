import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, ChevronDown, Download, FileText, Lock, Mail, Sparkles } from "lucide-react";
import type { ComparisonStage, Placement } from "@/api/types";
import { AppShell } from "@/components/layout/AppShell";
import { Spinner } from "@/components/Spinner";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { Menu } from "@/components/Overlay";
import { useToast } from "@/components/toastContext";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";
import { formatDate, formatDateTime } from "@/lib/utils";
import { ComparisonGrid } from "@/features/quote-comparison/Findings";
import { AuditRecord, ErrorCheckerPrompts, ErrorCheckerVerdict } from "@/features/quote-comparison/ErrorChecker";
import { ERROR_CHECKS, ERROR_PROMPTS } from "@/lib/errorChecker";
import { downloadComparisonReport } from "@/features/quote-comparison/comparisonReportDocx";
import {
  QUOTE_COMPARISON_PATH,
  STAGES,
  countBy,
  differencesByInsurer,
} from "@/features/quote-comparison/placementModel";
import { useClients } from "@/features/clients/useClients";
import { newEmailLink } from "@/features/emails/emailModel";
import { usePlacement, useSetPromptConfirmed, useSetStageChecked, useSignOffPlacement } from "@/features/quote-comparison/usePlacements";

/**
 * `/quote-comparison/:placementId` (2026-11-11): one client's comparison. The insurers and the Error
 * Checker's verdict, then the three stages in order; then the audit record. Simplified 2026-11-23: each
 * stage is one side-by-side grid (`ComparisonGrid`, insurers as columns, the one that differs
 * highlighted), with the stage's prompts and "Mark as checked" at its foot. Each insurer card counts the
 * lines it differs on and, clicked, narrows every stage to those lines.
 */
export default function PlacementDetailPage() {
  const { placementId } = useParams();
  const query = usePlacement(placementId);
  const placement = query.data;

  return (
    <AppShell title={placement?.client_name ?? "Quote comparison"}>
      <div className="flex flex-col gap-6">
        <Link to={QUOTE_COMPARISON_PATH} className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900">
          <ArrowLeft className="size-4" aria-hidden /> Quote Comparison
        </Link>
        {query.isLoading && <Spinner label="Loading the comparison…" />}
        {query.isError && <Alert tone="danger">{getErrorMessage(query.error, "Could not load this comparison.")}</Alert>}
        {placement && <Workspace placement={placement} />}
      </div>
    </AppShell>
  );
}

function Workspace({ placement }: { placement: Placement }) {
  const showToast = useToast();
  const navigate = useNavigate();
  const clients = useClients();
  // Comparisons hold the client's name only, so the email finds the client record by name.
  const clientId = clients.data?.items.find((c) => c.client_name.toLowerCase() === placement.client_name.toLowerCase())?.id ?? null;
  const setChecked = useSetStageChecked(placement.id);
  const signOff = useSignOffPlacement(placement.id);
  const setPrompt = useSetPromptConfirmed(placement.id);
  const firstOpen = STAGES.find((s) => !placement.stages_checked.includes(s.key))?.key ?? "quotes";
  const [active, setActive] = useState<ComparisonStage>(firstOpen);
  const [focusInsurer, setFocusInsurer] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const reading = placement.stage === "reading";
  const signedOff = Boolean(placement.signed_off_at);
  const complete = placement.stage === "complete";

  const open = (stage: ComparisonStage) => {
    setActive(stage);
    window.setTimeout(() => document.getElementById("comparison-stage")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  const download = () => {
    setDownloading(true);
    downloadComparisonReport(placement)
      .catch((error: unknown) => showToast(getErrorMessage(error, "Could not create the report.")))
      .finally(() => setDownloading(false));
  };

  const markChecked = (stage: ComparisonStage) =>
    setChecked.mutate(
      { stage, checked: true },
      {
        onSuccess: (updated) => {
          const next = STAGES.find((s) => !updated.stages_checked.includes(s.key));
          if (next) open(next.key);
          showToast(next ? `Stage checked. On to ${next.label.toLowerCase()}.` : "All three stages checked");
        },
        onError: (error) => showToast(getErrorMessage(error, "Could not update the stage.")),
      },
    );

  const stage = STAGES.find((s) => s.key === active) ?? STAGES[0];
  const stageRows = placement.rows.filter((r) => r.stage === active);
  const byInsurer = differencesByInsurer(placement);
  const stageChecked = placement.stages_checked.includes(active);
  const promptsOutstanding = ERROR_PROMPTS.filter((p) => !placement.prompts_confirmed[p.id]).length;
  const blockedByPrompts = active === "quotes" && promptsOutstanding > 0;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[22px] font-semibold leading-7 tracking-[-0.01em] text-slate-900 md:text-[28px] md:leading-9">
            {placement.client_name}
          </h1>
          <p className="mt-1 text-[13px] text-slate-500">
            {placement.class_of_business} · <span className="font-mono">{placement.reference}</span> · renews {formatDate(placement.renewal_date)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!reading && (
            <Button
              variant="secondary"
              leadingIcon={<Mail aria-hidden />}
              onClick={() => navigate(newEmailLink({ clientId, placementId: placement.id, template: "quote_follow_up" }))}
            >
              Email client
            </Button>
          )}
          {!reading && (
            <Menu
              align="end"
              trigger={
                <Button variant="secondary" loading={downloading}>
                  {!downloading && <Download aria-hidden />} Download report <ChevronDown aria-hidden />
                </Button>
              }
              items={[
                { key: "word", label: "Word document", onSelect: download },
                { key: "pdf", label: "PDF", onSelect: () => navigate(`${QUOTE_COMPARISON_PATH}/${placement.id}/report?print=1`) },
              ]}
            />
          )}
        </div>
      </div>

      {reading ? (
        <ReadingPanel placement={placement} />
      ) : (
        <>
          {signedOff && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-900">
              <Lock className="size-4 text-emerald-600" aria-hidden />
              Signed off by {placement.signed_off_by} on {formatDateTime(placement.signed_off_at)}. Download the report to keep on file.
            </div>
          )}

          {/* The insurers being compared: each card says where that quote stands out, and filters to it. */}
          <ul className={cn("grid gap-3", placement.insurers.length > 2 ? "md:grid-cols-3" : "md:grid-cols-2")}>
            {placement.insurers.map((insurer) => {
              const diff = byInsurer[insurer.id] ?? { high: 0, medium: 0 };
              const selected = focusInsurer === insurer.id;
              const differs = diff.high + diff.medium > 0;
              return (
                <li key={insurer.id}>
                  <button
                    type="button"
                    aria-pressed={selected}
                    disabled={!differs}
                    onClick={() => setFocusInsurer(selected ? null : insurer.id)}
                    className={cn(
                      "flex h-full w-full flex-col gap-1.5 rounded-xl border bg-white p-4 text-left transition-colors",
                      selected ? "border-accent-fill ring-2 ring-sky-100" : "border-slate-200",
                      differs && !selected && "hover:border-slate-300 hover:bg-slate-50",
                    )}
                  >
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900">
                        {insurer.name}
                        {insurer.is_expiring && <span className="ml-2 text-[11px] font-medium text-slate-500">Expiring</span>}
                      </span>
                      <span className="font-mono text-sm font-semibold text-slate-900">{insurer.premium ?? "—"}</span>
                    </span>
                    <span className="text-xs">
                      {differs ? (
                        <>
                          <span className="text-slate-600">Differs on </span>
                          {diff.high > 0 && <span className="font-semibold text-rose-700">{diff.high} to resolve</span>}
                          {diff.high > 0 && diff.medium > 0 && <span className="text-slate-500"> · </span>}
                          {diff.medium > 0 && <span className="font-semibold text-amber-800">{diff.medium} to check</span>}
                          <span className="ml-1.5 font-medium text-accent-text">{selected ? "Show all insurers" : "Show these"}</span>
                        </>
                      ) : (
                        <span className="font-medium text-emerald-700">In line with the others</span>
                      )}
                    </span>
                    <span className="truncate text-xs text-slate-500" title={insurer.documents.join(", ")}>
                      <FileText className="mr-1 inline size-3.5 text-slate-400" aria-hidden />
                      {insurer.documents.length ? insurer.documents.join(", ") : "No documents"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          <ErrorCheckerVerdict placement={placement} compact />

          {complete && !signedOff && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4">
              <span className="flex items-center gap-2 text-sm text-emerald-900">
                <CheckCircle2 className="size-5 text-emerald-600" aria-hidden />
                All three stages checked. Sign off, then download the report to present the terms.
              </span>
              <Button loading={signOff.isPending} onClick={() => signOff.mutate(undefined, { onSuccess: () => showToast("Comparison signed off") })}>
                Sign off
              </Button>
            </div>
          )}

          {/* The three stages, worked through in order: the heart of the page. */}
          <section id="comparison-stage" className="scroll-mt-20 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_0_rgba(15,23,42,0.04)]">
            <ol className="grid border-b border-slate-200 sm:grid-cols-3">
              {STAGES.map((s) => {
                const isActive = s.key === active;
                const isChecked = placement.stages_checked.includes(s.key);
                const counts = countBy(placement, s.key);
                return (
                  <li key={s.key}>
                    <button
                      type="button"
                      onClick={() => open(s.key)}
                      aria-current={isActive ? "step" : undefined}
                      className={cn(
                        "flex h-full w-full items-start gap-3 border-b-2 px-5 py-4 text-left transition-colors",
                        isActive ? "border-accent-fill bg-sky-50/50" : "border-transparent hover:bg-slate-50",
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-6 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold",
                          isChecked ? "bg-emerald-500 text-white" : isActive ? "bg-accent-fill text-white" : "bg-slate-200 text-slate-700",
                        )}
                      >
                        {isChecked ? <CheckCircle2 className="size-4" aria-hidden /> : s.number}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-slate-900">{s.label}</span>
                        <span className="mt-0.5 block text-xs text-slate-500">
                          {isChecked ? (
                            "Checked"
                          ) : counts.high + counts.medium ? (
                            <>
                              {counts.high > 0 && <span className="font-medium text-rose-700">{counts.high} to resolve</span>}
                              {counts.high > 0 && counts.medium > 0 && " · "}
                              {counts.medium > 0 && <span className="font-medium text-amber-800">{counts.medium} to check</span>}
                            </>
                          ) : (
                            "No important differences"
                          )}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>

            <div className="flex flex-col gap-6 p-5 md:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="max-w-2xl">
                  <h2 className="text-base font-semibold text-slate-900">
                    Stage {stage.number}: {stage.label}
                  </h2>
                  <p className="mt-0.5 text-sm text-slate-500">{stage.description}</p>
                </div>
                {stageChecked && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                    <CheckCircle2 className="size-3.5" aria-hidden /> Checked
                  </span>
                )}
              </div>

              <ComparisonGrid
                key={active}
                rows={stageRows}
                insurers={placement.insurers}
                checkAreas={active === "quotes" ? ERROR_CHECKS : undefined}
                focusInsurer={focusInsurer}
                onClearFocus={() => setFocusInsurer(null)}
              />

              {!signedOff && (
                <div className="flex flex-col gap-4 border-t border-slate-200 pt-5">
                  {active === "quotes" && !stageChecked && (
                    <ErrorCheckerPrompts
                      placement={placement}
                      disabled={signedOff}
                      savingPrompt={setPrompt.isPending ? (setPrompt.variables?.promptId ?? null) : null}
                      onTogglePrompt={(promptId, confirmed) =>
                        setPrompt.mutate(
                          { promptId, confirmed },
                          { onError: (error) => showToast(getErrorMessage(error, "Could not save that.")) },
                        )
                      }
                    />
                  )}
                  <div className="flex flex-wrap items-center justify-end gap-3">
                    {stageChecked ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        loading={setChecked.isPending}
                        onClick={() => setChecked.mutate({ stage: active, checked: false })}
                      >
                        Mark as not checked
                      </Button>
                    ) : (
                      <>
                        {blockedByPrompts && (
                          <span className="text-xs text-slate-500">
                            Confirm the {promptsOutstanding} prompt{promptsOutstanding === 1 ? "" : "s"} above first
                          </span>
                        )}
                        <Button disabled={blockedByPrompts} loading={setChecked.isPending} onClick={() => markChecked(active)}>
                          <CheckCircle2 aria-hidden /> Mark stage {stage.number} as checked
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          </section>

          <AuditRecord placement={placement} />
        </>
      )}
    </>
  );
}

/** While the quotes are being read: each insurer's documents, worked through. */
function ReadingPanel({ placement }: { placement: Placement }) {
  return (
    <section className="rounded-xl border border-sky-200 bg-white p-8 shadow-[0_1px_2px_0_rgba(15,23,42,0.04)]">
      <div className="mx-auto flex max-w-xl flex-col items-center gap-5 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-sky-50 text-accent-text">
          <Sparkles className="size-6 animate-pulse" aria-hidden />
        </span>
        <div>
          <h2 className="text-base font-semibold text-slate-900">Reading the quotes</h2>
          <p className="mt-1 text-sm text-slate-500">
            Comparing {placement.insurers.map((i) => i.name).join(" and ")}: covers, sums insured, excesses and wordings. This usually
            takes under a minute.
          </p>
        </div>
        <ul className="w-full divide-y divide-slate-100 rounded-lg border border-slate-200 text-left">
          {placement.insurers.flatMap((insurer) =>
            insurer.documents.map((doc) => (
              <li key={`${insurer.id}-${doc}`} className="flex items-center gap-3 px-4 py-3 text-xs">
                <FileText className="size-4 text-slate-400" aria-hidden />
                <span className="min-w-0 flex-1 truncate font-medium text-slate-800">{doc}</span>
                <span className="text-slate-400">{insurer.name}</span>
                <span className="size-3.5 animate-spin rounded-full border-2 border-sky-200 border-t-sky-600" aria-hidden />
              </li>
            )),
          )}
        </ul>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div className="h-full w-1/3 animate-[ff-progress_1.6s_ease-in-out_infinite] rounded-full bg-accent-fill" />
        </div>
      </div>
    </section>
  );
}
