import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, ChevronDown, Download, FileText, Lock, Mail, Sparkles } from "lucide-react";
import type { FactFinder } from "@/api/types";
import { AppShell } from "@/components/layout/AppShell";
import { Spinner } from "@/components/Spinner";
import { Alert } from "@/components/Alert";
import { Modal, ModalActions } from "@/components/Modal";
import { Button } from "@/components/Button";
import { FileDropzone } from "@/components/FileDropzone";
import { Menu } from "@/components/Overlay";
import { useToast } from "@/components/toastContext";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";
import { formatBytes, formatDateTime } from "@/lib/utils";
import {
  FACT_FINDER_PATH,
  FEATURE_NAME,
  STATUS_LABEL,
  answerState,
  missingQuestionsText,
  progressOf,
  type AnswerState,
} from "@/features/fact-finder-autofill/factFinderModel";
import { QuestionRow } from "@/features/fact-finder-autofill/QuestionRow";
import { downloadFactFinderDocx } from "@/features/fact-finder-autofill/factFinderDocx";
import {
  useAddDocuments,
  useFactFinder,
  useFinalise,
  useReopen,
  useUpdateAnswer,
} from "@/features/fact-finder-autofill/useFactFinders";

type Filter = "all" | AnswerState;

const FILTERS: { key: Filter; label: string; dot: string }[] = [
  { key: "all", label: "All", dot: "bg-slate-400" },
  { key: "missing", label: "Missing", dot: "bg-rose-500" },
  { key: "check", label: "To check", dot: "bg-amber-500" },
  { key: "filled", label: "Filled", dot: "bg-emerald-500" },
];

/**
 * `/fact-finder-autofill/:id` (2026-11-11): one client's fact finder. While the schedules are read
 * it shows the documents being worked through; then every question in the template's own sections,
 * with what's missing and what to check first, ready to finalise and download for insurers.
 */
export default function FactFinderPage() {
  const { factFinderId = "" } = useParams();
  const query = useFactFinder(factFinderId);
  const factFinder = query.data;

  return (
    <AppShell title={factFinder?.client_name ?? FEATURE_NAME}>
      <div className="flex flex-col gap-6">
        <Link to={FACT_FINDER_PATH} className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900">
          <ArrowLeft className="size-4" aria-hidden /> {FEATURE_NAME}
        </Link>
        {query.isLoading && <Spinner label="Loading the fact finder…" />}
        {query.isError && <Alert tone="danger">{getErrorMessage(query.error, "Could not load this fact finder.")}</Alert>}
        {factFinder && <Workspace factFinder={factFinder} />}
      </div>
    </AppShell>
  );
}

