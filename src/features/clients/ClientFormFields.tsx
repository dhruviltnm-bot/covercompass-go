import type { ReactNode } from "react";
import { TextField } from "@/components/TextField";
import { TextArea } from "@/components/TextArea";
import { Select } from "@/components/Select";
import {
  INDUSTRY_OPTIONS,
  REVENUE_BAND_OPTIONS,
  type ClientForm,
} from "@/features/clients/clientModel";

const YES_NO = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-4">
      <legend className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{title}</legend>
      {children}
    </fieldset>
  );
}

/**
 * Every client field (2026-11-11), in the existing Cover Compass Add Client order. Shared by Add
 * Client and the client details page's edit mode (`ClientDetailPage`).
 */
export function ClientFormFields({
  form,
  onChange,
  nameError,
}: {
  form: ClientForm;
  onChange: (field: keyof ClientForm, value: string) => void;
  nameError?: string;
}) {
  const bind = (field: keyof ClientForm) => ({
    value: form[field],
    onChange: (e: { target: { value: string } }) => onChange(field, e.target.value),
  });

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Group title="Client">
        <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
          <TextField label="Client reference" placeholder="CR-10234" {...bind("client_reference")} />
          <TextField label="Client name" required placeholder="ABC Corporation Ltd" error={nameError} {...bind("client_name")} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Industry" placeholder="Select industry" options={INDUSTRY_OPTIONS} {...bind("industry")} />
          <Select label="Revenue band" placeholder="Select revenue band" options={REVENUE_BAND_OPTIONS} {...bind("revenue_band")} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Employee count" inputMode="numeric" placeholder="50" {...bind("employee_count")} />
          <TextField label="Geographies" placeholder="UK, EU, US, ROW" helperText="Separate with commas." {...bind("geographies")} />
        </div>
        <TextField
          label="Coverage requirements"
          placeholder="Public Liability, Employers Liability, Professional Indemnity"
          helperText="Separate with commas."
          {...bind("coverage_requirements")}
        />
      </Group>

      <Group title="Contact and organisation">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Contact email" type="email" placeholder="contact@client.com" {...bind("contact_email")} />
          <TextField label="Contact phone" type="tel" placeholder="+44 20 1234 5678" {...bind("contact_phone")} />
        </div>
        <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
          <TextField label="Main address" placeholder="123 Business Street, London" {...bind("main_address")} />
          <TextField label="Postcode" placeholder="SW1A 1AA" {...bind("postcode")} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Date established" type="date" {...bind("date_established")} />
          <TextField label="Organisation type" placeholder="Ltd, PLC, Partnership, etc." {...bind("organisation_type")} />
        </div>
        <TextField label="Website" type="url" placeholder="https://www.client.com" {...bind("website")} />
      </Group>

      <Group title="Financials (£)">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Total revenue (£)" inputMode="numeric" placeholder="5000000" {...bind("total_revenue")} />
          <TextField label="Total wage roll (£)" inputMode="numeric" placeholder="2500000" {...bind("wage_roll")} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Buildings / property sum insured (£)"
            inputMode="numeric"
            placeholder="1000000"
            {...bind("buildings_property_sum")}
          />
          <TextField label="Machinery value (£)" inputMode="numeric" placeholder="500000" {...bind("machinery_value")} />
        </div>
      </Group>

      <Group title="Current insurance">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Policy renewal date" type="date" {...bind("renewal_date")} />
          <TextField label="Current broker" placeholder="Broker name" {...bind("current_broker")} />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField label="Current premium total (£)" inputMode="numeric" placeholder="25000" {...bind("current_premium_total")} />
          <Select label="Claims free?" placeholder="Not known" options={YES_NO} {...bind("claims_free")} />
          <Select label="Sells in the US?" placeholder="Not known" options={YES_NO} {...bind("sells_in_us")} />
        </div>
        <TextArea label="Recent claims details" rows={2} placeholder="Date, what happened and the amount" {...bind("recent_claims_details")} />
      </Group>

      <TextArea containerClassName="lg:col-span-2" label="Notes" rows={3} placeholder="Additional notes about the client…" {...bind("notes")} />
    </div>
  );
}
