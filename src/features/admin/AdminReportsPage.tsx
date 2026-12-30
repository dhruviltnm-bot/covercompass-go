import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { AdminReportRow, AdminReportType } from "@/api/types";
import { AppShell } from "@/components/layout/AppShell";
import { PageTitle } from "@/components/layout/PageTitle";
import { Spinner } from "@/components/Spinner";
import { Alert } from "@/components/Alert";
import { Select } from "@/components/Select";
import { SegmentedControl } from "@/components/Choice";
import { DataTable, type DataTableColumn } from "@/components/Content";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/utils";
import { PILL } from "@/features/insurer-matching/insurerMatchingModel";
import { usePlatformReports } from "@/features/admin/useBrokerAccounts";
import { accountPath } from "@/features/admin/adminModel";

const TYPE_META: Record<AdminReportType, { label: string; className: string }> = {
  comparison: { label: "Quote comparison", className: "border-sky-200 bg-sky-50 text-sky-800" },
  risk: { label: "Risk report", className: "border-indigo-200 bg-indigo-50 text-indigo-800" },
  vri: { label: "VRI report", className: "border-teal-200 bg-teal-50 text-teal-800" },
};

type Filter = "all" | AdminReportType;

const COLUMNS: DataTableColumn<AdminReportRow>[] = [
  {
    key: "report",
    header: "Report",
    cell: (r) => (
      <div className="flex flex-col gap-1">
        <span className={cn(PILL, "w-fit", TYPE_META[r.type].className)}>{TYPE_META[r.type].label}</span>
        <span className="text-sm text-slate-900">{r.title}</span>
      </div>
    ),
  },
  { key: "client", header: "Client", cell: (r) => <span className="text-sm">{r.client_name}</span> },
  {
    key: "organisation",
    header: "Organisation",
    cell: (r) => (
      <Link to={accountPath(r.organisation_id)} className="text-sm text-sky-700 hover:underline">
        {r.organisation_name}
      </Link>
    ),
  },
  {
    key: "by",
    header: "Prepared by",
    hideBelow: "lg",
    cell: (r) => <span className="text-sm text-slate-700">{r.prepared_by ?? "–"}</span>,
  },
  {
    key: "result",
    header: "Result",
    hideBelow: "md",
    cell: (r) => <span className="text-xs text-slate-700">{r.result ?? "–"}</span>,
  },
  { key: "status", header: "Status", cell: (r) => <span className="text-sm">{r.status}</span> },
  {
    key: "date",
    header: "Date",
    hideBelow: "md",
    cell: (r) => <span className="text-sm text-slate-700">{formatDate(r.created_at)}</span>,
  },
];

/**
 * Every report on the platform (2026-11-18), from the live Cover Compass's Reports tab: quote
 * comparison reports, risk reports and published VRI reports, from every organisation. The
 * reports themselves belong to each organisation, so this lists them; the admin doesn't open them.
 */
export default function AdminReportsPage() {
  const query = usePlatformReports();
  const [type, setType] = useState<Filter>("all");
  const [organisation, setOrganisation] = useState("all");
  const items = useMemo(() => query.data?.items ?? [], [query.data]);
  const organisations = useMemo(
    () => [...new Map(items.map((r) => [r.organisation_id, r.organisation_name])).entries()],
    [items],
  );
  const rows = items.filter(
    (r) => (type === "all" || r.type === type) && (organisation === "all" || r.organisation_id === organisation),
  );
  const count = (t: AdminReportType) => items.filter((r) => r.type === t).length;

  return (
    <AppShell title="Reports">
      <div className="flex flex-col gap-6">
        <PageTitle
          title="Reports"
          description="Every quote comparison, risk report and published VRI across the platform. Each report stays with its organisation: open the organisation to see who's there."
        />
        {query.isLoading && <Spinner label="Loading reports…" />}
        {query.isError && <Alert tone="danger">{getErrorMessage(query.error, "Could not load the reports.")}</Alert>}
        {query.data && (
          <>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <SegmentedControl<Filter>
                label="Report type"
                value={type}
                onValueChange={setType}
                options={[
                  { value: "all", label: `All (${items.length})` },
                  { value: "comparison", label: `Comparisons (${count("comparison")})` },
                  { value: "risk", label: `Risk (${count("risk")})` },
                  { value: "vri", label: `VRI (${count("vri")})` },
                ]}
              />
              <Select
                label="Organisation"
                hideLabel
                value={organisation}
                onChange={(e) => setOrganisation(e.target.value)}
                options={[
                  { value: "all", label: "All organisations" },
                  ...organisations.map(([id, name]) => ({ value: id, label: name })),
                ]}
                containerClassName="w-64"
              />
            </div>
            <DataTable
              caption="Reports across the platform"
              columns={COLUMNS}
              rows={rows}
              rowKey={(r) => `${r.type}:${r.id}`}
              empty={<p className="p-6 text-sm text-slate-500">No reports match.</p>}
            />
          </>
        )}
      </div>
    </AppShell>
  );
}
