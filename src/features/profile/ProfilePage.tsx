import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  ArrowLeftRight,
  Building2,
  FileCheck2,
  Gauge,
  ImageUp,
  KeyRound,
  Mail,
  Trash2,
  UserRound,
  Users,
} from "lucide-react";
import { LOGO_TYPES, LogoError, logoFromFile } from "@/lib/logoImage";
import { AppShell } from "@/components/layout/AppShell";
import { PageTitle } from "@/components/layout/PageTitle";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import { TextField } from "@/components/TextField";
import { TextArea } from "@/components/TextArea";
import { SectionTitle } from "@/components/Heading";
import { Select } from "@/components/Select";
import { MultiSelectField, SelectWithOther } from "@/components/PickField";
import { SPECIALISMS, departmentsFor, jobTitlesFor } from "@/lib/profileOptions";
import { useToast } from "@/components/toastContext";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime } from "@/lib/utils";
import type { BrokerProfile, CompanyDetails } from "@/api/types";
import {
  COUNTRIES,
  UNITED_KINGDOM,
  companyDetailsErrors,
  normaliseCompanyDetails,
} from "@/lib/companyDetails";
import { useIsAccountOwner, useMyAccess } from "@/auth/useAccess";
import { useMyProfile, useUpdateMyProfile } from "@/features/profile/useProfile";
import { ChangePasswordModal } from "@/features/profile/ChangePasswordModal";

const STATS: {
  key: keyof BrokerProfile["stats"];
  label: string;
  icon: typeof Users;
  caption: string;
}[] = [
  { key: "clients", label: "Clients", icon: Users, caption: "In Client Management" },
  {
    key: "comparisons",
    label: "Quote comparisons",
    icon: ArrowLeftRight,
    caption: "Started by you",
  },
  { key: "risk_scores", label: "Risk scores", icon: Gauge, caption: "Started by you" },
  { key: "fact_finders", label: "Fact finders", icon: FileCheck2, caption: "Started by you" },
  { key: "emails_sent", label: "Emails", icon: Mail, caption: "Written by you" },
];

type CompanyForm = Record<keyof CompanyDetails, string>;

/** The country list, plus a saved country that isn't on it, so it still shows. */
function countryOptions(current: string) {
  const names = current && !COUNTRIES.includes(current) ? [...COUNTRIES, current] : COUNTRIES;
  return names.map((name) => ({ value: name, label: name }));
}

interface Form {
  organisation_name: string;
  company: CompanyForm;
  first_name: string;
  last_name: string;
  job_title: string;
  department: string;
  phone: string;
  bio: string;
  specialisms: string[];
}

function formFrom(profile: BrokerProfile): Form {
  return {
    organisation_name: profile.organisation_name ?? "",
    company: {
      registration_number: profile.company_details?.registration_number ?? "",
      vat_number: profile.company_details?.vat_number ?? "",
      address_line_1: profile.company_details?.address_line_1 ?? "",
      address_line_2: profile.company_details?.address_line_2 ?? "",
      town: profile.company_details?.town ?? "",
      county: profile.company_details?.county ?? "",
      postcode: profile.company_details?.postcode ?? "",
      country: profile.company_details?.country ?? UNITED_KINGDOM,
      phone: profile.company_details?.phone ?? "",
      website: profile.company_details?.website ?? "",
      logo: profile.company_details?.logo ?? "",
    },
    first_name: profile.first_name,
    last_name: profile.last_name,
    job_title: profile.job_title,
    department: profile.department ?? "",
    phone: profile.phone ?? "",
    bio: profile.bio ?? "",
    specialisms: profile.specialisms,
  };
}

/**
 * `/profile` (2026-11-17), from the original Cover Compass's broker profile: your details, the
 * areas you specialise in, and figures from your work. Change password is here and in the profile menu.
 */
