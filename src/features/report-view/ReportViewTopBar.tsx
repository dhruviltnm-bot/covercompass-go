import { useNavigate } from "react-router-dom";
import { Download, FileStack, FileText, Receipt } from "lucide-react";
import { Button } from "@/components/Button";
import { SegmentedControl } from "@/components/Choice";
import { StatusPill } from "@/components/StatusPill";
import { BackLink } from "@/components/layout/BackLink";
import { lastSubmissionList } from "@/lib/lastSubmissionList";

type ReportTab = "full" | "short" | "client-quote";

const TABS: { key: ReportTab; label: string; icon: typeof FileText; path: (submissionId: string) => string }[] = [
  { key: "short", label: "Short Report", icon: FileText, path: (id) => `/submissions/${id}/report/short` },
  { key: "full", label: "Full Report", icon: FileStack, path: (id) => `/submissions/${id}/report` },
  { key: "client-quote", label: "Client Quote", icon: Receipt, path: (id) => `/submissions/${id}/report/client-quote` },
];

/**
 * Shared navigation bar for the three report views (Full/Short/Client Quote), so switching
 * between them — and getting back to the dashboard — is always in the same place regardless of
 * which one a user lands on first. Replaces each page's own bespoke "Back to X" link.
 *
 * Since 2026-11-02 it follows the reference project's detail-page chrome: a "‹ Dashboard" back link,
 * then the report views as a `SegmentedControl` (the raised white pill on a tinted track) with the
 * download action on the right.
 *
 * A Broker only ever has one report view (the Client Quote — see each page's own Broker
 * redirect/gating), so the segmented tab switcher is hidden for them entirely rather than
 * showing a single, pointless tab.
 *
 * Download PDF is always rendered (not conditionally shown/hidden) so its position never jumps
 * and it's always obvious it exists — but stays disabled with an explanatory tooltip until the
 * report is actually published, since a draft can't be printed as a final document.
 */
export function ReportViewTopBar({
  submissionId,
  active,
  isBroker,
  brokerLabel = "Broker Report",
  isPublished,
  onDownload,
}: {
  submissionId: string;
  active: ReportTab;
  isBroker: boolean;
  /** Static label shown in place of the tab switcher for a Broker, who only ever has this one view. */
  brokerLabel?: string;
  isPublished: boolean;
  onDownload: () => void;
}) {
  const navigate = useNavigate();
  const backTo = lastSubmissionList(isBroker);

  return (
    <div className="mb-6 flex flex-col gap-4 print:hidden">
      <BackLink label={backTo.label} onClick={() => navigate(backTo.to)} />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {isBroker ? (
          <StatusPill status={null} tone="info" label={brokerLabel} />
        ) : (
          <SegmentedControl
            label="Report view"
            value={active}
            onValueChange={(key) => {
              const tab = TABS.find((t) => t.key === key);
              if (tab) navigate(tab.path(submissionId));
            }}
            options={TABS.map((tab) => ({
              value: tab.key,
              label: (
                <>
                  <tab.icon className="size-4" strokeWidth={1.75} aria-hidden />
                  {tab.label}
                </>
              ),
            }))}
          />
        )}
        <Button
          onClick={onDownload}
          disabled={!isPublished}
          title={isPublished ? undefined : "Publish the report first to enable the PDF download."}
          leadingIcon={<Download aria-hidden />}
          className="self-start sm:self-auto"
        >
          Download
        </Button>
      </div>
    </div>
  );
}
