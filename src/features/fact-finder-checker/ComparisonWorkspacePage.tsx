import { useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { Download, FileSearch, Play, RefreshCw, RotateCcw } from "lucide-react";
import type { FactFinderComparison, FactFinderComparisonDocument } from "@/api/types";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { BackLink } from "@/components/layout/BackLink";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Alert } from "@/components/Alert";
import { SectionTitle } from "@/components/Heading";
import { FileDropzone } from "@/components/FileDropzone";
import { UploadList } from "@/components/UploadList";
import { PollingBanner } from "@/components/PollingBanner";
import { PlainError } from "@/components/Feedback";
import { Spinner } from "@/components/Spinner";
import { StatusPill } from "@/components/StatusPill";
import { Stepper, type StepDefinition } from "@/components/Stepper";
import { Select } from "@/components/Select";
import { useAreaAccess } from "@/auth/useAccess";
import { useTemplates } from "@/features/fact-finder-autofill/useFactFinders";
import { formatBytes, formatDateTime } from "@/lib/utils";
import { getErrorMessage } from "@/lib/errors";
import { ComparisonReport } from "@/features/fact-finder-checker/ComparisonReport";
import { downloadComparisonReportDocx } from "@/features/fact-finder-checker/comparisonReportDocx";
import type { NewComparisonState } from "@/features/fact-finder-checker/NewComparisonPage";
import {
  QUESTION_LIST_ACCEPT,
  STATUS_LABEL,
  STATUS_TONE,
  brokerLabel,
  comparisonReportPath,
  FACT_FINDER_CHECKER_PATH,
} from "@/features/fact-finder-checker/comparisonModel";
import {
  useComparison,
  useComparisonDocuments,
  useComparisonReport,
  useRunComparison,
  useUploadComparisonFiles,
} from "@/features/fact-finder-checker/useComparisons";

const STEPS: StepDefinition[] = [
  { key: "details", label: "Details & Fact Finder" },
  { key: "compare", label: "Compare" },
  { key: "report", label: "Comparison report" },
];

/**
 * `/fact-finder-checker/:comparisonId` (2026-11-20, as on the live platform) — a Fact Finder comparison (demo guide §6e) after the New
 * comparison page has created it, uploaded the Fact Finder and started the run: the run (polled
 * every 3s while `processing`), then the side-by-side report. The Fact Finder is only uploaded
 * once (2026-11-06); here it can be replaced, and a dropzone shows only if that first upload failed. A re-run keeps the previous report on screen
 * until the new one completes.
 */