export default function ProfilePage() {
  const query = useMyProfile();
  const update = useUpdateMyProfile();
  const showToast = useToast();
  const [form, setForm] = useState<Form | null>(null);
  const [tried, setTried] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  const profile = query.data;
  const isOwner = useIsAccountOwner();
  const firmType = useMyAccess().data?.firm_type ?? "broker";
  /** Company fields are read-only for everyone but the account owner. */
  const companyLock = isOwner ? {} : { readOnly: true, disabled: true };
  useEffect(() => {
    if (profile && !form) setForm(formFrom(profile));
  }, [profile, form]);

  const set = <K extends keyof Form>(key: K, value: Form[K]) =>
    setForm((f) => (f ? { ...f, [key]: value } : f));
  const setCompany = (key: keyof CompanyDetails, value: string) =>
    setForm((f) => (f ? { ...f, company: { ...f.company, [key]: value } } : f));

  const companyErrors = form && isOwner ? companyDetailsErrors(form.company) : {};
  const errors: Partial<Record<keyof CompanyDetails | keyof Form, string>> = form
    ? {
        ...companyErrors,
        organisation_name:
          !isOwner || form.organisation_name.trim() ? undefined : "Enter your company's name.",
        first_name: form.first_name.trim() ? undefined : "Enter your first name.",
        last_name: form.last_name.trim() ? undefined : "Enter your last name.",
        job_title: form.job_title.trim() ? undefined : "Enter your job title.",
      }
    : {};
  const dirty = Boolean(
    profile && form && JSON.stringify(formFrom(profile)) !== JSON.stringify(form),
  );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (!form || Object.values(errors).some(Boolean)) return;
    const { company, ...rest } = form;
    update.mutate(
      {
        ...rest,
        organisation_name: isOwner ? form.organisation_name : undefined,
        company_details: isOwner ? normaliseCompanyDetails(company) : undefined,
        department: form.department.trim() || null,
        phone: form.phone || null,
        bio: form.bio || null,
      },
      {
        onSuccess: (saved) => {
          setForm(formFrom(saved));
          setTried(false);
          showToast("Profile saved");
        },
      },
    );
  };

  return (
    <AppShell title="My profile">
      <div className="flex flex-col gap-6">
        <PageTitle
          title="My profile"
          description="Your own details as your team sees them, your organisation's registered details, and a summary of your work."
          actions={
            <Button
              variant="secondary"
              leadingIcon={<KeyRound aria-hidden />}
              onClick={() => setChangingPassword(true)}
            >
              Change password
            </Button>
          }
        />

        {query.isLoading && <Spinner label="Loading your profile…" />}
        {query.isError && (
          <Alert tone="danger">
            {getErrorMessage(query.error, "Could not load your profile.")}
          </Alert>
        )}

        {profile && (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {STATS.map(({ key, label, icon: Icon, caption }) => (
              <li key={key} className="rounded-xl border border-slate-200 bg-white p-4">
                <span className="flex items-center gap-2 text-xs font-medium text-slate-500">
                  <Icon className="size-4 text-accent-text" aria-hidden /> {label}
                </span>
                <span className="mt-2 block font-mono text-2xl font-semibold text-slate-900">
                  {profile.stats[key]}
                </span>
                <span className="block text-[11px] text-slate-400">{caption}</span>
              </li>
            ))}
          </ul>
        )}

        {profile && form && (
          <form onSubmit={submit} noValidate>
            <div className="flex flex-col gap-6">
              <Card className="flex flex-col gap-5 md:p-7 xl:grid xl:grid-cols-[14rem_minmax(0,1fr)] xl:items-start xl:gap-10">
                <SectionTitle icon={UserRound} hue="accent" level={3} size="card">
                  Your details
                </SectionTitle>
                <div className="flex min-w-0 flex-col gap-5">
                <div className="grid gap-4 md:grid-cols-2">
                  <TextField
                    label="First name"
                    required
                    autoComplete="given-name"
                    value={form.first_name}
                    onChange={(e) => set("first_name", e.target.value)}
                    error={tried ? errors.first_name : undefined}
                  />
                  <TextField
                    label="Last name"
                    required
                    autoComplete="family-name"
                    value={form.last_name}
                    onChange={(e) => set("last_name", e.target.value)}
                    error={tried ? errors.last_name : undefined}
                  />
                  <SelectWithOther
                    label="Job title"
                    required
                    options={jobTitlesFor(firmType)}
                    placeholder="Choose your job title"
                    value={form.job_title}
                    onChange={(v) => set("job_title", v)}
                    error={tried ? errors.job_title : undefined}
                  />
                  <SelectWithOther
                    label="Department"
                    options={departmentsFor(firmType)}
                    placeholder="Choose your department"
                    value={form.department}
                    onChange={(v) => set("department", v)}
                  />
                  <TextField
                    label="Email"
                    value={profile.email}
                    readOnly
                    disabled
                    helperText="You sign in with this, so it can't be changed here."
                  />
                  <TextField
                    label="Phone"
                    type="tel"
                    value={form.phone}
                    onChange={(e) => set("phone", e.target.value)}
                    placeholder="e.g. 01234 567890"
                  />
                </div>
                <TextArea
                  label="About you"
                  rows={3}
                  value={form.bio}
                  onChange={(e) => set("bio", e.target.value)}
                  placeholder="The kinds of clients and risks you look after."
                />

                <MultiSelectField
                  label="Areas of specialisation"
                  options={SPECIALISMS}
                  placeholder="Choose the areas you specialise in"
                  values={form.specialisms}
                  onChange={(v) => set("specialisms", v)}
                />

                </div>
              </Card>

              <Card className="flex flex-col gap-5 md:p-7 xl:grid xl:grid-cols-[14rem_minmax(0,1fr)] xl:items-start xl:gap-10">
                <SectionTitle
                  icon={Building2}
                  hue="teal"
                  level={3}
                  size="card"
                  trailing={
                    !isOwner && (
                      <span className="text-xs text-slate-500">
                        Only your account owner can change these.
                      </span>
                    )
                  }
                >
                  Company details
                </SectionTitle>
                <div className="flex min-w-0 flex-col gap-5">
                <div className="grid gap-4 md:grid-cols-2">
                  <TextField
                    label="Company name"
                    required={isOwner}
                    autoComplete="organization"
                    value={form.organisation_name}
                    onChange={(e) => set("organisation_name", e.target.value)}
                    {...companyLock}
                    helperText={
                      isOwner ? "Shown to your team and on what you send clients." : undefined
                    }
                    error={tried ? errors.organisation_name : undefined}
                    containerClassName="md:col-span-2"
                  />
                  <TextField
                    label="Company registration number"
                    value={form.company.registration_number}
                    onChange={(e) => setCompany("registration_number", e.target.value)}
                    {...companyLock}
                    error={tried ? errors.registration_number : undefined}
                    className="font-mono uppercase placeholder:font-sans placeholder:normal-case"
                    placeholder="e.g. 01234567"
                    helperText="From Companies House: 8 characters."
                  />
                  <TextField
                    label="VAT number"
                    value={form.company.vat_number}
                    onChange={(e) => setCompany("vat_number", e.target.value)}
                    {...companyLock}
                    error={tried ? errors.vat_number : undefined}
                    className="font-mono uppercase placeholder:font-sans placeholder:normal-case"
                    placeholder="e.g. GB123456789"
                    helperText="Leave blank if you're not VAT registered."
                  />
                </div>

                <fieldset className="flex flex-col gap-4 border-t border-slate-200 pt-5">
                  <legend className="sr-only">Registered address</legend>
                  <h4 aria-hidden className="text-sm font-semibold text-slate-900">
                    Registered address
                  </h4>
                  <div className="grid gap-4 md:grid-cols-6">
                    <TextField
                      label="Address line 1"
                      value={form.company.address_line_1}
                      onChange={(e) => setCompany("address_line_1", e.target.value)}
                      {...companyLock}
                      error={tried ? errors.address_line_1 : undefined}
                      autoComplete="address-line1"
                      containerClassName="md:col-span-6"
                    />
                    <TextField
                      label="Address line 2 (optional)"
                      value={form.company.address_line_2}
                      onChange={(e) => setCompany("address_line_2", e.target.value)}
                      {...companyLock}
                      error={tried ? errors.address_line_2 : undefined}
                      autoComplete="address-line2"
                      containerClassName="md:col-span-6"
                    />
                    <TextField
                      label="Town or city"
                      value={form.company.town}
                      onChange={(e) => setCompany("town", e.target.value)}
                      {...companyLock}
                      error={tried ? errors.town : undefined}
                      autoComplete="address-level2"
                      containerClassName="md:col-span-4"
                    />
                    <TextField
                      label="Postcode"
                      value={form.company.postcode}
                      onChange={(e) => setCompany("postcode", e.target.value)}
                      {...companyLock}
                      error={tried ? errors.postcode : undefined}
                      autoComplete="postal-code"
                      className="uppercase"
                      containerClassName="md:col-span-2"
                    />
                    <Select
                      label="Country"
                      value={form.company.country}
                      onChange={(e) => setCompany("country", e.target.value)}
                      options={countryOptions(form.company.country)}
                      disabled={!isOwner}
                      error={tried ? errors.country : undefined}
                      autoComplete="country-name"
                      containerClassName="md:col-span-6"
                    />
                  </div>
                </fieldset>

                <fieldset className="flex flex-col gap-4 border-t border-slate-200 pt-5">
                  <legend className="sr-only">Contact details and logo</legend>
                  <h4 aria-hidden className="text-sm font-semibold text-slate-900">
                    Contact details and logo
                  </h4>
                  <div className="grid gap-4 md:grid-cols-2">
                    <TextField
                      label="Company phone"
                      type="tel"
                      value={form.company.phone}
                      onChange={(e) => setCompany("phone", e.target.value)}
                      {...companyLock}
                      placeholder="e.g. 01234 567890"
                    />
                    <TextField
                      label="Website"
                      value={form.company.website}
                      onChange={(e) => setCompany("website", e.target.value)}
                      {...companyLock}
                      placeholder="e.g. www.yourbrokerage.co.uk"
                    />
                  </div>
                  <OrganisationLogo
                    logo={form.company.logo}
                    canEdit={isOwner}
                    onChange={(logo) => setCompany("logo", logo)}
                  />
                  {tried && errors.logo && (
                    <p className="text-footnote text-red-text" role="alert">
                      {errors.logo}
                    </p>
                  )}
                </fieldset>
                </div>
              </Card>

              {/* One save bar for both cards (2026-11-24), kept in view while scrolling: it used to sit
                  at the foot of the second card only, out of sight while editing company details. */}
              <div className="sticky bottom-0 z-10 -mx-4 flex flex-col gap-3 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur md:-mx-6 md:px-6 lg:-mx-8 lg:px-8 xl:-mx-10 xl:px-10">
                {update.isError && (
                  <Alert tone="danger">
                    {getErrorMessage(update.error, "Could not save your profile.")}
                  </Alert>
                )}

                <div className="flex flex-wrap items-center justify-end gap-3">
                  {profile.updated_at && (
                    <span className="mr-auto text-xs text-slate-400">
                      Last saved {formatDateTime(profile.updated_at)}
                    </span>
                  )}
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={!dirty || update.isPending}
                    onClick={() => setForm(formFrom(profile))}
                  >
                    Undo changes
                  </Button>
                  <Button type="submit" loading={update.isPending} disabled={!dirty}>
                    Save profile
                  </Button>
                </div>
              </div>
            </div>
          </form>
        )}
      </div>
      <ChangePasswordModal open={changingPassword} onClose={() => setChangingPassword(false)} />
    </AppShell>
  );
}

