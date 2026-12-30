import { useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronDown, Eye, Plus, Search, Trash2 } from "lucide-react";
import type { Client, ClientStatus, ClientUpdateRequest } from "@/api/types";
import { AppShell } from "@/components/layout/AppShell";
import { Spinner } from "@/components/Spinner";
import { Alert } from "@/components/Alert";
import { Modal, ModalActions } from "@/components/Modal";
import { Button } from "@/components/Button";
import { useToast } from "@/components/toastContext";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/utils";
import {
  CLIENTS_PATH,
  COVERAGE_TYPE_OPTIONS,
  INSURER_OPTIONS,
  STATUS_OPTIONS,
  daysToRenewal,
  industryLabel,
  renewalBadge,
  statusMeta,
} from "@/features/clients/clientModel";
import { useAreaAccess } from "@/auth/useAccess";
import { useClients, useDeleteClient, useUpdateClient } from "@/features/clients/useClients";

const TH = "px-4 py-3 text-left text-xs font-semibold text-slate-600";

/**
 * `/clients` (2026-11-11): Client Management, with the same fields as the existing Cover Compass
 * screen. Simplified 2026-11-23: the name cell carries the reference and industry, status is a soft
 * pill, renewal is coloured text (red inside 30 days, amber inside 60), so nothing gets cut off and
 * only what needs attention stands out. Coverage type, insurer and status change straight
 * from the row; the eye opens the client's details page (`ClientDetailPage`), and the bin deletes after a check.
 */