export default function ComparisonWorkspacePage() {
  const { comparisonId = "" } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const fromCreate = location.state as NewComparisonState | null;
  const replaceInput = useRef<HTMLInputElement>(null);

  const comparisonQuery = useComparison(comparisonId);
  const documentsQuery = useComparisonDocuments(comparisonId);
  const reportQuery = useComparisonReport(comparisonQuery.data);
  const upload = useUploadComparisonFiles(comparisonId);
  const run = useRunComparison(comparisonId);
  const { canEdit } = useAreaAccess("risk_scoring");

  const back = (
    <BackLink label="Fact Finder Checker" onClick={() => navigate(FACT_FINDER_CHECKER_PATH)} />
  );

  if (comparisonQuery.isPending) {
    return (
      <AppShell title="Comparison">
        <div className="flex justify-center py-16">
          <Spinner />
        </div>
      </AppShell>
    );
  }
  if (comparisonQuery.isError) {
    return (
      <AppShell title="Comparison">
        <div className="flex flex-col gap-6">
          {back}
          <PlainError
            variant="page"
            whatHappened="This comparison couldn't be loaded."
            whatToDoNext={getErrorMessage(comparisonQuery.error)}
            action={{ label: "Try again", onClick: () => void comparisonQuery.refetch() }}
          />
        </div>
      </AppShell>
    );
  }

  const comparison = comparisonQuery.data;
  const documents = documentsQuery.data ?? [];
  const questionList = documents.find((doc) => doc.role === "question_list") ?? null;
  const processing = comparison.status === "processing";
  const hasReport = comparison.run_number > 0;

  const completed = new Set<string>();
  if (questionList) completed.add("details");
  if (hasReport) completed.add("compare");
  const currentKey = !questionList ? "details" : hasReport ? "report" : "compare";
  const uploadFailedOnCreate =
    Boolean(fromCreate?.uploadError) && !questionList && !upload.isSuccess;
  const uploadError = upload.isError
    ? getErrorMessage(upload.error)
    : uploadFailedOnCreate
      ? fromCreate?.uploadError
      : null;
  const runErrorFromCreate =
    fromCreate?.runError && !processing && !hasReport && !run.isSuccess
      ? fromCreate.runError
      : null;

  const broker = brokerLabel(comparison);

  return (
    <AppShell title={comparison.insured_company_name}>
      <div className="flex flex-col gap-6">
        {back}
        <PageHeader
          className="mb-0"
          eyebrow="Fact Finder comparison"
          title={comparison.insured_company_name}
          description={
            [comparison.insured_company_number, broker, comparison.template_name && `Checked against ${comparison.template_name}`]
              .filter(Boolean)
              .join(" · ") || undefined
          }
          actions={
            <StatusPill
              status={comparison.status}
              tone={STATUS_TONE[comparison.status]}
              label={STATUS_LABEL[comparison.status]}
            />
          }
        />
        <Card>
          <Stepper steps={STEPS} currentKey={currentKey} completedKeys={completed} />
        </Card>

        <div className="grid gap-6 xl:grid-cols-2">
          <Card className="flex flex-col gap-4">
            <SectionTitle icon={FileSearch} hue="teal">
              Fact Finder
            </SectionTitle>
            {questionList ? (
              <DocumentList
                document={questionList}
                replace={
                  <Button
                    type="button"
                    size="sm"
                    variant="plain"
                    leadingIcon={<RefreshCw aria-hidden />}
                    loading={upload.isPending}
                    disabled={processing || !canEdit}
                    title={
                      processing
                        ? "You can replace the file once the comparison finishes"
                        : undefined
                    }
                    onClick={() => replaceInput.current?.click()}
                  >
                    Replace file
                  </Button>
                }
              />
            ) : documentsQuery.isPending ? (
              <Spinner />
            ) : (
              <FileDropzone
                compact
                multiple={false}
                accept={QUESTION_LIST_ACCEPT}
                disabled={processing || upload.isPending || !canEdit}
                title={upload.isPending ? "Uploading…" : "Drop the Fact Finder here"}
                hint="PDF, .docx, .xlsx or CSV · one file"
                onFilesSelected={(files) => files[0] && upload.mutate(files[0])}
              />
            )}
            <input
              ref={replaceInput}
              type="file"
              accept={QUESTION_LIST_ACCEPT}
              className="sr-only"
              tabIndex={-1}
              aria-label="Replace the Fact Finder"
              onChange={(e) => {
                const picked = e.target.files?.[0];
                if (picked) upload.mutate(picked);
                e.target.value = "";
              }}
            />
            {uploadError ? (
              <Alert tone="danger" title="The file wasn't uploaded">
                {uploadError}
              </Alert>
            ) : null}
          </Card>

          <CompareCard
            comparison={comparison}
            hasQuestionList={Boolean(questionList)}
            onRun={(templateId) => run.mutate(templateId)}
            canEdit={canEdit}
            running={run.isPending}
            runError={run.isError ? getErrorMessage(run.error) : runErrorFromCreate}
          />
        </div>

        {hasReport ? (
          reportQuery.isPending ? (
            <div className="flex justify-center py-10">
              <Spinner />
            </div>
          ) : reportQuery.isError ? (
            <PlainError
              whatHappened="The comparison report couldn't be loaded."
              whatToDoNext={getErrorMessage(reportQuery.error)}
              action={{ label: "Try again", onClick: () => void reportQuery.refetch() }}
            />
          ) : (
            <ComparisonReport
              report={reportQuery.data}
              onDownloadPdf={() => navigate(comparisonReportPath(comparisonId))}
              onDownloadWord={downloadComparisonReportDocx}
            />
          )
        ) : null}
      </div>
    </AppShell>
  );
}

