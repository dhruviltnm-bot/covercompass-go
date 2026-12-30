import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, Copy, FileText, Gauge, TriangleAlert } from "lucide-react";
import type { RiskScoreRecord } from "@/api/types";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { Disclosure } from "@/components/Content";
import { EmptyState } from "@/components/EmptyState";
import { SectionTitle } from "@/components/Heading";
import { TabCount, Tabs } from "@/components/Tabs";
import { useToast } from "@/components/toastContext";
import { getErrorMessage } from "@/lib/errors";
import { cx, formatDateTime } from "@/lib/utils";
import { displayValue } from "@/features/fact-finder-autofill/factFinderModel";
import { useApproveRiskScore, useReopenRiskScore } from "@/features/risk-score/useRiskScores";
import { RISK_SCORING_PATH, sourceLabel } from "@/features/risk-score/riskScoreModel";
import { RiskQuestionsPanel } from "@/features/submission-workspace/risk-scoring/RiskQuestionsPanel";
import {
  pointsTextClass,
  questionRows,
  topToResolve,
  type QuestionRow,
} from "@/features/submission-workspace/risk-scoring/riskQuestionModel";

/*
 * The parts of a risk score's screen (2026-11-19), shared by the placement desk's Risk Scoring step
 * and the Risk Scoring page (`/risk-scoring/:id`) so both look like the live platform's: the header
 * bar, "Top things to resolve" plus the tabs, and the decision card. Who the open questions go to
 * follows the record: a submission's score asks the broker, a client's score asks the client.
 */

/** Who is asked for the answers still missing. */
function askWho(record: RiskScoreRecord): "broker" | "client" {
  return record.submission_id ? "broker" : "client";
}

/** "Review answers": scrolls to the Questions table (or the Risk Scoring card before there is one). */
export function ReviewAnswersButton() {
  return (
    <Button
      size="sm"
      onClick={() =>
        (document.getElementById("risk-scoring-answers") ?? document.getElementById("risk-scoring"))?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        })
      }
    >
      Review answers <ArrowRight aria-hidden />
    </Button>
  );
}

/**
 * The card's header bar: icon, title, an optional "Internal" tag, and on the right which template
 * scored it and when, then the caller's actions (Risk Report, the Re-run menu…).
 */
export function RiskScoringHeader({
  title = "Risk Scoring",
  subtitle,
  internal = false,
  record,
  actions,
}: {
  title?: ReactNode;
  subtitle?: ReactNode;
  internal?: boolean;
  record?: RiskScoreRecord;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-separator px-5 py-3.5 md:px-6">
      <div className="flex min-w-0 flex-wrap items-center gap-2.5">
        <span
          aria-hidden
          className="flex size-8 shrink-0 items-center justify-center rounded-control bg-tint-spot-teal text-spot-teal-text ring-1 ring-inset ring-spot-teal/30"
        >
          <Gauge className="size-[1.125rem]" strokeWidth={2} />
        </span>
        <div className="min-w-0">
          <h2 className="text-title-3 font-semibold text-label">{title}</h2>
          {subtitle && <p className="text-footnote text-label-secondary">{subtitle}</p>}
        </div>
        {internal && (
          <span
            title="Never shown to brokers"
            className="rounded-full bg-fill px-2 py-0.5 text-footnote font-medium text-label-secondary ring-1 ring-inset ring-separator"
          >
            Internal<span className="sr-only"> — never shown to brokers</span>
          </span>
        )}
      </div>
      {record && record.status !== "reading" && (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-footnote text-label-secondary">
            Template <span className="font-semibold text-label">{record.template_name}</span>
            <span className="mx-1.5 text-label-tertiary">·</span>
            Last scored <span className="font-semibold text-label">{formatDateTime(record.updated_at)}</span>
          </p>
          {actions}
        </div>
      )}
    </div>
  );
}

type Tab = "questions" | "ask" | "sources";