/**
 * The organisation's logo (2026-11-18): the account owner uploads or removes it; it's saved with
 * the rest of the profile. Resized in the browser and kept there (`lib/logoImage.ts`).
 */
export function OrganisationLogo({
  logo,
  canEdit,
  onChange,
  hint,
}: {
  logo: string;
  canEdit: boolean;
  onChange: (logo: string) => void;
  /** Replaces the line under the logo when it can be edited. */
  hint?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);

  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError(null);
    setReading(true);
    try {
      onChange(await logoFromFile(file));
    } catch (e) {
      setError(e instanceof LogoError ? e.message : "That image couldn't be used.");
    } finally {
      setReading(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <span className="text-subheadline font-medium text-label">Organisation logo</span>
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex h-20 w-44 items-center justify-center rounded-control border border-separator bg-white p-2">
          {logo ? (
            <img src={logo} alt="Organisation logo" className="max-h-full max-w-full object-contain" />
          ) : (
            <span className="text-footnote text-label-tertiary">No logo yet</span>
          )}
        </div>
        {canEdit && (
          <div className="flex flex-wrap gap-2">
            <input
              ref={input}
              type="file"
              accept={LOGO_TYPES.join(",")}
              className="sr-only"
              tabIndex={-1}
              aria-hidden
              onChange={(e) => void pick(e)}
            />
            <Button
              type="button"
              variant="secondary"
              leadingIcon={<ImageUp aria-hidden />}
              loading={reading}
              onClick={() => input.current?.click()}
            >
              {logo ? "Replace logo" : "Upload logo"}
            </Button>
            {logo && (
              <Button
                type="button"
                variant="destructive-plain"
                leadingIcon={<Trash2 aria-hidden />}
                onClick={() => onChange("")}
              >
                Remove
              </Button>
            )}
          </div>
        )}
      </div>
      {error ? (
        <p className="text-footnote text-red-text" role="alert">
          {error}
        </p>
      ) : (
        <p className="text-footnote text-label-secondary">
          {canEdit
            ? (hint ??
              "PNG, JPEG or WebP, up to 5 MB. Shown in the sidebar and on reports. Save your profile to keep it.")
            : "Your account owner can change this."}
        </p>
      )}
    </div>
  );
}
