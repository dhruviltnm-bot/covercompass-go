import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Mail, Pencil, Trash2 } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { PageTitle } from "@/components/layout/PageTitle";
import { Modal, ModalActions } from "@/components/Modal";
import { Button } from "@/components/Button";
import { Alert } from "@/components/Alert";
import { Spinner } from "@/components/Spinner";
import { useToast } from "@/components/toastContext";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";
import { formatDate, formatDateTime } from "@/lib/utils";
import { ClientFormFields } from "@/features/clients/ClientFormFields";
import {
  CLIENTS_PATH,
  detailsFromForm,
  formatMoney,
  formFromDetails,
  industryLabel,
  revenueBandLabel,
  statusMeta,
  type ClientForm,
} from "@/features/clients/clientModel";
import { useClients, useDeleteClient, useUpdateClient } from "@/features/clients/useClients";
import { newEmailLink } from "@/features/emails/emailModel";

function Field({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={cn(wide && "sm:col-span-2")}>
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className="mt-0.5 break-words text-sm text-slate-900">
        {children ?? <span className="text-slate-300">—</span>}
      </dd>
    </div>
  );
}

function Section({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-xl border border-slate-200 bg-white p-6 shadow-[0_1px_2px_0_rgba(15,23,42,0.04)]", className)}>
      <h2 className="mb-4 text-[15px] font-bold text-black">{title}</h2>
      <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">{children}</dl>
    </section>
  );
}

const yesNo = (value: boolean | null) => (value === null ? null : value ? "Yes" : "No");
const listOf = (values: string[]) => (values.length ? values.join(", ") : null);

/**
 * `/clients/:clientId` (2026-11-13): every detail of one client, on a full page rather than the
 * old eye-button popup, which was too cramped for this many fields. `?edit=1` switches to the edit
 * form, so Back and Cancel both return to the details. Status, coverage type and insurer are still
 * changed from the Client Management table row.
 */
