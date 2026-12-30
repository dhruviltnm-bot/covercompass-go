import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Card } from "@/components/Card";
import { TextField } from "@/components/TextField";
import { Select } from "@/components/Select";
import { Button } from "@/components/Button";
import { Callout } from "@/components/Content";
import { SectionTitle } from "@/components/Heading";
import { ArrowRight, Building2, Contact, type LucideIcon } from "lucide-react";
import { cx } from "@/lib/utils";
import {
  companyDetailsSchema,
  type CompanyDetailsFormValues,
  type CompanyDetailsSubmission,
} from "@/features/fleet-submission/companyDetailsSchema";

export interface BrokerOption {
  id: string;
  name: string;
  /** The broker's firm (`Broker.company_name`), shown after the name in the picker. */
  companyName: string | null;
  /** Which underlying `Submission` field this option resolves to on submit — see `companyDetailsSchema.ts`. */
  kind: "user" | "contact";
}

/**
 * First screen of every role's "Get New Quote" flow. A Broker sees the original "Who is this
 * quote for?" step unchanged (`brokerOptions` is `undefined` — see `NewFleetSubmissionPage`'s
 * `canInviteBroker` gate) — the organisation fields stay optional, "Skip" always works.
 *
 * A Company Admin/Underwriter instead sees "Select Broker" first: they're creating this quote
 * *for* a broker, so one must be chosen before they can proceed — there's no "Myself"/self-assign
 * option here, since the point of this screen for these roles is picking who the quote is on
 * behalf of. `brokerOptions` is a **single combined list** (`useCompanyBrokers`,
 * `src/features/brokers/`) — real login-capable broker `User`s and Broker Directory contacts
 * together, exactly one "Broker" picker rather than two separate ones (2026-09-11: reverted an
 * earlier split into a separate "Broker Directory" picker/screen, which the project owner found
 * confusing next to the existing one — see that hook's own doc comment). Each option carries
 * which underlying field it resolves to (`kind`); `handleFormSubmit`/`handleSkip` below emit
 * exactly one of `brokerId`/`brokerContactId`, never both.
 *
 * "Add Broker" is offered inline to whoever can reach this picker at all (`canInviteBroker` —
 * Company Admin **or** Underwriter; confirmed 2026-09-11 that create on the Broker Directory
 * resource itself now allows Underwriter too, not just Company Admin/Super Admin). The
 * "ask a Company Admin" empty-state copy below is a defensive fallback for a stricter gate this
 * component doesn't itself assume — not reachable via any current caller, since
 * `NewFleetSubmissionPage` already only passes `brokerOptions` under the same `canInviteBroker`
 * check.
 */