/** "Top things to resolve" (collapsed), then the tabs: Questions, Ask the broker/client, Sources & method. */
export function RiskScoreAnswers({ record }: { record: RiskScoreRecord }) {
  const [tab, setTab] = useState<Tab>("questions");
  const [focus, setFocus] = useState<{ code: string; n: number } | null>(null);
  const rows = useMemo(() => (record.result ? questionRows(record) : []), [record]);
  if (!record.result) return null;
  const approved = record.status === "approved";
  const unanswered = rows.filter((r) => r.result.outcome === "unanswered");
  const top = topToResolve(rows);
  const who = askWho(record);

  const openQuestion = (code: string) => {
    setTab("questions");
    setFocus((f) => ({ code, n: (f?.n ?? 0) + 1 }));
  };

  return (
    <>
      {top.length > 0 && (
        <Disclosure summary="Top things to resolve" icon={TriangleAlert} hue="coral" trailing={<TabCount n={top.length} />}>
          <TopToResolve rows={top} onOpen={openQuestion} />
        </Disclosure>
      )}

      <Card id="risk-scoring-answers" className="scroll-mt-4">
        <Tabs
          label="Risk score"
          value={tab}
          onValueChange={setTab}
          tabs={[
            {
              value: "questions" as const,
              label: "Questions",
              content: <RiskQuestionsPanel record={record} rows={rows} locked={approved} focus={focus} />,
            },
            {
              value: "ask" as const,
              label: (
                <>
                  Ask the {who} <TabCount n={unanswered.length} />
                </>
              ),
              content: <AskPanel rows={unanswered} record={record} onOpen={openQuestion} />,
            },
            {
              value: "sources" as const,
              label: (
                <>
                  Sources &amp; method <TabCount n={record.source.documents.length} />
                </>
              ),
              content: <SourcesPanel record={record} />,
            },
          ]}
        />
      </Card>
    </>
  );
}

/**
 * Approve the score, or (once approved) who approved it, the Risk Report and Reopen. `canReopen`
 * is false once something depends on the approved score (the desk's released VRI).
 */
export function RiskScoreDecision({
  record,
  approveNote,
  lockedNote,
  canReopen = true,
}: {
  record: RiskScoreRecord;
  approveNote: string;
  lockedNote?: string;
  canReopen?: boolean;
}) {
  const showToast = useToast();
  const approve = useApproveRiskScore(record.id);
  const reopen = useReopenRiskScore(record.id);
  const result = record.result;
  if (!result) return null;
  const approved = record.status === "approved";
  const unanswered = result.counts.unanswered;
  const error = approve.error ?? reopen.error;

  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle icon={CheckCircle2} hue="accent">
        Risk score decision
      </SectionTitle>
      {approved ? (
        <>
          <p className="text-body text-label-secondary">
            Approved at <strong className="text-label">{result.total} points</strong> ({result.band?.label ?? "no band"}) by{" "}
            {record.approved_by} on {formatDateTime(record.approved_at)}.{" "}
            {canReopen ? "Reopen it to change an answer." : (lockedNote ?? "")}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="tinted" leadingIcon={<FileText aria-hidden />}>
              <Link to={`${RISK_SCORING_PATH}/${record.id}/report`}>Risk Report</Link>
            </Button>
            {canReopen && (
              <Button
                variant="secondary"
                loading={reopen.isPending}
                onClick={() => reopen.mutate(undefined, { onSuccess: () => showToast("Risk score reopened") })}
              >
                Reopen
              </Button>
            )}
          </div>
        </>
      ) : (
        <>
          <p className="text-body text-label-secondary">
            Check the answers, then approve the score at <strong className="text-label">{result.total} points</strong> (
            {result.band?.label ?? "no band"}). {approveNote}
          </p>
          {unanswered > 0 && (
            <Alert tone="warning">
              {unanswered} scored question{unanswered === 1 ? " is" : "s are"} still not answered and count at the
              template&rsquo;s &ldquo;not answered&rdquo; points.
            </Alert>
          )}
          <div>
            <Button
              variant="confirm"
              loading={approve.isPending}
              onClick={() => approve.mutate(undefined, { onSuccess: () => showToast("Risk score approved") })}
            >
              Approve the risk score
            </Button>
          </div>
        </>
      )}
      {error && <Alert tone="danger">{getErrorMessage(error, "That didn't work.")}</Alert>}
    </Card>
  );
}

/** The questions adding the most points, each opening its row in the Questions tab. */
function TopToResolve({ rows, onOpen }: { rows: QuestionRow[]; onOpen: (code: string) => void }) {
  return (
    <ol className="divide-y divide-separator">
      {rows.map((row) => (
        <li key={row.code} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
          <span className="w-10 font-mono text-footnote text-label-secondary">{row.code}</span>
          <span className="min-w-0 flex-1 text-body text-label">
            {row.question.label}
            <span className="block text-footnote text-label-secondary">
              {row.result.outcome === "unanswered"
                ? "Not answered: counted at its “not answered” points"
                : `Answer: ${displayValue(row.question, row.answer?.value ?? null)}`}
            </span>
          </span>
          <span className={cx("text-footnote font-semibold tabular-nums", pointsTextClass(row) || "text-label")}>
            {row.result.points} pts
          </span>
          <Button size="sm" variant="plain" onClick={() => onOpen(row.code)}>
            {row.result.outcome === "unanswered" ? "Answer" : "Open"}
          </Button>
        </li>
      ))}
    </ol>
  );
}