export default function ClientDetailPage() {
  const { clientId } = useParams<{ clientId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const editing = searchParams.get("edit") === "1";
  const navigate = useNavigate();
  const showToast = useToast();
  const query = useClients();
  const update = useUpdateClient();
  const remove = useDeleteClient();
  const client = query.data?.items.find((c) => c.id === clientId) ?? null;

  const [form, setForm] = useState<ClientForm>(() => formFromDetails());
  const [triedSave, setTriedSave] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  // Fill the form from the saved details each time editing starts (or the client loads).
  useEffect(() => {
    if (!editing || !client) return;
    setForm(formFromDetails(client));
    setTriedSave(false);
    update.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing, client?.id]);

  const setEditing = (on: boolean) => setSearchParams(on ? { edit: "1" } : {});

  const backLink = (
    <Link to={CLIENTS_PATH} className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900">
      <ArrowLeft className="size-4" aria-hidden /> Client Management
    </Link>
  );

  if (query.isLoading) {
    return (
      <AppShell title="Client details">
        <div className="py-10">
          <Spinner label="Loading client…" />
        </div>
      </AppShell>
    );
  }

  if (!client) {
    return (
      <AppShell title="Client details">
        <div className="flex flex-col gap-6">
          {backLink}
          <Alert tone="danger">
            {query.isError ? getErrorMessage(query.error, "Could not load this client.") : "This client could not be found. It may have been deleted."}
          </Alert>
        </div>
      </AppShell>
    );
  }

  const status = statusMeta(client.status);

  const save = () => {
    setTriedSave(true);
    if (!form.client_name.trim()) return;
    update.mutate(
      { id: client.id, payload: detailsFromForm(form) },
      {
        onSuccess: () => {
          showToast("Client details saved");
          setEditing(false);
        },
      },
    );
  };

  return (
    <AppShell title={client.client_name}>
      <div className="flex flex-col gap-6">
        {backLink}
        <PageTitle
          title={
            <span className="flex flex-wrap items-center gap-3">
              {editing ? `Edit ${client.client_name}` : client.client_name}
              <span className={cn("rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-5", status.soft)}>
                {status.label}
              </span>
            </span>
          }
          description={`${client.report_title} · last updated ${formatDateTime(client.updated_at)}`}
          actions={
            editing ? undefined : (
              <div className="flex flex-wrap gap-2">
                <Button variant="destructive-plain" onClick={() => setConfirmingDelete(true)}>
                  <Trash2 aria-hidden /> Delete
                </Button>
                <Button variant="secondary" asChild>
                  <Link to={newEmailLink({ clientId: client.id })}>
                    <Mail aria-hidden /> Email client
                  </Link>
                </Button>
                <Button onClick={() => setEditing(true)}>
                  <Pencil aria-hidden /> Edit details
                </Button>
              </div>
            )
          }
        />

        {editing ? (
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
            className="flex flex-col gap-6 rounded-xl border border-slate-200 bg-white p-6 shadow-[0_1px_2px_0_rgba(15,23,42,0.04)]"
          >
            <ClientFormFields
              form={form}
              onChange={(field, value) => setForm((current) => ({ ...current, [field]: value }))}
              nameError={triedSave && !form.client_name.trim() ? "Enter the client's name." : undefined}
            />
            {update.isError && <Alert tone="danger">{getErrorMessage(update.error, "Could not save the changes.")}</Alert>}
            <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-5">
              <Button type="button" variant="secondary" onClick={() => setEditing(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={update.isPending}>
                Save changes
              </Button>
            </div>
          </form>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            <Section title="Client">
              <Field label="Client reference">
                {client.client_reference ? <span className="font-mono">{client.client_reference}</span> : null}
              </Field>
              <Field label="Product type">{client.coverage_type}</Field>
              <Field label="Industry">{industryLabel(client.industry)}</Field>
              <Field label="Revenue band">{revenueBandLabel(client.revenue_band)}</Field>
              <Field label="Employee count">{client.employee_count}</Field>
              <Field label="Geographies">{listOf(client.geographies)}</Field>
              <Field label="Coverage requirements" wide>
                {listOf(client.coverage_requirements)}
              </Field>
            </Section>
            <Section title="Contact and organisation">
              <Field label="Contact email">{client.contact_email}</Field>
              <Field label="Contact phone">{client.contact_phone}</Field>
              <Field label="Main address">{client.main_address}</Field>
              <Field label="Postcode">{client.postcode}</Field>
              <Field label="Date established">{client.date_established ? formatDate(client.date_established) : null}</Field>
              <Field label="Organisation type">{client.organisation_type}</Field>
              <Field label="Website" wide>
                {client.website}
              </Field>
            </Section>
            <Section title="Financials">
              <Field label="Total revenue">{formatMoney(client.total_revenue)}</Field>
              <Field label="Total wage roll">{formatMoney(client.wage_roll)}</Field>
              <Field label="Buildings / property sum insured">{formatMoney(client.buildings_property_sum)}</Field>
              <Field label="Machinery value">{formatMoney(client.machinery_value)}</Field>
            </Section>
            <Section title="Current insurance">
              <Field label="Current insurer">{client.current_insurer}</Field>
              <Field label="Policy renewal date">{client.renewal_date ? formatDate(client.renewal_date) : null}</Field>
              <Field label="Current broker">{client.current_broker}</Field>
              <Field label="Current premium total">{formatMoney(client.current_premium_total)}</Field>
              <Field label="Claims free">{yesNo(client.claims_free)}</Field>
              <Field label="Sells in the US">{yesNo(client.sells_in_us)}</Field>
              <Field label="Recent claims details" wide>
                {client.recent_claims_details}
              </Field>
            </Section>
            <Section title="Notes" className="lg:col-span-2">
              <Field label="Notes" wide>
                {client.notes ? <span className="whitespace-pre-line">{client.notes}</span> : null}
              </Field>
            </Section>
          </div>
        )}
      </div>

      <Modal open={confirmingDelete} onClose={() => setConfirmingDelete(false)} title="Delete this client?">
        <div className="flex flex-col gap-4">
          <p className="text-sm text-slate-600">
            <strong className="text-slate-900">{client.client_name}</strong> and their details will be removed. This can't be undone.
          </p>
          {remove.isError && <Alert tone="danger">{getErrorMessage(remove.error, "Could not delete the client.")}</Alert>}
          <ModalActions>
            <Button variant="secondary" onClick={() => setConfirmingDelete(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              loading={remove.isPending}
              onClick={() =>
                remove.mutate(client.id, {
                  onSuccess: () => {
                    showToast(`${client.client_name} deleted`);
                    navigate(CLIENTS_PATH, { replace: true });
                  },
                })
              }
            >
              Delete client
            </Button>
          </ModalActions>
        </div>
      </Modal>
    </AppShell>
  );
}