function CompareCard({
  comparison,
  hasQuestionList,
  onRun,
  canEdit,
  running,
  runError,
}: {
  comparison: FactFinderComparison;
  hasQuestionList: boolean;
  onRun: (templateId: string | undefined) => void;
  canEdit: boolean;
  running: boolean;
  runError: string | null;
}) {
  const processing = comparison.status === "processing";
  const hasReport = comparison.run_number > 0;
  // Go only: the template it's checked against can be changed for the next run.
  const templates = useTemplates().data?.items ?? [];
  const [chosen, setChosen] = useState<string | null>(null);
  const templateId = chosen ?? comparison.template_id ?? "";
  const templateGone = templates.length > 0 && !templates.some((t) => t.id === templateId);
  return (
    <Card className="flex flex-col gap-4">
      <SectionTitle icon={Play} hue="accent">
        Compare
      </SectionTitle>
      <p className="text-callout text-label-secondary">
        Compares every question with the template&rsquo;s questions. It takes a few seconds.
      </p>
      <Select
        label="Template"
        value={templateGone ? "" : templateId}
        placeholder={templateGone ? "Choose a template…" : undefined}
        disabled={processing || !canEdit}
        options={templates.map((t) => ({ value: t.id, label: t.is_default ? `${t.name} (default)` : t.name }))}
        onChange={(e) => setChosen(e.target.value)}
        error={templateGone ? "The template it was checked against has been deleted. Choose another one." : undefined}
      />
      {processing ? (
        <PollingBanner
          label="Comparing the questions…"
          hint={
            hasReport
              ? "The previous report stays below until this run finishes."
              : "This page updates by itself."
          }
        />
      ) : null}
      {comparison.status === "failed" ? (
        <Alert tone="danger" title="The comparison didn't finish">
          {comparison.last_error || "Try running it again."}
        </Alert>
      ) : null}
      {!hasQuestionList && !processing ? (
        <p className="text-callout text-label">Upload the Fact Finder first.</p>
      ) : null}
      {runError ? (
        <Alert tone="danger" title="The comparison didn't start">
          {runError}
        </Alert>
      ) : null}
      {comparison.completed_at && !processing ? (
        <p className="text-footnote text-label-secondary">
          Last compared {formatDateTime(comparison.completed_at)}
        </p>
      ) : null}
      <div>
        <Button
          variant={hasReport ? "tinted" : "primary"}
          leadingIcon={hasReport ? <RotateCcw aria-hidden /> : <Play aria-hidden />}
          onClick={() => onRun(templateId && templateId !== comparison.template_id ? templateId : undefined)}
          loading={running}
          disabled={!hasQuestionList || processing || !canEdit || templateGone || !templateId}
        >
          {hasReport || comparison.status === "failed" ? "Re-run comparison" : "Compare"}
        </Button>
      </div>
    </Card>
  );
}

function DocumentList({
  document: doc,
  replace,
}: {
  document: FactFinderComparisonDocument;
  replace: ReactNode;
}) {
  return (
    <UploadList
      label="Fact Finder"
      items={[
        {
          id: doc.id,
          name: doc.original_filename,
          meta: `${formatBytes(doc.size_bytes)} · uploaded ${formatDateTime(doc.uploaded_at)}`,
          action: (
            <div className="flex flex-wrap gap-1">
              {doc.download_url ? (
                <Button asChild size="sm" variant="plain">
                  <a href={doc.download_url} target="_blank" rel="noreferrer">
                    <Download aria-hidden /> Download
                  </a>
                </Button>
              ) : null}
              {replace}
            </div>
          ),
        },
      ]}
    />
  );
}