/** The scored questions still blank, to copy into a message to the broker (or the client). */
function AskPanel({ rows, record, onOpen }: { rows: QuestionRow[]; record: RiskScoreRecord; onOpen: (code: string) => void }) {
  const showToast = useToast();
  const who = askWho(record);
  if (rows.length === 0) {
    return <EmptyState icon={CheckCircle2} title={`Nothing to ask the ${who}`} description="Every scored question has an answer." />;
  }
  const sections = record.sections
    .map((s) => ({ ...s, rows: rows.filter((r) => r.sectionKey === s.key) }))
    .filter((s) => s.rows.length > 0);
  const text = [
    who === "broker" ? `Please could you answer the following for ${record.client_name}:` : "Please could you answer the following:",
    "",
    ...sections.flatMap((s) => [s.label, ...s.rows.map((r) => `${r.code}. ${r.question.label}`), ""]),
  ].join("\n");

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-body text-label-secondary">
          {rows.length} scored question{rows.length === 1 ? " isn't" : "s aren't"}{" "}
          {record.source.kind === "fact_finder" ? "answered in the fact finder" : "answered in the documents"}.{" "}
          {who === "broker"
            ? "Copy them into a message to the broker in Activity & messages, or enter an answer yourself."
            : "Copy them into a message to the client, or enter an answer yourself."}
        </p>
        <Button
          size="sm"
          variant="secondary"
          leadingIcon={<Copy aria-hidden />}
          onClick={() =>
            void navigator.clipboard
              .writeText(text)
              .then(() => showToast("Questions copied"))
              .catch(() => showToast("Couldn't copy: select the questions instead"))
          }
        >
          Copy the questions
        </Button>
      </div>
      {sections.map((s) => (
        <div key={s.key}>
          <h4 className="pb-1.5 text-caption font-semibold uppercase tracking-[0.08em] text-label-secondary">{s.label}</h4>
          <ul className="divide-y divide-separator rounded-control border border-separator">
            {s.rows.map((r) => (
              <li key={r.code} className="flex items-center gap-3 px-3 py-2.5">
                <span className="w-10 font-mono text-footnote text-label-secondary">{r.code}</span>
                <span className="min-w-0 flex-1 text-body text-label">{r.question.label}</span>
                <span className="text-footnote text-label-tertiary">up to {r.result.max_points} pts</span>
                <Button size="sm" variant="plain" onClick={() => onOpen(r.code)}>
                  Enter answer
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** What was read and how it was scored. */
function SourcesPanel({ record }: { record: RiskScoreRecord }) {
  const documents = record.source.documents;
  const fromSubmission = Boolean(record.submission_id);
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div>
        <h4 className="pb-1.5 text-caption font-semibold uppercase tracking-[0.08em] text-label-secondary">
          {record.source.kind === "fact_finder" ? "Fact finder" : "Documents read"}
        </h4>
        {documents.length ? (
          <ul className="divide-y divide-separator rounded-control border border-separator">
            {documents.map((d) => (
              <li key={d.name} className="flex items-center gap-2.5 px-3 py-2.5 text-body">
                <FileText aria-hidden className="size-4 shrink-0 text-label-tertiary" />
                <span className="min-w-0 flex-1 truncate text-label">{d.name}</span>
                {d.pages ? <span className="text-footnote text-label-tertiary">{d.pages} pages</span> : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-body text-label-secondary">{sourceLabel(record)}.</p>
        )}
      </div>
      <div>
        <h4 className="pb-1.5 text-caption font-semibold uppercase tracking-[0.08em] text-label-secondary">Method</h4>
        <ul className="list-disc space-y-1.5 pl-5 text-body text-label-secondary">
          <li>
            {fromSubmission
              ? "The submission's documents are read as the client's completed fact finder"
              : "The client's completed fact finder is read"}{" "}
            and every answer is scored against <strong className="text-label">{record.template_name}</strong>.
          </li>
          <li>Penalty points: 0 is best. Each answer scores the points the template gives it.</li>
          <li>A scored question left blank counts at its &ldquo;not answered&rdquo; points until it is answered.</li>
          <li>The template&rsquo;s questions and points were copied when this was scored. Rescore to pick up later changes.</li>
          <li>Started {formatDateTime(record.created_at)}.</li>
        </ul>
      </div>
    </div>
  );
}
