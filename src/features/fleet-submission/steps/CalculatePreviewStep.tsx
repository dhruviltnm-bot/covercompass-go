import { useState } from "react";
import { Card } from "@/components/Card";
import { KeyFigure, SectionTitle, SpotlightCard, type Hue } from "@/components/Heading";
import { StatusPill } from "@/components/StatusPill";
import { Calculator, PoundSterling, Truck } from "lucide-react";

const RPV_HUES: Hue[] = ["accent", "teal", "plum", "coral"];
import { Button } from "@/components/Button";
import { Alert } from "@/components/Alert";
import { TextField } from "@/components/TextField";
import { Spinner } from "@/components/Spinner";
import { EmptyState } from "@/components/EmptyState";
import { getErrorMessage } from "@/lib/errors";
import { formatCurrency, formatDateTime, formatPercent } from "@/lib/utils";
import {
  useLatestFleetRatingCalculation,
  useRunFleetRatingCalculation,
} from "@/features/fleet-submission/hooks/useFleetRatingCalculation";
import { useSelectAiReview } from "@/features/submission-workspace/hooks/useReportWorkflow";

function formatCellValue(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "number") {
    return Number.isInteger(value) ? value.toLocaleString("en-GB") : formatCurrency(value);
  }
  return String(value);
}

/**
 * Screen 4 (demo guide §6b): "preview the price" moment before committing to a report. The
 * calculation is synchronous (no polling, unlike AI analysis) — a brief spinner then the result
 * renders directly from the POST response. `result_snapshot`'s exact per-category row shape isn't
 * documented anywhere in this repo (see the note on `FleetRatingResultSnapshot`, api/types.ts), so
 * the RPV categories table below renders whatever columns the engine actually returns rather than
 * guessing field names.
 */
