import { useState, type ReactNode } from "react";
import { Globe, Mail, MapPin, Phone, Unplug } from "lucide-react";
import type { NetworkConnection } from "@/api/types";
import { Modal, ModalActions } from "@/components/Modal";
import { Button } from "@/components/Button";
import { Alert } from "@/components/Alert";
import { useToast } from "@/components/toastContext";
import { getErrorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/utils";
import { useRemoveConnection } from "@/features/network/useNetwork";
import { NetworkStatusPill } from "@/features/network/NetworkStatusPill";

/**
 * View (2026-11-18, project owner): the profile of an insurer (or, for an insurer, a brokerage) in
 * My Network: logo, company name, business address and contact details, as its account owner set
 * them in My profile, and Disconnect.
 */
export function ConnectionProfileModal({
  connection: c,
  side,
  onClose,
}: {
  connection: NetworkConnection | null;
  side: "broker" | "underwriter";
  onClose: () => void;
}) {
  const remove = useRemoveConnection();
  const showToast = useToast();
  const [confirming, setConfirming] = useState(false);
  const close = () => {
    setConfirming(false);
    remove.reset();
    onClose();
  };
  const d = c?.details ?? null;
  const address = d
    ? [d.address_line_1, d.address_line_2, d.town, d.county, d.postcode, d.country].filter(Boolean)
    : [];
  const website = d?.website
    ? /^https?:\/\//i.test(d.website)
      ? d.website
      : `https://${d.website}`
    : null;
  const disconnect = () =>
    c &&
    remove.mutate(c.id, {
      onSuccess: () => {
        showToast(`Disconnected from ${c.organisation_name}`);
        close();
      },
    });

  return (
    <Modal
      open={c !== null}
      onClose={close}
      title={side === "broker" ? "Insurer profile" : "Brokerage profile"}
      footer={
        <ModalActions className="md:justify-between">
          {c?.status === "connected" ? (
            confirming ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-600">
                  {side === "broker"
                    ? "They'll stop receiving your requests for quote."
                    : "You'll stop receiving their requests for quote."}
                </span>
                <Button variant="destructive" loading={remove.isPending} onClick={disconnect}>
                  Disconnect
                </Button>
                <Button variant="plain" onClick={() => setConfirming(false)}>
                  Keep connected
                </Button>
              </div>
            ) : (
              <Button
                variant="destructive-plain"
                leadingIcon={<Unplug aria-hidden />}
                onClick={() => setConfirming(true)}
              >
                Disconnect
              </Button>
            )
          ) : (
            <span />
          )}
          <Button variant="secondary" onClick={close}>
            Close
          </Button>
        </ModalActions>
      }
    >
      {c && (
        <div className="flex flex-col gap-5">
          <div className="flex items-center gap-4">
            {c.logo ? (
              <img
                src={c.logo}
                alt={`${c.organisation_name} logo`}
                className="size-16 shrink-0 rounded-xl border border-slate-200 bg-white object-contain p-1"
              />
            ) : (
              <span
                aria-hidden
                className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-tint-accent text-title-3 font-semibold text-accent-text"
              >
                {initials(c.organisation_name)}
              </span>
            )}
            <div className="min-w-0">
              <h3 className="text-title-3 text-label">{c.organisation_name}</h3>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <NetworkStatusPill status={c.status} />
                <span className="text-xs text-slate-500">
                  {c.status === "connected" ? "Since" : "Asked"}{" "}
                  {formatDate(c.responded_at ?? c.requested_at)}
                </span>
              </div>
            </div>
          </div>

          {!d && (
            <Alert tone="info">
              {c.organisation_name} hasn't joined Cover Compass yet, so there's no profile to show.
              It appears here once they sign up from your invitation.
            </Alert>
          )}

          <dl className="grid gap-4 sm:grid-cols-2">
            {d && (
              <Detail icon={MapPin} label="Business address" wide>
                {address.length ? (
                  address.map((line) => (
                    <span key={line} className="block">
                      {line}
                    </span>
                  ))
                ) : (
                  <NotGiven />
                )}
              </Detail>
            )}
            {d && (
              <Detail icon={Phone} label="Phone">
                {d.phone || <NotGiven />}
              </Detail>
            )}
            {d && (
              <Detail icon={Globe} label="Website">
                {website ? (
                  <a
                    href={website}
                    target="_blank"
                    rel="noreferrer"
                    className="break-all text-accent-text hover:underline"
                  >
                    {d.website}
                  </a>
                ) : (
                  <NotGiven />
                )}
              </Detail>
            )}
            {d?.registration_number && (
              <Detail label="Company registration number">
                <span className="font-mono">{d.registration_number}</span>
              </Detail>
            )}
            {d?.vat_number && (
              <Detail label="VAT number">
                <span className="font-mono">{d.vat_number}</span>
              </Detail>
            )}
            {side === "broker" ? (
              <Detail icon={Mail} label="Your contact">
                <a
                  href={`mailto:${c.contact_email}`}
                  className="break-all text-accent-text hover:underline"
                >
                  {c.contact_email}
                </a>
              </Detail>
            ) : (
              <Detail label="Asked to connect by">{c.requested_by}</Detail>
            )}
          </dl>
          {remove.isError && (
            <Alert tone="danger">{getErrorMessage(remove.error, "Could not disconnect.")}</Alert>
          )}
        </div>
      )}
    </Modal>
  );
}

function Detail({
  label,
  icon: Icon,
  wide = false,
  children,
}: {
  label: string;
  icon?: typeof MapPin;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
        {Icon && <Icon className="size-3.5" aria-hidden />}
        {label}
      </dt>
      <dd className="mt-1 text-sm text-slate-900">{children}</dd>
    </div>
  );
}

function NotGiven() {
  return <span className="text-slate-400">Not given</span>;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
}
