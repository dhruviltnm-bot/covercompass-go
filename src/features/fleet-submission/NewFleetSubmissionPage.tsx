import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { lastSubmissionList, rememberSubmissionList } from "@/lib/lastSubmissionList";
import { AppShell } from "@/components/layout/AppShell";
import { BackLink } from "@/components/layout/BackLink";
import { Stepper } from "@/components/Stepper";
import { UploadList } from "@/components/UploadList";
import { Paperclip } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Alert } from "@/components/Alert";
import { FileDropzone } from "@/components/FileDropzone";
import { formatBytes } from "@/lib/utils";
import { getErrorMessage } from "@/lib/errors";
import { canInviteBroker, isBrokerOnly, useAuth } from "@/auth/useAuth";
import {
  CompanyDetailsStep,
  StepHeading,
} from "@/features/fleet-submission/steps/CompanyDetailsStep";
import { useStartFleetSubmission } from "@/features/fleet-submission/hooks/useStartFleetSubmission";
import { useStartFleetDocumentSubmission } from "@/features/fleet-submission/hooks/useStartFleetDocumentSubmission";
import { useDemoBrokers } from "@/features/fleet-submission/hooks/useDemoBrokers";
import type { CompanyDetailsSubmission } from "@/features/fleet-submission/companyDetailsSchema";
import { HowItWorks } from "@/features/fleet-submission/HowItWorks";
import { SendToChoice } from "@/features/network/SendToChoice";
import type { SubmissionAudience } from "@/api/types";

/**
 * "New Submission" (`/submissions/new-submission`, was `/new-fleet` until 2026-11-04) lands here
 * instead of creating a `haulage_fleet` submission on click.
 * Mirrors `NewSubmissionPage`'s "don't create until there's something real to attach" rule.
 * Every role starts on `CompanyDetailsStep` (who the quote is for), then lands straight on
 * "automation" (upload documents) — the far more common path, so the explicit entry-method
 * choice (`ChooseEntryMethodStep`, still used as a fallback by `FleetWorkspacePage` for a
 * submission with no data of any kind) is skipped here. Manual entry (demo guide §6a) is still
 * reachable via the highlighted "Enter details manually instead" link at the bottom of the
 * upload card — the submission is created immediately once chosen (`useStartFleetSubmission`),
 * then the workspace opens straight onto the Vehicle Schedule step (passed via navigation
 * `state` so `FleetWorkspacePage` doesn't ask the same question again). "Upload documents"
 * behaves like `NewSubmissionPage`: files are picked locally first, and the submission (and its
 * documents) are only created once at least one file is picked and confirmed
 * (`useStartFleetDocumentSubmission`) — avoiding a permanent 0-document row for anyone who
 * navigated away without uploading anything.
 */
type Step = "company-details" | "automation";

/**
 * `riskScoring`: the Risk Scoring Workspace's own page, `/risk-scoring/new` (2026-11-09, project
 * owner; it used to reuse `/submissions/new-submission` with a `fromRiskScoring` state flag). Titled
 * "New risk score", "How it works" lists only the Risk Scoring workflow, there's no manual entry
 * (risk scoring reads the documents), and the new risk opens in the Risk Scoring workflow.
 */