function Workspace({ factFinder }: { factFinder: FactFinder }) {
  const showToast = useToast();
  const updateAnswer = useUpdateAnswer(factFinder.id);
  const addDocuments = useAddDocuments(factFinder.id);
  const finalise = useFinalise(factFinder.id);
  const reopen = useReopen(factFinder.id);
  const [filter, setFilter] = useState<Filter>("all");
  const [sectionKey, setSectionKey] = useState<string | null>(null);
  const [showDocuments, setShowDocuments] = useState(false);
  const [confirmingFinalise, setConfirmingFinalise] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const progress = useMemo(() => progressOf(factFinder), [factFinder]);
  const reading = factFinder.status === "reading";
  const finalised = factFinder.status === "finalised";
  const counts: Record<Filter, number> = { all: progress.total, missing: progress.missing, check: progress.check, filled: progress.filled };

  const sections = factFinder.sections
    .map((section) => ({
      ...section,
      missing: section.questions.filter((q) => answerState(factFinder.answers[q.id]) === "missing").length,
      shown: section.questions.filter((q) => filter === "all" || answerState(factFinder.answers[q.id]) === filter),
    }))
    .filter((s) => !sectionKey || s.key === sectionKey);

  const save = (questionId: string, payload: { value?: string | null; confirmed?: boolean }) =>
    updateAnswer.mutate(
      { questionId, payload },
      { onError: (error) => showToast(getErrorMessage(error, "Could not save the answer.")) },
    );

  const download = () => {
    setDownloading(true);
    downloadFactFinderDocx(factFinder)
      .catch((error: unknown) => showToast(getErrorMessage(error, "Could not create the Word document.")))
      .finally(() => setDownloading(false));
  };

  const askText = missingQuestionsText(factFinder);
  const percent = Math.round(progress.done * 100);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[22px] font-semibold leading-7 tracking-[-0.01em] text-slate-900 md:text-[28px] md:leading-9">
            {factFinder.client_name}
          </h1>
          <p className="mt-1 text-[13px] text-slate-500">
            {factFinder.template_name} · {factFinder.documents.length} document{factFinder.documents.length === 1 ? "" : "s"} · started{" "}
            {formatDateTime(factFinder.created_at)}
          </p>
        </div>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium",
            finalised ? "border-emerald-200 bg-emerald-50 text-emerald-700" : reading ? "border-sky-200 bg-sky-50 text-sky-700" : "border-amber-200 bg-amber-50 text-amber-800",
          )}
        >
          {finalised ? <Lock className="size-3.5" aria-hidden /> : <span className={cn("size-1.5 rounded-full", reading ? "animate-pulse bg-sky-500" : "bg-amber-500")} aria-hidden />}
          {STATUS_LABEL[factFinder.status]}
        </span>
      </div>

      {reading ? (
        <ReadingPanel factFinder={factFinder} />
      ) : (
        <>
          {finalised && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4">
              <span className="flex items-center gap-2 text-sm text-emerald-900">
                <CheckCircle2 className="size-5 text-emerald-600" aria-hidden />
                Finalised by {factFinder.finalised_by} on {formatDateTime(factFinder.finalised_at)}. Download it to send to insurers.
              </span>
              <Button size="sm" variant="secondary" loading={reopen.isPending} onClick={() => reopen.mutate(undefined, { onSuccess: () => showToast("Reopened for changes") })}>
                Reopen to edit
              </Button>
            </div>
          )}

          {/* Summary: how complete it is, the gaps, and the actions. */}
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_0_rgba(15,23,42,0.04)] md:p-6">
            <div className="flex flex-wrap items-center justify-between gap-5">
              <div className="flex min-w-0 flex-1 items-center gap-5">
                <ProgressRing percent={percent} />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">
                    {progress.filled} of {progress.total} questions filled
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {progress.missing > 0
                      ? `${progress.missing} missing${progress.missingRequired ? ` (${progress.missingRequired} required)` : ""}`
                      : "Nothing missing"}
                    {progress.check > 0 && ` · ${progress.check} to check`}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {FILTERS.map((f) => (
                      <button
                        key={f.key}
                        type="button"
                        aria-pressed={filter === f.key}
                        onClick={() => setFilter(f.key)}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                          filter === f.key ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                        )}
                      >
                        <span className={cn("size-1.5 rounded-full", f.dot)} aria-hidden />
                        {f.label}
                        <span className={cn("font-mono", filter === f.key ? "text-white/70" : "text-slate-400")}>{counts[f.key]}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {askText && !finalised && (
                  <Menu
                    trigger={
                      <Button variant="secondary">
                        <Mail aria-hidden /> Ask the client <ChevronDown aria-hidden />
                      </Button>
                    }
                    items={[
                      {
                        key: "copy",
                        label: `Copy the ${progress.missing} missing questions`,
                        onSelect: () => void navigator.clipboard.writeText(askText).then(() => showToast("Missing questions copied")),
                      },
                      {
                        key: "email",
                        label: "Email the client",
                        onSelect: () => {
                          window.location.href = `mailto:?subject=${encodeURIComponent(`A few details for your ${factFinder.template_name.toLowerCase()}`)}&body=${encodeURIComponent(askText)}`;
                        },
                      },
                    ]}
                  />
                )}
                <Button variant="secondary" loading={downloading} onClick={download}>
                  {!downloading && <Download aria-hidden />} Download Word
                </Button>
                {!finalised && (
                  <Button
                    loading={finalise.isPending}
                    onClick={() =>
                      progress.missingRequired > 0 || progress.check > 0
                        ? setConfirmingFinalise(true)
                        : finalise.mutate(undefined, { onSuccess: () => showToast("Fact finder finalised") })
                    }
                  >
                    <CheckCircle2 aria-hidden /> Finalise
                  </Button>
                )}
              </div>
            </div>
          </section>

          {/* Documents read, with room to add more. */}
          <section className="rounded-xl border border-slate-200 bg-white px-5 py-4 md:px-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-600">
                <span className="font-semibold text-slate-900">Read from:</span>{" "}
                {factFinder.documents.map((d) => d.name).join(", ")}
              </p>
              {!finalised && (
                <button
                  type="button"
                  aria-expanded={showDocuments}
                  onClick={() => setShowDocuments((v) => !v)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {showDocuments ? "Hide" : "Add documents"}
                </button>
              )}
            </div>
            {showDocuments && !finalised && (
              <div className="mt-3">
                <FileDropzone
                  compact
                  disabled={addDocuments.isPending}
                  title="Drop more documents to read"
                  hint="Missing answers are filled in from them. Answers you've entered or checked are kept."
                  onFilesSelected={(files) =>
                    addDocuments.mutate(
                      files.map((f) => ({ name: f.name, size_bytes: f.size, pages: 0 })),
                      {
                        onSuccess: () => setShowDocuments(false),
                        onError: (error) => showToast(getErrorMessage(error, "Could not add the documents.")),
                      },
                    )
                  }
                />
              </div>
            )}
          </section>

          <div className="xl:grid xl:grid-cols-[14rem_minmax(0,1fr)] xl:items-start xl:gap-6">
            <nav aria-label="Sections" className="sticky top-20 hidden flex-col gap-1 xl:flex">
              <button
                type="button"
                onClick={() => setSectionKey(null)}
                className={cn(
                  "flex items-center justify-between rounded-lg px-3 py-2 text-left text-sm",
                  !sectionKey ? "bg-slate-900 font-semibold text-white" : "text-slate-600 hover:bg-white",
                )}
              >
                All sections
              </button>
              {factFinder.sections.map((section) => {
                const missing = section.questions.filter((q) => answerState(factFinder.answers[q.id]) === "missing").length;
                return (
                  <button
                    key={section.key}
                    type="button"
                    onClick={() => setSectionKey(section.key)}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm",
                      sectionKey === section.key ? "bg-slate-900 font-semibold text-white" : "text-slate-600 hover:bg-white",
                    )}
                  >
                    <span className="min-w-0 truncate">{section.label}</span>
                    {missing > 0 ? (
                      <span className="rounded-full bg-rose-100 px-1.5 font-mono text-[11px] font-semibold text-rose-700">{missing}</span>
                    ) : (
                      <CheckCircle2 className={cn("size-4", sectionKey === section.key ? "text-white" : "text-emerald-500")} aria-hidden />
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="flex min-w-0 flex-col gap-4">
              {sections.every((s) => s.shown.length === 0) && (
                <p className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-sm text-slate-500">
                  {filter === "missing" ? "Nothing missing here." : filter === "check" ? "Nothing to check here." : "No questions here."}
                </p>
              )}
              {sections
                .filter((s) => s.shown.length > 0)
                .map((section) => (
                  <section key={section.key} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_0_rgba(15,23,42,0.04)]">
                    <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/60 px-5 py-3">
                      <h2 className="text-sm font-bold text-slate-900">{section.label}</h2>
                      <span className="text-xs text-slate-500">
                        {section.missing > 0 ? <span className="font-medium text-rose-700">{section.missing} missing</span> : "Complete"}
                      </span>
                    </div>
                    <ul className="divide-y divide-slate-100">
                      {section.shown.map((question) => (
                        <QuestionRow
                          key={question.id}
                          question={question}
                          answer={factFinder.answers[question.id]}
                          disabled={finalised}
                          saving={updateAnswer.isPending && updateAnswer.variables?.questionId === question.id}
                          onSave={(value) => save(question.id, { value })}
                          onConfirm={() => save(question.id, { confirmed: true })}
                        />
                      ))}
                    </ul>
                  </section>
                ))}
            </div>
          </div>
        </>
      )}

      <Modal open={confirmingFinalise} onClose={() => setConfirmingFinalise(false)} title="Finalise with gaps?">
        <div className="flex flex-col gap-4">
          <p className="text-sm text-slate-600">
            {progress.missingRequired > 0 && (
              <>
                <strong className="text-rose-700">{progress.missingRequired} required question{progress.missingRequired === 1 ? " is" : "s are"} still blank.</strong>{" "}
              </>
            )}
            {progress.check > 0 && (
              <>
                {progress.check} answer{progress.check === 1 ? " hasn't" : "s haven't"} been checked.{" "}
              </>
            )}
            Insurers may come back with questions. Blank answers print as "Not provided".
          </p>
          <ModalActions>
            <Button
              variant="secondary"
              onClick={() => {
                setConfirmingFinalise(false);
                setFilter(progress.missingRequired > 0 ? "missing" : "check");
              }}
            >
              Show me what's left
            </Button>
            <Button
              loading={finalise.isPending}
              onClick={() =>
                finalise.mutate(undefined, {
                  onSuccess: () => {
                    setConfirmingFinalise(false);
                    showToast("Fact finder finalised");
                  },
                })
              }
            >
              Finalise anyway
            </Button>
          </ModalActions>
        </div>
      </Modal>
    </>
  );
}

function ProgressRing({ percent }: { percent: number }) {
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  return (
    <div className="relative size-16 shrink-0" role="img" aria-label={`${percent}% filled`}>
      <svg viewBox="0 0 64 64" className="size-16 -rotate-90">
        <circle cx="32" cy="32" r={radius} fill="none" stroke="#e2e8f0" strokeWidth="6" />
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          stroke="#0284c7"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - percent / 100)}
          className="transition-[stroke-dashoffset] duration-700"
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-mono text-sm font-semibold text-slate-900">{percent}%</span>
    </div>
  );
}