export default function ClientsPage() {
  const { canEdit } = useAreaAccess("clients");
  const query = useClients();
  const update = useUpdateClient();
  const remove = useDeleteClient();
  const showToast = useToast();
  const [search, setSearch] = useState("");
  const navigate = useNavigate();
  const [deleting, setDeleting] = useState<Client | null>(null);

  const clients = useMemo(() => query.data?.items ?? [], [query.data]);
  const term = search.trim().toLowerCase();
  const shown = term
    ? clients.filter((c) =>
        [
          c.client_name,
          c.client_reference,
          c.report_title,
          industryLabel(c.industry),
          c.coverage_type,
          c.current_insurer,
          statusMeta(c.status).label,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(term),
      )
    : clients;

  const change = (client: Client, payload: ClientUpdateRequest, message: string) =>
    update.mutate(
      { id: client.id, payload },
      {
        onSuccess: () => showToast(message),
        onError: (error) => showToast(getErrorMessage(error, "Could not update the client.")),
      },
    );

  return (
    <AppShell title="Client Management">
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-[28px] font-semibold leading-9 tracking-[-0.015em] text-slate-900">Client Management</h1>
            <p className="mt-1 text-sm text-slate-500">
              {clients.length} client{clients.length === 1 ? "" : "s"}. Change a status, product type or insurer straight from
              the list; open a client for everything else.
            </p>
          </div>
          {canEdit && (
            <Button leadingIcon={<Plus aria-hidden />} onClick={() => navigate(`${CLIENTS_PATH}/new`)}>
              Add Client
            </Button>
          )}
        </div>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_0_rgba(15,23,42,0.04)]">
          <div className="border-b border-slate-200 p-4">
          <label className="relative block max-w-md">
            <span className="sr-only">Search clients</span>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400"
              aria-hidden
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search clients..."
              className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3 text-sm text-slate-800 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-100"
            />
          </label>
          </div>

          {query.isLoading && (
            <div className="px-6 py-10">
              <Spinner label="Loading clients…" />
            </div>
          )}
          {query.isError && (
            <div className="p-6">
              <Alert tone="danger">
                {getErrorMessage(query.error, "Could not load your clients.")}
              </Alert>
            </div>
          )}
          {query.data &&
            (shown.length === 0 ? (
              <p className="px-6 py-12 text-center text-sm text-slate-500">
                {term
                  ? "No clients match your search."
                  : "No clients yet. Choose Add Client to add your first."}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1000px] text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70">
                      <th className={cn(TH, "pl-6")}>Client</th>
                      <th className={TH}>Product type</th>
                      <th className={TH}>Current insurer</th>
                      <th className={TH}>Status</th>
                      <th className={TH}>Renewal</th>
                      <th className={TH}>Updated</th>
                      <th className={cn(TH, "pr-6 text-right")}>
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {shown.map((client) => (
                      <ClientRow
                        key={client.id}
                        client={client}
                        onView={() => navigate(`${CLIENTS_PATH}/${client.id}`)}
                        onDelete={() => setDeleting(client)}
                        onChange={(payload, message) => change(client, payload, message)}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
        </section>
      </div>

      <Modal open={deleting !== null} onClose={() => setDeleting(null)} title="Delete this client?">
        <div className="flex flex-col gap-4">
          <p className="text-sm text-slate-600">
            <strong className="text-slate-900">{deleting?.client_name}</strong> and their details
            will be removed. This can't be undone.
          </p>
          {remove.isError && (
            <Alert tone="danger">
              {getErrorMessage(remove.error, "Could not delete the client.")}
            </Alert>
          )}
          <ModalActions>
            <Button variant="secondary" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              loading={remove.isPending}
              onClick={() =>
                deleting &&
                remove.mutate(deleting.id, {
                  onSuccess: () => {
                    showToast(`${deleting.client_name} deleted`);
                    setDeleting(null);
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

function ClientRow({
  client,
  onView,
  onDelete,
  onChange,
}: {
  client: Client;
  onView: () => void;
  onDelete: () => void;
  onChange: (payload: ClientUpdateRequest, message: string) => void;
}) {
  const status = statusMeta(client.status);
  const days = daysToRenewal(client.renewal_date);
  const badge = days === null ? null : renewalBadge(days);
  const industry = industryLabel(client.industry);
  return (
    <tr className="align-middle transition-colors hover:bg-slate-50/70">
      <td className="max-w-[16rem] py-3 pl-6 pr-4">
        <button type="button" onClick={onView} className="block max-w-full truncate text-left font-semibold text-slate-900 hover:underline">
          {client.client_name}
        </button>
        <div className="mt-0.5 truncate text-xs text-slate-500">
          {[client.client_reference, industry].filter(Boolean).join(" · ") || "No reference"}
        </div>
      </td>
      <td className="min-w-[13rem] px-4 py-3">
        <InlineSelect
          label={`Product type for ${client.client_name}`}
          value={client.coverage_type ?? ""}
          placeholder="Choose type"
          options={COVERAGE_TYPE_OPTIONS.map((o) => ({ value: o, label: o }))}
          onChange={(value) => onChange({ coverage_type: value || null }, "Product type updated")}
        />
      </td>
      <td className="min-w-[12rem] px-4 py-3">
        <InlineSelect
          label={`Current insurer for ${client.client_name}`}
          value={client.current_insurer ?? ""}
          placeholder="Choose insurer"
          options={INSURER_OPTIONS.map((o) => ({ value: o, label: o }))}
          onChange={(value) =>
            onChange({ current_insurer: value || null }, "Current insurer updated")
          }
        />
      </td>
      <td className="px-4 py-3">
        <span className={cn("relative inline-flex items-center rounded-full border", status.soft)}>
          <select
            aria-label={`Status for ${client.client_name}`}
            value={client.status}
            onChange={(e) =>
              onChange({ status: e.target.value as ClientStatus }, "Client status updated")
            }
            className="cursor-pointer appearance-none rounded-full bg-transparent py-0.5 pl-2.5 pr-7 text-xs font-semibold leading-5 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
          >
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value} className="text-slate-900">
                {o.label}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2 size-3.5 opacity-70" aria-hidden />
        </span>
      </td>
      <td className="whitespace-nowrap px-4 py-3">
        {badge && client.renewal_date ? (
          <>
            <div className={cn("text-sm", badge.text)}>{badge.label}</div>
            <div className="text-xs text-slate-500">{formatDate(client.renewal_date)}</div>
          </>
        ) : (
          <span className="text-slate-500">Not set</span>
        )}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatDate(client.updated_at)}</td>
      <td className="py-3 pl-4 pr-6">
        <div className="flex justify-end gap-1">
          <IconAction label={`View ${client.client_name}`} onClick={onView}>
            <Eye className="size-4" aria-hidden />
          </IconAction>
          <IconAction label={`Delete ${client.client_name}`} onClick={onDelete} danger>
            <Trash2 className="size-4" aria-hidden />
          </IconAction>
        </div>
      </td>
    </tr>
  );
}

function InlineSelect({
  label,
  value,
  placeholder,
  options,
  onChange,
}: {
  label: string;
  value: string;
  placeholder: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <span className="relative -ml-1.5 inline-flex max-w-[15rem] items-center">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          "w-full cursor-pointer appearance-none truncate rounded-md border border-transparent bg-transparent py-1 pl-1.5 pr-6 text-sm hover:border-slate-200 hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-300",
          value ? "text-slate-800" : "text-slate-500",
        )}
      >
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-1.5 size-3.5 text-slate-400"
        aria-hidden
      />
    </span>
  );
}

function IconAction({
  label,
  onClick,
  danger = false,
  children,
}: {
  label: string;
  onClick: () => void;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        "flex size-8 items-center justify-center rounded-md text-slate-500 transition-colors",
        danger ? "hover:bg-rose-50 hover:text-rose-700" : "hover:bg-slate-100 hover:text-slate-900",
      )}
    >
      {children}
    </button>
  );
}