export default function NewFleetSubmissionPage({ riskScoring = false }: { riskScoring?: boolean }) {
  const navigate = useNavigate();
  const auth = useAuth();
  const isBroker = isBrokerOnly(auth);
  // The Risk Scoring page: the new risk opens in the Risk Scoring workflow and Back returns there.
  // The general New Submission page must open in the full workflow even if the Risk Scoring
  // Workspace was the last list visited, so that list stops being the remembered origin.
  const fromRiskScoring = riskScoring;
  useEffect(() => {
    if (fromRiskScoring) rememberSubmissionList("/risk-scoring");
    else if (lastSubmissionList(isBroker).to === "/risk-scoring")
      rememberSubmissionList("/submissions");
  }, [fromRiskScoring, isBroker]);
  const canSelectBroker = canInviteBroker(auth);
  // The placement desk creates a submission on a broker's behalf: the demo's broker accounts.
  const brokerRows = useDemoBrokers(canSelectBroker);
  const brokerOptions = canSelectBroker ? brokerRows : undefined;
  const [entryMode, setEntryMode] = useState<Step>("company-details");
  const [files, setFiles] = useState<File[]>([]);
  const [companyDetails, setCompanyDetails] = useState<CompanyDetailsSubmission | null>(null);
  // Who a broker's request for quote goes to (My Network, 2026-11-18).
  const [sendTo, setSendTo] = useState<SubmissionAudience>("network");
  // With "everyone", the insurers the broker picked (2026-11-19); null until the list loads.
  const [insurerIds, setInsurerIds] = useState<string[] | null>(null);
  const noInsurerPicked = isBroker && sendTo === "everyone" && insurerIds?.length === 0;
  const startManual = useStartFleetSubmission();
  const startDocuments = useStartFleetDocumentSubmission();

  const addFiles = (picked: File[]) => {
    setFiles((prev) => {
      const existing = new Set(prev.map((f) => `${f.name}:${f.size}`));
      const additions = picked.filter((f) => !existing.has(`${f.name}:${f.size}`));
      return [...prev, ...additions];
    });
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleCompanyDetailsSubmit = (values: CompanyDetailsSubmission) => {
    setCompanyDetails(values);
    setEntryMode("automation");
  };

  const handleManualEntry = () => {
    startManual.mutate(
      {
        insuredCompanyName: companyDetails?.organisationName,
        insuredCompanyNumber: companyDetails?.organisationReference,
        brokerId: companyDetails?.brokerId,
        brokerContactId: companyDetails?.brokerContactId,
      },
      {
        onSuccess: (submission) =>
          navigate(`/submissions/${submission.id}`, { state: { fleetEntryMode: "manual" } }),
      },
    );
  };

  const handleStartDocuments = () => {
    startDocuments.mutate(
      {
        files,
        insuredCompanyName: companyDetails?.organisationName,
        insuredCompanyNumber: companyDetails?.organisationReference,
        brokerId: companyDetails?.brokerId,
        brokerContactId: companyDetails?.brokerContactId,
        sendTo: isBroker ? sendTo : undefined,
        insurerIds: isBroker && sendTo === "everyone" ? (insurerIds ?? undefined) : undefined,
      },
      {
        onSuccess: (submission) =>
          isBroker
            ? navigate("/submissions", { state: { brokerQuoteSubmitted: true } })
            : navigate(`/submissions/${submission.id}`),
      },
    );
  };

  const handleBack = () => {
    if (entryMode === "automation") {
      setEntryMode("company-details");
      return;
    }
    navigate(lastSubmissionList(isBroker).to);
  };

  const backLabel =
    entryMode === "automation"
      ? "to organisation details"
      : fromRiskScoring
        ? "to Risk Scoring Workspace"
        : "to dashboard";

  const quoteSteps = [
    { key: "company-details", label: "Who it's for" },
    { key: "automation", label: "Add documents" },
  ];

  const pageTitle = fromRiskScoring ? "New risk score" : "New submission";

  return (
    <AppShell title={pageTitle}>
      <div className="flex flex-col gap-6">
        <BackLink label={`Back ${backLabel}`} onClick={handleBack} />

        <PageHeader
          className="mb-0"
          title={pageTitle}
          description={
            fromRiskScoring
              ? "Nothing is saved until you've added the documents and confirmed."
              : "Nothing is saved until you've chosen how to build this submission and confirmed."
          }
        />

        <HowItWorks isBroker={isBroker} riskScoring={fromRiskScoring} />

        <Stepper
          steps={quoteSteps}
          currentKey={entryMode}
          completedKeys={new Set(entryMode === "automation" ? ["company-details"] : [])}
        />

        {entryMode === "company-details" && (
          <CompanyDetailsStep onSubmit={handleCompanyDetailsSubmit} brokerOptions={brokerOptions} />
        )}

        {entryMode === "automation" && (
          <div className="flex flex-col gap-4">
            {startManual.isError && (
              <Alert tone="danger">
                {getErrorMessage(startManual.error, "Could not start this fleet submission.")}
              </Alert>
            )}

            <Card className="flex flex-col gap-6 md:p-7">
              <StepHeading
                icon={Paperclip}
                hue="accent"
                title="Add documents"
                description="Upload the Vehicle Schedule and Claims Experience as documents (spreadsheet or PDF) — select 1–20 files."
              />

              {startDocuments.isError && (
                <Alert tone="danger">
                  {getErrorMessage(startDocuments.error, "Could not start this fleet submission.")}
                </Alert>
              )}

              <div className="flex flex-col gap-4">
                <FileDropzone disabled={startDocuments.isPending} onFilesSelected={addFiles} />

                {files.length > 0 && (
                  <UploadList
                    label="Files to upload"
                    items={files.map((file, index) => ({
                      id: `${file.name}-${file.size}-${index}`,
                      name: file.name,
                      meta: formatBytes(file.size),
                      action: (
                        <Button
                          variant="destructive-plain"
                          size="sm"
                          disabled={startDocuments.isPending}
                          onClick={() => removeFile(index)}
                        >
                          Remove
                        </Button>
                      ),
                    }))}
                  />
                )}
              </div>

              {isBroker && (
                <div className="border-t border-separator pt-4">
                  <SendToChoice
                    value={sendTo}
                    onChange={setSendTo}
                    insurerIds={insurerIds}
                    onInsurerIdsChange={setInsurerIds}
                  />
                </div>
              )}

              <div className="flex justify-end border-t border-separator pt-4">
                <Button
                  loading={startDocuments.isPending}
                  disabled={files.length === 0 || noInsurerPicked}
                  onClick={handleStartDocuments}
                >
                  Upload documents
                </Button>
              </div>
            </Card>

            {!isBroker && !fromRiskScoring && (
              <p className="text-center text-body text-label-secondary">
                Prefer to key in the Vehicle Schedule and Claims Experience yourself?{" "}
                <button
                  type="button"
                  onClick={handleManualEntry}
                  disabled={startManual.isPending}
                  className="font-medium text-accent-text hover:underline disabled:opacity-50"
                >
                  {startManual.isPending ? "Starting…" : "Enter details manually"}
                </button>
              </p>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