export function CalculatePreviewStep({
  submissionId,
  onReportCreated,
  onAdvanceToRiskScoring,
}: {
  submissionId: string;
  onReportCreated: () => void;
  /** Risk Scoring portal, `risk_scoring_required` only (demo guide §6b Screen 4): replaces Create
   * report with "Next: Risk Scoring" — the report is created at the end of that step instead. */
  onAdvanceToRiskScoring?: () => void;
}) {
  const [overrideCcpv, setOverrideCcpv] = useState("");
  const [vehiclesOnCce, setVehiclesOnCce] = useState("");
  const [commercialDiscountPct, setCommercialDiscountPct] = useState("");
  const [iptPct, setIptPct] = useState("");

  const latestQuery = useLatestFleetRatingCalculation(submissionId);
  const runCalculation = useRunFleetRatingCalculation(submissionId);
  const selectAiReview = useSelectAiReview(submissionId);

  const calculation = latestQuery.data ?? null;
  const fleetRating = calculation?.result_snapshot.fleet_rating;
  const rpv = calculation?.result_snapshot.rpv_apportionment;
  const invoice = calculation?.result_snapshot.invoice;
  const headlineRate = fleetRating?.override_variant?.rate_required_excl_ipt;
  const categories = rpv?.categories ?? null;
  const categoryColumns = categories && categories.length > 0 ? Object.keys(categories[0]) : [];

  const handleCalculate = () => {
    runCalculation.mutate({
      override_ccpv_input: overrideCcpv ? Number(overrideCcpv) : 0,
      number_of_vehicles_on_cce: vehiclesOnCce ? Number(vehiclesOnCce) : null,
      // The API takes a fraction (0.1 for 10%), not a 0-100 number (demo guide §6a, added
      // 2026-08-04) — the two percentage fields below are entered as 0-100 for a more natural
      // underwriter input, so divide by 100 here rather than asking for a fraction on screen.
      commercial_discount_percentage: commercialDiscountPct ? Number(commercialDiscountPct) / 100 : 0,
      ipt_percentage: iptPct ? Number(iptPct) / 100 : 0,
    });
  };

  const handleCreateReport = () => {
    if (!calculation?.ai_review_id) return;
    selectAiReview.mutate(calculation.ai_review_id, { onSuccess: onReportCreated });
  };

  return (
    <div className="space-y-4">
      <Card className="space-y-4">
        <div>
          <SectionTitle icon={Calculator} hue="teal">Calculate &amp; preview</SectionTitle>
          <p className="text-body text-label-secondary">
            Runs the deterministic fleet-rating engine against everything entered so far. Nothing
            is overwritten — every calculation is kept as its own immutable snapshot.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <TextField
            label="Override CCPV (optional)"
            type="number"
            placeholder="Leave blank to use the calculated CCPV"
            value={overrideCcpv}
            onChange={(e) => setOverrideCcpv(e.target.value)}
          />
          <TextField
            label="Number of vehicles on CCE (optional)"
            type="number"
            placeholder="Leave blank to use the Vehicle Schedule count"
            value={vehiclesOnCce}
            onChange={(e) => setVehiclesOnCce(e.target.value)}
          />
          <TextField
            label="Commercial discount (%, optional)"
            type="number"
            step="0.1"
            placeholder="Leave blank for 0% — no confirmed client figure yet"
            value={commercialDiscountPct}
            onChange={(e) => setCommercialDiscountPct(e.target.value)}
          />
          <TextField
            label="Insurance Premium Tax (%, optional)"
            type="number"
            step="0.1"
            placeholder="Leave blank for 0% — no confirmed client figure yet"
            value={iptPct}
            onChange={(e) => setIptPct(e.target.value)}
          />
        </div>

        {runCalculation.isError && (
          <Alert tone="danger">
            {getErrorMessage(runCalculation.error, "Could not run the rating calculation.")}
          </Alert>
        )}

        <div className="flex justify-end">
          <Button loading={runCalculation.isPending} onClick={handleCalculate}>
            {calculation ? "Recalculate" : "Calculate rating"}
          </Button>
        </div>
      </Card>

      {latestQuery.isLoading && (
        <Card>
          <Spinner label="Checking for a previous calculation…" />
        </Card>
      )}

      {!calculation && !latestQuery.isLoading && !runCalculation.isPending && (
        <EmptyState title="No calculation yet" description="Click Calculate rating above to see a price preview." />
      )}

      {calculation && (
        <SpotlightCard hue="teal" className="flex flex-col gap-6 md:p-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-col gap-1">
              <StatusPill status={null} tone="info" label="Indicative" />
              <p className="text-footnote font-semibold text-spot-teal-text">Rate required (excl. IPT)</p>
              <p className="text-large-title text-label tabular">{formatCurrency(headlineRate ?? null)}</p>
            </div>
            <p className="text-footnote text-label-secondary">Calculated {formatDateTime(calculation.calculated_at)}</p>
          </div>

          {rpv?.base_rpv && (
            <div>
              <h3 className="mb-2 text-footnote font-semibold uppercase text-label">Base RPV by cover</h3>
              <dl className="grid grid-cols-2 gap-2 md:grid-cols-4">
                {Object.entries(rpv.base_rpv).map(([cover, value], index) => (
                  <KeyFigure key={cover} label={cover} icon={Truck} hue={RPV_HUES[index % RPV_HUES.length]}>
                    {String(value)}
                  </KeyFigure>
                ))}
              </dl>
            </div>
          )}

          {categories && categories.length > 0 && (
            <div>
              <h3 className="mb-2 text-footnote font-semibold uppercase text-label">
                RPV apportionment
              </h3>
              <div className="overflow-x-auto rounded-control border border-separator">
                <table className="w-full text-left text-body">
                  <thead className="border-b border-separator text-footnote text-label">
                    <tr>
                      {categoryColumns.map((column) => (
                        <th key={column} className="px-4 py-2 font-semibold">
                          {column.replace(/_/g, " ")}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-separator">
                    {categories.map((row, index) => (
                      <tr key={index}>
                        {categoryColumns.map((column) => (
                          <td key={column} className="px-4 py-2 text-label-secondary">
                            {formatCellValue(row[column])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {rpv?.advisory_total_premium != null && (
            <dl>
              <KeyFigure label="Advisory total premium" icon={PoundSterling} hue="plum">
                {formatCurrency(rpv.advisory_total_premium)}
              </KeyFigure>
            </dl>
          )}

          {invoice && (
            <div>
              <h3 className="mb-2 text-footnote font-semibold uppercase text-label">
                Quotation
              </h3>
              <table className="w-full overflow-hidden rounded-control border border-separator text-body [border-collapse:separate] [border-spacing:0]">
                <tbody>
                  {invoice.calculated_gwp != null && (
                    <tr>
                      <td className="border-b border-separator px-3 py-2 text-label">
                        Calculated GWP
                      </td>
                      <td className="border-b border-separator px-3 py-2 text-right font-medium text-label">
                        {formatCurrency(invoice.calculated_gwp)}
                      </td>
                    </tr>
                  )}
                  {invoice.commercial_discount_amount != null && (
                    <tr>
                      <td className="border-b border-separator px-3 py-2 text-label">
                        Commercial discount
                      </td>
                      <td className="border-b border-separator px-3 py-2 text-right font-medium text-green-text">
                        −{formatCurrency(invoice.commercial_discount_amount)}
                      </td>
                    </tr>
                  )}
                  {invoice.discounted_gwp != null && (
                    <tr>
                      <td className="border-b border-separator px-3 py-2 font-semibold text-label">
                        Discounted GWP
                      </td>
                      <td className="border-b border-separator px-3 py-2 text-right font-semibold text-label">
                        {formatCurrency(invoice.discounted_gwp)}
                      </td>
                    </tr>
                  )}
                  {invoice.ipt_amount != null && (
                    <tr>
                      <td className="border-b border-separator px-3 py-2 text-label">
                        Insurance Premium Tax
                      </td>
                      <td className="border-b border-separator px-3 py-2 text-right font-medium text-label">
                        +{formatCurrency(invoice.ipt_amount)}
                      </td>
                    </tr>
                  )}
                  {invoice.total_payable != null && (
                    <tr>
                      <td className="px-3 py-2 text-title-3 font-bold text-label">Total payable</td>
                      <td className="px-3 py-2 text-right text-title-3 font-bold text-blue-900">
                        {formatCurrency(invoice.total_payable)}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
              {invoice.rate_adequacy != null && (
                <p className="mt-2 text-footnote text-label-secondary">
                  Rate adequacy: {formatPercent(invoice.rate_adequacy)}
                </p>
              )}
            </div>
          )}

          {selectAiReview.isError && (
            <Alert tone="danger">
              {getErrorMessage(selectAiReview.error, "Could not create a report from this calculation.")}
            </Alert>
          )}

          <div className="flex justify-end">
            {onAdvanceToRiskScoring ? (
              <Button onClick={onAdvanceToRiskScoring}>Next: Risk Scoring →</Button>
            ) : (
              <Button
                loading={selectAiReview.isPending}
                disabled={!calculation.ai_review_id}
                onClick={handleCreateReport}
              >
                Create report →
              </Button>
            )}
          </div>
        </SpotlightCard>
      )}
    </div>
  );
}