/** While the schedules are being read: the documents, worked through one by one. */
function ReadingPanel({ factFinder }: { factFinder: FactFinder }) {
  const questions = factFinder.sections.reduce((n, s) => n + s.questions.length, 0);
  return (
    <section className="rounded-xl border border-sky-200 bg-white p-8 shadow-[0_1px_2px_0_rgba(15,23,42,0.04)]">
      <div className="mx-auto flex max-w-xl flex-col items-center gap-5 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-sky-50 text-accent-text">
          <Sparkles className="size-6 animate-pulse" aria-hidden />
        </span>
        <div>
          <h2 className="text-base font-semibold text-slate-900">Reading the documents</h2>
          <p className="mt-1 text-sm text-slate-500">
            Filling in {questions} questions on your {factFinder.template_name.toLowerCase()}. This usually takes under a minute.
          </p>
        </div>
        <ul className="w-full divide-y divide-slate-100 rounded-lg border border-slate-200 text-left">
          {factFinder.documents.map((d, index) => (
            <li key={`${d.name}-${index}`} className="flex items-center gap-3 px-4 py-3 text-xs">
              <FileText className="size-4 text-slate-400" aria-hidden />
              <span className="min-w-0 flex-1 truncate font-medium text-slate-800">{d.name}</span>
              <span className="font-mono text-slate-400">{d.size_bytes ? formatBytes(d.size_bytes) : `${d.pages} pages`}</span>
              <span className="size-3.5 animate-spin rounded-full border-2 border-sky-200 border-t-sky-600" aria-hidden />
            </li>
          ))}
        </ul>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div className="h-full w-1/3 animate-[ff-progress_1.6s_ease-in-out_infinite] rounded-full bg-accent-fill" />
        </div>
      </div>
    </section>
  );
}