export function CompanyDetailsStep({
  onSubmit,
  brokerOptions,
}: {
  onSubmit: (values: CompanyDetailsSubmission) => void;
  brokerOptions?: BrokerOption[];
}) {
  const requiresBroker = brokerOptions !== undefined;

  const {
    register,
    handleSubmit,
    control,
    getValues,
    formState: { errors },
  } = useForm<CompanyDetailsFormValues>({
    resolver: zodResolver(companyDetailsSchema),
    defaultValues: { brokerOptionId: "" },
  });

  const selectedBrokerOptionId = useWatch({ control, name: "brokerOptionId" });
  const canProceed = !requiresBroker || Boolean(selectedBrokerOptionId);

  const resolveBrokerSelection = (optionId: string | undefined): Pick<CompanyDetailsSubmission, "brokerId" | "brokerContactId"> => {
    if (!optionId) return {};
    const option = brokerOptions?.find((o) => o.id === optionId);
    if (!option) return {};
    return option.kind === "user" ? { brokerId: option.id } : { brokerContactId: option.id };
  };

  const handleSkip = () => {
    onSubmit({
      organisationName: undefined,
      organisationReference: undefined,
      ...resolveBrokerSelection(getValues("brokerOptionId") || undefined),
    });
  };

  // react-hook-form seeds unfilled fields as "" (the `brokerOptionId` default above, in
  // particular) — normalize to undefined before resolving so an empty string never reaches the
  // create-submission payload, where the backend's UUID validation rejects it outright rather
  // than treating it as "not provided".
  const handleFormSubmit = (values: CompanyDetailsFormValues) => {
    onSubmit({
      organisationName: values.organisationName || undefined,
      organisationReference: values.organisationReference || undefined,
      ...resolveBrokerSelection(values.brokerOptionId || undefined),
    });
  };

  if (requiresBroker && brokerOptions.length === 0) {
    return (
      <>
        <Card className="flex flex-col gap-4 md:p-6">
          <SectionTitle icon={Contact} hue="plum">Select broker</SectionTitle>
          <Callout
            tone="orange"
            title="No brokers set up yet"
          >
            Invite a broker in Team and Permissions before you can create a submission on their behalf.
          </Callout>
        </Card>
      </>
    );
  }

  return (
    <>
      <Card className="flex flex-col gap-6 md:p-7">
        <StepHeading
          icon={requiresBroker ? Contact : Building2}
          hue="plum"
          title={requiresBroker ? "Select broker" : "Who is this quote for?"}
          description={
            requiresBroker
              ? "Choose the broker you're creating this quote for. You won't be able to continue until one is selected."
              : "Tell us a little about the business being insured, or skip this and we'll pick it up from the documents you upload."
          }
        />

        <form onSubmit={handleSubmit(handleFormSubmit)} className="flex flex-col gap-6" noValidate>
          {requiresBroker && (
            <div className="rounded-card border border-separator bg-bg-elevated p-5">
              <Select
                label="Broker"
                required
                placeholder="Choose a broker…"
                error={errors.brokerOptionId?.message}
                options={brokerOptions.map((broker) => ({
                  value: broker.id,
                  label: broker.companyName?.trim()
                    ? `${broker.name} — ${broker.companyName.trim()}`
                    : broker.name,
                }))}
                {...register("brokerOptionId")}
              />
            </div>
          )}
          {/* Its own heading when the broker comes first (2026-11-04 mock-up). The mock-up's
              "Company information" is "Business information" here: CLAUDE.md §5, never
              "Company" in the UI. */}
          {requiresBroker && (
            <StepHeading
              icon={Building2}
              hue="accent"
              title="Business information"
              description="Provide the details of the business being insured, or skip this and we'll pick them up from the documents."
            />
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Company Name"
              placeholder="e.g. Ridgeway Transport Ltd"
              error={errors.organisationName?.message}
              {...register("organisationName")}
            />
            {/* "Company Reg No" (project owner, 2026-11-12; CLAUDE.md §5).
                It's sent as `insured_company_number`, which risk scoring keys in as Q6 (company
                registration number). Labelled "Business reference" before, so people typed their
                own reference here and it became Q6's answer. */}
            <TextField
              label="Company Reg No"
              placeholder="e.g. 05138719"
              error={errors.organisationReference?.message}
              {...register("organisationReference")}
            />
          </div>
          <div className="flex justify-end gap-3 border-t border-separator pt-4">
            <Button type="button" variant="secondary" onClick={handleSkip} disabled={!canProceed}>
              Skip
            </Button>
            <Button type="submit" disabled={!canProceed}>
              Continue <ArrowRight aria-hidden />
            </Button>
          </div>
        </form>
      </Card>
    </>
  );
}

const HEADING_HUES = {
  plum: "bg-tint-spot-plum text-spot-plum-text ring-spot-plum/25",
  accent: "bg-tint-accent text-accent-text ring-accent/25",
};

/** A section of this step: its glyph in a rounded square, the title and a line under it (2026-11-04 mock-up). */
export function StepHeading({
  icon: Icon,
  hue,
  title,
  description,
}: {
  icon: LucideIcon;
  hue: keyof typeof HEADING_HUES;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-3.5">
      <span
        aria-hidden
        className={cx("flex size-10 shrink-0 items-center justify-center rounded-control ring-1 ring-inset", HEADING_HUES[hue])}
      >
        <Icon className="size-5" strokeWidth={2} />
      </span>
      <div className="min-w-0">
        <h2 className="text-title-3 font-semibold text-label">{title}</h2>
        <p className="mt-0.5 text-body text-label-secondary">{description}</p>
      </div>
    </div>
  );
}
