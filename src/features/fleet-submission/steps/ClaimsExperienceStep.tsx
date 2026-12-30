import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Card } from "@/components/Card";
import { SectionTitle } from "@/components/Heading";
import { ClipboardList } from "lucide-react";
import { Button } from "@/components/Button";
import { Alert } from "@/components/Alert";
import { Modal, ModalActions } from "@/components/Modal";
import { TextField } from "@/components/TextField";
import { Spinner } from "@/components/Spinner";
import { EmptyState } from "@/components/EmptyState";
import { getErrorMessage } from "@/lib/errors";
import { formatCurrency, formatDate } from "@/lib/utils";
import { useClaimsExperiencePeriods, useCreateClaimsExperiencePeriod } from "@/features/fleet-submission/hooks/useClaimsExperiencePeriods";
import {
  CCE_PERIOD_FORM_DEFAULTS,
  ccePeriodFormSchema,
  type CcePeriodFormValues,
} from "@/features/fleet-submission/ccePeriodSchema";

function AddPeriodModal({
  submissionId,
  open,
  onClose,
}: {
  submissionId: string;
  open: boolean;
  onClose: () => void;
}) {
  const createPeriod = useCreateClaimsExperiencePeriod(submissionId);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CcePeriodFormValues>({
    resolver: zodResolver(ccePeriodFormSchema),
    defaultValues: CCE_PERIOD_FORM_DEFAULTS,
  });

  const handleClose = () => {
    reset(CCE_PERIOD_FORM_DEFAULTS);
    createPeriod.reset();
    onClose();
  };

  return (
    <Modal open={open} onClose={handleClose} title="Add claims experience period" size="xl">
      <form
        noValidate
        className="space-y-5"
        onSubmit={handleSubmit((values) => {
          createPeriod.mutate(values, { onSuccess: handleClose });
        })}
      >
        {createPeriod.isError && (
          <Alert tone="danger">
            {getErrorMessage(createPeriod.error, "Could not add this claims experience period.")}
          </Alert>
        )}

        <div>
          <h3 className="mb-2 text-footnote font-semibold uppercase tracking-wide text-label-secondary">
            Policy period
          </h3>
          <div className="grid grid-cols-3 gap-4">
            <TextField
              label="Start date"
              type="date"
              error={errors.policy_period_start?.message}
              {...register("policy_period_start")}
            />
            <TextField
              label="End date"
              type="date"
              error={errors.policy_period_end?.message}
              {...register("policy_period_end")}
            />
            <TextField
              label="Accounting year"
              type="number"
              error={errors.accounting_year?.message}
              {...register("accounting_year")}
            />
          </div>
        </div>

        <div>
          <h3 className="mb-2 text-footnote font-semibold uppercase tracking-wide text-label-secondary">
            Exposure &amp; claim counts
          </h3>
          <div className="grid grid-cols-3 gap-4">
            <TextField
              label="Vehicle-years"
              type="number"
              step="0.01"
              error={errors.vehicle_years?.message}
              {...register("vehicle_years")}
            />
            <TextField
              label="Total number of claims"
              type="number"
              {...register("total_number_of_claims")}
            />
            <TextField
              label="Windscreen + nil claims"
              type="number"
              {...register("number_of_ws_and_nil_claims")}
            />
          </div>
        </div>

        <div>
          <h3 className="mb-2 text-footnote font-semibold uppercase tracking-wide text-label-secondary">
            Claims paid (£)
          </h3>
          <div className="grid grid-cols-3 gap-4">
            <TextField label="AD" type="number" {...register("amount_claims_paid_ad")} />
            <TextField label="Fire &amp; Theft" type="number" {...register("amount_claims_paid_ft")} />
            <TextField label="Third party" type="number" {...register("amount_claims_paid_tp")} />
          </div>
        </div>

        <div>
          <h3 className="mb-2 text-footnote font-semibold uppercase tracking-wide text-label-secondary">
            Claims outstanding
          </h3>
          <div className="grid grid-cols-4 gap-4">
            <TextField label="Count" type="number" {...register("count_claims_outstanding")} />
            <TextField label="AD (£)" type="number" {...register("amount_claims_outstanding_ad")} />
            <TextField label="Fire & Theft (£)" type="number" {...register("amount_claims_outstanding_ft")} />
            <TextField label="Third party (£)" type="number" {...register("amount_claims_outstanding_tp")} />
          </div>
        </div>

        <div>
          <h3 className="mb-2 text-footnote font-semibold uppercase tracking-wide text-label-secondary">
            Your judgement
          </h3>
          <div className="grid grid-cols-3 gap-4">
            <TextField
              label="Claims smoother (£)"
              type="number"
              {...register("claims_smoother")}
            />
            <TextField label="Inflation (%)" type="number" step="0.1" {...register("inflation_percentage")} />
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-body text-label">
                <input type="checkbox" className="size-5 shrink-0 rounded-[6px] accent-accent-fill" {...register("include")} />
                Include this period
              </label>
            </div>
          </div>
          <p className="mt-2 text-footnote text-label-secondary">
            The claims smoother and windscreen/nil-claims count are judgement calls —
            not derived by the API. Excesses (below) are optional.
          </p>
          <div className="mt-3 grid grid-cols-3 gap-4">
            <TextField label="AD excess (£)" type="number" {...register("excess_ad")} />
            <TextField label="Fire & Theft excess (£)" type="number" {...register("excess_ft")} />
            <TextField label="Windscreen excess (£)" type="number" {...register("excess_ws")} />
          </div>
        </div>

        <ModalActions>
          <Button type="button" variant="secondary" onClick={handleClose}>
            Cancel
          </Button>
          <Button type="submit" loading={createPeriod.isPending}>
            Add period
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}

/**
 * Screen 3 (demo guide §6b): one row per policy year — this is the data the price is actually
 * calculated from. `total_claims_cost` is read-only/computed by the API, shown as a sanity-check
 * column, never entered by the user.
 */
export function ClaimsExperienceStep({
  submissionId,
  onAdvance,
}: {
  submissionId: string;
  onAdvance: () => void;
}) {
  const [isAddOpen, setIsAddOpen] = useState(false);
  const periodsQuery = useClaimsExperiencePeriods(submissionId);
  const periods = periodsQuery.data ?? [];

  return (
    <div className="space-y-4">
      <Card>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <SectionTitle icon={ClipboardList} hue="plum">Claims experience (CCE)</SectionTitle>
            <p className="text-body text-label-secondary">
              Add each 12-month Confirmed Claims Experience period.
            </p>
          </div>
          <Button size="sm" onClick={() => setIsAddOpen(true)}>
            + Add period
          </Button>
        </div>

        {periodsQuery.isLoading && (
          <div className="flex justify-center py-10">
            <Spinner label="Loading claims experience…" />
          </div>
        )}

        {periodsQuery.isError && (
          <Alert tone="danger">
            {getErrorMessage(periodsQuery.error, "Could not load claims experience periods.")}
          </Alert>
        )}

        {periodsQuery.isSuccess && periods.length === 0 && (
          <EmptyState
            title="No claims experience periods yet"
            description="Add at least one 12-month period before running the rating calculation."
          />
        )}

        {periodsQuery.isSuccess && periods.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-body">
              <thead className="border-b border-separator text-footnote text-label">
                <tr>
                  <th className="px-4 py-3 font-semibold">Period</th>
                  <th className="px-4 py-3 font-semibold">Accounting year</th>
                  <th className="px-4 py-3 font-semibold">Vehicle-years</th>
                  <th className="px-4 py-3 font-semibold">Claims</th>
                  <th className="px-4 py-3 font-semibold">Total claims cost</th>
                  <th className="px-4 py-3 font-semibold">Included</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-separator">
                {periods.map((period) => (
                  <tr key={period.id}>
                    <td className="px-4 py-3 font-medium text-label">
                      {formatDate(period.policy_period_start)} – {formatDate(period.policy_period_end)}
                    </td>
                    <td className="px-4 py-3 text-label-secondary">{period.accounting_year}</td>
                    <td className="px-4 py-3 text-label-secondary">{period.vehicle_years}</td>
                    <td className="px-4 py-3 text-label-secondary">{period.total_number_of_claims}</td>
                    <td className="px-4 py-3 text-label-secondary">{formatCurrency(period.total_claims_cost)}</td>
                    <td className="px-4 py-3 text-label-secondary">{period.include ? "Yes" : "No"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="flex justify-end">
        <Button disabled={periods.length === 0} onClick={onAdvance}>
          Calculate rating →
        </Button>
      </div>

      <AddPeriodModal
        submissionId={submissionId}
        open={isAddOpen}
        onClose={() => setIsAddOpen(false)}
      />
    </div>
  );
}
